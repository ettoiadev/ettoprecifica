import React, { useMemo, useState } from 'react';
import { CartaoCreditoConfig, formatCurrency } from '../../types/pricing';
import { useTaxasPorMeio, MeioPagamento } from '../../contexts/ParcelamentoContext';
import { CalcCheckbox, OptionChip, selectClass } from './CalcControls';

/*
 * Simulador de parcelamento no cartão, igual ao do InfinitePay que o Étto usa.
 *
 * São DUAS contas, e a diferença entre elas é o que a maquininha chama de
 * "repassar a taxa":
 *
 *   sem repasse → o cliente paga o preço do orçamento e NÓS absorvemos a taxa
 *                 você recebe = valor × (1 − taxa)
 *   com repasse → o cliente paga a mais para nós recebermos o valor inteiro
 *                 o cliente paga = valor ÷ (1 − taxa)
 *
 * Reparar que o repasse **não é** somar a taxa por cima. Somar 8,28% a R$100 dá
 * R$108,28, e 8,28% disso é R$8,97 — sobrariam R$99,31, não R$100. Dividir por
 * (1 − taxa) é o que fecha. Confere com o exemplo da própria tela do
 * InfinitePay: R$100 ÷ (1 − 5,49%) = R$105,81.
 *
 * Conferido também contra o print do Étto: R$2.300 em 6x a 8,28% → "Você
 * recebe R$ 2.109,56".
 *
 * **O preço do orçamento não muda por causa disto.** O simulador é uma camada
 * de cima: o que vai para a cotação e para a linha `Valor:` da cópia continua
 * sendo o preço à vista. O parcelamento entra na cópia como uma linha a mais.
 *
 * **Maquininha e Link de pagamento têm tabelas diferentes** (07/12/26). Não é
 * a mesma tabela com outro nome: no 6x o link cobra 9,67% contra 8,28% da
 * maquininha, e no 12x 16,66% contra 12,40%. Enquanto havia uma tabela só,
 * toda venda por link mostrava um "você recebe" maior que o real — e é
 * justamente o número que o vendedor usa para decidir se dá desconto.
 */

/** Taxa em % da opção escolhida. `parcelas` 1 = crédito à vista. */
const taxaDe = (taxas: CartaoCreditoConfig, parcelas: number): number => {
  if (parcelas <= 1) return taxas.creditoVista;
  const chave = `taxa${parcelas}x` as keyof CartaoCreditoConfig;
  return taxas[chave] ?? 0;
};

export const MAX_PARCELAS = 12;

const MEIOS: { id: MeioPagamento; rotulo: string }[] = [
  { id: 'maquininha', rotulo: 'Maquininha' },
  { id: 'link', rotulo: 'Link de pagamento' },
];

export interface Parcelamento {
  /** nenhuma simulação a fazer (sem preço ainda) */
  ativo: boolean;
  meio: MeioPagamento;
  setMeio: (m: MeioPagamento) => void;
  parcelas: number;
  setParcelas: (n: number) => void;
  repassar: boolean;
  setRepassar: (b: boolean) => void;
  taxa: number;
  clientePaga: number;
  voceRecebe: number;
  valorParcela: number;
  /** linha a acrescentar na cópia do orçamento; '' quando não há o que dizer */
  linhaCopia: string;
}

export function useParcelamento(valor: number): Parcelamento {
  const porMeio = useTaxasPorMeio();
  // maquininha primeiro porque é o grosso da venda de balcão
  const [meio, setMeio] = useState<MeioPagamento>('maquininha');
  const [parcelas, setParcelas] = useState(1);
  const [repassar, setRepassar] = useState(false);

  return useMemo(() => {
    const taxas = porMeio[meio];
    const taxa = taxaDe(taxas, parcelas);
    const fator = 1 - taxa / 100;
    // taxa de 100% ou mais nao tem conta possivel: cai para o valor cheio em
    // vez de dividir por zero e mostrar Infinity na tela do vendedor
    const seguro = fator > 0 ? fator : 1;
    const clientePaga = repassar ? valor / seguro : valor;
    const voceRecebe = repassar ? valor : valor * seguro;
    const valorParcela = parcelas > 0 ? clientePaga / parcelas : clientePaga;

    let linhaCopia = '';
    if (valor > 0 && parcelas > 1) {
      linhaCopia = `Ou ${parcelas}x de ${formatCurrency(valorParcela)}`;
      // com repasse o total parcelado é maior que o à vista, e o cliente
      // precisa ver isso — senão a conta dele não fecha
      if (repassar) linhaCopia += ` (total ${formatCurrency(clientePaga)})`;
    }

    return {
      ativo: valor > 0,
      meio,
      setMeio,
      parcelas,
      setParcelas,
      repassar,
      setRepassar,
      taxa,
      clientePaga,
      voceRecebe,
      valorParcela,
      linhaCopia,
    };
  }, [porMeio, meio, parcelas, repassar, valor]);
}

const Linha: React.FC<{ rotulo: string; children: React.ReactNode; forte?: boolean }> = ({
  rotulo,
  children,
  forte,
}) => (
  <div className="flex flex-wrap justify-between gap-x-3 text-sm">
    <span className={`whitespace-nowrap ${forte ? 'font-medium text-gray-900' : 'text-gray-600'}`}>
      {rotulo}
    </span>
    <span
      className={`ml-auto text-right tabular-nums whitespace-nowrap ${forte ? 'font-semibold text-gray-900' : 'text-gray-600'}`}
    >
      {children}
    </span>
  </div>
);

/**
 * Caixa do simulador, para entrar no painel "Orçamento" das calculadoras.
 *
 * `id` existe porque o carrinho de cotação fica na MESMA página da
 * calculadora: com o id cravado, os dois <select> teriam o mesmo id e o
 * `htmlFor` do rótulo apontaria sempre para o primeiro — clicar no rótulo do
 * carrinho focaria o campo da calculadora, e o leitor de tela anunciaria o
 * campo errado.
 */
export const ParcelamentoBox: React.FC<{ parc: Parcelamento; id?: string }> = ({
  parc,
  id = 'parcelas-cartao',
}) => {
  // mesma tabela que o hook usou: cada opção da lista mostra a taxa DELA, que
  // é o que deixa o vendedor comparar antes de escolher, como na maquininha
  const taxas = useTaxasPorMeio()[parc.meio];
  if (!parc.ativo) return null;
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
      <div className="text-xs uppercase tracking-wide text-gray-500">Parcelamento no cartão</div>

      {/*
        * Chip e não <select>: são duas opções só, e o vendedor troca entre
        * elas para comparar quanto sobra de cada jeito. Num dropdown isso
        * custa dois toques e esconde a alternativa — mesmo motivo pelo qual
        * o app evita `Select` do Radix (DESIGN_SYSTEM §6.5).
        */}
      <div>
        <span className="block text-xs text-gray-500 mb-1">Como o cliente paga</span>
        {/*
          * Conta coluna pela largura do CONTÊINER, não da janela: este box
          * mora na coluna do orçamento, que a 768px tem 239px. Com
          * `grid-cols-2` cravado, "Maquininha" saía cortado e "Link de
          * pagamento" quebrava em três linhas — justamente no iPad de
          * balcão, que é o aparelho em que o app mais é usado. Mesma
          * correção das listas de Laser e Gráfica (reforma de 05/12/26).
          */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
          {MEIOS.map((m) => (
            <OptionChip
              key={m.id}
              onClick={() => parc.setMeio(m.id)}
              active={parc.meio === m.id}
              variant="indigo"
            >
              <span className="block text-sm font-medium">{m.rotulo}</span>
            </OptionChip>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor={id} className="block text-xs text-gray-500 mb-1">
          Parcelas
        </label>
        <select
          id={id}
          className={selectClass}
          value={parc.parcelas}
          onChange={(e) => parc.setParcelas(parseInt(e.target.value, 10) || 1)}
        >
          {Array.from({ length: MAX_PARCELAS }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n === 1 ? 'Crédito à vista' : `Crédito ${n}x`} (
              {taxaDe(taxas, n).toLocaleString('pt-BR')}%)
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <Linha rotulo="Seu cliente paga" forte>
          {formatCurrency(parc.clientePaga)}
        </Linha>
        {parc.parcelas > 1 && (
          <div className="text-right text-xs text-gray-500 tabular-nums">
            {parc.parcelas}x de {formatCurrency(parc.valorParcela)}
          </div>
        )}
        <Linha rotulo="Você recebe" forte>
          {formatCurrency(parc.voceRecebe)}
        </Linha>
        <Linha rotulo={`Taxa (${parc.taxa.toLocaleString('pt-BR')}%)`}>
          − {formatCurrency(parc.clientePaga - parc.voceRecebe)}
        </Linha>
      </div>

      <CalcCheckbox checked={parc.repassar} onCheckedChange={parc.setRepassar}>
        Repassar a taxa ao cliente
      </CalcCheckbox>
    </div>
  );
};

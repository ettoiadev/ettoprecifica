import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '../../types/pricing';
import { useCotacao } from '../../contexts/CotacaoContext';
import { lojaService, LojaProduto } from '../../services/supabase/lojaService';
import {
  Atributos,
  LojaVariacao,
  mesmosAtributos,
  nomesAtributos,
  quantidadeMaisProxima,
  textoPrazo,
  trocarAtributo,
  unidades,
  valoresAtributo,
} from '../../lib/loja';
import { OptionChip } from '../calculators/CalcControls';
import { ParcelamentoBox, useParcelamento } from '../calculators/Parcelamento';
import { Button } from '../ui/button';
import LojaImagem from './LojaImagem';

/** Ficha do produto: fotos e opções à esquerda, "Orçamento" fixo à direita. */
const LojaProdutoDetalhe: React.FC<{
  produto: LojaProduto;
  /** opção em que a ficha abre; sem ela, a mais barata */
  opcaoId?: string;
  onVoltar: () => void;
}> = ({ produto, opcaoId, onVoltar }) => {
  const [variacoes, setVariacoes] = useState<LojaVariacao[] | null>(null);
  const [erro, setErro] = useState(false);
  const [atributos, setAtributos] = useState<Atributos>({});
  const [quantidade, setQuantidade] = useState(0);
  const [foto, setFoto] = useState<string | null>(null);
  const { addItem } = useCotacao();

  useEffect(() => {
    let vivo = true;
    lojaService
      .variacoes(produto.id)
      .then((todas) => {
        if (!vivo) return;
        // sem preço não entra na vitrine: item sem custo não pode ser vendido
        const vs = todas.filter((v) => v.ativo && v.preco !== null);
        setVariacoes(vs);
        // sem opção pedida, abre na mais barata, a mesma do "a partir de" do cartão
        const inicial = vs.find((v) => v.id === opcaoId) ?? vs.reduce<LojaVariacao | null>(
          (m, v) => (!m || (v.preco ?? 0) < (m.preco ?? 0) ? v : m),
          null
        );
        if (inicial) {
          setAtributos(inicial.atributos);
          setQuantidade(inicial.quantidade);
        }
      })
      .catch((e) => {
        console.error('Erro ao carregar o produto:', e);
        if (vivo) setErro(true);
      });
    return () => {
      vivo = false;
    };
  }, [produto.id, opcaoId]);

  const vs = useMemo(() => variacoes ?? [], [variacoes]);
  const grupos = useMemo(
    () => nomesAtributos(vs).map((nome) => ({ nome, valores: valoresAtributo(vs, nome) })),
    [vs]
  );
  const daCombinacao = useMemo(() => vs.filter((v) => mesmosAtributos(v.atributos, atributos)), [vs, atributos]);
  const sel = daCombinacao.find((v) => v.quantidade === quantidade) ?? null;
  const preco = sel?.preco ?? 0;
  const parc = useParcelamento(preco);

  const fotos = useMemo(
    () => [...new Set([sel?.imagem, ...produto.imagens].filter((x): x is string => !!x))],
    [sel, produto.imagens]
  );
  const principal = foto && fotos.includes(foto) ? foto : fotos[0];

  const escolher = (nome: string, valor: string) => {
    const novos = trocarAtributo(vs, atributos, nome, valor);
    setAtributos(novos);
    setFoto(null);
    setQuantidade(
      quantidadeMaisProxima(
        vs.filter((v) => mesmosAtributos(v.atributos, novos)).map((v) => v.quantidade),
        quantidade
      )
    );
  };

  const ficha = grupos.map((g) => [g.nome, atributos[g.nome]] as const).filter(([, v]) => v);

  const copiar = () => {
    if (!sel) return;
    const texto = [
      produto.nome,
      ...ficha.map(([n, v]) => `${n}: ${v}`),
      `Quantidade: ${unidades(sel.quantidade)}`,
      `Valor: ${formatCurrency(preco)}`,
      parc.linhaCopia,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard.writeText(texto).then(
      () => toast.success('Orçamento copiado!'),
      () => toast.error('Não foi possível copiar.')
    );
  };

  const adicionar = () => {
    if (!sel) return;
    // O preço da loja já é final (dobro + acréscimo), sem alíquota por cima:
    // por isso as duas colunas da cotação recebem o mesmo valor.
    addItem({
      descricao: `${produto.nome} — ${ficha.map(([, v]) => v).join(', ')} — ${unidades(sel.quantidade)}`,
      precoSemNota: preco,
      precoComNota: preco,
    });
    toast.success('Adicionado à cotação!');
  };

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={onVoltar} className="-ml-3">
        <ArrowLeft className="w-4 h-4" /> Voltar aos produtos
      </Button>

      {erro ? (
        <p className="text-sm text-red-600">Não foi possível carregar este produto. Volte e tente de novo.</p>
      ) : !variacoes ? (
        <p className="text-sm text-muted-foreground">Carregando opções…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6">
          <div className="space-y-6 min-w-0">
            <div>
              <h3 className="text-base font-semibold text-foreground">{produto.nome}</h3>
              {produto.descricao && <p className="text-sm text-muted-foreground mt-1">{produto.descricao}</p>}
            </div>

            <div className="space-y-2">
              <LojaImagem src={principal} alt={produto.nome} className="w-full aspect-[4/3] rounded-lg border border-border" />
              {fotos.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {fotos.map((f, i) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFoto(f)}
                      aria-label={`Ver foto ${i + 1} de ${fotos.length}`}
                      aria-pressed={f === principal}
                      className={`rounded-md border ${f === principal ? 'border-primary ring-1 ring-primary' : 'border-border'}`}
                    >
                      <LojaImagem src={f} alt="" className="w-14 h-14 rounded-md" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {vs.length === 0 && (
              <p className="text-sm text-amber-600">
                Este produto não tem opção com preço. Cadastre em Configurações &gt; Produtos &gt; Gráfica.
              </p>
            )}

            {grupos
              .filter((g) => g.valores.length > 1)
              .map((g) => (
                <div key={g.nome} role="group" aria-label={g.nome}>
                  <div className="text-sm font-medium text-gray-700 mb-2">{g.nome}</div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
                    {g.valores.map((v) => (
                      <OptionChip
                        key={v}
                        variant="indigo"
                        active={atributos[g.nome] === v}
                        onClick={() => escolher(g.nome, v)}
                        className="px-3 py-2"
                      >
                        {v}
                      </OptionChip>
                    ))}
                  </div>
                </div>
              ))}

            {daCombinacao.length > 0 && (
              <div role="group" aria-label="Quantidade">
                <div className="text-sm font-medium text-gray-700 mb-2">Quantidade</div>
                <div className="space-y-2">
                  {daCombinacao.map((v) => (
                    <OptionChip
                      key={v.id}
                      variant="indigo"
                      active={v.quantidade === quantidade}
                      onClick={() => setQuantidade(v.quantidade)}
                      className="w-full px-3 py-2"
                    >
                      <span className="flex items-baseline justify-between gap-3 tabular-nums">
                        <span>{unidades(v.quantidade)}</span>
                        <span className="font-semibold">{formatCurrency(v.preco ?? 0)}</span>
                      </span>
                    </OptionChip>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>
            {!sel ? (
              <p className="text-sm text-gray-500">Escolha as opções para ver o preço.</p>
            ) : (
              <div className="space-y-4">
                <div className="bg-white rounded-lg border border-gray-200 p-4">
                  <div className="text-xs uppercase tracking-wide text-gray-500">Preço de venda</div>
                  <div className="text-3xl font-bold text-blue-600" data-testid="loja-preco">
                    {formatCurrency(preco)}
                  </div>
                  <div className="mt-1 text-xs text-gray-500">{unidades(sel.quantidade)} · frete não incluso</div>
                </div>
                <dl className="space-y-1">
                  {ficha.map(([n, v]) => (
                    <div key={n} className="flex justify-between gap-3 text-sm text-gray-600">
                      <dt>{n}:</dt>
                      <dd className="text-right">{v}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-3 text-sm text-gray-600">
                    <dt>Prazo:</dt>
                    <dd className="text-right" data-testid="loja-prazo">{textoPrazo(sel.prazo_dias)}</dd>
                  </div>
                </dl>
                <ParcelamentoBox parc={parc} />
                <div className="space-y-2">
                  <Button type="button" variant="outline" onClick={adicionar} className="w-full">
                    <PlusCircle className="w-4 h-4" /> Adicionar à cotação
                  </Button>
                  <Button type="button" onClick={copiar} className="w-full">
                    <Copy className="w-4 h-4" /> Copiar orçamento
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LojaProdutoDetalhe;

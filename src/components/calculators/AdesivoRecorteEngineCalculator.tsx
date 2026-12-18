import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertTriangle, Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, ALIQUOTA_NF_MOTOR, AdesivoConfig, formatNumero } from '../../types/pricing';
import { supabase } from '../../lib/supabase/client';
import { useCotacao } from '../../contexts/CotacaoContext';
import { useDeslocamentoCep } from '../../hooks/useDeslocamentoCep';
import DeslocamentoField from './DeslocamentoField';
import { CalcCheckbox, OptionChip, selectClass } from './CalcControls';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import {
  DificuldadeBox,
  NivelDificuldade,
  custoDificuldade,
  dificuldadeIncompleta,
  DIFICULDADE_LABEL,
} from './DificuldadeRecorte';
import {
  usePerguntasAdesivo,
  PerguntasAdesivoDialog,
  ResumoRespostas,
  InstalacaoBox,
  RespostasAdesivo,
} from './PerguntasAdesivo';
import { toast } from 'sonner';

// Painel de Adesivo de RECORTE precificado pelo MOTOR da skill (calc_adesivo_recorte
// via Edge Function calc-adesivo-recorte). É a exceção dentro da aba Adesivos: os
// tipos "Adesivo Recorte 1 Cor" e "Adesivo Recorte 2 Cores" voltaram ao motor (a
// pedido do Étto), enquanto os demais adesivos continuam com preço manual. O nº de
// cores é fixado pelo tipo selecionado (prop `cores`), então o seletor de cores da
// versão antiga não aparece aqui. Segue o padrão novo de NF: caixa "Emitir com
// nota fiscal" (ligada por padrão) e cópia limpa (título + medida + valor). Aqui a
// NF é a do motor (×1,0931 já embutida em preco_final_com_nota), não a constante
// dos manuais.

/*
 * Um extra é um custo NOSSO somado por fora do motor (bancada de recorte,
 * instalação). Carrega o rótulo junto com o valor de propósito: é assim que a
 * linha da composição e o valor somado no preço ficam sendo a mesma coisa.
 */
interface ExtraRecorte {
  chave: 'bancada' | 'instalacao';
  rotulo: string;
  valor: number;
}

// Resultado retornado por calc_adesivo_recorte. Campos numéricos podem chegar como string.
interface RecorteResult {
  produto_encontrado?: string | null;
  area_adesivo_m2?: number | string;
  custo_material?: number | string;
  custo_corte_plotter?: number | string;
  usa_mascara?: boolean;
  custo_mascara?: number | string;
  cores?: number;
  produto_cor2_encontrado?: string | null;
  area_cor2_m2?: number | string;
  custo_material_cor2?: number | string;
  custo_corte_cor2?: number | string;
  custo_mascara_cor2?: number | string;
  custo_registro_2cores?: number | string;
  custo_deslocamento?: number | string;
  custo_total?: number | string;
  motor_usado?: string;
  preco_final?: number | string;
  preco_final_com_nota?: number | string;
  alerta?: string;
}

interface Material {
  nome: string;
  uso: string;
  largura_rolo_m: number | string;
}

interface Props {
  // Número de cores fixado pelo tipo selecionado (1 = "Recorte 1 Cor", 2 = "2 Cores").
  cores: 1 | 2;
  // Rótulo do tipo (vem da lista editável), usado na descrição/cópia.
  titulo: string;
  /*
   * Só para o nível de dificuldade do recorte: o PREÇO continua vindo
   * inteiro do motor. A bancada (limpar/mascarar) é calculada aqui e somada
   * por fora, como a pintura da Letra Caixa — o app não recalcula nada que a
   * skill já devolveu.
   */
  config: AdesivoConfig;
  /*
   * A lista de tipos da aba, renderizada no alto da coluna da esquerda. Vem de
   * fora porque é o seletor que escolhe ENTRE este painel e o manual: se ele
   * morasse aqui, trocar para um tipo manual desmontaria o próprio seletor.
   * Entra na coluna (e não em largura cheia acima da grade) para o painel
   * "Orçamento" começar no alto da direita, como nas outras abas.
   */
  seletorTipo?: React.ReactNode;
}

const USO_LABEL: Record<string, string> = {
  interno: 'Interno',
  externo: 'Externo',
  externo_auto: 'Automotivo',
};

const num = (v: number | string | undefined | null): number => Number(v ?? 0);


const AdesivoRecorteEngineCalculator: React.FC<Props> = ({ cores, titulo, config, seletorTipo }) => {
  const [materiais, setMateriais] = useState<Material[]>([]);
  const [produto, setProduto] = useState<string>('');
  const [modo, setModo] = useState<'medida' | 'linear'>('medida');
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [metrosLineares, setMetrosLineares] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);
  // Aproveitamento do vinil fixo em 100% (a pedido do Étto) — sem opções na UI.
  const percentual = 100;
  const [comMascara, setComMascara] = useState<boolean>(false);
  const [dificuldade, setDificuldade] = useState<NivelDificuldade>('simples');
  const [produtoCor2, setProdutoCor2] = useState<string>('');
  const [percentualCor2, setPercentualCor2] = useState<number>(90);
  const [incluirNota, setIncluirNota] = useState<boolean>(true);
  const deslocamento = useDeslocamentoCep();
  const { incluirDeslocamento, custoDeslocamento } = deslocamento;

  const [result, setResult] = useState<RecorteResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const { addItem } = useCotacao();

  const larguraNum = parseFloat(largura) || 0;
  const alturaNum = parseFloat(altura) || 0;
  const metrosLinearesNum = parseFloat(metrosLineares) || 0;
  const custoDeslocamentoNum = parseFloat(custoDeslocamento) || 0;
  const qtd = quantidade > 0 ? quantidade : 1;

  // Largura do rolo do material selecionado (m). No modo linear, a área de vinil =
  // metros lineares × largura do rolo (o motor precifica por área m²).
  const larguraRolo = num(materiais.find((m) => m.nome === produto)?.largura_rolo_m);

  const areaUnit =
    modo === 'linear' ? metrosLinearesNum * larguraRolo : larguraNum * alturaNum * (percentual / 100);
  const areaTotal = areaUnit * qtd;

  const entradaValida =
    modo === 'linear' ? metrosLinearesNum > 0 && larguraRolo > 0 : larguraNum > 0 && alturaNum > 0;

  /*
   * Pergunta do orçamento — aqui só a INSTALAÇÃO (ver PerguntasAdesivo.tsx:
   * recorte não tem laminação). A chave carrega a medida inteira, nos dois
   * modos: muda a cada tecla, o que adia a abertura enquanto ele digita, e vira
   * null quando a medida é apagada, zerando a resposta. O `modo` entra na chave
   * porque trocar de "por medida" para "medida linear" é outro orçamento.
   */
  const chaveMedida = entradaValida
    ? `${modo}|${largura}|${altura}|${metrosLineares}|${quantidade}`
    : null;
  const { respostas, setRespostas, aberto, setAberto } = usePerguntasAdesivo(chaveMedida);

  // valor zerado não é oferecido (mesmo critério do painel manual)
  const valoresInstalacao = [
    config.instalacaoValor1,
    config.instalacaoValor2,
    config.instalacaoValor3,
    config.instalacaoValor4,
  ].filter((v) => (v || 0) > 0);
  const instalacao = respostas?.instalacao ? respostas.instalacaoValor : 0;

  const confirmarRespostas = (r: RespostasAdesivo) => {
    setRespostas(r);
    setAberto(false);
  };

  // Carrega materiais do motor (uma vez).
  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('calc-adesivo-recorte', {
          body: { action: 'materiais' },
        });
        if (!ativo) return;
        if (!error && Array.isArray(data?.materiais) && data.materiais.length > 0) {
          setMateriais(data.materiais);
          setProduto((p) => p || data.materiais[0].nome);
        }
      } catch {
        /* mantém estado atual */
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  // Recalcula (com debounce) sempre que entradas mudarem.
  useEffect(() => {
    if (!produto || !entradaValida) {
      setResult(null);
      setError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const cor2 =
          cores === 2 ? { cores: 2, produtoCor2: produtoCor2 || undefined, percentualCor2 } : {};
        const body = {
          produto,
          area: areaTotal,
          mascara: comMascara,
          incluirDeslocamento,
          custoDeslocamento: custoDeslocamentoNum,
          ...cor2,
        };
        const { data, error } = await supabase.functions.invoke('calc-adesivo-recorte', { body });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        setResult((data?.resultado as RecorteResult) ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erro ao calcular o preço.');
        setResult(null);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [produto, entradaValida, areaTotal, comMascara, cores, produtoCor2, percentualCor2, incluirDeslocamento, custoDeslocamentoNum]);

  // preco_final/preco_final_com_nota já vêm prontos do motor (mínimo de projeto e
  // escolha do motor já aplicados lá). final = escolha da caixa de NF.
  const custoBancada = custoDificuldade(config, dificuldade, qtd);
  /*
   * Dificuldade escolhida que não vira preço sairia mais barata que o serviço,
   * em silêncio. Então o orçamento fica retido até os números existirem.
   */
  const bancadaIncompleta = dificuldadeIncompleta(config, dificuldade, qtd);

  const precos = useMemo(() => {
    if (!result || bancadaIncompleta) return null;
    /*
     * A bancada entra DEPOIS do motor, nunca dentro: `preco_final` já vem com
     * mínimo de projeto e escolha de motor aplicados lá, e mexer nisso seria
     * recalcular preço da skill. Na versão com nota ela leva a alíquota DO
     * MOTOR (9,31%), que é a mesma embutida em `preco_final_com_nota` — assim
     * o desconto de "sem nota" continua sendo exatamente a alíquota do total.
     */
    const bancada = custoBancada?.total ?? 0;
    /*
     * A instalação segue o mesmo caminho da bancada: soma por fora do motor e
     * ANTES da nota, porque é serviço que nós prestamos e vai na nota — ao
     * contrário do deslocamento, que é repasse e o próprio motor deixa fora
     * dela. É valor FECHADO por orçamento: não multiplica pela quantidade.
     *
     * Os extras vão numa LISTA só, e é ela que a composição renderiza: o
     * MESMO array é somado no preço. Antes cada extra era devolvido como
     * número à parte, então tirar um deles da soma deixava a linha na tela
     * anunciando um valor que não estava no total — a composição podia
     * mentir sozinha, e só as verificações de preço pegavam. Agora tirar o
     * extra da conta tira a linha junto, por construção.
     */
    const extras: ExtraRecorte[] = [];
    if (bancada > 0 && custoBancada) {
      extras.push({
        chave: 'bancada',
        rotulo: `Recorte ${DIFICULDADE_LABEL[custoBancada.nivel].toLowerCase()} (${custoBancada.minutosPeca.toLocaleString('pt-BR')} min/peça):`,
        valor: bancada,
      });
    }
    if (instalacao > 0) {
      extras.push({
        chave: 'instalacao',
        rotulo: 'Instalação externa:',
        valor: instalacao,
      });
    }
    const totalExtras = extras.reduce((soma, e) => soma + e.valor, 0);
    const semNota = num(result.preco_final) + totalExtras;
    const comNota =
      num(result.preco_final_com_nota) +
      totalExtras * (1 + ALIQUOTA_NF_MOTOR / 100);
    return {
      semNota,
      comNota,
      descontoNota: comNota - semNota,
      extras,
      final: incluirNota ? comNota : semNota,
    };
  }, [result, incluirNota, custoBancada, bancadaIncompleta, instalacao]);

  const materiaisPorUso = useMemo(() => {
    const grupos: Record<string, Material[]> = {};
    for (const m of materiais) {
      (grupos[m.uso] ??= []).push(m);
    }
    return grupos;
  }, [materiais]);

  const unidadeTexto =
    modo === 'linear'
      ? `${formatNumero(metrosLinearesNum, 2)} m lineares`
      : `${formatNumero(larguraNum, 2)}×${formatNumero(alturaNum, 2)}m`;
  const qtdPrefixo = qtd > 1 ? `${qtd}x ` : '';
  const medidaTexto = `${qtdPrefixo}${unidadeTexto}`;

  const parc = useParcelamento(precos?.final ?? 0);

  /*
   * A cópia e a cotação leem a MESMA lista que entrou no preço, pelo mesmo
   * motivo da composição: instalação que não foi cobrada não pode ser
   * prometida ao cliente.
   */
  const extraInstalacao = precos?.extras.find((e) => e.chave === 'instalacao');

  const handleCopy = () => {
    if (!result || !precos || !result.produto_encontrado || !respostas) return;
    /*
     * A instalação aparece na cópia (mesmo critério do painel manual e do
     * adesivo no verso do Laser): o cliente precisa saber que a aplicação está
     * inclusa no valor, senão vira discussão na entrega.
     */
    const texto = `${titulo}
Medida: ${medidaTexto}${
      extraInstalacao
        ? `
Instalação inclusa: ${formatCurrency(extraInstalacao.valor)}`
        : ''
    }
Valor: ${formatCurrency(precos.final)}${parc.linhaCopia ? `
${parc.linhaCopia}` : ''}`;
    navigator.clipboard.writeText(texto).then(
      () => toast.success('Orçamento copiado!'),
      () => toast.error('Não foi possível copiar.')
    );
  };

  const handleAddCotacao = () => {
    if (!result || !precos || !result.produto_encontrado || !respostas) return;
    addItem({
      descricao: `${titulo} ${medidaTexto}${comMascara ? ' + máscara' : ''}${
        dificuldade === 'simples' ? '' : ` · recorte ${DIFICULDADE_LABEL[dificuldade].toLowerCase()}`
      }${extraInstalacao ? ' · com instalação' : ''}`,
      precoSemNota: precos.semNota,
      precoComNota: precos.comNota,
    });
    toast.success('Adicionado à cotação!');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
      {/* Entradas */}
      <div className="space-y-6">
        {seletorTipo}

        <p className="text-sm text-gray-500">
          Vinil recortado na plotter (letras, logos, cor sólida — sem impressão). O preço vem do
          motor de precificação da tabela real: custo do vinil + corte sobre a área recortada.
        </p>

        <div>
          <label htmlFor="material-rec" className="block text-sm font-medium text-gray-700 mb-3">
            {cores === 2 ? 'Material (1ª cor)' : 'Material'}
          </label>
          <select id="material-rec" value={produto} onChange={(e) => setProduto(e.target.value)} className={selectClass}>
            {materiais.length === 0 && <option value="">Carregando…</option>}
            {Object.entries(materiaisPorUso).map(([uso, itens]) => (
              <optgroup key={uso} label={USO_LABEL[uso] ?? uso}>
                {itens.map((m) => (
                  <option key={m.nome} value={m.nome}>{m.nome}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {cores === 2 && (
          <>
            <div>
              <label htmlFor="material-cor2-rec" className="block text-sm font-medium text-gray-700 mb-3">
                Material da 2ª cor
              </label>
              <select id="material-cor2-rec" value={produtoCor2} onChange={(e) => setProdutoCor2(e.target.value)} className={selectClass}>
                <option value="">Mesma da 1ª cor</option>
                {Object.entries(materiaisPorUso).map(([uso, itens]) => (
                  <optgroup key={uso} label={USO_LABEL[uso] ?? uso}>
                    {itens.map((m) => (
                      <option key={m.nome} value={m.nome}>{m.nome}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="percentual-cor2-rec" className="block text-sm font-medium text-gray-700 mb-3">
                Área da 2ª cor
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="percentual-cor2-rec"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  value={percentualCor2}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setPercentualCor2(Number.isFinite(v) ? Math.min(100, Math.max(1, v)) : 90);
                  }}
                  className="w-24"
                />
                <span className="text-sm text-gray-500">
                  % da área da 1ª cor (cada cor gasta quase o mesmo de material). Inclui registro fixo.
                </span>
              </div>
            </div>
          </>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">Modo de cálculo</label>
          <div className="grid grid-cols-2 gap-3">
            {([
              { value: 'medida', label: 'Por medida' },
              { value: 'linear', label: 'Medida linear (m)' },
            ] as const).map((mo) => (
              <OptionChip
                key={mo.value}
                active={modo === mo.value}
                onClick={() => setModo(mo.value)}
              >
                {mo.label}
              </OptionChip>
            ))}
          </div>
        </div>

        {modo === 'linear' ? (
          <div>
            <label htmlFor="metros-lineares-rec" className="block text-sm font-medium text-gray-700 mb-3">
              Metros lineares (m)
            </label>
            <Input id="metros-lineares-rec" type="number" min="0" step="0.01" value={metrosLineares} onChange={(e) => setMetrosLineares(e.target.value)} placeholder="0.00" />
            <p className="text-xs text-gray-500 mt-2">
              {larguraRolo > 0
                ? `Rolo de ${formatNumero(larguraRolo, 2)} m de largura${metrosLinearesNum > 0 ? ` — ${formatNumero(metrosLinearesNum, 2)} m lineares = ${formatNumero(metrosLinearesNum * larguraRolo, 3)} m²` : ''}.`
                : 'Selecione o material para calcular a partir da largura do rolo.'}
            </p>
          </div>
        ) : (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Dimensões (retângulo)</label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="recorte-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                  <Input id="recorte-largura" type="number" min="0" step="0.01" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label htmlFor="recorte-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                  <Input id="recorte-altura" type="number" min="0" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.00" />
                </div>
              </div>
            </div>
          </>
        )}

        <div>
          <label htmlFor="quantidade-rec" className="block text-sm font-medium text-gray-700 mb-3">Quantidade</label>
          <div className="flex items-center gap-2">
            <Input
              id="quantidade-rec"
              type="number"
              min="1"
              step="1"
              value={quantidade || ''}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setQuantidade(Number.isFinite(v) && v > 0 ? v : 1);
              }}
              className="w-24"
            />
            <span className="text-sm text-gray-500">unidades iguais — soma a área total (mínimo e registro valem uma vez).</span>
          </div>
        </div>

        {respostas && (
          <ResumoRespostas
            respostas={respostas}
            mostrarLaminacao={false}
            onAlterar={() => setAberto(true)}
          />
        )}

        <CalcCheckbox
          checked={comMascara}
          onCheckedChange={setComMascara}
          description="Marque quando o recorte for de aplicação (letras/logos que precisam de máscara)."
        >
          Máscara de transferência (papel)
        </CalcCheckbox>

        <DificuldadeBox
          config={config}
          nivel={dificuldade}
          onChange={setDificuldade}
          quantidade={qtd}
        />

        {respostas?.instalacao && valoresInstalacao.length > 0 && (
          <InstalacaoBox
            valores={valoresInstalacao}
            valor={respostas.instalacaoValor}
            onChange={(v) => setRespostas({ ...respostas, instalacaoValor: v })}
          />
        )}

        <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
          Emitir com nota fiscal
        </CalcCheckbox>

        <DeslocamentoField {...deslocamento} />
      </div>

      {/* Resultado */}
      <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

        {!(produto && entradaValida) ? (
          <p className="text-sm text-gray-500">
            Selecione o material e informe {modo === 'linear' ? 'os metros lineares' : 'as dimensões'} para ver o preço.
          </p>
        ) : loading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Calculando…
          </div>
        ) : error ? (
          <div className="flex items-start gap-2 text-sm text-red-600">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : !respostas ? (
          /*
           * Preço RETIDO até a pergunta ser respondida. Fica depois do `error`
           * de propósito: material não encontrado é informação que ele precisa
           * ver mesmo sem ter respondido nada.
           */
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Falta a pergunta do orçamento: a instalação externa não está na tabela por m², então
                o valor fica retido até você responder.
              </span>
            </div>
            <Button type="button" onClick={() => setAberto(true)} className="w-full">
              Responder a pergunta
            </Button>
          </div>
        ) : result && precos ? (
          !result.produto_encontrado ? (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{result.alerta || 'Material não encontrado na tabela.'}</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="text-xs uppercase tracking-wide text-gray-500">Preço de venda</div>
                <div className="text-3xl font-bold text-blue-600">{formatCurrency(precos.final)}</div>
                {incluirNota ? (
                  <div className="mt-1 text-xs text-gray-500">Nota fiscal incluída</div>
                ) : (
                  <div className="mt-1 text-xs text-amber-600 font-medium">
                    Sem nota fiscal — desconto de {formatCurrency(precos.descontoNota)}
                  </div>
                )}
                {qtd > 1 && (
                  <div className="mt-1 text-xs text-green-600 font-medium">
                    {qtd} un · unitário {formatCurrency(precos.final / qtd)}
                  </div>
                )}
              </div>

              {/* Composição (interno) */}
              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>{cores === 2 ? 'Material (1ª cor):' : 'Material:'}</span>
                  <span className="text-right">{result.produto_encontrado}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Área de vinil{qtd > 1 ? ` total (${qtd}×)` : ''}:</span>
                  <span>{formatNumero(num(result.area_adesivo_m2), 3)} m²</span>
                </div>
                {cores === 2 && (
                  <>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Material (2ª cor):</span>
                      <span className="text-right">{result.produto_cor2_encontrado}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Registro (2 cores):</span>
                      <span>{formatCurrency(num(result.custo_registro_2cores))}</span>
                    </div>
                  </>
                )}
                {result.usa_mascara && (
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Máscara de transferência:</span>
                    <span>{formatCurrency(num(result.custo_mascara) + num(result.custo_mascara_cor2))}</span>
                  </div>
                )}
                {precos.extras.map((extra) => (
                  <div key={extra.chave} className="flex justify-between text-sm text-gray-600">
                    <span>{extra.rotulo}</span>
                    <span>{formatCurrency(extra.valor)}</span>
                  </div>
                ))}
                {incluirDeslocamento && num(result.custo_deslocamento) > 0 && (
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Deslocamento:</span>
                    <span>{formatCurrency(num(result.custo_deslocamento))}</span>
                  </div>
                )}
              </div>

              <ParcelamentoBox parc={parc} />

              <div className="space-y-2">
                <Button type="button" variant="outline" onClick={handleAddCotacao} className="w-full">
                  <PlusCircle className="w-4 h-4" /> Adicionar à cotação
                </Button>
                <Button type="button" onClick={handleCopy} className="w-full">
                  <Copy className="w-4 h-4" /> Copiar orçamento
                </Button>
              </div>
            </div>
          )
        ) : null}
      </div>

      {/*
        * Só a instalação: `perguntaLaminacao` fica falso porque recorte não tem
        * laminação — a máscara de transferência (caixa acima) e o nível de
        * dificuldade já cobrem o que a laminação seria aqui.
        *
        * É janela modal (portal), então não ocupa célula desta grade.
        */}
      <PerguntasAdesivoDialog
        aberto={aberto}
        onOpenChange={setAberto}
        perguntaLaminacao={false}
        valoresInstalacao={valoresInstalacao}
        respostas={respostas}
        onConfirmar={confirmarRespostas}
      />
    </div>
  );
};

export default AdesivoRecorteEngineCalculator;

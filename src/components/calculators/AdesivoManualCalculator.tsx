import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, AdesivoConfig, ProductVariation, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { useDeslocamentoCep } from '../../hooks/useDeslocamentoCep';
import DeslocamentoField from './DeslocamentoField';
import AdesivoRecorteEngineCalculator from './AdesivoRecorteEngineCalculator';
import {
  DificuldadeBox,
  NivelDificuldade,
  custoDificuldade,
  dificuldadeIncompleta,
  DIFICULDADE_LABEL,
} from './DificuldadeRecorte';
import { CalcCheckbox, OptionChip, ChipProduto } from './CalcControls';
import {
  usePerguntasAdesivo,
  PerguntasAdesivoDialog,
  ResumoRespostas,
  InstalacaoBox,
  RespostasAdesivo,
} from './PerguntasAdesivo';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

// Adesivos (impresso + recorte) com preço MANUAL, definido em Configurações. A
// lista de tipos (nome, descrição, preço e ordem) vem de config.itens — editável
// em Configurações > Adesivos (renomear, reordenar, add/excluir); a ordem e os
// nomes refletem aqui. O preço com nota sai de um percentual único. Deslocamento
// opcional pelo fluxo por CEP, somado à parte (sem incidência de nota fiscal).
//
// EXCEÇÃO (a pedido do Étto): os tipos "Adesivo Recorte 1 Cor" e "Adesivo Recorte
// 2 Cores" voltaram ao MOTOR da skill (calc_adesivo_recorte) — ao selecioná-los, a
// calculadora renderiza o painel AdesivoRecorteEngineCalculator em vez do cálculo
// manual. O vínculo é por id (renomear/reordenar mantém), via RECORTE_ENGINE_CORES.
/*
 * Um extra é um custo que somamos por fora do preço/m² (bancada de recorte,
 * instalação, máscara). Carrega o rótulo junto com o valor de propósito: é assim
 * que a linha da composição e o valor somado no preço ficam sendo a mesma coisa.
 */
interface ExtraAdesivo {
  chave: 'bancada' | 'instalacao' | 'mascara';
  rotulo: string;
  valor: number;
}

interface Props {
  config: AdesivoConfig;
}

// Tipos de recorte precificados pelo motor da skill → nº de cores fixado pelo tipo.
const RECORTE_ENGINE_CORES: Record<string, 1 | 2> = { recorte1Cor: 1, recorte2Cores: 2 };

// Tipos manuais que ainda oferecem a caixa de máscara de transferência (por id).
// Recorte 1/2 cores saíram daqui (a máscara deles é tratada no motor); sobra o
// Refletivo, que continua manual.
const RECORTE_IDS = new Set(['refletivo']);

/*
 * LAMINAÇÃO: o par de tipos da tabela, não um adicional.
 *
 * Na aba Adesivos a laminação não é uma "função" que se liga — são DOIS itens
 * da lista com preços próprios, que o Étto mantém em Configurações: "Adesivo
 * Impresso" (R$100/m², só refilado) e "Adesivo Impresso Laminado Fosco ou
 * Brilho" (R$150/m²). Responder SIM troca o tipo selecionado de um para o
 * outro; a diferença de R$50/m² JÁ É o preço da laminação, posto por ele.
 *
 * Criar aqui um adicional de laminação por m² (como a Placa PS tem) daria dois
 * caminhos para o mesmo serviço — "Impresso + laminação" e "Impresso
 * Laminado" —, que concordariam só enquanto ninguém editasse um dos dois. É o
 * defeito de "dois preços para o mesmo serviço" que a Gráfica já custou a
 * evitar; por isso a resposta aponta para a tabela dele em vez de somar número
 * novo.
 *
 * ⚠️ Só este par tem versão laminada na tabela. Transparente, perfurado,
 * jateado, refletivo e imã não têm — para eles a pergunta não aparece, porque
 * perguntar sem ter com o que cobrar seria pior que não perguntar.
 */
const PAR_LAMINACAO = { sem: 'digital', com: 'digitalPeliculaTransparente' } as const;


const AdesivoManualCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const deslocamento = useDeslocamentoCep();
  const { incluirDeslocamento, custoDeslocamento } = deslocamento;
  const opcoes = useMemo<ProductVariation[]>(() => config.itens ?? [], [config.itens]);
  const [materialId, setMaterialId] = useState<string>(opcoes[0]?.id ?? '');
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [incluirMascara, setIncluirMascara] = useState<boolean>(false);
  const [dificuldade, setDificuldade] = useState<NivelDificuldade>('simples');
  // Nota fiscal ligada por padrão: o preço aparece SEMPRE com a alíquota embutida.
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const { addItem } = useCotacao();

  // Garante uma seleção válida quando a lista muda (renomear/reordenar/excluir).
  useEffect(() => {
    if (opcoes.length === 0) return;
    if (!opcoes.some((o) => o.id === materialId)) setMaterialId(opcoes[0].id);
  }, [opcoes, materialId]);

  const larguraNum = parseFloat(largura) || 0;
  const alturaNum = parseFloat(altura) || 0;
  const qtd = quantidade > 0 ? quantidade : 1;
  const custoDeslocamentoNum = parseFloat(custoDeslocamento) || 0;
  const entradaValida = larguraNum > 0 && alturaNum > 0;

  /*
   * Perguntas do orçamento (laminação / instalação). A chave carrega a medida
   * inteira: muda a cada tecla — o que adia a abertura enquanto ele digita — e
   * vira null quando a medida é apagada, zerando as respostas.
   */
  const chaveMedida = entradaValida ? `${largura}|${altura}|${quantidade}` : null;
  const { respostas, setRespostas, aberto, setAberto } = usePerguntasAdesivo(chaveMedida);

  const opcaoSel = opcoes.find((o) => o.id === materialId) ?? opcoes[0];
  // Recorte 1/2 cores: precificados pelo motor (renderiza outro painel).
  const engineCores = RECORTE_ENGINE_CORES[opcaoSel?.id ?? ''];
  const isEngine = engineCores !== undefined;
  const precoM2 = opcaoSel?.price ?? 0;
  const mascaraM2 = config.mascaraTransferenciaM2 || 0;
  /*
   * A pergunta da laminação só existe para o par Impresso / Impresso Laminado,
   * e só se os DOIS continuarem na lista: o Étto pode renomear, reordenar ou
   * excluir item em Configurações, e perguntar algo que não tem para onde
   * levar seria pior que não perguntar.
   */
  const perguntaLaminacao =
    (opcaoSel?.id === PAR_LAMINACAO.sem || opcaoSel?.id === PAR_LAMINACAO.com) &&
    opcoes.some((o) => o.id === PAR_LAMINACAO.sem) &&
    opcoes.some((o) => o.id === PAR_LAMINACAO.com);
  // valor zerado não é oferecido: é assim que se usa menos de quatro opções
  const valoresInstalacao = [
    config.instalacaoValor1,
    config.instalacaoValor2,
    config.instalacaoValor3,
    config.instalacaoValor4,
  ].filter((v) => (v || 0) > 0);
  const instalacao = respostas?.instalacao ? respostas.instalacaoValor : 0;

  /*
   * Responder a laminação TROCA O TIPO (ver PAR_LAMINACAO). É a única resposta
   * que mexe na tela: o chip do tipo muda junto, então o vendedor vê de onde
   * veio o preço novo em vez de só ver o número subir.
   */
  const confirmarRespostas = (r: RespostasAdesivo) => {
    setRespostas(r);
    setAberto(false);
    if (perguntaLaminacao) {
      const alvo = r.laminado ? PAR_LAMINACAO.com : PAR_LAMINACAO.sem;
      if (opcoes.some((o) => o.id === alvo)) setMaterialId(alvo);
    }
  };
  // Só os adesivos de recorte oferecem máscara de transferência.
  const mascaraDisponivel = RECORTE_IDS.has(opcaoSel?.id ?? '');
  const aplicarMascara = mascaraDisponivel && incluirMascara;
  /*
   * A dificuldade acompanha o recorte: é ele que tem bancada de limpar e
   * mascarar. Os adesivos impressos saem da máquina prontos. Mesmo conjunto
   * de ids da máscara — o único manual que é recorte hoje é o refletivo
   * (recorte 1 cor e 2 cores são o painel do motor, que tem o seu próprio).
   */
  const dificuldadeDisponivel = mascaraDisponivel;
  const custoBancada = dificuldadeDisponivel ? custoDificuldade(config, dificuldade, qtd) : null;
  const bancadaIncompleta =
    dificuldadeDisponivel && dificuldadeIncompleta(config, dificuldade, qtd);

  const calc = useMemo(() => {
    if (bancadaIncompleta) return null;
    if (!entradaValida || !opcaoSel) return null;
    const areaUnit = larguraNum * alturaNum;
    const areaTotal = areaUnit * qtd;
    const mascara = aplicarMascara ? mascaraM2 * areaTotal : 0;
    /*
     * Bancada e instalação entram como PRODUTO (antes da NF); só o
     * deslocamento é repasse e fica fora dela. A instalação é serviço que nós
     * prestamos e que vai na nota, ao contrário do custo de chegar lá — e
     * assim o desconto de "sem nota" continua sendo exatamente a alíquota do
     * total. A instalação NÃO multiplica pela quantidade: é valor fechado do
     * serviço.
     */
    const bancada = custoBancada?.total ?? 0;
    /*
     * Os extras vão numa LISTA só, e é ela que a composição renderiza: o MESMO
     * array é somado no preço. Devolvidos como números à parte, tirar um deles
     * da soma deixava a linha na tela anunciando valor que não estava no total
     * — a composição podia mentir sozinha, e só as verificações de preço
     * pegavam. Agora tirar o extra da conta tira a linha junto.
     */
    const extras: ExtraAdesivo[] = [];
    if (bancada > 0 && custoBancada) {
      extras.push({
        chave: 'bancada',
        rotulo: `Recorte ${DIFICULDADE_LABEL[custoBancada.nivel].toLowerCase()} (${custoBancada.minutosPeca.toLocaleString('pt-BR')} min/peça):`,
        valor: bancada,
      });
    }
    if (instalacao > 0) {
      extras.push({ chave: 'instalacao', rotulo: 'Instalação externa:', valor: instalacao });
    }
    if (mascara > 0) {
      extras.push({ chave: 'mascara', rotulo: 'Máscara de transferência:', valor: mascara });
    }
    const produtoSemNota =
      precoM2 * areaTotal + extras.reduce((soma, e) => soma + e.valor, 0);
    const desloc = incluirDeslocamento ? custoDeslocamentoNum : 0;
    const semNota = produtoSemNota + desloc;
    const comNota = produtoSemNota * (1 + aliquotaNf / 100) + desloc;
    const descontoNota = comNota - semNota; // valor exato da alíquota (repasse à parte)
    const final = incluirNota ? comNota : semNota;
    return { areaUnit, areaTotal, extras, produtoSemNota, desloc, semNota, comNota, descontoNota, final };
  }, [entradaValida, opcaoSel, larguraNum, alturaNum, qtd, precoM2, aplicarMascara, mascaraM2, incluirDeslocamento, custoDeslocamentoNum, incluirNota, custoBancada, bancadaIncompleta, aliquotaNf, instalacao]);

  /*
   * Sem resposta não há preço — é o pedido do Étto ("antes de mostrar o preço
   * abre esse popup"). Fechar a janela no Esc não responde por ele: o painel
   * mostra aviso e botão, em vez de assumir "não" no silêncio.
   */
  const temPreco = !!calc && calc.final > 0 && !!respostas;

  /*
   * A cópia e a cotação leem a MESMA lista que entrou no preço, pelo mesmo
   * motivo da composição: instalação que não foi cobrada não pode ser prometida
   * ao cliente.
   */
  const extraInstalacao = calc?.extras.find((e) => e.chave === 'instalacao');

  const descricao = useMemo(
    () =>
      `${opcaoSel?.label ?? 'Adesivo'} ${formatNumero(larguraNum, 2)}×${formatNumero(alturaNum, 2)}m${qtd > 1 ? ` (${qtd}un)` : ''}${
        custoBancada ? ` · recorte ${DIFICULDADE_LABEL[custoBancada.nivel].toLowerCase()}` : ''
      }${extraInstalacao ? ' · com instalação' : ''}`,
    [opcaoSel, larguraNum, alturaNum, qtd, custoBancada, extraInstalacao]
  );

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc || !opcaoSel) return;
    /*
     * A instalação aparece na cópia (mesmo critério do adesivo no verso do
     * Laser): o cliente precisa saber que a aplicação está inclusa no valor,
     * senão vira discussão na entrega. Continua sem "com/sem nota" e sem
     * linha de desconto, que são números internos.
     */
    const texto = `${opcaoSel.label}
Medida: ${formatNumero(larguraNum, 2)} x ${formatNumero(alturaNum, 2)} m — ${qtd} un${
      extraInstalacao ? `
Instalação inclusa: ${formatCurrency(extraInstalacao.valor)}` : ''
    }
Valor: ${formatCurrency(calc.final)}${parc.linhaCopia ? `
${parc.linhaCopia}` : ''}`;
    navigator.clipboard.writeText(texto).then(
      () => toast.success('Orçamento copiado!'),
      () => toast.error('Não foi possível copiar.')
    );
  };

  const handleAddCotacao = () => {
    if (!temPreco || !calc) return;
    addItem({ descricao, precoSemNota: calc.semNota, precoComNota: calc.comNota });
    toast.success('Adicionado à cotação!');
  };

  /*
   * Lista de tipos. Mora na COLUNA DA ESQUERDA das duas rotas (manual e motor).
   * Antes ficava em largura cheia ACIMA da grade, e empurrava o painel
   * "Orçamento" para baixo do fim da lista: o número que a tela existe para
   * mostrar só aparecia depois dos 10 itens. A pedido do Étto (07/12/26) o
   * painel começa no alto da direita, como nas outras abas, com a lista ao
   * lado — igual à Gráfica. No modo motor ela vai por `seletorTipo`, para o
   * seletor continuar visível: é ele que troca o corpo inteiro da tela.
   *
   * UMA coluna, não duas: o rótulo mais longo ("Adesivo Impresso Laminado
   * Fosco ou Brilho") não cabe em meia coluna, e o preço tem de ficar na mesma
   * linha do nome. Em largura cheia a lista ia em 2 colunas justamente porque
   * o chip chegava a 1118px; dentro da coluna isso deixou de ser problema.
   */
  const listaTipos = (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-3">Tipo de adesivo</label>
      {opcoes.length === 0 ? (
        <span className="text-sm text-gray-500">Nenhum tipo cadastrado — adicione em Configurações.</span>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {opcoes.map((o) => (
            <OptionChip key={o.id} onClick={() => setMaterialId(o.id)} active={materialId === o.id} variant="indigo">
              <ChipProduto
                label={o.label}
                descricao={o.description}
                preco={RECORTE_ENGINE_CORES[o.id] ? 'pelo motor' : formatCurrency(o.price)}
                unidade={RECORTE_ENGINE_CORES[o.id] ? undefined : '/m²'}
              />
            </OptionChip>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <h2 className="text-base font-semibold text-foreground mb-1">Adesivos</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Adesivo impresso e de recorte por m². Preços e ordem definidos em Configurações.
        </p>
      </div>

      {isEngine ? (
        <AdesivoRecorteEngineCalculator
          cores={engineCores}
          titulo={opcaoSel?.label ?? 'Adesivo de Recorte'}
          config={config}
          seletorTipo={listaTipos}
        />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          {/* Medida antes do tipo — mesma ordem da Lona (a pedido do Étto,
              30/10/26). No modo motor não aparece: o painel de recorte 1/2
              cores tem os campos de medida dele, com alternância entre medida
              e metro linear. */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Dimensões e quantidade</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="adesivo-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                <Input id="adesivo-largura" type="number" min="0" step="0.01" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label htmlFor="adesivo-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                <Input id="adesivo-altura" type="number" min="0" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label htmlFor="adesivo-quantidade" className="block text-xs text-gray-500 mb-1">Quantidade</label>
                <Input id="adesivo-quantidade" type="number" min="1" step="1" value={quantidade || ''} onChange={(e) => setQuantidade(parseInt(e.target.value) || 1)} placeholder="1" />
              </div>
            </div>
          </div>

          {respostas && (
            <ResumoRespostas
              respostas={respostas}
              mostrarLaminacao={perguntaLaminacao}
              onAlterar={() => setAberto(true)}
            />
          )}

          {listaTipos}
          {dificuldadeDisponivel && (
            <DificuldadeBox
              config={config}
              nivel={dificuldade}
              onChange={setDificuldade}
              quantidade={qtd}
            />
          )}

          {mascaraDisponivel && (
            <div>
              <CalcCheckbox checked={incluirMascara} onCheckedChange={setIncluirMascara}>
            Incluir máscara de transferência ({formatCurrency(mascaraM2)}/m²)
          </CalcCheckbox>
            </div>
          )}

          {respostas?.instalacao && valoresInstalacao.length > 0 && (
            <InstalacaoBox
              valores={valoresInstalacao}
              valor={respostas.instalacaoValor}
              onChange={(v) => setRespostas({ ...respostas, instalacaoValor: v })}
            />
          )}

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>

          <DeslocamentoField {...deslocamento} />
        </div>

        <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {bancadaIncompleta ? (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                Dificuldade escolhida sem tempo ou sem valor/hora — veja o aviso ao lado. O
                orçamento fica retido até os valores serem preenchidos em Configurações.
              </span>
            </div>
          ) : !entradaValida ? (
            <p className="text-sm text-gray-500">Informe as dimensões para ver o preço.</p>
          ) : !respostas ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Faltam as perguntas do orçamento: laminação e instalação mudam o preço da
                  tabela, então o valor fica retido até você responder.
                </span>
              </div>
              <Button type="button" onClick={() => setAberto(true)} className="w-full">
                Responder as perguntas
              </Button>
            </div>
          ) : temPreco && calc && opcaoSel ? (
            <div className="space-y-4">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="text-xs uppercase tracking-wide text-gray-500">Preço de venda</div>
                <div className="text-3xl font-bold text-blue-600">{formatCurrency(calc.final)}</div>
                {incluirNota ? (
                  <div className="mt-1 text-xs text-gray-500">Nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%) incluída</div>
                ) : (
                  <div className="mt-1 text-xs text-amber-600 font-medium">
                    Sem nota fiscal — desconto de {formatCurrency(calc.descontoNota)} ({aliquotaNf.toLocaleString('pt-BR')}%)
                  </div>
                )}
                {qtd > 1 && (
                  <div className="mt-1 text-xs text-green-600 font-medium">
                    {qtd} un · unitário {formatCurrency(calc.final / qtd)}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600"><span>Tipo:</span><span className="text-right">{opcaoSel.label}</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Preço/m²:</span><span>{formatCurrency(precoM2)}</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Área (un):</span><span>{formatNumero(calc.areaUnit, 2)} m²</span></div>
                {qtd > 1 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Área total:</span><span>{formatNumero(calc.areaTotal, 2)} m²</span></div>
                )}
                {calc.extras.map((extra) => (
                  <div key={extra.chave} className="flex justify-between text-sm text-gray-600"><span>{extra.rotulo}</span><span>{formatCurrency(extra.valor)}</span></div>
                ))}
                {incluirDeslocamento && calc.desloc > 0 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Deslocamento:</span><span>{formatCurrency(calc.desloc)}</span></div>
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
          ) : null}
        </div>
      </div>
      )}

      {/*
        * Fica FORA do `isEngine`: é janela modal, não ocupa lugar no layout, e
        * assim o ramo manual continua com a grade intocada.
        *
        * O `!isEngine` é necessário: o Recorte 1 e 2 Cores tem o diálogo DELE,
        * dentro do `AdesivoRecorteEngineCalculator`, com a pergunta da
        * instalação só (recorte não tem laminação). Dois diálogos montados ao
        * mesmo tempo abririam duas janelas sobre a mesma medida.
        */}
      {!isEngine && (
        <PerguntasAdesivoDialog
          aberto={aberto}
          onOpenChange={setAberto}
          perguntaLaminacao={perguntaLaminacao}
          valoresInstalacao={valoresInstalacao}
          respostas={respostas}
          onConfirmar={confirmarRespostas}
        />
      )}
    </div>
  );
};

export default AdesivoManualCalculator;

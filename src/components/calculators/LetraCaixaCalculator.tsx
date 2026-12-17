import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertTriangle, Copy, PlusCircle } from 'lucide-react';
import type { LetraCaixaConfig } from '../../types/pricing';
import { formatCurrency, ALIQUOTA_NF_MOTOR, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { supabase } from '../../lib/supabase/client';
import { useCotacao } from '../../contexts/CotacaoContext';
import { CalcCheckbox, ChipProduto, OptionChip, selectClass } from './CalcControls';
import EncaixeControles from './EncaixeControles';
import EncaixeVisual from './EncaixeVisual';
import { useEncaixeSvg } from '../../hooks/useEncaixeSvg';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import {
  precoPvc,
  precoPorAltura,
  temPrecoManual,
  temPrecoPvc,
  custoPintura,
  precoM2Pintura,
} from '../../lib/precoLetraCaixa';
import type { TipoPintura } from '../../lib/precoLetraCaixa';
import { toast } from 'sonner';

// Resultado da função calc_letra_caixa (via Edge Function calc-letra-caixa).
// Dois modelos: 'pvc_m2' (por m² da placa) e 'cm_altura' (por altura da letra ×
// nº de caracteres, com correção de largura). Campos numéricos podem chegar como string.
interface LetraResult {
  material_resultado?: string | null;
  modelo_calculo?: string | null;
  preco_cm_ou_m2_medio?: number | string;
  fator_largura_aplicado?: number | string;
  preco_por_letra?: number | string;
  preco_sem_iluminacao?: number | string;
  adicional_iluminacao?: number | string;
  preco_final?: number | string | null;
  preco_com_nota?: number | string | null;
  alerta?: string;
}

type Material = 'pvc' | 'acm' | 'galvanizado' | 'inox' | 'impressao_3d';
// Modo de iluminação:
//  - 'sem'     → sem iluminação (preço padrão)
//  - 'retro'   → retroiluminada (padrão +45%, via p_iluminado)
//  - 'frontal' → frontal acrílico (tabela própria, LED já incluso, sem +45%)
type Ilum = 'sem' | 'retro' | 'frontal';
// Como a área de PVC é obtida: medida digitada na mão, ou calculada a partir do
// encaixe das letras de um arquivo SVG na chapa.
type ModoPvc = 'manual' | 'arquivo';

/*
 * Pintura automotiva (PU), só no PVC — é onde existe área em m², que é de onde
 * sai o consumo de tinta. ACM/galvanizado/inox/3D são cobrados por altura da
 * letra e não têm área nenhuma no cálculo, então não há de onde tirar litro.
 */
const PINTURA_LABEL: Record<TipoPintura, string> = {
  sem: 'Sem pintura',
  simples: 'Tinta simples',
  especial: 'Tinta especial',
};

const PINTURA_AJUDA: Record<TipoPintura, string> = {
  sem: 'PVC na cor de fábrica',
  simples: 'cor padrão, pronta na loja',
  especial: 'cor sob encomenda, perolizado, candy',
};

const MATERIAL_LABEL: Record<Material, string> = {
  pvc: 'PVC',
  acm: 'ACM',
  galvanizado: 'Galvanizado',
  inox: 'Inox',
  impressao_3d: 'Impressão 3D',
};

// Modos de iluminação disponíveis por material (validado no motor da skill):
// ACM/Galvanizado têm os três; Inox só padrão; Impressão 3D só frontal;
// PVC (por m²) só sem/retro (backlight).
const ILUM_OPTS: Record<Material, Ilum[]> = {
  pvc: ['sem', 'retro'],
  acm: ['sem', 'retro', 'frontal'],
  galvanizado: ['sem', 'retro', 'frontal'],
  inox: ['sem', 'retro'],
  impressao_3d: ['frontal'],
};

const ILUM_LABEL: Record<Ilum, string> = {
  sem: 'Sem iluminação',
  retro: 'Retroiluminada (+45%)',
  frontal: 'Frontal acrílico',
};

const num = (v: number | string | undefined | null): number => Number(v ?? 0);

/*
 * Preço MANUAL por material (11/11/26, a pedido do Étto): quando a tabela do
 * material está preenchida em Configurações, a conta é local; quando não está,
 * a aba continua usando o motor da skill, como sempre fez.
 *
 * A migração é material a material de propósito — preencher as faixas de todos
 * de uma vez levaria a aba inteira a ficar sem preço até a última linha ser
 * digitada. O painel diz qual dos dois está valendo, para não haver dúvida.
 *
 * ⚠️ A alíquota de NF muda junto: o caminho manual usa a de **Configurações >
 * Pagamento > Nota fiscal** (`useAliquotaNf`, padrão 6%), e o do motor usa
 * `ALIQUOTA_NF_MOTOR` (9,31%), que a skill calcula e o app não mexe. Por isso
 * o rótulo da caixa de NF nesta aba troca conforme a origem do preço — é a
 * única tela do app em que os dois caminhos convivem.
 */
interface Props {
  config: LetraCaixaConfig;
}

const LetraCaixaCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const [material, setMaterial] = useState<Material>('pvc');
  const [iluminacao, setIluminacao] = useState<Ilum>('sem');
  // PVC (por m² da placa)
  const [espessuras, setEspessuras] = useState<number[]>([10, 20, 30]);
  const [espessura, setEspessura] = useState<number>(20);
  const [modoPvc, setModoPvc] = useState<ModoPvc>('manual');
  const [larguraPlaca, setLarguraPlaca] = useState<string>('');
  const [alturaPlaca, setAlturaPlaca] = useState<string>('');
  // Estado da precificação por arquivo. Vive aqui porque é compartilhado pelos
  // controles (coluna esquerda) e pela visualização (coluna direita).
  const enc = useEncaixeSvg();
  const encaixe = enc.areaOcupada;
  // ACM/Galvanizado/Inox/Impressão 3D (por altura da letra × nº de caracteres)
  const [alturaCm, setAlturaCm] = useState<string>('');
  const [nCaracteres, setNCaracteres] = useState<string>('');
  const [larguraTotalCm, setLarguraTotalCm] = useState<string>('');
  const [pintura, setPintura] = useState<TipoPintura>('sem');
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const [result, setResult] = useState<LetraResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const { addItem } = useCotacao();

  const isPvc = material === 'pvc';
  const larguraPlacaNum = parseFloat(larguraPlaca) || 0;
  const alturaPlacaNum = parseFloat(alturaPlaca) || 0;
  const alturaCmNum = parseFloat(alturaCm) || 0;
  const nCaracteresNum = parseInt(nCaracteres, 10) || 0;
  const larguraTotalCmNum = parseFloat(larguraTotalCm) || 0;

  const opcoesIlum = ILUM_OPTS[material];

  // O motor cobra o PVC por m² da placa (confirmado: linear na área, com piso de
  // projeto). Então a área do encaixe entra como largura = área, altura = 1 —
  // mesmo padrão das outras abas, e o mínimo é aplicado uma vez só.
  const usaArquivo = isPvc && modoPvc === 'arquivo';
  const larguraEnvio = usaArquivo ? encaixe?.areaM2 ?? 0 : larguraPlacaNum;
  const alturaEnvio = usaArquivo ? 1 : alturaPlacaNum;

  const entradaValida = isPvc
    ? larguraEnvio > 0 && alturaEnvio > 0
    : alturaCmNum > 0 && nCaracteresNum > 0;

  // Troca de material: mantém o modo de iluminação atual se for válido para o
  // novo material; senão cai para o primeiro disponível (ex.: Impressão 3D → frontal).
  const changeMaterial = (m: Material) => {
    setMaterial(m);
    setIluminacao((atual) => (ILUM_OPTS[m].includes(atual) ? atual : ILUM_OPTS[m][0]));
  };

  // Carrega as espessuras de PVC do motor (uma vez); mantém fallback.
  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('calc-letra-caixa', {
          body: { action: 'meta' },
        });
        if (!ativo) return;
        if (!error && Array.isArray(data?.espessurasPvc) && data.espessurasPvc.length > 0) {
          setEspessuras(data.espessurasPvc);
          setEspessura((e) => (data.espessurasPvc.includes(e) ? e : data.espessurasPvc[0]));
        }
      } catch {
        /* mantém fallback */
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  // Recalcula (com debounce) quando as entradas mudam.
  useEffect(() => {
    // com preço manual não há o que perguntar ao motor
    if (!entradaValida || usaManual) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const iluminado = iluminacao === 'retro';
        const tipoIluminacao = iluminacao === 'frontal' ? 'frontal_acrilico' : undefined;
        const body = isPvc
          ? {
              material,
              iluminado,
              larguraPlaca: larguraEnvio,
              alturaPlaca: alturaEnvio,
              espessura,
            }
          : {
              material,
              iluminado,
              tipoIluminacao,
              alturaCm: alturaCmNum,
              nCaracteres: nCaracteresNum,
              larguraTotalCm: larguraTotalCmNum > 0 ? larguraTotalCmNum : undefined,
            };
        const { data, error } = await supabase.functions.invoke('calc-letra-caixa', { body });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        setResult((data?.resultado as LetraResult) ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erro ao calcular o preço.');
        setResult(null);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [
    material,
    iluminacao,
    isPvc,
    larguraEnvio,
    alturaEnvio,
    espessura,
    alturaCmNum,
    nCaracteresNum,
    larguraTotalCmNum,
  ]);

  const ilumSuffix =
    iluminacao === 'retro' ? ' retroiluminada' : iluminacao === 'frontal' ? ' frontal acrílico' : '';

  const descricao = useMemo(() => {
    if (isPvc) {
      const medida = usaArquivo
        ? `${formatNumero(larguraEnvio, 3)}m² (${encaixe?.totalPecas ?? 0} peças)`
        : `${formatNumero(larguraPlacaNum, 2)}×${formatNumero(alturaPlacaNum, 2)}m`;
      const pinturaSuffix = pintura === 'sem' ? '' : ` + ${PINTURA_LABEL[pintura].toLowerCase()}`;
      return `Letra caixa PVC ${espessura}mm ${medida}${ilumSuffix}${pinturaSuffix}`;
    }
    return `Letra caixa ${MATERIAL_LABEL[material]} ${alturaCmNum}cm ${nCaracteresNum} letras${ilumSuffix}`;
  }, [
    isPvc,
    usaArquivo,
    encaixe,
    larguraEnvio,
    material,
    espessura,
    larguraPlacaNum,
    alturaPlacaNum,
    alturaCmNum,
    nCaracteresNum,
    ilumSuffix,
    pintura,
  ]);

  /*
   * Este material já tem preço manual? É o que decide tudo abaixo: com preço
   * manual a conta é local e o motor nem é chamado; sem, segue como sempre.
   */
  const usaManual = useMemo(() => {
    if (isPvc) return temPrecoPvc(config.pvcEspessuras.find((e) => e.id === String(espessura)));
    return temPrecoManual(config.materiais.find((m) => m.id === material));
  }, [isPvc, config, espessura, material]);

  const manual = useMemo(() => {
    if (!usaManual || !entradaValida) return null;
    return isPvc
      ? precoPvc(config, String(espessura), larguraEnvio * alturaEnvio, iluminacao)
      : precoPorAltura(config, material, alturaCmNum, nCaracteresNum, iluminacao);
  }, [
    usaManual, entradaValida, isPvc, config, espessura, larguraEnvio, alturaEnvio,
    material, alturaCmNum, nCaracteresNum, iluminacao,
  ]);

  /*
   * Pintura. A área pintada é a MESMA área de material que está sendo cobrada
   * (ver o comentário em precoLetraCaixa.ts: o retalho não pintado compensa as
   * laterais da letra, que a área da chapa não vê).
   */
  const areaPintavel = isPvc ? larguraEnvio * alturaEnvio : 0;
  const custoTinta = useMemo(
    () => (isPvc ? custoPintura(config, pintura, areaPintavel) : null),
    [isPvc, config, pintura, areaPintavel]
  );
  /*
   * Pintura escolhida que não tem como ser precificada (algum número zerado em
   * Configurações). Não pode virar pintura de graça: o orçamento sairia mais
   * barato do que o serviço, em silêncio. Então bloqueia o preço e avisa.
   */
  const pinturaIncompleta = isPvc && pintura !== 'sem' && areaPintavel > 0 && custoTinta === null;

  // Preço válido: motor pode retornar preco_final nulo quando não há referência
  // de mercado (ex.: altura fora da faixa pesquisada) — nesse caso mostramos o alerta.
  const temPreco =
    !pinturaIncompleta &&
    (usaManual
      ? !!manual && manual.total > 0
      : !!result && result.preco_final != null && num(result.preco_final) > 0);

  const precos = useMemo(() => {
    if (!temPreco) return null;
    /*
     * A pintura entra DEPOIS do piso de projeto. Se entrasse antes, um letreiro
     * pequeno teria a pintura engolida pelo piso — material R$100 + pintura R$50
     * continuaria dando os R$300 do piso, e a tinta sairia de graça.
     *
     * No caminho do motor ela leva a NF do motor, e no manual a dos manuais, para
     * o desconto de "sem nota" continuar sendo exatamente a alíquota do total.
     */
    const tinta = custoTinta?.total ?? 0;
    if (usaManual && manual) {
      // manual: a NF é a do campo de Configurações, não a do motor
      const semNota = manual.total + tinta;
      const comNota = semNota * (1 + aliquotaNf / 100);
      return { semNota, comNota, descontoNota: comNota - semNota, final: incluirNota ? comNota : semNota };
    }
    if (!result) return null;
    const semNota = num(result.preco_final) + tinta;
    const comNota = num(result.preco_com_nota) + tinta * (1 + ALIQUOTA_NF_MOTOR / 100);
    return { semNota, comNota, descontoNota: comNota - semNota, final: incluirNota ? comNota : semNota };
  }, [temPreco, usaManual, manual, result, incluirNota, custoTinta, aliquotaNf]);

  const parc = useParcelamento(precos?.final ?? 0);

  const handleCopy = () => {
    if (!precos) return;
    // Cópia limpa (vai para o cliente): medida e valor, sem a conta por trás.
    const detalhe = isPvc
      ? usaArquivo
        ? `Material: ${formatNumero(larguraEnvio, 2)} m² de PVC ${espessura}mm`
        : `Placa: ${formatNumero(larguraPlacaNum, 2)} x ${formatNumero(alturaPlacaNum, 2)} m (${espessura}mm)`
      : `Letras: ${nCaracteresNum} × ${alturaCmNum} cm de altura`;
    const linhaPintura = custoTinta ? `
Pintura automotiva (PU) — ${PINTURA_LABEL[custoTinta.tipo].toLowerCase()}` : '';
    const texto = `Letra Caixa — ${MATERIAL_LABEL[material]}${ilumSuffix}
${detalhe}${linhaPintura}
Valor: ${formatCurrency(precos.final)}${parc.linhaCopia ? `
${parc.linhaCopia}` : ''}`;
    navigator.clipboard.writeText(texto).then(
      () => toast.success('Orçamento copiado!'),
      () => toast.error('Não foi possível copiar.')
    );
  };

  const handleAddCotacao = () => {
    if (!precos) return;
    addItem({
      descricao,
      precoSemNota: precos.semNota,
      precoComNota: precos.comNota,
    });
    toast.success('Adicionado à cotação!');
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <p className="text-sm text-muted-foreground max-w-3xl">
          Escolha o material. PVC é por m² da placa; ACM, galvanizado, inox e impressão 3D são por
          altura da letra × nº de caracteres (com correção de largura). Preço do motor de precificação.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        {/* Entradas */}
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Material</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(['pvc', 'acm', 'galvanizado', 'inox', 'impressao_3d'] as const).map((m) => (
                <OptionChip key={m} onClick={() => changeMaterial(m)} active={material === m} variant="neutral">
                  {MATERIAL_LABEL[m]}
                </OptionChip>
              ))}
            </div>
          </div>

          {isPvc ? (
            <>
              <div>
                <label htmlFor="espessura" className="block text-sm font-medium text-gray-700 mb-3">
                  Espessura
                </label>
                <select
                  id="espessura"
                  value={espessura}
                  onChange={(e) => setEspessura(Number(e.target.value))}
                  className={selectClass}
                >
                  {espessuras.map((mm) => (
                    <option key={mm} value={mm}>
                      {mm} mm
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Como medir o material
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <OptionChip
                    onClick={() => setModoPvc('manual')}
                    active={modoPvc === 'manual'}
                    variant="neutral"
                  >
                    Medida da placa
                  </OptionChip>
                  <OptionChip
                    onClick={() => setModoPvc('arquivo')}
                    active={modoPvc === 'arquivo'}
                    variant="neutral"
                  >
                    Pelo arquivo (SVG/DXF)
                  </OptionChip>
                </div>
              </div>

              {modoPvc === 'manual' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Dimensões da placa
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="letra-caixa-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                      <Input
                        id="letra-caixa-largura"
                        type="number"
                        min="0"
                        step="0.01"
                        value={larguraPlaca}
                        onChange={(e) => setLarguraPlaca(e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label htmlFor="letra-caixa-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                      <Input
                        id="letra-caixa-altura"
                        type="number"
                        min="0"
                        step="0.01"
                        value={alturaPlaca}
                        onChange={(e) => setAlturaPlaca(e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  {larguraPlacaNum > 0 && alturaPlacaNum > 0 && (
                    <p className="text-sm text-gray-600 mt-2">
                      Área: {formatNumero(larguraPlacaNum * alturaPlacaNum, 2)} m²
                    </p>
                  )}
                </div>
              ) : (
                <EncaixeControles enc={enc} />
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="altura-cm" className="block text-sm font-medium text-gray-700 mb-3">
                    Altura da letra (cm)
                  </label>
                  <Input
                    id="altura-cm"
                    type="number"
                    min="0"
                    step="1"
                    value={alturaCm}
                    onChange={(e) => setAlturaCm(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div>
                  <label htmlFor="n-caracteres" className="block text-sm font-medium text-gray-700 mb-3">
                    Nº de caracteres
                  </label>
                  <Input
                    id="n-caracteres"
                    type="number"
                    min="1"
                    step="1"
                    value={nCaracteres}
                    onChange={(e) => setNCaracteres(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="largura-total" className="block text-sm font-medium text-gray-700 mb-3">
                  Largura total do conjunto (cm) — opcional
                </label>
                <Input
                  id="largura-total"
                  type="number"
                  min="0"
                  step="1"
                  value={larguraTotalCm}
                  onChange={(e) => setLarguraTotalCm(e.target.value)}
                  placeholder="0"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Corrige a distorção de largura: letras estreitas (I, 1) custam menos; largas (M, W),
                  mais. Sem isso, assume proporção padrão.
                </p>
              </div>
            </>
          )}

          {/* Iluminação */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Iluminação</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {opcoesIlum.map((op) => (
                <OptionChip key={op} onClick={() => setIluminacao(op)} active={iluminacao === op} variant="neutral">
                  {ILUM_LABEL[op]}
                </OptionChip>
              ))}
            </div>
            {iluminacao === 'frontal' && (
              <p className="text-xs text-gray-500 mt-2">
                Face de acrílico iluminada por LED. O preço de mercado já inclui LED, fonte e
                instalação — sem adicional separado.
              </p>
            )}
            {material === 'impressao_3d' && (
              <p className="text-xs text-gray-500 mt-2">
                Impressão 3D é fornecida apenas em frontal acrílico.
              </p>
            )}
          </div>

          {/*
            * Pintura automotiva — só no PVC. É o único material da aba com área
            * em m², e é da área que sai o consumo de tinta. Nos outros (por
            * altura da letra) não há área nenhuma na conta, então não haveria de
            * onde tirar litro sem inventar número.
            */}
          {isPvc && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Pintura automotiva (PU)
              </label>
              <div className="grid grid-cols-1 gap-3">
                {(['sem', 'simples', 'especial'] as const).map((t) => {
                  const m2 = precoM2Pintura(config, t);
                  return (
                    <OptionChip
                      key={t}
                      onClick={() => setPintura(t)}
                      active={pintura === t}
                      variant="indigo"
                    >
                      <ChipProduto
                        label={PINTURA_LABEL[t]}
                        descricao={PINTURA_AJUDA[t]}
                        preco={
                          t === 'sem'
                            ? '—'
                            : m2 === null
                              ? 'preço não definido'
                              : formatCurrency(m2)
                        }
                        unidade={t !== 'sem' && m2 !== null ? '/m²' : undefined}
                      />
                    </OptionChip>
                  );
                })}
              </div>
              {custoTinta && (
                <p className="text-xs text-gray-500 mt-2">
                  {formatNumero(areaPintavel, 2)} m² ×{' '}
                  {config.pinturaDemaos.toLocaleString('pt-BR')} demãos a{' '}
                  {config.pinturaRendimentoM2L.toLocaleString('pt-BR')} m²/L ={' '}
                  {formatNumero(custoTinta.litros, 2)} L (
                  {formatNumero(custoTinta.latas, 1)} latas de 1/4) ={' '}
                  {formatCurrency(custoTinta.custoTinta)} de tinta ×{' '}
                  {config.pinturaMultiplicador.toLocaleString('pt-BR')} ={' '}
                  {formatCurrency(custoTinta.total)}
                </p>
              )}
              {pinturaIncompleta && (
                <div className="flex items-start gap-2 mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    Falta um número da pintura em Configurações &gt; Produtos &gt; Letra Caixa
                    (preço da lata, litros, rendimento, demãos ou multiplicador). Enquanto estiver
                    zerado, este orçamento não sai — a tinta não pode entrar de graça.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* a alíquota muda com a origem do preço: a do campo no manual,
              9,31% no motor. A caixa dizia 9,31% fixo e o painel ao lado dizia
              outro número no mesmo instante — dois números para a mesma nota,
              na mesma tela. */}
          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal (
            {(usaManual ? aliquotaNf : ALIQUOTA_NF_MOTOR).toLocaleString('pt-BR')}%)
          </CalcCheckbox>
        </div>

        {/* Resultado */}
        <div className="space-y-6">
          {usaArquivo && <EncaixeVisual enc={enc} />}

          <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {!entradaValida ? (
            <p className="text-sm text-gray-500">
              {usaArquivo
                ? 'Envie o arquivo e organize as peças na chapa para ver o preço.'
                : isPvc
                  ? 'Informe as dimensões da placa para ver o preço.'
                  : 'Informe a altura da letra e o nº de caracteres para ver o preço.'}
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
          ) : result || usaManual ? (
            <div className="space-y-4">
              {result?.alerta && result.alerta.trim() !== '' && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{result.alerta}</span>
                </div>
              )}

              {pinturaIncompleta && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    Pintura escolhida sem preço definido — veja o aviso ao lado. O orçamento fica
                    retido até os números da pintura serem preenchidos em Configurações.
                  </span>
                </div>
              )}

              {usaManual && !manual && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    Preço não definido para esta combinação. Defina em Configurações &gt; Produtos &gt;
                    Letra Caixa — enquanto estiver em branco, este orçamento não sai.
                  </span>
                </div>
              )}

              {temPreco && precos && (
                <>
                  {/* Preço principal */}
                  <div className="bg-white rounded-lg border border-gray-200 p-4">
                    <div className="text-xs uppercase tracking-wide text-gray-500">Preço de venda</div>
                    <div className="text-3xl font-bold text-blue-600">{formatCurrency(precos.final)}</div>
                    {incluirNota ? (
                      <div className="mt-1 text-xs text-gray-500">
                        Nota fiscal ({(usaManual ? aliquotaNf : ALIQUOTA_NF_MOTOR).toLocaleString('pt-BR')}%) incluída
                      </div>
                    ) : (
                      <div className="mt-1 text-xs text-amber-600 font-medium">
                        Sem nota fiscal — desconto de {formatCurrency(precos.descontoNota)} (
                        {(usaManual ? aliquotaNf : ALIQUOTA_NF_MOTOR).toLocaleString('pt-BR')}%)
                      </div>
                    )}
                  </div>

                  {/* Composição */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Material:</span>
                      <span>{MATERIAL_LABEL[material]}{isPvc ? ` ${espessura}mm` : ''}</span>
                    </div>
                    {isPvc ? (
                      <>
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>{usaManual ? 'Preço' : 'Preço de mercado'}:</span>
                          <span>
                            {formatCurrency(
                              usaManual ? (manual?.precoUnitario ?? 0) : num(result?.preco_cm_ou_m2_medio)
                            )}
                            /m²
                          </span>
                        </div>
                        {usaArquivo && encaixe && (
                          <>
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Material cobrado:</span>
                              <span>{formatNumero(encaixe.areaM2, 3)} m²</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Peças encaixadas:</span>
                              <span>
                                {encaixe.totalPecas} em {encaixe.totalFolhas}{' '}
                                {encaixe.totalFolhas === 1 ? 'chapa' : 'chapas'}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Aproveitamento:</span>
                              <span>{formatNumero(encaixe.aproveitamento * 100, 1)}%</span>
                            </div>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>{usaManual ? 'Preço da faixa' : 'Preço médio'}:</span>
                          <span>
                            {formatCurrency(
                              usaManual ? (manual?.precoUnitario ?? 0) : num(result?.preco_cm_ou_m2_medio)
                            )}
                            /cm
                          </span>
                        </div>
                        {usaManual ? (
                          manual?.faixaUsada && (
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Faixa de altura:</span>
                              <span>{manual.faixaUsada}</span>
                            </div>
                          )
                        ) : (
                          <div className="flex justify-between text-sm text-gray-600">
                            <span>Fator de largura:</span>
                            <span>×{formatNumero(num(result?.fator_largura_aplicado), 2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>Preço por letra:</span>
                          <span>
                            {formatCurrency(
                              usaManual
                                ? (manual?.base ?? 0) / Math.max(1, nCaracteresNum)
                                : num(result?.preco_por_letra)
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>Caracteres:</span>
                          <span>{nCaracteresNum}</span>
                        </div>
                      </>
                    )}
                    {(usaManual ? (manual?.adicionalIluminacao ?? 0) : num(result?.adicional_iluminacao)) > 0 && (
                      <>
                        <div className="flex justify-between text-sm text-gray-600 pt-1 border-t border-gray-200">
                          <span>Sem iluminação:</span>
                          <span>
                            {formatCurrency(
                              usaManual ? (manual?.base ?? 0) : num(result?.preco_sem_iluminacao)
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>
                            Adicional iluminação (+
                            {usaManual ? config.retroPercentual.toLocaleString('pt-BR') : '45'}%):
                          </span>
                          <span>
                            {formatCurrency(
                              usaManual
                                ? (manual?.adicionalIluminacao ?? 0)
                                : num(result?.adicional_iluminacao)
                            )}
                          </span>
                        </div>
                      </>
                    )}
                    {usaManual && manual?.pisoAplicado && (
                      <div className="flex justify-between text-sm text-amber-600 font-medium pt-1 border-t border-gray-200">
                        <span>Piso de projeto aplicado:</span>
                        <span>{formatCurrency(config.pvcPisoProjeto)}</span>
                      </div>
                    )}
                    {custoTinta && (
                      <div className="flex justify-between text-sm text-gray-600 pt-1 border-t border-gray-200">
                        <span>
                          Pintura PU — {PINTURA_LABEL[custoTinta.tipo].toLowerCase()} (
                          {formatCurrency(custoTinta.precoM2)}/m²):
                        </span>
                        <span>{formatCurrency(custoTinta.total)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs text-gray-400 pt-1">
                      <span>Origem do preço:</span>
                      <span>{usaManual ? 'tabela em Configurações' : 'motor de precificação'}</span>
                    </div>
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
                </>
              )}
            </div>
          ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LetraCaixaCalculator;

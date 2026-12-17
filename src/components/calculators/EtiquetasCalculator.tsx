import React, { useMemo, useState } from 'react';
import { Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, EtiquetasConfig, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { CalcCheckbox, OptionChip } from './CalcControls';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

// Calculadora de Etiquetas/Rótulos — preço MANUAL, definido em Configurações
// (config.etiquetas), NÃO pelo motor da skill. Preço por unidade = área da
// etiqueta (largura×altura) × R$/m², com um piso por unidade (etiquetas pequenas
// caem no piso, ex.: 2×2cm). Medida e quantidade são livres (campos no topo); as
// caixas de tamanho fixo e os lotes são apenas atalhos. Sem deslocamento.
interface Props {
  config: EtiquetasConfig;
}

// Medidas fixas (cm) — atalhos que preenchem largura×altura.
const TAMANHOS_FIXOS: { largura: number; altura: number }[] = [
  { largura: 2, altura: 2 },
  { largura: 3, altura: 3 },
  { largura: 4, altura: 4 },
  { largura: 5, altura: 5 },
  { largura: 6, altura: 6 },
  { largura: 7, altura: 7 },
  { largura: 8, altura: 8 },
  { largura: 9, altura: 9 },
  { largura: 10, altura: 10 },
  { largura: 15, altura: 15 },
];

// Lotes de quantidade — atalhos que preenchem a quantidade.
const LOTES = [100, 250, 500, 1000];


const EtiquetasCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [quantidade, setQuantidade] = useState<string>('');
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const { addItem } = useCotacao();

  const larguraCm = parseFloat(largura) || 0;
  const alturaCm = parseFloat(altura) || 0;
  const qtd = parseInt(quantidade) || 0;
  const precoM2 = config.precoM2 || 0;
  const minUn = config.minPorUnidade || 0;
  const entradaValida = larguraCm > 0 && alturaCm > 0 && qtd > 0;

  const calc = useMemo(() => {
    if (!entradaValida) return null;
    const areaUnit = (larguraCm / 100) * (alturaCm / 100); // m² por etiqueta
    const precoUnitCalc = areaUnit * precoM2;
    const pisoAplicado = precoUnitCalc < minUn;
    const precoUnit = Math.max(precoUnitCalc, minUn);
    const semNota = precoUnit * qtd;
    const comNota = semNota * (1 + aliquotaNf / 100);
    const descontoNota = comNota - semNota;
    const final = incluirNota ? comNota : semNota;
    return { areaUnit, precoUnitCalc, precoUnit, pisoAplicado, semNota, comNota, descontoNota, final };
  }, [entradaValida, larguraCm, alturaCm, qtd, precoM2, minUn, incluirNota, aliquotaNf]);

  const temPreco = !!calc && calc.final > 0;

  const descricao = useMemo(
    () => `Etiquetas ${larguraCm}×${alturaCm}cm — ${qtd} un`,
    [larguraCm, alturaCm, qtd]
  );

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc) return;
    const texto = `Etiquetas/Rótulos
Medida: ${larguraCm}×${alturaCm} cm — ${qtd} un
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

  const tamanhoAtivo = (t: { largura: number; altura: number }) =>
    larguraCm === t.largura && alturaCm === t.altura;

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <h2 className="text-base font-semibold text-foreground mb-1">Etiquetas / Rótulos</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Preço por área ({formatCurrency(precoM2)}/m²), com mínimo de {formatCurrency(minUn)} por unidade.
          Digite a medida e a quantidade, ou use os atalhos abaixo.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Medida e quantidade</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="etiqueta-largura" className="block text-xs text-gray-500 mb-1">Largura (cm)</label>
                <Input id="etiqueta-largura" type="number" min="0" step="0.1" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.0" />
              </div>
              <div>
                <label htmlFor="etiqueta-altura" className="block text-xs text-gray-500 mb-1">Altura (cm)</label>
                <Input id="etiqueta-altura" type="number" min="0" step="0.1" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.0" />
              </div>
              <div>
                <label htmlFor="etiqueta-quantidade" className="block text-xs text-gray-500 mb-1">Quantidade</label>
                <Input id="etiqueta-quantidade" type="number" min="1" step="1" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} placeholder="0" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Tamanhos (atalho)</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {TAMANHOS_FIXOS.map((t) => (
                <OptionChip key={`${t.largura}x${t.altura}`} onClick={() => { setLargura(String(t.largura)); setAltura(String(t.altura)); }} active={tamanhoAtivo(t)} variant="indigo">
                  {t.largura}×{t.altura}cm
                </OptionChip>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Quantidade (lote, atalho)</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {LOTES.map((l) => (
                <OptionChip key={l} onClick={() => setQuantidade(String(l))} active={qtd === l} variant="indigo">
                  {l} un
                </OptionChip>
              ))}
            </div>
          </div>

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>
        </div>

        <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {!entradaValida ? (
            <p className="text-sm text-gray-500">Informe a medida e a quantidade para ver o preço.</p>
          ) : temPreco && calc ? (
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
                <div className="mt-1 text-xs text-green-600 font-medium">
                  {qtd} un · unitário {formatCurrency(calc.precoUnit)}
                </div>
                {calc.pisoAplicado && (
                  <div className="mt-1 text-xs text-amber-600 font-medium">
                    Mínimo de {formatCurrency(minUn)}/unidade aplicado.
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600"><span>Tamanho:</span><span>{larguraCm}×{alturaCm} cm</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Área (un):</span><span>{formatNumero(calc.areaUnit, 4)} m²</span></div>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Preço por área:</span>
                  <span className={calc.pisoAplicado ? 'line-through text-gray-400' : ''}>{formatCurrency(calc.precoUnitCalc)}/un</span>
                </div>
                {calc.pisoAplicado && (
                  <div className="flex justify-between text-sm text-amber-600 font-medium"><span>Mínimo por unidade:</span><span>{formatCurrency(minUn)}/un</span></div>
                )}
                <div className="flex justify-between text-sm text-gray-600"><span>Quantidade:</span><span>{qtd} un</span></div>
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
    </div>
  );
};

export default EtiquetasCalculator;

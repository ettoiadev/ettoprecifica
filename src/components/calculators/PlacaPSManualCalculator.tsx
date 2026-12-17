import React, { useEffect, useMemo, useState } from 'react';
import { Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, PlacaPSConfig, ProductVariation, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { Input } from '../ui/input';
import { CalcCheckbox, OptionChip, ChipProduto } from './CalcControls';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

// Placa em PS com preço MANUAL, definido em Configurações (config.placaPS), NÃO
// pelo motor da skill. Os tipos (nome/descrição/preço/ordem) vêm da lista editável
// `config.placaPS.itens`; o preço com nota sai de um percentual único. Sem
// deslocamento (PS nunca teve). Mesmo padrão da Lona/Adesivo.
interface Props {
  config: PlacaPSConfig;
}

const PlacaPSManualCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const opcoes = useMemo<ProductVariation[]>(() => config.itens ?? [], [config.itens]);
  const [tipo, setTipo] = useState<string>(opcoes[0]?.id ?? '');
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [laminacao, setLaminacao] = useState<boolean>(false);
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const { addItem } = useCotacao();

  useEffect(() => {
    if (opcoes.length === 0) return;
    if (!opcoes.some((o) => o.id === tipo)) setTipo(opcoes[0].id);
  }, [opcoes, tipo]);

  const larguraNum = parseFloat(largura) || 0;
  const alturaNum = parseFloat(altura) || 0;
  const qtd = quantidade > 0 ? quantidade : 1;
  const entradaValida = larguraNum > 0 && alturaNum > 0;

  const opcaoSel = opcoes.find((o) => o.id === tipo) ?? opcoes[0];
  const precoM2Base = opcaoSel?.price ?? 0;
  // Laminação é adicional por m² somado ao preço/m² da placa (mesmo modelo da
  // laca de proteção da Lona). Valor editável em Configurações > Placa PS.
  const precoM2Laminacao = laminacao ? config.laminacaoM2 || 0 : 0;
  const precoM2 = precoM2Base + precoM2Laminacao;

  const calc = useMemo(() => {
    if (!entradaValida) return null;
    const areaUnit = larguraNum * alturaNum;
    const areaTotal = areaUnit * qtd;
    const semNota = precoM2 * areaTotal;
    const comNota = semNota * (1 + aliquotaNf / 100);
    const descontoNota = comNota - semNota;
    const final = incluirNota ? comNota : semNota;
    return {
      areaUnit,
      areaTotal,
      adicionalLaminacao: precoM2Laminacao * areaTotal,
      semNota,
      comNota,
      descontoNota,
      final,
    };
  }, [entradaValida, larguraNum, alturaNum, qtd, precoM2, precoM2Laminacao, incluirNota, aliquotaNf]);

  const temPreco = !!calc && calc.final > 0;

  const descricao = useMemo(
    () =>
      `${opcaoSel?.label ?? 'Placa PS'}${laminacao ? ' + laminação' : ''} ${formatNumero(larguraNum, 2)}×${formatNumero(alturaNum, 2)}m${qtd > 1 ? ` (${qtd}un)` : ''}`,
    [opcaoSel, laminacao, larguraNum, alturaNum, qtd]
  );

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc) return;
    const texto = `${opcaoSel?.label ?? 'Placa PS'}${laminacao ? ' + Laminação' : ''}
Medida: ${formatNumero(larguraNum, 2)} x ${formatNumero(alturaNum, 2)} m — ${qtd} un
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

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <h2 className="text-base font-semibold text-foreground mb-1">Placa em PS</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Placa de PS com impressão digital adesivada, por m². Preços definidos manualmente em Configurações.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Dimensões e quantidade</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="placa-ps-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                <Input id="placa-ps-largura" type="number" min="0" step="0.01" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label htmlFor="placa-ps-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                <Input id="placa-ps-altura" type="number" min="0" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label htmlFor="placa-ps-quantidade" className="block text-xs text-gray-500 mb-1">Quantidade</label>
                <Input id="placa-ps-quantidade" type="number" min="1" step="1" value={quantidade || ''} onChange={(e) => setQuantidade(parseInt(e.target.value) || 1)} placeholder="1" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Tipo de placa</label>
            <div className="grid grid-cols-1 gap-2">
              {opcoes.length === 0 ? (
                <span className="text-sm text-gray-500">Nenhum tipo cadastrado — adicione em Configurações.</span>
              ) : opcoes.map((o) => (
                <OptionChip key={o.id} variant="indigo" active={tipo === o.id} onClick={() => setTipo(o.id)}>
                  <ChipProduto label={o.label} descricao={o.description} preco={formatCurrency(o.price)} unidade="/m²" />
                </OptionChip>
              ))}
            </div>
          </div>

          <CalcCheckbox checked={laminacao} onCheckedChange={setLaminacao}>
            Laminação — {formatCurrency(config.laminacaoM2 || 0)}/m²
          </CalcCheckbox>

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>
        </div>

        <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {!entradaValida ? (
            <p className="text-sm text-gray-500">Informe as dimensões para ver o preço.</p>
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
                <div className="flex justify-between text-sm text-gray-600"><span>Placa:</span><span className="text-right">{opcaoSel.label}</span></div>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Preço/m²:</span>
                  <span>
                    {formatCurrency(precoM2)}
                    {laminacao && (
                      <span className="text-gray-500">
                        {' '}({formatCurrency(precoM2Base)} + {formatCurrency(precoM2Laminacao)})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sm text-gray-600"><span>Área (un):</span><span>{formatNumero(calc.areaUnit, 2)} m²</span></div>
                {qtd > 1 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Área total:</span><span>{formatNumero(calc.areaTotal, 2)} m²</span></div>
                )}
                {laminacao && calc.adicionalLaminacao > 0 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Laminação:</span><span>{formatCurrency(calc.adicionalLaminacao)}</span></div>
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
    </div>
  );
};

export default PlacaPSManualCalculator;

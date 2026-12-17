import React, { useEffect, useMemo, useState } from 'react';
import { Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, DtfConfig, ProductVariation, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { CalcCheckbox, OptionChip, ChipProduto } from './CalcControls';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

// DTF com preço MANUAL, definido em Configurações (config.dtf), NÃO pelo motor da
// skill. Cobrado por METRO LINEAR. Os tipos (nome/descrição=largura/preço/ordem)
// vêm da lista editável `config.dtf.itens`. "Uber" (busca do material) é um
// adicional opcional de valor editável. Sem deslocamento. O preço com nota sai de
// um percentual único.
interface Props {
  config: DtfConfig;
}

// Mínimo de impressão (metros lineares) por tipo, por id. O DTF UV tem mínimo de
// 35cm; cobra o equivalente quando o pedido é menor. (Mapa por id: renomear o tipo
// mantém o mínimo; um tipo novo/reincluído fica sem mínimo até ser mapeado aqui.)
const MIN_METROS: Record<string, number> = { uvPremium: 0.35 };


const DtfManualCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const opcoes = useMemo<ProductVariation[]>(() => config.itens ?? [], [config.itens]);
  const [tipo, setTipo] = useState<string>(opcoes[0]?.id ?? '');
  const [metros, setMetros] = useState<string>('');
  const [incluirUber, setIncluirUber] = useState<boolean>(true);
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const { addItem } = useCotacao();

  useEffect(() => {
    if (opcoes.length === 0) return;
    if (!opcoes.some((o) => o.id === tipo)) setTipo(opcoes[0].id);
  }, [opcoes, tipo]);

  const metrosNum = parseFloat(metros) || 0;
  const entradaValida = metrosNum > 0;

  const opcaoSel = opcoes.find((o) => o.id === tipo) ?? opcoes[0];
  const precoMetro = opcaoSel?.price ?? 0;
  const minMetros = MIN_METROS[opcaoSel?.id ?? ''] ?? 0;
  const uberValor = config.uberValor || 0;

  const calc = useMemo(() => {
    if (!entradaValida || !opcaoSel) return null;
    // Aplica o mínimo de impressão do tipo (ex.: DTF UV = 35cm): se o pedido é
    // menor, cobra o equivalente ao mínimo automaticamente.
    const metrosCobrados = Math.max(metrosNum, minMetros);
    const minimoAplicado = metrosNum < minMetros;
    const material = precoMetro * metrosCobrados;
    const uber = incluirUber ? uberValor : 0;
    const semNota = material + uber;
    const comNota = (material + uber) * (1 + aliquotaNf / 100);
    const descontoNota = comNota - semNota;
    const final = incluirNota ? comNota : semNota;
    return { material, uber, semNota, comNota, descontoNota, final, metrosCobrados, minimoAplicado };
  }, [entradaValida, opcaoSel, precoMetro, metrosNum, minMetros, incluirUber, uberValor, incluirNota, aliquotaNf]);

  const temPreco = !!calc && calc.final > 0;

  const descricao = useMemo(
    () => `DTF ${opcaoSel?.label ?? ''} — ${formatNumero(metrosNum, 2)}m lineares`,
    [opcaoSel, metrosNum]
  );

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc) return;
    const texto = `DTF ${opcaoSel?.label ?? ''}
Medida: ${formatNumero(metrosNum, 2)} m lineares${opcaoSel?.description ? ` (largura ${opcaoSel.description})` : ''}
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
        <p className="text-sm text-muted-foreground max-w-3xl">
          Cobrado por metro linear, conforme o tipo. Preços definidos manualmente em Configurações.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Tipo de DTF</label>
            <div className="grid grid-cols-1 gap-2">
              {opcoes.length === 0 ? (
                <span className="text-sm text-gray-500">Nenhum tipo cadastrado — adicione em Configurações.</span>
              ) : opcoes.map((o) => (
                <OptionChip key={o.id} onClick={() => setTipo(o.id)} active={tipo === o.id} variant="indigo">
                  <ChipProduto label={o.label} descricao={o.description} preco={formatCurrency(o.price)} unidade="/m" />
                </OptionChip>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="metros-dtf" className="block text-sm font-medium text-gray-700 mb-3">Metros lineares</label>
            <Input id="metros-dtf" type="number" min="0" step="0.1" value={metros} onChange={(e) => setMetros(e.target.value)} placeholder="0.0" />
            {minMetros > 0 && (
              <p className="text-xs text-gray-500 mt-1">
                Mínimo de impressão: {(minMetros * 100).toFixed(0)} cm — pedidos menores são cobrados como {formatNumero(minMetros, 2)} m.
              </p>
            )}
          </div>

          <CalcCheckbox checked={incluirUber} onCheckedChange={setIncluirUber}>
            Incluir Uber para buscar o material ({formatCurrency(uberValor)})
          </CalcCheckbox>
          <p className="text-xs text-gray-500 -mt-3">
            Desmarque se a busca deste DTF for combinada com outros pedidos na mesma corrida.
          </p>

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>
        </div>

        <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {!entradaValida ? (
            <p className="text-sm text-gray-500">Escolha o tipo e informe os metros lineares para ver o preço.</p>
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
                {metrosNum > 0 && (
                  <div className="mt-1 text-xs text-green-600 font-medium">
                    {formatNumero(calc.metrosCobrados, 2)}m · {formatCurrency(precoMetro)}/m
                  </div>
                )}
                {calc.minimoAplicado && (
                  <div className="mt-1 text-xs text-amber-600 font-medium">
                    Mínimo de {(minMetros * 100).toFixed(0)} cm aplicado ({formatNumero(minMetros, 2)} m).
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600"><span>Tipo:</span><span className="text-right">{opcaoSel.label}</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Material:</span><span>{formatCurrency(calc.material)}</span></div>
                {incluirUber && calc.uber > 0 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Uber (busca):</span><span>{formatCurrency(calc.uber)}</span></div>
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

export default DtfManualCalculator;

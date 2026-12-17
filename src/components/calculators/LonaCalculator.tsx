import React, { useEffect, useMemo, useState } from 'react';
import { Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, LonaConfig, ProductVariation, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { useDeslocamentoCep } from '../../hooks/useDeslocamentoCep';
import DeslocamentoField from './DeslocamentoField';
import { CalcCheckbox, OptionChip, ChipProduto } from './CalcControls';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

// Calculadora de Lona/Banner/Faixa — ÚNICO produto com preço MANUAL, definido em
// Configurações (config.lona), NÃO pelo motor da skill. Cada acabamento tem um
// preço por m²; a Laca de Proteção é um adicional opcional por m²; o preço com
// nota fiscal sai de um percentual único sobre o preço do produto. O deslocamento
// continua opcional e vem do fluxo por CEP (useDeslocamentoCep), somado à parte,
// como um custo de repasse (sem incidência de nota fiscal).
interface Props {
  config: LonaConfig;
}


const LonaCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const deslocamento = useDeslocamentoCep();
  const { incluirDeslocamento, custoDeslocamento } = deslocamento;
  // Acabamentos (nome/descrição/preço/ordem) vêm da lista editável em Configurações.
  const opcoes = useMemo<ProductVariation[]>(() => config.itens ?? [], [config.itens]);
  const [acabamentoId, setAcabamentoId] = useState<string>(opcoes[0]?.id ?? '');
  const [laca, setLaca] = useState<boolean>(false);
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const { addItem } = useCotacao();

  // Mantém a seleção válida quando a lista muda (renomear/reordenar/excluir).
  useEffect(() => {
    if (opcoes.length === 0) return;
    if (!opcoes.some((o) => o.id === acabamentoId)) setAcabamentoId(opcoes[0].id);
  }, [opcoes, acabamentoId]);

  const larguraNum = parseFloat(largura) || 0;
  const alturaNum = parseFloat(altura) || 0;
  const qtd = quantidade > 0 ? quantidade : 1;
  const custoDeslocamentoNum = parseFloat(custoDeslocamento) || 0;
  const entradaValida = larguraNum > 0 && alturaNum > 0;

  const opcaoSel = opcoes.find((o) => o.id === acabamentoId) ?? opcoes[0];
  const precoM2Base = opcaoSel?.price ?? 0;
  const precoM2Laca = laca ? config.lacaProtecaoM2 : 0;
  const precoM2 = precoM2Base + precoM2Laca;

  // Cálculo local: área agregada × preço/m²; deslocamento (opcional) somado uma
  // vez ao total, sem incidência de nota fiscal (é custo de repasse).
  const calc = useMemo(() => {
    if (!entradaValida) return null;
    const areaUnit = larguraNum * alturaNum;
    const areaTotal = areaUnit * qtd;
    const produtoSemNota = precoM2 * areaTotal;
    const desloc = incluirDeslocamento ? custoDeslocamentoNum : 0;
    const semNota = produtoSemNota + desloc;
    const comNota = produtoSemNota * (1 + aliquotaNf / 100) + desloc;
    const descontoNota = comNota - semNota;
    const final = incluirNota ? comNota : semNota;
    return { areaUnit, areaTotal, produtoSemNota, adicionalLaca: precoM2Laca * areaTotal, desloc, semNota, comNota, descontoNota, final };
  }, [entradaValida, larguraNum, alturaNum, qtd, precoM2, precoM2Laca, incluirDeslocamento, custoDeslocamentoNum, incluirNota, aliquotaNf]);

  const temPreco = !!calc && calc.final > 0;

  /*
   * Sem o prefixo "Lona/Banner": os rótulos desta aba já são "Banner / Faixa",
   * "Lona translúcida" etc., então o prefixo gerava "Lona/Banner Banner /
   * Faixa". Era só feio enquanto a descrição ficava no carrinho, que é tela
   * interna; passou a importar quando o carrinho ganhou "Copiar cotação"
   * (06/12/26) e essa linha começou a sair para o cliente. As outras 14 abas
   * já usam só o rótulo.
   */
  const descricao = useMemo(
    () =>
      `${opcaoSel?.label ?? 'Lona'}${laca ? ' + laca' : ''} ${formatNumero(larguraNum, 2)}×${formatNumero(alturaNum, 2)}m${
        qtd > 1 ? ` (${qtd}un)` : ''
      }`,
    [opcaoSel, laca, larguraNum, alturaNum, qtd]
  );

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc) return;
    const texto = `${opcaoSel?.label ?? 'Lona/Banner'}${laca ? ' + Laca de Proteção' : ''}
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
        <p className="text-sm text-muted-foreground max-w-3xl">
          Lona, banner e faixa por m², com acabamento. Preços definidos manualmente em Configurações.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Dimensões e quantidade</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="lona-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                <Input id="lona-largura" type="number" min="0" step="0.01" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label htmlFor="lona-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                <Input id="lona-altura" type="number" min="0" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label htmlFor="lona-quantidade" className="block text-xs text-gray-500 mb-1">Quantidade</label>
                <Input id="lona-quantidade" type="number" min="1" step="1" value={quantidade || ''} onChange={(e) => setQuantidade(parseInt(e.target.value) || 1)} placeholder="1" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Acabamento</label>
            <div className="grid grid-cols-1 gap-2">
              {opcoes.length === 0 ? (
                <span className="text-sm text-gray-500">Nenhum acabamento cadastrado — adicione em Configurações.</span>
              ) : opcoes.map((o) => (
                <OptionChip key={o.id} onClick={() => setAcabamentoId(o.id)} active={acabamentoId === o.id} variant="indigo">
                  <ChipProduto label={o.label} descricao={o.description} preco={formatCurrency(o.price)} unidade="/m²" />
                </OptionChip>
              ))}
            </div>
          </div>

          <CalcCheckbox checked={laca} onCheckedChange={setLaca}>
            Laca de Proteção (UV) — {formatCurrency(config.lacaProtecaoM2)}/m²
          </CalcCheckbox>

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>

          <DeslocamentoField {...deslocamento} />
        </div>

        <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {!entradaValida ? (
            <p className="text-sm text-gray-500">Informe as dimensões para ver o preço.</p>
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
                {qtd > 1 && (
                  <div className="mt-1 text-xs text-green-600 font-medium">
                    {qtd} un · unitário {formatCurrency(calc.final / qtd)}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600"><span>Acabamento:</span><span>{opcaoSel?.label}</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Preço/m²:</span><span>{formatCurrency(precoM2Base)}</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Área (un):</span><span>{formatNumero(calc.areaUnit, 2)} m²</span></div>
                {qtd > 1 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Área total:</span><span>{formatNumero(calc.areaTotal, 2)} m²</span></div>
                )}
                {laca && calc.adicionalLaca > 0 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Laca de proteção UV:</span><span>{formatCurrency(calc.adicionalLaca)}</span></div>
                )}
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
    </div>
  );
};

export default LonaCalculator;

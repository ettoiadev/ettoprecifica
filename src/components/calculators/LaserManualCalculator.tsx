import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, LaserConfig, ProductVariation, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { useDeslocamentoCep } from '../../hooks/useDeslocamentoCep';
import DeslocamentoField from './DeslocamentoField';
import { CalcCheckbox, OptionChip, ChipProduto, TituloCategoria } from './CalcControls';
import EncaixeControles from './EncaixeControles';
import EncaixeVisual from './EncaixeVisual';
import { useEncaixeSvg, PERFIL_LASER } from '../../hooks/useEncaixeSvg';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

// Laser com preço MANUAL, definido em Configurações (config.laser), NÃO pelo motor
// da skill. Os materiais (nome/categoria/preço/ordem) vêm da lista editável
// `config.laser.itens`, agrupados por categoria na UI. Modelo simples área × R$/m².
// Deslocamento opcional pelo fluxo por CEP, somado à parte (sem incidência de NF).
interface Props {
  config: LaserConfig;
}

// Como a área cobrada é obtida: medida digitada, ou encaixe das peças de um
// arquivo vetorial na chapa (mesmo motor da Letra Caixa, com o perfil do
// laser — ver PERFIL_LASER).
type ModoMedida = 'manual' | 'arquivo';

/*
 * Adesivo no VERSO da peça (acrílico com adesivo atrás, 01/12/26). É adicional
 * por m² sobre a MESMA área do corte, não um material de corte — por isso fica
 * num bloco próprio e não na lista `itens`, onde o vendedor o escolheria no
 * lugar do acrílico em vez de junto com ele.
 */
type TipoAdesivo = 'sem' | 'impresso' | 'laminado';

const ADESIVO_LABEL: Record<TipoAdesivo, string> = {
  sem: 'Sem adesivo',
  impresso: 'Adesivo impresso',
  laminado: 'Adesivo laminado',
};

const ADESIVO_AJUDA: Record<TipoAdesivo, string> = {
  sem: 'só a peça cortada',
  impresso: 'impresso comum, aplicado no verso',
  laminado: 'transparente com laminação branca',
};


const LaserManualCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const deslocamento = useDeslocamentoCep();
  const { incluirDeslocamento, custoDeslocamento } = deslocamento;
  const opcoes = useMemo<ProductVariation[]>(() => config.itens ?? [], [config.itens]);
  const [material, setMaterial] = useState<string>(opcoes[0]?.id ?? '');
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [incluirNota, setIncluirNota] = useState<boolean>(true);
  const [modo, setModo] = useState<ModoMedida>('manual');
  const [adesivo, setAdesivo] = useState<TipoAdesivo>('sem');
  const enc = useEncaixeSvg(PERFIL_LASER);

  const { addItem } = useCotacao();

  useEffect(() => {
    if (opcoes.length === 0) return;
    if (!opcoes.some((o) => o.id === material)) setMaterial(opcoes[0].id);
  }, [opcoes, material]);

  // Agrupa por categoria para renderizar os botões em seções (mantém a ordem).
  const grupos = useMemo(() => {
    const map = new Map<string, ProductVariation[]>();
    for (const o of opcoes) {
      const cat = o.category || 'Outros';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(o);
    }
    return Array.from(map.entries());
  }, [opcoes]);

  const larguraNum = parseFloat(largura) || 0;
  const alturaNum = parseFloat(altura) || 0;
  const qtd = quantidade > 0 ? quantidade : 1;
  const custoDeslocamentoNum = parseFloat(custoDeslocamento) || 0;

  // No modo arquivo a quantidade vem do próprio painel de encaixe ("jogos"),
  // já embutida na área — multiplicar de novo cobraria em dobro.
  const usaArquivo = modo === 'arquivo';
  const areaArquivo = enc.areaOcupada?.areaM2 ?? 0;
  const entradaValida = usaArquivo ? areaArquivo > 0 : larguraNum > 0 && alturaNum > 0;

  const opcaoSel = opcoes.find((o) => o.id === material) ?? opcoes[0];
  const precoM2 = opcaoSel?.price ?? 0;

  const precoAdesivoM2 = (t: TipoAdesivo): number =>
    t === 'impresso' ? config.adesivoImpressoM2 : t === 'laminado' ? config.adesivoLaminadoM2 : 0;
  const adesivoM2 = precoAdesivoM2(adesivo);
  /*
   * Adesivo escolhido com preço zerado em Configurações não pode virar adesivo
   * de graça: o orçamento sairia mais barato que o serviço, em silêncio. Então
   * o preço fica retido e a tela avisa.
   */
  const adesivoIncompleto = adesivo !== 'sem' && adesivoM2 <= 0;

  const calc = useMemo(() => {
    if (!entradaValida || adesivoIncompleto) return null;
    const areaUnit = usaArquivo ? areaArquivo : larguraNum * alturaNum;
    const areaTotal = usaArquivo ? areaArquivo : areaUnit * qtd;
    const corte = precoM2 * areaTotal;
    // o adesivo cobre a MESMA área da peça cortada, e entra antes da NF: é
    // produto, não repasse (o deslocamento é que é repasse e fica fora dela)
    const custoAdesivo = adesivoM2 * areaTotal;
    const bruto = corte + custoAdesivo;
    /*
     * Piso de pedido: por m² puro, uma peça de 10×10cm em acrílico 2mm sai a
     * R$4,16 com nota — não paga ligar a máquina nem o atendimento no balcão.
     *
     * Incide sobre o valor SEM nota (como o mínimo da Fachada e da Gráfica),
     * para que o desconto de "sem nota" continue sendo exatamente a alíquota.
     * O deslocamento fica FORA do piso: é repasse, não pode ajudar a atingi-lo.
     */
    const piso = config.pedidoMinimo > 0 ? config.pedidoMinimo : 0;
    const produtoSemNota = Math.max(bruto, piso);
    const pisoAplicado = produtoSemNota > bruto;
    const desloc = incluirDeslocamento ? custoDeslocamentoNum : 0;
    const semNota = produtoSemNota + desloc;
    const comNota = produtoSemNota * (1 + aliquotaNf / 100) + desloc;
    const descontoNota = comNota - semNota;
    const final = incluirNota ? comNota : semNota;
    return { areaUnit, areaTotal, corte, custoAdesivo, bruto, piso, pisoAplicado, produtoSemNota, desloc, semNota, comNota, descontoNota, final };
  }, [entradaValida, adesivoIncompleto, usaArquivo, areaArquivo, larguraNum, alturaNum, qtd, precoM2, adesivoM2, config.pedidoMinimo, incluirDeslocamento, custoDeslocamentoNum, incluirNota, aliquotaNf]);

  const temPreco = !!calc && calc.final > 0;

  const descricao = useMemo(() => {
    const medida = usaArquivo
      ? `${formatNumero(areaArquivo, 3)}m² (${enc.areaOcupada?.totalPecas ?? 0} peças)`
      : `${formatNumero(larguraNum, 2)}×${formatNumero(alturaNum, 2)}m${qtd > 1 ? ` (${qtd}un)` : ''}`;
    const comAdesivo = adesivo === 'sem' ? '' : ` + ${ADESIVO_LABEL[adesivo].toLowerCase()} no verso`;
    return `Laser ${opcaoSel?.label ?? ''} ${medida}${comAdesivo}`;
  }, [opcaoSel, usaArquivo, areaArquivo, enc.areaOcupada, larguraNum, alturaNum, qtd, adesivo]);

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc) return;
    // Cópia limpa (vai para o cliente): medida e valor, sem a conta por trás.
    const medida = usaArquivo
      ? `Material: ${formatNumero(areaArquivo, 2)} m²`
      : `Medida: ${formatNumero(larguraNum, 2)} x ${formatNumero(alturaNum, 2)} m — ${qtd} un`;
    const linhaAdesivo = adesivo === 'sem' ? '' : `
${ADESIVO_LABEL[adesivo]} no verso — ${ADESIVO_AJUDA[adesivo]}`;
    const texto = `${opcaoSel?.label ?? 'Laser'}
${medida}${linhaAdesivo}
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
          Corte a laser por m², conforme o material. Informe a medida da peça ou envie o arquivo
          vetorial para cobrar pelo material que o corte consome. Preços definidos em Configurações.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Como medir o material</label>
            <div className="grid grid-cols-2 gap-3">
              <OptionChip onClick={() => setModo('manual')} active={modo === 'manual'} variant="neutral">
                Medida da peça
              </OptionChip>
              <OptionChip onClick={() => setModo('arquivo')} active={modo === 'arquivo'} variant="neutral">
                Pelo arquivo (SVG/DXF)
              </OptionChip>
            </div>
          </div>

          {usaArquivo ? (
            <EncaixeControles enc={enc} />
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Dimensões e quantidade</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="laser-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                  <Input id="laser-largura" type="number" min="0" step="0.01" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label htmlFor="laser-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                  <Input id="laser-altura" type="number" min="0" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label htmlFor="laser-qtd" className="block text-xs text-gray-500 mb-1">Quantidade</label>
                  <Input id="laser-qtd" type="number" min="1" step="1" value={quantidade || ''} onChange={(e) => setQuantidade(parseInt(e.target.value) || 1)} placeholder="1" />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Material</label>
            {opcoes.length === 0 ? (
              <span className="text-sm text-gray-500">Nenhum material cadastrado — adicione em Configurações.</span>
            ) : (
              <div className="space-y-7">
                {grupos.map(([cat, itens]) => (
                  <div key={cat}>
                    <TituloCategoria>{cat}</TituloCategoria>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
                      {itens.map((o) => (
                        <OptionChip key={o.id} onClick={() => setMaterial(o.id)} active={material === o.id} variant="indigo">
                          <ChipProduto label={o.label} descricao={o.description} preco={formatCurrency(o.price)} unidade="/m²" />
                        </OptionChip>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Adesivo no verso</label>
            <div className="grid grid-cols-1 gap-3">
              {(['sem', 'impresso', 'laminado'] as const).map((t) => {
                const v = precoAdesivoM2(t);
                return (
                  <OptionChip
                    key={t}
                    onClick={() => setAdesivo(t)}
                    active={adesivo === t}
                    variant="indigo"
                  >
                    <ChipProduto
                      label={ADESIVO_LABEL[t]}
                      descricao={ADESIVO_AJUDA[t]}
                      preco={t === 'sem' ? '—' : v > 0 ? formatCurrency(v) : 'preço não definido'}
                      unidade={t !== 'sem' && v > 0 ? '/m²' : undefined}
                    />
                  </OptionChip>
                );
              })}
            </div>
            {adesivoIncompleto && (
              <div className="flex items-start gap-2 mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Este adesivo está sem preço em Configurações &gt; Produtos &gt; Laser. Enquanto
                  estiver zerado o orçamento não sai — o adesivo não pode entrar de graça.
                </span>
              </div>
            )}
          </div>

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>

          <DeslocamentoField {...deslocamento} />
        </div>

        <div className="space-y-6">
          {usaArquivo && <EncaixeVisual enc={enc} />}

          <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

          {!entradaValida ? (
            <p className="text-sm text-gray-500">
              {usaArquivo
                ? 'Envie o arquivo e organize as peças na chapa para ver o preço.'
                : 'Informe as dimensões para ver o preço.'}
            </p>
          ) : adesivoIncompleto ? (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                Adesivo escolhido sem preço definido — veja o aviso ao lado. O orçamento fica retido
                até o valor ser preenchido em Configurações.
              </span>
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
                {!usaArquivo && qtd > 1 && (
                  <div className="mt-1 text-xs text-green-600 font-medium">
                    {qtd} un · unitário {formatCurrency(calc.final / qtd)}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600"><span>Material:</span><span className="text-right">{opcaoSel.label}</span></div>
                <div className="flex justify-between text-sm text-gray-600"><span>Preço/m²:</span><span>{formatCurrency(precoM2)}</span></div>
                {usaArquivo && enc.areaOcupada ? (
                  <>
                    <div className="flex justify-between text-sm text-gray-600"><span>Material cobrado:</span><span>{formatNumero(calc.areaTotal, 3)} m²</span></div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Peças encaixadas:</span>
                      <span>
                        {enc.areaOcupada.totalPecas} em {enc.areaOcupada.totalFolhas}{' '}
                        {enc.areaOcupada.totalFolhas === 1 ? 'chapa' : 'chapas'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600"><span>Aproveitamento:</span><span>{formatNumero(enc.areaOcupada.aproveitamento * 100, 1)}%</span></div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-sm text-gray-600"><span>Área (un):</span><span>{formatNumero(calc.areaUnit, 3)} m²</span></div>
                    {qtd > 1 && (
                      <div className="flex justify-between text-sm text-gray-600"><span>Área total:</span><span>{formatNumero(calc.areaTotal, 3)} m²</span></div>
                    )}
                  </>
                )}
                {calc.custoAdesivo > 0 && (
                  <>
                    <div className="flex justify-between text-sm text-gray-600 pt-1 border-t border-gray-200">
                      {/* o R$/m² do corte já aparece acima em "Preço/m²" */}
                      <span>Corte:</span>
                      <span>{formatCurrency(calc.corte)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>
                        {ADESIVO_LABEL[adesivo]} ({formatCurrency(adesivoM2)}/m²):
                      </span>
                      <span>{formatCurrency(calc.custoAdesivo)}</span>
                    </div>
                  </>
                )}
                {calc.pisoAplicado && (
                  <div className="flex justify-between text-sm text-amber-700 pt-1 border-t border-gray-200">
                    <span>Pedido mínimo aplicado:</span>
                    <span>{formatCurrency(calc.piso)}</span>
                  </div>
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
    </div>
  );
};

export default LaserManualCalculator;

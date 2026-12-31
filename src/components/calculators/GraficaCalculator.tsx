import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, PlusCircle } from 'lucide-react';
import { formatCurrency, precoPorQuantidade, GraficaConfig, ProductVariation, formatNumero } from '../../types/pricing';
import { useAliquotaNf } from '../../contexts/NotaFiscalContext';
import { useCotacao } from '../../contexts/CotacaoContext';
import { CalcCheckbox, OptionChip, ChipProduto, TituloCategoria } from './CalcControls';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useParcelamento, ParcelamentoBox } from './Parcelamento';
import { toast } from 'sonner';

/*
 * Gráfica rápida impressa na Epson SureColor T3170x. Preço MANUAL (config.grafica),
 * editável em Configurações > Produtos > Gráfica — não passa pelo motor da skill.
 *
 * Duas formas de cobrar, porque é assim que o balcão pede:
 *  - POR FOLHA: formato pronto (A4, A3, A3+, prancha A2/A1, etiqueta adesiva).
 *  - POR MEDIDA: material por m², para o pedido que não cai em formato nenhum.
 *
 * Sem deslocamento: é serviço de balcão, o cliente retira. Se algum dia virar
 * entrega, o caminho é o `DeslocamentoField` que as outras 12 abas usam.
 */
interface Props {
  config: GraficaConfig;
}

type Modo = 'folha' | 'medida';

/**
 * Largura máxima de impressão da T3170x: rolo de 24" = 609,6 mm. Não é config —
 * é limite físico da máquina. Serve de AVISO, não de trava: o vendedor pode
 * estar orçando algo que será emendado ou impresso fora.
 */
const LARGURA_MAX_M = 0.61;

/** Categoria cuja dobra técnica (ABNT) faz sentido oferecer. */
const CATEGORIA_PLOTAGEM = 'Plotagem de projeto';

const GraficaCalculator: React.FC<Props> = ({ config }) => {
  const aliquotaNf = useAliquotaNf();
  const folhas = useMemo<ProductVariation[]>(() => config.folhas ?? [], [config.folhas]);
  const rolo = useMemo<ProductVariation[]>(() => config.rolo ?? [], [config.rolo]);

  const [modo, setModo] = useState<Modo>('folha');
  const [itemFolha, setItemFolha] = useState<string>(folhas[0]?.id ?? '');
  const [itemRolo, setItemRolo] = useState<string>(rolo[0]?.id ?? '');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [largura, setLargura] = useState<string>('');
  const [altura, setAltura] = useState<string>('');
  const [dobra, setDobra] = useState<boolean>(false);
  const [incluirNota, setIncluirNota] = useState<boolean>(true);

  const { addItem } = useCotacao();

  // Se o vendedor renomear/remover itens em Configurações, o id salvo pode
  // deixar de existir — reescolhe o primeiro em vez de ficar sem seleção.
  useEffect(() => {
    if (folhas.length === 0) return;
    if (!folhas.some((o) => o.id === itemFolha)) setItemFolha(folhas[0].id);
  }, [folhas, itemFolha]);

  useEffect(() => {
    if (rolo.length === 0) return;
    if (!rolo.some((o) => o.id === itemRolo)) setItemRolo(rolo[0].id);
  }, [rolo, itemRolo]);

  // Agrupa a lista por folha em seções (mantém a ordem da config).
  const grupos = useMemo(() => {
    const map = new Map<string, ProductVariation[]>();
    for (const o of folhas) {
      const cat = o.category || 'Diversos';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(o);
    }
    return Array.from(map.entries());
  }, [folhas]);

  const porFolha = modo === 'folha';
  const sel = porFolha
    ? folhas.find((o) => o.id === itemFolha) ?? folhas[0]
    : rolo.find((o) => o.id === itemRolo) ?? rolo[0];

  const qtd = quantidade > 0 ? quantidade : 1;
  /*
   * Preço por FAIXA DE QUANTIDADE (07/12/26). Item sem faixas cadastradas cai
   * no `price`, que é como as outras 14 abas funcionam — ligar isto não mexeu
   * em nenhuma delas. Hoje só os formatos de A4/A3 e as etiquetas têm faixa;
   * plotagem e papel seda não (ver FAIXAS_GRAFICA em pricing.ts).
   */
  const precoUnit = sel ? precoPorQuantidade(sel, qtd) : 0;
  /*
   * A faixa que está valendo, para a tela poder mostrar qual é. Sem isso o
   * vendedor veria o preço unitário cair ao digitar a quantidade e não saberia
   * por quê — e não teria como explicar ao cliente.
   */
  const faixaAtual = (() => {
    const faixas = sel?.faixas ?? [];
    if (faixas.length === 0) return null;
    const aplicaveis = faixas.filter((f) => Math.max(1, f.aPartirDe) <= qtd);
    if (aplicaveis.length === 0) return null;
    const atual = aplicaveis.reduce((a, b) => (b.aPartirDe > a.aPartirDe ? b : a));
    const acima = faixas
      .filter((f) => f.aPartirDe > atual.aPartirDe)
      .sort((a, b) => a.aPartirDe - b.aPartirDe)[0];
    const primeira = faixas.reduce((a, b) => (b.aPartirDe < a.aPartirDe ? b : a));
    return { atual, acima, ePrimeira: atual.aPartirDe === primeira.aPartirDe };
  })();
  const larguraNum = parseFloat(largura) || 0;
  const alturaNum = parseFloat(altura) || 0;

  const entradaValida = porFolha ? !!sel : !!sel && larguraNum > 0 && alturaNum > 0;

  /*
   * Item escolhido com preço zerado em Configurações não pode virar impressão
   * de graça: o orçamento sairia abaixo do custo do papel, em silêncio.
   */
  const semPrecoCadastrado = !!sel && precoUnit <= 0;

  // A dobra só é oferecida na prancha de projeto; trocar de item desliga a caixa,
  // senão o vendedor pagaria dobra num A4.
  const ofereceDobra = porFolha && sel?.category === CATEGORIA_PLOTAGEM;
  useEffect(() => {
    if (!ofereceDobra && dobra) setDobra(false);
  }, [ofereceDobra, dobra]);

  /*
   * Nenhum dos dois lados cabe na largura de impressão: nem girando o arquivo
   * a peça sai inteira da máquina. Um lado maior que 0,61 m é normal (é o
   * comprimento do rolo), daí a condição ser "os DOIS".
   */
  const foraDaLargura = !porFolha && larguraNum > LARGURA_MAX_M && alturaNum > LARGURA_MAX_M;

  const calc = useMemo(() => {
    if (!entradaValida || semPrecoCadastrado || !sel) return null;
    const areaUnit = porFolha ? 0 : larguraNum * alturaNum;
    const base = porFolha ? precoUnit * qtd : precoUnit * areaUnit * qtd;
    const custoDobra = dobra ? config.dobraTecnicaFolha * qtd : 0;
    const bruto = base + custoDobra;
    /*
     * Piso de pedido: gráfica rápida tem custo de atendimento que não cabe numa
     * folha avulsa. Incide sobre o valor SEM nota (como o mínimo da Fachada),
     * para que o desconto de "sem nota" continue sendo exatamente a alíquota.
     */
    const piso = config.pedidoMinimo > 0 ? config.pedidoMinimo : 0;
    const semNota = Math.max(bruto, piso);
    const pisoAplicado = semNota > bruto;
    const comNota = semNota * (1 + aliquotaNf / 100);
    const descontoNota = comNota - semNota;
    const final = incluirNota ? comNota : semNota;
    return { areaUnit, base, custoDobra, bruto, piso, pisoAplicado, semNota, comNota, descontoNota, final };
  }, [entradaValida, semPrecoCadastrado, sel, porFolha, larguraNum, alturaNum, precoUnit, qtd, dobra, config.dobraTecnicaFolha, config.pedidoMinimo, incluirNota, aliquotaNf]);

  const temPreco = !!calc && calc.final > 0;

  const descricao = useMemo(() => {
    if (!sel) return 'Gráfica';
    const medida = porFolha
      ? `${qtd} ${qtd === 1 ? 'folha' : 'folhas'}`
      : `${formatNumero(larguraNum, 2)}×${formatNumero(alturaNum, 2)}m${qtd > 1 ? ` (${qtd}un)` : ''}`;
    return `${sel.label} ${medida}${dobra ? ' + dobra técnica' : ''}`;
  }, [sel, porFolha, qtd, larguraNum, alturaNum, dobra]);

  const parc = useParcelamento(calc?.final ?? 0);

  const handleCopy = () => {
    if (!temPreco || !calc || !sel) return;
    // Cópia limpa (vai para o cliente): o que é, quanto é, e o valor.
    const medida = porFolha
      ? `Quantidade: ${qtd} ${qtd === 1 ? 'folha' : 'folhas'}`
      : `Medida: ${formatNumero(larguraNum, 2)} x ${formatNumero(alturaNum, 2)} m — ${qtd} un`;
    const linhaDobra = dobra ? `
Com dobra técnica` : '';
    const texto = `${sel.label}
${medida}${linhaDobra}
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
          Impressão em formato pronto (A4 a A3+, prancha de projeto A2 e A1, etiqueta adesiva) ou
          por medida livre em m². Largura máxima de impressão de {LARGURA_MAX_M.toLocaleString('pt-BR')} m
          (rolo de 24"). Preços definidos em Configurações.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Como cobrar</label>
            <div className="grid grid-cols-2 gap-3">
              <OptionChip onClick={() => setModo('folha')} active={porFolha} variant="neutral">
                Por folha (formato pronto)
              </OptionChip>
              <OptionChip onClick={() => setModo('medida')} active={!porFolha} variant="neutral">
                Por medida (m²)
              </OptionChip>
            </div>
          </div>

          {porFolha ? (
            <div>
              <label htmlFor="grafica-qtd" className="block text-sm font-medium text-gray-700 mb-3">
                Quantidade de folhas
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <Input
                  id="grafica-qtd"
                  type="number"
                  min="1"
                  step="1"
                  value={quantidade || ''}
                  onChange={(e) => setQuantidade(parseInt(e.target.value) || 1)}
                  placeholder="1"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Dimensões e quantidade</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="grafica-largura" className="block text-xs text-gray-500 mb-1">Largura (m)</label>
                  <Input id="grafica-largura" type="number" min="0" step="0.01" value={largura} onChange={(e) => setLargura(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label htmlFor="grafica-altura" className="block text-xs text-gray-500 mb-1">Altura (m)</label>
                  <Input id="grafica-altura" type="number" min="0" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label htmlFor="grafica-qtd-medida" className="block text-xs text-gray-500 mb-1">Quantidade</label>
                  <Input id="grafica-qtd-medida" type="number" min="1" step="1" value={quantidade || ''} onChange={(e) => setQuantidade(parseInt(e.target.value) || 1)} placeholder="1" />
                </div>
              </div>
              {foraDaLargura && (
                <div className="flex items-start gap-2 mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    Os dois lados passam de {LARGURA_MAX_M.toLocaleString('pt-BR')} m — nem girando o
                    arquivo a peça sai inteira nesta impressora. O preço continua calculado, mas confirme
                    se vai ser emendada ou impressa fora.
                  </span>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {porFolha ? 'Formato e papel' : 'Material (R$/m²)'}
            </label>
            {(porFolha ? folhas : rolo).length === 0 ? (
              <span className="text-sm text-gray-500">
                Nenhum item cadastrado — adicione em Configurações &gt; Produtos &gt; Gráfica Rápida.
              </span>
            ) : porFolha ? (
              <div className="space-y-7">
                {grupos.map(([cat, itens]) => (
                  <div key={cat}>
                    <TituloCategoria>{cat}</TituloCategoria>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
                      {itens.map((o) => (
                        <OptionChip key={o.id} onClick={() => setItemFolha(o.id)} active={itemFolha === o.id} variant="indigo">
                          <ChipProduto
                            label={o.label}
                            descricao={o.description}
                            preco={o.price > 0 ? formatCurrency(o.price) : 'preço não definido'}
                            unidade={o.price > 0 ? '/folha' : undefined}
                          />
                        </OptionChip>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {rolo.map((o) => (
                  <OptionChip key={o.id} onClick={() => setItemRolo(o.id)} active={itemRolo === o.id} variant="indigo">
                    <ChipProduto
                      label={o.label}
                      descricao={o.description}
                      preco={o.price > 0 ? formatCurrency(o.price) : 'preço não definido'}
                      unidade={o.price > 0 ? '/m²' : undefined}
                    />
                  </OptionChip>
                ))}
              </div>
            )}
            {semPrecoCadastrado && (
              <div className="flex items-start gap-2 mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Este item está sem preço em Configurações &gt; Produtos &gt; Gráfica Rápida. Enquanto estiver
                  zerado o orçamento não sai — impressão não pode entrar de graça.
                </span>
              </div>
            )}
          </div>

          {ofereceDobra && (
            <CalcCheckbox checked={dobra} onCheckedChange={setDobra}>
              Dobra técnica ABNT ({formatCurrency(config.dobraTecnicaFolha)}/folha)
            </CalcCheckbox>
          )}

          <CalcCheckbox checked={incluirNota} onCheckedChange={setIncluirNota}>
            Emitir com nota fiscal ({aliquotaNf.toLocaleString('pt-BR')}%)
          </CalcCheckbox>
        </div>

        <div className="space-y-6">
          <div className="painel-orcamento scrollbar-fina bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Orçamento</h3>

            {semPrecoCadastrado ? (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Item escolhido sem preço definido — veja o aviso ao lado. O orçamento fica retido até
                  o valor ser preenchido em Configurações.
                </span>
              </div>
            ) : !entradaValida ? (
              <p className="text-sm text-gray-500">
                {porFolha
                  ? 'Escolha o formato para ver o preço.'
                  : 'Informe as dimensões para ver o preço.'}
              </p>
            ) : temPreco && calc && sel ? (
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
                  <div className="flex justify-between text-sm text-gray-600"><span>Item:</span><span className="text-right">{sel.label}</span></div>
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>{porFolha ? 'Preço/folha:' : 'Preço/m²:'}</span>
                    <span>{formatCurrency(precoUnit)}</span>
                  </div>
                  {faixaAtual && !faixaAtual.ePrimeira && (
                    <div className="flex justify-between text-sm text-emerald-700">
                      <span>Faixa de quantidade:</span>
                      <span>a partir de {faixaAtual.atual.aPartirDe} un</span>
                    </div>
                  )}
                  {faixaAtual?.acima && (
                    <div className="text-xs text-gray-500">
                      A partir de {faixaAtual.acima.aPartirDe} un o preço cai para{' '}
                      {formatCurrency(faixaAtual.acima.price)} cada.
                    </div>
                  )}
                  {!porFolha && (
                    <>
                      <div className="flex justify-between text-sm text-gray-600"><span>Área (un):</span><span>{formatNumero(calc.areaUnit, 3)} m²</span></div>
                      {qtd > 1 && (
                        <div className="flex justify-between text-sm text-gray-600"><span>Área total:</span><span>{formatNumero(calc.areaUnit * qtd, 3)} m²</span></div>
                      )}
                    </>
                  )}
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>{porFolha ? 'Impressão:' : 'Material:'}</span>
                    <span>{formatCurrency(calc.base)}</span>
                  </div>
                  {calc.custoDobra > 0 && (
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Dobra técnica ({formatCurrency(config.dobraTecnicaFolha)}/folha):</span>
                      <span>{formatCurrency(calc.custoDobra)}</span>
                    </div>
                  )}
                  {calc.pisoAplicado && (
                    <div className="flex justify-between text-sm text-amber-700 pt-1 border-t border-gray-200">
                      <span>Pedido mínimo aplicado:</span>
                      <span>{formatCurrency(calc.piso)}</span>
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
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GraficaCalculator;

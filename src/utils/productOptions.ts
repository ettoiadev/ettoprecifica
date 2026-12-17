import { PricingConfig, ProductVariation, NotaFiscalConfig, defaultConfig } from '../types/pricing';

/**
 * Modelo unificado de opções de produto.
 *
 * As calculadoras de "lista" apresentam uma lista de tipos/materiais selecionáveis.
 * Historicamente essas opções eram hardcoded dentro de cada calculadora. Aqui elas
 * passam a viver em uma lista editável `variations: ProductVariation[]` na config de
 * cada seção, permitindo CRUD total (inserir, editar, renomear, excluir) pelas
 * Configurações.
 *
 * Para não quebrar configs já salvas, os campos tipados originais continuam em
 * PricingConfig e `migrateConfig` semeia a lista a partir deles quando ausente.
 */

export type OptionListSection =
  | 'vidro'
  | 'instalacao';

interface BaseOptionDef {
  id: string;
  label: string;
  priceKey: string;
  category?: string;
}

interface SectionOptionsDef {
  baseOptions: BaseOptionDef[];
  /**
   * Se true, as `customVariations` legadas dessa seção também eram opções de tipo
   * (radio) e devem ser incorporadas à lista unificada durante a migração
   * (Adesivo/Lona). Em placaPS as customVariations são adicionais (checkbox) e
   * NÃO devem ser incorporadas.
   */
  foldLegacyCustomVariations: boolean;
  /** Unidade padrão das opções desta seção (default: 'm²'). */
  unit?: string;
}

export const SECTION_OPTIONS: Record<OptionListSection, SectionOptionsDef> = {
  vidro: {
    baseOptions: [
      { id: '6mm', label: '6mm', priceKey: 'espessura6mm' },
      { id: '8mm', label: '8mm', priceKey: 'espessura8mm' },
    ],
    foldLegacyCustomVariations: false,
  },
  instalacao: {
    baseOptions: [
      { id: 'jacarei', label: 'Jacareí', priceKey: 'jacarei' },
      { id: 'sjCampos', label: 'S.J.Campos', priceKey: 'sjCampos' },
      { id: 'cacapavaTaubate', label: 'Caçapava/Taubaté', priceKey: 'cacapavaTaubate' },
      { id: 'litoral', label: 'Litoral', priceKey: 'litoral' },
      { id: 'guararemaSantaIsabel', label: 'Guararema/Sta Isabel', priceKey: 'guararemaSantaIsabel' },
      { id: 'santaBranca', label: 'Sta Branca', priceKey: 'santaBranca' },
      { id: 'saoPaulo', label: 'São Paulo', priceKey: 'saoPaulo' },
      { id: 'instalacaoLoja', label: 'Instalação em Loja', priceKey: 'instalacaoLoja' },
    ],
    foldLegacyCustomVariations: false,
    unit: 'serviço',
  },
};

const OPTION_LIST_SECTIONS = Object.keys(SECTION_OPTIONS) as OptionListSection[];

// Base canônica das listas editáveis de itens (`config.<secao>.itens`). Cada
// entrada diz o id, nome, descrição/categoria e a qual campo de preço da config a
// semente corresponde. migrateConfig usa isto para semear `itens` a partir dos
// preços já salvos (preservando ajustes; idempotente). Chave `itens` (não
// `variations`) de propósito, para não colidir com esquemas antigos.
type ItemBase = { id: string; label: string; description?: string; category?: string; priceKey: string; unit?: string; minPrice?: number };

export const ADESIVO_BASE: ItemBase[] = [
  { id: 'digital', label: 'Adesivo Impresso', description: 'Impressão só refilado', priceKey: 'digital' },
  { id: 'digitalPeliculaTransparente', label: 'Adesivo Impresso Laminado Fosco ou Brilho', description: 'Impressão com laminação brilho ou fosco', priceKey: 'digitalPeliculaTransparente' },
  { id: 'transparente', label: 'Adesivo Transparente Impresso', description: 'Impressão', priceKey: 'transparente' },
  { id: 'perfurado', label: 'Adesivo Perfurado', description: 'Para carros ou vidros', priceKey: 'perfurado' },
  { id: 'recorte1Cor', label: 'Adesivo Recorte 1 Cor', description: 'Recorte Gold Max', priceKey: 'recorte1Cor' },
  { id: 'recorte2Cores', label: 'Adesivo Recorte 2 Cores', description: 'Recorte Gold Max', priceKey: 'recorte2Cores' },
  { id: 'jateado', label: 'Adesivo Jateado', description: 'Para vidros', priceKey: 'jateado' },
  { id: 'blackout', label: 'Adesivo corte contorno', description: 'Adesivo impresso com corte no formato', priceKey: 'blackout' },
  { id: 'refletivo', label: 'Adesivo Refletivo', description: 'Alta visibilidade / sinalização', priceKey: 'refletivo' },
  { id: 'imaCarroAdesivado', label: 'Imã de Carro Adesivado', description: 'Imã para carros', priceKey: 'imaCarroAdesivado' },
];

const LONA_BASE: ItemBase[] = [
  { id: 'bannerSemAcabamento', label: 'Banner / Faixa', priceKey: 'bannerSemAcabamento' },
  { id: 'reforcoIlhos', label: 'Lona reforço e ilhós', priceKey: 'reforcoIlhos' },
  { id: 'lonaGrande', label: 'Lona grande (maior que 1,80 largura)', priceKey: 'lonaGrande' },
  { id: 'lonaTranslucida', label: 'Lona translúcida', priceKey: 'lonaTranslucida' },
];

const PLACA_PS_BASE: ItemBase[] = [
  { id: 'branco1mm', label: 'Placa PS Branco 1mm', priceKey: 'branco1mm' },
  { id: 'branco2mm', label: 'Placa PS Branco 2mm', priceKey: 'branco2mm' },
  { id: 'branco3mm', label: 'Placa PS Branco 3mm', priceKey: 'branco3mm' },
  { id: 'cristal15mm', label: 'PS Cristal 1,5mm', priceKey: 'cristal15mm' },
  { id: 'cristal2mm', label: 'PS Cristal 2mm', priceKey: 'cristal2mm' },
  { id: 'cristal3mm', label: 'PS Cristal 3mm', priceKey: 'cristal3mm' },
];

const PLACA_ACM_BASE: ItemBase[] = [
  { id: 'brancoBrilho3mm', label: 'ACM Branco Brilho 3mm', priceKey: 'brancoBrilho3mm' },
  { id: 'madeira3mm', label: 'ACM Madeira 3mm', priceKey: 'madeira3mm' },
];

const LASER_BASE: ItemBase[] = [
  { id: 'acrilicoColorido3mm', label: 'Acrílico Colorido 3mm', category: 'Acrílico', priceKey: 'acrilicoColorido3mm' },
  { id: 'acrilicoCristal2mm', label: 'Acrílico Cristal 2mm', category: 'Acrílico', priceKey: 'acrilicoCristal2mm' },
  { id: 'acrilicoCristal3mm', label: 'Acrílico Cristal 3mm', category: 'Acrílico', priceKey: 'acrilicoCristal3mm' },
  { id: 'acrilicoCristal5mm', label: 'Acrílico Cristal 5mm', category: 'Acrílico', priceKey: 'acrilicoCristal5mm' },
  { id: 'acrilicoCristal8mm', label: 'Acrílico Cristal 8mm', category: 'Acrílico', priceKey: 'acrilicoCristal8mm' },
  { id: 'acrilicoCristal10mm', label: 'Acrílico Cristal 10mm', category: 'Acrílico', priceKey: 'acrilicoCristal10mm' },
  { id: 'espelhadoDourado2mm', label: 'Acrílico Espelhado Dourado 2mm', category: 'Acrílico Espelhado', priceKey: 'espelhadoDourado2mm' },
  { id: 'espelhadoPrata2mm', label: 'Acrílico Espelhado Prata 2mm', category: 'Acrílico Espelhado', priceKey: 'espelhadoPrata2mm' },
  { id: 'espelhadoRose2mm', label: 'Acrílico Espelhado Rosé 2mm', category: 'Acrílico Espelhado', priceKey: 'espelhadoRose2mm' },
  { id: 'mdf3mm', label: 'MDF 3mm', category: 'Outros', priceKey: 'mdf3mm' },
  { id: 'mdf6mm', label: 'MDF 6mm', category: 'Outros', priceKey: 'mdf6mm' },
  { id: 'mdf9mm', label: 'MDF 9mm', category: 'Outros', priceKey: 'mdf9mm' },
  { id: 'psCristal2mm', label: 'PS Cristal 2mm', category: 'Outros', priceKey: 'psCristal2mm' },
  { id: 'psCristal3mm', label: 'PS Cristal 3mm', category: 'Outros', priceKey: 'psCristal3mm' },
];

const DTF_BASE: ItemBase[] = [
  { id: 'textilPremium', label: 'DTF Têxtil Premium', description: '57 cm', priceKey: 'textilPremium', unit: 'm' },
  { id: 'uvPremium', label: 'DTF UV Premium', description: '38 cm', priceKey: 'uvPremium', unit: 'm' },
];

// Mínimos = os do motor (fachada ACM R$500, lona R$300), sobre o preço sem nota.
/*
 * Ordem pedida pelo Étto em 30/10/26: as duas lonas simples primeiro (são as
 * que ele mais orça), depois o resto. A ordem daqui só vale para config NOVA —
 * quem já salvou tem a própria lista. Ver ORDEM_FACHADA_ANTIGA abaixo.
 */
const FACHADA_BASE: ItemBase[] = [
  { id: 'lonaCantoneira', label: 'Fachada em Lona — Cantoneira', description: 'Lona esticada com rebites e cantoneira', priceKey: 'lonaCantoneira', minPrice: 300 },
  { id: 'lonaIlhos', label: 'Fachada em Lona — Ilhós', description: 'Ilhós + abraçadeiras de nylon', priceKey: 'lonaIlhos', minPrice: 300 },
  { id: 'acmSimples', label: 'Fachada ACM — Simples', description: 'Estrutura em metalon + ACM', priceKey: 'acmSimples', minPrice: 500 },
  { id: 'acmRecortesDobras', label: 'Fachada ACM — Recortes/dobras', description: 'ACM com recortes e dobras', priceKey: 'acmRecortesDobras', minPrice: 500 },
  { id: 'acmLetraPvc', label: 'Fachada ACM + Letra PVC', description: 'ACM com letras em PVC', priceKey: 'acmLetraPvc', minPrice: 500 },
  { id: 'acmLetraIluminada', label: 'Fachada ACM + Letra iluminada', description: 'ACM com letras iluminadas', priceKey: 'acmLetraIluminada', minPrice: 500 },
  { id: 'lonaIluminada', label: 'Fachada em Lona iluminada (backlight)', description: 'Lona translúcida para backlight', priceKey: 'lonaIluminada', minPrice: 300 },
];

/**
 * Ordem que a Fachada tinha até 30/10/26. Serve para reordenar UMA VEZ a lista
 * de quem já salvou a config: se a ordem salva for exatamente esta, ninguém
 * mexeu nela e dá para aplicar a nova com segurança. Se o vendedor tiver
 * reordenado à mão (ou adicionado/removido tipo), a lista dele fica como está
 * — mudar seria desfazer uma escolha dele.
 */
const ORDEM_FACHADA_ANTIGA = [
  'acmSimples',
  'acmRecortesDobras',
  'acmLetraPvc',
  'acmLetraIluminada',
  'lonaCantoneira',
  'lonaIlhos',
  'lonaIluminada',
];

const reordenarFachadaIntocada = (itens: ProductVariation[]): ProductVariation[] => {
  const ids = itens.map((i) => i.id);
  if (ids.length !== ORDEM_FACHADA_ANTIGA.length) return itens;
  if (!ids.every((id, i) => id === ORDEM_FACHADA_ANTIGA[i])) return itens;
  const nova = FACHADA_BASE.map((b) => itens.find((i) => i.id === b.id)).filter(Boolean);
  return nova.length === itens.length ? (nova as ProductVariation[]) : itens;
};

/*
 * Gráfica (05/12/26): a categoria "Impressão A4 / A3" virou duas — "Impressão
 * A4" e "Impressão A3 e A3+" — e os rótulos perderam o prefixo repetido
 * ("Impressão A4 — sulfite 90g" → "Sulfite 90g"). A ordem do array não mudou:
 * os quatro A4 já vinham antes dos cinco A3, então partir a categoria nesse
 * ponto basta.
 *
 * Sem isto, quem já salvou a config (a aba subiu hoje, então é bem possível)
 * continuaria vendo o bloco antigo e acharia que o pedido não foi atendido.
 *
 * A troca é POR ITEM e só acontece se o rótulo ainda for exatamente o padrão
 * antigo — se o vendedor renomeou, o nome dele fica. Mais conservador que o
 * critério da Fachada, que olha a lista inteira: aqui um item renomeado não
 * impede os outros oito de serem corrigidos.
 */
const GRAFICA_RENOMEIA: Record<string, { antigo: string; label: string; category: string }> = {
  a4Sulfite: { antigo: 'Impressão A4 — sulfite 90g', label: 'Sulfite 90g', category: 'Impressão A4' },
  a4Offset180: { antigo: 'Impressão A4 — offset 180g', label: 'Offset 180g', category: 'Impressão A4' },
  a4Couche: { antigo: 'Impressão A4 — couché 210g', label: 'Couché 210g', category: 'Impressão A4' },
  a4Foto: { antigo: 'Impressão A4 — fotográfico 180g', label: 'Fotográfico 180g', category: 'Impressão A4' },
  a3Sulfite: { antigo: 'Impressão A3 — sulfite 90g', label: 'Sulfite 90g', category: 'Impressão A3 e A3+' },
  a3Offset180: { antigo: 'Impressão A3 — offset 180g', label: 'Offset 180g', category: 'Impressão A3 e A3+' },
  a3Couche: { antigo: 'Impressão A3 — couché 210g', label: 'Couché 210g', category: 'Impressão A3 e A3+' },
  a3Foto: { antigo: 'Impressão A3 — fotográfico 180g', label: 'Fotográfico 180g', category: 'Impressão A3 e A3+' },
  a3PlusFoto: { antigo: 'Impressão A3+ — fotográfico 180g', label: 'Fotográfico 180g — A3+', category: 'Impressão A3 e A3+' },
  // As outras três categorias tinham o mesmo prefixo repetido; a categoria
  // dela já diz o que o rótulo repetia. Aqui a categoria não muda.
  etiquetaA4: { antigo: 'Etiqueta adesiva A4', label: 'A4 — sem recorte', category: 'Etiquetas adesivas' },
  etiquetaA4Recorte: { antigo: 'Etiqueta adesiva A4 — com recorte', label: 'A4 — com recorte', category: 'Etiquetas adesivas' },
  etiquetaA3: { antigo: 'Etiqueta adesiva A3', label: 'A3 — sem recorte', category: 'Etiquetas adesivas' },
  etiquetaA3Recorte: { antigo: 'Etiqueta adesiva A3 — com recorte', label: 'A3 — com recorte', category: 'Etiquetas adesivas' },
  plotA2Traco: { antigo: 'Plotagem A2 — traço', label: 'A2 — traço', category: 'Plotagem de projeto' },
  plotA2Cor: { antigo: 'Plotagem A2 — colorida', label: 'A2 — colorida', category: 'Plotagem de projeto' },
  plotA1Traco: { antigo: 'Plotagem A1 — traço', label: 'A1 — traço', category: 'Plotagem de projeto' },
  plotA1Cor: { antigo: 'Plotagem A1 — colorida', label: 'A1 — colorida', category: 'Plotagem de projeto' },
  plotA0Traco: { antigo: 'Plotagem A0 — traço', label: 'A0 — traço', category: 'Plotagem de projeto' },
  plotA0Cor: { antigo: 'Plotagem A0 — colorida', label: 'A0 — colorida', category: 'Plotagem de projeto' },
  sedaAvulso: { antigo: 'Papel seda impresso 60 × 50 cm — até 24 folhas', label: 'Até 24 folhas', category: 'Papel seda' },
  seda25: { antigo: 'Papel seda impresso 60 × 50 cm — 25 a 99 folhas', label: '25 a 99 folhas', category: 'Papel seda' },
  seda100: { antigo: 'Papel seda impresso 60 × 50 cm — 100 ou mais', label: '100 ou mais folhas', category: 'Papel seda' },
};

const separarGraficaIntocada = (itens: ProductVariation[]): ProductVariation[] =>
  itens.map((i) => {
    const novo = GRAFICA_RENOMEIA[i.id];
    if (!novo || i.label !== novo.antigo) return i;
    return { ...i, label: novo.label, category: novo.category };
  });

/*
 * Gráfica (07/12/26, auditoria de preços pedida pelo Étto). Duas correções que
 * precisam alcançar quem já salvou a config:
 *
 *  1. **A0 sai da lista.** A T3170x é de 24" (61 cm) e o A0 mede 84,1 × 118,9
 *     cm — os dois lados passam da largura, então não sai nem girando. Eram
 *     dois itens vendáveis que a produção não entrega. O aviso de largura do
 *     app só vale no modo por m², então nunca disparava nesses itens.
 *  2. **Faixas de quantidade** nos formatos de A4/A3 e nas etiquetas.
 *
 * Os valores novos vêm do próprio `defaultConfig`, não de uma segunda cópia
 * aqui: duas listas de preço sairiam de sincronia no primeiro ajuste.
 *
 * Como sempre, o critério é conservador e POR ITEM. A0 só é removido se o
 * preço salvo ainda for o semeado, e a faixa só é copiada se o item não tiver
 * faixa nenhuma E o preço avulso ainda for o semeado. Preço próprio do vendedor
 * significa que ele decidiu algo ali — mexer seria desfazer a escolha dele.
 *
 * Hoje isto é efetivamente inócuo: a config salva do Étto é de 23/11/26 e nem
 * tem a seção `grafica` (a aba subiu em 05/12), então o `deepMergeConfig` já
 * entrega o default inteiro. Existe para o caso de ele salvar Configurações
 * antes desta versão subir — e é o mesmo padrão da Fachada e do Laser.
 */
const A0_REMOVIDOS: Record<string, number> = { plotA0Traco: 15, plotA0Cor: 19 };

const atualizarGraficaIntocada = (folhas: ProductVariation[]): ProductVariation[] => {
  const base = defaultConfig.grafica.folhas ?? [];
  return folhas
    .filter((o) => !(o.id in A0_REMOVIDOS && o.price === A0_REMOVIDOS[o.id]))
    .map((o) => {
      if (Array.isArray(o.faixas) && o.faixas.length > 0) return o;
      const padrao = base.find((b) => b.id === o.id);
      if (!padrao?.faixas?.length || o.price !== padrao.price) return o;
      return { ...o, faixas: padrao.faixas };
    });
};

/*
 * Laser (07/12/26): auditoria de preços pedida pelo Étto. Os 14 materiais foram
 * alinhados ao concorrente direto (Infinity Place, São Paulo capital — corte
 * por m² com material incluso, sem instalação, o mesmo modelo de negócio).
 *
 * Como `migrateConfig` só semeia `itens` quando a lista está AUSENTE, mexer na
 * semente (defaultConfig.laser) não alcançaria quem já salvou — e a config dele
 * está salva desde 23/11/26, então sem isto ele continuaria vendo os preços
 * antigos e acharia que o pedido não foi atendido.
 *
 * A troca é POR ITEM e só acontece se o preço salvo ainda for um dos valores
 * anteriores conhecidos. Se o vendedor pôs um preço próprio fora dessa lista, o
 * preço DELE fica — mesmo critério de `reordenarFachadaIntocada` e
 * `separarGraficaIntocada`: corrigir seria desfazer uma escolha dele.
 *
 * `espelhadoPrata2mm` aceita DOIS valores antigos: a semente era 540 e a config
 * salva tinha 780 (editado à mão). Era o item mais fora de curva da auditoria —
 * 7,2× o custo, contra 5,4× do dourado, que custa praticamente o mesmo
 * (R$108,37 e R$109,75/m²).
 */
const LASER_PRECOS_NOVOS: Record<string, { antigos: number[]; novo: number }> = {
  acrilicoColorido3mm: { antigos: [390], novo: 374.99 },
  acrilicoCristal2mm: { antigos: [380], novo: 274.99 },
  acrilicoCristal3mm: { antigos: [430], novo: 324.99 },
  acrilicoCristal5mm: { antigos: [600], novo: 424.99 },
  acrilicoCristal8mm: { antigos: [980], novo: 574.99 },
  acrilicoCristal10mm: { antigos: [1250], novo: 674.99 },
  espelhadoDourado2mm: { antigos: [590], novo: 303.0 },
  espelhadoPrata2mm: { antigos: [540, 780], novo: 262.99 },
  espelhadoRose2mm: { antigos: [590], novo: 303.0 },
  mdf3mm: { antigos: [260], novo: 95.9 },
  mdf6mm: { antigos: [380], novo: 103.9 },
  mdf9mm: { antigos: [520], novo: 110.9 },
  psCristal2mm: { antigos: [380], novo: 150.0 },
  psCristal3mm: { antigos: [490], novo: 171.0 },
};

const atualizarLaserIntocado = (itens: ProductVariation[]): ProductVariation[] =>
  itens.map((i) => {
    const novo = LASER_PRECOS_NOVOS[i.id];
    if (!novo || !novo.antigos.includes(i.price)) return i;
    return { ...i, price: novo.novo };
  });

// Seções que têm lista editável `itens` (semeadas por migrateConfig).
const ITENS_BASE: Record<string, ItemBase[]> = {
  adesivo: ADESIVO_BASE,
  lona: LONA_BASE,
  placaPS: PLACA_PS_BASE,
  placaACM: PLACA_ACM_BASE,
  fachada: FACHADA_BASE,
  laser: LASER_BASE,
  dtf: DTF_BASE,
};

/** Constrói a lista de opções a partir dos campos base atuais da seção. */
const seedVariations = (
  section: OptionListSection,
  sectionConfig: Record<string, unknown> | undefined,
): ProductVariation[] => {
  const def = SECTION_OPTIONS[section];
  const unit = def.unit ?? 'm²';
  const base: ProductVariation[] = def.baseOptions.map((o) => ({
    id: o.id,
    label: o.label,
    price: Number(sectionConfig?.[o.priceKey]) || 0,
    unit,
    ...(o.category ? { category: o.category } : {}),
  }));

  if (def.foldLegacyCustomVariations && Array.isArray(sectionConfig?.customVariations)) {
    return [...base, ...(sectionConfig!.customVariations as ProductVariation[])];
  }

  return base;
};

/**
 * Garante que cada seção de lista tenha `variations`. Idempotente: só semeia
 * quando ausente, preservando edições/preços já salvos pelo usuário.
 */
/*
 * Alíquota de NF que estava guardada SEM NUNCA TER TIDO TELA.
 *
 * `config.notaFiscal.percentual` existia desde um esquema antigo, nunca
 * apareceu em Configurações e **nenhuma calculadora o lia** — as 11 abas
 * manuais calculavam com a constante `ALIQUOTA_NF` (9,35%). Na config salva do
 * Étto o valor era **9,31%**, que é a alíquota do MOTOR; o padrão de fábrica
 * era 15%. Nenhum dos dois pode ter sido digitado por ele, porque o campo não
 * tinha onde ser digitado.
 *
 * Ao ganhar tela em 17/12/26, deixar esse resíduo passar faria as 11 abas
 * manuais trocarem de alíquota sozinhas no primeiro carregamento — uma
 * mudança de preço em todo orçamento manual que ninguém pediu, e silenciosa.
 * Por isso os dois valores conhecidos voltam ao padrão.
 *
 * Mesmo critério de `atualizarLaserIntocado`: só troca o que ainda é um valor
 * ANTERIOR CONHECIDO. Qualquer outro número fica — a partir de agora ele tem
 * como digitar, e sobrescrever a escolha dele seria o defeito oposto.
 *
 * ⚠️ **9,35 NÃO entra nesta lista, de propósito**, mesmo tendo sido o padrão
 * nas primeiras horas do campo (antes de o padrão virar 6%). Daqui em diante
 * 9,35 é um número que ele PODE digitar, e pôr na lista o transformaria em
 * valor impossível de salvar — voltaria a 6% em todo carregamento. Conferido
 * por SQL em 17/12/26: a única config salva tinha 9,31, então ninguém chegou a
 * guardar 9,35 e não há o que alcançar.
 */
const ALIQUOTAS_NF_RESIDUAIS = [15, 9.31];

const limparAliquotaNfResidual = (nf: NotaFiscalConfig | undefined): NotaFiscalConfig => {
  const atual = Number(nf?.percentual);
  if (!Number.isFinite(atual) || ALIQUOTAS_NF_RESIDUAIS.includes(atual)) {
    return { ...(nf ?? {}), percentual: defaultConfig.notaFiscal.percentual };
  }
  return nf as NotaFiscalConfig;
};

export const migrateConfig = (config: PricingConfig): PricingConfig => {
  const next: PricingConfig = { ...config };

  OPTION_LIST_SECTIONS.forEach((section) => {
    const sectionConfig = next[section] as unknown as Record<string, unknown> | undefined;
    if (sectionConfig && !Array.isArray(sectionConfig.variations)) {
      next[section] = {
        ...(sectionConfig as object),
        variations: seedVariations(section, sectionConfig),
      } as never;
    }
  });

  // Semeia a lista editável `itens` de cada seção manual a partir dos campos de
  // preço da config (preserva preços já salvos). Idempotente: só semeia quando
  // ausente. A calculadora e o gerenciador de Configurações usam essa lista.
  (Object.keys(ITENS_BASE) as string[]).forEach((section) => {
    const sc = next[section as keyof PricingConfig] as unknown as Record<string, unknown> | undefined;
    const base = ITENS_BASE[section];
    if (sc && base && !Array.isArray(sc.itens)) {
      next[section as keyof PricingConfig] = {
        ...(sc as object),
        itens: base.map((o) => ({
          id: o.id,
          label: o.label,
          price: Number(sc[o.priceKey]) || 0,
          unit: o.unit ?? 'm²',
          ...(o.description ? { description: o.description } : {}),
          ...(o.category ? { category: o.category } : {}),
          ...(o.minPrice != null ? { minPrice: o.minPrice } : {}),
        })),
      } as never;
    }
  });

  // Reordena a Fachada de quem já tinha a lista salva, mas só se ela estiver
  // intocada (ver reordenarFachadaIntocada). Sem isso, a nova ordem valeria
  // apenas para config nova e o Étto continuaria vendo a antiga.
  const fachada = next.fachada as unknown as Record<string, unknown> | undefined;
  if (fachada && Array.isArray(fachada.itens)) {
    next.fachada = {
      ...(fachada as object),
      itens: reordenarFachadaIntocada(fachada.itens as ProductVariation[]),
    } as never;
  }

  // Mesma ideia na Gráfica: separar A4 de A3 e encurtar os rótulos só vale
  // para config nova se quem já salvou não for alcançado aqui.
  const grafica = next.grafica as unknown as Record<string, unknown> | undefined;
  if (grafica && Array.isArray(grafica.folhas)) {
    next.grafica = {
      ...(grafica as object),
      folhas: atualizarGraficaIntocada(separarGraficaIntocada(grafica.folhas as ProductVariation[])),
    } as never;
  }

  // Mesma ideia no Laser: os preços da auditoria de 07/12/26 só valeriam para
  // config nova se quem já salvou não fosse alcançado aqui.
  const laser = next.laser as unknown as Record<string, unknown> | undefined;
  if (laser && Array.isArray(laser.itens)) {
    next.laser = {
      ...(laser as object),
      itens: atualizarLaserIntocado(laser.itens as ProductVariation[]),
    } as never;
  }

  // Alíquota de NF: limpa o resíduo de quem tinha o campo salvo sem nunca ter
  // tido tela (ver limparAliquotaNfResidual). Sem isto, ganhar tela mudaria o
  // preço das 11 abas manuais sozinho.
  next.notaFiscal = limparAliquotaNfResidual(next.notaFiscal);

  return next;
};

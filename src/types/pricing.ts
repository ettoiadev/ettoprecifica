// Interface para variações customizadas
/**
 * Uma faixa de quantidade. Vale a partir de `aPartirDe` unidades (inclusive).
 *
 * A faixa que se aplica é a de MAIOR `aPartirDe` que não passa da quantidade
 * pedida — ver `precoPorQuantidade`. É o oposto do `FaixaAlturaLetra`, que
 * trabalha com limite superior (`ateCm`): aqui não existe teto, porque pedido
 * grande não pode ficar sem preço.
 *
 * Usada hoje só na Gráfica (07/12/26). Era o único bloco do app em que TODA
 * fonte de mercado tem faixa de volume e o app não tinha nenhuma: um pedido de
 * 100 folhas A3 fotográficas saía por R$900 contra ~R$150 do concorrente.
 */
export interface FaixaQuantidade {
  id: string;
  /** quantidade mínima para esta faixa valer */
  aPartirDe: number;
  /** preço unitário nesta faixa */
  price: number;
}

export interface ProductVariation {
  id: string;
  label: string;
  /** Descrição curta opcional (subtítulo do item na frente). */
  description?: string;
  price: number;
  unit?: string;
  category?: string;
  /**
   * Valor mínimo (piso) cobrado para este item, incidindo sobre o total da linha
   * (área × preço × quantidade). Abaixo dele, cobra-se o mínimo; ao ultrapassá-lo,
   * passa a valer o cálculo por m². Se ausente, usa DEFAULT_MINIMUM_CHARGE (R$20).
   */
  minPrice?: number;
  /**
   * Faixas de quantidade (desconto por volume). Ausente ou vazia = preço único
   * em `price`, que é o comportamento de todas as outras abas.
   */
  faixas?: FaixaQuantidade[];
}

// Adesivos (impresso + recorte) também têm preço MANUAL, definido em
// Configurações (como a Lona). Nove tipos da planilha do Étto, cada um com preço
// por m²; o preço com nota fiscal sai de um percentual único. Etiquetas NÃO entra
// aqui — continua no motor da skill (sub-aba própria).
export interface AdesivoConfig {
  digital: number;
  digitalPeliculaTransparente: number;
  transparente: number;
  perfurado: number;
  recorte1Cor: number;
  recorte2Cores: number;
  jateado: number;
  blackout: number;
  refletivo: number;
  imaCarroAdesivado: number;
  notaFiscalPercentual: number;
  // Adicional opcional por m² (máscara de transferência) que compõe o preço dos
  // adesivos de recorte (1 cor, 2 cores e refletivo). Editável em Configurações;
  // some para os demais tipos.
  mascaraTransferenciaM2: number;
  /*
   * DIFICULDADE DO RECORTE (05/12/26, a pedido do Étto depois de um trabalho
   * de 20 adesivos de um logo cheio de letras).
   *
   * O preço por m² (e o do motor) cobre o vinil e o corte, que dependem da
   * ÁREA. Mas limpar (weeding) e mascarar dependem do número de detalhes, não
   * do tamanho: dois adesivos de 60×30 cm, um com uma palavra e outro com um
   * logo de 90 caracteres, gastam a mesma chapa e tempos de bancada muito
   * diferentes. Por isso a dificuldade entra como TEMPO, não como
   * multiplicador do preço cheio — multiplicar o total encareceria o vinil,
   * que não fica mais caro porque o desenho é difícil.
   *
   * Custo = minutos do nível × quantidade ÷ 60 × `acabamentoHora`.
   *
   * O nível "Simples" é SEMPRE zero e não tem campo: é a linha de base que o
   * preço por m² já cobre. Um "simples" configurável convidaria a cobrar duas
   * vezes a mesma bancada.
   */
  /** R$ por hora de bancada (limpeza e mascaramento) do recorte */
  acabamentoHora: number;
  /** minutos extras POR PEÇA no nível Médio */
  dificuldadeMedioMin: number;
  /** minutos extras POR PEÇA no nível Complexo */
  dificuldadeComplexoMin: number;
  /** minutos extras POR PEÇA no nível Muito complexo */
  dificuldadeMuitoComplexoMin: number;
  /*
   * INSTALAÇÃO EXTERNA (18/12/26, a pedido do Étto) — quatro valores
   * PRÉ-FIXADOS que o vendedor escolhe, informados por ele: 80 / 120 / 150 /
   * 250. Entram pelo diálogo de perguntas (`PerguntasAdesivo.tsx`).
   *
   * São campos fixos e não lista dinâmica, mesmo critério do Toldo e da Lona:
   * é um conjunto estável de valores, não um catálogo que cresce. Valor zerado
   * simplesmente não é oferecido na tela — dá para trabalhar com dois ou três.
   *
   * ⚠️ É valor FECHADO por orçamento, não por peça: não multiplica pela
   * quantidade. Vinte adesivos instalados no mesmo lugar são uma instalação.
   */
  instalacaoValor1: number;
  instalacaoValor2: number;
  instalacaoValor3: number;
  instalacaoValor4: number;
  // Lista editável de tipos de adesivo (nome, descrição, preço e ordem),
  // gerenciada em Configurações. Semeada por migrateConfig a partir dos campos
  // acima (preserva preços já salvos). A calculadora renderiza a partir dela.
  itens?: ProductVariation[];
}

// Lona é o único produto com preço MANUAL (definido em Configurações), não pelo
// motor da skill. Cada acabamento tem um preço por m²; a Laca de Proteção é um
// adicional opcional por m²; o preço com nota fiscal sai de um percentual único.
export interface LonaConfig {
  bannerSemAcabamento: number;
  reforcoIlhos: number;
  lonaGrande: number;
  lonaTranslucida: number;
  lacaProtecaoM2: number;
  notaFiscalPercentual: number;
  // Lista editável de acabamentos (nome, descrição, preço, ordem), semeada por
  // migrateConfig a partir dos campos acima. A calculadora renderiza a partir dela.
  itens?: ProductVariation[];
}

// Placas (PS e ACM) também têm preço MANUAL, editável em Configurações (como Lona
// e Adesivos). Preços padrão = os preços de venda/m² que já vinham do motor da
// skill (lidos via SQL em 30/07/26); o preço com nota sai de um percentual único
// (a NF do motor era ×1,0931 = 9,31%).
export interface PlacaPSConfig {
  branco1mm: number;
  branco2mm: number;
  branco3mm: number;
  cristal15mm: number;
  cristal2mm: number;
  cristal3mm: number;
  /** Laminação: adicional opcional por m², somado ao preço/m² da placa (mesmo
   *  modelo da laca de proteção da Lona). Editável em Configurações. */
  laminacaoM2: number;
  notaFiscalPercentual: number;
  itens?: ProductVariation[];
}

export interface PlacaACMConfig {
  brancoBrilho3mm: number;
  madeira3mm: number;
  notaFiscalPercentual: number;
  itens?: ProductVariation[];
}

// Fachada também tem preço MANUAL por m² (como Lona/Placas), editável em
// Configurações. Preços padrão = preço de mercado/m² que vinha do motor da skill
// (lido via SQL em 21/09/26); cada item tem também um valor mínimo (piso sobre o
// preço sem nota, como o motor: ACM R$500, lona R$300). A lista `itens` é a fonte
// da calculadora; os campos planos só semeiam `itens` (migrateConfig).
export interface FachadaConfig {
  acmSimples: number;
  acmRecortesDobras: number;
  acmLetraPvc: number;
  acmLetraIluminada: number;
  lonaCantoneira: number;
  lonaIlhos: number;
  lonaIluminada: number;
  itens?: ProductVariation[];
}

/**
 * Uma faixa de altura de letra. Vale para letras de até `ateCm` (inclusive).
 * A faixa de MAIOR `ateCm` da lista é também a de cima: altura acima dela usa
 * o preço dela. Sem isso, uma letra fora de todas as faixas ficaria sem preço.
 */
export interface FaixaAlturaLetra {
  id: string;
  ateCm: number;
  /** R$ por cm de altura, por letra */
  precoCm: number;
}

/** Material cobrado por altura da letra (ACM, galvanizado, inox, impressão 3D). */
export interface MaterialLetraCaixa {
  id: string;
  label: string;
  /** preço padrão, sem iluminação */
  faixas: FaixaAlturaLetra[];
  /** tabela própria do frontal acrílico (LED já incluso); vazia = não oferece */
  faixasFrontal?: FaixaAlturaLetra[];
}

/**
 * Espessura de PVC, cobrada por m² de placa. É um `ProductVariation` (id,
 * label, price) de propósito: assim a lista usa o mesmo `CustomVariationsManager`
 * das outras seções, em vez de um editor só para ela. `price` é o R$/m².
 */
export type EspessuraPvcLetra = ProductVariation;

/*
 * Letra Caixa com preço MANUAL (11/11/26). Reescrita: os campos antigos
 * (`espessura10mm: 50`, `pinturaAutomotiva`, `fitaDuplaFace`) eram resíduo de um
 * esquema que nunca bateu com o motor — o PVC real é R$524/m², não R$70. Dados
 * velhos salvos são inofensivos: o deep-merge preserva, e a calculadora lê só
 * as chaves novas.
 *
 * São DOIS modelos de cobrança na mesma aba, como no motor:
 *   PVC    → R$/m² da placa, por espessura, com piso de projeto
 *   outros → R$/cm de altura × nº de caracteres, por faixa de altura
 */
export interface LetraCaixaConfig {
  pvcEspessuras: EspessuraPvcLetra[];
  /** piso de projeto do PVC: orçamento nenhum sai abaixo disto */
  pvcPisoProjeto: number;
  materiais: MaterialLetraCaixa[];
  /** acréscimo da retroiluminada, em % sobre o preço padrão */
  retroPercentual: number;

  /*
   * Pintura automotiva (PU). O R$/m² NÃO é digitado: é DERIVADO destes seis
   * números (ver `precoM2Pintura`), porque o que o Étto sabe de cor é o preço
   * da lata, não o preço do metro quadrado. A conta aparece na tela para ele
   * conferir o caminho inteiro: lata -> litro -> m² -> multiplicador.
   */
  /** R$ da lata de 1/4 de tinta PU de cor PADRÃO (pronta na prateleira) */
  pinturaSimplesLata: number;
  /** R$ da lata de 1/4 de cor ESPECIAL (fórmula feita na loja, perolizado, candy) */
  pinturaEspecialLata: number;
  /** litros da lata: 1/4 de galão = 0,9 L (há fabricante com 0,8 L) */
  pinturaVolumeLataL: number;
  /** m² cobertos por litro em UMA demão (ficha técnica de PU: 8 a 10) */
  pinturaRendimentoM2L: number;
  /** demãos aplicadas */
  pinturaDemaos: number;
  /** multiplicador sobre o custo da tinta: preparação, mão de obra, perda e margem */
  pinturaMultiplicador: number;
}

export interface VidroConfig {
  espessura6mm: number;
  espessura8mm: number;
  prolongadores: number;
  customVariations?: ProductVariation[];
  variations?: ProductVariation[];
}

export interface LuminosoConfig {
  lona: number;
  metalon20x20: number;
  acm122: number;
  acm150: number;
  lampadaTubular122: number;
  lampadaTubular60: number;
  moduloLed17w: number;
  moduloLed15w: number;
  fonteChaveada5a: number;
  fonteChaveada10a: number;
  fonteChaveada15a: number;
  fonteChaveada20a: number;
  fonteChaveada30a: number;
  luminosoRedondoOval: number;
  // Novos parâmetros para estrutura metálica
  estruturaMetalica: {
    precoPorBarra: number;
    comprimentoBarra: number;
  };
}

// Laser também tem preço MANUAL (como Lona/Adesivos/Placas). Lista curada pelo
// Étto (só os materiais dos prints), com os preços de venda/m² reais que vinham
// da skill (tabela laser_materiais, lidos via SQL em 30/07/26). Agrupados por
// categoria só para a UI. O preço com nota sai de um percentual único (9,31%).
export interface LaserConfig {
  // Acrílico
  acrilicoColorido3mm: number;
  acrilicoCristal2mm: number;
  acrilicoCristal3mm: number;
  acrilicoCristal5mm: number;
  acrilicoCristal8mm: number;
  acrilicoCristal10mm: number;
  // Acrílico Espelhado
  espelhadoDourado2mm: number;
  espelhadoPrata2mm: number;
  espelhadoRose2mm: number;
  // Outros
  mdf3mm: number;
  mdf6mm: number;
  mdf9mm: number;
  psCristal2mm: number;
  psCristal3mm: number;
  /*
   * Adesivo aplicado no VERSO da peça (acrílico com adesivo atrás). É um
   * adicional por m², sobre a mesma área do corte — não é material de corte,
   * por isso fica fora da lista `itens` em vez de virar mais dois "materiais"
   * que o vendedor poderia escolher no lugar do acrílico.
   */
  /** adesivo impresso comum, R$/m² */
  adesivoImpressoM2: number;
  /** adesivo transparente com laminação branca, R$/m² */
  adesivoLaminadoM2: number;
  /**
   * Piso do pedido: abaixo dele cobra-se o mínimo. Zero = sem piso.
   *
   * Por m² puro, uma peça de 10×10cm em acrílico 2mm sairia a R$4,16 com nota
   * — não paga ligar a máquina nem o atendimento no balcão, e é justamente
   * nesta aba que cai o pedido pequeno de cliente final. O motor da skill já
   * tinha `preco_minimo_projeto` de R$20; o piso se perdeu quando a aba virou
   * preço manual em 30/07/26 e voltou aqui em 07/12/26.
   */
  pedidoMinimo: number;
  notaFiscalPercentual: number;
  // Lista editável de materiais (com categoria), semeada por migrateConfig.
  itens?: ProductVariation[];
}

// DTF também tem preço MANUAL (como os demais). Cobrado por METRO LINEAR (não m²).
// Preços padrão = o preço de venda/metro de 1 metro que vinha da skill (custo ×2,5),
// lido via SQL em 30/07/26. Faixas de quantidade foram simplificadas (um preço por
// tipo). "Uber" é um adicional opcional (busca do material), valor editável. O preço
// com nota sai de um percentual único (9,31%).
export interface DtfConfig {
  textilPremium: number;
  uvPremium: number;
  uberValor: number;
  notaFiscalPercentual: number;
  // Lista editável de tipos (nome, descrição/largura, preço/metro, ordem).
  itens?: ProductVariation[];
}

// Etiquetas/Rótulos com preço MANUAL por m² (não mais a matriz da skill). O preço
// por unidade = área da etiqueta × precoM2, com um piso por unidade (etiquetas
// pequenas caem no piso). Medida e quantidade são livres; as caixas de tamanho
// fixo e os lotes são apenas atalhos. O preço com nota sai de um percentual único.
export interface EtiquetasConfig {
  precoM2: number;
  minPorUnidade: number;
  notaFiscalPercentual: number;
}

/*
 * Gráfica rápida impressa na Epson SureColor T3170x (05/12/26, a pedido do
 * Étto, que comprou a máquina). Preço MANUAL, editável em Configurações.
 *
 * São DUAS listas porque a gráfica rápida cobra de duas formas, e misturá-las
 * numa só obrigaria o vendedor a converter de cabeça:
 *  - `folhas`: formato pronto, cobrado POR FOLHA (A4, A3, A3+, prancha de
 *    projeto A2/A1/A0, etiqueta adesiva). É como o balcão pede: "uma A1
 *    colorida".
 *  - `rolo`: material cobrado por M², para medida livre (faixa, pôster,
 *    adesivo recortado) — a impressora é de rolo, então existe pedido que não
 *    cai em formato nenhum.
 * Os dois preços de um mesmo papel são coerentes entre si (A1 colorida R$14 =
 * R$28/m² de sulfite, a mesma linha da lista por m²), senão o vendedor acharia
 * caminhos diferentes para o mesmo serviço.
 *
 * LARGURA MÁXIMA DE IMPRESSÃO = 0,61 m (rolo de 24" / 609,6 mm). A alimentação
 * de folha avulsa vai até 11×17" (A3+). Isso não é config: é limite da máquina.
 */
export interface GraficaConfig {
  /** itens de formato pronto, cobrados por FOLHA */
  folhas?: ProductVariation[];
  /** materiais cobrados por M², para medida livre */
  rolo?: ProductVariation[];
  /** dobra técnica da prancha de projeto (ABNT), por folha */
  dobraTecnicaFolha: number;
  /** piso do pedido: abaixo dele cobra-se o mínimo. Zero = sem piso. */
  pedidoMinimo: number;
}

/*
 * Toldo (27/10/26, substituiu a aba ACM3D). Três tipos, com unidades de
 * cobrança DIFERENTES: cortina e articulado por METRO LINEAR da largura; fixo
 * por METRO QUADRADO. Preços são campos fixos (três tipos estáveis), não lista
 * dinâmica — mesmo critério da Lona.
 *
 * `lonaLarguraUtil` é o que decide a solda: a lona vem em rolo de 1,40m, mas
 * só 1,35m é aproveitável depois do acabamento. Toldo mais largo que isso
 * precisa de faixas emendadas, e a emenda é vertical.
 */
export interface ToldoConfig {
  cortinaMetroLinear: number;
  articuladoMetroLinear: number;
  fixoM2: number;
  /** solda vertical entre faixas de lona, por metro de emenda */
  soldaMetroLinear: number;
  /** acabamento viseira, só no toldo cortina, por metro de largura */
  viseiraMetroLinear: number;
  /** largura aproveitável do rolo de lona, em METROS (não é dinheiro) */
  lonaLarguraUtil: number;
}

/**
 * Alíquota de nota fiscal dos produtos de preço MANUAL, em por cento.
 * Editável em Configurações > Pagamento > Nota fiscal desde 17/12/26; chega
 * nas calculadoras pelo `NotaFiscalContext`. Ver `ALIQUOTA_NF`.
 */
export interface NotaFiscalConfig {
  percentual: number;
}

export interface ArteFinalConfig {
  customVariations: ProductVariation[];
}

export interface CartaoCreditoConfig {
  creditoVista: number;
  taxa2x: number;
  taxa3x: number;
  taxa4x: number;
  taxa5x: number;
  taxa6x: number;
  taxa7x: number;
  taxa8x: number;
  taxa9x: number;
  taxa10x: number;
  taxa11x: number;
  taxa12x: number;
}

export interface InstalacaoConfig {
  jacarei: number;
  sjCampos: number;
  cacapavaTaubate: number;
  litoral: number;
  guararemaSantaIsabel: number;
  santaBranca: number;
  saoPaulo: number;
  instalacaoLoja: number;
  variations?: ProductVariation[];
}

export interface PricingConfig {
  adesivo: AdesivoConfig;
  lona: LonaConfig;
  placaPS: PlacaPSConfig;
  placaACM: PlacaACMConfig;
  fachada: FachadaConfig;
  letraCaixa: LetraCaixaConfig;
  vidro: VidroConfig;
  luminoso: LuminosoConfig;
  laser: LaserConfig;
  dtf: DtfConfig;
  etiquetas: EtiquetasConfig;
  toldo: ToldoConfig;
  grafica: GraficaConfig;
  notaFiscal: NotaFiscalConfig;
  arteFinal: ArteFinalConfig;
  cartaoCredito: CartaoCreditoConfig;
  /** Mesma forma do cartão, tabela diferente — ver `linkPagamento` no defaultConfig. */
  linkPagamento: CartaoCreditoConfig;
  instalacao: InstalacaoConfig;
}

/*
 * Faixas de quantidade da Gráfica (07/12/26, auditoria de preços pedida pelo
 * Étto). Quatro faixas: avulso (1 a 9), 10 a 49, 50 a 99 e 100 ou mais.
 *
 * Por que existem: era o único bloco do app em que TODA fonte de mercado tem
 * desconto por volume e o app não tinha nenhum. Um pedido de 100 folhas A3
 * fotográficas saía por R$900 aqui contra ~R$150 na Imprimir Express (Tatuí/SP,
 * catálogo 2026, que vai de R$6,50 avulso a R$1,50 acima de 100). A venda não
 * se perde no avulso — se perde no pedido de volume.
 *
 * Como os valores foram escolhidos, a pedido do Étto ("não quero ser o mais
 * barato, mas também não quero ser o mais caro"): a faixa mais profunda fica
 * MEIO DE CAMINHO entre o preço avulso dele e o piso do concorrente mais
 * barato. Conferido item a item — nenhuma faixa fica abaixo do mais barato do
 * mercado, e nenhuma fica abaixo de 3× o insumo (papel MLPrint + tinta Melani
 * a R$0,16/mL, sobre a área de rolo realmente consumida). A queda do avulso
 * até a faixa de 100 fica entre 26% e 44%.
 *
 * NÃO têm faixa, de propósito:
 *  - **Plotagem de projeto**: as duas fontes com tabela de plotagem (Live
 *    Printer e Arquiprint) não têm faixa nenhuma, e a Live Printer diz
 *    explicitamente que dobrar ou enrolar não muda o preço.
 *  - **Papel seda**: já resolve volume com TRÊS ITENS na lista (até 24, 25 a 99,
 *    100 ou mais). Somar faixas por cima daria dois mecanismos de desconto no
 *    mesmo produto, e eles se multiplicariam.
 *
 * ⚠️ A faixa mais profunda assume a T3170x, não a L1250: a tinta original da
 * L1250 custa ~R$0,85/mL contra R$0,16/mL do bulk Melani (5,3× mais), e é
 * CORANTE — não serve para etiqueta adesiva nem para nada manuseado. Pedido de
 * volume em A4 vai na T3170x; na L1250 o insumo sobe e a faixa de 100 aperta.
 */
const fq = (aPartirDe: number, price: number): FaixaQuantidade => ({
  id: `q${aPartirDe}`,
  aPartirDe,
  price,
});

const FAIXAS_GRAFICA: Record<string, FaixaQuantidade[]> = {
  a4Sulfite: [fq(1, 2.5), fq(10, 2.0), fq(50, 1.7), fq(100, 1.5)],
  a4Offset180: [fq(1, 3.0), fq(10, 2.5), fq(50, 2.2), fq(100, 2.0)],
  a4Couche: [fq(1, 4.0), fq(10, 3.4), fq(50, 3.0), fq(100, 2.7)],
  a4Foto: [fq(1, 5.0), fq(10, 4.2), fq(50, 3.6), fq(100, 3.2)],
  a3Sulfite: [fq(1, 4.5), fq(10, 3.6), fq(50, 3.0), fq(100, 2.7)],
  a3Offset180: [fq(1, 5.5), fq(10, 4.6), fq(50, 4.0), fq(100, 3.5)],
  a3Couche: [fq(1, 7.0), fq(10, 6.0), fq(50, 5.5), fq(100, 5.2)],
  a3Foto: [fq(1, 9.0), fq(10, 7.5), fq(50, 6.0), fq(100, 5.0)],
  a3PlusFoto: [fq(1, 12.0), fq(10, 10.0), fq(50, 8.5), fq(100, 7.5)],
  etiquetaA4: [fq(1, 15.0), fq(10, 12.0), fq(50, 10.0), fq(100, 8.5)],
  etiquetaA4Recorte: [fq(1, 22.0), fq(10, 18.0), fq(50, 15.0), fq(100, 13.0)],
  etiquetaA3: [fq(1, 25.0), fq(10, 20.0), fq(50, 17.0), fq(100, 14.0)],
  etiquetaA3Recorte: [fq(1, 35.0), fq(10, 29.0), fq(50, 24.0), fq(100, 20.0)],
};

/**
 * Alíquota de nota fiscal **padrão** dos produtos de preço MANUAL (Adesivos,
 * Lona, Placas, Fachada, Toldo, Laser, DTF, Etiquetas, Gráfica, Letra Caixa no
 * modo manual). Os preços aparecem com ela embutida; desmarcar a caixa de NF
 * concede exatamente esse desconto (para quem não quer nota).
 *
 * **Deixou de ser constante em 17/12/26**, a pedido do Étto: a alíquota dele
 * mudou (a contadora apurou **6%**) e ele precisava trocar sem depender de
 * deploy. Agora ela mora em `defaultConfig.notaFiscal.percentual`, editável em
 * **Configurações > Pagamento > Nota fiscal**, e chega nas calculadoras pelo
 * `NotaFiscalContext`.
 *
 * Este valor continua existindo como **padrão e rede de segurança**: é o que
 * vale para quem nunca salvou config, e o que o contexto usa quando o valor
 * salvo não é um número utilizável.
 *
 * **Era 9,35% até 17/12/26.** Virou 6% no mesmo dia, a pedido do Étto, depois
 * de a contadora apurar a alíquota real da empresa — ou seja, 9,35% deixou de
 * ser a alíquota vigente e passou a ser número histórico. Deixar o padrão em
 * 9,35 obrigaria ele a digitar 6 na tela para pagar o imposto certo, e quem
 * nunca abrisse Configurações seguiria cobrando 3,35 pontos a mais.
 *
 * ⚠️ Mudar este número **muda o preço de 11 abas**. A troca de 9,35 para 6
 * baixou todo orçamento manual em ~3,06% (1,0935 -> 1,06), e por isso os 9
 * testes que cifravam x1,0935 tiveram os valores esperados recalculados — não
 * é ajuste de teste, é o preço mudando de verdade.
 */
export const ALIQUOTA_NF = 6.0;

/**
 * Alíquota que o MOTOR da skill já embute em `preco_..._com_nota` (×1,0931,
 * confirmado por SQL — ver CLAUDE.md). Só para exibir no checkbox "Emitir com
 * nota fiscal" das abas Letra Caixa/Vidro/Luminoso/Cavaletes/Recorte 1-2 cores
 * — o app nunca recalcula esse valor, só escolhe entre os dois preços que a
 * skill já retorna (sem/com nota).
 *
 * ⚠️ **NÃO acompanha o campo de Configurações, e isso é limitação real, não
 * descuido.** Quem calcula o valor com nota dessas abas é a skill; o app só
 * escolhe uma das duas colunas que ela devolve. Baixar este número aqui
 * mudaria só o RÓTULO na tela e passaria a anunciar uma alíquota diferente da
 * que foi de fato cobrada — o defeito de "dois números para a mesma nota".
 * Para as abas do motor seguirem os 6%, a mudança é nas funções `calc_*` da
 * skill, fora deste app.
 */
export const ALIQUOTA_NF_MOTOR = 9.31;

export const defaultConfig: PricingConfig = {
  adesivo: {
    digital: 100.0,
    digitalPeliculaTransparente: 150.0,
    transparente: 120.0,
    perfurado: 200.0,
    recorte1Cor: 250.0,
    recorte2Cores: 380.0,
    jateado: 150.0,
    blackout: 130.0,
    refletivo: 130.0,
    imaCarroAdesivado: 420.0,
    notaFiscalPercentual: 20.0,
    mascaraTransferenciaM2: 30.0,
    /*
     * ⚠️ Os cinco números abaixo são PREMISSA minha, não dado do Étto —
     * é o primeiro lugar onde mexer se o preço sair torto.
     * A R$60/h cada minuto vale R$1, então "8 min" é "R$8 por peça": foi
     * escolhido assim de propósito, para ele conferir de cabeça.
     */
    acabamentoHora: 60.0,
    dificuldadeMedioMin: 3.0,
    dificuldadeComplexoMin: 8.0,
    dificuldadeMuitoComplexoMin: 15.0,
    // valores de instalação informados pelo Étto em 18/12/26
    instalacaoValor1: 80.0,
    instalacaoValor2: 120.0,
    instalacaoValor3: 150.0,
    instalacaoValor4: 250.0,
  },
  lona: {
    bannerSemAcabamento: 100.0,
    reforcoIlhos: 130.0,
    lonaGrande: 150.0,
    lonaTranslucida: 130.0,
    lacaProtecaoM2: 30.0,
    notaFiscalPercentual: 20.0,
  },
  placaPS: {
    branco1mm: 180.0,
    branco2mm: 220.0,
    branco3mm: 250.0,
    cristal15mm: 290.0,
    cristal2mm: 330.0,
    cristal3mm: 390.0,
    laminacaoM2: 40.0,
    notaFiscalPercentual: 9.31,
  },
  placaACM: {
    brancoBrilho3mm: 280.0,
    madeira3mm: 280.0,
    notaFiscalPercentual: 9.31,
  },
  fachada: {
    acmSimples: 450.0,
    acmRecortesDobras: 500.0,
    acmLetraPvc: 1050.0,
    acmLetraIluminada: 1400.0,
    lonaCantoneira: 250.0,
    lonaIlhos: 250.0,
    lonaIluminada: 600.0,
  },
  letraCaixa: {
    /*
     * PVC 20mm e o piso vêm do motor, conferidos por SQL (ver CLAUDE.md). As
     * outras espessuras entram em 0, e 0 NÃO vira preço: a calculadora recusa
     * e manda definir em Configurações. Mostrar R$0,00 pareceria um orçamento
     * válido e não seria.
     */
    pvcEspessuras: [
      { id: '10', label: 'PVC 10mm', price: 0 },
      { id: '20', label: 'PVC 20mm', price: 524.0 },
      { id: '30', label: 'PVC 30mm', price: 0 },
    ],
    pvcPisoProjeto: 300.0,
    // sem faixas preenchidas, cada material cai no motor (ver LetraCaixaCalculator)
    materiais: [
      { id: 'acm', label: 'ACM', faixas: [], faixasFrontal: [] },
      { id: 'galvanizado', label: 'Galvanizado', faixas: [], faixasFrontal: [] },
      { id: 'inox', label: 'Inox', faixas: [] },
      { id: 'impressao_3d', label: 'Impressão 3D', faixas: [], faixasFrontal: [] },
    ],
    retroPercentual: 45.0,
    /*
     * Pintura automotiva (PU). Os dois primeiros sao os precos que o Etto paga
     * na cidade dele (lata de 1/4). O rendimento de 9 m²/L por demao e o meio
     * da faixa das fichas tecnicas de PU (8 a 10 m²/L por demao), e 0,9 L e o
     * 1/4 de galao. O multiplicador de 2,5 e a mesma convencao de custo->venda
     * que o DTF e o Laser ja usam neste app.
     *
     * Resultado: cor padrao R$ 49,38/m² · cor especial R$ 123,46/m².
     */
    pinturaSimplesLata: 80.0,
    pinturaEspecialLata: 200.0,
    pinturaVolumeLataL: 0.9,
    pinturaRendimentoM2L: 9.0,
    pinturaDemaos: 2.0,
    pinturaMultiplicador: 2.5,
  },
  vidro: {
    espessura6mm: 60.0,
    espessura8mm: 80.0,
    prolongadores: 25.0,
  },
  luminoso: {
    lona: 20.0,
    metalon20x20: 15.0,
    acm122: 120.0,
    acm150: 150.0,
    lampadaTubular122: 25.0,
    lampadaTubular60: 15.0,
    moduloLed17w: 8.0,
    moduloLed15w: 7.0,
    fonteChaveada5a: 45.0,
    fonteChaveada10a: 65.0,
    fonteChaveada15a: 85.0,
    fonteChaveada20a: 105.0,
    fonteChaveada30a: 145.0,
    luminosoRedondoOval: 200.0,
    estruturaMetalica: {
      precoPorBarra: 34.0,
      comprimentoBarra: 6.0,
    },
  },
  laser: {
    /*
     * Preços alinhados ao concorrente direto em 07/12/26 (auditoria pedida pelo
     * Étto): Infinity Place, São Paulo capital — corte por m² com material
     * incluso, sem instalação, o mesmo modelo de negócio.
     *
     * ⚠️ Ele publica UM preço por material cobrindo várias espessuras (incolor
     * R$274,99 de 2 a 10mm) e a listagem diz "a partir de", então o número é
     * tratado como o da espessura mais FINA. Nas grossas soma-se só a diferença
     * de custo da chapa, mantendo a margem de serviço dele constante — decisão
     * do Étto entre três alternativas. Copiar R$274,99 literalmente venderia
     * acrílico 10mm abaixo do preço da própria chapa (~R$500/m²).
     *
     * A escada de custo vem do custo real dele (`materiais_custos`: colorido
     * 2mm R$102,50/m² e 3mm R$153,50/m² — exatamente linear, ~R$50/m² por mm).
     */
    acrilicoColorido3mm: 374.99,
    acrilicoCristal2mm: 274.99,
    acrilicoCristal3mm: 324.99,
    acrilicoCristal5mm: 424.99,
    acrilicoCristal8mm: 574.99,
    acrilicoCristal10mm: 674.99,
    espelhadoDourado2mm: 303.0,
    espelhadoPrata2mm: 262.99,
    // ele não vende rosé; usa o preço do espelhado colorido (dourado)
    espelhadoRose2mm: 303.0,
    mdf3mm: 95.9,
    mdf6mm: 103.9,
    mdf9mm: 110.9,
    psCristal2mm: 150.0,
    psCristal3mm: 171.0,
    // adesivo no verso (preços do Étto, 01/12/26)
    adesivoImpressoM2: 90.0,
    adesivoLaminadoM2: 120.0,
    // concorrente direto cobra R$60 de mínimo no acrílico (R$50 no MDF)
    pedidoMinimo: 60.0,
    notaFiscalPercentual: 9.31,
  },
  dtf: {
    textilPremium: 149.75,
    uvPremium: 224.75,
    uberValor: 50.0,
    notaFiscalPercentual: 9.31,
  },
  etiquetas: {
    precoM2: 100.0,
    minPorUnidade: 0.25,
    notaFiscalPercentual: 9.31,
  },
  /*
   * Preços semeados em 05/12/26 a partir de pesquisa de mercado no estado de
   * São Paulo (plotagem A0/A1 de Live Printer, Cmyk, Ello e Alpha Art; A4/A3
   * couché de Dealgrafica e Leoartes; adesivo A4/A3 de lojas de São Paulo) e
   * do custo do insumo em rolo de 610 mm na ML Print, que é onde o Étto
   * compra: sulfite 75g R$1,95/m², fotográfico 180g R$8,80/m², matte 108g
   * R$11,39/m², autoadesivo 130g R$16,43/m², microporoso 260g R$25,30/m².
   * São valores de MEIO de mercado, não os mais baratos nem os mais caros —
   * ponto de partida editável, não tabela fechada.
   */
  grafica: {
    folhas: [
      /*
       * Impressão em formato de escritório — o que mais sai no balcão.
       *
       * São DUAS categorias (A4 e A3/A3+), não um bloco de 9 (05/12/26, a
       * pedido do Étto). Num bloco só, o rótulo de todo chip começava com
       * "Impressão A4 — " e o nome útil do papel caía para a segunda linha; e
       * não havia separação visível entre os dois tamanhos. Com a categoria
       * dizendo o tamanho, o rótulo fica só o papel.
       *
       * A ordem é a ESCADA DE PREÇO, não a gramatura. As duas quase coincidem
       * e discordam em um par: couché 210g (R$4) vem antes do fotográfico 180g
       * (R$5). Gramatura não é o que encarece papel, revestimento é — tanto
       * que o couché 210g custa MAIS por m² (R$11,99) que o foto glossy 180g
       * (R$10,79), e mesmo assim o mercado paga mais pelo "foto". Ordenar por
       * gramatura faria o preço subir para 5,00 e voltar para 4,00 no meio da
       * lista. Decisão do Étto em 05/12/26, consultado entre as duas ordens.
       */
      { id: 'a4Sulfite', label: 'Sulfite 90g', description: 'colorida, papel comum', price: 2.5, unit: 'folha', category: 'Impressão A4', faixas: FAIXAS_GRAFICA.a4Sulfite },
      /*
       * Offset 180g (05/12/26, pedido de cliente). É papel SEM revestimento,
       * a mesma família do sulfite — o que a MLPrint vende em bobina de 610 mm
       * com esse nome é “sulfite para plotter 180g” (610 × 25 m, R$103,06 =
       * R$6,76/m²). Sai da bobina com 2,7% de sobra: cabem 2 A4 a cada 21 cm
       * (297+297 = 594 dos 610 mm) e 2 A3 a cada 42 cm.
       *
       * Preço posto ENTRE o sulfite 90g e o couché 210g, que é onde o papel
       * está: a escada de preço da categoria tem que subir junto com o papel,
       * senão o vendedor acha o mesmo serviço mais barato por outro caminho.
       */
      { id: 'a4Offset180', label: 'Offset 180g', description: 'sem revestimento, encorpado', price: 3.0, unit: 'folha', category: 'Impressão A4', faixas: FAIXAS_GRAFICA.a4Offset180 },
      { id: 'a4Couche', label: 'Couché 210g', description: 'papel brilho encorpado, quase cartão', price: 4.0, unit: 'folha', category: 'Impressão A4', faixas: FAIXAS_GRAFICA.a4Couche },
      { id: 'a4Foto', label: 'Fotográfico 180g', description: 'foto glossy', price: 5.0, unit: 'folha', category: 'Impressão A4', faixas: FAIXAS_GRAFICA.a4Foto },
      { id: 'a3Sulfite', label: 'Sulfite 90g', description: 'colorida, papel comum', price: 4.5, unit: 'folha', category: 'Impressão A3 e A3+', faixas: FAIXAS_GRAFICA.a3Sulfite },
      { id: 'a3Offset180', label: 'Offset 180g', description: 'sem revestimento, encorpado', price: 5.5, unit: 'folha', category: 'Impressão A3 e A3+', faixas: FAIXAS_GRAFICA.a3Offset180 },
      { id: 'a3Couche', label: 'Couché 210g', description: 'papel brilho encorpado, quase cartão', price: 7.0, unit: 'folha', category: 'Impressão A3 e A3+', faixas: FAIXAS_GRAFICA.a3Couche },
      { id: 'a3Foto', label: 'Fotográfico 180g', description: 'foto glossy', price: 9.0, unit: 'folha', category: 'Impressão A3 e A3+', faixas: FAIXAS_GRAFICA.a3Foto },
      { id: 'a3PlusFoto', label: 'Fotográfico 180g — A3+', description: '32,9 × 48,3 cm (limite da bandeja)', price: 12.0, unit: 'folha', category: 'Impressão A3 e A3+', faixas: FAIXAS_GRAFICA.a3PlusFoto },
      /*
       * Etiquetas adesivas (foco inicial do Étto). Mesma regra dos blocos de
       * impressão: a categoria já diz "Etiqueta adesiva", então o rótulo é só
       * o que distingue um item do outro. Preço crescente.
       */
      { id: 'etiquetaA4', label: 'A4 — sem recorte', description: 'folha inteira', price: 15.0, unit: 'folha', category: 'Etiquetas adesivas', faixas: FAIXAS_GRAFICA.etiquetaA4 },
      { id: 'etiquetaA4Recorte', label: 'A4 — com recorte', description: 'recortada no formato', price: 22.0, unit: 'folha', category: 'Etiquetas adesivas', faixas: FAIXAS_GRAFICA.etiquetaA4Recorte },
      { id: 'etiquetaA3', label: 'A3 — sem recorte', description: 'folha inteira', price: 25.0, unit: 'folha', category: 'Etiquetas adesivas', faixas: FAIXAS_GRAFICA.etiquetaA3 },
      { id: 'etiquetaA3Recorte', label: 'A3 — com recorte', description: 'recortada no formato', price: 35.0, unit: 'folha', category: 'Etiquetas adesivas', faixas: FAIXAS_GRAFICA.etiquetaA3Recorte },
      // --- Plotagem de projeto (arquitetos/engenheiros) ---
      { id: 'plotA2Traco', label: 'A2 — traço', description: '42 × 59,4 cm, P&B', price: 7.0, unit: 'folha', category: 'Plotagem de projeto' },
      { id: 'plotA2Cor', label: 'A2 — colorida', description: '42 × 59,4 cm', price: 9.0, unit: 'folha', category: 'Plotagem de projeto' },
      { id: 'plotA1Traco', label: 'A1 — traço', description: '59,4 × 84,1 cm, P&B', price: 10.0, unit: 'folha', category: 'Plotagem de projeto' },
      { id: 'plotA1Cor', label: 'A1 — colorida', description: '59,4 × 84,1 cm', price: 14.0, unit: 'folha', category: 'Plotagem de projeto' },
      /*
       * A0 NÃO EXISTE NESTA LISTA e não é esquecimento (removido em 07/12/26).
       * A T3170x é de 24" (61 cm) e o A0 mede 84,1 × 118,9 cm — os DOIS lados
       * passam da largura, então não sai nem girando o arquivo. A regra já
       * existia no app (`LARGURA_MAX_M`), mas só é conferida no modo por m²
       * (`!porFolha`), então estes dois itens por folha nunca disparavam o
       * aviso: o vendedor podia fechar um A0 que a produção não entrega.
       *
       * Terceirizar não fecha: a Live Printer cobra R$15 traço / R$18 colorida
       * em A0 — exatamente o que estava aqui. Seria revender ao custo, sem
       * margem e sem controle de prazo. Para oferecer A0 de verdade, o caminho
       * é uma máquina de 36" (a T5170 da mesma linha).
       */
      /*
       * Papel seda (05/12/26, com o custo real do Étto). A bobina de 600 mm ×
       * 50 m × 40 g custou R$45 no Mercado Livre = R$1,50/m². Cortando a cada
       * 50 cm dá EXATAMENTE 100 folhas de 60 × 50 cm, a R$0,45 de papel cada.
       *
       * A medida é 60 × 50 porque 60 cm é a largura da bobina e cabe nos 61 cm
       * da impressora. (A semente anterior era 50 × 70 cm — não imprimia: 70 cm
       * passa da largura da máquina.)
       *
       * As faixas são TRÊS ITENS, não uma regra de quantidade: o app não tem
       * faixa de preço em aba nenhuma, e o vendedor escolhe a faixa no chip.
       * Volume não é onde ele compete — o anúncio do ML vende 100 folhas
       * personalizadas a R$0,91/folha (offset/flexo em escala). O que ele vende
       * é tiragem pequena, no mesmo dia, sem mínimo.
       */
      { id: 'sedaAvulso', label: 'Até 24 folhas', description: '60 × 50 cm · 0,30 m² por folha · tiragem pequena', price: 4.0, unit: 'folha', category: 'Papel seda' },
      { id: 'seda25', label: '25 a 99 folhas', description: '60 × 50 cm · 0,30 m² por folha', price: 3.0, unit: 'folha', category: 'Papel seda' },
      { id: 'seda100', label: '100 ou mais folhas', description: '60 × 50 cm · 100 folhas = 1 bobina inteira de 50 m', price: 1.5, unit: 'folha', category: 'Papel seda' },
    ],
    rolo: [
      { id: 'sulfite90', label: 'Sulfite 90g', description: 'projeto, rascunho, pôster simples', price: 28.0, unit: 'm²' },
      { id: 'offset180', label: 'Offset / sulfite 180g', description: 'sem revestimento, encorpado', price: 45.0, unit: 'm²' },
      { id: 'fotoGlossy180', label: 'Fotográfico glossy 180g', description: 'brilho, uso geral', price: 75.0, unit: 'm²' },
      { id: 'fotoMatte108', label: 'Fotográfico matte 108g', description: 'fosco, sem reflexo · conferir estoque do fornecedor', price: 80.0, unit: 'm²' },
      { id: 'fotoPremium260', label: 'Fotográfico premium 260g', description: 'microporoso, alta qualidade', price: 130.0, unit: 'm²' },
      { id: 'adesivoFoto130', label: 'Adesivo fotográfico 130g', description: 'autoadesivo brilho', price: 110.0, unit: 'm²' },
      /*
       * O vinil branco fosco de jato de tinta foi REMOVIDO daqui em 05/12/26,
       * na conferência dos preços reais da MLPrint. Dois motivos:
       *  - a bobina 610 mm × 20 m custa R$615,08 = **R$50,42/m²**, e os R$90/m²
       *    que estavam aqui davam 1,7× o insumo — o item mais magro da tabela
       *    por larga margem (o penúltimo era 4,6×);
       *  - adesivo impresso JÁ é produto da aba **Adesivos** (R$100–150/m²),
       *    feito no processo certo. Dois preços para o mesmo serviço em duas
       *    abas é exatamente o que esta tabela existe para evitar.
       * No lugar entrou o papel adesivo, que é o adesivo que de fato sai desta
       * máquina (base papel, tinta aquosa) e custa R$10,82/m².
       */
      { id: 'adesivoAcetinado145', label: 'Papel adesivo acetinado 145g', description: 'base papel, para etiqueta e rótulo', price: 70.0, unit: 'm²' },
      /*
       * Papel seda em rolo, cobrado por m² como os demais. Com a bobina de
       * 60 cm, 1 metro linear = 0,60 m² = R$6,00 — que é o mesmo que 2 folhas
       * de 60 × 50 a R$3,00. As duas tabelas têm que fechar, senão existiriam
       * dois preços para o mesmo papel.
       */
      { id: 'sedaRolo', label: 'Papel seda impressa — rolo 60 cm', description: '1 m linear = 0,60 m² = R$ 6,00', price: 10.0, unit: 'm²' },
      /*
       * Sem esta linha, a bobina inteira saía MAIS CARA pelo rolo (50 m =
       * 30 m² × R$10 = R$300) do que pelas 100 folhas que ela rende — mesmo
       * papel, mesmo trabalho, dois preços. R$5,00/m² × 0,30 m² dá
       * exatamente os R$1,50 da faixa de 100 folhas, sem desvio de centavos.
       */
      { id: 'sedaRoloVolume', label: 'Papel seda impressa — rolo 60 cm, acima de 20 m', description: '1 m linear = R$ 3,00 · bate com a faixa de 100 folhas', price: 5.0, unit: 'm²' },
    ],
    dobraTecnicaFolha: 1.5,
    /*
     * Zero = SEM piso, de propósito. Gráfica rápida de balcão vende uma A4
     * avulsa por R$2,50, e um piso de R$10 cravado aqui faria toda impressão
     * pequena sair por R$10 sem o Étto ter pedido isso. O campo existe para
     * ele ligar se quiser cobrar atendimento mínimo.
     */
    pedidoMinimo: 0.0,
  },
  toldo: {
    cortinaMetroLinear: 520.0,
    articuladoMetroLinear: 580.0,
    fixoM2: 480.0,
    soldaMetroLinear: 9.0,
    viseiraMetroLinear: 50.0,
    lonaLarguraUtil: 1.35,
  },
  notaFiscal: {
    /*
     * Alíquota de NF dos produtos de preço manual, em %. Uma só para todos
     * eles de propósito: havia um `notaFiscalPercentual` por seção e isso
     * produzia dois números para a mesma nota na mesma tela (ver 11/11/26).
     *
     * Era 15,0 aqui, valor que NINGUÉM chegou a ver: a seção nunca teve tela
     * e nenhuma calculadora lia este campo. Apontar para `ALIQUOTA_NF`
     * garante que ganhar tela não mexeu em preço.
     */
    percentual: ALIQUOTA_NF,
  },
  arteFinal: {
    customVariations: [
      { id: 'arte_ia', label: 'Arte IA', price: 30.0, unit: 'serviço' },
      { id: 'arte_personalizada', label: 'Arte Personalizada', price: 150.0, unit: 'serviço' },
    ],
  },
  cartaoCredito: {
    creditoVista: 3.15,
    taxa2x: 5.39,
    taxa3x: 6.12,
    taxa4x: 6.85,
    taxa5x: 7.57,
    taxa6x: 8.28,
    taxa7x: 8.99,
    taxa8x: 9.69,
    taxa9x: 10.38,
    taxa10x: 11.06,
    taxa11x: 11.74,
    taxa12x: 12.40,
  },
  /*
   * Link de pagamento — tabela PRÓPRIA, bem mais cara que a maquininha.
   *
   * Não é a mesma tabela com outro nome: no 6x são 9,67% contra 8,28% da
   * maquininha, e no 12x 16,66% contra 12,40%. Usar a tabela da maquininha
   * numa venda por link mostraria ao vendedor um "você recebe" que não existe.
   *
   * Plano "1 dia útil" (D+1), Visa/Mastercard/Elo/Amex. Conferida em 07/12/26
   * na página de taxas da InfinitePay e batida, valor a valor, contra a
   * Calculadora de Taxas — as duas trazem a mesma sequência.
   *
   * ⚠️ O salto de 6x (9,67%) para 7x (12,59%) é grande e parece erro, mas é o
   * que as DUAS fontes mostram. Não foi suavizado nem interpolado: se o Étto
   * vir outro número no app dele, é nesse campo que ele corrige.
   *
   * ⚠️ Este bloco NÃO varia por faixa de faturamento — ao contrário da
   * maquininha. As tabelas por faixa que aparecem na mesma página são do
   * plano SEM ANTECIPAÇÃO, que é outro produto; não misturar.
   */
  linkPagamento: {
    creditoVista: 4.20,
    taxa2x: 6.09,
    taxa3x: 7.01,
    taxa4x: 7.91,
    taxa5x: 8.80,
    taxa6x: 9.67,
    taxa7x: 12.59,
    taxa8x: 13.42,
    taxa9x: 14.25,
    taxa10x: 15.06,
    taxa11x: 15.87,
    taxa12x: 16.66,
  },
  instalacao: {
    jacarei: 100.0,
    sjCampos: 120.0,
    cacapavaTaubate: 150.0,
    litoral: 200.0,
    guararemaSantaIsabel: 180.0,
    santaBranca: 160.0,
    saoPaulo: 250.0,
    instalacaoLoja: 0.0,
  },
};



/**
 * Preço unitário do item para a quantidade pedida.
 *
 * Vale a faixa de MAIOR `aPartirDe` que não passa da quantidade. Item sem
 * faixas usa `price` — por isso ligar isto não mexeu em nenhuma outra aba.
 *
 * `price` continua sendo o preço de UMA unidade e a fonte da verdade do
 * avulso: se nenhuma faixa alcançar a quantidade (todas começando acima dela),
 * o preço é o `price`. Faixa com `aPartirDe` menor que 1 é tratada como 1,
 * senão ela nunca seria escolhida e o preço cairia no `price` em silêncio.
 *
 * ⚠️ Faixa com preço ZERO devolve zero de propósito: quem chama trata isso
 * como "sem preço cadastrado" e retém o orçamento com aviso, igual ao item de
 * preço zerado. Devolver o `price` no lugar esconderia o erro de digitação.
 */
export const precoPorQuantidade = (item: ProductVariation, qtd: number): number => {
  const faixas = item.faixas ?? [];
  let escolhido = item.price;
  let maior = 0;
  for (const f of faixas) {
    const de = Math.max(1, f.aPartirDe);
    if (de <= qtd && de > maior) {
      maior = de;
      escolhido = f.price;
    }
  }
  return escolhido;
};

export const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

/**
 * Número em pt-BR com casas decimais fixas — para MEDIDA, não para dinheiro
 * (dinheiro é `formatCurrency`).
 *
 * Existe porque o app inteiro usava `toFixed()` cru para área, metro e
 * porcentagem, e `toFixed` devolve ponto decimal à inglesa. O preço saía
 * certo ("R$ 1.234,56") e a medida logo acima dele saía errada
 * ("Medida: 1.50 x 2.00 m") — inclusive **na cópia que vai para o cliente**,
 * que é texto nosso num orçamento em português.
 *
 * ⚠️ NÃO use em três lugares, e o motivo é que ali o número não é texto para
 * ninguém ler: coordenada de SVG (`EncaixeVisual`), valor que volta para um
 * `<input type="number">` (`useEncaixeSvg`) e a assinatura do cache de NFP
 * (`useNesting`) — nesta última, trocar o separador mudaria a CHAVE do cache
 * e, com ela, o encaixe e o preço.
 */
export const formatNumero = (value: number, casas: number): string =>
  new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(value);

/** Valor mínimo padrão do sistema, usado quando o item não define o seu. */
export const DEFAULT_MINIMUM_CHARGE = 20.0;

export const calculateMinimumCharge = (value: number): number => {
  return Math.max(value, DEFAULT_MINIMUM_CHARGE);
};

/**
 * Aplica o valor mínimo (piso) de um item ao total da linha. Se o item não tiver
 * mínimo configurado, usa o padrão do sistema (R$20). Comportamento: enquanto o
 * valor calculado (área × preço × quantidade) estiver abaixo do piso, cobra-se o
 * piso; ao ultrapassá-lo, passa a valer o cálculo por m².
 */
export const applyItemMinimumCharge = (value: number, minPrice?: number): number => {
  const floor =
    typeof minPrice === 'number' && !Number.isNaN(minPrice) ? minPrice : DEFAULT_MINIMUM_CHARGE;
  return Math.max(value, floor);
};

export const calculateLonaMinimumCharge = (value: number, minPrice: number): number => {
  return Math.max(value, minPrice);
};

export interface ConfigField {
  key: string;
  label: string;
  unit?: string;
}

export interface ConfigSectionData {
  title: string;
  section: string;
  fields: ConfigField[];
}

// A maioria dos produtos e taxas é calculada pelo motor da skill via Edge
// Functions (NF já embutida em preco_com_nota, deslocamento à parte). As EXCEÇÕES
// são os produtos de preço MANUAL (Adesivos, Lona, Placas, Laser, DTF, Etiquetas),
// definidos aqui em Configurações. A alíquota de nota fiscal continua sendo UMA
// SÓ para todos eles — não volta a ser campo por produto, que é o que produzia
// dois números para a mesma nota —, mas desde 17/12/26 ela é editável na seção
// "Nota fiscal" abaixo, em vez de constante no código.
export const settingsConfig: ConfigSectionData[] = [
  {
    // Os tipos de adesivo (nome, descrição, preço e ordem) são editados na lista
    // "Tipos de adesivo" abaixo (LIST_MANAGERS.adesivo).
    title: 'Adesivos',
    section: 'adesivo',
    fields: [
      { key: 'mascaraTransferenciaM2', label: 'Máscara de transferência (recorte)', unit: 'm²' },
      /*
       * Dificuldade do recorte: tempo de bancada (limpar/mascarar) por peça,
       * em MINUTOS, vezes o valor/hora. "Simples" não tem campo — é zero por
       * definição, a linha de base que o preço por m² já cobre.
       */
      { key: 'acabamentoHora', label: 'Bancada do recorte — valor por hora', unit: 'h' },
      { key: 'dificuldadeMedioMin', label: 'Dificuldade Médio', unit: 'min/peça' },
      { key: 'dificuldadeComplexoMin', label: 'Dificuldade Complexo', unit: 'min/peça' },
      { key: 'dificuldadeMuitoComplexoMin', label: 'Dificuldade Muito complexo', unit: 'min/peça' },
      /*
       * Instalação externa: os quatro valores que aparecem no diálogo de
       * perguntas da aba. Valor ZERADO não é oferecido — é assim que se
       * trabalha com menos de quatro opções, sem precisar de lista dinâmica.
       */
      { key: 'instalacaoValor1', label: 'Instalação externa — valor 1' },
      { key: 'instalacaoValor2', label: 'Instalação externa — valor 2' },
      { key: 'instalacaoValor3', label: 'Instalação externa — valor 3' },
      { key: 'instalacaoValor4', label: 'Instalação externa — valor 4' },
    ],
  },
  {
    // Tipos de placa PS na lista abaixo (LIST_MANAGERS.placaPS); aqui só a laminação.
    title: 'Placa PS',
    section: 'placaPS',
    fields: [
      { key: 'laminacaoM2', label: 'Laminação (adicional)', unit: 'm²' },
    ],
  },
  {
    // Materiais de ACM na lista abaixo (LIST_MANAGERS.placaACM).
    title: 'Placa ACM',
    section: 'placaACM',
    fields: [],
  },
  {
    // Tipos de fachada (preço/m² e valor mínimo) na lista abaixo (LIST_MANAGERS.fachada).
    title: 'Fachada',
    section: 'fachada',
    fields: [],
  },
  {
    title: 'Etiquetas / Rótulos',
    section: 'etiquetas',
    fields: [
      { key: 'precoM2', label: 'Preço por m²', unit: 'm²' },
      { key: 'minPorUnidade', label: 'Mínimo por unidade', unit: 'un' },
    ],
  },
  {
    // Tipos de DTF na lista abaixo (LIST_MANAGERS.dtf); aqui só o Uber.
    title: 'DTF',
    section: 'dtf',
    fields: [
      { key: 'uberValor', label: 'Uber (busca do material)', unit: 'R$' },
    ],
  },
  {
    // Materiais de Laser na lista abaixo (LIST_MANAGERS.laser).
    title: 'Laser',
    section: 'laser',
    fields: [
      // adicional por m² sobre a área cortada; não é material de corte, por
      // isso não entra na lista de materiais
      { key: 'adesivoImpressoM2', label: 'Adesivo no verso — impresso comum', unit: 'm²' },
      { key: 'adesivoLaminadoM2', label: 'Adesivo no verso — laminado branco', unit: 'm²' },
      { key: 'pedidoMinimo', label: 'Pedido mínimo (0 = sem piso)' },
    ],
  },
  {
    /*
     * Gráfica rápida (T3170x). As duas listas de itens ficam abaixo
     * (LIST_MANAGERS.grafica); aqui só o que não é item.
     */
    title: 'Gráfica Rápida',
    section: 'grafica',
    fields: [
      { key: 'dobraTecnicaFolha', label: 'Dobra técnica ABNT', unit: 'folha' },
      { key: 'pedidoMinimo', label: 'Pedido mínimo (0 = sem piso)' },
    ],
  },
  {
    title: 'Toldo',
    section: 'toldo',
    fields: [
      { key: 'cortinaMetroLinear', label: 'Toldo cortina (manivela)', unit: 'm linear' },
      { key: 'articuladoMetroLinear', label: 'Toldo articulado (manivela)', unit: 'm linear' },
      { key: 'fixoM2', label: 'Toldo fixo', unit: 'm²' },
      { key: 'viseiraMetroLinear', label: 'Acabamento viseira (cortina)', unit: 'm linear' },
      { key: 'soldaMetroLinear', label: 'Serviço de solda', unit: 'm de emenda' },
      { key: 'lonaLarguraUtil', label: 'Largura aproveitável da lona', unit: 'm' },
    ],
  },
  {
    // Acabamentos de Lona na lista abaixo (LIST_MANAGERS.lona); aqui só a laca.
    title: 'Lona',
    section: 'lona',
    fields: [
      { key: 'lacaProtecaoM2', label: 'Laca de proteção', unit: 'm²' },
    ],
  },
  {
    /*
     * Alíquota de nota fiscal dos produtos de preço MANUAL (Adesivos, Lona,
     * Placas, Fachada, Toldo, Laser, DTF, Etiquetas, Gráfica e a Letra Caixa
     * no modo manual).
     *
     * **Era constante no código até 17/12/26.** Virou campo a pedido do Étto,
     * depois de a contadora apurar a alíquota real da empresa em 6%: imposto
     * muda, e mudar imposto não pode depender de deploy.
     *
     * **O padrão é 6%**, o valor apurado pela contadora. Ele chegou a nascer
     * em 9,35% (a alíquota anterior, para ligar a tela sem mexer em preço),
     * mas no mesmo dia o Étto pediu o padrão em 6 — senão pagar o imposto
     * certo dependeria de ele abrir esta tela e digitar.
     *
     * ⚠️ NÃO alcança as abas do MOTOR (Vidro, Luminoso, Cavaletes, Recorte
     * 1-2 cores e a Letra Caixa quando cai no motor): nelas quem calcula o
     * valor com nota é a skill, e o app só escolhe entre as duas colunas que
     * ela devolve. Ver `ALIQUOTA_NF_MOTOR` em types/pricing.ts.
     */
    title: 'Nota fiscal',
    section: 'notaFiscal',
    fields: [
      { key: 'percentual', label: 'Alíquota sobre produtos de preço manual' },
    ],
  },
  {
    /*
     * Taxas do cartão, usadas pelo simulador de parcelamento que aparece no
     * painel "Orçamento" de todas as calculadoras.
     *
     * Os padrões são a tabela do **InfinitePay, plano "1 dia útil", faixa até
     * R$20 mil, Visa/Mastercard** — que é o plano do Étto. Conferida em
     * 09/11/26 contra a página de taxas da InfinitePay e dois comparadores, e
     * contra o print dele (6x = 8,28%).
     *
     * São editáveis porque a operadora muda a tabela, e porque a taxa cai
     * quando o volume mensal sobe (acima de R$20 mil o 6x vai para 6,64%).
     */
    title: 'Cartão de crédito (maquininha)',
    section: 'cartaoCredito',
    fields: [
      { key: 'creditoVista', label: 'Crédito à vista' },
      { key: 'taxa2x', label: 'Crédito 2x' },
      { key: 'taxa3x', label: 'Crédito 3x' },
      { key: 'taxa4x', label: 'Crédito 4x' },
      { key: 'taxa5x', label: 'Crédito 5x' },
      { key: 'taxa6x', label: 'Crédito 6x' },
      { key: 'taxa7x', label: 'Crédito 7x' },
      { key: 'taxa8x', label: 'Crédito 8x' },
      { key: 'taxa9x', label: 'Crédito 9x' },
      { key: 'taxa10x', label: 'Crédito 10x' },
      { key: 'taxa11x', label: 'Crédito 11x' },
      { key: 'taxa12x', label: 'Crédito 12x' },
    ],
  },
  {
    /*
     * Link de pagamento — tabela PRÓPRIA, não a mesma da maquininha.
     *
     * O Étto cobra pelos dois meios (confirmado por ele em 07/12/26), e o
     * link é bem mais caro: 9,67% contra 8,28% no 6x, 16,66% contra 12,40%
     * no 12x. Enquanto havia uma tabela só, a venda por link era simulada
     * com a taxa da maquininha e o "você recebe" saía maior que o real.
     *
     * Padrões do plano "1 dia útil" (D+1), Visa/Mastercard/Elo/Amex,
     * conferidos em 07/12/26 em duas fontes independentes.
     *
     * ⚠️ O salto de 6x (9,67%) para 7x (12,59%) parece erro mas é o que as
     * duas fontes mostram. Editável porque a operadora muda a tabela.
     */
    title: 'Link de pagamento',
    section: 'linkPagamento',
    fields: [
      { key: 'creditoVista', label: 'Crédito à vista' },
      { key: 'taxa2x', label: 'Crédito 2x' },
      { key: 'taxa3x', label: 'Crédito 3x' },
      { key: 'taxa4x', label: 'Crédito 4x' },
      { key: 'taxa5x', label: 'Crédito 5x' },
      { key: 'taxa6x', label: 'Crédito 6x' },
      { key: 'taxa7x', label: 'Crédito 7x' },
      { key: 'taxa8x', label: 'Crédito 8x' },
      { key: 'taxa9x', label: 'Crédito 9x' },
      { key: 'taxa10x', label: 'Crédito 10x' },
      { key: 'taxa11x', label: 'Crédito 11x' },
      { key: 'taxa12x', label: 'Crédito 12x' },
    ],
  },
  {
    /*
     * Letra Caixa com preço MANUAL (11/11/26). Dois modelos na mesma aba:
     * PVC por m² da placa (lista de espessuras abaixo) e os demais materiais
     * por cm de altura, em faixas (editor próprio, FaixasAlturaManager).
     *
     * A migração é material a material: enquanto a tabela de um material está
     * em branco, aquele material continua sendo calculado pelo motor da skill.
     */
    title: 'Letra Caixa',
    section: 'letraCaixa',
    fields: [
      { key: 'pvcPisoProjeto', label: 'Piso de projeto do PVC' },
      { key: 'retroPercentual', label: 'Adicional da retroiluminada' },
      /*
       * Pintura automotiva (PU). O R$/m² não é digitado: sai destes números
       * (ver precoM2Pintura). O que o vendedor sabe de cor é o preço da lata.
       */
      { key: 'pinturaSimplesLata', label: 'Pintura — lata de 1/4, cor padrão' },
      { key: 'pinturaEspecialLata', label: 'Pintura — lata de 1/4, cor especial' },
      { key: 'pinturaVolumeLataL', label: 'Pintura — litros da lata', unit: 'L' },
      { key: 'pinturaRendimentoM2L', label: 'Pintura — rendimento por demão', unit: 'm²/L' },
      { key: 'pinturaDemaos', label: 'Pintura — demãos' },
      { key: 'pinturaMultiplicador', label: 'Pintura — multiplicador sobre a tinta', unit: '×' },
    ],
  },
];

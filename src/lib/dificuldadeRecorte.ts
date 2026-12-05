import { AdesivoConfig } from '../types/pricing';

/*
 * Nível de dificuldade do RECORTE (05/12/26), compartilhado pela aba Adesivos
 * (refletivo, manual) e pelo painel do motor (recorte 1 cor e 2 cores).
 *
 * POR QUE TEMPO E NÃO MULTIPLICADOR DO PREÇO
 * O preço por m² — e o do motor — cobre vinil e corte, que dependem da ÁREA.
 * Limpar e mascarar dependem do número de detalhes. Dois adesivos de 60×30 cm,
 * um com uma palavra e outro com um logo de 90 caracteres, gastam a mesma
 * chapa e tempos de bancada completamente diferentes. Multiplicar o preço
 * cheio encareceria o vinil junto, que não fica mais caro porque o desenho é
 * difícil — e é a conclusão de quem precifica recorte a sério: weeding é
 * TRABALHO, não área.
 *
 * Calculadoras de vinil do mercado usam multiplicador de 1,0 a 1,5 sobre a
 * MÃO DE OBRA (não sobre o total), e oficinas mais cuidadosas cobram por
 * "pick point" (número de pontos a limpar). Cobrar por ponto é exato demais
 * para balcão — ninguém conta 300 pontos com o cliente esperando. O nível com
 * minutos por peça é o meio-termo: é a mesma ideia, numa pergunta que o
 * vendedor responde olhando a arte.
 *
 * NÃO ENCONTREI campo equivalente documentado no HoldPrint nem no Mubisys.
 */
export type NivelDificuldade = 'simples' | 'medio' | 'complexo' | 'muitoComplexo';

export const NIVEIS: NivelDificuldade[] = ['simples', 'medio', 'complexo', 'muitoComplexo'];

export const DIFICULDADE_LABEL: Record<NivelDificuldade, string> = {
  simples: 'Simples',
  medio: 'Médio',
  complexo: 'Complexo',
  muitoComplexo: 'Muito complexo',
};

export const DIFICULDADE_AJUDA: Record<NivelDificuldade, string> = {
  simples: 'poucas peças grandes, letra gorda — sai inteiro',
  medio: 'uma frase, letra média, alguns vazados',
  complexo: 'logo com muitas letras, telefone, ícones',
  muitoComplexo: 'letra fina ou minúscula, fio de cabelo, muito vazado',
};

/** Minutos de bancada por peça em cada nível. "Simples" é sempre 0 (linha de base). */
export const minutosDoNivel = (config: AdesivoConfig, nivel: NivelDificuldade): number => {
  if (nivel === 'simples') return 0;
  if (nivel === 'medio') return config.dificuldadeMedioMin;
  if (nivel === 'complexo') return config.dificuldadeComplexoMin;
  return config.dificuldadeMuitoComplexoMin;
};

export interface CustoDificuldade {
  nivel: NivelDificuldade;
  minutosPeca: number;
  minutosTotal: number;
  horas: number;
  valorHora: number;
  /** custo de bancada a somar ao produto, ANTES da nota fiscal */
  total: number;
}

/**
 * Custo de bancada do nível escolhido. Devolve `null` quando o nível é maior
 * que Simples mas os números em Configurações estão zerados — aí o orçamento
 * fica retido, em vez de somar R$0,00 em silêncio. Dificuldade escolhida que
 * não entra no preço é o pior defeito possível aqui: o orçamento sai mais
 * barato que o serviço e ninguém percebe.
 */
export const custoDificuldade = (
  config: AdesivoConfig,
  nivel: NivelDificuldade,
  quantidade: number
): CustoDificuldade | null => {
  if (nivel === 'simples') return null;
  const minutosPeca = minutosDoNivel(config, nivel);
  const valorHora = config.acabamentoHora;
  if (!(minutosPeca > 0) || !(valorHora > 0) || !(quantidade > 0)) return null;
  const minutosTotal = minutosPeca * quantidade;
  const horas = minutosTotal / 60;
  return {
    nivel,
    minutosPeca,
    minutosTotal,
    horas,
    valorHora,
    total: horas * valorHora,
  };
};

/** true quando o vendedor escolheu um nível que não consegue virar preço. */
export const dificuldadeIncompleta = (
  config: AdesivoConfig,
  nivel: NivelDificuldade,
  quantidade: number
): boolean => nivel !== 'simples' && custoDificuldade(config, nivel, quantidade) === null;

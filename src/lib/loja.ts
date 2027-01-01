/*
 * Regras puras da loja "Gráfica", fora dos componentes para serem testáveis
 * sem navegador. O PREÇO não é calculado aqui: vem pronto da view
 * `loja_variacoes_preco` (dobro do custo + acréscimo, arredondado para cima).
 */
export type Atributos = Record<string, string>;

export interface LojaVariacao {
  id: string;
  produto_id: string;
  atributos: Atributos;
  quantidade: number;
  custo: number;
  preco_manual: number | null;
  /** produção do fornecedor; uso interno, não mostrar ao cliente */
  prazo: string;
  imagem: string | null;
  ativo: boolean;
  /** null = sem custo cadastrado: não pode virar preço */
  preco: number | null;
  /** dias úteis prometidos ao cliente; null = a confirmar */
  prazo_dias: number | null;
}

export const textoPrazo = (dias: number | null): string =>
  dias === null ? 'a confirmar' : `${dias} ${dias === 1 ? 'dia útil' : 'dias úteis'}`;

export const unidades = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'unidade' : 'unidades'}`;

/** Ordem de leitura dos atributos; o que não estiver aqui vai para o fim. */
const ORDEM = ['Modelo', 'Material', 'Formato', 'Impressão', 'Enobrecimento', 'Acabamento'];
const posicao = (n: string) => (ORDEM.indexOf(n) === -1 ? ORDEM.length : ORDEM.indexOf(n));

export const nomesAtributos = (vs: Pick<LojaVariacao, 'atributos'>[]): string[] =>
  [...new Set(vs.flatMap((v) => Object.keys(v.atributos)))].sort(
    (a, b) => posicao(a) - posicao(b) || a.localeCompare(b, 'pt-BR')
  );

/** Valores existentes de um atributo, em ordem natural ("74x105" antes de "148x210"). */
export const valoresAtributo = (vs: Pick<LojaVariacao, 'atributos'>[], nome: string): string[] =>
  [...new Set(vs.map((v) => v.atributos[nome]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { numeric: true })
  );

export const mesmosAtributos = (a: Atributos, b: Atributos): boolean => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

/**
 * Troca um atributo mantendo o máximo do resto. Nem toda combinação existe
 * (ex.: verniz frente e verso só em um papel), então procura, entre as que têm
 * o valor pedido, a mais parecida com a seleção atual. Nunca devolve uma
 * combinação inexistente, que ficaria sem preço.
 */
export const trocarAtributo = (
  vs: Pick<LojaVariacao, 'atributos'>[],
  atual: Atributos,
  nome: string,
  valor: string
): Atributos => {
  let melhor = atual;
  let pontos = -1;
  for (const { atributos } of vs) {
    if (atributos[nome] !== valor) continue;
    const p = Object.keys(atributos).filter((k) => atributos[k] === atual[k]).length;
    if (p > pontos) {
      pontos = p;
      melhor = atributos;
    }
  }
  return melhor;
};

/** Quantidade equivalente ao trocar de combinação: a mesma, ou a mais próxima. */
export const quantidadeMaisProxima = (qtds: number[], desejada: number): number =>
  qtds.reduce((m, q) => (Math.abs(q - desejada) < Math.abs(m - desejada) ? q : m), qtds[0] ?? 0);

const embaralhar = <T,>(lista: T[]): T[] => {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

/**
 * Vitrine da página inicial: até `porGrupo` opções sorteadas de cada grupo
 * (categoria), sem repetir foto dentro do grupo, tudo embaralhado. Cada
 * combinação entra com a quantidade mais barata dela. Só o que está à venda.
 */
export const sortearVitrine = <T extends LojaVariacao>(grupos: T[][], porGrupo: number): T[] =>
  embaralhar(
    grupos.flatMap((vs) => {
      const fotos = new Map<string, T>();
      for (const v of embaralhar(vs.filter((x) => x.ativo && x.preco !== null))) {
        const foto = v.imagem ?? v.produto_id;
        if (!fotos.has(foto)) fotos.set(foto, v);
      }
      return [...fotos.values()].slice(0, porGrupo).map((s) =>
        vs
          .filter((v) => v.ativo && v.preco !== null && v.produto_id === s.produto_id && mesmosAtributos(v.atributos, s.atributos))
          .reduce((m, v) => ((v.preco ?? 0) < (m.preco ?? 0) ? v : m), s)
      );
    })
  );

/** "1.234,56", "1234,56" e "1234.56" → 1234.56. Vazio ou inválido → null. */
export const lerDinheiro = (texto: string): number | null => {
  const t = texto.replace(/[R$\s]/g, '');
  if (!t) return null;
  const n = Number(
    t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t
  );
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export const slugLoja = (texto: string): string =>
  `${texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'item'}-${Date.now().toString(36)}`;

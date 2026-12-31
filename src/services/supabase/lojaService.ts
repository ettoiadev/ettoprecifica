import { supabase } from '../../lib/supabase/client';
import { LojaVariacao, slugLoja } from '../../lib/loja';

// Loja "Gráfica" (revenda GIV Online). Compartilhada pela empresa, como o Guia:
// o que um usuário edita em Configurações, todos passam a ver.
export interface LojaCategoria {
  id: string;
  slug: string;
  nome: string;
  ordem: number;
  ativo: boolean;
}

export interface LojaProduto {
  id: string;
  categoria_id: string;
  slug: string;
  nome: string;
  descricao: string;
  imagens: string[];
  url_origem: string | null;
  ordem: number;
  ativo: boolean;
  /** dias úteis para todas as opções; null = automático, pela produção */
  prazo_cliente: number | null;
  /** menor preço entre as variações à venda; null = nada à venda */
  preco_min: number | null;
}

export interface LojaRegra {
  multiplicador: number;
  acrescimo: number;
  prazo_simples: number;
  prazo_complexo: number;
  /** produção do fornecedor até este nº de dias conta como simples */
  limite_simples: number;
}

const PAGINA = 1000; // teto de linhas por resposta do Supabase
const BUCKET = 'loja';

const conferir = ({ error }: { error: unknown }) => {
  if (error) throw error;
};

export const lojaService = {
  async catalogo(): Promise<{ categorias: LojaCategoria[]; produtos: LojaProduto[] }> {
    const [c, p, r] = await Promise.all([
      supabase.from('loja_categorias').select('id, slug, nome, ordem, ativo').order('ordem').order('nome'),
      supabase
        .from('loja_produtos')
        .select('id, categoria_id, slug, nome, descricao, imagens, url_origem, ordem, ativo, prazo_cliente')
        .order('ordem')
        .order('nome'),
      supabase.from('loja_produtos_resumo').select('produto_id, preco_min'),
    ]);
    [c, p, r].forEach(conferir);
    const minimos = new Map((r.data ?? []).map((x) => [x.produto_id as string, x.preco_min as number]));
    return {
      categorias: (c.data ?? []) as LojaCategoria[],
      produtos: ((p.data ?? []) as Omit<LojaProduto, 'preco_min'>[]).map((x) => ({
        ...x,
        preco_min: minimos.get(x.id) ?? null,
      })),
    };
  },

  async variacoes(produtoId: string): Promise<LojaVariacao[]> {
    const todas: LojaVariacao[] = [];
    for (let de = 0; ; de += PAGINA) {
      const { data, error } = await supabase
        .from('loja_variacoes_preco')
        .select('id, produto_id, atributos, quantidade, custo, preco_manual, prazo, imagem, ativo, preco, prazo_dias')
        .eq('produto_id', produtoId)
        .order('quantidade')
        .order('id')
        .range(de, de + PAGINA - 1);
      if (error) throw error;
      todas.push(...((data ?? []) as LojaVariacao[]));
      if ((data ?? []).length < PAGINA) return todas;
    }
  },

  async regra(): Promise<LojaRegra> {
    const { data, error } = await supabase.from('loja_config').select('multiplicador, acrescimo, prazo_simples, prazo_complexo, limite_simples').eq('id', 1).single();
    if (error) throw error;
    return data as LojaRegra;
  },
  async salvarRegra(regra: Partial<LojaRegra>) {
    conferir(await supabase.from('loja_config').update(regra).eq('id', 1).select('id').single());
  },

  async criarCategoria(nome: string, ordem: number) {
    conferir(await supabase.from('loja_categorias').insert({ nome, ordem, slug: slugLoja(nome) }));
  },
  async salvarCategoria(id: string, patch: Partial<Pick<LojaCategoria, 'nome' | 'ordem' | 'ativo'>>) {
    conferir(await supabase.from('loja_categorias').update(patch).eq('id', id).select('id').single());
  },
  async excluirCategoria(id: string) {
    conferir(await supabase.from('loja_categorias').delete().eq('id', id));
  },

  async criarProduto(categoriaId: string, nome: string, ordem: number): Promise<string> {
    const { data, error } = await supabase
      .from('loja_produtos')
      .insert({ categoria_id: categoriaId, nome, ordem, slug: slugLoja(nome) })
      .select('id')
      .single();
    if (error) throw error;
    return data.id as string;
  },
  async salvarProduto(
    id: string,
    patch: Partial<Pick<LojaProduto, 'nome' | 'descricao' | 'categoria_id' | 'imagens' | 'ordem' | 'ativo' | 'prazo_cliente'>>
  ) {
    conferir(await supabase.from('loja_produtos').update(patch).eq('id', id).select('id').single());
  },
  async excluirProduto(id: string) {
    conferir(await supabase.from('loja_produtos').delete().eq('id', id));
  },

  async criarVariacao(v: Pick<LojaVariacao, 'produto_id' | 'atributos' | 'quantidade' | 'custo' | 'prazo'>) {
    conferir(await supabase.from('loja_variacoes').insert(v));
  },
  async salvarVariacao(id: string, patch: Partial<Pick<LojaVariacao, 'custo' | 'preco_manual' | 'ativo'>>) {
    conferir(await supabase.from('loja_variacoes').update(patch).eq('id', id).select('id').single());
  },
  async excluirVariacao(id: string) {
    conferir(await supabase.from('loja_variacoes').delete().eq('id', id));
  },

  async enviarImagem(arquivo: File): Promise<string> {
    const ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[arquivo.type];
    if (!ext) throw new Error('Use uma imagem JPG, PNG ou WebP.');
    if (arquivo.size > 5 * 1024 * 1024) throw new Error('A imagem passa de 5 MB.');
    const caminho = `${crypto.randomUUID()}.${ext}`;
    conferir(await supabase.storage.from(BUCKET).upload(caminho, arquivo, { contentType: arquivo.type }));
    return supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
  },
};

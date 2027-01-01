import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../types/pricing';
import { lojaService, LojaCategoria, LojaProduto } from '../../services/supabase/lojaService';
import { selectClass } from '../calculators/CalcControls';
import { Button } from '../ui/button';
import { LojaVariacao, nomesAtributos, sortearVitrine, unidades } from '../../lib/loja';
import LojaImagem from './LojaImagem';
import LojaProdutoDetalhe from './LojaProdutoDetalhe';

/*
 * Aba "Gráfica": vitrine dos impressos que revendemos (GIV Online). Menu de
 * categorias e produtos à esquerda, produtos à direita. Abre com o menu fechado
 * e uma vitrine sorteada de cartões, folhetos e tags. O custo nunca aparece
 * aqui — a tela pode ser virada para o cliente. Editar é em Configurações >
 * Produtos > Gráfica.
 */
/** slugs das categorias sorteadas na vitrine e quantas opções de cada uma */
const VITRINE = ['cartao-de-visita', 'folhetos', 'tags'];
const POR_CATEGORIA = 3;

const LojaGrafica: React.FC = () => {
  const [categorias, setCategorias] = useState<LojaCategoria[]>([]);
  const [produtos, setProdutos] = useState<LojaProduto[]>([]);
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  /** '' = nenhuma aberta: mostra a vitrine */
  const [categoriaId, setCategoriaId] = useState('');
  const [produtoId, setProdutoId] = useState('');
  const [opcaoId, setOpcaoId] = useState<string>();
  /** null = ainda carregando */
  const [vitrine, setVitrine] = useState<LojaVariacao[] | null>(null);

  const carregar = useCallback(async () => {
    setEstado('carregando');
    try {
      const c = await lojaService.catalogo();
      // só o que dá para vender: ativo e com ao menos uma variação com preço
      const ps = c.produtos.filter((p) => p.ativo && p.preco_min !== null);
      const cs = c.categorias.filter((x) => x.ativo && ps.some((p) => p.categoria_id === x.id));
      setProdutos(ps);
      setCategorias(cs);
      setEstado('pronto');
      const grupos = VITRINE.map((slug) => {
        const id = cs.find((x) => x.slug === slug)?.id;
        return ps.filter((p) => p.categoria_id === id);
      });
      // se a vitrine falhar, a loja continua: a página inicial lista os produtos
      Promise.all(grupos.map(async (g) => (await Promise.all(g.map((p) => lojaService.variacoes(p.id)))).flat()))
        .then((vs) => setVitrine(sortearVitrine(vs, POR_CATEGORIA)))
        .catch((e) => {
          console.error('Erro ao carregar a vitrine:', e);
          setVitrine([]);
        });
    } catch (e) {
      console.error('Erro ao carregar a loja:', e);
      setEstado('erro');
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const daCategoria = useMemo(() => produtos.filter((p) => p.categoria_id === categoriaId), [produtos, categoriaId]);
  const cartoes = useMemo(() => {
    if (!categoriaId && vitrine?.length) {
      return vitrine.flatMap((v) => {
        const p = produtos.find((x) => x.id === v.produto_id);
        if (!p) return [];
        const detalhe = nomesAtributos([v]).map((n) => v.atributos[n]).join(' · ');
        return [{ id: v.id, produto: p, opcao: v.id, foto: v.imagem ?? p.imagens[0], detalhe, rotulo: unidades(v.quantidade), preco: v.preco ?? 0 }];
      });
    }
    return (categoriaId ? daCategoria : produtos).map((p) => ({
      id: p.id, produto: p, opcao: undefined, foto: p.imagens[0], detalhe: '', rotulo: 'a partir de', preco: p.preco_min ?? 0,
    }));
  }, [categoriaId, vitrine, produtos, daCategoria]);
  const produto = produtos.find((p) => p.id === produtoId);

  const abrirCategoria = (id: string) => {
    // clicar na categoria já aberta fecha e volta à vitrine
    setCategoriaId(id === categoriaId && !produtoId ? '' : id);
    setProdutoId('');
  };
  const abrirProduto = (p: LojaProduto) => {
    setCategoriaId(p.categoria_id);
    setProdutoId(p.id);
    setOpcaoId(undefined);
  };
  // vindo da vitrine o menu segue fechado, e "Voltar" retorna a ela
  const abrirCartao = (p: LojaProduto, opcao?: string) => {
    setProdutoId(p.id);
    setOpcaoId(opcao);
  };

  if (estado === 'carregando') return <p className="text-sm text-muted-foreground">Carregando produtos…</p>;
  if (estado === 'erro') {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600">Não foi possível carregar os produtos.</p>
        <Button type="button" variant="outline" onClick={carregar}>Tentar de novo</Button>
      </div>
    );
  }
  if (categorias.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum produto à venda. Cadastre em Configurações &gt; Produtos &gt; Gráfica.
      </p>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Celular e tablet: seletor nativo, melhor para toque que um menu empilhado */}
      <div className="lg:hidden">
        <label htmlFor="loja-menu" className="block text-sm font-medium text-gray-700 mb-2">Produto</label>
        <select
          id="loja-menu"
          className={selectClass}
          value={produtoId || `c:${categoriaId}`}
          onChange={(e) => {
            const p = produtos.find((x) => x.id === e.target.value);
            if (p) abrirProduto(p);
            else abrirCategoria(e.target.value.slice(2));
          }}
        >
          <option value="c:">Destaques</option>
          {categorias.map((c) => (
            <optgroup key={c.id} label={c.nome}>
              <option value={`c:${c.id}`}>{c.nome}: ver todos</option>
              {produtos.filter((p) => p.categoria_id === c.id).map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <nav aria-label="Produtos da gráfica" className="hidden lg:block w-56 shrink-0 space-y-1">
        {categorias.map((c) => {
          const aberta = c.id === categoriaId;
          const Seta = aberta ? ChevronDown : ChevronRight;
          return (
            <div key={c.id}>
              <button
                type="button"
                onClick={() => abrirCategoria(c.id)}
                aria-expanded={aberta}
                className={`w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-lg text-sm font-medium hover:bg-accent ${aberta ? 'text-primary' : 'text-gray-700'}`}
              >
                {c.nome}
                <Seta className="w-4 h-4 shrink-0 opacity-60" aria-hidden />
              </button>
              {aberta && (
                <div className="ml-3 pl-2 border-l border-border space-y-0.5 py-1">
                  {daCategoria.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => abrirProduto(p)}
                      aria-current={p.id === produtoId ? 'true' : undefined}
                      className={`w-full text-left px-2 py-1.5 rounded-md text-sm ${
                        p.id === produtoId
                          ? 'bg-primary/[0.07] text-primary font-medium'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      }`}
                    >
                      {p.nome}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="flex-1 min-w-0">
        {produto ? (
          <LojaProdutoDetalhe key={`${produto.id}:${opcaoId}`} produto={produto} opcaoId={opcaoId} onVoltar={() => setProdutoId('')} />
        ) : !categoriaId && !vitrine ? (
          <p className="text-sm text-muted-foreground">Carregando destaques…</p>
        ) : (
          <>
            <h3 className="text-base font-semibold text-foreground mb-3">
              {categorias.find((c) => c.id === categoriaId)?.nome ?? 'Destaques'}
            </h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-4">
              {cartoes.map(({ id, produto: p, opcao, foto, detalhe, rotulo, preco }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => abrirCartao(p, opcao)}
                  className="flex flex-col text-left rounded-lg border border-border bg-card overflow-hidden hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LojaImagem src={foto} alt="" className="w-full aspect-square border-b border-border" />
                  <span className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <span>
                      <span className="block text-sm font-medium text-foreground">{p.nome}</span>
                      {detalhe && <span className="mt-1 line-clamp-3 text-xs text-muted-foreground">{detalhe}</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {rotulo}{' '}
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {formatCurrency(preco)}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default LojaGrafica;

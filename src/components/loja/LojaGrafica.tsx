import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../types/pricing';
import { lojaService, LojaCategoria, LojaProduto } from '../../services/supabase/lojaService';
import { selectClass } from '../calculators/CalcControls';
import { Button } from '../ui/button';
import LojaImagem from './LojaImagem';
import LojaProdutoDetalhe from './LojaProdutoDetalhe';

/*
 * Aba "Gráfica": vitrine dos impressos que revendemos (GIV Online). Menu de
 * categorias e produtos à esquerda, produtos à direita. O custo nunca aparece
 * aqui — a tela pode ser virada para o cliente. Editar é em Configurações >
 * Produtos > Gráfica.
 */
const LojaGrafica: React.FC = () => {
  const [categorias, setCategorias] = useState<LojaCategoria[]>([]);
  const [produtos, setProdutos] = useState<LojaProduto[]>([]);
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [categoriaId, setCategoriaId] = useState('');
  const [produtoId, setProdutoId] = useState('');

  const carregar = useCallback(async () => {
    setEstado('carregando');
    try {
      const c = await lojaService.catalogo();
      // só o que dá para vender: ativo e com ao menos uma variação com preço
      const ps = c.produtos.filter((p) => p.ativo && p.preco_min !== null);
      const cs = c.categorias.filter((x) => x.ativo && ps.some((p) => p.categoria_id === x.id));
      setProdutos(ps);
      setCategorias(cs);
      setCategoriaId(cs[0]?.id ?? '');
      setEstado('pronto');
    } catch (e) {
      console.error('Erro ao carregar a loja:', e);
      setEstado('erro');
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const daCategoria = useMemo(() => produtos.filter((p) => p.categoria_id === categoriaId), [produtos, categoriaId]);
  const produto = produtos.find((p) => p.id === produtoId);

  const abrirCategoria = (id: string) => {
    setCategoriaId(id);
    setProdutoId('');
  };
  const abrirProduto = (p: LojaProduto) => {
    setCategoriaId(p.categoria_id);
    setProdutoId(p.id);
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
          <LojaProdutoDetalhe key={produto.id} produto={produto} onVoltar={() => setProdutoId('')} />
        ) : (
          <>
            <h3 className="text-base font-semibold text-foreground mb-3">
              {categorias.find((c) => c.id === categoriaId)?.nome}
            </h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-4">
              {daCategoria.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => abrirProduto(p)}
                  className="flex flex-col text-left rounded-lg border border-border bg-card overflow-hidden hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LojaImagem src={p.imagens[0]} alt="" className="w-full aspect-square border-b border-border" />
                  <span className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <span className="text-sm font-medium text-foreground">{p.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      a partir de{' '}
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {formatCurrency(p.preco_min ?? 0)}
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

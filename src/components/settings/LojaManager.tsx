import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatNumero } from '../../types/pricing';
import { lojaService, LojaCategoria, LojaProduto } from '../../services/supabase/lojaService';
import { lerDinheiro } from '../../lib/loja';
import { selectClass } from '../calculators/CalcControls';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import LojaImagem from '../loja/LojaImagem';
import LojaProdutoEditor from './LojaProdutoEditor';

/*
 * Configurações > Produtos > Gráfica. Diferente das outras seções, grava direto
 * no banco a cada alteração (tabelas `loja_*`, compartilhadas pela empresa), e
 * não no "Salvar" do cabeçalho, que guarda a config do vendedor.
 */

/** Troca a ordem de dois vizinhos e devolve só o que mudou de posição. */
const mover = <T extends { id: string; ordem: number }>(lista: T[], i: number, passo: -1 | 1) => {
  const nova = [...lista];
  [nova[i], nova[i + passo]] = [nova[i + passo], nova[i]];
  return nova.map((x, ordem) => ({ x, ordem })).filter(({ x, ordem }) => x.ordem !== ordem);
};

const Setas: React.FC<{ nome: string; i: number; total: number; onMover: (passo: -1 | 1) => void }> = ({
  nome, i, total, onMover,
}) => (
  <>
    <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => onMover(-1)} aria-label={`Subir ${nome}`}>
      <ChevronUp className="w-4 h-4" />
    </Button>
    <Button type="button" variant="ghost" size="icon" disabled={i === total - 1} onClick={() => onMover(1)} aria-label={`Descer ${nome}`}>
      <ChevronDown className="w-4 h-4" />
    </Button>
  </>
);

const LojaManager: React.FC = () => {
  const [categorias, setCategorias] = useState<LojaCategoria[]>([]);
  const [produtos, setProdutos] = useState<LojaProduto[]>([]);
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [mult, setMult] = useState('');
  const [acresc, setAcresc] = useState('');
  const [prazos, setPrazos] = useState({ prazo_simples: '', prazo_complexo: '', limite_simples: '' });
  const [novaCategoria, setNovaCategoria] = useState('');
  const [novoProduto, setNovoProduto] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [produtoId, setProdutoId] = useState('');
  const [excluir, setExcluir] = useState<LojaCategoria | null>(null);

  const carregar = useCallback(async () => {
    try {
      const c = await lojaService.catalogo();
      setCategorias(c.categorias);
      setProdutos(c.produtos);
      setCategoriaId((atual) => (c.categorias.some((x) => x.id === atual) ? atual : c.categorias[0]?.id ?? ''));
      setEstado('pronto');
    } catch (e) {
      console.error('Erro ao carregar a loja:', e);
      setEstado('erro');
    }
  }, []);

  useEffect(() => {
    carregar();
    lojaService
      .regra()
      .then((r) => {
        setMult(String(r.multiplicador).replace('.', ','));
        setAcresc(formatNumero(r.acrescimo, 2));
        setPrazos({
          prazo_simples: String(r.prazo_simples),
          prazo_complexo: String(r.prazo_complexo),
          limite_simples: String(r.limite_simples),
        });
      })
      .catch((e) => console.error('Erro ao carregar a regra de preço:', e));
  }, [carregar]);

  /** Grava, avisa e recarrega: a tela sempre mostra o que ficou no banco. */
  const gravar = async (acao: () => Promise<unknown>, ok = 'Salvo') => {
    try {
      await acao();
      toast.success(ok);
      await carregar();
      return true;
    } catch (e) {
      console.error('Erro ao salvar a loja:', e);
      toast.error('Não foi possível salvar.');
      await carregar();
      return false;
    }
  };

  const salvarRegra = () => {
    const m = lerDinheiro(mult);
    const a = lerDinheiro(acresc);
    if (!m || a === null) {
      toast.error('Informe um multiplicador maior que zero e um acréscimo válido.');
      return;
    }
    gravar(() => lojaService.salvarRegra({ multiplicador: m, acrescimo: a }), 'Regra de preço salva');
  };

  const salvarPrazos = () => {
    const s = Number(prazos.prazo_simples);
    const c = Number(prazos.prazo_complexo);
    const l = Number(prazos.limite_simples);
    // a produção tem de caber no prazo prometido
    if (![s, c, l].every(Number.isInteger) || l < 0 || s <= l || c < s) {
      toast.error('O prazo simples deve ser maior que o limite de produção, e o complexo não pode ser menor que o simples.');
      return;
    }
    gravar(() => lojaService.salvarRegra({ prazo_simples: s, prazo_complexo: c, limite_simples: l }), 'Prazos salvos');
  };

  if (estado === 'carregando') return <p className="text-sm text-gray-500">Carregando…</p>;
  if (estado === 'erro') {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600">Não foi possível carregar a loja.</p>
        <Button type="button" variant="outline" onClick={carregar}>Tentar de novo</Button>
      </div>
    );
  }

  const produto = produtos.find((p) => p.id === produtoId);
  if (produto) {
    return (
      <div className="bg-white rounded-lg border p-4 sm:p-6 space-y-6">
        <Button type="button" variant="ghost" size="sm" className="-ml-3" onClick={() => { setProdutoId(''); carregar(); }}>
          <ArrowLeft className="w-4 h-4" /> Voltar à lista
        </Button>
        <LojaProdutoEditor
          key={produto.id}
          produto={produto}
          categorias={categorias}
          gravar={gravar}
          onExcluido={() => setProdutoId('')}
        />
      </div>
    );
  }

  const daCategoria = produtos.filter((p) => p.categoria_id === categoriaId);
  const m = lerDinheiro(mult) ?? 0;
  const a = lerDinheiro(acresc) ?? 0;

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        Produtos da aba Gráfica. As alterações aqui são gravadas na hora e valem para toda a equipe.
      </p>

      <section className="bg-white rounded-lg border p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900">Regra de preço</h2>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <div>
            <label htmlFor="loja-mult" className="block text-sm font-medium text-gray-700 mb-1">Custo multiplicado por</label>
            <Input id="loja-mult" inputMode="decimal" value={mult} onChange={(e) => setMult(e.target.value)} />
          </div>
          <div>
            <label htmlFor="loja-acresc" className="block text-sm font-medium text-gray-700 mb-1">Mais (R$)</label>
            <Input id="loja-acresc" inputMode="decimal" value={acresc} onChange={(e) => setAcresc(e.target.value)} />
          </div>
          <Button type="button" onClick={salvarRegra}>Salvar regra</Button>
        </div>
        <p className="text-xs text-gray-500">
          O resultado é sempre arredondado para cima, em real inteiro. Exemplo: custo de R$ 55,99 vira{' '}
          {formatCurrency(Math.ceil(Math.round((55.99 * m + a) * 1e4) / 1e4))}. Opções com preço fixo não seguem a regra.
        </p>
      </section>

      <section className="bg-white rounded-lg border p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900">Prazo para o cliente (dias úteis)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
          {([
            ['prazo_simples', 'Produto simples'],
            ['prazo_complexo', 'Produto complexo'],
            ['limite_simples', 'Simples: produção até'],
          ] as const).map(([k, rotulo]) => (
            <div key={k}>
              <label htmlFor={`loja-${k}`} className="block text-sm font-medium text-gray-700 mb-1">{rotulo}</label>
              <Input id={`loja-${k}`} type="number" min="0" step="1" value={prazos[k]} onChange={(e) => setPrazos({ ...prazos, [k]: e.target.value })} />
            </div>
          ))}
          <Button type="button" onClick={salvarPrazos}>Salvar prazos</Button>
        </div>
        <p className="text-xs text-gray-500">
          Opção que o fornecedor produz em até {prazos.limite_simples || '…'} dias sai com o prazo simples; acima disso, com o complexo. Verniz localizado sai sempre com o complexo. Se só a
          produção já ocupa todo o prazo complexo, a loja mostra "a confirmar". Dá para fixar outro prazo em cada produto.
        </p>
      </section>

      <section className="bg-white rounded-lg border p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold text-gray-900">Categorias do menu</h2>
        {categorias.map((c, i) => (
          <div key={c.id} className="flex items-center gap-1">
            <Input
              key={c.nome}
              defaultValue={c.nome}
              aria-label={`Nome da categoria ${c.nome}`}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              onBlur={(e) => {
                const nome = e.target.value.trim();
                if (!nome) e.target.value = c.nome;
                else if (nome !== c.nome) gravar(() => lojaService.salvarCategoria(c.id, { nome }));
              }}
            />
            <Switch
              className="mx-2"
              checked={c.ativo}
              onCheckedChange={(ativo) => gravar(() => lojaService.salvarCategoria(c.id, { ativo }))}
              aria-label={`Mostrar ${c.nome} na loja`}
            />
            <Setas
              nome={c.nome} i={i} total={categorias.length}
              onMover={(passo) => gravar(() => Promise.all(mover(categorias, i, passo).map(({ x, ordem }) => lojaService.salvarCategoria(x.id, { ordem }))))}
            />
            <Button type="button" variant="ghost" size="icon" aria-label={`Excluir categoria ${c.nome}`} onClick={() => {
              if (produtos.some((p) => p.categoria_id === c.id)) toast.error('Mova ou exclua os produtos desta categoria antes.');
              else setExcluir(c);
            }}>
              <Trash2 className="w-4 h-4 text-red-600" />
            </Button>
          </div>
        ))}
        <form className="flex gap-2" onSubmit={async (e) => {
          e.preventDefault();
          const nome = novaCategoria.trim();
          if (nome && (await gravar(() => lojaService.criarCategoria(nome, categorias.length), 'Categoria criada'))) setNovaCategoria('');
        }}>
          <Input value={novaCategoria} onChange={(e) => setNovaCategoria(e.target.value)} placeholder="Nova categoria" aria-label="Nova categoria" />
          <Button type="submit" variant="outline"><Plus className="w-4 h-4" /> Adicionar</Button>
        </form>
      </section>

      {categorias.length > 0 && (
        <section className="bg-white rounded-lg border p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-semibold text-gray-900">Produtos</h2>
          <select aria-label="Categoria dos produtos" className={selectClass} value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          {daCategoria.length === 0 && <p className="text-sm text-gray-500">Nenhum produto nesta categoria.</p>}
          {daCategoria.map((p, i) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-2">
              <LojaImagem src={p.imagens[0]} alt="" className="w-12 h-12 rounded-md border border-border" />
              <div className="flex-1 min-w-[10rem]">
                <div className="text-sm font-medium text-gray-900">{p.nome}</div>
                <div className={`text-xs ${p.preco_min === null ? 'text-amber-600' : 'text-gray-500'}`}>
                  {p.preco_min === null ? 'Sem opção com preço: não aparece na loja' : `a partir de ${formatCurrency(p.preco_min)}`}
                </div>
              </div>
              <div className="flex items-center gap-1 ml-auto">
                <Switch className="mx-2" checked={p.ativo} aria-label={`Mostrar ${p.nome} na loja`}
                  onCheckedChange={(ativo) => gravar(() => lojaService.salvarProduto(p.id, { ativo }))} />
                <Setas
                  nome={p.nome} i={i} total={daCategoria.length}
                  onMover={(passo) => gravar(() => Promise.all(mover(daCategoria, i, passo).map(({ x, ordem }) => lojaService.salvarProduto(x.id, { ordem }))))}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => setProdutoId(p.id)} aria-label={`Editar ${p.nome}`}>
                  <Pencil className="w-4 h-4" /> Editar
                </Button>
              </div>
            </div>
          ))}
          <form className="flex gap-2" onSubmit={async (e) => {
            e.preventDefault();
            const nome = novoProduto.trim();
            if (!nome) return;
            let id = '';
            if (await gravar(async () => { id = await lojaService.criarProduto(categoriaId, nome, daCategoria.length); }, 'Produto criado')) {
              setNovoProduto('');
              setProdutoId(id);
            }
          }}>
            <Input value={novoProduto} onChange={(e) => setNovoProduto(e.target.value)} placeholder="Novo produto" aria-label="Novo produto" />
            <Button type="submit" variant="outline"><Plus className="w-4 h-4" /> Adicionar</Button>
          </form>
        </section>
      )}

      <AlertDialog open={!!excluir} onOpenChange={(o) => !o && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a categoria "{excluir?.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>Ela some do menu para toda a equipe.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => excluir && gravar(() => lojaService.excluirCategoria(excluir.id), 'Categoria excluída')}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default LojaManager;

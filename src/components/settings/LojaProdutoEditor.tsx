import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatNumero } from '../../types/pricing';
import { lojaService, LojaCategoria, LojaProduto } from '../../services/supabase/lojaService';
import { Atributos, lerDinheiro, LojaVariacao, nomesAtributos, textoPrazo, valoresAtributo } from '../../lib/loja';
import { selectClass } from '../calculators/CalcControls';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { Textarea } from '../ui/textarea';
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

interface Props {
  produto: LojaProduto;
  categorias: LojaCategoria[];
  gravar: (acao: () => Promise<unknown>, ok?: string) => Promise<boolean>;
  onExcluido: () => void;
}

const POR_PAGINA = 30;
const ATRIBUTOS_PADRAO = ['Material', 'Formato', 'Impressão', 'Acabamento'];
const descrever = (a: Atributos, nomes: string[]) => nomes.map((n) => a[n]).filter(Boolean).join(' · ');

/** Campo de dinheiro que grava ao sair ou no Enter, só se o valor mudou. */
const CampoDinheiro: React.FC<{
  rotulo: string;
  valor: number | null;
  placeholder?: string;
  onSalvar: (v: number | null) => void;
}> = ({ rotulo, valor, placeholder, onSalvar }) => {
  const inicial = valor === null ? '' : formatNumero(valor, 2);
  const [texto, setTexto] = useState(inicial);
  useEffect(() => setTexto(inicial), [inicial]);
  return (
    <Input
      aria-label={rotulo}
      inputMode="decimal"
      value={texto}
      placeholder={placeholder}
      onChange={(e) => setTexto(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={() => {
        const n = lerDinheiro(texto);
        if (n === null && texto.trim()) {
          toast.error('Valor inválido.');
          setTexto(inicial);
        } else if (n !== valor) onSalvar(n);
      }}
      className="h-9 text-right tabular-nums"
    />
  );
};

const LojaProdutoEditor: React.FC<Props> = ({ produto, categorias, gravar, onExcluido }) => {
  const [nome, setNome] = useState(produto.nome);
  const [descricao, setDescricao] = useState(produto.descricao);
  const [categoriaId, setCategoriaId] = useState(produto.categoria_id);
  const [prazo, setPrazo] = useState(produto.prazo_cliente === null ? '' : String(produto.prazo_cliente));
  const [variacoes, setVariacoes] = useState<LojaVariacao[]>([]);
  const [filtro, setFiltro] = useState('');
  const [pagina, setPagina] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState<'produto' | LojaVariacao | null>(null);
  const [nova, setNova] = useState<Atributos>({});
  const [novaQtd, setNovaQtd] = useState('');
  const [novoCusto, setNovoCusto] = useState('');

  const carregar = useCallback(async () => {
    try {
      setVariacoes(await lojaService.variacoes(produto.id));
    } catch (e) {
      console.error('Erro ao carregar as opções:', e);
      toast.error('Não foi possível carregar as opções.');
    }
  }, [produto.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const nomes = useMemo(() => {
    const n = nomesAtributos(variacoes);
    return n.length ? n : ATRIBUTOS_PADRAO;
  }, [variacoes]);

  const filtradas = useMemo(() => {
    const termos = filtro.toLowerCase().split(/\s+/).filter(Boolean);
    return variacoes
      .map((v) => ({ v, texto: descrever(v.atributos, nomes) }))
      .filter(({ v, texto }) => {
        const alvo = `${texto} ${v.quantidade} un`.toLowerCase();
        return termos.every((t) => alvo.includes(t));
      })
      .sort((a, b) => a.texto.localeCompare(b.texto, 'pt-BR', { numeric: true }) || a.v.quantidade - b.v.quantidade);
  }, [variacoes, filtro, nomes]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas - 1);

  /** Grava a variação e relê do banco, que é quem calcula o preço de venda. */
  const salvarVar = async (acao: () => Promise<unknown>, ok?: string) => {
    const foi = await gravar(acao, ok);
    await carregar();
    return foi;
  };

  const salvarFotos = (imagens: string[], ok: string) =>
    gravar(() => lojaService.salvarProduto(produto.id, { imagens }), ok);

  const enviar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivos = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!arquivos.length) return;
    setEnviando(true);
    try {
      const urls: string[] = [];
      for (const f of arquivos) urls.push(await lojaService.enviarImagem(f));
      await salvarFotos([...produto.imagens, ...urls], 'Foto adicionada');
    } catch (err) {
      console.error('Erro ao enviar a foto:', err);
      toast.error(err instanceof Error ? err.message : 'Não foi possível enviar a foto.');
    } finally {
      setEnviando(false);
    }
  };

  const adicionar = async (e: React.FormEvent) => {
    e.preventDefault();
    const quantidade = Number(novaQtd);
    const custo = lerDinheiro(novoCusto);
    const atributos = Object.fromEntries(
      nomes.map((n) => [n, (nova[n] ?? '').trim()] as const).filter(([, v]) => v)
    );
    if (!Number.isInteger(quantidade) || quantidade <= 0 || !custo) {
      toast.error('Informe a quantidade e o custo.');
      return;
    }
    if (variacoes.some((v) => v.quantidade === quantidade && descrever(v.atributos, nomes) === descrever(atributos, nomes))) {
      toast.error('Essa opção já existe nesta quantidade.');
      return;
    }
    const ok = await salvarVar(
      () => lojaService.criarVariacao({ produto_id: produto.id, atributos, quantidade, custo, prazo: '' }),
      'Opção adicionada'
    );
    if (ok) {
      setNovaQtd('');
      setNovoCusto('');
    }
  };

  return (
    <>
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-gray-900">{produto.nome}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="loja-nome" className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
            <Input id="loja-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div>
            <label htmlFor="loja-cat" className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
            <select id="loja-cat" className={selectClass} value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="loja-desc" className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
          <Textarea id="loja-desc" rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </div>
        <div>
          <label htmlFor="loja-prazo" className="block text-sm font-medium text-gray-700 mb-1">Prazo para o cliente (dias úteis)</label>
          <Input id="loja-prazo" type="number" min="1" step="1" className="sm:max-w-xs" placeholder="Automático" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          <p className="text-xs text-gray-500 mt-1">Em branco, segue a regra de prazo. Preenchido, vale para todas as opções deste produto.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" disabled={!nome.trim() || (prazo !== '' && !(Number.isInteger(Number(prazo)) && Number(prazo) > 0))} onClick={() =>
            salvarVar(() => lojaService.salvarProduto(produto.id, { nome: nome.trim(), descricao: descricao.trim(), categoria_id: categoriaId, prazo_cliente: prazo === '' ? null : Number(prazo) }), 'Produto salvo')
          }>
            Salvar produto
          </Button>
          <Button type="button" variant="outline" className="text-red-600" onClick={() => setConfirmar('produto')}>
            <Trash2 className="w-4 h-4" /> Excluir produto
          </Button>
          {produto.url_origem && (
            <a href={produto.url_origem} target="_blank" rel="noreferrer" className="text-sm text-primary underline">Ver no fornecedor</a>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Fotos</h3>
        <div className="flex flex-wrap gap-3">
          {produto.imagens.map((f, i) => (
            <div key={f} className="w-24 space-y-1">
              <LojaImagem src={f} alt={`Foto ${i + 1}`} className="w-24 h-24 rounded-md border border-border" />
              <div className="flex justify-between items-center">
                {i === 0 ? <span className="text-xs text-gray-500">Capa</span> : (
                  <button type="button" className="text-xs text-primary underline" aria-label={`Usar a foto ${i + 1} como capa`}
                    onClick={() => salvarFotos([f, ...produto.imagens.filter((x) => x !== f)], 'Capa alterada')}>
                    Usar capa
                  </button>
                )}
                <button type="button" aria-label={`Remover a foto ${i + 1}`} className="p-1"
                  onClick={() => salvarFotos(produto.imagens.filter((x) => x !== f), 'Foto removida')}>
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <Button asChild variant="outline" size="sm">
          <label className={enviando ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
            <Upload className="w-4 h-4" /> {enviando ? 'Enviando…' : 'Enviar fotos'}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={enviar} disabled={enviando} />
          </label>
        </Button>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Opções e preços ({variacoes.length})</h3>
        <p className="text-xs text-gray-500">
          Mude o custo e o preço de venda segue a regra. Preencha "Preço fixo" para fugir dela; apague para voltar.
        </p>
        <Input value={filtro} onChange={(e) => { setFiltro(e.target.value); setPagina(0); }} placeholder="Filtrar: 4x4 1000" aria-label="Filtrar opções" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[42rem]">
            <thead>
              <tr className="text-left text-xs text-gray-500">
                <th className="py-2 pr-2 font-medium">Opção</th>
                <th className="px-2 font-medium text-right">Qtd.</th>
                <th className="px-2 font-medium text-right w-28">Custo (R$)</th>
                <th className="px-2 font-medium text-right w-28">Preço fixo (R$)</th>
                <th className="px-2 font-medium text-right">Venda</th>
                <th className="px-2 font-medium">Na loja</th>
                <th><span className="sr-only">Excluir</span></th>
              </tr>
            </thead>
            <tbody>
              {filtradas.slice(atual * POR_PAGINA, (atual + 1) * POR_PAGINA).map(({ v, texto }) => {
                const id = `${texto}, ${v.quantidade} un`;
                return (
                  <tr key={v.id} className="border-t border-gray-100">
                    <td className="py-2 pr-2 text-gray-700">
                      {texto || 'Padrão'}
                      <div className="text-xs text-gray-500">
                        Prazo: {textoPrazo(v.prazo_dias)}{v.prazo && ` (produção do fornecedor: ${v.prazo})`}
                      </div>
                    </td>
                    <td className="px-2 text-right tabular-nums">{v.quantidade.toLocaleString('pt-BR')}</td>
                    <td className="px-2">
                      <CampoDinheiro rotulo={`Custo: ${id}`} valor={v.custo} onSalvar={(n) => salvarVar(() => lojaService.salvarVariacao(v.id, { custo: n ?? 0 }))} />
                    </td>
                    <td className="px-2">
                      <CampoDinheiro rotulo={`Preço fixo: ${id}`} valor={v.preco_manual} placeholder="pela regra"
                        onSalvar={(n) => salvarVar(() => lojaService.salvarVariacao(v.id, { preco_manual: n || null }))} />
                    </td>
                    <td className="px-2 text-right font-semibold tabular-nums whitespace-nowrap">
                      {v.preco === null ? <span className="text-amber-600">sem preço</span> : formatCurrency(v.preco)}
                    </td>
                    <td className="px-2">
                      <Switch checked={v.ativo} aria-label={`Na loja: ${id}`} onCheckedChange={(ativo) => salvarVar(() => lojaService.salvarVariacao(v.id, { ativo }))} />
                    </td>
                    <td>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Excluir: ${id}`} onClick={() => setConfirmar(v)}>
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {paginas > 1 && (
          <div className="flex items-center justify-between text-sm text-gray-600">
            <Button type="button" variant="outline" size="sm" disabled={atual === 0} onClick={() => setPagina(atual - 1)}>Anterior</Button>
            <span>Página {atual + 1} de {paginas}</span>
            <Button type="button" variant="outline" size="sm" disabled={atual === paginas - 1} onClick={() => setPagina(atual + 1)}>Próxima</Button>
          </div>
        )}

        <form onSubmit={adicionar} className="rounded-lg border border-gray-200 p-4 space-y-3">
          <h4 className="text-sm font-semibold text-gray-900">Adicionar opção</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {nomes.map((n) => (
              <div key={n}>
                <label htmlFor={`nova-${n}`} className="block text-xs text-gray-500 mb-1">{n}</label>
                <Input id={`nova-${n}`} list={`lista-${n}`} value={nova[n] ?? ''} onChange={(e) => setNova({ ...nova, [n]: e.target.value })} />
                <datalist id={`lista-${n}`}>{valoresAtributo(variacoes, n).map((x) => <option key={x} value={x} />)}</datalist>
              </div>
            ))}
            <div>
              <label htmlFor="nova-qtd" className="block text-xs text-gray-500 mb-1">Quantidade</label>
              <Input id="nova-qtd" type="number" min="1" step="1" value={novaQtd} onChange={(e) => setNovaQtd(e.target.value)} />
            </div>
            <div>
              <label htmlFor="nova-custo" className="block text-xs text-gray-500 mb-1">Custo (R$)</label>
              <Input id="nova-custo" inputMode="decimal" value={novoCusto} onChange={(e) => setNovoCusto(e.target.value)} />
            </div>
          </div>
          <Button type="submit" variant="outline"><Plus className="w-4 h-4" /> Adicionar opção</Button>
        </form>
      </section>

      <AlertDialog open={!!confirmar} onOpenChange={(o) => !o && setConfirmar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmar === 'produto' ? `Excluir "${produto.nome}"?` : 'Excluir esta opção?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmar === 'produto'
                ? `O produto e suas ${variacoes.length} opções saem do banco para toda a equipe. Para só esconder, desligue o produto na lista.`
                : confirmar && `${descrever(confirmar.atributos, nomes)}, ${confirmar.quantidade} un. Para só esconder, desligue "Na loja".`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={async () => {
              const alvo = confirmar;
              if (alvo === 'produto') {
                if (await gravar(() => lojaService.excluirProduto(produto.id), 'Produto excluído')) onExcluido();
              } else if (alvo) salvarVar(() => lojaService.excluirVariacao(alvo.id), 'Opção excluída');
            }}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default LojaProdutoEditor;

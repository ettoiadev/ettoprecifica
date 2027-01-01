// Aba "Gráfica" (loja dos impressos de revenda) e a área dela em Configurações.
//
// O banco é simulado em memória (o dev-preview não tem login). O preço de venda
// é calculado pela view do banco; aqui ela é imitada, então o que este teste
// prova é a TELA: menu, combinações, preço certo na opção certa, custo nunca
// visível, cópia/cotação e o editor gravando o que foi digitado.
import { build } from 'esbuild';
import { unlinkSync } from 'fs';
import { chromium } from 'playwright';

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(54)} ${String(obtido).padEnd(20)} ${ok ? 'OK' : `ERRO, esperado ${esperado}`}`);
};

console.log('regras puras, sem navegador');
const tmp = '.playwright/_loja.tmp.mjs';
await build({ entryPoints: ['src/lib/loja.ts'], bundle: true, format: 'esm', outfile: tmp, logLevel: 'silent' });
const L = await import('./_loja.tmp.mjs');
unlinkSync(tmp);
for (const [t, v] of [['57,99', 57.99], ['1.234,56', 1234.56], ['1234.56', 1234.56], ['1.234', 1234], ['R$ 10', 10], ['', null], ['abc', null], ['-5', null]])
  confere(`lerDinheiro("${t}")`, L.lerDinheiro(t), v);
const combos = [
  { atributos: { Impressão: '4x0', Verniz: 'Frente' } },
  { atributos: { Impressão: '4x4', Verniz: 'Frente' } },
  { atributos: { Impressão: '4x4', Verniz: 'Frente e Verso' } },
];
const t = L.trocarAtributo(combos, combos[2].atributos, 'Impressão', '4x0');
confere('trocar cai sempre em combinação que existe', combos.some((c) => L.mesmosAtributos(c.atributos, t)), true);
confere('quantidade mais próxima', L.quantidadeMaisProxima([1000, 2500, 5000], 2000), 2500);

{
  const v = (id, imagem, preco, quantidade = 100) => ({ id, produto_id: 'x', atributos: { Foto: imagem }, quantidade, preco, imagem, ativo: true });
  const grupos = [
    [...Array(8)].flatMap((_, i) => [v(`a${i}`, `a${i}`, 90, 500), v(`b${i}`, `a${i}`, 50)]),
    [v('c1', 'c', 70), v('c2', 'c', null), { ...v('c3', 'd', 10), ativo: false }],
  ];
  const sorteios = [...Array(30)].map(() => L.sortearVitrine(grupos, 3));
  confere('vitrine: 3 de um grupo + 1 do outro, sem repetir foto', sorteios.every((s) => s.length === 4 && new Set(s.map((x) => x.imagem)).size === 4), true);
  confere('vitrine: sempre a mais barata e à venda', sorteios.every((s) => s.every((x) => (x.id[0] === 'b' || x.id === 'c1'))), true);
  confere('vitrine: o sorteio varia', new Set(sorteios.map((s) => s.map((x) => x.id).join())).size > 1, true);
}

// ---------------------------------------------------------------- banco falso
const regra = { id: 1, multiplicador: 2, acrescimo: 10, prazo_simples: 7, prazo_complexo: 15, limite_simples: 4 };
const cat = (id, nome, ordem, slug = id) => ({ id, slug, nome, ordem, ativo: true });
const prod = (id, categoria_id, nome, ordem, imagens, ativo = true) => ({
  id, categoria_id, slug: id, nome, ordem, ativo, imagens, prazo_cliente: null, descricao: 'Descrição', url_origem: 'https://www.givonline.com.br/x',
});
let seq = 0;
const vari = (produto_id, atributos, quantidade, custo, extra = {}) => ({
  id: `v${++seq}`, produto_id, atributos, quantidade, custo, preco_manual: null, prazo: '1 dia útil', imagem: null, ativo: true, ...extra,
});
const novoBanco = () => ({
  loja_config: [{ ...regra }],
  loja_categorias: [cat('c1', 'Cartão de Visita', 0, 'cartao-de-visita'), cat('c2', 'Folhetos', 1, 'folhetos'), cat('c3', 'Vazia', 2)],
  loja_produtos: [
    prod('p1', 'c1', 'Cartão Couché Brilho', 0, ['/loja/loja-001.webp', '/loja/loja-002.webp']),
    prod('p2', 'c2', 'Folheto Couché', 0, ['/loja/loja-018.webp']),
    prod('p3', 'c2', 'Folheto Desligado', 1, [], false),
  ],
  loja_variacoes: [
    vari('p1', { Impressão: '4x0', Enobrecimento: 'Verniz Frente', Material: 'Couché 250g' }, 1000, 57.99),
    vari('p1', { Impressão: '4x1', Enobrecimento: 'Verniz Frente', Material: 'Couché 250g' }, 1000, 59.99),
    vari('p1', { Impressão: '4x4', Enobrecimento: 'Verniz Frente', Material: 'Couché 250g' }, 1000, 78.99),
    vari('p1', { Impressão: '4x4', Enobrecimento: 'Verniz Frente e Verso', Material: 'Couché 250g' }, 1000, 79.99),
    vari('p1', { Impressão: '4x9', Enobrecimento: 'Verniz Frente', Material: 'Couché 250g' }, 1000, 0),
    ...[['100x140mm', '4x0', [99.99, 139.99, 211.99]], ['100x140mm', '4x4', [114.99, 153.99, 239.99]],
      ['140x200mm', '4x0', [176.99, 256.99, 399.99]], ['140x200mm', '4x4', [207.99, 285.99, 457.99]]]
      .flatMap(([f, i, cs]) => cs.map((c, k) => vari('p2', { Formato: f, Impressão: i }, [1000, 2500, 5000][k], c, { prazo: ['4 dias úteis', '5 dias úteis', '15 dias úteis'][k] }))),
  ],
});
const precoDe = (b, v) => {
  const r = b.loja_config[0];
  if (v.preco_manual !== null) return v.preco_manual;
  return v.custo > 0 ? Math.ceil(+(v.custo * r.multiplicador + r.acrescimo).toFixed(4)) : null;
};
const prazoDe = (b, v) => {
  const r = b.loja_config[0];
  const fixo = b.loja_produtos.find((x) => x.id === v.produto_id).prazo_cliente;
  const d = parseInt(v.prazo, 10);
  return fixo ?? (d <= r.limite_simples ? r.prazo_simples : d < r.prazo_complexo ? r.prazo_complexo : null);
};
const ligarBanco = async (p, b) => {
  await p.route('**/rest/v1/loja_*', async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const tabela = url.pathname.split('/').pop();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (req.method() === 'OPTIONS') return rota.fulfill({ status: 200, headers: cors });
    const filtros = [...url.searchParams].filter(([, v]) => v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]);
    const bate = (x) => filtros.every(([k, v]) => String(x[k]) === v);
    const um = (req.headers().accept ?? '').includes('pgrst.object');
    let linhas;
    if (tabela === 'loja_variacoes_preco') linhas = b.loja_variacoes.map((v) => ({ ...v, preco: precoDe(b, v), prazo_dias: prazoDe(b, v) })).filter(bate);
    else if (tabela === 'loja_produtos_resumo') {
      linhas = b.loja_produtos.map((x) => {
        const ps = b.loja_variacoes.filter((v) => v.produto_id === x.id && v.ativo).map((v) => precoDe(b, v)).filter((v) => v !== null);
        return { produto_id: x.id, preco_min: ps.length ? Math.min(...ps) : null };
      });
    } else if (req.method() === 'PATCH') {
      linhas = b[tabela].filter(bate);
      linhas.forEach((x) => Object.assign(x, req.postDataJSON()));
    } else if (req.method() === 'POST') {
      const x = { id: `n${++seq}`, ativo: true, imagens: [], descricao: '', url_origem: null, preco_manual: null, imagem: null, ...req.postDataJSON() };
      b[tabela].push(x);
      linhas = [x];
    } else if (req.method() === 'DELETE') {
      linhas = b[tabela].filter(bate);
      b[tabela] = b[tabela].filter((x) => !bate(x));
    } else linhas = b[tabela].filter(bate);
    const ordem = url.searchParams.get('order')?.split(',')[0].split('.')[0];
    if (ordem) linhas = [...linhas].sort((x, y) => (x[ordem] > y[ordem] ? 1 : x[ordem] < y[ordem] ? -1 : 0));
    return rota.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(um ? linhas[0] : linhas) });
  });
};

const nav = await chromium.launch();
const ctx = await nav.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
const erros = [];
const abrir = async (w, qs, banco = novoBanco()) => {
  const p = await ctx.newPage();
  await p.setViewportSize({ width: w, height: 900 });
  p.on('pageerror', (e) => erros.push(e.message));
  await ligarBanco(p, banco);
  await p.goto(`http://localhost:8080/dev-preview.html?${qs}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(300);
  return { p, banco };
};
const preco = async (p) => (await p.getByTestId('loja-preco').innerText()).replace(/\s/g, ' ');
const chip = (p, grupo, nome) => p.getByRole('group', { name: grupo, exact: true }).getByRole('button', { name: nome, exact: true });

console.log('\nloja no computador');
{
  const { p } = await abrir(1366, 'tab=loja');
  const menu = p.getByRole('navigation', { name: 'Produtos da gráfica' });
  await menu.waitFor({ timeout: 10000 }).catch(() => {});
  confere('menu lateral visível', await menu.isVisible(), true);
  confere('categoria sem produto não aparece', await menu.getByText('Vazia').count(), 0);
  const vitrine = p.getByRole('heading', { name: 'Destaques' });
  await vitrine.waitFor();
  confere('abre com todas as categorias fechadas', await menu.locator('[aria-expanded="true"]').count(), 0);
  const destaque = p.getByRole('button', { name: /Folheto Couché.*unidades/ }).first();
  const anunciado = (await destaque.innerText()).replace(/\s/g, ' ').match(/R\$ [\d.,]+/)[0];
  await destaque.click();
  await p.getByTestId('loja-preco').waitFor();
  confere('destaque abre na opção anunciada', await preco(p), anunciado);
  await p.getByRole('button', { name: 'Voltar aos produtos' }).click();
  confere('voltar retorna aos destaques', await vitrine.isVisible(), true);
  await menu.getByRole('button', { name: 'Folhetos' }).click();
  await menu.getByRole('button', { name: 'Folhetos' }).click();
  confere('clicar na categoria aberta fecha', await vitrine.isVisible(), true);
  await menu.getByRole('button', { name: 'Folhetos' }).click();
  confere('submenu abre com o produto', await menu.getByRole('button', { name: 'Folheto Couché' }).isVisible(), true);
  confere('produto desligado não aparece', await p.getByText('Folheto Desligado').count(), 0);
  confere('cartão mostra o menor preço', (await p.locator('main, body').first().innerText()).replace(/\s/g, ' ').includes('R$ 210,00'), true);
  await menu.getByRole('button', { name: 'Folheto Couché' }).click();
  await p.getByTestId('loja-preco').waitFor();
  confere('abre na mais barata', await preco(p), 'R$ 210,00');
  const qtd = (n) => p.getByRole('group', { name: 'Quantidade' }).getByRole('button', { name: n });
  const prazo = () => p.getByTestId('loja-prazo').innerText();
  confere('produção de 4 dias: cliente vê 7', await prazo(), '7 dias úteis');
  await qtd(/2\.500/).click();
  confere('produção de 5 dias: cliente vê 15', await prazo(), '15 dias úteis');
  await qtd(/5\.000/).click();
  confere('produção que não cabe no prazo: a confirmar', await prazo(), 'a confirmar');
  await chip(p, 'Formato', '140x200mm').click();
  await chip(p, 'Impressão', '4x4').click();
  await p.getByRole('group', { name: 'Quantidade' }).getByRole('button', { name: /5\.000/ }).click();
  confere('140x200 4x4 5.000: 457,99 x 2 + 10, para cima', await preco(p), 'R$ 926,00');
  await chip(p, 'Formato', '100x140mm').click();
  confere('trocar a medida mantém 4x4 e 5.000', await preco(p), 'R$ 490,00');
  const texto = await p.locator('body').innerText();
  confere('o custo não aparece na tela', /239,99|custo/i.test(texto), false);
  confere('a marca do fornecedor não aparece no texto', /giv/i.test(texto), false);
  confere('nem no endereço das fotos', await p.evaluate(() => [...document.images].some((i) => /giv/i.test(i.src))), false);
  await p.getByRole('button', { name: 'Copiar orçamento' }).click();
  const copia = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\u00a0/g, ' ');
  confere('cópia tem o valor', copia.includes('Valor: R$ 490,00'), true);
  confere('cópia tem medida e quantidade', copia.includes('100x140mm') && copia.includes('5.000 unidades'), true);
  confere('cópia sem custo, nota ou desconto', /239,99|nota|desconto|custo/i.test(copia), false);
  await p.getByRole('button', { name: 'Adicionar à cotação' }).click();
  await p.waitForTimeout(300);
  confere('entrou no carrinho', (await p.locator('body').innerText()).includes('Folheto Couché — 100x140mm, 4x4 — 5.000 unidades')
    || (await p.getByText(/cotação/i).count()) > 1, true);
  await menu.getByRole('button', { name: 'Cartão de Visita' }).click();
  await menu.getByRole('button', { name: 'Cartão Couché Brilho' }).click();
  await p.getByTestId('loja-preco').waitFor();
  confere('cartão 4x0: 57,99 vira 126', await preco(p), 'R$ 126,00');
  confere('opção sem custo não é vendida', await chip(p, 'Impressão', '4x9').count(), 0);
  await chip(p, 'Enobrecimento', 'Verniz Frente e Verso').click();
  confere('verniz frente e verso leva junto o 4x4', await preco(p), 'R$ 170,00');
  confere('foto carregou', await p.getByAltText('Cartão Couché Brilho').evaluate((e) => e.complete && e.naturalWidth > 0), true);
  await p.close();
}

console.log('\ncelular e tablet');
for (const w of [390, 768]) {
  const { p } = await abrir(w, 'tab=loja');
  await p.getByLabel('Produto', { exact: true }).selectOption({ label: 'Folheto Couché' });
  await p.getByTestId('loja-preco').waitFor();
  confere(`${w}px: abre pelo seletor`, await preco(p), 'R$ 210,00');
  confere(`${w}px: sem rolagem lateral`, await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0), true);
  await p.close();
}

console.log('\nárea em Configurações');
{
  const { p, banco } = await abrir(1366, 'settings=1&secao=__loja__');
  confere('regra carregada', `${await p.getByLabel('Custo multiplicado por').inputValue()}|${await p.getByLabel('Mais (R$)').inputValue()}`, '2|10,00');
  await p.getByLabel('Mais (R$)').fill('20');
  await p.getByRole('button', { name: 'Salvar regra' }).click();
  await p.waitForTimeout(300);
  confere('regra gravada no banco', banco.loja_config[0].acrescimo, 20);
  await p.getByLabel('Simples: produção até').fill('7');
  await p.getByRole('button', { name: 'Salvar prazos' }).click();
  await p.waitForTimeout(300);
  confere('limite sem folga é recusado', banco.loja_config[0].limite_simples, 4);
  await p.getByLabel('Simples: produção até').fill('5');
  await p.getByRole('button', { name: 'Salvar prazos' }).click();
  await p.waitForTimeout(300);
  confere('prazo gravado sem mexer no preço', `${banco.loja_config[0].limite_simples}|${banco.loja_config[0].acrescimo}`, '5|20');
  await p.getByRole('switch', { name: 'Mostrar Cartão Couché Brilho na loja' }).click();
  await p.waitForTimeout(300);
  confere('desligar produto grava', banco.loja_produtos[0].ativo, false);
  await p.getByRole('button', { name: 'Editar Cartão Couché Brilho' }).click();
  await p.getByLabel('Nome', { exact: true }).fill('Cartão Novo');
  await p.getByLabel('Prazo para o cliente (dias úteis)').fill('10');
  await p.getByRole('button', { name: 'Salvar produto' }).click();
  await p.waitForTimeout(300);
  confere('nome gravado', banco.loja_produtos[0].nome, 'Cartão Novo');
  confere('prazo fixo do produto gravado', banco.loja_produtos[0].prazo_cliente, 10);
  confere('prazo fixo vale nas opções', (await p.getByText('Prazo: 10 dias úteis').count()) > 0, true);
  const alvo = 'Couché 250g · 4x0 · Verniz Frente, 1000 un';
  const custo = p.getByLabel(`Custo: ${alvo}`);
  await custo.fill('100,01');
  await custo.press('Enter');
  await p.waitForTimeout(400);
  confere('custo com vírgula grava certo', banco.loja_variacoes[0].custo, 100.01);
  const linha = p.locator('tr', { has: p.getByLabel(`Custo: ${alvo}`) });
  confere('venda relida do banco', (await linha.innerText()).replace(/\s/g, ' ').includes('R$ 221,00'), true);
  const fixo = p.getByLabel(`Preço fixo: ${alvo}`);
  await fixo.fill('150');
  await fixo.press('Enter');
  await p.waitForTimeout(400);
  confere('preço fixo vale sobre a regra', (await linha.innerText()).replace(/\s/g, ' ').includes('R$ 150,00'), true);
  await fixo.fill('');
  await fixo.press('Enter');
  await p.waitForTimeout(400);
  confere('apagar o preço fixo volta à regra', banco.loja_variacoes[0].preco_manual, null);
  confere('opção com custo zero avisa "sem preço"', await p.getByText('sem preço').count(), 1);
  const antes = banco.loja_variacoes.length;
  await p.getByRole('button', { name: `Excluir: ${alvo}` }).click();
  confere('excluir pede confirmação', banco.loja_variacoes.length, antes);
  await p.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click();
  await p.waitForTimeout(400);
  confere('confirmada, a opção sai', banco.loja_variacoes.length, antes - 1);
  await p.close();
}

confere('nenhum erro de página', erros.join(' | ') || 'nenhum', 'nenhum');
await nav.close();
console.log(ruim === 0 ? '\n== LOJA OK ==' : `\n== ${ruim} PROBLEMAS NA LOJA ==`);
process.exit(ruim === 0 ? 0 : 1);

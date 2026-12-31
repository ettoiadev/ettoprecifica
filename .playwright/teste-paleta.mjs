// A paleta de comandos (Ctrl+K) so vale se ela ACERTAR o item: digitar o nome
// de uma aba tem que selecionar aquela aba, nao um vizinho.
//
// O casamento difuso padrao do cmdk aceita letras SALTEADAS: com "toldo" ele
// dava pontos a "Estruturas" (e-s-T-r-u-t-O-...) e o Enter levava para a aba
// errada. Este teste reprova se isso voltar.
import { build } from 'esbuild';
import { readFileSync, unlinkSync } from 'fs';

// compila so a funcao de ordenacao, sem navegador
const saida = '.playwright/_paleta.tmp.mjs';
await build({
  entryPoints: ['src/components/PaletaComandos.tsx'],
  bundle: true, format: 'esm', outfile: saida, logLevel: 'silent',
  external: ['react', 'react-dom', 'lucide-react', 'cmdk', '@radix-ui/*'],
  loader: { '.tsx': 'tsx' },
  jsx: 'automatic',
});
const { ordenar, ABAS_PALETA, SUBABAS_PALETA, CONFIGS_PALETA } = await import('../.playwright/_paleta.tmp.mjs');
unlinkSync(saida);

const SEP = ' ~ ';
const TODOS = [
  ...ABAS_PALETA.map((i) => ({ ...i, grupo: 'aba' })),
  ...SUBABAS_PALETA.map((i) => ({ ...i, grupo: 'sub' })),
  ...CONFIGS_PALETA.map((i) => ({ ...i, grupo: 'cfg' })),
];

// reproduz o que o cmdk faz: pontua cada item e ordena por pontos (estavel)
const buscar = (termo) =>
  TODOS.map((i) => ({ i, p: ordenar(`${i.rotulo}${SEP}${i.busca ?? ''}`, termo) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p)
    .map((x) => x.i);

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(50)} ${String(obtido).padEnd(22)} esperado ${String(esperado).padEnd(22)} ${ok ? 'OK' : 'ERRO'}`);
};

console.log('o primeiro resultado e o que a pessoa digitou');
for (const [termo, esperado] of [
  ['toldo', 'Toldo'], ['laser', 'Laser'], ['lona', 'Lona'], ['dtf', 'DTF'],
  ['grafica', 'Gráfica'], ['gráfica', 'Gráfica'], ['grafica rap', 'Gráfica Rápida'], ['vidro', 'Vidro'],
  ['letra', 'Letra Caixa'], ['fachada', 'Fachada'], ['cavalete', 'Cavaletes'],
  ['placas', 'Placas'], ['estrut', 'Estruturas'], ['lumin', 'Luminoso'],
]) confere(`"${termo}"`, buscar(termo)[0]?.rotulo, esperado);

console.log('\nsinonimo do balcao encontra o produto certo');
for (const [termo, esperado] of [
  ['banner', 'Lona'], ['folhinha', 'Gráfica'], ['calendario', 'Gráfica'], ['tag', 'Gráfica'], ['camiseta', 'DTF'], ['acrilico', 'Laser'],
  ['plotagem', 'Gráfica Rápida'], ['letreiro', 'Letra Caixa'], ['temperado', 'Vidro'],
  ['maquininha', 'Cartão de crédito (maquininha)'], ['infinitepay', 'Cartão de crédito (maquininha)'],
  // destino proprio desde 07/12/26: a taxa do link e outra tabela
  ['link de pagamento', 'Link de pagamento'], ['cobranca', 'Link de pagamento'],
]) confere(`"${termo}"`, buscar(termo)[0]?.rotulo, esperado);

console.log('\nnao casa letra salteada (a armadilha do cmdk padrao)');
// "toldo" NAO pode trazer Estruturas/Adesivos/Letra Caixa por subsequencia
const r = buscar('toldo').map((x) => x.rotulo);
confere('"toldo" nao traz Adesivos', r.includes('Adesivos'), false);
confere('"toldo" nao traz Letra Caixa', r.includes('Letra Caixa'), false);
// Estruturas PODE aparecer (tem "toldo" nos sinonimos), mas depois do Toldo
confere('"toldo": Toldo antes de Estruturas',
  r.indexOf('Toldo') < (r.indexOf('Estruturas') === -1 ? 99 : r.indexOf('Estruturas')), true);
confere('termo sem nada devolve lista vazia', buscar('xyzqw').length, 0);
confere('busca vazia mostra tudo', buscar('').length, TODOS.length);

console.log('\ntoda aba do menu esta na paleta');
const idsMenu = ['adesivos','lona','placas','estruturas','letra-caixa','vidro','laser','dtf','loja','grafica'];
confere('10 abas', ABAS_PALETA.length, 10);
confere('ids batem com o menu', ABAS_PALETA.map((a) => a.id).join(','), idsMenu.join(','));


/*
 * A parte acima testa a FUNCAO de ordenacao -- e ela passava enquanto a tela
 * ainda errava. O cmdk ordena por pontuacao apenas DENTRO de cada grupo e
 * mantem a ordem dos grupos: com "Estruturas" num grupo anterior ao de Toldo,
 * digitar "toldo" deixava Estruturas em primeiro e o Enter abria a aba
 * errada. So o navegador pega isso -- por isso esta parte existe.
 */
console.log('');
console.log('na tela: digitar e dar Enter abre a aba certa');
const { chromium } = await import('playwright');
const nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=adesivos', { waitUntil: 'networkidle' });
await p.waitForTimeout(400);

const buscarNaTela = async (termo) => {
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(250);
  await p.keyboard.type(termo);
  await p.waitForTimeout(350);
  return p.evaluate(() =>
    [...document.querySelectorAll('[cmdk-item]')].map((e) => e.innerText.split(String.fromCharCode(10))[0].trim()));
};

for (const [termo, esperado] of [['toldo', 'Toldo'], ['laser', 'Laser'], ['cavalete', 'Cavaletes'], ['grafica', 'Gráfica']]) {
  const itens = await buscarNaTela(termo);
  confere('"' + termo + '" primeiro da lista', itens[0], esperado);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
}

await buscarNaTela('toldo');
await p.keyboard.press('Enter');
await p.waitForTimeout(900);
const ativos = await p.evaluate(() =>
  [...document.querySelectorAll('button[aria-pressed="true"]')].map((e) => e.innerText.split(String.fromCharCode(10))[0]));
confere('Enter em "toldo" abre o Toldo', ativos.includes('Toldo'), true);

await buscarNaTela('maquininha');
await p.keyboard.press('Enter');
await p.waitForTimeout(800);
const titulo = await p.evaluate(() => document.querySelector('h2,h3')?.innerText);
confere('Enter em "maquininha" abre Cartao de credito', titulo, 'Cartão de crédito (maquininha)');
await nav.close();


console.log(ruim === 0 ? '\n== PALETA DE COMANDOS OK ==' : `\n== ${ruim} PROBLEMAS NA PALETA ==`);
process.exit(ruim === 0 ? 0 : 1);
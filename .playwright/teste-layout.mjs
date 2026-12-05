// Invariantes de layout da reforma visual de 05/12/26.
//
// O que este teste protege, e por que cada um importa:
//
// 1. O PRECO CONTINUA NA TELA ao rolar. Era o pior defeito de uso do app: o
//    painel "Orcamento" ficava no alto da coluna da direita e saia da tela
//    assim que o vendedor descia para escolher o material -- numa aba de 16
//    materiais (Laser) o numero que a tela inteira existe para mostrar ficava
//    a 900px de distancia.
//
// 2. AS ABAS NAO SOMEM ao rolar. Antes so a barra da marca era fixa; trocar
//    de produto no meio de uma lista longa exigia voltar ao topo.
//
// 3. O CHROME NAO VOLTA A ENGORDAR. Marca + abas somavam ~148px antes de
//    qualquer conteudo. O teto aqui e o que sobrou (~108px) com folga.
import { chromium } from 'playwright';

const TABS = ['adesivos', 'lona', 'placas', 'estruturas', 'letra-caixa', 'vidro', 'laser', 'dtf', 'grafica'];
const TETO_CHROME = 120; // px: marca + abas somadas, no desktop

const b = await chromium.launch();
let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(52)} ${String(obtido).padStart(10)}  esperado ${String(esperado).padStart(10)}  ${ok ? 'OK' : 'ERRO'}`);
};

// ---------------------------------------------------------------- 1) chrome
console.log('o chrome fixo cabe no orcamento de altura');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=laser', { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const h = document.querySelector('header')?.getBoundingClientRect();
    const n = document.querySelector('nav')?.getBoundingClientRect();
    return { header: Math.round(h?.height ?? 0), nav: Math.round(n?.height ?? 0), navTop: Math.round(n?.top ?? -1) };
  });
  console.log(`  marca ${m.header}px + abas ${m.nav}px = ${m.header + m.nav}px`);
  confere('soma abaixo do teto', m.header + m.nav <= TETO_CHROME, true);
  // as abas encostam na marca, sem buraco nem sobreposicao
  confere('abas comecam onde a marca termina', m.navTop, m.header);
  await p.close();
}

// ----------------------------------------------- 2) marca e abas nao somem
console.log('\napos rolar, marca e abas continuam fixas');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=laser', { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  await p.mouse.wheel(0, 1200);
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => ({
    headerTop: Math.round(document.querySelector('header').getBoundingClientRect().top),
    navTop: Math.round(document.querySelector('nav').getBoundingClientRect().top),
    rolou: Math.round(window.scrollY),
  }));
  confere('a pagina de fato rolou', m.rolou > 400, true);
  confere('marca colada no topo', m.headerTop, 0);
  confere('abas logo abaixo da marca', m.navTop, 56);
  await p.close();
}

// -------------------------------------- 3) o preco acompanha a rolagem (lg)
console.log('\no painel de orcamento acompanha a rolagem (>= 1024px)');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=laser', { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  await p.getByLabel('Largura (m)').fill('0.80');
  await p.getByLabel('Altura (m)').fill('0.50');
  await p.waitForTimeout(600);
  const precoAntes = await p.locator('.text-3xl').first().innerText();

  await p.mouse.wheel(0, 1200);
  await p.waitForTimeout(500);
  const dentro = await p.evaluate(() => {
    const el = document.querySelector('.text-3xl');
    if (!el) return { visivel: false };
    const r = el.getBoundingClientRect();
    const chrome = document.querySelector('nav').getBoundingClientRect().bottom;
    return {
      visivel: r.top >= 0 && r.bottom <= window.innerHeight,
      abaixoDoChrome: r.top >= chrome,
      texto: el.innerText,
    };
  });
  confere('o preco continua inteiro na tela', dentro.visivel, true);
  confere('nao fica escondido atras do chrome', dentro.abaixoDoChrome, true);
  confere('e e o mesmo valor de antes de rolar', dentro.texto, precoAntes);
  await p.close();
}

// ------------------------------- 4) onde o painel gruda, e onde NAO deve grudar
//
// O corte e 768px, nao 1024px: o iPad de balcao EM PE tem 768-834px, e com o
// corte em `lg` ele caia na coluna unica do celular -- o preco voltava para o
// fim da pagina justamente no aparelho em que o app mais e usado.
//
// No celular (390px) o painel NAO pode grudar: em coluna unica ele ocuparia
// metade da tela e empurraria os campos para fora.
console.log('\no painel gruda no tablet (>= 768px) e NAO gruda no celular');
for (const [largura, esperado] of [[390, 'static'], [768, 'sticky'], [820, 'sticky'], [1440, 'sticky']]) {
  const p = await b.newPage({ viewport: { width: largura, height: 900 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=laser', { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  const pos = await p.evaluate(() => {
    const el = document.querySelector('.painel-orcamento');
    return el ? getComputedStyle(el).position : 'sem painel';
  });
  confere(`posicao do painel em ${largura}px`, pos, esperado);
  await p.close();
}

/*
 * 4b) A LISTA DE MATERIAIS CONTA COLUNAS PELA LARGURA DA COLUNA, nao da
 * janela. Laser e Grafica usam `auto-fill` em vez de `sm:grid-cols-2`: com o
 * breakpoint da janela, a lista do Laser caia em 2 colunas de ~205px dentro
 * da coluna de 425px do tablet, e "Acrilico Espelhado Rose 2mm" quebrava em
 * tres linhas encostando no preco. Aqui o tablet fica em 1 coluna e o
 * desktop continua em 2 -- que e a excecao ja documentada dessas duas abas.
 */
console.log('\nas listas longas contam colunas pela largura da COLUNA');
for (const [largura, tab, esperado] of [[768, 'laser', 1], [1440, 'laser', 2], [1440, 'grafica', 2]]) {
  const p = await b.newPage({ viewport: { width: largura, height: 900 } });
  await p.goto(`http://localhost:8080/dev-preview.html?tab=${tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  const colunas = await p.evaluate(() => {
    // so a grade da LISTA DE MATERIAIS: os seletores de modo ("Como medir o
    // material") sao 2-wide de proposito e falseariam a contagem. O numero
    // de faixas que o CSS Grid de fato criou e a medida exata.
    const g = document.querySelector('[class*="auto-fill"]');
    if (!g) return 'sem grade auto-fill';
    return getComputedStyle(g).gridTemplateColumns.split(' ').length;
  });
  confere(`colunas de chip em ${tab} a ${largura}px`, colunas, esperado);
  await p.close();
}

// ------------------------------------- 5) nenhuma aba ficou com erro/quebra
console.log('\nas 9 abas abrem sem erro de console e sem rolagem lateral');
for (const tab of TABS) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const erros = [];
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`http://localhost:8080/dev-preview.html?tab=${tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(350);
  const estouro = await p.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  const ok = erros.length === 0 && estouro <= 2;
  if (!ok) ruim++;
  console.log(
    `  ${tab.padEnd(14)} erros ${String(erros.length).padStart(2)}  estouro ${String(estouro).padStart(3)}px  ${ok ? 'OK' : 'ERRO ' + erros.slice(0, 2).join(' | ')}`
  );
  await p.close();
}

// ------------------------------------------------- 6) a fonte propria carregou
console.log('\na fonte da interface e a Inter auto-hospedada');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const externas = [];
  const baixadas = [];
  p.on('request', (r) => {
    const u = r.url();
    if (/fonts\.(googleapis|gstatic)\.com/.test(u)) externas.push(u);
  });
  p.on('response', (r) => {
    if (/\.woff2?$/.test(r.url())) baixadas.push(r.url().split('/').pop());
  });
  await p.goto('http://localhost:8080/dev-preview.html?tab=adesivos', { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const fonte = await p.evaluate(() => getComputedStyle(document.body).fontFamily);
  confere('body usa Inter', /Inter/.test(fonte), true);
  // nenhuma chamada ao Google Fonts: a fonte vem do proprio bundle, entao o
  // balcao nao depende de servidor de terceiro nem vaza IP para ele
  confere('sem requisicao a servidor de fonte externo', externas.length, 0);
  /*
   * O pacote traz 7 subconjuntos (cirilico, grego, vietnamita...), mas o
   * `unicode-range` faz o navegador baixar so o latino -- 47 kB. Se este
   * numero subir, alguem tirou o unicode-range ou trocou a familia, e o
   * balcao passa a pagar download que nao usa.
   */
  confere('so um arquivo de fonte e baixado', baixadas.length, 1);
  confere('e e o subconjunto latino', /latin/.test(baixadas[0] ?? ''), true);
  await p.close();
}

console.log(ruim === 0 ? '\n== LAYOUT OK ==' : `\n== ${ruim} PROBLEMAS DE LAYOUT ==`);
await b.close();
process.exit(ruim === 0 ? 0 : 1);

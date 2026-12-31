// Agrupamento "Estruturas" (05/12/26): Fachada, Toldo, Luminoso e Cavaletes
// viraram sub-abas de uma aba so, porque o menu tinha 12 abas e a ultima
// ficava cortada.
//
// O que este teste protege:
//  1. O menu tem 10 abas (a loja "Gráfica" entrou em 31/12/26) e CABE sem rolar num desktop de 1366px -- que e o
//     problema que o agrupamento existe para resolver.
//  2. Os 4 produtos continuam alcancaveis, cada um com a propria calculadora.
//     Agrupar a UI nao pode sumir com produto.
//  3. Letra Caixa ficou FORA do grupo, de proposito (e das mais usadas).
//  4. A sombra de rolagem so aparece quando ha aba fora da tela. Uma sombra
//     fixa mentiria no desktop, onde as 10 abas cabem.
import { chromium } from 'playwright';

const b = await chromium.launch();
let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(48)} ${String(obtido).padStart(12)}  esperado ${String(esperado).padStart(12)}  ${ok ? 'OK' : 'ERRO'}`);
};
const abrir = async (w, tab) => {
  const p = await b.newPage({ viewport: { width: w, height: 1000 } });
  await p.goto(`http://localhost:8080/dev-preview.html?tab=${tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(350);
  return p;
};
const menu = (p) => p.evaluate(() => {
  const faixa = document.querySelector('.overflow-x-auto');
  return {
    nomes: [...faixa.querySelectorAll('button')].map((e) => e.innerText.trim()),
    rola: faixa.scrollWidth > faixa.clientWidth + 1,
    sombras: document.querySelectorAll('[aria-hidden].pointer-events-none.absolute').length,
  };
});

console.log('o menu encolheu e cabe no desktop');
{
  const p = await abrir(1366, 'adesivos');
  const m = await menu(p);
  confere('10 abas no menu', m.nomes.length, 10);
  confere('tem "Estruturas"', m.nomes.includes('Estruturas'), true);
  confere('Letra Caixa seguiu fora do grupo', m.nomes.includes('Letra Caixa'), true);
  confere('sumiram do menu: Fachada/Toldo/Luminoso/Cavaletes',
    ['Fachada', 'Toldo', 'Luminoso', 'Cavaletes'].some((n) => m.nomes.includes(n)), false);
  confere('cabe sem rolar em 1366px', m.rola, false);
  confere('sem sombra quando nao ha o que rolar', m.sombras, 0);
  await p.close();
}

console.log('\nno celular a faixa rola E avisa que rola');
{
  const p = await abrir(390, 'adesivos');
  const m = await menu(p);
  confere('rola em 390px', m.rola, true);
  confere('acende a sombra da direita', m.sombras >= 1, true);
  // rolando ate o fim, a sombra da direita apaga e a da esquerda acende
  await p.evaluate(() => {
    const f = document.querySelector('.overflow-x-auto');
    f.scrollLeft = f.scrollWidth;
    f.dispatchEvent(new Event('scroll'));
  });
  await p.waitForTimeout(250);
  const fim = await p.evaluate(() => {
    const lados = [...document.querySelectorAll('[aria-hidden].pointer-events-none.absolute')];
    return { esq: lados.some((e) => e.className.includes('left-0')), dir: lados.some((e) => e.className.includes('right-0')) };
  });
  confere('no fim: sombra da esquerda acesa', fim.esq, true);
  confere('no fim: sombra da direita apagada', fim.dir, false);
  await p.close();
}

console.log('\nos 4 produtos continuam alcancaveis dentro do grupo');
{
  const p = await abrir(1366, 'estruturas');
  const alvo = {
    Fachada: 'Tipo de fachada',
    Toldo: 'Tipo de toldo',
    Luminoso: 'Luminoso',
    Cavaletes: 'Cavalete',
  };
  for (const [nome, marca] of Object.entries(alvo)) {
    await p.locator('button[aria-pressed]', { hasText: new RegExp(`^${nome}$`) }).first().click();
    await p.waitForTimeout(500);
    const txt = await p.locator('body').innerText();
    confere(`${nome}: a calculadora dele aparece`, txt.includes(marca), true);
  }
  await p.close();
}

console.log('\nlink direto para a sub-aba continua funcionando');
for (const [tab, marca] of [['toldo', 'Tipo de toldo'], ['cavaletes', 'Cavalete'], ['fachada', 'Tipo de fachada']]) {
  const p = await abrir(1366, tab);
  const txt = await p.locator('body').innerText();
  confere(`?tab=${tab} abre direto no tipo certo`, txt.includes(marca), true);
  await p.close();
}

await b.close();
console.log(ruim === 0 ? '\n== MENU AGRUPADO OK ==' : `\n== ${ruim} PROBLEMAS NO MENU AGRUPADO ==`);
process.exit(ruim === 0 ? 0 : 1);

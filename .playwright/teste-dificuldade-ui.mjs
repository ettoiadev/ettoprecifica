// A dificuldade do recorte na tela (aba Adesivos).
//
// Cobre o caminho MANUAL (Adesivo Recorte Refletivo), que e o unico que da
// preco no dev-preview -- Recorte 1 Cor e 2 Cores dependem da Edge Function,
// que pede login. Nesses dois o teste confere so que a caixa aparece.
//
// O que protege:
//  1. A caixa so existe nos adesivos de RECORTE. Adesivo impresso sai da
//     maquina pronto: cobrar bancada nele seria servico que nao existe.
//  2. A bancada entra ANTES da nota fiscal (e produto, nao repasse).
//  3. Escala com a quantidade.
//  4. Trocar para um tipo sem recorte nao deixa residuo de bancada no preco.
import { chromium } from 'playwright';
import { responderPerguntasAdesivo } from './ajuda-adesivos.mjs';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1600 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=adesivos', { waitUntil: 'networkidle' });

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(50)} ${String(obtido).padStart(12)}  esperado ${String(esperado).padStart(12)}  ${ok ? 'OK' : 'ERRO'}`);
};
const preco = async () => {
  const el = p.locator('.text-3xl.font-bold').first();
  if (!(await el.count())) return 'sem preco';
  return (await el.innerText()).replace(/\s+/g, ' ').trim();
};
const chip = (n) => p.locator('button[aria-pressed]', { hasText: n }).first();
// Os rotulos aqui sao os do defaultConfig: o dev-preview nao carrega a config
// salva do vendedor (que no Etto esta renomeada).
// identificados pela DESCRICAO, que e unica: o rotulo 'Adesivo Impresso'
// e prefixo de 'Adesivo Impresso Laminado...' e casaria com os dois.
const IMPRESSO = 'Impressão só refilado';
const REFLETIVO = 'Alta visibilidade';
const temCaixa = async () => (await p.locator('text=Dificuldade do recorte').count()) > 0;

console.log('a caixa so aparece no recorte');
await chip(IMPRESSO).click();
await p.waitForTimeout(400);
confere('adesivo impresso: sem caixa', await temCaixa(), false);
await chip(REFLETIVO).click();
await p.waitForTimeout(400);
confere('refletivo: com caixa', await temCaixa(), true);

// Refletivo R$130/m2, 0,60 x 0,30 = 0,18 m2, NF 6%
console.log('\nrefletivo 0,60 x 0,30 m, 20 pecas (R$130/m2)');
await p.getByLabel('Largura (m)').fill('0.60');
await p.getByLabel('Altura (m)').fill('0.30');
// o dialogo de perguntas retem o preco ate ser respondido (ver ajuda-adesivos.mjs)
await responderPerguntasAdesivo(p);
await p.getByLabel('Quantidade').fill('20');
await p.waitForTimeout(500);
// 130 x 0,18 x 20 = 468,00 -> x 1,06 = 496,08
confere('simples (padrao): sem adicional', await preco(), 'R$ 496,08');

await chip('Complexo').click();
await p.waitForTimeout(400);
// bancada 20 x 8 min = 160 min = 2,6667 h x R$60 = R$160
// (468 + 160) x 1,06 = 665,68
confere('complexo: +R$160 de bancada, antes da NF', await preco(), 'R$ 665,68');
const comp = await p.locator('.space-y-1').first().innerText();
confere('a composicao mostra a bancada', /Recorte complexo \(8 min\/peça\):/.test(comp), true);
confere('a conta aparece na caixa', (await p.locator('text=/20 peças . 8 min/').count()) > 0, true);

await chip('Muito complexo').click();
await p.waitForTimeout(400);
// 20 x 15 min = 300 min = 5 h x 60 = R$300 -> (468+300) x 1,06 = 814,08
confere('muito complexo: +R$300', await preco(), 'R$ 814,08');

await chip('Médio').click();
await p.waitForTimeout(400);
// 20 x 3 = 60 min = 1 h x 60 = R$60 -> (468+60) x 1,06 = 559,68
confere('medio: +R$60', await preco(), 'R$ 559,68');

console.log('\nescala com a quantidade');
await chip('Complexo').click();
await p.getByLabel('Quantidade').fill('1');
await p.waitForTimeout(500);
// 130 x 0,18 = 23,40 + 8,00 = 31,40 -> x 1,06 = 33,28
confere('1 peca complexa: +R$8', await preco(), 'R$ 33,28');

console.log('\nsem nota tira a aliquota do total inteiro, bancada inclusa');
await p.getByLabel('Quantidade').fill('20');
await p.waitForTimeout(400);
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(400);
confere('sem nota: 468 + 160', await preco(), 'R$ 628,00');
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(300);

console.log('\ntrocar de tipo nao deixa residuo');
await chip(IMPRESSO).click();
await p.waitForTimeout(500);
confere('impresso nao tem caixa', await temCaixa(), false);
// 100 x 0,18 x 20 = 360 -> x 1,06 = 381,60  (sem nenhuma bancada somada)
confere('impresso cobra so o m2', await preco(), 'R$ 381,60');

console.log('\nos dois tipos do motor tambem tem a caixa');
for (const t of ['Adesivo Recorte 1 Cor', 'Adesivo Recorte 2 Cores']) {
  await chip(t).click();
  await p.waitForTimeout(700);
  confere(`${t}: com caixa`, await temCaixa(), true);
}

await b.close();
console.log(ruim === 0 ? '\n== DIFICULDADE NA TELA OK ==' : `\n== ${ruim} PROBLEMAS NA TELA ==`);
process.exit(ruim === 0 ? 0 : 1);

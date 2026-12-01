// Adesivo no verso na aba Laser (acrilico com adesivo atras).
//
// O que este teste protege: o adesivo cobre a MESMA area da peca cortada e
// entra ANTES da nota fiscal (e produto, nao repasse). Um adesivo escolhido que
// nao entrasse no preco sairia mais barato que o servico, em silencio.
//
// Conta esperada - Acrilico Colorido 3mm R$390/m2, 0,80 x 0,09 m = 0,072 m2,
// NF 9,35%:
//   sem adesivo             390 x 0,072 = 28,08  x 1,0935 = 30,71
//   + impresso  (R$90/m2)   480 x 0,072 = 34,56  x 1,0935 = 37,79
//   + laminado  (R$120/m2)  510 x 0,072 = 36,72  x 1,0935 = 40,15
import { chromium } from 'playwright';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=laser', { waitUntil: 'networkidle' });

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(44)} ${String(obtido).padStart(14)}  esperado ${String(esperado).padStart(14)}  ${ok ? 'OK' : 'ERRO'}`);
};
const preco = async () => {
  const el = p.locator('.text-3xl.font-bold').first();
  if (!(await el.count())) return 'sem preco';
  return (await el.innerText()).replace(/\s+/g, ' ').trim();
};
const chip = (nome) => p.locator('button[aria-pressed]', { hasText: nome }).first();

await p.getByLabel('Largura (m)').fill('0.80');
await p.getByLabel('Altura (m)').fill('0.09');
await p.waitForTimeout(500);

console.log('o chip anuncia o R$/m2 do adesivo');
confere('impresso comum', /R\$\s*90,00/.test(await chip('Adesivo impresso').innerText()), true);
confere('laminado branco', /R\$\s*120,00/.test(await chip('Adesivo laminado').innerText()), true);

console.log('\npreco de 0,072 m2 de Acrilico Colorido 3mm');
confere('sem adesivo (padrao ao abrir)', await preco(), 'R$ 30,71');

await chip('Adesivo impresso').click();
await p.waitForTimeout(400);
confere('+ impresso', await preco(), 'R$ 37,79');
const comp = await p.locator('.space-y-1').first().innerText();
confere('composicao separa corte e adesivo', /Corte:/.test(comp) && /Adesivo impresso \(R\$\s*90,00\/m²\)/.test(comp), true);

await chip('Adesivo laminado').click();
await p.waitForTimeout(400);
confere('+ laminado', await preco(), 'R$ 40,15');

await chip('Sem adesivo').click();
await p.waitForTimeout(400);
confere('volta para sem adesivo, sem residuo', await preco(), 'R$ 30,71');

// a quantidade multiplica a area, logo multiplica o adesivo junto
console.log('\na quantidade leva o adesivo junto');
await p.getByLabel('Quantidade').fill('3');
await chip('Adesivo impresso').click();
await p.waitForTimeout(500);
// 480 x 0,072 x 3 = 103,68 -> x 1,0935 = 113,37
confere('3 pecas com impresso', await preco(), 'R$ 113,37');

// desligar a nota tira a aliquota do total INTEIRO, adesivo incluso
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(400);
confere('sem nota: 480 x 0,072 x 3', await preco(), 'R$ 103,68');

await b.close();
console.log(ruim === 0 ? '\n== ADESIVO NO VERSO (LASER) OK ==' : `\n== ${ruim} PROBLEMAS NO ADESIVO DO LASER ==`);
process.exit(ruim === 0 ? 0 : 1);

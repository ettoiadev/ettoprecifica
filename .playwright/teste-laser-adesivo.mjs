// Adesivo no verso na aba Laser (acrilico com adesivo atras).
//
// O que este teste protege: o adesivo cobre a MESMA area da peca cortada e
// entra ANTES da nota fiscal (e produto, nao repasse). Um adesivo escolhido que
// nao entrasse no preco sairia mais barato que o servico, em silencio.
//
// Conta esperada - Acrilico Colorido 3mm R$374,99/m2 (preco alinhado ao
// concorrente direto em 07/12/26), 0,80 x 0,90 m = 0,72 m2, NF 9,35%:
//   sem adesivo              374,99 x 0,72 = 269,99  x 1,0935 = 295,24
//   + impresso  (R$90/m2)    464,99 x 0,72 = 334,79  x 1,0935 = 366,10
//   + laminado  (R$120/m2)   494,99 x 0,72 = 356,39  x 1,0935 = 389,72
//
// A area e 0,72 m2 e nao os 0,072 m2 de antes DE PROPOSITO: com o pedido
// minimo de R$60 (07/12/26), 0,072 m2 cairia no piso e este teste passaria a
// medir o piso em vez do adesivo. O piso tem teste proprio: teste-laser-minimo.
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
await p.getByLabel('Altura (m)').fill('0.90');
await p.waitForTimeout(500);

console.log('o chip anuncia o R$/m2 do adesivo');
confere('impresso comum', /R\$\s*90,00/.test(await chip('Adesivo impresso').innerText()), true);
confere('laminado branco', /R\$\s*120,00/.test(await chip('Adesivo laminado').innerText()), true);

console.log('\npreco de 0,72 m2 de Acrilico Colorido 3mm');
confere('sem adesivo (padrao ao abrir)', await preco(), 'R$ 295,24');

await chip('Adesivo impresso').click();
await p.waitForTimeout(400);
confere('+ impresso', await preco(), 'R$ 366,10');
const comp = await p.locator('.space-y-1').first().innerText();
confere('composicao separa corte e adesivo', /Corte:/.test(comp) && /Adesivo impresso \(R\$\s*90,00\/m²\)/.test(comp), true);

await chip('Adesivo laminado').click();
await p.waitForTimeout(400);
confere('+ laminado', await preco(), 'R$ 389,72');

await chip('Sem adesivo').click();
await p.waitForTimeout(400);
confere('volta para sem adesivo, sem residuo', await preco(), 'R$ 295,24');

// a quantidade multiplica a area, logo multiplica o adesivo junto
console.log('\na quantidade leva o adesivo junto');
await p.getByLabel('Quantidade').fill('3');
await chip('Adesivo impresso').click();
await p.waitForTimeout(500);
// 464,99 x 0,72 x 3 = 1.004,38 -> x 1,0935 = 1.098,29
confere('3 pecas com impresso', await preco(), 'R$ 1.098,29');

// desligar a nota tira a aliquota do total INTEIRO, adesivo incluso
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(400);
confere('sem nota: 464,99 x 0,72 x 3', await preco(), 'R$ 1.004,38');

await b.close();
console.log(ruim === 0 ? '\n== ADESIVO NO VERSO (LASER) OK ==' : `\n== ${ruim} PROBLEMAS NO ADESIVO DO LASER ==`);
process.exit(ruim === 0 ? 0 : 1);

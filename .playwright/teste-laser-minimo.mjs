// Pedido minimo na aba Laser (07/12/26, auditoria de precos pedida pelo Etto).
//
// O que este teste protege: a conta do Laser era area x R$/m2 PURA, sem piso.
// Uma peca de 10x10cm em acrilico saia por R$4,16 com nota - nao paga ligar a
// maquina nem o atendimento no balcao, e e justamente nesta aba que cai o
// pedido pequeno de cliente final. O concorrente direto (Infinity Place) cobra
// R$60 de minimo no acrilico, e o motor da skill ja tinha R$20 em
// `preco_minimo_projeto` - piso que se perdeu quando a aba virou preco manual
// em 30/07/26.
//
// Tres invariantes cobertos aqui, todos faceis de quebrar sem o compilador
// reclamar:
//   1. o piso e do PEDIDO, nao da peca: 5 pecas pequenas pagam UM minimo. Se
//      virasse por peca, 5 x 10x10cm sairia a R$328,05 em vez de R$65,61.
//   2. o piso incide sobre o valor SEM nota, para o desconto de "sem nota"
//      continuar sendo exatamente a aliquota (R$60,00 -> R$65,61 = 9,35%).
//   3. o adesivo no verso CONTA para atingir o piso, porque e produto. O
//      deslocamento NAO contaria, porque e repasse - esse caso nao da para
//      cobrir aqui, porque exige consulta de CEP real na interface.
//
// Precos usados (alinhados ao concorrente em 07/12/26): Acrilico Colorido 3mm
// R$374,99/m2 (o primeiro da lista, selecionado ao abrir) e MDF 3mm R$95,90/m2.
import { chromium } from 'playwright';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=laser', { waitUntil: 'networkidle' });

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(46)} ${String(obtido).padStart(13)}  esperado ${String(esperado).padStart(13)}  ${ok ? 'OK' : 'ERRO'}`);
};
const preco = async () => {
  const el = p.locator('.text-3xl.font-bold').first();
  if (!(await el.count())) return 'sem preco';
  return (await el.innerText()).replace(/\s+/g, ' ').trim();
};
const chip = (nome) => p.locator('button[aria-pressed]', { hasText: nome }).first();
const temLinhaPiso = async () => {
  const bloco = p.locator('.space-y-1').first();
  if (!(await bloco.count())) return false;
  return /Pedido mínimo aplicado/.test(await bloco.innerText());
};
const medir = async (w, h, qtd = '1') => {
  await p.getByLabel('Largura (m)').fill(w);
  await p.getByLabel('Altura (m)').fill(h);
  await p.getByLabel('Quantidade').fill(qtd);
  await p.waitForTimeout(450);
};

console.log('peca pequena cai no piso em vez de sair quase de graca');
await medir('0.10', '0.10');
// 374,99 x 0,01 = R$3,75 de material; sem piso, R$4,10 com nota
confere('10x10cm (bruto R$3,75)', await preco(), 'R$ 65,61');
confere('a tela avisa que o piso foi aplicado', await temLinhaPiso(), true);

console.log('\no piso e do PEDIDO, nao da peca');
await medir('0.10', '0.10', '5');
// 0,05 m2 = R$18,75 de material. Por peca seriam 5 x R$65,61 = R$328,05.
confere('5 x 10x10cm (bruto R$18,75)', await preco(), 'R$ 65,61');

console.log('\npeca grande nao e afetada: o piso nao vira valor fixo');
await medir('1.00', '1.00');
// 374,99 x 1,0 = 374,99 -> x 1,0935 = 410,05
confere('1,00 x 1,00 m', await preco(), 'R$ 410,05');
confere('sem linha de piso', await temLinhaPiso(), false);

console.log('\nlimite exato do piso (R$60 / R$374,99 = 0,16 m2)');
await medir('0.40', '0.40');
// 0,16 m2 x 374,99 = R$59,9984 - um centavo e meio ABAIXO do piso
confere('40x40cm (bruto R$59,9984)', await preco(), 'R$ 65,61');
confere('piso aplicado no limite', await temLinhaPiso(), true);
await medir('0.41', '0.40');
// 0,164 m2 x 374,99 = R$61,4984 -> x 1,0935 = 67,25
confere('41x40cm (bruto R$61,50) passa do piso', await preco(), 'R$ 67,25');
confere('sem linha de piso', await temLinhaPiso(), false);

console.log('\no piso incide sobre o valor SEM nota (desconto = aliquota exata)');
await medir('0.10', '0.10');
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(400);
confere('10x10cm sem nota = o piso cru', await preco(), 'R$ 60,00');
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(400);
confere('volta com nota', await preco(), 'R$ 65,61');

console.log('\no adesivo no verso conta para atingir o piso (e produto)');
await medir('0.40', '0.40');
await chip('Adesivo laminado').click();
await p.waitForTimeout(450);
// (374,99 + 120) x 0,16 = R$79,1984 -> passa do piso -> x 1,0935 = 86,60
confere('40x40cm + laminado R$120/m2', await preco(), 'R$ 86,60');
confere('adesivo tirou do piso', await temLinhaPiso(), false);
await chip('Sem adesivo').click();
await p.waitForTimeout(450);
confere('sem adesivo volta ao piso', await preco(), 'R$ 65,61');

console.log('\nmaterial barato: o piso pega area bem maior');
await chip('MDF 3mm').click();
await medir('0.50', '0.50');
// 95,90 x 0,25 = R$23,98 - meio metro quadrado de MDF ainda cai no piso
confere('MDF 3mm 50x50cm (bruto R$23,98)', await preco(), 'R$ 65,61');
confere('piso aplicado', await temLinhaPiso(), true);
await medir('0.80', '0.90');
// 95,90 x 0,72 = R$69,048 -> x 1,0935 = 75,50
confere('MDF 3mm 80x90cm (bruto R$69,05)', await preco(), 'R$ 75,50');
confere('sem linha de piso', await temLinhaPiso(), false);

await b.close();
console.log(ruim === 0 ? '\n== PEDIDO MINIMO (LASER) OK ==' : `\n== ${ruim} PROBLEMAS NO PEDIDO MINIMO DO LASER ==`);
process.exit(ruim === 0 ? 0 : 1);

// Aba Grafica (gráfica rápida impressa na Epson SureColor T3170x).
//
// O que este teste protege:
//  1. As DUAS unidades de cobranca nao se misturam: formato pronto e por FOLHA,
//     medida livre e por M2. Trocar de modo nao pode levar o preco do outro.
//  2. A dobra tecnica so existe na prancha de projeto - cobrar dobra num A4
//     seria servico que nao existe.
//  3. O aviso de largura aparece quando os DOIS lados passam de 0,61 m (nem
//     girando o arquivo a peca sai da maquina), e NAO trava o preco.
//  4. A tabela por folha e a tabela por m2 sao coerentes: a A1 colorida (R$14 a
//     folha) bate com os R$28/m2 do sulfite na area da A1 (0,4995 m2 = R$13,99).
//
// Contas esperadas (NF 9,35%, piso de pedido = 0 no padrao):
//   A4 sulfite R$2,50 x 1        = 2,50  x 1,0935 = 2,73
//   A4 sulfite R$2,50 x 10       = 25,00 x 1,0935 = 27,34
//   Plotagem A1 colorida R$14    = 14,00 x 1,0935 = 15,31
//   A1 colorida + dobra R$1,50   = 15,50 x 1,0935 = 16,95
//   A1 colorida + dobra x 4      = 62,00 x 1,0935 = 67,80  (sem nota: 62,00)
//   Sulfite 90g R$28/m2, 0,60x1,00 = 16,80 x 1,0935 = 18,37
//   Foto glossy R$75/m2, 0,60x1,00 = 45,00 x 1,0935 = 49,21
//   Sulfite 90g, 0,80x0,90 (fora da largura) = 20,16 x 1,0935 = 22,04
import { chromium } from 'playwright';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1400 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=grafica', { waitUntil: 'networkidle' });

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(46)} ${String(obtido).padStart(14)}  esperado ${String(esperado).padStart(14)}  ${ok ? 'OK' : 'ERRO'}`);
};
const preco = async () => {
  const el = p.locator('.text-3xl.font-bold').first();
  if (!(await el.count())) return 'sem preco';
  return (await el.innerText()).replace(/\s+/g, ' ').trim();
};
const chip = (nome) => p.locator('button[aria-pressed]', { hasText: nome }).first();
const temTexto = async (t) => (await p.locator(`text=${t}`).count()) > 0;

console.log('modo POR FOLHA (padrao ao abrir)');
confere('A4 sulfite, 1 folha', await preco(), 'R$ 2,73');
confere('o chip anuncia /folha', /R\$\s*2,50/.test(await chip('Impressão A4 — sulfite 90g').innerText()), true);
confere('dobra tecnica NAO aparece no A4', await temTexto('Dobra técnica ABNT'), false);

await p.getByLabel('Quantidade de folhas').fill('10');
await p.waitForTimeout(400);
confere('A4 sulfite, 10 folhas', await preco(), 'R$ 27,34');

console.log('\nprancha de projeto e dobra tecnica');
await p.getByLabel('Quantidade de folhas').fill('1');
await chip('Plotagem A1 — colorida').click();
await p.waitForTimeout(400);
confere('A1 colorida, 1 folha', await preco(), 'R$ 15,31');
confere('dobra tecnica aparece na plotagem', await temTexto('Dobra técnica ABNT'), true);

await p.locator('text=Dobra técnica ABNT').first().click();
await p.waitForTimeout(400);
confere('A1 colorida + dobra', await preco(), 'R$ 16,95');

await p.getByLabel('Quantidade de folhas').fill('4');
await p.waitForTimeout(400);
confere('A1 colorida + dobra, 4 folhas', await preco(), 'R$ 67,80');

await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(400);
confere('sem nota: (14 + 1,50) x 4', await preco(), 'R$ 62,00');
await p.locator('text=Emitir com nota fiscal').first().click();
await p.waitForTimeout(300);

// trocar para um item sem dobra tem que DESLIGAR a dobra, nao carregar o valor
await chip('Impressão A4 — sulfite 90g').click();
await p.waitForTimeout(400);
// 10,00 x 1,0935 da 10,934999... em ponto flutuante, nao 10,935 exato: o
// arredondamento cai para 10,93. Mesmo comportamento das outras abas manuais.
confere('voltar ao A4 derruba a dobra (4 x 2,50)', await preco(), 'R$ 10,93');

console.log('\nmodo POR MEDIDA (m²)');
await chip('Por medida (m²)').click();
await p.waitForTimeout(400);
confere('sem medida, sem preco', await preco(), 'sem preco');

await p.getByLabel('Largura (m)').fill('0.60');
await p.getByLabel('Altura (m)').fill('1.00');
await p.getByLabel('Quantidade').fill('1');
await p.waitForTimeout(500);
confere('sulfite 90g, 0,60 x 1,00 m', await preco(), 'R$ 18,37');
confere('sem aviso de largura em 0,60 m', await temTexto('Os dois lados passam de'), false);

await chip('Fotográfico glossy 180g').click();
await p.waitForTimeout(400);
confere('foto glossy 180g, 0,60 x 1,00 m', await preco(), 'R$ 49,21');

console.log('\nlimite de 0,61 m da maquina');
await chip('Sulfite 90g').click();
await p.getByLabel('Largura (m)').fill('0.80');
await p.getByLabel('Altura (m)').fill('0.90');
await p.waitForTimeout(500);
confere('aviso aparece quando os DOIS lados passam', await temTexto('Os dois lados passam de'), true);
confere('o aviso nao trava o preco', await preco(), 'R$ 22,04');

await p.getByLabel('Largura (m)').fill('0.60');
await p.waitForTimeout(400);
confere('um lado dentro de 0,61 m: sem aviso', await temTexto('Os dois lados passam de'), false);

console.log('\ncoerencia entre as duas tabelas');
// A1 = 0,594 x 0,841 = 0,4995 m2; a R$28/m2 da 13,99 -> a folha custa R$14
await p.getByLabel('Largura (m)').fill('0.594');
await p.getByLabel('Altura (m)').fill('0.841');
await p.waitForTimeout(500);
confere('area da A1 em sulfite ~= preco da folha A1', await preco(), 'R$ 15,30');

await b.close();
console.log(ruim === 0 ? '\n== GRAFICA RAPIDA OK ==' : `\n== ${ruim} PROBLEMAS NA ABA GRAFICA ==`);
process.exit(ruim === 0 ? 0 : 1);

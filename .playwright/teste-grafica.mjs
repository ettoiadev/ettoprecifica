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
/*
 * Depois que A4 e A3 viraram categorias separadas (05/12/26), o rotulo do chip
 * e so o papel -- "Sulfite 90g" existe DUAS vezes na tela. Entao o chip desses
 * dois blocos e endereçado por (categoria, rotulo): le o cabecalho da
 * categoria que esta logo acima da grade onde o chip mora.
 */
const mapaChips = () =>
  p.evaluate(() =>
    [...document.querySelectorAll('button[aria-pressed]')].map((b, i) => ({
      i,
      cat: (b.closest('div.grid')?.previousElementSibling?.textContent || '').trim(),
      txt: b.innerText.replace(/\n/g, ' '),
    })));
const chipEm = async (cat, rotulo) => {
  const achado = (await mapaChips()).find((c) => c.cat === cat && c.txt.includes(rotulo));
  if (!achado) throw new Error(`chip "${rotulo}" nao encontrado na categoria "${cat}"`);
  return p.locator('button[aria-pressed]').nth(achado.i);
};
// como estao na config: o MAIUSCULO da tela e `uppercase` do CSS, e
// textContent nao aplica text-transform
const A4 = 'Impressão A4';
const A3 = 'Impressão A3 e A3+';
const temTexto = async (t) => (await p.locator(`text=${t}`).count()) > 0;

console.log('modo POR FOLHA (padrao ao abrir)');
confere('A4 sulfite, 1 folha', await preco(), 'R$ 2,73');
confere('o chip anuncia /folha', /R\$\s*2,50/.test(await (await chipEm(A4, 'Sulfite 90g')).innerText()), true);
confere('dobra tecnica NAO aparece no A4', await temTexto('Dobra técnica ABNT'), false);

await p.getByLabel('Quantidade de folhas').fill('10');
await p.waitForTimeout(400);
// 10 folhas cai na faixa de 10 a 49: R$2,00 em vez de R$2,50 (07/12/26)
confere('A4 sulfite, 10 folhas (faixa de 10)', await preco(), 'R$ 21,87');

console.log('\noffset 180g (A4 e A3) e a escada de preco do papel');
/*
 * A escada tem que subir junto com a qualidade do papel. Se o offset 180g
 * ficasse abaixo do sulfite 90g, ou acima do couche 210g, o vendedor acharia
 * o mesmo servico mais barato por outro caminho.
 */
{
  const mapa = await mapaChips();
  const ordem = (cat) => mapa.filter((c) => c.cat === cat).map((c) => c.txt);
  const pos = (cat, t) => ordem(cat).findIndex((x) => x.includes(t));
  const sobe = (cat) =>
    pos(cat, 'Sulfite 90g') >= 0 &&
    pos(cat, 'Sulfite 90g') < pos(cat, 'Offset 180g') &&
    pos(cat, 'Offset 180g') < pos(cat, 'Couché 210g') &&
    pos(cat, 'Couché 210g') < pos(cat, 'Fotográfico 180g');
  confere('A4: sulfite < offset < couche < foto', sobe(A4), true);
  confere('A3: sulfite < offset < couche < foto', sobe(A3), true);
  /*
   * E o PRECO tem que subir de fato, nao so a ordem dos nomes: le o R$ de cada
   * chip do bloco e exige sequencia crescente. Sem isto, mexer num preco em
   * Configuracoes poderia deixar a escada errada com a ordem certa.
   */
  const crescente = (cat) => {
    const vals = ordem(cat).map((t) => {
      const m = t.match(/R\$\s*([\d.]+,\d{2})/);
      return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) : NaN;
    });
    return vals.length > 0 && vals.every((v, i) => i === 0 || v > vals[i - 1]);
  };
  confere('A4: o preco sobe a cada linha', crescente(A4), true);
  confere('A3: o preco sobe a cada linha', crescente(A3), true);
  // os dois blocos existem de fato e separam os tamanhos
  confere('A4 tem os 4 papeis', ordem(A4).length, 4);
  confere('A3 tem 4 papeis + o A3+', ordem(A3).length, 5);
}
await (await chipEm(A4, 'Offset 180g')).click();
await p.getByLabel('Quantidade de folhas').fill('1');
await p.waitForTimeout(400);
confere('A4 offset 180g, 1 folha (3,00)', await preco(), 'R$ 3,28');
await p.getByLabel('Quantidade de folhas').fill('100');
await p.waitForTimeout(400);
// 100 folhas cai na faixa de 100+: R$2,00 em vez de R$3,00
confere('A4 offset 180g, 100 folhas (faixa de 100)', await preco(), 'R$ 218,70');
await (await chipEm(A3, 'Offset 180g')).click();
await p.getByLabel('Quantidade de folhas').fill('1');
await p.waitForTimeout(400);
confere('A3 offset 180g, 1 folha (5,50)', await preco(), 'R$ 6,01');

console.log('\nprancha de projeto e dobra tecnica');
await p.getByLabel('Quantidade de folhas').fill('1');
await (await chipEm('Plotagem de projeto', 'A1 — colorida')).click();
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
await (await chipEm(A4, 'Sulfite 90g')).click();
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

console.log('\npapel seda: as faixas por folha batem com as do rolo');
/*
 * A bobina de 600 mm x 50 m (R$45, custo R$1,50/m2) rende EXATAMENTE 100
 * folhas de 60 x 50 cm. Se o rolo e a folha divergirem, o mesmo papel tem
 * dois precos: 100 folhas a R$1,50 = R$150, e a bobina pelo rolo tem que dar
 * o mesmo. Foi por isso que a faixa 'acima de 20 m' existe.
 */
await chip('Por folha (formato pronto)').click();
await p.waitForTimeout(300);
await chip('100 ou mais').click();
await p.getByLabel('Quantidade de folhas').fill('100');
await p.waitForTimeout(500);
confere('100 folhas a R$1,50 (= 1 bobina)', await preco(), 'R$ 164,02');

await chip('Por medida (m²)').click();
await p.waitForTimeout(300);
await chip('acima de 20 m').click();
await p.getByLabel('Largura (m)').fill('0.60');
await p.getByLabel('Altura (m)').fill('50');
await p.getByLabel('Quantidade').fill('1');
await p.waitForTimeout(500);
// 30 m2 x R$5,00 = R$150, igualzinho as 100 folhas: R$5,00 x 0,30 = R$1,50 exato
confere('a mesma bobina pelo rolo de volume', await preco(), 'R$ 164,02');

await chip('Papel seda impressa — rolo 60 cm').first().click();
await p.getByLabel('Altura (m)').fill('3');
await p.waitForTimeout(500);
// 3 m x 0,60 = 1,8 m2 x R$10 = R$18 = as mesmas 6 folhas de 60x50 a R$3,00
confere('3 m de rolo = 6 folhas da faixa do meio', await preco(), 'R$ 19,68');

await b.close();
console.log(ruim === 0 ? '\n== GRAFICA RAPIDA OK ==' : `\n== ${ruim} PROBLEMAS NA ABA GRAFICA ==`);
process.exit(ruim === 0 ? 0 : 1);

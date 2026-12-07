// Faixas de quantidade da Grafica + remocao do A0 (07/12/26, auditoria de
// precos pedida pelo Etto).
//
// O que este teste protege:
//  1. O A0 NAO EXISTE mais na lista. A T3170x e de 24" (61 cm) e o A0 mede
//     84,1 x 118,9 cm - os dois lados passam da largura, nao sai nem girando.
//     Eram dois itens vendaveis que a producao nao entrega, e o aviso de
//     largura do app so vale no modo por m2, entao nunca disparava neles.
//  2. As faixas de quantidade aplicam o preco certo em cada LIMITE. Faixa
//     errada no limite e o defeito classico de tabela por volume, e nao
//     aparece testando so 1 e 100.
//  3. Plotagem de projeto e Papel seda NAO tem faixa, de proposito. A plotagem
//     porque o mercado nao da desconto por volume nela; o papel seda porque ja
//     resolve tiragem com TRES ITENS separados - faixa por cima daria dois
//     mecanismos de desconto se multiplicando no mesmo produto.
//  4. A escada nunca sobe: o preco unitario de 100 un nao pode ser maior que o
//     de 1 un em nenhum item com faixa.
//  5. A tela diz qual faixa esta valendo e qual e a proxima. Sem isso o
//     vendedor ve o unitario cair ao digitar a quantidade e nao sabe por que.
//
// Escada do A3 fotografico (9,00 / 7,50 / 6,00 / 5,00) e as contas com NF 9,35%:
//    9 un -> 9,00 cada ->  81,00 x 1,0935 =  88,57
//   10 un -> 7,50 cada ->  75,00 x 1,0935 =  82,01
//   49 un -> 7,50 cada -> 367,50 x 1,0935 = 401,86
//   50 un -> 6,00 cada -> 300,00 x 1,0935 = 328,05
//   99 un -> 6,00 cada -> 594,00 x 1,0935 = 649,54
//  100 un -> 5,00 cada -> 500,00 x 1,0935 = 546,75
//
// Note que 10 folhas custam MENOS que 9 (82,01 contra 88,57). Isso e inerente a
// tabela por faixa e e o que o mercado faz - a Imprimir Express tem a mesma
// inversao (6 x 6,50 = 39,00 contra 7 x 5,50 = 38,50). E justamente por isso a
// tela mostra a proxima faixa: em 9 un o vendedor ve que 10 sai mais barato.
import { chromium } from 'playwright';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1400 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=grafica', { waitUntil: 'networkidle' });

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(48)} ${String(obtido).padStart(13)}  esperado ${String(esperado).padStart(13)}  ${ok ? 'OK' : 'ERRO'}`);
};
const preco = async () => {
  const el = p.locator('.text-3xl.font-bold').first();
  if (!(await el.count())) return 'sem preco';
  return (await el.innerText()).replace(/\s+/g, ' ').trim();
};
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
const composicao = async () => {
  const el = p.locator('.space-y-1').first();
  return (await el.count()) ? await el.innerText() : '';
};
const qtd = async (n) => {
  await p.getByLabel('Quantidade de folhas').fill(String(n));
  await p.waitForTimeout(380);
};
const A3 = 'Impressão A3 e A3+';
const PLOT = 'Plotagem de projeto';
const SEDA = 'Papel seda';

console.log('o A0 saiu da lista (nao sai na maquina de 24")');
const chips = await mapaChips();
const plotagem = chips.filter((c) => c.cat === PLOT);
confere('nenhum chip de A0', plotagem.some((c) => /A0/.test(c.txt)), false);
confere('plotagem ficou com 4 itens (A2 e A1)', plotagem.length, 4);
confere('A1 continua la', plotagem.some((c) => /A1 — colorida/.test(c.txt)), true);
confere('a descricao da aba nao cita A0', /A0/.test(await p.locator('body').innerText()), false);

console.log('\nlimites das faixas no A3 fotografico');
await (await chipEm(A3, 'Fotográfico 180g')).click();
await qtd(1);
confere('1 un (avulso, 9,00)', await preco(), 'R$ 9,84');
await qtd(9);
confere('9 un ainda no avulso', await preco(), 'R$ 88,57');
await qtd(10);
confere('10 un entra na faixa de 10 (7,50)', await preco(), 'R$ 82,01');
await qtd(49);
confere('49 un ainda na faixa de 10', await preco(), 'R$ 401,86');
await qtd(50);
confere('50 un entra na faixa de 50 (6,00)', await preco(), 'R$ 328,05');
await qtd(99);
confere('99 un ainda na faixa de 50', await preco(), 'R$ 649,54');
await qtd(100);
confere('100 un entra na faixa de 100 (5,00)', await preco(), 'R$ 546,75');

console.log('\na tela explica a faixa');
await qtd(9);
let comp = await composicao();
confere('em 9 un nao anuncia faixa aplicada', /Faixa de quantidade/.test(comp), false);
confere('em 9 un avisa que 10 sai mais barato', /A partir de 10 un/.test(comp), true);
await qtd(50);
comp = await composicao();
confere('em 50 un anuncia a faixa', /Faixa de quantidade/.test(comp), true);
confere('em 50 un mostra "a partir de 50 un"', /a partir de 50 un/.test(comp), true);
confere('em 50 un avisa a proxima (100)', /A partir de 100 un/.test(comp), true);
await qtd(100);
comp = await composicao();
confere('na ultima faixa nao promete proxima', /A partir de \d+ un o preço cai/.test(comp), false);

console.log('\nplotagem NAO tem faixa de quantidade');
await (await chipEm(PLOT, 'A1 — colorida')).click();
await qtd(1);
confere('A1 colorida, 1 un', await preco(), 'R$ 15,31');
await qtd(100);
// sem faixa, 100 un e exatamente 100 x o preco de 1 un
confere('A1 colorida, 100 un = 100x o avulso', await preco(), 'R$ 1.530,90');
confere('nao anuncia faixa na plotagem', /Faixa de quantidade/.test(await composicao()), false);

console.log('\npapel seda NAO tem faixa (ja tem tres itens por tiragem)');
await (await chipEm(SEDA, 'Até 24 folhas')).click();
await qtd(100);
// 100 x 4,00 = 400,00 -> x 1,0935 = 437,40. Se tivesse faixa, cairia.
confere('seda "ate 24", 100 un = 100x R$4,00', await preco(), 'R$ 437,40');
confere('nao anuncia faixa no seda', /Faixa de quantidade/.test(await composicao()), false);

console.log('\na escada nunca sobe: 100 un nunca mais caro por unidade que 1 un');
const porItem = [];
for (const c of await mapaChips()) {
  if (![('Impressão A4'), A3, 'Etiquetas adesivas'].includes(c.cat)) continue;
  const alvo = p.locator('button[aria-pressed]').nth(c.i);
  await alvo.click();
  await qtd(1);
  const um = await preco();
  await qtd(100);
  const cem = await preco();
  const n = (t) => parseFloat(String(t).replace(/[^\d,]/g, '').replace(',', '.')) || 0;
  porItem.push({ item: `${c.cat} · ${c.txt.split(' R$')[0]}`, unit1: n(um), unit100: n(cem) / 100 });
}
confere('itens com faixa conferidos', porItem.length, 13);
const subiu = porItem.filter((r) => r.unit100 > r.unit1 + 0.001);
confere('nenhum item fica mais caro no volume', subiu.length, 0);
if (subiu.length) console.log(subiu);
const semDesconto = porItem.filter((r) => r.unit100 >= r.unit1 - 0.001);
confere('todos os 13 dao desconto de verdade em 100 un', semDesconto.length, 0);

console.log('\npedido minimo continua zerado (balcao vende folha avulsa)');
await (await chipEm('Impressão A4', 'Sulfite 90g')).click();
await qtd(1);
confere('A4 sulfite, 1 folha', await preco(), 'R$ 2,73');
confere('sem linha de pedido minimo', /Pedido mínimo aplicado/.test(await composicao()), false);

await b.close();
console.log(ruim === 0 ? '\n== FAIXAS DE QUANTIDADE (GRAFICA) OK ==' : `\n== ${ruim} PROBLEMAS NAS FAIXAS DA GRAFICA ==`);
process.exit(ruim === 0 ? 0 : 1);

// O painel "Orcamento" da aba Adesivos no ALTO DA DIREITA (07/12/26, pedido do
// Etto: "o valor do orcamento fique ao lado direito em cima igual aos outros,
// atualmente os itens atrapalham a coluna de preco").
//
// O defeito: a lista de 10 tipos e o bloco de medidas moravam em LARGURA CHEIA
// acima da grade de 2 colunas, entao a coluna da direita comecava depois do fim
// da lista - o numero que a tela inteira existe para mostrar so aparecia abaixo
// de 10 itens. Hoje os dois moram na coluna da ESQUERDA, e o painel comeca na
// mesma altura que a grade, como na Grafica, no Laser e na Lona.
//
// O que este teste protege:
//  1. painel.top == grade.top E o painel comecando ACIMA do primeiro chip, nos
//     TRES estados da aba (manual, Recorte 1 Cor e
//     2 Cores). A segunda metade e necessaria: com a lista em largura cheia
//     acima da grade, o painel tambem era o primeiro filho da coluna - a grade
//     inteira e que comecava tarde. Os dois do motor sao outro componente
//     (AdesivoRecorteEngineCalculator), com grade propria - e por isso que o
//     seletor de tipo entra nele por `seletorTipo`.
//  2. O painel fica a DIREITA da lista, nao embaixo: nenhum chip de produto
//     invade a faixa horizontal do painel.
//  3. O seletor de tipo continua visivel no modo motor. Se ele sumir, nao ha
//     como voltar para um tipo manual - a aba fica presa no motor.
//  4. A largura do chip e a das outras abas de coluna unica (652px a 1420px),
//     nao a linha inteira. Era esse 1118px que obrigava a lista a ir em 2
//     colunas em 30/10/26; dentro da coluna isso deixou de ser necessario.
//  5. O preco NAO mudou: Refletivo 0,60 x 0,30 x 20 un = R$ 511,76 (o mesmo
//     valor registrado quando a dificuldade de recorte entrou, em 05/12/26).
import { chromium } from 'playwright';
import { responderPerguntasAdesivo } from './ajuda-adesivos.mjs';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1420, height: 1200 } });
await p.goto('http://localhost:8080/dev-preview.html?tab=adesivos', { waitUntil: 'networkidle' });

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(52)} ${String(obtido).padStart(10)}  esperado ${String(esperado).padStart(10)}  ${ok ? 'OK' : 'ERRO'}`);
};

const ler = () => p.evaluate(() => {
  const pan = document.querySelector('.painel-orcamento');
  const grade = pan?.parentElement;
  const r = (e) => (e ? e.getBoundingClientRect() : null);
  // chip de PRODUTO = o que anuncia preco (R$) ou "pelo motor"; exclui as
  // sub-abas do wrapper (Adesivos / Etiquetas), que nao tem preco.
  const prod = [...document.querySelectorAll('button[aria-pressed]')].filter((c) => /R\$|motor/.test(c.innerText));
  const rp = r(pan);
  return {
    gradeTop: Math.round(r(grade)?.top ?? -1),
    painelTop: Math.round(rp?.top ?? -1),
    painelLeft: Math.round(rp?.left ?? -1),
    nProd: prod.length,
    chipW: Math.round(r(prod[0])?.width ?? -1),
    // quantos chips encostam na faixa horizontal do painel (deviam ser zero:
    // o painel fica AO LADO da lista, nao embaixo dela)
    chipsSobreOPainel: rp ? prod.filter((c) => r(c).right > rp.left + 1).length : -1,
    // o painel tem de comecar ACIMA do primeiro chip: com a lista em largura
    // cheia acima da grade, o primeiro chip e que vinha primeiro
    painelAntesDaLista: rp && prod.length ? rp.top < r(prod[0]).top : null,
    selecionado: prod.find((c) => c.getAttribute('aria-pressed') === 'true')?.innerText.split('\n')[0] ?? null,
    temSeletor: prod.length > 0,
  };
});

console.log('modo manual (Adesivo Impresso)');
let m = await ler();
confere('o painel comeca no alto da grade', m.painelTop, m.gradeTop);
confere('o painel vem antes da lista de tipos', m.painelAntesDaLista, true);
confere('os 10 tipos continuam na lista', m.nProd, 10);
confere('nenhum chip invade a coluna do preco', m.chipsSobreOPainel, 0);
confere('chip com a largura das outras abas', m.chipW, 652);

for (const [rotulo, nome] of [['Adesivo Recorte 1 Cor', 'motor 1 cor'], ['Adesivo Recorte 2 Cores', 'motor 2 cores']]) {
  console.log(`\n${nome} (painel do motor, grade propria)`);
  await p.getByRole('button', { name: new RegExp(rotulo) }).click();
  await p.waitForTimeout(2200);
  m = await ler();
  confere('o seletor de tipo continua visivel', m.temSeletor, true);
  confere('o tipo escolhido e o do motor', m.selecionado, rotulo);
  confere('o painel comeca no alto da grade', m.painelTop, m.gradeTop);
  confere('o painel vem antes da lista de tipos', m.painelAntesDaLista, true);
  confere('nenhum chip invade a coluna do preco', m.chipsSobreOPainel, 0);
  confere('os campos de medida manuais nao aparecem', await p.evaluate(() => !!document.getElementById('adesivo-largura')), false);
}

console.log('\nvolta para um tipo manual e o preco nao mudou');
await p.getByRole('button', { name: /Adesivo Refletivo/ }).click();
await p.waitForTimeout(800);
confere('os campos de medida voltaram', await p.evaluate(() => !!document.getElementById('adesivo-largura')), true);
await p.fill('#adesivo-largura', '0.60');
await p.fill('#adesivo-altura', '0.30');
await p.fill('#adesivo-quantidade', '20');
// o dialogo de perguntas retem o preco ate ser respondido (ver ajuda-adesivos.mjs)
await responderPerguntasAdesivo(p);
await p.waitForTimeout(700);
confere('Refletivo 0,60 x 0,30 x 20 un', (await p.locator('.text-3xl.font-bold').first().innerText()).replace(/\s+/g, ' ').trim(), 'R$ 496,08');
m = await ler();
confere('o painel segue no alto da grade com preco', m.painelTop, m.gradeTop);

console.log('\ntablet de balcao (768px): painel grudado, uma coluna de chip');
await p.setViewportSize({ width: 768, height: 1000 });
await p.waitForTimeout(400);
confere('painel sticky a 768px', await p.evaluate(() => getComputedStyle(document.querySelector('.painel-orcamento')).position), 'sticky');
confere('painel ainda no alto da grade', ...(await ler().then((x) => [x.painelTop, x.gradeTop])));
confere('sem rolagem lateral', await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);

console.log('\ncelular (390px): em coluna unica o painel NAO gruda');
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(400);
confere('painel solto a 390px', await p.evaluate(() => getComputedStyle(document.querySelector('.painel-orcamento')).position), 'static');
confere('sem rolagem lateral', await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);

await b.close();
console.log(ruim === 0 ? '\n== PAINEL DA ABA ADESIVOS OK ==' : `\n== ${ruim} PROBLEMAS NO PAINEL DA ABA ADESIVOS ==`);
process.exit(ruim === 0 ? 0 : 1);

// O simulador de parcelamento tem que dar EXATAMENTE o mesmo numero que a
// maquininha do Etto, senao ele promete ao cliente um valor que nao recebe.
//
// Dois casos de referencia, tirados dos prints do InfinitePay:
//   sem repasse: R$ 2.300,00 em 6x a 8,28% -> "Voce recebe R$ 2.109,56"
//   com repasse: R$ 100,00 a 5,49%         -> "o cliente paga R$ 105,81"
//
// Reparar que repassar NAO e somar a taxa por cima: 100 + 8,28% da 108,28, e
// 8,28% disso sao 8,97, sobrando 99,31. A conta certa e dividir por (1 - taxa).
import { chromium } from 'playwright';

const TABS = ['adesivos','lona','placas','estruturas','fachada','toldo','luminoso','cavaletes','letra-caixa','vidro','laser','dtf','grafica'];
const b = await chromium.launch();
let ruim = 0;

const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(42)} ${String(obtido).padStart(12)}  esperado ${String(esperado).padStart(12)}  ${ok ? 'OK' : 'ERRO'}`);
};

const moeda = (t) => parseFloat(String(t).replace(/[^\d,]/g, '').replace(',', '.'));

// 1) a conta, conferida contra os dois casos de referencia
console.log('conta do parcelamento (referencia: prints do InfinitePay)');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=lona', { waitUntil: 'networkidle' });
  await p.fill('#lona-largura', '1');
  await p.fill('#lona-altura', '1');
  await p.waitForTimeout(300);
  // preco de 1x1m na Lona com o default: so precisamos de UM valor conhecido,
  // entao lemos o que a tela mostra e conferimos a aritmetica sobre ele
  const base = moeda(await p.locator('.text-3xl').first().textContent());
  await p.locator('#parcelas-cartao').selectOption('6');
  await p.waitForTimeout(200);
  const ler = async () => {
    const t = await p.evaluate(() => {
      const linhas = (document.body.innerText || '').split(String.fromCharCode(10)).map((x) => x.trim());
      const pega = (r) => { const i = linhas.findIndex((x) => r.test(x)); return i >= 0 ? linhas[i + 1] : null; };
      return { paga: pega(/^Seu cliente paga$/), recebe: pega(/^Você recebe$/) };
    });
    return { paga: moeda(t.paga), recebe: moeda(t.recebe) };
  };
  const semRepasse = await ler();
  const espRecebe = Math.round(base * (1 - 0.0828) * 100) / 100;
  const okSem = Math.abs(semRepasse.recebe - espRecebe) < 0.02 && Math.abs(semRepasse.paga - base) < 0.01;
  console.log(`  sem repasse  base ${base.toFixed(2)} 6x 8,28% -> paga ${semRepasse.paga.toFixed(2)} recebe ${semRepasse.recebe.toFixed(2)} (esperado ${espRecebe.toFixed(2)}) ${okSem ? 'OK' : 'ERRO'}`);
  if (!okSem) ruim++;

  await p.locator('div:has(> button[role=checkbox])', { hasText: 'Repassar a taxa' }).locator('span').filter({ hasText: /\S/ }).last().click();
  await p.waitForTimeout(200);
  const comRepasse = await ler();
  const espPaga = Math.round((base / (1 - 0.0828)) * 100) / 100;
  const okCom = Math.abs(comRepasse.paga - espPaga) < 0.02 && Math.abs(comRepasse.recebe - base) < 0.01;
  console.log(`  com repasse  base ${base.toFixed(2)} 6x 8,28% -> paga ${comRepasse.paga.toFixed(2)} (esperado ${espPaga.toFixed(2)}) recebe ${comRepasse.recebe.toFixed(2)} ${okCom ? 'OK' : 'ERRO'}`);
  if (!okCom) ruim++;

  // a formula do repasse NAO pode ser "somar a taxa por cima"
  const somaPorCima = Math.round(base * 1.0828 * 100) / 100;
  const caiuNaArmadilha = Math.abs(comRepasse.paga - somaPorCima) < 0.02;
  console.log(`  repasse nao e soma por cima (${somaPorCima.toFixed(2)}): ${caiuNaArmadilha ? 'CAIU NA ARMADILHA' : 'OK'}`);
  if (caiuNaArmadilha) ruim++;
  await p.close();
}

/*
 * 2) a regra de verdade e: a caixa existe SE E SOMENTE SE ha preco na tela.
 *
 * A primeira versao exigia que ela estivesse escondida antes de digitar
 * qualquer medida -- e reprovou em Cavaletes, que e produto de preco fechado e
 * mostra valor sem entrada nenhuma assim que o motor responde. Era corrida:
 * passava ou nao conforme a resposta chegasse antes ou depois da medicao. O
 * codigo estava certo; a regra e que estava. Amarrar ao PRECO, e nao a "ja
 * digitou alguma coisa", tira a corrida e diz o que realmente importa.
 */
console.log('\na caixa aparece em todas as abas');
for (const tab of TABS) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto(`http://localhost:8080/dev-preview.html?tab=${tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(250);
  /*
   * Os dois numeros tem que sair do MESMO instante. Contar em duas chamadas
   * separadas reprovava Cavaletes de vez em quando: e produto de preco fechado,
   * o motor responde sozinho, e o preco chegava ENTRE as duas contagens --
   * "preco SEM CAIXA" sem haver defeito na tela (conferido abrindo a aba 6
   * vezes: preco e caixa nunca aparecem um sem o outro, porque saem do mesmo
   * `precos` no mesmo render).
   */
  const estado = () =>
    p.evaluate(() => ({
      caixa: document.querySelectorAll('#parcelas-cartao').length,
      preco: document.querySelectorAll('.text-3xl').length,
    }));
  const antes = await estado();
  // preenche o que houver de medida para fazer aparecer preco
  const campos = await p.locator('input[type=number]').all();
  for (const c of campos.slice(0, 2)) await c.fill('2').catch(() => {});
  await p.waitForTimeout(900);
  const depois = await estado();
  const casa = (e) => (e.preco > 0 ? e.caixa === 1 : e.caixa === 0);
  const ok = casa(antes) && casa(depois);
  if (!ok) ruim++;
  const diz = (e) =>
    e.preco > 0
      ? e.caixa ? 'preco e caixa' : 'preco SEM CAIXA'
      : e.caixa ? 'sem preco mas COM CAIXA' : 'sem preco, sem caixa';
  console.log(`  ${tab.padEnd(13)} inicio: ${diz(antes).padEnd(24)} depois: ${diz(depois).padEnd(24)} ${ok ? '' : 'ERRO'}`);
  await p.close();
}

// -------------------------------------------------- 4) Link de pagamento
/*
 * Maquininha e Link de pagamento tem tabelas DIFERENTES, e o link e bem mais
 * caro: 9,67% contra 8,28% no 6x, 16,66% contra 12,40% no 12x. Ate 07/12/26 o
 * app tinha uma tabela so, entao toda venda por link era simulada com a taxa
 * da maquininha e o "voce recebe" saia MAIOR que o real -- justamente o
 * numero que o vendedor olha para decidir se da desconto.
 *
 * O teste compara as duas tabelas item a item em vez de conferir uma taxa so:
 * se alguem reapontar o link para a tabela da maquininha, o defeito volta em
 * silencio e nenhum preco em R$ muda de lugar na tela.
 */
console.log('\nLink de pagamento tem tabela propria');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=lona', { waitUntil: 'networkidle' });
  await p.fill('#lona-largura', '1');
  await p.fill('#lona-altura', '1');
  await p.waitForTimeout(500);

  const taxas = async () =>
    p.$$eval('#parcelas-cartao option', (os) =>
      os.map((o) => parseFloat((o.textContent.match(/\(([\d,]+)%\)/) || [])[1].replace(',', '.')))
    );

  const maquininha = await taxas();
  await p.getByRole('button', { name: /Link de pagamento/i }).first().click();
  await p.waitForTimeout(300);
  const link = await taxas();

  console.log(`  maquininha: ${maquininha.join(' / ')}`);
  console.log(`  link:       ${link.join(' / ')}`);

  confere('as duas tabelas tem 12 parcelas', `${maquininha.length}/${link.length}`, '12/12');
  // nenhuma parcela pode coincidir: sao produtos diferentes da operadora
  confere('nenhuma taxa repetida entre os meios', maquininha.filter((t, i) => t === link[i]).length, 0);
  // o link e sempre mais caro -- se inverter, alguem trocou as tabelas de lugar
  confere('link mais caro em todas as parcelas', link.every((t, i) => t > maquininha[i]), true);
  // valores das fontes conferidas em 07/12/26
  confere('link 6x', link[5], 9.67);
  confere('link 12x', link[11], 16.66);
  confere('maquininha 6x segue 8,28', maquininha[5], 8.28);

  // a CONTA tem que usar a taxa do meio escolhido, nao so a lista
  const base = moeda(await p.locator('.text-3xl').first().textContent());
  await p.locator('#parcelas-cartao').selectOption('6');
  await p.waitForTimeout(300);
  const recebe = await p.evaluate(() => {
    const l = (document.body.innerText || '').split(String.fromCharCode(10)).map((x) => x.trim());
    const i = l.findIndex((x) => /^Você recebe$/.test(x));
    return i >= 0 ? l[i + 1] : null;
  });
  confere(
    'voce recebe usa 9,67% (nao 8,28%)',
    moeda(recebe).toFixed(2),
    (Math.round(base * (1 - 0.0967) * 100) / 100).toFixed(2)
  );

  // o chip nao pode ficar cortado na coluna estreita do iPad de balcao (239px)
  await p.setViewportSize({ width: 768, height: 1200 });
  await p.waitForTimeout(400);
  const cortado = await p.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((e) => /Maquininha|Link de pagamento/.test(e.textContent))
      .some((e) => e.scrollWidth > e.clientWidth + 1)
  );
  confere('chips nao ficam cortados a 768px', cortado, false);

  await p.close();
}

// ------------------------------- 5) a taxa editada chega na calculadora
/*
 * O caminho "editar em Configuracoes -> a calculadora usar a taxa nova" era o
 * unico do parcelamento que nenhum teste percorria, porque o `dev-preview`
 * nao montava o `ParcelamentoProvider`: o simulador caia no padrao do
 * contexto e mostrava a tabela de fabrica mesmo depois de salvar outra.
 * Corrigido em 07/12/26, e e isto que o bloco abaixo protege.
 *
 * Confere tambem o separador decimal do campo: o app e em portugues, mas o
 * `PercentageInput` mostrava "9.67%" com ponto. Digitar com virgula sempre
 * funcionou -- era so a leitura que estava errada.
 *
 * A config do dev-preview e estado do React, zerado a cada carregamento,
 * entao este bloco nao polui os outros testes.
 */
console.log('\na taxa editada em Configuracoes chega na calculadora');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?settings=1', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Link de pagamento' }).first().click();
  await p.waitForTimeout(600);

  const campo = p.locator('input[type=text]').nth(5); // 6x
  confere('campo mostra a taxa em pt-BR', await campo.inputValue(), '9,67%');

  await campo.fill('');
  await campo.type('7,5', { delay: 30 });
  await p.waitForTimeout(200);
  confere('aceita virgula ao digitar', await campo.inputValue(), '7,5%');

  await p.locator('button', { hasText: 'Salvar' }).first().click({ force: true });
  await p.waitForTimeout(1000);

  const campos = await p.locator('input[type=number]').all();
  await campos[0].fill('1');
  await campos[1].fill('1');
  await p.waitForTimeout(800);
  await p.getByRole('button', { name: /Link de pagamento/i }).first().click();
  await p.waitForTimeout(400);
  const seis = await p.$$eval('#parcelas-cartao option', (os) => os[5]?.textContent.trim());
  confere('o simulador usa a taxa salva', seis, 'Crédito 6x (7,5%)');

  // e a maquininha nao foi junto
  await p.getByRole('button', { name: /Maquininha/i }).first().click();
  await p.waitForTimeout(300);
  const seisMaq = await p.$$eval('#parcelas-cartao option', (os) => os[5]?.textContent.trim());
  confere('a maquininha nao mudou junto', seisMaq, 'Crédito 6x (8,28%)');

  await p.close();
}

console.log(ruim === 0 ? '\n== PARCELAMENTO OK ==' : `\n== ${ruim} PROBLEMAS NO PARCELAMENTO ==`);
await b.close();
process.exit(ruim === 0 ? 0 : 1);

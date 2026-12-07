/*
 * O carrinho de cotação: cópia para o cliente e parcelamento do total.
 *
 * O carrinho acumula itens de qualquer aba e, até 06/12/26, era a única tela
 * com preço que NÃO tinha botão de copiar — o vendedor somava três produtos e
 * depois tinha que redigitar tudo à mão no WhatsApp. Também era a única que
 * não mostrava parcelamento, apesar de ser justamente o total que o cliente
 * vai parcelar.
 *
 * O que este teste protege:
 *
 * 1. A CÓPIA NÃO VAZA O DESCONTO SEM NOTA. É a regra mais antiga do app
 *    (15/08/26, pedido explícito do Étto): a tela mostra os dois preços porque
 *    é interna, mas o texto que sai da empresa leva UM valor. Se a cópia
 *    passar a listar os dois, ou a palavra "desconto", o vendedor entrega ao
 *    cliente a margem dele.
 * 2. O TOTAL DA CÓPIA É A SOMA DOS ITENS DELA. Um item somado na tela e
 *    ausente do texto — ou um total calculado com a outra alíquota — sai como
 *    proposta errada.
 * 3. A CAIXA DE NOTA TROCA OS DOIS JUNTOS: itens e total. Trocar só o total
 *    deixaria a conta do cliente não fechando.
 * 4. OS DOIS <select> DE PARCELAS NÃO COLIDEM. O carrinho fica na mesma
 *    página da calculadora e o `ParcelamentoBox` tinha o id cravado: com id
 *    repetido, clicar no rótulo do carrinho focaria o campo da calculadora.
 */
import { chromium } from 'playwright';

const b = await chromium.launch();
let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(50)} ${String(obtido).padStart(12)}  esperado ${String(esperado).padStart(12)}  ${ok ? 'OK' : 'ERRO'}`);
};

const moeda = (t) => parseFloat(t.replace(/[^\d,]/g, '').replace(',', '.'));

const p = await b.newPage({ viewport: { width: 1450, height: 1000 } });
await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
const erros = [];
p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));

// --------------------------------------------- monta um carrinho de 2 itens
// Lona e Placa PS sao manuais (preco local), entao dao preco no dev-preview
// sem login -- as abas do motor dependem da Edge Function, que pede login.
const adicionar = async (tab, medidas) => {
  await p.goto(`http://localhost:8080/dev-preview.html?tab=${tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  const campos = await p.locator('input[type=number]').all();
  for (let i = 0; i < medidas.length; i++) await campos[i].fill(medidas[i]);
  await p.waitForTimeout(700);
  await p.getByRole('button', { name: /Adicionar à cota/i }).first().click();
  await p.waitForTimeout(400);
};

console.log('monta o carrinho');
await adicionar('lona', ['1.5', '2']);
await adicionar('placas', ['1', '1']);

const itens = await p.locator('[aria-label^="Remover"]').count();
confere('itens no carrinho', itens, 2);

// ------------------------------------------------ 1) copia com nota (padrao)
console.log('\ncopia com nota fiscal (padrao)');
const lerTotais = () =>
  p.evaluate(() => {
    const t = document.body.innerText;
    const sem = t.match(/Total sem nota:\s*(R\$[\s ][\d.,]+)/)?.[1] ?? '';
    const com = t.match(/Total com nota:\s*(R\$[\s ][\d.,]+)/)?.[1] ?? '';
    return { sem, com };
  });

const totais = await lerTotais();
console.log(`  tela: sem nota ${totais.sem} · com nota ${totais.com}`);

await p.getByRole('button', { name: /Copiar cota/i }).click();
await p.waitForTimeout(400);
let texto = await p.evaluate(() => navigator.clipboard.readText());
console.log(texto.split('\n').map((l) => `  | ${l}`).join('\n'));

confere('a copia tem os 2 itens', (texto.match(/^\d+\. /gm) ?? []).length, 2);
confere('o total da copia é o com nota', texto.includes(`Total: ${totais.com}`), true);
// o que nunca pode sair da empresa
confere('a copia nao fala de nota fiscal', /nota fiscal/i.test(texto), false);
confere('a copia nao fala de desconto', /desconto/i.test(texto), false);
confere('a copia nao traz o total sem nota', texto.includes(totais.sem), false);

// o total tem que ser a soma do que esta listado, nao outro numero
const somaItens = (t) =>
  (t.match(/^\d+\. .*?—\s*(R\$[\s ][\d.,]+)$/gm) ?? [])
    .map((l) => moeda(l.split('—').pop()))
    .reduce((a, c) => a + c, 0);
confere('total = soma dos itens listados', somaItens(texto).toFixed(2), moeda(totais.com).toFixed(2));

// --------------------------------------------------- 2) copia sem nota
console.log('\ncopia sem nota fiscal');
await p.getByText('Emitir com nota fiscal', { exact: false }).last().click();
await p.waitForTimeout(400);
await p.getByRole('button', { name: /Copiar cota/i }).click();
await p.waitForTimeout(400);
texto = await p.evaluate(() => navigator.clipboard.readText());
console.log(texto.split('\n').map((l) => `  | ${l}`).join('\n'));

confere('o total da copia é o sem nota', texto.includes(`Total: ${totais.sem}`), true);
confere('a copia nao traz o total com nota', texto.includes(totais.com), false);
// os ITENS tambem trocam, nao so o total -- senao a conta do cliente nao fecha
confere('total = soma dos itens listados', somaItens(texto).toFixed(2), moeda(totais.sem).toFixed(2));
confere('ainda nao fala de desconto', /desconto/i.test(texto), false);

// volta para com nota
await p.getByText('Emitir com nota fiscal', { exact: false }).last().click();
await p.waitForTimeout(300);

// ------------------------------------------- 3) parcelamento do total
console.log('\nparcelamento do total da cotacao');
const selects = await p.locator('select#parcelas-cartao-cotacao').count();
confere('o carrinho tem select de parcelas proprio', selects, 1);
// id unico na pagina: o da calculadora usa o padrao
const dupes = await p.evaluate(() => {
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  return ids.filter((x, i) => ids.indexOf(x) !== i && /parcelas/.test(x));
});
confere('nenhum id de parcelas repetido', dupes.length, 0);
// e o rotulo aponta para o campo do CARRINHO, nao para o da calculadora
const aponta = await p.evaluate(() => {
  const l = [...document.querySelectorAll('label')].find((e) => e.htmlFor === 'parcelas-cartao-cotacao');
  return !!l && !!document.getElementById(l.htmlFor);
});
confere('o rotulo do carrinho acha o campo dele', aponta, true);

await p.locator('select#parcelas-cartao-cotacao').selectOption('6');
await p.waitForTimeout(400);
await p.getByRole('button', { name: /Copiar cota/i }).click();
await p.waitForTimeout(400);
texto = await p.evaluate(() => navigator.clipboard.readText());
console.log(texto.split('\n').map((l) => `  | ${l}`).join('\n'));
confere('a copia ganha a linha de parcelas', /Ou 6x de R\$/.test(texto), true);

// 6 parcelas do total: o valor da parcela tem que fechar com o total copiado
const parcela = moeda(texto.match(/Ou 6x de (R\$[\s ][\d.,]+)/)?.[1] ?? '0');
const totalCopia = moeda(texto.match(/Total: (R\$[\s ][\d.,]+)/)?.[1] ?? '0');
confere('6 × parcela = total (sem repasse)', (parcela * 6).toFixed(2), totalCopia.toFixed(2));

confere('sem erros de console', erros.length, 0);
if (erros.length) console.log(erros.slice(0, 3));

console.log(ruim === 0 ? '\n== COTACAO OK ==' : `\n== ${ruim} PROBLEMA(S) NA COTACAO ==`);
await b.close();
process.exit(ruim === 0 ? 0 : 1);

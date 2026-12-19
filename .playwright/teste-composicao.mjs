/*
 * A linha da composicao nao pode mentir sozinha.
 *
 * Em 18/12/26 um defeito real: a instalacao da aba Adesivos era devolvida como
 * numero A PARTE do que entrava na soma, entao tirar o adicional da conta
 * deixava a linha "Instalacao externa: R$ 120,00" na tela com o preco sem ela.
 * As verificacoes de PRECO pegavam; a da LINHA passava. Ou seja: a suite inteira
 * media valor e nenhuma media COERENCIA entre o que a tela diz e o que ela cobra.
 *
 * Este teste fecha essa lacuna para todos os adicionais do app: liga/desliga cada
 * um e exige que o preco varie exatamente o que a linha anuncia, com a aliquota.
 * E a unica verificacao que pega o par (linha, preco) saindo de sincronia -- o
 * defeito mais perigoso aqui, porque o orcamento sai errado sem nada na tela
 * indicar que esta errado.
 *
 * Cobre tambem Lona (laca) e DTF (Uber), que ate aqui nao tinham teste nenhum.
 */
import { chromium } from 'playwright';

const NF = 1.06; // aliquota dos manuais (Configuracoes > Pagamento > Nota fiscal)
const num = (s) => parseFloat(String(s).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));

const CASOS = [
  {
    nome: 'Lona — laca UV', tab: 'lona',
    produto: async (p) => p.locator('button').filter({ hasText: /R\$/ }).first().click(),
    medida: async (p) => {
      await p.getByLabel(/^Largura/).first().fill('2');
      await p.getByLabel(/^Altura/).first().fill('1');
    },
    alternar: async (p) => p.locator('span', { hasText: /^Laca de Prote/ }).first().click(),
    linha: /^Laca de prote\u00e7\u00e3o UV:/,
  },
  {
    nome: 'Laser — adesivo no verso', tab: 'laser',
    produto: async (p) => p.locator('button').filter({ hasText: /R\$/ }).first().click(),
    medida: async (p) => {
      await p.getByLabel(/^Largura/).first().fill('2');
      await p.getByLabel(/^Altura/).first().fill('1');
    },
    alternar: async (p) => p.locator('button').filter({ hasText: /^Adesivo impresso/ }).first().click(),
    linha: /^Adesivo impresso \(/,
  },
  {
    // o Uber do DTF ja nasce ligado: aqui o clique DESLIGA. Serve igual --
    // o que se mede e a diferenca entre os dois estados.
    nome: 'DTF — Uber', tab: 'dtf',
    produto: async (p) => p.locator('button').filter({ hasText: /R\$/ }).first().click(),
    medida: async (p) => p.locator('#metros-dtf').fill('2'),
    alternar: async (p) => p.locator('span', { hasText: /^Incluir Uber/ }).first().click(),
    linha: /^Uber \(busca\):/,
  },
  {
    nome: 'Gr\u00e1fica — dobra ABNT', tab: 'grafica',
    produto: async (p) => p.locator('button').filter({ hasText: /A1 — colorida|A1 — traço/ }).first().click(),
    medida: async (p) => p.getByLabel(/^Quantidade/).first().fill('2'),
    alternar: async (p) => p.locator('span', { hasText: /^Dobra t\u00e9cnica ABNT/ }).first().click(),
    linha: /^Dobra t\u00e9cnica \(/,
  },
  {
    nome: 'Toldo — viseira', tab: 'toldo',
    produto: async (p) => p.locator('button').filter({ hasText: /cortina/i }).first().click(),
    medida: async (p) => {
      await p.locator('#toldo-largura').fill('5');
      await p.locator('#toldo-vertical').fill('2');
    },
    alternar: async (p) => p.locator('span', { hasText: /^Acabamento viseira/ }).first().click(),
    linha: /^Viseira:/,
  },
  {
    nome: 'Toldo — solda', tab: 'toldo',
    produto: async (p) => p.locator('button').filter({ hasText: /cortina/i }).first().click(),
    medida: async (p) => {
      await p.locator('#toldo-largura').fill('5');
      await p.locator('#toldo-vertical').fill('2');
    },
    alternar: async (p) => p.locator('span', { hasText: /^Servi\u00e7o de solda|^Solda/ }).first().click(),
    linha: /^Solda \(/,
  },
];

const b = await chromium.launch();
let falhas = 0;

for (const c of CASOS) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1400 } });
  try {
    await p.goto(`http://localhost:8080/dev-preview.html?tab=${c.tab}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(400);
    await c.produto(p);
    await c.medida(p);
    await p.waitForTimeout(500);

    const antes = num(await p.locator('.text-3xl').first().textContent());
    await c.alternar(p);
    await p.waitForTimeout(500);
    const depois = num(await p.locator('.text-3xl').first().textContent());

    // a linha so existe no estado em que o adicional esta LIGADO
    const linhas = () => p.locator('div.flex.justify-between').filter({ hasText: c.linha });
    if (!(await linhas().count())) {
      await c.alternar(p);
      await p.waitForTimeout(500);
    }
    const txt = await linhas().last().textContent();
    const linha = num((txt.match(/R\$\s*[\d.,]+/g) || []).pop());

    const delta = Math.abs(depois - antes);
    const esperado = linha * NF;
    const bate = Math.abs(delta - esperado) < 0.05;
    if (!bate) falhas++;
    console.log(
      `  ${c.nome.padEnd(26)} linha ${linha.toFixed(2).padStart(9)} x NF = ${esperado.toFixed(2).padStart(9)}` +
      ` | o preco mexeu ${delta.toFixed(2).padStart(9)}  ${bate ? 'OK' : '<<< A LINHA MENTE'}`
    );
  } catch (e) {
    falhas++;
    console.log(`  ${c.nome.padEnd(26)} NAO MEDIDO: ${String(e.message).split('\n')[0]}`);
  }
  await p.close();
}

await b.close();
console.log(falhas === 0 ? '\n== COMPOSICAO OK ==' : `\n== FALHOU: ${falhas} linha(s) fora de sincronia ==`);
process.exit(falhas === 0 ? 0 : 1);

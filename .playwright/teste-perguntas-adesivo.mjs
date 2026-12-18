// Perguntas do orçamento na aba Adesivos (18/12/26, pedido do Étto: "é
// laminado? vai ter instalação externa? porque isso muda totalmente o preço da
// tabela, e reduz erros de quem está orçando").
//
// O que este teste protege:
//  1. **O preço fica RETIDO até responder.** É o pedido literal ("antes de
//     mostrar o preço abre esse popup"), e é a parte que de fato reduz erro:
//     fechar a janela no Esc não pode valer como "não" — tem de sobrar aviso e
//     botão, nunca um preço que parece pronto.
//  2. **Laminação TROCA O TIPO, não soma adicional.** O preço precisa bater com
//     o item "Adesivo Impresso Laminado" da tabela do Étto (R$150/m²), não com
//     "Impresso + alguma coisa" — senão existiriam dois caminhos para o mesmo
//     serviço, que concordam só enquanto ninguém editar um dos dois.
//  3. **A instalação entra ANTES da nota fiscal e NÃO multiplica pela
//     quantidade.** É serviço que vai na nota (ao contrário do deslocamento,
//     que é repasse) e é valor fechado por orçamento.
//  4. **Não dá para confirmar pela metade**: o botão fica desligado enquanto
//     faltar resposta, e marcar instalação sem escolher valor não passa — seria
//     somar R$ 0,00 em silêncio.
//  5. **Só pergunta laminação onde há o par na tabela.** No perfurado não
//     existe versão laminada: perguntar sem ter com o que cobrar é pior que
//     não perguntar.
//  6. **Não reabre a cada clique.** Trocar o tipo ou corrigir a medida mantém
//     as respostas à vista; apagar a medida é que começa outro orçamento.
//  7. **O Recorte 1 e 2 Cores (motor) pergunta SÓ a instalação** (18/12/26):
//     recorte não tem laminação, e o que ela seria ali já está na máscara de
//     transferência e no nível de dificuldade. A parte do motor é interceptada
//     — ver o comentário do `p.route` abaixo.
//
// Contas (1,00 × 1,00 m = 1 m², NF 6%):
//   Adesivo Impresso            100 x 1,06 = 106,00
//   Impresso Laminado           150 x 1,06 = 159,00
//   Laminado + instalação 120  (150 + 120) x 1,06 = 286,20
//   Laminado + instalação 80   (150 +  80) x 1,06 = 243,80
import { chromium } from 'playwright';

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(52)} ${String(obtido).padStart(14)}  esperado ${String(esperado).padStart(14)}  ${ok ? 'OK' : 'ERRO'}`);
};

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
const erros = [];
p.on('pageerror', (e) => erros.push(e.message.split('\n')[0]));

/*
 * O painel do MOTOR (Recorte 1 e 2 Cores) depende da Edge Function
 * `calc-adesivo-recorte`, que pede login — no dev-preview ela nao responde, e
 * sem material nao ha preco nenhum para reter. Entao a resposta DELA e
 * interceptada com numeros fixos.
 *
 * Isso nao e fingir o componente: o app **nunca recalcula** o que a skill
 * devolveu, so soma por fora. Travando a parte da skill, o que sobra medido e
 * exatamente a nossa conta — a instalacao entrando antes da NF, uma vez por
 * orcamento. A alternativa seria nao testar o caminho do motor.
 */
const MOTOR_SEM_NOTA = 200;
const MOTOR_COM_NOTA = 218.62; // 200 x 1,0931 (ALIQUOTA_NF_MOTOR)
await p.route('**/functions/v1/calc-adesivo-recorte', async (route) => {
  const body = route.request().postDataJSON() || {};
  if (body.action === 'materiais') {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ materiais: [{ nome: 'Vinil Teste 1,22m', uso: 'externo', largura_rolo_m: 1.22 }] }),
    });
  }
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      resultado: {
        produto_encontrado: 'Vinil Teste 1,22m',
        area_adesivo_m2: body.area,
        usa_mascara: !!body.mascara,
        preco_final: MOTOR_SEM_NOTA,
        preco_final_com_nota: MOTOR_COM_NOTA,
      },
    }),
  });
});

const preco = async () => {
  const el = p.locator('.text-3xl.font-bold').first();
  if (!(await el.count())) return 'sem preco';
  return (await el.innerText()).replace(/\s+/g, ' ').trim();
};
const texto = async () => (await p.locator('body').innerText()).replace(/\u00a0/g, ' ');
const dialogo = () => p.locator('[role=dialog]');
const chipDe = (nome) => dialogo().locator(`button[aria-label="${nome}"]`);
const chipValor = (v) => dialogo().locator('button[aria-pressed]', { hasText: v }).first();
const verPreco = () => dialogo().locator('button', { hasText: 'Ver preço' }).first();

const medir = async (l, a, q) => {
  await p.getByLabel('Largura (m)').fill(l);
  await p.getByLabel('Altura (m)').fill(a);
  if (q !== undefined) await p.getByLabel('Quantidade').fill(q);
};

await p.goto('http://localhost:8080/dev-preview.html?tab=adesivos', { waitUntil: 'networkidle' });
await p.waitForTimeout(700);

// ---------------------------------------- 1) abre sozinho e retém o preço
console.log('a janela abre depois da medida, e o preco fica retido');
{
  confere('sem medida, nenhuma janela', await dialogo().count(), 0);
  await medir('1.00', '1.00');
  // antes da espera de 700ms a janela ainda nao abriu
  await p.waitForTimeout(200);
  confere('nao abre no meio da digitacao', await dialogo().count(), 0);
  await p.waitForTimeout(900);
  confere('abriu depois que parou de digitar', await dialogo().count(), 1);

  const t = await texto();
  confere('pergunta a laminacao', /É laminado\?/.test(t), true);
  confere('pergunta a instalacao', /Vai ter instalação externa\?/.test(t), true);

  // nada respondido: nao da para confirmar
  confere('botao desligado sem resposta', await verPreco().isDisabled(), true);

  // so uma das duas tambem nao passa
  await chipDe('Laminado: não').click();
  confere('so a laminacao respondida nao libera', await verPreco().isDisabled(), true);

  // instalacao SIM sem escolher valor nao pode virar R$ 0,00 em silencio
  await chipDe('Instalação: sim').click();
  await p.waitForTimeout(150);
  confere('instalacao sim sem valor nao libera', await verPreco().isDisabled(), true);
  confere('mostra os 4 valores pre-fixados', await dialogo().locator('button[aria-pressed]').count(), 8);
}

// ---------------------------------------- 2) fechar no Esc nao responde por ele
console.log('\nfechar sem responder NAO vira preco');
{
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  confere('a janela fechou', await dialogo().count(), 0);
  confere('o preco continua retido', await preco(), 'sem preco');
  const t = await texto();
  confere('avisa por que esta retido', /Faltam as perguntas do orçamento/.test(t), true);
  confere('nao reabre sozinha depois do Esc', await dialogo().count(), 0);

  await p.locator('button', { hasText: 'Responder as perguntas' }).first().click();
  await p.waitForTimeout(400);
  confere('o botao reabre a janela', await dialogo().count(), 1);
}

// ---------------------------------------- 3) nao + nao = preco de tabela, intocado
console.log('\nrespondendo NAO para as duas, nada muda');
{
  await chipDe('Laminado: não').click();
  await chipDe('Instalação: não').click();
  await verPreco().click();
  await p.waitForTimeout(600);
  confere('Adesivo Impresso 1 m2 (100 x 1,06)', await preco(), 'R$ 106,00');
  const t = await texto();
  confere('o resumo registra as respostas', /laminado não · instalação não/.test(t), true);
  confere('sem caixa de instalacao na tela', /Instalação externa/.test(t), false);
}

// ---------------------------------------- 4) laminacao troca o TIPO
console.log('\nlaminacao SIM troca o tipo e o preco por m2');
{
  await p.locator('button', { hasText: 'Alterar' }).first().click();
  await p.waitForTimeout(400);
  await chipDe('Laminado: sim').click();
  await chipDe('Instalação: não').click();
  await verPreco().click();
  await p.waitForTimeout(600);

  confere('Impresso Laminado 1 m2 (150 x 1,06)', await preco(), 'R$ 159,00');
  const t = await texto();
  confere('o painel mostra R$150/m2', /R\$ 150,00/.test(t), true);
  // o chip do tipo tem de ter trocado junto, senao o preco muda sem explicacao
  const ativo = await p
    .locator('button[aria-pressed=true]', { hasText: 'Adesivo Impresso Laminado' })
    .count();
  confere('o chip do tipo laminado ficou ativo', ativo, 1);
}

// ---------------------------------------- 5) instalacao soma antes da NF
console.log('\ninstalacao: valor fechado, antes da nota, sem multiplicar');
{
  await p.locator('button', { hasText: 'Alterar' }).first().click();
  await p.waitForTimeout(400);
  await chipDe('Instalação: sim').click();
  await p.waitForTimeout(150);
  await chipValor('R$ 120,00').click();
  await verPreco().click();
  await p.waitForTimeout(600);

  confere('laminado + instalacao 120 ((150+120) x 1,06)', await preco(), 'R$ 286,20');
  const t = await texto();
  confere('a composicao traz a linha da instalacao', /Instalação externa:/.test(t), true);
  confere('a caixa de instalacao aparece na tela', /Valor fechado do serviço/.test(t), true);

  // trocar o valor pela caixa, sem reabrir a janela
  await p
    .locator('button[aria-pressed]', { hasText: 'R$ 80,00' })
    .first()
    .click();
  await p.waitForTimeout(500);
  confere('trocou para 80 sem reabrir ((150+80) x 1,06)', await preco(), 'R$ 243,80');
  confere('a janela nao reabriu', await dialogo().count(), 0);

  // a quantidade NAO multiplica a instalacao: 3 un = 3 x 150 + 80 (uma so)
  await p.getByLabel('Quantidade').fill('3');
  await p.waitForTimeout(600);
  confere('3 un: instalacao entra uma vez ((450+80) x 1,06)', await preco(), 'R$ 561,80');
  confere('a janela nao reabriu ao mudar a medida', await dialogo().count(), 0);

  // sem nota o desconto continua sendo exatamente a aliquota
  await p.locator('span', { hasText: /^Emitir com nota fiscal/ }).first().click();
  await p.waitForTimeout(500);
  confere('sem nota: 450 + 80', await preco(), 'R$ 530,00');
  await p.locator('span', { hasText: /^Emitir com nota fiscal/ }).first().click();
  await p.waitForTimeout(400);
  await p.getByLabel('Quantidade').fill('1');
  await p.waitForTimeout(500);
}

// ---------------------------------------- 6) trocar de tipo nao reabre
console.log('\ntrocar o tipo mantem as respostas');
{
  await p.locator('button[aria-pressed]', { hasText: 'Adesivo Transparente Impresso' }).first().click();
  await p.waitForTimeout(700);
  confere('nao reabriu ao trocar de tipo', await dialogo().count(), 0);
  // transparente R$120/m2 + instalacao 80 = 200 x 1,06
  confere('transparente + instalacao ((120+80) x 1,06)', await preco(), 'R$ 212,00');
}

// ---------------------------------------- 7) tipo sem par laminado
console.log('\ntipo sem versao laminada na tabela nao pergunta laminacao');
{
  await p.locator('button[aria-pressed]', { hasText: 'Adesivo Perfurado' }).first().click();
  await p.waitForTimeout(400);
  // limpar a medida = outro orcamento: as perguntas voltam
  await medir('', '');
  await p.waitForTimeout(400);
  confere('preco zerado ao limpar a medida', await preco(), 'sem preco');
  await medir('1.00', '1.00');
  await p.waitForTimeout(1100);
  confere('perguntou de novo no orcamento novo', await dialogo().count(), 1);

  const t = await texto();
  confere('NAO pergunta laminacao no perfurado', /É laminado\?/.test(t), false);
  confere('continua perguntando instalacao', /Vai ter instalação externa\?/.test(t), true);
  confere('so a instalacao ja libera o botao', await verPreco().isDisabled(), true);
  await chipDe('Instalação: não').click();
  confere('respondida a unica pergunta, libera', await verPreco().isDisabled(), false);
  await verPreco().click();
  await p.waitForTimeout(600);
  confere('perfurado 1 m2 (200 x 1,06)', await preco(), 'R$ 212,00');
  confere('resumo sem laminacao', /laminado/.test(await texto()), false);
}

// ---------------------------------------- 8) celular de balcao
/*
 * E a primeira janela modal de uma calculadora, e o aparelho onde o app mais e
 * usado e o tablet/celular de balcao: janela que nao cabe ali trava o
 * orcamento em vez de proteger.
 */
console.log('\ncelular (390px): a janela cabe e da para responder');
{
  await p.setViewportSize({ width: 390, height: 844 });
  await medir('', '');
  await p.waitForTimeout(300);
  await medir('1.00', '1.00');
  await p.waitForTimeout(1100);
  confere('a janela abriu no celular', await dialogo().count(), 1);

  const cx = await p.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    const r = d.getBoundingClientRect();
    return {
      dentro: r.left >= -1 && r.right <= window.innerWidth + 1,
      rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  confere('a janela nao passa da tela', cx.dentro, true);
  confere('sem rolagem lateral', cx.rolagem, 0);

  const btn = verPreco();
  confere('o botao esta visivel', await btn.isVisible(), true);
  await chipDe('Instalação: sim').click();
  await p.waitForTimeout(200);
  await chipValor('R$ 250,00').click();
  await btn.click();
  await p.waitForTimeout(600);
  confere('respondeu no celular (200 + 250) x 1,06', await preco(), 'R$ 477,00');
}

// ---------------------------------------- 9) Recorte 1 e 2 Cores (motor)
/*
 * Estendido em 18/12/26 a pedido do Etto: "estenda para o recorte 1 e 2 cores
 * tambem, porem adesivo recorte nao tem laminacao". Por isso aqui a janela tem
 * UMA pergunta so — o que a laminacao seria no recorte ja esta na caixa de
 * mascara de transferencia (que vai para o motor) e no nivel de dificuldade.
 *
 * Contas (motor travado em 200 / 218,62):
 *   sem instalacao            218,62
 *   instalacao 120   218,62 + 120 x 1,0931 = 349,79
 *   instalacao  80   218,62 +  80 x 1,0931 = 306,07
 *   sem nota, inst 120        200 + 120 = 320,00  (desconto 29,79)
 */
console.log('\nrecorte pelo motor: so a pergunta da instalacao');
{
  await p.setViewportSize({ width: 1440, height: 1200 });
  await p.locator('button', { hasText: /Adesivo Recorte 1 Cor/i }).first().click();
  await p.waitForTimeout(900);
  confere('material veio do motor', await p.locator('#material-rec').inputValue(), 'Vinil Teste 1,22m');

  await p.locator('#recorte-largura').fill('1.00');
  await p.locator('#recorte-altura').fill('0.50');
  await p.waitForTimeout(300);
  confere('nao abre no meio da digitacao', await dialogo().count(), 0);
  await p.waitForTimeout(1000);
  confere('abriu depois da pausa', await dialogo().count(), 1);

  const t = await texto();
  confere('NAO pergunta laminacao no recorte', /É laminado\?/.test(t), false);
  confere('pergunta a instalacao', /Vai ter instalação externa\?/.test(t), true);
  confere('o texto fala em UMA pergunta', /Uma pergunta que muda/.test(t), true);
  confere('o preco fica retido', await preco(), 'sem preco');
  confere('com aviso de retido', /instalação externa não está na tabela/.test(t), true);

  // Esc nao responde por ele
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  confere('Esc fecha sem responder', await dialogo().count(), 0);
  confere('e o preco continua retido', await preco(), 'sem preco');
  await p.locator('button', { hasText: 'Responder a pergunta' }).first().click();
  await p.waitForTimeout(300);
  confere('o botao reabre a janela', await dialogo().count(), 1);

  // nao
  await chipDe('Instalação: não').click();
  await verPreco().click();
  await p.waitForTimeout(900);
  confere('sem instalacao = so o motor', await preco(), 'R$ 218,62');
  confere('sem linha de instalacao', /Instalação externa:/.test(await texto()), false);

  // sim, 120
  await p.locator('button', { hasText: 'Alterar' }).first().click();
  await p.waitForTimeout(300);
  await chipDe('Instalação: sim').click();
  await p.waitForTimeout(150);
  await chipValor('R$ 120,00').click();
  await verPreco().click();
  await p.waitForTimeout(900);
  confere('instalacao 120 entra antes da NF', await preco(), 'R$ 349,79');
  confere('a composicao mostra a instalacao', /Instalação externa:/.test(await texto()), true);

  // quantidade NAO multiplica a instalacao (o motor esta travado de proposito)
  await p.locator('#quantidade-rec').fill('3');
  await p.waitForTimeout(1200);
  confere('3 un: a instalacao conta UMA vez', await preco(), 'R$ 349,79');
  confere('nao reabriu ao mudar a quantidade', await dialogo().count(), 0);
  await p.locator('#quantidade-rec').fill('1');
  await p.waitForTimeout(1200);

  // sem nota: o desconto continua sendo exatamente a aliquota do motor
  await p.locator('span', { hasText: /^Emitir com nota fiscal/ }).first().click();
  await p.waitForTimeout(500);
  confere('sem nota = 200 + 120', await preco(), 'R$ 320,00');
  confere('desconto = aliquota do total', /desconto de R\$ 29,79/.test(await texto()), true);
  await p.locator('span', { hasText: /^Emitir com nota fiscal/ }).first().click();
  await p.waitForTimeout(500);

  // trocar o valor sem reabrir a janela
  await p.locator('button[aria-pressed]', { hasText: 'R$ 80,00' }).first().click();
  await p.waitForTimeout(700);
  confere('troca para 80 sem reabrir', await preco(), 'R$ 306,07');

  /*
   * Trocar 1 Cor -> 2 Cores NAO reabre a janela, e esta certo: e o mesmo
   * componente, a mesma medida e o mesmo orcamento (so mudou o nº de cores).
   * Quem comeca outro orcamento e apagar a medida — e e isso que reabre.
   */
  await p.locator('button', { hasText: /Adesivo Recorte 2 Cores/i }).first().click();
  await p.waitForTimeout(900);
  confere('trocar para 2 Cores nao reabre', await dialogo().count(), 0);
  confere('e a resposta continua valendo', /Perguntas do orçamento/.test(await texto()), true);

  await p.locator('#recorte-largura').fill('');
  await p.locator('#recorte-altura').fill('');
  await p.waitForTimeout(500);
  confere('apagar a medida zera a resposta', /Perguntas do orçamento/.test(await texto()), false);
  await p.locator('#recorte-largura').fill('1.00');
  await p.locator('#recorte-altura').fill('0.50');
  await p.waitForTimeout(1300);
  confere('2 Cores tambem pergunta', await dialogo().count(), 1);
  confere('2 Cores tambem sem laminacao', /É laminado\?/.test(await texto()), false);
  await chipDe('Instalação: não').click();
  await verPreco().click();
  await p.waitForTimeout(900);
  confere('2 Cores sem instalacao', await preco(), 'R$ 218,62');
}

confere('nenhum erro de console', erros.length, 0);
if (erros.length) console.log('   ', erros.slice(0, 3));

await b.close();
console.log(ruim === 0 ? '\n== PERGUNTAS DO ADESIVO OK ==' : `\n== ${ruim} PROBLEMAS NAS PERGUNTAS DO ADESIVO ==`);
process.exit(ruim === 0 ? 0 : 1);

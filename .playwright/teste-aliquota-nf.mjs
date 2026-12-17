// Alíquota de nota fiscal editável em Configurações (17/12/26, pedido do Étto:
// "preciso ter uma opção de mudar o custo de nota fiscal em configurações" —
// a contadora apurou a alíquota real da empresa em 6%).
//
// Era a constante `ALIQUOTA_NF = 9,35` em types/pricing.ts, lida direto pelas
// 11 calculadoras de preço manual. Virou `config.notaFiscal.percentual`,
// entregue pelo `NotaFiscalContext`.
//
// O que este teste protege:
//  1. **O padrão continua 9,35%.** Ganhar tela não podia mudar preço nenhum
//     sozinho — e havia um resíduo de 9,31% salvo na config dele (campo sem
//     tela, que ninguém nunca digitou) pronto para virar a alíquota viva.
//  2. **O resíduo é limpo na migração** (parte sem navegador). É o ponto mais
//     perigoso: 9,31% passando faria as 11 abas manuais baixarem de preço no
//     primeiro carregamento, em silêncio.
//  3. **Editar em Configurações muda o PREÇO**, não só o rótulo — confere os
//     dois no mesmo instante, porque rótulo certo com conta velha é pior que
//     os dois errados: parece funcionando.
//     ⚠️ O que este bloco NÃO pega: a alíquota faltando nas dependências do
//     `useMemo` do preço. Testei tirando a dependência da Gráfica e o teste
//     passou igual — salvar a config troca a identidade do objeto `config`
//     inteiro, então outras dependências mudam junto e o memo recalcula de
//     qualquer jeito. A dependência continua lá por estar correta (e pelo
//     exhaustive-deps), mas quem garante o recalculo neste caminho é a troca
//     de `config`, não ela.
//  4. **O rótulo acompanha a conta.** Caixa dizendo 9,35% enquanto a conta usa
//     6% é o defeito de "dois números para a mesma nota" (11/11/26).
//  5. **O desconto de "sem nota" é exatamente a alíquota** — é o que ele
//     oferece a quem dispensa a nota.
//  6. **As abas do MOTOR não seguem, e isso é esperado**: quem calcula o valor
//     com nota delas é a skill, e o app só escolhe entre as duas colunas que
//     ela devolve. Ligar a alíquota da tela ali faria o rótulo anunciar uma
//     alíquota diferente da cobrada, então o teste trava isso de propósito.
//
// Contas (A4 sulfite, R$ 2,50 a folha, aba Gráfica):
//   9,35% -> 2,50 x 1,0935 = R$ 2,73  (é o valor que teste-grafica.mjs usa)
//   6,00% -> 2,50 x 1,06   = R$ 2,65, com desconto de R$ 0,15 sem nota
import { chromium } from 'playwright';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(54)} ${String(obtido).padStart(12)}  esperado ${String(esperado).padStart(12)}  ${ok ? 'OK' : 'ERRO'}`);
};
const compilar = (entrada, saida, dir) => {
  execFileSync('node', [
    'node_modules/esbuild/bin/esbuild', entrada,
    '--bundle', '--format=esm', '--platform=node', `--outfile=${join(dir, saida)}`,
  ], { stdio: 'pipe' });
  return import('file://' + join(dir, saida));
};

// ---------------------------------------- 1) a migração, sem navegador
/*
 * Pela interface este caminho não dá para ver: o `dev-preview` parte sempre do
 * `defaultConfig`, então o resíduo que existe na config SALVA do Étto nunca
 * apareceria num teste de tela. Por isso roda contra `migrateConfig` direto.
 */
console.log('a migracao limpa a aliquota que ninguem chegou a digitar');
{
  const dir = mkdtempSync(join(tmpdir(), 'nf-'));
  const { migrateConfig } = await compilar('src/utils/productOptions.ts', 'po.mjs', dir);
  const { defaultConfig, ALIQUOTA_NF, ALIQUOTA_NF_MOTOR } = await compilar('src/types/pricing.ts', 'pricing.mjs', dir);

  confere('o padrao de fabrica e a aliquota de sempre', defaultConfig.notaFiscal.percentual, 9.35);
  confere('ALIQUOTA_NF segue 9,35 (padrao + rede de seguranca)', ALIQUOTA_NF, 9.35);
  confere('a do motor segue 9,31 e separada', ALIQUOTA_NF_MOTOR, 9.31);

  const migrada = (nf) =>
    migrateConfig(JSON.parse(JSON.stringify({ ...defaultConfig, notaFiscal: nf }))).notaFiscal.percentual;

  // os dois valores que existiam sem tela: 9,31 (na config salva dele) e 15 (padrao antigo)
  confere('9,31 salvo (residuo do motor) volta ao padrao', migrada({ percentual: 9.31 }), 9.35);
  confere('15 (padrao antigo sem tela) volta ao padrao', migrada({ percentual: 15 }), 9.35);
  confere('campo ausente vira o padrao', migrada({}), 9.35);
  confere('texto nao vira aliquota', migrada({ percentual: 'abc' }), 9.35);

  // o que ELE escolher fica: a partir de agora o campo tem tela
  confere('6% escolhido por ele fica', migrada({ percentual: 6 }), 6);
  confere('0% escolhido por ele fica', migrada({ percentual: 0 }), 0);
  confere('12,5% escolhido por ele fica', migrada({ percentual: 12.5 }), 12.5);
}

/*
 * O contexto recusa o que nao da para cobrar. Negativo e o caso grave: faria
 * "com nota" sair MAIS BARATO que "sem nota" e o desconto virar acrescimo.
 */
console.log('\no contexto nao deixa numero impossivel virar preco');
{
  const dir = mkdtempSync(join(tmpdir(), 'nfc-'));
  const { aliquotaUtilizavel } = await compilar('src/contexts/NotaFiscalContext.tsx', 'ctx.mjs', dir);
  confere('negativo e recusado (inverteria o desconto)', aliquotaUtilizavel(-5), 9.35);
  confere('NaN e recusado', aliquotaUtilizavel(NaN), 9.35);
  confere('Infinity e recusado', aliquotaUtilizavel(Infinity), 9.35);
  confere('undefined e recusado', aliquotaUtilizavel(undefined), 9.35);
  confere('zero PASSA (quem nao emite nota)', aliquotaUtilizavel(0), 0);
  confere('6 passa', aliquotaUtilizavel(6), 6);
}

const b = await chromium.launch();
const precoDe = async (p) => (await p.locator('.text-3xl.font-bold').first().innerText()).replace(/\s+/g, ' ').trim();
const textoDa = async (p) => (await p.locator('body').innerText()).replace(/ /g, ' ');

// ---------------------------------------- 2) o padrão, na tela
console.log('\nsem ninguem editar, a aliquota e a de sempre');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?tab=grafica', { waitUntil: 'networkidle' });
  await p.getByLabel('Quantidade de folhas').fill('1');
  await p.waitForTimeout(500);
  confere('A4 sulfite 1 folha a 9,35%', await precoDe(p), 'R$ 2,73');
  const t = await textoDa(p);
  confere('a caixa de NF anuncia 9,35%', /Emitir com nota fiscal \(9,35%\)/.test(t), true);
  confere('o painel anuncia 9,35%', /Nota fiscal \(9,35%\) inclu/.test(t), true);
  await p.close();
}

// ---------------------------------------- 3) editar em Configurações chega no preço
/*
 * O vai-e-volta completo, que e o motivo deste pedido existir. Mesma tecnica
 * do teste-parcelamento: `?settings=1` abre Configuracoes no dev-preview, e a
 * config vive no estado do React -- zerada a cada carregamento, entao este
 * bloco nao contamina os outros testes.
 */
console.log('\n6% digitado em Configuracoes chega na calculadora');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?settings=1&tab=grafica', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Nota fiscal' }).first().click();
  await p.waitForTimeout(600);

  const campo = p.locator('input[type=text]').first();
  confere('o campo abre com a aliquota vigente, em pt-BR', await campo.inputValue(), '9,35%');

  const avisos = await textoDa(p);
  confere('a tela diz que o motor nao segue', /não é calculado aqui/.test(avisos), true);

  await campo.fill('');
  await campo.type('6', { delay: 30 });
  await p.waitForTimeout(200);
  confere('aceita o valor digitado', await campo.inputValue(), '6%');

  await p.locator('button', { hasText: 'Salvar' }).first().click({ force: true });
  await p.waitForTimeout(1200);

  // Grafica: A4 sulfite, 1 folha
  await p.getByLabel('Quantidade de folhas').fill('1');
  await p.waitForTimeout(600);
  confere('A4 sulfite 1 folha passa a 6%', await precoDe(p), 'R$ 2,65');

  const t = await textoDa(p);
  confere('a caixa de NF passa a anunciar 6%', /Emitir com nota fiscal \(6%\)/.test(t), true);
  confere('nao sobrou 9,35% na tela', /9,35%/.test(t), false);

  // o desconto de "sem nota" tem de ser exatamente a aliquota nova
  await p.locator('span', { hasText: /^Emitir com nota fiscal/ }).first().click();
  await p.waitForTimeout(500);
  confere('sem nota volta ao preco base', await precoDe(p), 'R$ 2,50');
  confere('o desconto e exatamente os 6%', /desconto de R\$ 0,15 \(6%\)/.test(await textoDa(p)), true);

  await p.close();
}

// ---------------------------------------- 4) as abas do motor não seguem
/*
 * Limitacao real, nao esquecimento: `preco_com_nota` vem pronto da skill. Este
 * bloco existe para o dia em que alguem "corrigir" isso ligando a aliquota da
 * tela nas abas do motor -- ali o rotulo passaria a anunciar uma aliquota
 * diferente da que foi cobrada.
 */
console.log('\nas abas do motor seguem em 9,31%, vindo da skill');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?settings=1&tab=grafica', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Nota fiscal' }).first().click();
  await p.waitForTimeout(600);
  const campo = p.locator('input[type=text]').first();
  await campo.fill('');
  await campo.type('6', { delay: 30 });
  await p.locator('button', { hasText: 'Salvar' }).first().click({ force: true });
  await p.waitForTimeout(1200);

  for (const aba of ['vidro', 'cavaletes']) {
    await p.goto(`http://localhost:8080/dev-preview.html?tab=${aba}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const t = await textoDa(p);
    confere(`${aba}: a caixa de NF continua em 9,31%`, /Emitir com nota fiscal \(9,31%\)/.test(t), true);
    confere(`${aba}: nao passou a anunciar 6%`, /Emitir com nota fiscal \(6%\)/.test(t), false);
  }
  await p.close();
}

// ---------------------------------------- 5) os avisos do campo
console.log('\no campo avisa quando o numero nao parece aliquota');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1200 } });
  await p.goto('http://localhost:8080/dev-preview.html?settings=1&tab=grafica', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Nota fiscal' }).first().click();
  await p.waitForTimeout(600);
  const campo = p.locator('input[type=text]').first();

  await campo.fill('');
  await campo.type('0', { delay: 30 });
  await p.waitForTimeout(300);
  confere('0% avisa que as duas colunas ficam iguais', /fica igual ao .sem nota./.test(await textoDa(p)), true);

  await campo.fill('');
  await campo.type('935', { delay: 30 });
  await p.waitForTimeout(300);
  confere('935% avisa que faltou a virgula', /faltou a vírgula/.test(await textoDa(p)), true);

  await campo.fill('');
  await campo.type('6', { delay: 30 });
  await p.waitForTimeout(300);
  const t = await textoDa(p);
  confere('6% nao dispara aviso nenhum', /faltou a vírgula|fica igual ao .sem nota./.test(t), false);
  await p.close();
}

await b.close();
console.log(ruim === 0 ? '\n== ALIQUOTA DE NF OK ==' : `\n== ${ruim} PROBLEMAS NA ALIQUOTA DE NF ==`);
process.exit(ruim === 0 ? 0 : 1);

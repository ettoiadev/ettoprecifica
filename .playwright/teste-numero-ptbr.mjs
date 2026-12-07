/*
 * Separador decimal pt-BR em TODO numero que o vendedor ve.
 *
 * O defeito que este teste existe para pegar: `toFixed()` do JavaScript sempre
 * escreve PONTO ("1.50"), independente do idioma. O app e usado em portugues,
 * por vendedor brasileiro, e a linha `Medida: 1.50 x 2.00 m` saia COPIADA PARA
 * O CLIENTE -- o unico texto do app que uma pessoa de fora le.
 *
 * Nenhum dos outros 20 testes conferia separador: todos olhavam valor (o preco
 * certo em R$) e nenhum olhava forma. Foi por isso que o defeito sobreviveu a
 * suite inteira. Dinheiro nunca errou porque passa por `formatCurrency`
 * (Intl pt-BR); o erro era so em MEDIDA e AREA, que iam de `toFixed` cru.
 *
 * Como se reconhece o erro em texto ja renderizado: em pt-BR o ponto e
 * separador de MILHAR, e milhar tem SEMPRE 3 digitos. Entao "1.234" e valido e
 * "1.50" / "1.5" / "1.2345" nao podem existir. E a virgula e decimal, logo
 * "1,234" (4 digitos depois da virgula, como milhar ingles) tambem e erro.
 *
 * As duas metades importam e sao diferentes:
 *   1) a TELA das 9 abas -- o que o vendedor le
 *   2) a COPIA para o cliente -- o que sai da empresa
 * Passar na primeira nao garante a segunda: o texto da copia e montado a mao em
 * cada `handleCopy`, nao sai do DOM.
 */
import { chromium } from 'playwright';

const TABS = ['adesivos', 'lona', 'placas', 'estruturas', 'letra-caixa', 'vidro', 'laser', 'dtf', 'grafica'];

// Decimal com ponto: 1 ou 2 digitos depois do ponto e nao pode ser milhar.
// O (?!\d) no fim evita casar os 2 primeiros digitos de um milhar legitimo.
const DECIMAL_COM_PONTO = /\d\.\d{1,2}(?!\d)/;
// Mais de 3 digitos depois do ponto tambem nao e milhar nenhum.
const PONTO_LONGO = /\d\.\d{4,}/;
// Virgula seguida de 3 digitos e um limite: pode ser milhar ingles (1,234) ou
// 3 casas decimais legitimas (a area do encaixe usa 3). So acusamos o caso em
// que vem OUTRO grupo de 3 atras, que em pt-BR seria sempre ponto.
const VIRGULA_MILHAR = /\d,\d{3},\d{3}/;

const suspeito = (t) => DECIMAL_COM_PONTO.test(t) || PONTO_LONGO.test(t) || VIRGULA_MILHAR.test(t);

const b = await chromium.launch();
let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(52)} ${String(obtido).padStart(10)}  esperado ${String(esperado).padStart(10)}  ${ok ? 'OK' : 'ERRO'}`);
};

// ------------------------------------------------- 0) o detector funciona
// Sem isto, um erro de regex faria o teste passar sempre -- que foi exatamente
// o modo de falha da suite antiga.
console.log('o proprio detector reconhece o defeito');
for (const [texto, esperado] of [
  ['Medida: 1.50 x 2.00 m', true],   // o defeito real, como estava
  ['Area: 0.72 m2', true],
  ['1.2345', true],
  ['Medida: 1,50 x 2,00 m', false],  // o certo
  ['Area: 0,72 m2', false],
  ['R$ 1.234,56', false],            // milhar pt-BR, valido
  ['1.234.567,89', false],
  ['0,120 m2', false],               // 3 casas decimais, valido
  ['v2.0.0', true],                  // por isso a varredura nao ve o cabecalho
]) {
  confere(`"${texto}"`, suspeito(texto), esperado);
}

// ----------------------------------------------------- 1) a tela das 9 abas
console.log('\nnenhum numero com ponto decimal na tela');
for (const tab of TABS) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.goto(`http://localhost:8080/dev-preview.html?tab=${tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);

  // Preencher medida e quantidade e o que FAZ os numeros aparecerem: area,
  // metro linear, faixas de solda, composicao do orcamento. Sem isso a maior
  // parte do texto numerico nem e renderizada e a varredura passaria vazia.
  // Nao existe <main> no dev-preview: os campos ficam soltos no corpo.
  const campos = await p.locator('input[type=number]').all();
  for (const c of campos.slice(0, 3)) {
    try {
      await c.fill('1.5');
    } catch { /* campo desabilitado ou escondido: segue */ }
  }
  await p.waitForTimeout(900);

  const achados = await p.evaluate(() => {
    // So o conteudo. O cabecalho tem a versao (v2.0.0), que e numero de
    // versao e nao medida: varrer o documento inteiro daria falso positivo.
    // Nao ha <main> no dev-preview, entao o corte e por exclusao de header/nav
    // -- e e isso que o caso "v2.0.0" da etapa 0 esta cobrindo.
    const raiz = document.body;
    const textos = [];
    const caminhar = (no) => {
      for (const f of no.childNodes) {
        if (f.nodeType === 3) {
          const t = f.textContent?.trim();
          if (t) textos.push(t);
        } else if (f.nodeType === 1) {
          // o valor dentro de <input> e o que o teste digitou, nao saida do app
          const fora = ['INPUT', 'SCRIPT', 'STYLE', 'HEADER', 'NAV'];
          if (!fora.includes(f.tagName)) caminhar(f);
        }
      }
    };
    caminhar(raiz);
    return textos;
  });

  const erros = achados.filter(suspeito);
  confere(`${tab} (${achados.length} trechos de texto)`, erros.length === 0 ? 'limpo' : erros.slice(0, 3).join(' | '), 'limpo');
  await p.close();
}

// ------------------------------------------- 2) a copia para o cliente
/*
 * A parte que mais importa: e o unico texto do app que sai da empresa. E
 * montado a mao em cada `handleCopy`, entao passar na varredura da tela NAO
 * prova nada sobre ele.
 *
 * A Lona e manual (preco local, sem Edge Function), por isso da preco no
 * dev-preview sem login -- as abas do motor nao dao.
 */
console.log('\na copia para o cliente usa virgula');
{
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.goto('http://localhost:8080/dev-preview.html?tab=lona', { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);

  const campos = await p.locator('input[type=number]').all();
  await campos[0].fill('1.5');
  await campos[1].fill('2');
  await p.waitForTimeout(800);

  await p.getByRole('button', { name: /Copiar or.amento/i }).click();
  await p.waitForTimeout(500);
  const texto = await p.evaluate(() => navigator.clipboard.readText());

  console.log(`  --- area de transferencia ---\n${texto.split('\n').map((l) => `  | ${l}`).join('\n')}\n  ---`);
  confere('a copia tem conteudo', texto.length > 10, true);
  // o caso concreto que estava errado: "Medida: 1.50 x 2.00 m"
  confere('a medida sai com virgula', /Medida: 1,50 x 2,00 m/.test(texto), true);
  confere('nenhum ponto decimal na copia', suspeito(texto) ? texto.match(DECIMAL_COM_PONTO)?.[0] ?? 'erro' : 'limpo', 'limpo');
  await p.close();
}

console.log(ruim === 0 ? '\n== NUMEROS EM pt-BR OK ==' : `\n== ${ruim} NUMERO(S) FORA DO pt-BR ==`);
await b.close();
process.exit(ruim === 0 ? 0 : 1);

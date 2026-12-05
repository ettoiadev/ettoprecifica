// A conta do nivel de dificuldade do RECORTE, sem navegador.
//
// Por que a dificuldade e TEMPO e nao multiplicador do preco: o preco por m2
// (e o do motor) cobre vinil e corte, que dependem da AREA. Limpar e mascarar
// dependem do numero de detalhes. Dois adesivos de 60x30 cm, um com uma
// palavra e outro com um logo de 90 caracteres, gastam a mesma chapa e tempos
// de bancada muito diferentes.
//
// O que este teste protege:
//  1. "Simples" nunca cobra nada -- e a linha de base que o m2 ja cobre.
//  2. Nivel escolhido com numero zerado devolve NULL, nunca R$ 0,00. Uma
//     dificuldade que some em silencio deixa o orcamento mais barato que o
//     servico, que e o pior defeito possivel aqui.
//  3. A conta escala com a QUANTIDADE (e bancada por peca, nao por pedido).
//  4. A R$60/h cada minuto vale R$1 -- a escolha que deixa o vendedor
//     conferir de cabeca.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = mkdtempSync(join(tmpdir(), 'dif-'));
execFileSync('node', [
  'node_modules/esbuild/bin/esbuild',
  'src/lib/dificuldadeRecorte.ts',
  '--bundle', '--format=esm', '--platform=node',
  `--outfile=${join(dir, 'dif.mjs')}`,
], { stdio: 'pipe' });
const D = await import('file://' + join(dir, 'dif.mjs'));

const base = {
  acabamentoHora: 60,
  dificuldadeMedioMin: 3,
  dificuldadeComplexoMin: 8,
  dificuldadeMuitoComplexoMin: 15,
};

let ruim = 0;
const confere = (nome, obtido, esperado) => {
  const ok = String(obtido) === String(esperado);
  if (!ok) ruim++;
  console.log(`  ${nome.padEnd(52)} ${String(obtido).padStart(10)}  esperado ${String(esperado).padStart(10)}  ${ok ? 'OK' : 'ERRO'}`);
};
const total = (cfg, nivel, qtd) => {
  const c = D.custoDificuldade(cfg, nivel, qtd);
  return c === null ? 'null' : c.total.toFixed(2);
};

console.log('"Simples" nunca cobra nada');
confere('simples, 1 peca', total(base, 'simples', 1), 'null');
confere('simples, 500 pecas', total(base, 'simples', 500), 'null');
confere('simples nao e "incompleto"', D.dificuldadeIncompleta(base, 'simples', 20), false);

console.log('\na R$60/h, cada minuto vale R$1');
confere('medio 3 min x 1 peca', total(base, 'medio', 1), '3.00');
confere('complexo 8 min x 1 peca', total(base, 'complexo', 1), '8.00');
confere('muito complexo 15 min x 1 peca', total(base, 'muitoComplexo', 1), '15.00');

console.log('\nescala com a quantidade (bancada e por peca)');
// o caso real do Etto: 20 adesivos de um logo cheio de letras
confere('complexo x 20 pecas (2h40 de bancada)', total(base, 'complexo', 20), '160.00');
confere('medio x 20', total(base, 'medio', 20), '60.00');
confere('muito complexo x 20', total(base, 'muitoComplexo', 20), '300.00');
{
  const c = D.custoDificuldade(base, 'complexo', 20);
  confere('20 x 8 min = 160 min', c.minutosTotal, 160);
  confere('160 min = 2,6667 h', c.horas.toFixed(4), '2.6667');
}

console.log('\nzero NAO vira dificuldade de graca');
confere('valor/hora zerado', total({ ...base, acabamentoHora: 0 }, 'complexo', 20), 'null');
confere('minutos do nivel zerados', total({ ...base, dificuldadeComplexoMin: 0 }, 'complexo', 20), 'null');
confere('  ...e o nivel VIZINHO segue funcionando', total({ ...base, dificuldadeComplexoMin: 0 }, 'medio', 20), '60.00');
confere('valor/hora negativo', total({ ...base, acabamentoHora: -60 }, 'complexo', 20), 'null');
confere('quantidade zero', total(base, 'complexo', 0), 'null');
confere('hora zerada e marcada como incompleta', D.dificuldadeIncompleta({ ...base, acabamentoHora: 0 }, 'complexo', 20), true);

console.log('\nos numeros sao editaveis (nada esta cravado no codigo)');
confere('R$120/h dobra o complexo x 20', total({ ...base, acabamentoHora: 120 }, 'complexo', 20), '320.00');
confere('complexo a 12 min x 20', total({ ...base, dificuldadeComplexoMin: 12 }, 'complexo', 20), '240.00');
confere('minuto fracionado (2,5 min x 4)', total({ ...base, dificuldadeMedioMin: 2.5 }, 'medio', 4), '10.00');

console.log(ruim === 0 ? '\n== DIFICULDADE DO RECORTE OK ==' : `\n== ${ruim} PROBLEMAS NA DIFICULDADE ==`);
process.exit(ruim === 0 ? 0 : 1);

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatCurrency, AdesivoConfig } from '../../types/pricing';
import { OptionChip, ChipProduto } from './CalcControls';
import {
  NivelDificuldade,
  NIVEIS,
  DIFICULDADE_LABEL,
  DIFICULDADE_AJUDA,
  minutosDoNivel,
  custoDificuldade,
  dificuldadeIncompleta,
} from '../../lib/dificuldadeRecorte';

/*
 * Caixa de dificuldade do recorte. A CONTA mora em
 * `src/lib/dificuldadeRecorte.ts`, fora do componente de propósito: é a parte
 * que vira dinheiro, então precisa ser testável sem navegador — mesmo
 * critério do `precoLetraCaixa.ts`.
 */
export {
  NIVEIS,
  DIFICULDADE_LABEL,
  minutosDoNivel,
  custoDificuldade,
  dificuldadeIncompleta,
} from '../../lib/dificuldadeRecorte';
export type { NivelDificuldade, CustoDificuldade } from '../../lib/dificuldadeRecorte';

const formatarMinutos = (min: number): string => {
  if (min < 60) return `${min.toLocaleString('pt-BR')} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

interface BoxProps {
  config: AdesivoConfig;
  nivel: NivelDificuldade;
  onChange: (n: NivelDificuldade) => void;
  quantidade: number;
}

export const DificuldadeBox: React.FC<BoxProps> = ({ config, nivel, onChange, quantidade }) => {
  const custo = custoDificuldade(config, nivel, quantidade);
  const incompleta = dificuldadeIncompleta(config, nivel, quantidade);

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">Dificuldade do recorte</label>
      <p className="text-xs text-gray-500 mb-3">
        Limpar e mascarar dependem da quantidade de detalhes, não do tamanho. Escolha olhando a arte.
      </p>
      <div className="grid grid-cols-1 gap-3">
        {NIVEIS.map((n) => {
          const min = minutosDoNivel(config, n);
          return (
            <OptionChip key={n} onClick={() => onChange(n)} active={nivel === n} variant="indigo">
              <ChipProduto
                label={DIFICULDADE_LABEL[n]}
                descricao={DIFICULDADE_AJUDA[n]}
                preco={
                  n === 'simples'
                    ? 'sem adicional'
                    : min > 0
                      ? `+${formatarMinutos(min)}`
                      : 'tempo não definido'
                }
                unidade={n !== 'simples' && min > 0 ? '/peça' : undefined}
              />
            </OptionChip>
          );
        })}
      </div>

      {custo && (
        /* A conta inteira à vista para o vendedor conferir antes de passar o
           preço — mesmo critério da pintura da Letra Caixa. */
        <p className="mt-2 text-xs text-gray-500">
          {quantidade} {quantidade === 1 ? 'peça' : 'peças'} × {formatarMinutos(custo.minutosPeca)} ={' '}
          {formatarMinutos(custo.minutosTotal)} de bancada a {formatCurrency(custo.valorHora)}/h ={' '}
          <strong>{formatCurrency(custo.total)}</strong>
        </p>
      )}

      {incompleta && (
        <div className="flex items-start gap-2 mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            Este nível está sem tempo ou sem valor/hora em Configurações &gt; Produtos &gt; Adesivos.
            Enquanto estiver zerado o orçamento não sai — a dificuldade não pode entrar de graça.
          </span>
        </div>
      )}
    </div>
  );
};

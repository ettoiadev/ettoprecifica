import React, { useState } from 'react';
import { PricingConfig } from '../../types/pricing';
import { OptionChip } from './CalcControls';
import FachadaManualCalculator from './FachadaManualCalculator';
import ToldoCalculator from './ToldoCalculator';
import LuminosoCalculator from './LuminosoCalculator';
import CavaletesCalculator from './CavaletesCalculator';

/*
 * Aba unificada "Estruturas" (05/12/26). Mesmo padrão de invólucro fino que
 * "Placas" e "Adesivos" já usam: um seletor de tipo no topo troca a
 * calculadora de baixo, e NENHUMA lógica de cálculo é tocada — cada
 * componente continua idêntico, com a config e a Edge Function que já tinha.
 *
 * Motivo: o menu chegou a 12 abas e a última ficava cortada. Fachada, Toldo,
 * Luminoso e Cavaletes são a mesma família (produto fabricado/instalado, não
 * material impresso), então agrupá-los devolve o menu a 9 abas.
 *
 * **Letra Caixa ficou de FORA de propósito**, apesar de ser da mesma família:
 * é uma das abas mais usadas, e enterrá-la num grupo custaria um toque a mais
 * em todo orçamento. Decisão do Étto em 05/12/26.
 *
 * Por que chips e não menu suspenso: o seletor fica visível (dá para ver onde
 * se está e trocar com um toque), e o app evita Radix Select de propósito para
 * não perder o toque nativo no tablet de balcão — ver docs/DESIGN_SYSTEM.md §6.5.
 */
export type TipoEstrutura = 'fachada' | 'toldo' | 'luminoso' | 'cavaletes';

const TIPOS: { id: TipoEstrutura; label: string }[] = [
  { id: 'fachada', label: 'Fachada' },
  { id: 'toldo', label: 'Toldo' },
  { id: 'luminoso', label: 'Luminoso' },
  { id: 'cavaletes', label: 'Cavaletes' },
];

interface Props {
  config: PricingConfig;
  /**
   * Tipo já selecionado ao abrir. Existe para o `dev-preview` continuar
   * atendendo `?tab=toldo`, `?tab=luminoso` etc. — os testes de navegador
   * endereçam as calculadoras por esses nomes, e o agrupamento não pode
   * quebrar isso.
   */
  inicial?: TipoEstrutura;
}

const EstruturasCalculator: React.FC<Props> = ({ config, inicial }) => {
  const [tipo, setTipo] = useState<TipoEstrutura>(inicial ?? 'fachada');

  return (
    <div>
      <div className="px-4 sm:px-6 pt-4 sm:pt-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">Tipo de estrutura</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl">
          {TIPOS.map((t) => (
            <OptionChip key={t.id} onClick={() => setTipo(t.id)} active={tipo === t.id} variant="neutral">
              {t.label}
            </OptionChip>
          ))}
        </div>
      </div>

      {tipo === 'fachada' && <FachadaManualCalculator config={config.fachada} />}
      {tipo === 'toldo' && <ToldoCalculator config={config.toldo} />}
      {tipo === 'luminoso' && <LuminosoCalculator config={config.luminoso} fullConfig={config} />}
      {tipo === 'cavaletes' && <CavaletesCalculator />}
    </div>
  );
};

export default EstruturasCalculator;

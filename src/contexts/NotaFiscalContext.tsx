import React, { createContext, useContext, useMemo } from 'react';
import { ALIQUOTA_NF, NotaFiscalConfig } from '../types/pricing';

/*
 * Alíquota de nota fiscal dos produtos de preço MANUAL, disponível para todas
 * as calculadoras.
 *
 * Vai por contexto em vez de prop porque são 11 calculadoras: passar a config
 * uma a uma seria 11 mudanças de assinatura mais 11 chamadas no `Index.tsx`,
 * sem ganho nenhum. Mesmo caminho do `ParcelamentoContext` e do
 * `CotacaoContext`.
 *
 * **Era uma constante até 17/12/26** (`ALIQUOTA_NF = 9,35`), e a razão de ser
 * constante estava escrita: config salva por vendedor sobrescreve o default no
 * deep-merge, então mudar só o default não alcançaria quem já salvou. Isso
 * continua verdade — o que mudou é que agora existe TELA, então o valor salvo
 * é escolha dele e não resíduo. O Étto pediu a troca porque a contadora apurou
 * a alíquota real da empresa em 6%.
 *
 * **O padrão é `ALIQUOTA_NF`, não zero.** Sem provedor — é o caso do
 * `dev-preview.html`, onde os testes rodam — as calculadoras seguem com a
 * alíquota de fábrica. Zero ali faria "com nota" sair igual a "sem nota", que
 * pareceria um preço certo e não seria.
 */
const NotaFiscalContext = createContext<number>(ALIQUOTA_NF);

/*
 * Um número que não dá para cobrar vira o padrão, nunca o preço.
 *
 * O campo da tela (`PercentageInput`) já barra sinal e limita a 0–999,99, mas
 * quem alimenta isto é a config SALVA, que pode vir de um esquema antigo, de
 * um merge ou de uma edição direta no banco. Os casos e por que cada um é
 * recusado:
 *  - `NaN`/`Infinity` (campo apagado, string estranha): o preço com nota
 *    sairia `NaN` e a tela mostraria "R$ NaN" em vez de recusar.
 *  - **negativo**: inverteria a regra inteira — "com nota" ficaria MAIS BARATO
 *    que "sem nota", e o desconto de quem dispensa a nota viraria acréscimo.
 *
 * Zero NÃO é recusado: 0% é configuração legítima (quem não emite nota), e ali
 * "com nota" ser igual a "sem nota" é a resposta certa, não um defeito. Quem
 * avisa que o campo está zerado é Configurações, onde dá para corrigir.
 */
export const aliquotaUtilizavel = (valor: number | undefined): number =>
  typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? valor : ALIQUOTA_NF;

export const NotaFiscalProvider: React.FC<{
  notaFiscal: NotaFiscalConfig | undefined;
  children: React.ReactNode;
}> = ({ notaFiscal, children }) => {
  const aliquota = useMemo(() => aliquotaUtilizavel(notaFiscal?.percentual), [notaFiscal?.percentual]);
  return <NotaFiscalContext.Provider value={aliquota}>{children}</NotaFiscalContext.Provider>;
};

/**
 * Alíquota de NF em por cento (ex.: 6 = 6%). Só para as abas de preço MANUAL —
 * as do motor usam `ALIQUOTA_NF_MOTOR`, que a skill calcula e o app não mexe.
 *
 * ⚠️ Quem usa isto dentro de um `useMemo` de preço precisa pôr o valor nas
 * dependências. Sem isso, editar a alíquota em Configurações não recalcula o
 * orçamento aberto — e nem o compilador nem o `tsc` acusam.
 */
export const useAliquotaNf = (): number => useContext(NotaFiscalContext);

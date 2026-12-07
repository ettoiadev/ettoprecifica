import React, { createContext, useContext, useMemo } from 'react';
import { CartaoCreditoConfig, defaultConfig } from '../types/pricing';

/** Como o cliente passa o cartão. Cada meio tem tabela de taxa própria. */
export type MeioPagamento = 'maquininha' | 'link';

export interface TaxasPorMeio {
  maquininha: CartaoCreditoConfig;
  link: CartaoCreditoConfig;
}

/*
 * Tabelas de taxa do cartão, disponíveis para todas as calculadoras.
 *
 * Vai por contexto em vez de prop porque são 15 calculadoras mais o carrinho:
 * passar a config uma a uma seria 15 mudanças de assinatura mais 15 chamadas
 * no `Index.tsx`, sem ganho nenhum. O `CotacaoContext` já resolve a cotação
 * desse jeito.
 *
 * **São DUAS tabelas desde 07/12/26, não uma.** O Étto cobra pela maquininha
 * e por Link de pagamento, e o link é bem mais caro — 9,67% contra 8,28% no
 * 6x. Enquanto havia uma tabela só, toda venda por link era simulada com a
 * taxa da maquininha e o "você recebe" mostrado era maior que o real.
 *
 * **O padrão é o `defaultConfig`, não um objeto vazio.** Sem provedor — é o
 * caso do `dev-preview.html`, onde os testes rodam — o parcelamento continua
 * calculando com a tabela de fábrica em vez de mostrar taxa zero, que
 * pareceria um preço certo e não seria.
 */
const PADRAO: TaxasPorMeio = {
  maquininha: defaultConfig.cartaoCredito,
  link: defaultConfig.linkPagamento,
};

const ParcelamentoContext = createContext<TaxasPorMeio>(PADRAO);

export const ParcelamentoProvider: React.FC<{
  taxas: CartaoCreditoConfig | undefined;
  taxasLink: CartaoCreditoConfig | undefined;
  children: React.ReactNode;
}> = ({ taxas, taxasLink, children }) => {
  const valor = useMemo<TaxasPorMeio>(
    () => ({
      maquininha: taxas ?? defaultConfig.cartaoCredito,
      link: taxasLink ?? defaultConfig.linkPagamento,
    }),
    [taxas, taxasLink]
  );
  return <ParcelamentoContext.Provider value={valor}>{children}</ParcelamentoContext.Provider>;
};

/*
 * Devolve as DUAS tabelas, e quem chama escolhe pelo meio.
 *
 * Teve um `useTaxasCartao(meio)` aqui por alguns minutos, devolvendo já a
 * tabela certa — mas ninguém chamava: o box precisa das duas de qualquer
 * jeito, porque a lista de parcelas mostra a taxa do meio que está
 * selecionado naquele instante. API nova nascendo morta é a mesma coisa que
 * código morto velho, então saiu.
 */
export const useTaxasPorMeio = (): TaxasPorMeio => useContext(ParcelamentoContext);

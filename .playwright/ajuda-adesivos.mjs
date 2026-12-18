/*
 * Ajuda compartilhada: responder o diálogo de perguntas da aba Adesivos.
 *
 * Desde 18/12/26 a aba abre uma janela ("é laminado? vai ter instalação
 * externa?") assim que a medida fica válida, e **retém o preço** até ser
 * respondida — é o que `teste-perguntas-adesivo.mjs` cobre. Por isso todo
 * teste que precifica adesivo precisa passar por ela antes de ler o R$.
 *
 * Responder "não / não" devolve exatamente o preço de antes do diálogo
 * existir: é por isso que os testes que já existiam puderam manter os valores
 * esperados sem reescrever nenhum número.
 */
export const responderPerguntasAdesivo = async (p, { laminado = false } = {}) => {
  const d = p.locator('[role=dialog]');
  // a janela só abre ~700ms depois da última tecla (ver ESPERA_MS)
  await d.first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
  if (!(await d.count())) return false;

  // a pergunta da laminação só existe no par Impresso / Impresso Laminado
  const lam = d.locator(`button[aria-label="Laminado: ${laminado ? 'sim' : 'não'}"]`);
  if (await lam.count()) await lam.click();

  await d.locator('button[aria-label="Instalação: não"]').click();
  await d.locator('button', { hasText: 'Ver preço' }).first().click();
  await p.waitForTimeout(400);
  return true;
};

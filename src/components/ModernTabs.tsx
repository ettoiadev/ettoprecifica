import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Package, Layers, Building, Type, Shield, Zap, Shirt, Printer, Store } from 'lucide-react';
interface ModernTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}
const ModernTabs: React.FC<ModernTabsProps> = ({
  activeTab,
  onTabChange
}) => {
  /*
   * A faixa de abas rola de lado quando não cabe (sempre, no celular). Mas
   * nada sinalizava isso: a última aba aparecia cortada no meio da palavra e
   * parecia defeito, não conteúdo escondido — foi como o Étto viu o problema
   * em 05/12/26, com 12 abas numa tela de 1450px.
   *
   * Por isso a sombra só aparece quando HÁ o que rolar daquele lado: uma
   * sombra fixa mentiria no desktop, onde as 9 abas cabem inteiras. Não é
   * decoração (que o DESIGN_SYSTEM proíbe) — é a única pista de que existe
   * aba fora da tela.
   */
  const faixaRef = useRef<HTMLDivElement>(null);
  const [sobra, setSobra] = useState({ esquerda: false, direita: false });

  const medir = useCallback(() => {
    const el = faixaRef.current;
    if (!el) return;
    // 1px de folga: zoom e DPI fracionário deixam sobra de sub-pixel que não
    // é aba nenhuma, e acenderia a sombra numa faixa que já está no fim.
    const fim = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setSobra({ esquerda: el.scrollLeft > 1, direita: fim > 1 });
  }, []);

  useEffect(() => {
    medir();
    const el = faixaRef.current;
    if (!el) return;
    el.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    return () => {
      el.removeEventListener('scroll', medir);
      window.removeEventListener('resize', medir);
    };
  }, [medir]);

  /*
   * A aba ativa acompanha a rolagem da faixa. No celular, entrar por link
   * direto numa aba do fim (`?tab=grafica`) deixava a faixa no começo e a aba
   * selecionada fora da tela — parecia que nenhuma estava marcada.
   */
  const ativaRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ativaRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeTab]);

  const tabs = [
    { id: 'adesivos', label: 'Adesivos', icon: FileText },
    { id: 'lona', label: 'Lona', icon: Package },
    { id: 'placas', label: 'Placas', icon: Layers },
    /*
     * Fachada, Toldo, Luminoso e Cavaletes foram agrupados em "Estruturas"
     * (05/12/26): o menu tinha 12 abas e a última ficava cortada. São a mesma
     * família — produto fabricado/instalado, não material impresso. Letra
     * Caixa ficou de fora por ser das mais usadas (ver EstruturasCalculator).
     */
    { id: 'estruturas', label: 'Estruturas', icon: Building },
    { id: 'letra-caixa', label: 'Letra Caixa', icon: Type },
    { id: 'vidro', label: 'Vidro', icon: Shield },
    { id: 'laser', label: 'Laser', icon: Zap },
    { id: 'dtf', label: 'DTF', icon: Shirt },
    // vitrine dos impressos de revenda; não confundir com a Gráfica Rápida (nossa plotter)
    { id: 'loja', label: 'Gráfica', icon: Store },
    { id: 'grafica', label: 'Gráfica Rápida', icon: Printer },
  ];
  return (
    /*
     * Fixa logo abaixo da barra da marca (`top-14` = a altura dela). Antes só
     * a marca grudava, e as abas sumiam ao rolar uma lista longa.
     *
     * O estado ativo passou de pílula azul cheia para **sublinhado**: a
     * pílula competia em peso com o preço e com o botão principal, que são os
     * dois pontos que a tela quer destacar. O sublinhado marca a posição sem
     * acrescentar uma terceira mancha de cor forte — e é o padrão de navegação
     * por abas que o usuário já reconhece.
     */
    <nav className="sticky top-14 z-40 bg-background/85 backdrop-blur-xl border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {sobra.esquerda && (
          <div aria-hidden className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 z-10 bg-gradient-to-r from-background to-transparent" />
        )}
        {sobra.direita && (
          <div aria-hidden className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 z-10 bg-gradient-to-l from-background to-transparent" />
        )}
        <div ref={faixaRef} className="flex justify-start gap-0.5 overflow-x-auto scrollbar-hide">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={isActive ? ativaRef : undefined}
                onClick={() => onTabChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center gap-2 px-3 h-11 text-sm whitespace-nowrap rounded-t-md ${
                  isActive
                    ? 'font-semibold text-primary'
                    : 'font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? '' : 'opacity-70'}`} />
                <span>{tab.label}</span>
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute inset-x-1.5 -bottom-px h-0.5 rounded-full bg-primary"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
export default ModernTabs;

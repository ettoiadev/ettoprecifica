import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Package, Layers, Building, Type, Shield, Zap, Shirt, Printer } from 'lucide-react';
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
    { id: 'grafica', label: 'Gráfica', icon: Printer },
  ];
  return <div className="bg-background/80 backdrop-blur-xl border-b border-border/50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {sobra.esquerda && (
          <div aria-hidden className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 z-10 bg-gradient-to-r from-background to-transparent" />
        )}
        {sobra.direita && (
          <div aria-hidden className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 z-10 bg-gradient-to-l from-background to-transparent" />
        )}
        <div ref={faixaRef} className="flex justify-start space-x-1 overflow-x-auto py-4 pb-6 scrollbar-hide">
          {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return <button key={tab.id} onClick={() => onTabChange(tab.id)} className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium whitespace-nowrap rounded-lg transition-colors ${isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'}`}>
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>;
        })}
        </div>
      </div>
    </div>;
};
export default ModernTabs;

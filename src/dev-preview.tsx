// Entry APENAS de desenvolvimento (gitignorado, fora do bundle de produção):
// renderiza as calculadoras sem passar pelo login/ProtectedRoute, para conferir
// visualmente mudanças de UI. Acessar em /dev-preview.html?tab=placas
// Não importado por nada em produção — `index.html` continua sendo o entry real.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { AuthProvider } from './contexts/AuthContext';
import { CotacaoProvider } from './contexts/CotacaoContext';
import { Toaster as Sonner } from './components/ui/sonner';
import { PricingConfig, defaultConfig } from './types/pricing';
import { migrateConfig } from './utils/productOptions';
import ModernHeader from './components/ModernHeader';
import ModernTabs from './components/ModernTabs';
import ModernCalculatorWrapper from './components/ModernCalculatorWrapper';
import CotacaoBar from './components/CotacaoBar';
import SettingsPanel from './components/SettingsPanel';
import { ParcelamentoProvider } from './contexts/ParcelamentoContext';
import { NotaFiscalProvider } from './contexts/NotaFiscalContext';
import GuiaPanel from './components/guia/GuiaPanel';
import PaletaComandos from './components/PaletaComandos';
import AdesivosCalculator from './components/calculators/AdesivosCalculator';
import LonaCalculator from './components/calculators/LonaCalculator';
import PlacasCalculator from './components/calculators/PlacasCalculator';
import EstruturasCalculator, { TipoEstrutura } from './components/calculators/EstruturasCalculator';
import LetraCaixaCalculator from './components/calculators/LetraCaixaCalculator';
import VidroCalculator from './components/calculators/VidroCalculator';
import LaserManualCalculator from './components/calculators/LaserManualCalculator';
import DtfManualCalculator from './components/calculators/DtfManualCalculator';
import GraficaCalculator from './components/calculators/GraficaCalculator';
import LojaGrafica from './components/loja/LojaGrafica';

const TITLES: Record<string, string> = {
  adesivos: 'Calculadora de Adesivos',
  lona: 'Calculadora de Lona',
  placas: 'Calculadora de Placas',
  estruturas: 'Fachada, Toldo, Luminoso e Cavaletes',
  fachada: 'Calculadora de Fachada Simples',
  toldo: 'Calculadora de Toldo',
  'letra-caixa': 'Calculadora de Letra Caixa',
  vidro: 'Calculadora de Vidro Temperado',
  luminoso: 'Calculadora de Luminoso',
  laser: 'Calculadora de Laser',
  dtf: 'Calculadora de DTF',
  cavaletes: 'Calculadora de Cavaletes',
  loja: 'Gráfica',
  grafica: 'Calculadora de Gráfica Rápida',
};

/*
 * Os quatro produtos que viraram sub-abas de "Estruturas" continuam
 * endereçáveis por `?tab=toldo`, `?tab=luminoso` etc. A suíte de navegador
 * aponta para eles por esses nomes, e agrupar a UI não pode quebrar o acesso
 * direto — abre o grupo já no tipo pedido.
 */
const SUB_ESTRUTURA: Record<string, TipoEstrutura> = {
  fachada: 'fachada',
  toldo: 'toldo',
  luminoso: 'luminoso',
  cavaletes: 'cavaletes',
};

const Preview: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const [activeTab, setActiveTab] = useState(params.get('tab') || 'placas');
  const [showSettings, setShowSettings] = useState(params.get('settings') === '1');
  const [showGuia, setShowGuia] = useState(params.get('guia') === '1');
  const [secaoConfig, setSecaoConfig] = useState<string | undefined>(params.get('secao') || undefined);
  const [config, setConfig] = useState<PricingConfig>(migrateConfig(defaultConfig));

  const render = () => {
    if (activeTab === 'estruturas' || SUB_ESTRUTURA[activeTab]) {
      return <EstruturasCalculator config={config} inicial={SUB_ESTRUTURA[activeTab]} />;
    }
    switch (activeTab) {
      case 'adesivos':
        return <AdesivosCalculator config={config.adesivo} etiquetasConfig={config.etiquetas} />;
      case 'lona':
        return <LonaCalculator config={config.lona} />;
      case 'placas':
        return <PlacasCalculator configPS={config.placaPS} configACM={config.placaACM} />;
      case 'letra-caixa':
        return <LetraCaixaCalculator config={config.letraCaixa} />;
      case 'vidro':
        return <VidroCalculator />;
      case 'laser':
        return <LaserManualCalculator config={config.laser} />;
      case 'dtf':
        return <DtfManualCalculator config={config.dtf} />;
      case 'loja':
        return <LojaGrafica />;
      case 'grafica':
        return <GraficaCalculator config={config.grafica} />;
      default:
        return <AdesivosCalculator config={config.adesivo} etiquetasConfig={config.etiquetas} />;
    }
  };

  if (showGuia) {
    return <GuiaPanel onClose={() => setShowGuia(false)} />;
  }

  if (showSettings) {
    return (
      <SettingsPanel
        config={config}
        onSave={(c) => { setConfig(c); setShowSettings(false); }}
        onClose={() => setShowSettings(false)}
        secaoInicial={secaoConfig}
      />
    );
  }

  /*
   * O provedor de taxas precisa existir AQUI tambem, nao so no `Index.tsx`.
   * Sem ele o simulador caia no padrao do contexto, entao o caminho
   * "editar a taxa em Configuracoes -> a calculadora usar a taxa nova" era o
   * unico do app que nenhum teste conseguia percorrer: o preview mostrava
   * sempre a tabela de fabrica, mesmo depois de salvar outra.
   * Enquanto ninguem edita, o valor e identico ao padrao -- `config` comeca
   * como `defaultConfig`.
   */
  return (
    <ParcelamentoProvider taxas={config.cartaoCredito} taxasLink={config.linkPagamento}>
      <NotaFiscalProvider notaFiscal={config.notaFiscal}>
    <div className="min-h-screen bg-gray-50">
      <ModernHeader
        onSettingsClick={() => { setSecaoConfig(undefined); setShowSettings(true); }}
        onGuiaClick={() => setShowGuia(true)}
      />
      <PaletaComandos
        onIrParaAba={setActiveTab}
        onAbrirConfiguracoes={(secao) => { setSecaoConfig(secao); setShowSettings(true); }}
        onAbrirGuia={() => setShowGuia(true)}
      />
      <ModernTabs activeTab={SUB_ESTRUTURA[activeTab] ? 'estruturas' : activeTab} onTabChange={setActiveTab} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <ModernCalculatorWrapper title={TITLES[activeTab]}>{render()}</ModernCalculatorWrapper>
      </div>
      <CotacaoBar />
    </div>
    </NotaFiscalProvider>
    </ParcelamentoProvider>
  );
};

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <CotacaoProvider>
      <Sonner />
      <Preview />
    </CotacaoProvider>
  </AuthProvider>
);

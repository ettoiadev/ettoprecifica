
import React, { useState, useEffect } from 'react';
import AdesivosCalculator from '../components/calculators/AdesivosCalculator';
import LonaCalculator from '../components/calculators/LonaCalculator';
import PlacasCalculator from '../components/calculators/PlacasCalculator';
import EstruturasCalculator from '../components/calculators/EstruturasCalculator';
import LetraCaixaCalculator from '../components/calculators/LetraCaixaCalculator';
import VidroCalculator from '../components/calculators/VidroCalculator';
import LaserManualCalculator from '../components/calculators/LaserManualCalculator';
import DtfManualCalculator from '../components/calculators/DtfManualCalculator';
import GraficaCalculator from '../components/calculators/GraficaCalculator';
import LojaGrafica from '../components/loja/LojaGrafica';
import SettingsPanel from '../components/SettingsPanel';
import GuiaPanel from '../components/guia/GuiaPanel';
import ModernHeader from '../components/ModernHeader';
import ModernTabs from '../components/ModernTabs';
import ModernCalculatorWrapper from '../components/ModernCalculatorWrapper';
import CotacaoBar from '../components/CotacaoBar';
import PaletaComandos from '../components/PaletaComandos';
import { ParcelamentoProvider } from '../contexts/ParcelamentoContext';
import { NotaFiscalProvider } from '../contexts/NotaFiscalContext';
import { PricingConfig, defaultConfig } from '../types/pricing';
import { migrateConfig } from '../utils/productOptions';
import { useAuth } from '../contexts/AuthContext';
import { configService } from '../services/supabase/configService';
import { toast } from 'sonner';

const Index = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('adesivos');
  const [showSettings, setShowSettings] = useState(false);
  // seção que Configurações abre; a paleta de comandos leva direto a uma
  const [secaoConfig, setSecaoConfig] = useState<string | undefined>();
  const [showGuia, setShowGuia] = useState(false);
  const [config, setConfig] = useState<PricingConfig>(migrateConfig(defaultConfig));

  useEffect(() => {
    const loadConfig = async () => {
      if (!user) return;

      /*
       * Mescla UMA seção. Existe como função genérica só por causa do tipo:
       * escrito direto no laço, `merged[key] = ... as PricingConfig[typeof key]`
       * não compila, porque `key` ali é a UNIÃO de todas as chaves e o destino
       * passa a exigir a interseção de todos os tipos de seção. Com `K` fixado
       * pelo genérico, a chave é uma só e a atribuição fecha.
       *
       * Eram 3 dos 3 erros de tipo que o projeto carregava. Ficaram escondidos
       * enquanto o comando de typecheck era `tsc --noEmit` puro, que não
       * compila arquivo nenhum neste repo. O comportamento em execução é o
       * mesmo de antes: mesmas duas condições, mesmo espalhamento.
       */
      const mesclarSecao = <K extends keyof PricingConfig>(
        destino: PricingConfig,
        chave: K,
        padrao: PricingConfig,
        carregado: unknown
      ): void => {
        if (carregado && typeof carregado === 'object' && !Array.isArray(carregado)) {
          destino[chave] = { ...padrao[chave], ...(carregado as object) } as PricingConfig[K];
        } else if (carregado !== undefined) {
          destino[chave] = carregado as PricingConfig[K];
        }
      };

      // Função para fazer deep merge de configurações
      const deepMergeConfig = (defaultCfg: PricingConfig, loadedCfg: unknown): PricingConfig => {
        const merged = { ...defaultCfg };
        const carregado = (loadedCfg || {}) as Record<string, unknown>;

        // Para cada seção, fazer merge profundo
        (Object.keys(defaultCfg) as (keyof PricingConfig)[]).forEach((key) => {
          mesclarSecao(merged, key, defaultCfg, carregado[key]);
        });

        return merged;
      };

      try {
        const supabaseConfig = await configService.getPricingConfig(user.id);

        if (supabaseConfig) {
          // Deep merge com defaultConfig para garantir que novos campos sejam incluídos
          const mergedConfig = migrateConfig(deepMergeConfig(defaultConfig, supabaseConfig));
          setConfig(mergedConfig);
        } else {
          const savedConfig = localStorage.getItem('pricingConfig');
          if (savedConfig) {
            const localConfig = JSON.parse(savedConfig);
            // Deep merge com defaultConfig para garantir que novos campos sejam incluídos
            const mergedConfig = migrateConfig(deepMergeConfig(defaultConfig, localConfig));
            setConfig(mergedConfig);
            await configService.savePricingConfig(user.id, mergedConfig);
          }
        }
      } catch (error) {
        console.error('Erro ao carregar configurações:', error);
        const savedConfig = localStorage.getItem('pricingConfig');
        if (savedConfig) {
          const localConfig = JSON.parse(savedConfig);
          // Deep merge com defaultConfig para garantir que novos campos sejam incluídos
          const mergedConfig = migrateConfig(deepMergeConfig(defaultConfig, localConfig));
          setConfig(mergedConfig);
        }
      }
    };

    loadConfig();
  }, [user]);

  const saveConfig = async (newConfig: PricingConfig) => {
    if (!user) {
      toast.error('Você precisa estar logado');
      return;
    }

    try {
      await configService.savePricingConfig(user.id, newConfig);
      setConfig(newConfig);
      localStorage.setItem('pricingConfig', JSON.stringify(newConfig));
      toast.success('Configurações salvas com sucesso!');
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast.error('Erro ao salvar configurações');
    }
  };

  const getTabTitle = () => {
    const titles: Record<string, string> = {
      'adesivos': 'Calculadora de Adesivos',
      'lona': 'Calculadora de Lona',
      'placas': 'Calculadora de Placas',
      'estruturas': 'Fachada, Toldo, Luminoso e Cavaletes',
      'letra-caixa': 'Calculadora de Letra Caixa',
      'vidro': 'Calculadora de Vidro Temperado',
      'laser': 'Calculadora de Laser',
      'dtf': 'Calculadora de DTF',
      'loja': 'Gráfica',
      'grafica': 'Calculadora de Gráfica Rápida',
    };
    return titles[activeTab];
  };

  const renderCalculator = () => {
    switch (activeTab) {
      case 'adesivos':
        return <AdesivosCalculator config={config.adesivo} etiquetasConfig={config.etiquetas} />;
      case 'lona':
        return <LonaCalculator config={config.lona} />;
      case 'placas':
        return <PlacasCalculator configPS={config.placaPS} configACM={config.placaACM} />;
      case 'estruturas':
        return <EstruturasCalculator config={config} />;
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
        onSave={saveConfig}
        onClose={() => setShowSettings(false)}
        secaoInicial={secaoConfig}
      />
    );
  }

  return (
    /*
     * A tabela de taxas do cartão desce por contexto porque TODAS as
     * calculadoras simulam parcelamento — passar prop a prop seria 14
     * assinaturas e 14 chamadas aqui, sem ganho.
     */
    <ParcelamentoProvider taxas={config.cartaoCredito} taxasLink={config.linkPagamento}>
      <NotaFiscalProvider notaFiscal={config.notaFiscal}>
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <ModernHeader
        onSettingsClick={() => { setSecaoConfig(undefined); setShowSettings(true); }}
        onGuiaClick={() => setShowGuia(true)}
      />

      {/* Ctrl+K: pula para qualquer aba, sub-aba ou seção de Configurações */}
      <PaletaComandos
        onIrParaAba={setActiveTab}
        onAbrirConfiguracoes={(secao) => { setSecaoConfig(secao); setShowSettings(true); }}
        onAbrirGuia={() => setShowGuia(true)}
      />

      {/* Tab Navigation */}
      <ModernTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Calculator Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <ModernCalculatorWrapper title={getTabTitle()}>
          {renderCalculator()}
        </ModernCalculatorWrapper>
      </div>

      {/* Carrinho de cotação (acumula itens de qualquer aba) */}
      <CotacaoBar />
    </div>
    </NotaFiscalProvider>
    </ParcelamentoProvider>
  );
};

export default Index;

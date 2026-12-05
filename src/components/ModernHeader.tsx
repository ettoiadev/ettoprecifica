
import React from 'react';
import { Calculator, Settings, Download, BookOpen, Search } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { useBudgets } from '../hooks/useBudgets';
import { envLabel, isProduction, versionLabel } from '../lib/version';
import { abrirPaleta, atalhoPaleta } from './PaletaComandos';

interface ModernHeaderProps {
  onSettingsClick: () => void;
  onGuiaClick: () => void;
}

const ModernHeader: React.FC<ModernHeaderProps> = ({ onSettingsClick, onGuiaClick }) => {
  const { currentBudget, exportToPDF } = useBudgets();

  const handleExport = () => {
    if (currentBudget) {
      exportToPDF(currentBudget);
    }
  };

  return (
    /*
     * Marca e abas são duas barras fixas empilhadas (esta em `top-0`, a de
     * abas logo abaixo). Antes só esta grudava: ao rolar uma lista longa
     * — o Laser tem 16 materiais — as abas sumiam e trocar de produto exigia
     * voltar ao topo.
     *
     * A altura caiu de ~72px para ~56px: título menor, `py` menor e o seletor
     * de ambiente ao lado do nome em vez de abaixo. Somada à faixa de abas,
     * o chrome foi de ~148px para ~108px, que é o que a variável `--chrome-h`
     * declara para o painel de orçamento se posicionar.
     */
    <header className="sticky top-0 z-50 h-14 bg-background/85 backdrop-blur-xl border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
        {/*
          * `min-w-0` nos contêineres do título e `shrink-0` nos botões: sem
          * isso o bloco do título não encolhe abaixo do próprio conteúdo e
          * empurra os botões para fora da tela. No celular a página inteira
          * rolava 22px de lado — exatamente a largura do selo de ambiente, que
          * aparece fora de produção. Era invisível no site publicado e
          * atrapalhava justamente quem confere um Preview Deploy.
          */}
        <div className="flex justify-between items-center gap-3 h-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="grid place-items-center w-8 h-8 rounded-lg bg-primary shrink-0">
              <Calculator className="w-[18px] h-[18px] text-primary-foreground" />
            </div>
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-foreground truncate">
                Precificação CV
              </h1>
              <span className="text-[11px] text-muted-foreground tabular shrink-0 hidden sm:inline">
                {versionLabel()}
              </span>
              {!isProduction && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-medium shrink-0">
                  {envLabel()}
                </Badge>
              )}
            </div>
            {currentBudget && (
              <span className="text-sm text-muted-foreground truncate hidden md:inline border-l border-border pl-2.5 ml-0.5">
                {currentBudget.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/*
              * Atalho para a paleta de comandos. Parece um campo de busca de
              * propósito: é o gesto que o vendedor já conhece de outros apps,
              * e dá um alvo clicável para quem não vai descobrir o Ctrl+K
              * sozinho. No celular vira só a lupa — texto e tecla não cabem,
              * e lá não há teclado para o atalho.
              */}
            <button
              type="button"
              onClick={abrirPaleta}
              aria-label="Buscar aba ou configuração"
              className="flex items-center gap-2 h-8 rounded-lg border border-input bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground px-2 lg:pl-2.5 lg:pr-2 lg:w-56"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline text-sm">Buscar…</span>
              <kbd className="hidden lg:inline ml-auto rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {atalhoPaleta()}
              </kbd>
            </button>

            {currentBudget && (
              <Button variant="ghost" size="sm" onClick={handleExport} className="h-8 px-2.5">
                <Download className="w-4 h-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Exportar</span>
              </Button>
            )}

            <Button variant="ghost" size="sm" onClick={onGuiaClick} className="h-8 px-2.5">
              <BookOpen className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Guia</span>
            </Button>

            <Button variant="ghost" size="sm" onClick={onSettingsClick} className="h-8 px-2.5">
              <Settings className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Configurações</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default ModernHeader;

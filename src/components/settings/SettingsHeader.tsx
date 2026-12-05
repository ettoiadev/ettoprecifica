
import React from 'react';
import { Settings, Save, X, Search } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface SettingsHeaderProps {
  onSave: () => void;
  onClose: () => void;
  search: string;
  onSearchChange: (value: string) => void;
}

const SettingsHeader: React.FC<SettingsHeaderProps> = ({ onSave, onClose, search, onSearchChange }) => {
  return (
    /*
      * Mesma altura e mesmo peso da barra da aplicação (`ModernHeader`): antes
      * eram 80px com título `text-2xl` contra 56px e `text-base` do app, e
      * abrir Configurações parecia entrar em outro produto.
      */
    <div className="sticky top-0 z-50 bg-background/85 backdrop-blur-xl border-b border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between md:h-14 md:py-0">
          <div className="flex items-center gap-2.5">
            <div className="grid place-items-center w-8 h-8 rounded-lg bg-primary shrink-0">
              <Settings className="w-[18px] h-[18px] text-primary-foreground" />
            </div>
            <h1 className="text-base font-semibold tracking-tight text-foreground">
              Configurações
            </h1>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar seção..."
                aria-label="Buscar seção"
                className="h-9 pl-9 bg-muted/40"
              />
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Cancelar" className="h-9 shrink-0">
              <X className="w-4 h-4 md:mr-1.5" />
              <span className="hidden md:inline">Cancelar</span>
            </Button>
            <Button
              size="sm"
              onClick={onSave}
              aria-label="Salvar configurações"
              className="h-9 shrink-0"
            >
              <Save className="w-4 h-4 md:mr-1.5" />
              <span className="hidden md:inline">Salvar</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsHeader;

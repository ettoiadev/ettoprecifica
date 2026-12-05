
import React from 'react';
import { Card } from './ui/card';

interface ModernCalculatorWrapperProps {
  children: React.ReactNode;
  title?: string;
}

const ModernCalculatorWrapper: React.FC<ModernCalculatorWrapperProps> = ({
  children,
  title
}) => {
  return (
    /*
     * O título da aba e a superfície de trabalho são um bloco só. Antes havia
     * `space-y-6` entre eles e `text-2xl` no título: somado ao chrome, a
     * primeira linha útil da tela começava depois de ~218px. Com o chrome mais
     * baixo e este espaço menor, começa em ~150px — quase 70px a mais de
     * conteúdo visível, que num tablet de balcão é um campo inteiro.
     *
     * `text-xl` em vez de `text-2xl`: a aba já está marcada na faixa acima, e
     * o título aqui confirma onde se está — não precisa competir com o preço,
     * que é o maior número da tela e deve continuar sendo.
     */
    <div className="space-y-4">
      {title && (
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h2>
      )}

      <Card className="rounded-xl p-4 sm:p-6">
        <div className="space-y-6">
          {children}
        </div>
      </Card>
    </div>
  );
};

export default ModernCalculatorWrapper;


import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { CurrencyInput } from '../ui/currency-input';
import { PercentageInput } from '../ui/percentage-input';
import { NumberInput } from '../ui/number-input';
import CustomVariationsManager from './CustomVariationsManager';
import FaixasAlturaManager from './FaixasAlturaManager';
import FaixasQuantidadeManager from './FaixasQuantidadeManager';

interface ListManagerDef {
  key: string;
  label: string;
  addLabel: string;
  unitDefault?: string;
  showCategory?: boolean;
  showMinPrice?: boolean;
  showDescription?: boolean;
  showReorder?: boolean;
}

// Seções com listas editáveis (CRUD) e a quais chaves da config elas apontam.
// Adesivos: lista `itens` (tipos de adesivo) com renomear, reordenar (↑/↓),
// descrição e preço — a ordem e os nomes refletem na aba Adesivos.
const LIST_MANAGERS: Record<string, ListManagerDef[]> = {
  letraCaixa: [
    { key: 'pvcEspessuras', label: 'Espessuras de PVC (R$/m² da placa)', addLabel: 'Adicionar espessura', unitDefault: 'm²', showReorder: true },
  ],
  adesivo: [
    { key: 'itens', label: 'Tipos de adesivo', addLabel: 'Adicionar tipo', unitDefault: 'm²', showDescription: true, showReorder: true },
  ],
  lona: [
    { key: 'itens', label: 'Acabamentos de lona', addLabel: 'Adicionar acabamento', unitDefault: 'm²', showDescription: true, showReorder: true },
  ],
  placaPS: [
    { key: 'itens', label: 'Tipos de placa PS', addLabel: 'Adicionar tipo', unitDefault: 'm²', showDescription: true, showReorder: true },
  ],
  placaACM: [
    { key: 'itens', label: 'Materiais de ACM', addLabel: 'Adicionar material', unitDefault: 'm²', showDescription: true, showReorder: true },
  ],
  fachada: [
    { key: 'itens', label: 'Tipos de fachada', addLabel: 'Adicionar tipo', unitDefault: 'm²', showMinPrice: true, showDescription: true, showReorder: true },
  ],
  laser: [
    { key: 'itens', label: 'Materiais de laser', addLabel: 'Adicionar material', unitDefault: 'm²', showCategory: true, showDescription: true, showReorder: true },
  ],
  dtf: [
    { key: 'itens', label: 'Tipos de DTF', addLabel: 'Adicionar tipo', unitDefault: 'm', showDescription: true, showReorder: true },
  ],
  /*
   * Gráfica tem DUAS listas: formato pronto (por folha) e material por m². São
   * unidades de cobrança diferentes, então não cabem na mesma lista — o
   * vendedor não saberia se R$ 28,00 é a folha ou o metro quadrado.
   */
  grafica: [
    { key: 'folhas', label: 'Formatos prontos (R$ por folha)', addLabel: 'Adicionar formato', unitDefault: 'folha', showCategory: true, showDescription: true, showReorder: true },
    { key: 'rolo', label: 'Materiais por m² (medida livre)', addLabel: 'Adicionar material', unitDefault: 'm²', showDescription: true, showReorder: true },
  ],
};

/*
 * Campos da pintura da Letra Caixa que são NÚMERO, não dinheiro: o preço da
 * lata é moeda, mas litros, rendimento, demãos e multiplicador não. A mesma
 * lista existe em `configUtils.ts`, que é quem converte config <-> texto.
 */
const PINTURA_NUMEROS = new Set([
  'pinturaVolumeLataL',
  'pinturaRendimentoM2L',
  'pinturaDemaos',
  'pinturaMultiplicador',
]);

/*
 * Minutos de bancada por peça na dificuldade do recorte: é tempo, não
 * dinheiro. Sem isto apareceriam como "R$ 8,00" em Configurações. A mesma
 * lista existe em `configUtils.ts`, que converte config <-> texto.
 * `acabamentoHora` FICA DE FORA de propósito: aquele é R$/hora, é moeda.
 */
const DIFICULDADE_MINUTOS = new Set([
  'dificuldadeMedioMin',
  'dificuldadeComplexoMin',
  'dificuldadeMuitoComplexoMin',
]);

interface ConfigSectionProps {
  title: string;
  section: string;
  fields: Array<{key: string, label: string, unit?: string}>;
  /*
   * `any` é deliberado aqui: a tela de Configurações percorre a config por
   * NOME de seção e de campo, vindos de `settingsConfig.ts`, inclusive com
   * caminho aninhado ("pai.filho"). Não há tipo estático que descreva isso sem
   * encher o percurso de casts — e esta é a mesma família de código do
   * `deepMergeConfig`, que é load-bearing e não tem teste. Tipar por tipar aqui
   * trocaria risco real por um aviso de lint.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  editConfig: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateConfig: (section: string, field: string, value: any) => void;
}

/*
 * Avisos do campo de alíquota de NF.
 *
 * 0% é configuração legítima (quem não emite nota), então **não é erro** — mas
 * precisa ser dito, porque nessa hora "com nota" e "sem nota" passam a ser o
 * mesmo preço e o desconto de dispensar a nota some da tela.
 *
 * Acima de 30% o aviso é de erro de digitação, e o caso real é um só: esquecer
 * a vírgula. "935" em vez de "9,35" multiplicaria o preço por 10,35 em todas as
 * abas manuais, e o campo aceita até 999,99.
 */
const AvisoNotaFiscal: React.FC<{ valor: unknown }> = ({ valor }) => {
  const n = parseFloat(String(valor ?? '').replace(',', '.'));
  return (
    <div className="mt-3 space-y-2 text-xs">
      <p className="text-gray-500">
        Vale para os produtos de preço manual: Adesivos, Lona, Placas, Fachada, Toldo, Laser, DTF,
        Etiquetas, Gráfica e Letra Caixa no modo manual. As abas calculadas pelo motor (Vidro,
        Luminoso, Cavaletes, Recorte 1 e 2 cores) seguem com os 9,31% que vêm da própria tabela de
        preços — esse número não é calculado aqui.
      </p>
      {Number.isFinite(n) && n === 0 && (
        <p className="text-amber-600">
          Com 0% o preço “com nota” fica igual ao “sem nota”, e a caixa de nota fiscal das
          calculadoras deixa de mudar o valor.
        </p>
      )}
      {Number.isFinite(n) && n > 30 && (
        <p className="text-amber-600">
          {n.toLocaleString('pt-BR')}% é muito acima de uma alíquota de serviço — confira se não
          faltou a vírgula.
        </p>
      )}
    </div>
  );
};

const ConfigSection = React.memo<ConfigSectionProps>(({ title, section, fields, editConfig, updateConfig }) => {
  const getFieldValue = (field: string) => {
    if (field.includes('.')) {
      const [parentField, childField] = field.split('.');
      return editConfig[section]?.[parentField]?.[childField] || '';
    }
    return editConfig[section]?.[field] || '';
  };

  const handleFieldChange = (field: string, value: string) => {
    if (field.includes('.')) {
      const [parentField, childField] = field.split('.');
      // Create nested object update
      const currentParent = editConfig[section]?.[parentField] || {};
      const updatedParent = { ...currentParent, [childField]: value };
      updateConfig(section, parentField, updatedParent);
    } else {
      updateConfig(section, field, value);
    }
  };

  const isPercentageField = (sectionName: string, fieldKey: string) => {
    // Nota Fiscal
    if (sectionName === 'notaFiscal' && fieldKey === 'percentual') {
      return true;
    }

    // Percentual de nota fiscal dos produtos com preço manual (Lona, Adesivos, Placas)
    if (fieldKey === 'notaFiscalPercentual') {
      return true;
    }

    // Adicional da retroiluminada é percentual, não R$
    if (sectionName === 'letraCaixa' && fieldKey === 'retroPercentual') {
      return true;
    }

    // Todos os campos de Cartão de Crédito e de Link de pagamento
    if (sectionName === 'cartaoCredito' || sectionName === 'linkPagamento') {
      return true;
    }
    
    return false;
  };

  const isMeasurementField = (sectionName: string, fieldKey: string) => {
    // Campos de comprimento da estrutura metálica em Fachada e Luminoso
    if ((sectionName === 'fachada' || sectionName === 'luminoso') && 
        fieldKey.includes('comprimentoBarra')) {
      return true;
    }
    // Pintura da Letra Caixa: litros, m²/L, demãos e multiplicador são número
    // puro. Sem isto apareceriam como "R$ 0,90", "R$ 9,00", "R$ 2,50".
    if (sectionName === 'letraCaixa' && PINTURA_NUMEROS.has(fieldKey)) {
      return true;
    }
    if (sectionName === 'adesivo' && DIFICULDADE_MINUTOS.has(fieldKey)) {
      return true;
    }
    return false;
  };

  // Gerenciadores de lista (CRUD) por seção. Cada item aponta para uma lista
  // ProductVariation[] dentro da config da seção.
  const sectionListManagers = LIST_MANAGERS[section] || [];

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-xl font-semibold text-gray-900">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map(field => (
            <label key={`${section}-${field.key}`} className="space-y-2 block">
              <span className="block text-sm font-medium text-foreground">
                {field.label} {field.unit && `(${field.unit})`}
              </span>
              {isPercentageField(section, field.key) ? (
                <PercentageInput
                  value={getFieldValue(field.key)}
                  onChange={(value) => handleFieldChange(field.key, value)}
                  className="hover:bg-background/70"
                />
              ) : isMeasurementField(section, field.key) ? (
                <NumberInput
                  value={getFieldValue(field.key)}
                  onChange={(value) => handleFieldChange(field.key, value)}
                  placeholder="0,00"
                  className="hover:bg-background/70"
                />
              ) : (
                <CurrencyInput
                  value={getFieldValue(field.key)}
                  onChange={(value) => handleFieldChange(field.key, value)}
                  placeholder="R$ 0,00"
                  className="hover:bg-background/70"
                />
              )}
            </label>
          ))}
        </div>
        
        {sectionListManagers.map((mgr) => (
          <CustomVariationsManager
            key={mgr.key}
            variations={editConfig[section]?.[mgr.key] || []}
            sectionName={title}
            onChange={(list) => updateConfig(section, mgr.key, list)}
            label={mgr.label}
            addLabel={mgr.addLabel}
            unitDefault={mgr.unitDefault}
            showCategory={mgr.showCategory}
            showMinPrice={mgr.showMinPrice}
            showDescription={mgr.showDescription}
            showReorder={mgr.showReorder}
          />
        ))}

        {/* As faixas de altura têm dois números por linha e não cabem no
            gerenciador genérico — ver FaixasAlturaManager. */}
        {section === 'letraCaixa' && (
          <FaixasAlturaManager
            materiais={editConfig[section]?.materiais || []}
            onChange={(lista) => updateConfig(section, 'materiais', lista)}
          />
        )}

        {/* Faixas de quantidade da Gráfica: dois números por linha, mesma razão
            de não cabe no gerenciador genérico — ver FaixasQuantidadeManager. */}
        {section === 'grafica' && (
          <FaixasQuantidadeManager
            folhas={editConfig[section]?.folhas || []}
            onChange={(lista) => updateConfig(section, 'folhas', lista)}
          />
        )}
        {/* Nota fiscal: o campo é um imposto, então o que a tela precisa dizer
            é (a) até onde ele alcança e (b) quando o número digitado não
            parece alíquota. Não trava nada — só ele sabe a alíquota real. */}
        {section === 'notaFiscal' && <AvisoNotaFiscal valor={editConfig[section]?.percentual} />}
      </CardContent>
    </Card>
  );
});

ConfigSection.displayName = 'ConfigSection';

export default ConfigSection;

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { formatCurrency } from '../../types/pricing';
import type { FaixaQuantidade, ProductVariation } from '../../types/pricing';

/*
 * Editor das faixas de quantidade da Gráfica (desconto por volume).
 *
 * Existe em vez de entrar no `CustomVariationsManager` pelo mesmo motivo do
 * `FaixasAlturaManager`: uma faixa tem DOIS números com significados diferentes
 * (a partir de quantas unidades ela vale, e o preço unitário nela), e o manager
 * genérico tem um campo de preço só. Ele também é compartilhado por 9 seções —
 * somar uma lista dinâmica dentro do diálogo dele cobraria o risco das outras
 * oito para resolver um problema de uma.
 *
 * A faixa que se aplica é a de MAIOR "a partir de" que não passa da quantidade
 * pedida (ver `precoPorQuantidade`). Não existe teto: pedido grande não pode
 * ficar sem preço.
 */

interface Props {
  folhas: ProductVariation[];
  onChange: (folhas: ProductVariation[]) => void;
}

const numeroBr = (v: number): string => (v === 0 ? '' : String(v).replace('.', ','));
const paraNumero = (v: string): number => parseFloat(v.replace(',', '.')) || 0;

const novaFaixa = (faixas: FaixaQuantidade[]): FaixaQuantidade => {
  const maior = faixas.reduce((m, f) => Math.max(m, f.aPartirDe), 0);
  return {
    id: `q${Date.now()}${Math.floor(Math.random() * 1000)}`,
    aPartirDe: maior > 0 ? maior * 2 : 10,
    price: 0,
  };
};

const Escada: React.FC<{
  item: ProductVariation;
  onChange: (faixas: FaixaQuantidade[]) => void;
}> = ({ item, onChange }) => {
  const faixas = item.faixas ?? [];
  const ordenadas = [...faixas].sort((a, b) => a.aPartirDe - b.aPartirDe);

  const mudar = (id: string, campo: 'aPartirDe' | 'price', valor: string) =>
    onChange(faixas.map((f) => (f.id === id ? { ...f, [campo]: paraNumero(valor) } : f)));

  /*
   * Escada que SOBE é quase sempre erro de digitação: faixa de volume mais
   * cara que o avulso faria o pedido grande sair mais caro que o pequeno. Não
   * trava — pode haver motivo —, mas avisa.
   */
  const sobe = ordenadas.some((f, i) => i > 0 && f.price > ordenadas[i - 1].price);
  const temZero = faixas.some((f) => f.price <= 0);

  return (
    <div className="rounded-lg border border-gray-200 p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-gray-900">{item.label}</div>
          {item.category && <div className="text-xs text-gray-500">{item.category}</div>}
        </div>
        <div className="text-sm text-gray-600 tabular-nums">
          {formatCurrency(item.price)} <span className="text-xs text-gray-400">avulso</span>
        </div>
      </div>

      {faixas.length === 0 ? (
        <div className="text-xs text-gray-500">
          Preço único: toda quantidade sai a {formatCurrency(item.price)} cada.
        </div>
      ) : (
        <div className="space-y-2">
          {faixas.map((f) => (
            <div key={f.id} className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor={`de-${item.id}-${f.id}`} className="block text-xs text-gray-500 mb-1">
                  A partir de (un)
                </label>
                <Input
                  id={`de-${item.id}-${f.id}`}
                  inputMode="numeric"
                  value={numeroBr(f.aPartirDe)}
                  onChange={(e) => mudar(f.id, 'aPartirDe', e.target.value)}
                  placeholder="1"
                />
              </div>
              <div className="flex-1">
                <label htmlFor={`pr-${item.id}-${f.id}`} className="block text-xs text-gray-500 mb-1">
                  R$ cada
                </label>
                <Input
                  id={`pr-${item.id}-${f.id}`}
                  inputMode="decimal"
                  value={numeroBr(f.price)}
                  onChange={(e) => mudar(f.id, 'price', e.target.value)}
                  placeholder="0,00"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Excluir faixa a partir de ${f.aPartirDe} unidades de ${item.label}`}
                onClick={() => onChange(faixas.filter((x) => x.id !== f.id))}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
          {sobe && (
            <div className="text-xs text-amber-600">
              Uma das faixas é mais cara que a anterior — o pedido grande sairia mais caro que o
              pequeno. Confira os valores.
            </div>
          )}
          {temZero && (
            <div className="text-xs text-amber-600">
              Faixa com preço zerado: o orçamento fica retido nessa quantidade, em vez de sair de
              graça.
            </div>
          )}
        </div>
      )}

      <Button type="button" variant="outline" onClick={() => onChange([...faixas, novaFaixa(faixas)])}>
        <Plus className="w-4 h-4" /> Adicionar faixa
      </Button>
    </div>
  );
};

const FaixasQuantidadeManager: React.FC<Props> = ({ folhas, onChange }) => {
  const mudarItem = (id: string, faixas: FaixaQuantidade[]) =>
    onChange(folhas.map((o) => (o.id === id ? { ...o, faixas } : o)));

  return (
    <div className="mt-6 space-y-4">
      <div>
        <div className="text-base font-semibold text-gray-900">
          Faixas de quantidade (desconto por volume)
        </div>
        <div className="text-xs text-gray-500">
          Vale a faixa de <strong>maior “a partir de”</strong> que não passa da quantidade pedida.
          Item sem faixa usa o preço avulso em toda quantidade. Plotagem de projeto e papel seda
          vêm sem faixa de propósito — a plotagem porque o mercado não dá desconto por volume, e o
          papel seda porque já tem três itens separados por tiragem.
        </div>
      </div>

      {folhas.map((o) => (
        <Escada key={o.id} item={o} onChange={(faixas) => mudarItem(o.id, faixas)} />
      ))}
    </div>
  );
};

export default FaixasQuantidadeManager;

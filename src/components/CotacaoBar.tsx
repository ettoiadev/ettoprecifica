import React, { useState } from 'react';
import { Trash2, X, ShoppingCart, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useCotacao } from '../contexts/CotacaoContext';
import { formatCurrency } from '../types/pricing';
import { CalcCheckbox } from './calculators/CalcControls';
import { useParcelamento, ParcelamentoBox } from './calculators/Parcelamento';
import { Button } from './ui/button';

/*
 * Box de "carrinho de cotação": lista os itens adicionados de qualquer
 * calculadora, com preço sem/com nota, totais, parcelamento do total e os
 * botões de copiar e limpar.
 *
 * Por que as duas colunas continuam à vista aqui, ao contrário da cópia: o
 * carrinho é tela INTERNA, do vendedor. O "sem nota" é o desconto que ele pode
 * oferecer, e ver os dois lado a lado é justamente o uso. O que não pode é
 * esse número sair da empresa — e é por isso que a CÓPIA emite um valor só.
 *
 * A caixa de nota fiscal decide QUAL dos dois a cópia usa. Ela existe porque o
 * carrinho acumula itens de várias abas e guarda os dois preços de cada um
 * (`handleAddCotacao` manda sempre o par), então, diferente de uma
 * calculadora, aqui não há como saber o que o vendedor escolheu na hora de
 * adicionar. Padrão ligado, como em todas as calculadoras.
 */
const CotacaoBar: React.FC = () => {
  const { itens, removeItem, limpar, totalSemNota, totalComNota } = useCotacao();
  const [incluirNota, setIncluirNota] = useState(true);

  const total = incluirNota ? totalComNota : totalSemNota;
  const parc = useParcelamento(total);

  if (itens.length === 0) return null;

  const handleCopy = () => {
    /*
     * Cópia LIMPA, no mesmo formato das calculadoras individuais: só o que o
     * cliente precisa ler. Sem "com/sem nota", sem linha de desconto e com UM
     * valor por item — foi pedido explícito do Étto em 15/08/26 ("não posso
     * oferecer desconto sem Nota Fiscal aparecendo na cópia").
     *
     * Os itens vão numerados porque o cliente responde apontando ("tira o 2").
     */
    const linhas = itens.map(
      (item, i) =>
        `${i + 1}. ${item.descricao} — ${formatCurrency(
          incluirNota ? item.precoComNota : item.precoSemNota
        )}`
    );
    const texto = [
      'Orçamento',
      '',
      ...linhas,
      '',
      `Total: ${formatCurrency(total)}`,
      ...(parc.linhaCopia ? [parc.linhaCopia] : []),
    ].join('\n');

    navigator.clipboard.writeText(texto).then(
      () => toast.success('Cotação copiada!'),
      () => toast.error('Não foi possível copiar.')
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <div className="bg-white/90 backdrop-blur rounded-2xl border border-gray-200 shadow-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-blue-600" />
            Cotação ({itens.length} {itens.length === 1 ? 'item' : 'itens'})
          </h3>
          <button
            type="button"
            onClick={limpar}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Limpar
          </button>
        </div>

        {/* Cabeçalho da tabela */}
        <div className="hidden sm:grid grid-cols-[1fr_auto_auto_2rem] gap-4 px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          <span>Item</span>
          <span className="text-right w-32">Sem nota</span>
          <span className="text-right w-32">Com nota</span>
          <span />
        </div>

        <div className="divide-y divide-gray-100">
          {itens.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-[1fr_auto_2rem] sm:grid-cols-[1fr_auto_auto_2rem] gap-2 sm:gap-4 items-center px-3 py-3"
            >
              <span className="text-sm text-gray-800">{item.descricao}</span>
              <span className="hidden sm:block text-sm text-gray-600 text-right w-32">
                {formatCurrency(item.precoSemNota)}
              </span>
              <span className="text-sm text-gray-900 font-medium text-right w-32">
                <span className="sm:hidden text-xs text-gray-400 mr-1">c/ nota</span>
                {formatCurrency(item.precoComNota)}
              </span>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={`Remover ${item.descricao}`}
                className="justify-self-end p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Totais */}
        <div className="mt-4 pt-4 border-t border-gray-200 flex flex-col sm:flex-row sm:justify-end gap-2 sm:gap-8">
          <div className="text-sm text-gray-600">
            Total sem nota:{' '}
            <span className="font-semibold text-gray-900">{formatCurrency(totalSemNota)}</span>
          </div>
          <div className="text-sm text-gray-600">
            Total com nota:{' '}
            <span className="font-bold text-blue-600 text-base">{formatCurrency(totalComNota)}</span>
          </div>
        </div>

        {/* Fechamento: o que vai na cópia, parcelamento do total e os botões */}
        <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] gap-4 lg:gap-6">
          <div className="space-y-3">
            {/*
              * Sem `id`: o CalcCheckbox já usa React.useId() por instância.
              *
              * E sem a ALÍQUOTA no rótulo, ao contrário das calculadoras. Lá a
              * tela inteira é de um produto só e a alíquota é uma: a do campo nas
              * manuais, 9,31% nas do motor. Aqui o carrinho junta itens das
              * duas famílias, então cravar um número seria anunciar uma
              * alíquota que não vale para parte da lista — o mesmo defeito de
              * "dois números para a mesma nota" corrigido em 11/11/26. O
              * carrinho não recalcula nada: escolhe entre os dois preços que
              * cada aba já mandou prontos.
              */}
            <CalcCheckbox
              checked={incluirNota}
              onCheckedChange={setIncluirNota}
              className="max-w-md"
            >
              Emitir com nota fiscal
            </CalcCheckbox>
            <p className="text-xs text-gray-500">
              {incluirNota
                ? 'A cópia sai com o total com nota, um valor por item.'
                : `A cópia sai com o total sem nota — desconto de ${formatCurrency(
                    totalComNota - totalSemNota
                  )}, que só aparece aqui.`}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button type="button" onClick={handleCopy} className="sm:w-auto">
                <Copy className="w-4 h-4" /> Copiar cotação
              </Button>
            </div>
          </div>

          {/* id próprio: a calculadora da página já usa o padrão */}
          <ParcelamentoBox parc={parc} id="parcelas-cartao-cotacao" />
        </div>
      </div>
    </div>
  );
};

export default CotacaoBar;

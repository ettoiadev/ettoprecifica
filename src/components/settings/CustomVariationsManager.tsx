import React, { useState } from 'react';
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ProductVariation, formatCurrency } from '../../types/pricing';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

interface CustomVariationsManagerProps {
  variations: ProductVariation[];
  sectionName: string;
  onChange: (variations: ProductVariation[]) => void;
  label?: string;
  addLabel?: string;
  unitDefault?: string;
  showCategory?: boolean;
  /** Exibe o campo "Valor mínimo (R$)" por item (piso do total da linha). */
  showMinPrice?: boolean;
  /** Exibe o campo "Descrição" por item (subtítulo mostrado na frente). */
  showDescription?: boolean;
  /** Exibe as setas ↑/↓ para reordenar os itens (a ordem reflete na frente). */
  showReorder?: boolean;
}

const CustomVariationsManager: React.FC<CustomVariationsManagerProps> = ({
  variations = [],
  sectionName,
  onChange,
  label = 'Variações Customizadas',
  addLabel = 'Adicionar Variação',
  unitDefault = 'm²',
  showCategory = false,
  showMinPrice = false,
  showDescription = false,
  showReorder = false,
}) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingVariation, setEditingVariation] = useState<ProductVariation | null>(null);
  const [formData, setFormData] = useState({ label: '', description: '', price: '', unit: unitDefault, category: '', minPrice: '' });

  const handleOpenDialog = (variation?: ProductVariation) => {
    if (variation) {
      setEditingVariation(variation);
      setFormData({
        label: variation.label,
        description: variation.description || '',
        price: variation.price.toString(),
        unit: variation.unit || unitDefault,
        category: variation.category || '',
        minPrice: variation.minPrice != null ? variation.minPrice.toString() : '',
      });
    } else {
      setEditingVariation(null);
      setFormData({ label: '', description: '', price: '', unit: unitDefault, category: '', minPrice: '' });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingVariation(null);
    setFormData({ label: '', description: '', price: '', unit: unitDefault, category: '', minPrice: '' });
  };

  // Reordena os itens (a ordem reflete na frente).
  const handleMove = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= variations.length) return;
    const updated = [...variations];
    [updated[index], updated[j]] = [updated[j], updated[index]];
    onChange(updated);
  };

  const handleSave = () => {
    if (!formData.label || !formData.price) {
      return;
    }

    const parsedMinPrice = parseFloat(formData.minPrice);
    const newVariation: ProductVariation = {
      id: editingVariation?.id || `custom_${Date.now()}`,
      label: formData.label,
      price: parseFloat(formData.price),
      unit: formData.unit,
      ...(showDescription && formData.description ? { description: formData.description } : {}),
      ...(showCategory && formData.category ? { category: formData.category } : {}),
      ...(showMinPrice && formData.minPrice !== '' && !Number.isNaN(parsedMinPrice)
        ? { minPrice: parsedMinPrice }
        : {}),
    };

    let updatedVariations: ProductVariation[];
    if (editingVariation) {
      // Editar variação existente
      updatedVariations = variations.map((v) =>
        v.id === editingVariation.id ? newVariation : v
      );
    } else {
      // Adicionar nova variação
      updatedVariations = [...variations, newVariation];
    }

    onChange(updatedVariations);
    handleCloseDialog();
  };

  const handleDelete = (id: string) => {
    const updatedVariations = variations.filter((v) => v.id !== id);
    onChange(updatedVariations);
  };

  return (
    <div className="mt-4 pt-4 border-t border-gray-200">
      <div className="flex items-center justify-between mb-3">
        <Label className="text-sm font-semibold text-gray-700">
          {label}
        </Label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleOpenDialog()}
          className="h-8 gap-1"
        >
          <Plus className="w-4 h-4" />
          {addLabel}
        </Button>
      </div>

      {variations.length > 0 && (
        <div className="space-y-2">
          {variations.map((variation, index) => (
            <div
              key={variation.id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
            >
              {showReorder && (
                <div className="flex flex-col mr-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleMove(index, -1)}
                    disabled={index === 0}
                    aria-label={`Mover ${variation.label} para cima`}
                    className="h-5 w-6 p-0 disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleMove(index, 1)}
                    disabled={index === variations.length - 1}
                    aria-label={`Mover ${variation.label} para baixo`}
                    className="h-5 w-6 p-0 disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </Button>
                </div>
              )}
              <div className="flex-1 min-w-0">
                {showCategory && variation.category && (
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                    {variation.category}
                  </div>
                )}
                <div className="font-medium text-sm text-gray-900">
                  {variation.label}
                </div>
                {showDescription && variation.description && (
                  <div className="text-xs text-gray-500">{variation.description}</div>
                )}
              </div>
              {/*
                * Preço à direita, na mesma leitura de coluna do chip da
                * calculadora (`ChipProduto`). Antes ficava no fim de uma
                * terceira linha de texto cinza, do mesmo tamanho da descrição
                * — é o número que o vendedor vem conferir aqui, e era o mais
                * difícil de achar na lista.
                *
                * E saía como `R$ 100.00`, com PONTO: era `toFixed(2)` cru, a
                * única parte do app que não passava pelo `formatCurrency`
                * pt-BR. Num app de preço em real, isso é erro, não detalhe.
                */}
              <div className="shrink-0 text-right pl-3 pr-1">
                <div className="text-sm font-semibold text-gray-900 tabular-nums">
                  {formatCurrency(variation.price)}
                  <span className="text-xs font-normal text-gray-500">
                    /{variation.unit || 'm²'}
                  </span>
                </div>
                {showMinPrice && (
                  <div className="text-xs text-gray-500 tabular-nums">
                    mín. {formatCurrency(variation.minPrice ?? 20)}
                  </div>
                )}
              </div>
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleOpenDialog(variation)}
                  aria-label={`Editar ${variation.label}`}
                  className="h-9 w-9 p-0"
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Excluir ${variation.label}`}
                      className="h-9 w-9 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir "{variation.label}"?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Esta ação não pode ser desfeita. A opção será removida das configurações
                        (efetiva ao salvar).
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDelete(variation.id)}
                        className="bg-red-600 hover:bg-red-700"
                      >
                        Excluir
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {editingVariation ? 'Editar Variação' : 'Nova Variação'}
            </DialogTitle>
            <DialogDescription>
              {editingVariation
                ? 'Edite os dados da variação de produto.'
                : 'Adicione uma nova variação customizada para ' + sectionName + '.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {showCategory && (
              <div className="grid gap-2">
                <Label htmlFor="category">Categoria</Label>
                <Input
                  id="category"
                  placeholder="Ex: Acrílico Cristal"
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="label">Nome da Variação</Label>
              <Input
                id="label"
                placeholder="Ex: Refletivo"
                value={formData.label}
                onChange={(e) =>
                  setFormData({ ...formData, label: e.target.value })
                }
              />
            </div>
            {showDescription && (
              <div className="grid gap-2">
                <Label htmlFor="description">Descrição</Label>
                <Input
                  id="description"
                  placeholder="Ex: Impressão só refilado"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="price">Preço</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.price}
                onChange={(e) =>
                  setFormData({ ...formData, price: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="unit">Unidade</Label>
              <Input
                id="unit"
                placeholder="m², unid, etc"
                value={formData.unit}
                onChange={(e) =>
                  setFormData({ ...formData, unit: e.target.value })
                }
              />
            </div>
            {showMinPrice && (
              <div className="grid gap-2">
                <Label htmlFor="minPrice">Valor mínimo (R$)</Label>
                <Input
                  id="minPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="20.00"
                  value={formData.minPrice}
                  onChange={(e) =>
                    setFormData({ ...formData, minPrice: e.target.value })
                  }
                />
                <p className="text-xs text-gray-500">
                  Piso do total: enquanto área × preço × quantidade estiver abaixo
                  deste valor, cobra-se o mínimo; ao ultrapassá-lo, passa a valer o
                  preço por m². Em branco = R$ 20,00 (padrão).
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseDialog}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={handleSave}>
              {editingVariation ? 'Salvar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CustomVariationsManager;

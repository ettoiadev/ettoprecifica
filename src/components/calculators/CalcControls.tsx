import * as React from 'react';
import { Checkbox } from '../ui/checkbox';
import { cn } from '../../lib/utils';

// Controles compartilhados das calculadoras. Antes disto, cada calculadora
// repetia localmente a mesma const `inputClass` (22 cópias idênticas), a mesma
// função `btn(active)` (15 cópias, 2 variantes de cor) e o mesmo `<input
// type="checkbox">` cru (20 cópias) — ver docs/UI_COMPONENT_INVENTORY.md §3.
// Campos de texto/número usam o `Input` do shadcn direto (mesma altura dos
// campos de Configurações); aqui ficam só os controles que o shadcn não cobre
// de forma pronta.

/**
 * Classe para `<select>` nativo — espelha exatamente o `Input` do shadcn
 * (altura, borda, foco), para select e input ficarem alinhados na mesma linha.
 * `<select>` nativo foi mantido de propósito: migrar para o `Select` do shadcn
 * (Radix) muda a API e o comportamento do dropdown, é uma etapa separada.
 */
export const selectClass =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

type ChipVariant = 'indigo' | 'neutral';

/*
 * A SELEÇÃO USA A COR PRIMÁRIA, não mais o lavanda (05/12/26).
 *
 * Antes a lista inteira de materiais era pastel índigo e o item escolhido só
 * ficava um tom acima — numa lista de 16 (o Laser), achar qual estava
 * selecionado exigia procurar. Pior: a tela passava a ter três acentos
 * disputando atenção (azul do preço, azul do botão, índigo dos chips), e o
 * `DESIGN_SYSTEM` diz que cor tem função, não decoração.
 *
 * Agora o não-selecionado é neutro e o selecionado é o único colorido, na
 * mesma cor `primary` que o §3.2 já reservava para "item selecionado". O anel
 * de 1px engrossa a borda sem mover o conteúdo — borda mais grossa empurraria
 * o texto 1px e a lista "tremeria" a cada troca.
 */
const CHIP_BASE =
  'px-4 py-3 rounded-lg border text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed';

const ATIVO = 'bg-primary/[0.07] border-primary ring-1 ring-primary text-foreground';
const INATIVO = 'bg-card border-border text-gray-700 hover:bg-accent hover:border-gray-300';

const CHIP_VARIANTS: Record<ChipVariant, { base: string; active: string; idle: string }> = {
  // Lista de produto/material (Adesivos, Placas, Fachada, Laser, DTF, Lona…):
  // caixa com nome + preço, alinhada à esquerda.
  indigo: { base: 'text-left', active: ATIVO, idle: INATIVO },
  // Seletor de modo/tipo (ACM x Lona, PS x ACM, forma, faces…): rótulo curto.
  neutral: { base: '', active: ATIVO, idle: INATIVO },
};

interface OptionChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  active: boolean;
  variant?: ChipVariant;
}

/** Botão de seleção (tipo/material/modo) — o antigo `btn(active)` local. */
export const OptionChip: React.FC<OptionChipProps> = ({
  active,
  variant = 'neutral',
  className,
  ...props
}) => {
  const v = CHIP_VARIANTS[variant];
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(CHIP_BASE, v.base, active ? v.active : v.idle, className)}
      {...props}
    />
  );
};

interface CalcCheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: React.ReactNode;
  /** Linha secundária de explicação abaixo do rótulo. */
  description?: React.ReactNode;
  className?: string;
}

/**
 * Caixa de opção das calculadoras ("Emitir com nota fiscal", "Incluir
 * deslocamento"…), usando o `Checkbox` do shadcn/Radix no lugar do
 * `<input type="checkbox">` cru.
 *
 * **Não é um `<label>`, e isso é a correção de um defeito real** (31/10/26):
 * era `<label>` envolvendo o controle e, dentro, OUTRO `<label>` com o texto.
 * Duas coisas davam errado. HTML não permite label dentro de label. E o
 * `Checkbox` do Radix é um `<button role="checkbox">`, que **não é um elemento
 * rotulável** — a ativação nativa do `<label>` simplesmente não se aplica a
 * botão. Resultado: clicar no texto não fazia nada, e o único alvo de toque
 * era o quadradinho de 16×16px. Num tablet de balcão isso é quase impossível
 * de acertar.
 *
 * Agora a linha inteira alterna por `onClick`, e o clique que vem do próprio
 * controle é ignorado para não alternar duas vezes. O nome acessível vem do
 * `aria-labelledby`, já que `htmlFor` não alcançaria um botão. O teclado
 * continua pelo controle, que é focável e responde a espaço.
 */
/*
 * Conteúdo padrão de um chip de produto: nome e descrição à esquerda, PREÇO
 * fixado à direita.
 *
 * Existe porque o preço é o número que o vendedor compara entre as opções, e
 * ele estava no fim da descrição ("Estrutura em metalon + ACM · R$ 450,00/m²"),
 * em 12px e 70% de opacidade. Alinhado à direita com `tabular-nums`, os valores
 * da lista formam uma coluna que se lê de cima a baixo. Estrutura tirada do
 * `reference-ui/orbynadmin` (escolha de método de entrega do checkout).
 *
 * Use dentro de um <OptionChip variant="indigo">.
 */
interface ChipProdutoProps {
  label: string;
  descricao?: string;
  /** já formatado: "R$ 450,00" — ou um texto, quando o preço não é um número */
  preco: React.ReactNode;
  /** sufixo em cinza ao lado do preço: "/m²", "/m" */
  unidade?: string;
  /** piso deste item, quando houver: "mín. R$ 300,00" */
  minimo?: string;
}

export const ChipProduto: React.FC<ChipProdutoProps> = ({
  label,
  descricao,
  preco,
  unidade,
  minimo,
}) => (
  <div className="flex items-center gap-3">
    <div className="min-w-0 flex-1">
      <div className="text-sm font-medium">{label}</div>
      {descricao && <div className="text-xs opacity-70 mt-0.5">{descricao}</div>}
    </div>
    <div className="shrink-0 text-right">
      <div className="text-sm font-semibold tabular-nums">
        {preco}
        {unidade && <span className="text-xs font-normal opacity-70">{unidade}</span>}
      </div>
      {minimo && <div className="text-xs opacity-70 tabular-nums">{minimo}</div>}
    </div>
  </div>
);

export const CalcCheckbox: React.FC<CalcCheckboxProps> = ({
  checked,
  onCheckedChange,
  children,
  description,
  className,
}) => {
  const id = React.useId();
  return (
    <div
      onClick={(e) => {
        // o próprio controle já alterna quando é ele que recebe o clique;
        // sem esta saída, a caixa alternaria duas vezes e ficaria como estava
        if ((e.target as HTMLElement).closest('button')) return;
        onCheckedChange(!checked);
      }}
      className={cn(
        'flex gap-3 p-3 border rounded-lg cursor-pointer',
        // marcada fica visivelmente diferente: numa tela com três caixas
        // ("nota fiscal", "deslocamento", "solda"), saber quais estão ligadas
        // de relance é o que evita orçamento saindo sem um item
        checked
          ? 'bg-primary/[0.05] border-primary/40'
          : 'border-gray-200 hover:bg-accent',
        description ? 'items-start' : 'items-center',
        className
      )}
    >
      <Checkbox
        aria-labelledby={id}
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className={description ? 'mt-0.5' : undefined}
      />
      <span>
        <span id={id} className="block text-sm font-medium text-gray-700">
          {children}
        </span>
        {description && <span className="block text-xs text-gray-500">{description}</span>}
      </span>
    </div>
  );
};

/**
 * Cabeçalho de uma categoria dentro de uma lista de produtos (Laser tem 5,
 * Gráfica tem 5).
 *
 * **O defeito era ritmo, não falta de cor** (medido em 05/12/26): os grupos
 * eram separados por 16px e as linhas de chip DENTRO de um grupo por 12px.
 * Quatro pixels de diferença — o olho não lê isso como fronteira, então a
 * lista parecia um bloco contínuo com rótulos soltos no meio. Hoje a
 * separação entre grupos é 28px, mais que o dobro do intervalo interno, e é
 * essa proporção que faz a categoria existir visualmente.
 *
 * O filete que acompanha o rótulo dá a ele a largura da lista, deixando claro
 * até onde a categoria vai — a chapa fina horizontal é o que marca "daqui
 * começa outra coisa" sem acrescentar peso.
 *
 * **Por que NÃO uma barra colorida** (a ideia inicial do Étto): a cor neste
 * app tem função — `primary` quer dizer "este é o item selecionado", e é a
 * única mancha forte da tela. Uma barra colorida por categoria ou repete a
 * mesma cor (e aí não informa nada, é decoração, que o DESIGN_SYSTEM proíbe)
 * ou usa uma cor por categoria, e então o vendedor passa a ver cinco cores
 * disputando com a única que de fato significa alguma coisa no orçamento.
 *
 * **E por que NÃO o azul do preço**, que foi a pergunta seguinte do Étto
 * (06/12/26, decidida por ele depois de ver as três lado a lado). O cabeçalho
 * fica logo ACIMA do chip selecionado: na Gráfica seriam **5 cabeçalhos azuis
 * fixos** contra **1 chip azul** que é a escolha real, e os dois azuis vizinhos
 * deixam de dizer qual é qual. É o mesmo defeito que a reforma de 05/12/26
 * acabou de corrigir tirando o índigo da lista, só que entrando por outro lado.
 * O cabeçalho ganhou presença por **peso** (cinza 700 + filete 300), não por cor.
 */
export const TituloCategoria: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-3 mb-3">
    <span className="text-xs font-semibold uppercase tracking-wide text-gray-700 shrink-0">
      {children}
    </span>
    <span aria-hidden className="h-px flex-1 bg-gray-300" />
  </div>
);

interface SegmentadoProps<T extends string> {
  opcoes: { id: T; label: string }[];
  valor: T;
  onChange: (id: T) => void;
  /** rótulo acessível do grupo (ex.: "Tipo de estrutura") */
  aria: string;
  className?: string;
}

/**
 * Controle segmentado — para trocar de SUB-CALCULADORA ou de MODO, não para
 * escolher um material.
 *
 * Existe porque os dois usavam o mesmo chip e passaram a ficar idênticos
 * depois que a seleção virou `primary` (05/12/26). São coisas diferentes:
 * "Adesivos / Etiquetas" troca a tela inteira (é navegação), enquanto
 * "Acrílico 3mm" é um valor do orçamento. O segmentado — moldura única,
 * pastilha branca sobre o escolhido — é a forma que o usuário já lê como
 * "escolha uma destas visões", e libera o chip colorido para significar
 * só uma coisa: material selecionado.
 *
 * Mantém `aria-pressed` em cada botão: é como a suíte de testes encontra a
 * opção ativa, e descreve bem o estado para leitor de tela.
 */
export function Segmentado<T extends string>({
  opcoes,
  valor,
  onChange,
  aria,
  className,
}: SegmentadoProps<T>) {
  return (
    <div
      role="group"
      aria-label={aria}
      className={cn(
        'grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted border border-border',
        opcoes.length > 2 ? 'sm:grid-cols-4' : 'sm:grid-cols-2',
        className
      )}
    >
      {opcoes.map((o) => {
        const ativo = o.id === valor;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={ativo}
            onClick={() => onChange(o.id)}
            className={cn(
              'h-9 px-3 rounded-md text-sm font-medium',
              ativo
                ? 'bg-card text-primary shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building,
  BookOpen,
  CreditCard,
  FileText,
  Layers,
  Package,
  Printer,
  Settings,
  Shield,
  Shirt,
  Store,
  Type,
  Zap,
} from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from './ui/command';

/*
 * Paleta de comandos (Ctrl+K / ⌘K).
 *
 * POR QUE EXISTE: o app tem 9 abas no menu, 4 sub-abas dentro de Estruturas,
 * 2 dentro de Placas e Adesivos, e 13 seções de Configurações. Chegar a
 * "Cartão de crédito" é hoje: Configurações → rolar a lista → clicar. Pela
 * paleta é digitar "cart". Num balcão, com o cliente esperando, isso é a
 * diferença entre consultar e não consultar.
 *
 * Nada aqui calcula preço: a paleta só chama os mesmos `setActiveTab` /
 * `onSettings` / `onGuia` que os botões já chamavam.
 *
 * `cmdk` e `ui/command.tsx` já estavam no projeto, instalados pelo scaffold e
 * sem nenhum consumidor — não houve dependência nova.
 */

const EVENTO = 'ettoprecifica:abrir-paleta';

/** sem acento e em minúscula: "gráfica" tem que ser achada digitando "grafica" */
const simplificar = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** separa o rótulo dos sinônimos dentro do `value` de cada item */
const SEP = ' ~ ';

/*
 * Ordenação própria, porque a padrão do cmdk casa letras SALTEADAS: digitando
 * "toldo" ela dava pontos a "Estruturas" (e-s-T-r-u-t-O-...), que aparecia na
 * frente do próprio Toldo — o Enter levava para a aba errada.
 *
 * Aqui o termo precisa aparecer inteiro, e o rótulo vale mais que o sinônimo:
 * quem digita o nome da coisa quer a coisa, não o grupo que a contém.
 */
export const ordenar = (value: string, search: string): number => {
  const termo = simplificar(search);
  if (!termo) return 1;
  const [rotulo = '', sinonimos = ''] = simplificar(value).split('~');
  const r = rotulo.trim();
  const s = sinonimos.trim();
  if (r.startsWith(termo)) return 1;
  if (r.split(/\s+/).some((p) => p.startsWith(termo))) return 0.9;
  if (r.includes(termo)) return 0.8;
  if (s.split(/\s+/).some((p) => p.startsWith(termo))) return 0.5;
  if (s.includes(termo)) return 0.3;
  return 0;
};

/** Abre a paleta de qualquer lugar, sem precisar passar estado por prop. */
export const abrirPaleta = () => window.dispatchEvent(new CustomEvent(EVENTO));

/** "⌘K" no Mac, "Ctrl K" no resto — mostrado na dica do cabeçalho. */
export const atalhoPaleta = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? '⌘K'
    : 'Ctrl K';

export interface ItemPaleta {
  id: string;
  rotulo: string;
  /** palavras que também encontram o item (sinônimos do balcão) */
  busca?: string;
  icone: React.ComponentType<{ className?: string }>;
  /** onde o item mora no menu, quando não é uma aba de primeiro nível */
  dica?: string;
}

/*
 * As abas, com os sinônimos que o vendedor usaria. "banner" acha Lona,
 * "acrílico" acha Laser, "crachá" acha Gráfica. Sem isso a busca só acerta
 * quem já sabe o nome da aba — que é justamente quem menos precisa dela.
 */
export const ABAS_PALETA: ItemPaleta[] = [
  { id: 'adesivos', rotulo: 'Adesivos', busca: 'etiqueta rótulo vinil recorte imã perfurado', icone: FileText },
  { id: 'lona', rotulo: 'Lona', busca: 'banner faixa ilhós backlight', icone: Package },
  { id: 'placas', rotulo: 'Placas', busca: 'ps acm poliestireno chapa', icone: Layers },
  { id: 'estruturas', rotulo: 'Estruturas', busca: 'fachada toldo luminoso cavalete totem', icone: Building },
  { id: 'letra-caixa', rotulo: 'Letra Caixa', busca: 'letreiro pvc galvanizado inox letra 3d pintura', icone: Type },
  { id: 'vidro', rotulo: 'Vidro', busca: 'temperado box', icone: Shield },
  { id: 'laser', rotulo: 'Laser', busca: 'corte acrílico mdf gravação encaixe', icone: Zap },
  { id: 'dtf', rotulo: 'DTF', busca: 'camiseta têxtil transfer uv', icone: Shirt },
  { id: 'loja', rotulo: 'Gráfica', busca: 'loja cartão de visita folheto panfleto flyer bloco talão receituário comanda recibo rifa marcador wind banner folhinha calendário tag etiqueta de roupa', icone: Store },
  { id: 'grafica', rotulo: 'Gráfica Rápida', busca: 'impressão a4 a3 plotagem papel seda offset couché projeto', icone: Printer },
];

/*
 * Sub-abas que o menu esconde atrás de um grupo. São os itens que mais
 * ganham com a paleta: hoje chegar em "Toldo" é Estruturas → Toldo.
 */
export const SUBABAS_PALETA: ItemPaleta[] = [
  { id: 'fachada', rotulo: 'Fachada', busca: 'acm lona cantoneira ilhós', icone: Building, dica: 'em Estruturas' },
  { id: 'toldo', rotulo: 'Toldo', busca: 'cortina articulado fixo solda viseira', icone: Building, dica: 'em Estruturas' },
  { id: 'luminoso', rotulo: 'Luminoso', busca: 'led backlight', icone: Building, dica: 'em Estruturas' },
  { id: 'cavaletes', rotulo: 'Cavaletes', busca: 'madeira metal', icone: Building, dica: 'em Estruturas' },
];

/*
 * Seções de Configurações. Os ids batem com os de `settingsConfig.ts`, e o
 * painel abre direto nela (`secaoInicial`).
 */
export const CONFIGS_PALETA: ItemPaleta[] = [
  { id: 'adesivo', rotulo: 'Adesivos', busca: 'preço m² dificuldade bancada máscara', icone: Settings },
  { id: 'lona', rotulo: 'Lona', busca: 'preço laca', icone: Settings },
  { id: 'placaPS', rotulo: 'Placa PS', busca: 'preço', icone: Settings },
  { id: 'placaACM', rotulo: 'Placa ACM', busca: 'preço', icone: Settings },
  { id: 'fachada', rotulo: 'Fachada', busca: 'preço mínimo', icone: Settings },
  { id: 'toldo', rotulo: 'Toldo', busca: 'preço solda viseira lona', icone: Settings },
  { id: 'letraCaixa', rotulo: 'Letra Caixa', busca: 'preço pvc pintura faixa altura', icone: Settings },
  { id: 'laser', rotulo: 'Laser', busca: 'preço material adesivo verso', icone: Settings },
  { id: 'dtf', rotulo: 'DTF', busca: 'preço metro uber', icone: Settings },
  { id: 'etiquetas', rotulo: 'Etiquetas / Rótulos', busca: 'preço mínimo', icone: Settings },
  { id: '__loja__', rotulo: 'Gráfica', busca: 'loja produto custo foto cartão folheto bloco folhinha', icone: Settings },
  { id: 'grafica', rotulo: 'Gráfica Rápida', busca: 'preço folha rolo dobra papel', icone: Settings },
  { id: 'notaFiscal', rotulo: 'Nota fiscal', busca: 'aliquota imposto nf percentual nota tributo', icone: CreditCard },
  { id: 'cartaoCredito', rotulo: 'Cartão de crédito (maquininha)', busca: 'taxa parcelamento infinitepay maquininha', icone: CreditCard },
  // destino proprio: a taxa do link e OUTRA tabela, nao a mesma com outro nome
  { id: 'linkPagamento', rotulo: 'Link de pagamento', busca: 'taxa parcelamento infinitepay link cobranca', icone: CreditCard },
  { id: '__geral__', rotulo: 'Geral', busca: 'sobre versão banco observações', icone: Settings },
];

interface Props {
  onIrParaAba: (id: string) => void;
  onAbrirConfiguracoes: (secao?: string) => void;
  onAbrirGuia: () => void;
}

const PaletaComandos: React.FC<Props> = ({ onIrParaAba, onAbrirConfiguracoes, onAbrirGuia }) => {
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    const porTecla = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setAberta((v) => !v);
      }
    };
    const porEvento = () => setAberta(true);
    document.addEventListener('keydown', porTecla);
    window.addEventListener(EVENTO, porEvento);
    return () => {
      document.removeEventListener('keydown', porTecla);
      window.removeEventListener(EVENTO, porEvento);
    };
  }, []);

  // fecha ANTES de navegar: se o diálogo continuasse montado, o foco voltaria
  // para o gatilho e roubaria o primeiro campo da aba recém-aberta
  const executar = useCallback((acao: () => void) => {
    setAberta(false);
    acao();
  }, []);

  const linha = (item: ItemPaleta, acao: () => void) => {
    const Icone = item.icone;
    return (
      <CommandItem
        key={item.id}
        value={`${item.rotulo}${SEP}${item.busca ?? ''}`}
        onSelect={() => executar(acao)}
      >
        <Icone className="mr-2 h-4 w-4 text-muted-foreground" />
        <span>{item.rotulo}</span>
        {item.dica && <CommandShortcut className="tracking-normal">{item.dica}</CommandShortcut>}
      </CommandItem>
    );
  };

  return (
    <CommandDialog open={aberta} onOpenChange={setAberta} commandProps={{ filter: ordenar }}>
      <CommandInput placeholder="Buscar produto, configuração ou página…" />
      <CommandList>
        <CommandEmpty>Nada encontrado.</CommandEmpty>

        {/*
          * Abas e sub-abas no MESMO grupo, de propósito. O cmdk ordena por
          * pontuação só DENTRO de cada grupo e mantém a ordem dos grupos:
          * com "Estruturas" num grupo anterior ao de Toldo, digitar "toldo"
          * deixava Estruturas em primeiro e o Enter abria a aba errada.
          * Numa lista só, o item exato ganha de quem casou por sinônimo.
          */}
        <CommandGroup heading="Calculadoras">
          {[...ABAS_PALETA, ...SUBABAS_PALETA].map((a) => linha(a, () => onIrParaAba(a.id)))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Configurações">
          {CONFIGS_PALETA.map((c) =>
            linha({ ...c, id: `cfg-${c.id}` }, () => onAbrirConfiguracoes(c.id))
          )}
        </CommandGroup>

        <CommandGroup heading="Páginas">
          {linha(
            { id: 'guia', rotulo: 'Guia da empresa', busca: 'normas medidas matéria-prima prazos', icone: BookOpen },
            onAbrirGuia
          )}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};

export default PaletaComandos;

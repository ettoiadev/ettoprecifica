# Design System — ettoprecifica

> **Leitura obrigatória antes de criar ou alterar qualquer tela.** Junto com
> [`UI_RULES.md`](./UI_RULES.md), [`PAGE_PATTERNS.md`](./PAGE_PATTERNS.md) e
> [`UI_COMPONENT_INVENTORY.md`](./UI_COMPONENT_INVENTORY.md), este arquivo é a
> documentação oficial de interface do ettoprecifica. Ver a regra completa em
> [`UI_RULES.md#regra-para-agentes-de-ia`](./UI_RULES.md#regra-para-agentes-de-ia).

## 1. O que o ettoprecifica é (posicionamento visual)

O ettoprecifica é um sistema operacional interno — uma calculadora de preços
usada por vendedores durante o atendimento, várias vezes por dia. Não é uma
landing page, não é um produto de marketing, não precisa impressionar visita.
Precisa ser **rápido de ler, rápido de operar, e igual de aba pra aba**.

Referências conceituais de tom visual: Conta Azul, VHSYS, Stripe Dashboard,
[OrbynAdmin](https://github.com/masondevx/orbynadmin) — clonado localmente em
`/reference-ui/orbynadmin` (ver `reference-ui/README.md`) só para estudo de
estrutura, nunca para copiar branding ou estilo literal.

Características esperadas:
- Visual clean, profissional, empresarial.
- Densidade de informação alta — não é um app de consumo com espaço vazio generoso.
- Desktop-first (é usado em balcão/computador de loja), responsivo até mobile.
- Baixo ruído visual: cor com função, não decoração.
- Hierarquia clara e previsível entre abas.
- Consistência entre módulos — uma calculadora não deve "parecer de outro app" perto da vizinha.

Isso **não** é uma reescrita. É a referência para o próximo commit. Ver a
seção 6 para o que já está de acordo e o que ainda diverge.

## 2. Papel de cada fonte

| Fonte | Responde |
|---|---|
| **ettoprecifica existente** | "Já temos um padrão interno pra isso?" — checar primeiro, sempre. |
| **shadcn/ui** (`src/components/ui/`) | "Qual componente e qual estrutura eu uso?" |
| **OrbynAdmin** (`/reference-ui/orbynadmin`) | "Como essa tela deveria ser organizada?" (layout, composição, densidade) |
| **Lucide Icons** (`lucide-react`) | "Qual ícone uso?" — única biblioteca de ícones do projeto. |

Não confundir os papéis: OrbynAdmin nunca é fonte de cor, texto ou componente
pronto para copiar; é fonte de **estrutura**.

## 3. Cor

### 3.1 Tokens do tema (`src/index.css`, já existentes — não alterar sem necessidade)

```
--background: 0 0% 100%          fundo da página (branco)
--foreground: 222.2 84% 4.9%     texto padrão (quase preto)
--primary: 215 100% 45%          azul institucional (~#0066E5) — ações, foco, preço
--secondary / --muted / --accent  cinza-azulado claro — fundos neutros, superfícies secundárias
--destructive: 0 84.2% 60.2%     vermelho — ações destrutivas, erro
--border / --input: 214.3 31.8% 91.4%   bordas discretas
--radius: 0.5rem                 raio de borda padrão (8px)
```

Essas variáveis já alimentam `tailwind.config.ts` (`bg-primary`,
`text-muted-foreground`, `border-border` etc.) e o componente `Button` do
shadcn. **Use-as** em vez de `bg-blue-600` cru sempre que possível — hoje a
maioria das calculadoras usa cor Tailwind crua (`blue-600`, `gray-700`) em vez
dos tokens; ver seção 6.3.

### 3.2 Paleta funcional (o que a cor comunica)

Cor tem função, nunca decoração. Uso documentado a partir do padrão real já
convergido nas ~20 calculadoras (não é proposta nova, é o que já funciona):

| Papel | Cor | Uso |
|---|---|---|
| Ação primária / preço de venda | `primary` / `blue-600` | Botão principal, valor final em destaque, item selecionado |
| Seleção / item ativo (chips de material) | `primary` (borda + `ring-1`) sobre `primary/[0.07]` | Botões de tipo/material em Adesivos, Placas, Fachada, Laser, DTF, Lona — **trocado do índigo em 05/12/26, ver §6.6** |
| Aviso / desconto sem nota fiscal | `amber-50`↔`amber-800` | Alertas do motor, "sem nota fiscal — desconto de X" |
| Informação secundária positiva | `green-600` | Nota de "preço unitário" quando há quantidade > 1 |
| Destrutivo / erro | `red-600` / `destructive` | Excluir, erro de cálculo, campo inválido |
| Neutro / texto e superfícies | escala `gray-50`…`gray-900` | Todo o resto — é a cor dominante da UI, de propósito |

**Não use** `orange-*` para desconto/alerta — é resquício de antes da
padronização de 17/09/26 (ver `CLAUDE.md`); o papel é do `amber-*`. Se
encontrar `orange-600` numa calculadora, é uma inconsistência a corrigir, não
um padrão a seguir (ver `UI_COMPONENT_INVENTORY.md`).

**Nunca** introduza uma cor nova "porque ficou bonita" numa aba específica. O
exemplo mais visível disso hoje é `ModernTabs.tsx`, que atribui um gradiente
de 2 cores diferente para cada uma das 11 abas — puramente decorativo, sem
significado, e será revisto (ver seção 6.1). Não replicar esse padrão em nada
novo.

### 3.3 Badges/status

O ettoprecifica ainda não tem uma tela com "status" no sentido de ERP
(pago/pendente/cancelado). Quando existir, seguir o padrão OrbynAdmin: fundo
suave em baixa opacidade + texto sólido da mesma família, nunca badge
saturado cheio:

```tsx
// padrão de referência (OrbynAdmin), adaptar com os tokens do ettoprecifica
"bg-emerald-500/10 text-emerald-600"   // sucesso / em estoque / pago
"bg-amber-500/10 text-amber-600"       // atenção / estoque baixo / pendente
"bg-rose-500/10 text-rose-600"         // erro / esgotado / cancelado
```

## 3.4 Fonte

**Inter Variable, auto-hospedada** (`@fontsource-variable/inter`, importada em
`src/index.css`). Não vem do Google Fonts de propósito: uma folha externa faria
cada carregamento bater num servidor de terceiro — vazando o IP do balcão para
ele — e pisca texto sem fonte quando a internet da loja oscila.

O pacote traz 7 subconjuntos de idioma, mas o `unicode-range` faz o navegador
baixar **só o latino (47 kB)**; os outros ficam no `dist` sem nunca serem
pedidos. `.playwright/teste-layout.mjs` reprova se esse número subir.

Dois ajustes de legibilidade numérica, que é o que esta tela faz o dia inteiro:
- `font-feature-settings: 'cv11','ss01'` no `body` — o "1" ganha serifa de base
  e o "l" fica reto, que é o que separa **1** de **l** num preço.
- `font-variant-numeric: tabular-nums` nos preços e campos numéricos: a vírgula
  alinha sozinha e a coluna de valores se lê de cima a baixo.

## 4. Tipografia

Hierarquia oficial (extraída do padrão já dominante nas calculadoras; ver
`UI_RULES.md` para quando usar cada uma):

| Papel | Classes | Onde |
|---|---|---|
| Título de página/aba | `text-2xl font-bold text-gray-900` | Cabeçalho de cada calculadora |
| Descrição curta de página | `text-gray-600` | Parágrafo abaixo do título |
| Título de seção/card | `text-lg font-semibold text-gray-900` | "Orçamento", cards de Configurações |
| Label de campo | `text-sm font-medium text-gray-700` | Rótulo acima de input/grupo de botões |
| Texto secundário / descrição de item | `text-xs text-gray-500` | Subtítulo de opção, texto de rodapé de campo |
| Valor em destaque (preço) | `text-3xl font-bold text-blue-600` | Preço de venda no painel de Orçamento |
| Tabela / lista | `text-sm text-gray-600` (label) / `text-gray-900` (valor) | Linhas de composição/breakdown |
| Badge / rótulo pequeno | `text-xs uppercase tracking-wide text-gray-500` | "Preço de venda", cabeçalhos de bloco |

**Não crie tamanho novo** sem justificativa. Se nenhuma linha acima serve,
provavelmente o problema é de estrutura, não de fonte.

**Não use texto em gradiente** (`bg-gradient-to-r ... bg-clip-text
text-transparent`, hoje presente em `ModernHeader`, `SettingsHeader`,
`ModernCalculatorWrapper`, `ConfigSection`) em telas novas — ver seção 6.1.
Título de página é `text-gray-900` sólido, ponto.

## 5. Espaçamento

Escala em múltiplos de 4px (já é o que o Tailwind padrão aplica e o que o
código majoritariamente já segue):

```
1 = 4px   2 = 8px   3 = 12px   4 = 16px   6 = 24px   8 = 32px   10 = 40px
```

Padrões já convergidos a manter:
- Padding de página/painel de calculadora: `p-6`.
- Gap entre coluna de entradas e painel de orçamento: `gap-8` (`grid lg:grid-cols-2`).
- Espaço vertical entre campos de um formulário: `space-y-6`.
- Padding interno de card de resultado: `p-4`.

Não introduzir `px` arbitrário (`13px`, `17px`, `19px`) — usar sempre a escala
Tailwind (`p-3`, `p-4`, `gap-2`, etc.).

## 6. Estado atual vs. estado alvo (leitura honesta)

Esta seção existe para não fingir que o app já segue este Design System — ele
ainda não segue, em partes visíveis. É o material de trabalho da migração
gradual (ver relatório entregue junto com esta fundação).

### 6.1 O que fugia do alvo — **etapa 1 já corrigida em 23/09/26**

A lista abaixo descrevia o estado do "chrome" (`Modern*`, `Settings*`,
`Index.tsx`) antes da primeira etapa de migração gradual. Já foi resolvida —
fica registrada como exemplo do que **não replicar** em telas novas, e como
histórico do porquê a etapa 1 existiu:

- ~~Gradientes decorativos em título/botão/chip de ícone (`ModernHeader`,
  `SettingsHeader`, `ModernCalculatorWrapper` via `.gradient-text`,
  `ConfigSection`), 11 gradientes de 2 cores diferentes por aba em
  `ModernTabs`.~~ → títulos agora `text-gray-900` sólido; chips de ícone
  `bg-primary` sólido; `ModernTabs` usa um único estado ativo (`bg-primary`),
  sem cor por aba.
- ~~`.card-backdrop` (`backdrop-blur-xl ... shadow-xl hover:shadow-2xl`) nos
  cards de `ConfigSection`.~~ → `Card` padrão shadcn (`shadow-sm`).
- ~~Blobs decorativos animados (`blur-3xl animate-pulse`) em `SettingsLayout`
  e `Index.tsx`.~~ → removidos, fundo `bg-gray-50` plano.
- ~~Título centralizado com barra decorativa em `ModernCalculatorWrapper`.~~ →
  título alinhado à esquerda, sem decoração.
- ~~CSS morto (`.glass`, `.animate-float`, `.animate-glow`, `.elevation-*` e
  outras 10 classes sem consumidor).~~ → removido de `index.css` (ver
  `UI_COMPONENT_INVENTORY.md §5`).

`backdrop-blur-xl` **continua** em `ModernHeader`/`ModernTabs`/`SettingsHeader`
— são headers sticky sobre conteúdo rolando por baixo, o caso em que a regra
de `UI_RULES.md` permite blur (legibilidade), não decoração.

O que ainda não foi tocado (etapas seguintes da migração gradual, ver
`UI_COMPONENT_INVENTORY.md §3` e §6.3 abaixo): a duplicação de `btn()`/
`inputClass`/checkbox cru dentro das ~20 calculadoras.

### 6.2 O que já está alinhado (preservar, não redesenhar)

- **Layout de calculadora** (título + descrição → grid 2 colunas: entradas |
  painel "Orçamento" cinza-claro com card de preço branco) é consistente em
  praticamente todas as ~20 calculadoras. Isso já É o padrão de página deste
  app — ver `PAGE_PATTERNS.md`.
- Paleta funcional da seção 3.2 já é seguida de forma consistente dentro do
  conteúdo das calculadoras (fora do chrome).
- Ícones 100% Lucide, sem mistura de biblioteca.
- Espaçamento já majoritariamente na escala de 4px.

### 6.3 Duplicação nas calculadoras — **etapa 2 resolvida em 23/09/26**

O que era 22 cópias de `inputClass` + 15 de `btn(active)` + 20 checkboxes crus
virou `src/components/calculators/CalcControls.tsx` (`OptionChip`,
`CalcCheckbox`, `selectClass`) e o `Input` do shadcn usado direto. Efeito
colateral bom: o campo da calculadora agora tem a mesma altura e raio do campo
de Configurações (antes eram visivelmente diferentes). Detalhes, contagens e o
que ficou de fora em `UI_COMPONENT_INVENTORY.md §3`.

**Ao criar uma calculadora nova**: usar `Input` (shadcn), `OptionChip` e
`CalcCheckbox` — nunca redefinir uma classe de campo ou um `btn()` local.

### 6.4 Etapa 3 — botões de ação e título duplicado (23/09/26, concluída)

- **Botões de ação** ("Adicionar à cotação" / "Copiar orçamento") eram
  `<button>` cru com classe inline em 14 calculadoras → viraram o `Button` do
  shadcn: `variant="outline"` (secundária) e `default` (primária), ambos
  `className="w-full"`. Efeito visual: a ação secundária deixou de ter borda
  azul e passou a ser neutra — cor agora só na ação principal, como manda o
  §3.2, e igual ao par Cancelar/Salvar de Configurações.
- **Título duplicado** resolvido: 9 calculadoras repetiam no próprio `<h2>` o
  mesmo texto que `ModernCalculatorWrapper` já mostrava como título da aba
  (ex.: "Calculadora de Cavaletes" aparecia duas vezes). O `<h2>` duplicado
  saiu; a descrição ficou. Onde o `<h2>` nomeia um **subtipo** ("Placa em PS",
  "Placa em ACM", "Adesivos", "Calculadora de Etiquetas / Rótulos") ele
  **permanece** — ali é título de seção sob o título da página, hierarquia
  legítima, não duplicação.

### 6.5 O que segue sem migrar (decisão consciente)

- **`<select>` nativo continua nativo** (Vidro, Cavaletes, Letra Caixa,
  Recorte). Já parece um `Input` via `selectClass`, então a consistência
  visual — que era o objetivo — já está resolvida. Trocar pelo `Select` do
  shadcn (Radix) custaria uma mudança de API em 4 telas e **tiraria o seletor
  nativo do sistema operacional no celular**, que é melhor para quem usa em
  tablet/celular no balcão. Pelo critério CONSISTÊNCIA > LEGIBILIDADE >
  PRODUTIVIDADE > ESTÉTICA, não compensa. Só reavaliar se aparecer uma
  necessidade real (busca dentro do select, opção com ícone/descrição rica).
- **Componentes mortos** (`UI_COMPONENT_INVENTORY.md §4`) não foram migrados —
  são histórico, mexer neles só aumentaria o diff sem efeito em produção.

### 6.6 Reforma visual de 05/12/26 (etapa 4)

Pedido aberto do Étto ("melhorar o layout", com autonomia sobre identidade,
navegação, densidade e tipografia). O que mudou e **por quê** — a razão importa
mais que a regra, porque é ela que diz quando a regra não vale:

**O painel "Orçamento" gruda** (`.painel-orcamento`, em `index.css`, aplicado
nas 15 calculadoras). Era o pior defeito de uso do app: o painel ficava no alto
da coluna da direita e saía da tela assim que o vendedor descia para escolher o
material — na aba Laser, com 16 materiais, o número que a tela inteira existe
para mostrar ficava a 900px de distância. A partir de **`md` (768px)** ele
acompanha a rolagem, com `max-height` e rolagem interna (sem o teto, um painel
mais alto que a janela grudaria pelo topo e o rodapé ficaria inalcançável).
**Abaixo de 768px ele NÃO gruda**: em coluna única ocuparia metade do celular.

O corte é 768px e **não** 1024px porque o **iPad de balcão em pé tem 768–834px**
— com o corte em `lg`, justamente o aparelho em que o app mais é usado caía na
coluna única do celular e o preço voltava para o fim da página. Na coluna
estreita que isso cria (239px a 768px), duas coisas precisaram ceder junto: as
linhas do parcelamento passaram a deixar o valor descer para a linha de baixo
em vez de quebrar o rótulo palavra a palavra, e as listas longas deixaram de
contar colunas pela janela (ver abaixo).

**As listas de Laser e Gráfica contam colunas pela largura da COLUNA**, com
`grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]` em vez de `sm:grid-cols-2`.
Breakpoint de **janela** é a medida errada para uma grade que vive dentro de
uma coluna: a 768px a lista do Laser caía em 2 colunas de ~205px dentro de uma
coluna de 425px, e "Acrílico Espelhado Rosé 2mm" quebrava em três linhas
encostando no preço. Com `auto-fill` o tablet fica em 1 coluna e o desktop
continua em 2 — que é a exceção já documentada dessas duas abas.

**O chrome é fixo e mais baixo: 148px → ~101px.** Marca (`h-14`) e abas
(`h-11`) são duas barras fixas empilhadas. Antes só a marca grudava, e rolar
uma lista longa fazia as abas sumirem. A altura vive em `--chrome-h`
(`index.css`) porque o painel grudado precisa do mesmo número — cravado nos
dois lugares, sai de sincronia no primeiro ajuste.

**Seleção usa `primary`, não mais índigo.** A lista inteira de materiais era
pastel índigo e o escolhido ficava um tom acima; numa lista de 16, achar o
selecionado exigia procurar. Pior, a tela tinha três acentos disputando atenção
(azul do preço, azul do botão, índigo dos chips). Agora o não-selecionado é
neutro e **o selecionado é o único colorido**. A tabela do §3.2 continua
valendo; só o índigo saiu dela.

**`Segmentado` (`CalcControls.tsx`) para trocar de sub-calculadora ou de modo.**
Depois que a seleção virou `primary`, "Adesivos / Etiquetas" ficou idêntico a
"Acrílico 3mm" — e são coisas diferentes: um troca a tela (navegação), o outro
é um valor do orçamento. Moldura única com pastilha branca sobre o escolhido.
Usado em Adesivos, Placas e Estruturas.

**Transição global de 300ms removida.** Havia `transition: ... 300ms` no
seletor `*`, isto é, em todo elemento da página: o realce do botão levava 0,3s
e o chip demorava a confirmar o toque. Num balcão, onde o vendedor bate em
quatro opções seguidas, isso acumula e lê como app lento. Hoje são **120ms** e
só nos elementos que mudam de estado por interação, mais um bloco
`prefers-reduced-motion`.

**Paleta de comandos (Ctrl+K)** — `PaletaComandos.tsx`. São 9 abas, 4 sub-abas e
13 seções de Configurações; chegar a "Cartão de crédito" era Configurações →
rolar → clicar. Os itens têm sinônimos de balcão ("banner" acha Lona,
"maquininha" acha Cartão de crédito). ⚠️ **Dois detalhes que custaram defeito**:
o casamento difuso padrão do `cmdk` aceita letras salteadas e punha
"Estruturas" na frente de "Toldo" (daí o `filter` próprio); e ele ordena
**dentro de cada grupo**, mantendo a ordem dos grupos — por isso abas e
sub-abas estão num grupo só.

**Grade 60/40 em vez de 50/50** nas 15 calculadoras
(`lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]`). O formulário precisa de mais
espaço que o resumo: a 50/50 o nome do material quebrava em duas linhas numa
coluna de 268px enquanto o painel de preço sobrava largura. É a proporção que
os padrões de checkout usam (formulário 2/3, resumo 1/3).

**Hierarquia de título corrigida.** O `<h2>` de subtipo ("Adesivos", "Placa em
PS") era `text-2xl font-bold` — do mesmo tamanho do título da página logo
acima. Virou `text-base font-semibold`. A descrição da aba, que é o texto menos
importante da tela, era o mais largo e em corpo cheio: virou `text-sm
text-muted-foreground max-w-3xl`.

**Configurações e Guia agora têm o mesmo cabeçalho do app** (56px,
`text-base`). Eram 80px com `text-2xl`, e abrir Configurações parecia entrar em
outro produto. E a lista de itens de Configurações mostrava preço como
`R$ 100.00` — `toFixed(2)` cru, a única parte do app fora do `formatCurrency`
pt-BR; agora usa o mesmo formatador, alinhado à direita como no chip.

Coberto por `.playwright/teste-layout.mjs` e `.playwright/teste-paleta.mjs`.

## 7. Regra de decisão

Quando houver dúvida entre duas soluções:

```
CONSISTÊNCIA > LEGIBILIDADE > PRODUTIVIDADE > ESTÉTICA
```

A interface não sacrifica UX para parecer mais bonita. Um componente "feio mas
igual ao resto do sistema" ganha de um componente "bonito mas único".

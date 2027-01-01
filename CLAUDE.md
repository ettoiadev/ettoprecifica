# ettoprecifica — contexto do projeto

> **REGRA PARA TODO CHAT NOVO (leia antes de agir):**
> 1. Leia o índice de memória em `C:\Users\ettop\.claude\projects\d--APLICACAO-ettoprecifica-ettoprecifica\memory\MEMORY.md` e as memórias relevantes que ele aponta.
> 2. Leia este arquivo (estado atual da aplicação) por inteiro.
> 3. **Antes de ligar/alterar qualquer cálculo, verifique o contrato real da função no banco da skill** (assinatura de argumentos + colunas de retorno). A skill muda contratos sem aviso — foi a causa de todos os bugs de R$0 e de "function is not unique". Nunca chute assinatura.
> 4. **Priorize a skill**: antes de criar qualquer objeto no banco ou calcular preço no app, cheque se a skill já tem a função/dado. O app só **consome**, nunca escreve preço.
> 5. **Antes de criar ou alterar qualquer UI**, leia `/docs/DESIGN_SYSTEM.md`, `/docs/UI_RULES.md`, `/docs/PAGE_PATTERNS.md` e `/docs/UI_COMPONENT_INVENTORY.md` (fundação criada em 23/09/26 — ver seção "UI / Design System" abaixo). Não inventar um padrão visual novo quando já existe um documentado.

## Guia interno (01/10/26)
Botão **Guia** no cabeçalho (ao lado de Configurações) → tela com os documentos de consulta da empresa em abas (Normas, Medidas, Matéria-prima, Prazos…), editáveis dentro do app. Detalhes em **`docs/GUIA.md`**.
- Tabela **`guide_sections`** (Supabase, mesmo projeto): `slug`, `title`, `content`, `sort_order`, `updated_at/by`. Uma linha por aba.
- **É compartilhada, não por vendedor** — ao contrário de `pricing_configs`/`budget_settings`. Norma da empresa é uma só; o que um salva, todos veem.
- **Qualquer usuário logado edita** (o app não tem papéis — `profiles` não tem coluna de role). RLS ligada: sem login a consulta volta vazia, então o conteúdo não é público. Para restringir edição ao dono seria preciso criar o conceito de papel primeiro.
- Conteúdo é **texto simples**, não Markdown, mas a exibição reconhece 3 convenções (`guiaParser.ts`): linha quase toda em MAIÚSCULAS (ou ` — decisão consciente de não somar dependência de renderizador. **Única exceção**: linha começando com `#chapa: 200x100 peça 60x40 — rótulo` vira um **desenho vetorial (SVG)** da chapa com cotas e aproveitamento (`GuiaConteudo.tsx` + `ChapaDiagrama.tsx`). O SVG é **gerado pelo app a partir dos números** — o texto do usuário nunca é interpretado como HTML/SVG, por isso existe essa sintaxe em vez de permitir colar SVG (seria XSS armazenado, já que qualquer usuário edita). Aproveitamento é o simples (peças todas na mesma orientação, testando as 2 rotações) — não é otimizador de corte.
- **Aba Matéria-prima preenchida (01/10/26)** com dados **reais lidos do banco da skill**, não inventados: PS todas as chapas 2,00×1,00m (`ps_placas_materiais.largura_chapa_m/comprimento_chapa_m`), 6 espessuras com custo de chapa e preço/m²; ACM `formula_fachada_acm` chapa 1,22×5,00m R$390 + `acm_placa_opcoes` (branco brilho 63,93/m², chapa grande 1,50×5m 77,33/m², madeira 96,72/m²). **Nunca inventar medida de chapa** — o motor usa esses números para calcular quantidade de chapas, então um valor errado no guia contradiz o preço calculado.
- `GuiaPanel.tsx` + `guideService.ts`; usa `Tabs`/`Button`/`Input`/`Textarea`/`AlertDialog` do shadcn, nenhum componente visual novo.
- O arquivo `regulamento-interno.md` na raiz é o **material de origem** do conteúdo da aba Normas. Depois de colado no app, a fonte da verdade passa a ser o banco — o .md fica só como original.

## Aba "Gráfica" — loja dos impressos de revenda (31/12/26)
Menu novo a pedido do Étto: vitrine tipo loja virtual com produtos da GIV Online (`www.givonline.com.br`), que ele revende. **Não confundir com "Gráfica Rápida"** (id `grafica`, a antiga aba "Gráfica", impressão própria na T3170x). O id da loja é `loja`.
- **Preço = custo × 2 + R$ 10,00, sempre arredondado para cima em real inteiro.** Calculado **só no banco**, na view `loja_variacoes_preco`; o app nunca recalcula. `preco_manual` ("Preço fixo") passa por cima da regra; custo zero vira `null` e a opção não é vendida.
- **Sem os 6% de NF por cima**: a regra dele já dá o preço final, então as duas colunas da cotação recebem o mesmo valor. **Frete da GIV não está incluído** (a tela diz).
- **O custo não aparece na aba**, porque a tela pode ser virada para o cliente. Só em Configurações.
- **Tabelas** (`supabase/migrations/`): `loja_config` (a regra), `loja_categorias`, `loja_produtos`, `loja_variacoes` (atributos em `jsonb` + quantidade + custo). **Compartilhadas pela empresa**, como `guide_sections`; RLS só para `authenticated`, anônimo sem acesso. Carga: 5 categorias, 25 produtos, 1.459 opções; mais **Folhinhas** (4 produtos, 227 opções), **Tags** (1 produto, 926 opções em 185 combinações) e as demais quantidades dos **cartões de visita** (100 a 20.000, +44 opções), cada uma em migração própria. Total com os folhetos: 3.716 opções.
- **Configurações > Produtos > Gráfica** (`LojaManager`/`LojaProdutoEditor`) **grava na hora**, não no botão "Salvar" do cabeçalho, que guarda a config do vendedor.
- **O cliente não pode descobrir o fornecedor** (pedido do Étto). As fotos em `public/loja/loja-NNN.webp` tiveram a marca da GIV trocada pela palavra "étto" (ou apagada), e o nome do arquivo é neutro de propósito. **Foto nova do fornecedor: conferir marca, site e telefone impressos na arte antes de publicar.** Nome, descrição e opções também não citam a GIV; o link "Ver no fornecedor" só existe em Configurações. `teste-loja.mjs` reprova se "giv" aparecer no texto ou no endereço das fotos. As enviadas em Configurações vão para o bucket `loja` do Storage.
- **Custos são foto de 31/12/26, sem atualização automática.** A GIV responde 429 a coleta em paralelo: se refizer, em série e com intervalo.
- **Escolhas da importação**: verniz localizado só existe na GIV em papel 300g, não em 250g. Adicionais opcionais da GIV ficaram de fora. "Bloco de Pedido Revendedor Gráfico" e "Kit de Amostra Calendários e Folhinhas" entraram desligados. As folhinhas "Bloco de Calendário 2027" são **do ano**: precisam de nova coleta para 2028.
- **Prazo mostrado ao cliente é o do Étto: 7 dias úteis (simples) ou 15 (complexo)**, calculado na view (`prazo_dias`). Simples = o fornecedor produz em até 4 dias (`limite_simples`), o que deixa ao menos 3 dias para o frete; produção de 15 dias ou mais, ou desconhecida, dá `null` = "a confirmar". **Verniz localizado é sempre 15**, pelo acabamento e em qualquer produto (pedido dele; regra na view). `loja_produtos.prazo_cliente` fixa o prazo de um produto inteiro e passa por cima de tudo. `loja_variacoes.prazo` é a produção do fornecedor e **só aparece em Configurações**. O limite de 4 dias é premissa minha, não número dele.
- ⚠️ **O prazo de produção muda conforme a quantidade** na GIV, e só a página de cada quantidade o mostra (a tabela de preços não). Todas as categorias têm hoje o prazo lido página a página (`20261231280000_loja_prazos_por_quantidade.sql` corrigiu a carga inicial, que usava uma página por combinação). Produto novo: coletar do mesmo jeito.
- **Folhetos (01/01/27)**: 6 produtos (couché brilho, couché fosco, sulfite, kraft, reciclato e cupom de desconto), 173 combinações, 1.072 opções, com todos os papéis, formatos e quantidades (`20270101100000_loja_folhetos.sql`). Ficaram de fora os folders com dobra e as peças temáticas (saúde bucal, pós-cirúrgico, tabloide). Em páginas repetidas do fornecedor com preço diferente, vale a que tem mais quantidades. Fotos com o mascote dele foram trocadas por outras equivalentes, e rótulos que contradiziam o produto (gramatura, "Fosco" no papel brilho) foram apagados.
- **Extras opcionais das tags** (vinco, ilhós, cortes especiais) ficaram de fora.
- **A aba abre com o menu fechado e uma vitrine sorteada ("Destaques")** de cartões, folhetos e tags: até 3 opções por categoria, sem repetir foto dentro dela (`sortearVitrine`), novo sorteio a cada vez que a aba é aberta. Categorias pelos slugs em `VITRINE` (`LojaGrafica.tsx`); sem nenhuma delas, a tela lista todos os produtos.
- Trocar uma opção nunca cai em combinação inexistente (`trocarAtributo` em `src/lib/loja.ts` procura a mais parecida que exista).
- **Teste**: `.playwright/teste-loja.mjs`, com o banco simulado em memória (o dev-preview não tem login). A view imitada **não** prova a regra do banco: ao mexer nela, conferir por SQL.

## Toldo — substituiu a aba ACM3D (27/10/26)
Preço **MANUAL** (`config.toldo`), editável em Configurações > Produtos > Toldo. `ToldoCalculator.tsx`.
- **ACM3D saiu do menu pelo padrão do GIV**: `calc-acm3d` continua intacta na skill; o `Acm3dCalculator.tsx` foi **apagado em 31/10/26** (ver "Código morto removido"). Reativar = recriar o componente no padrão dos outros e religar no menu — a função do motor continua funcionando.
- **Três tipos com unidades DIFERENTES de cobrança**: fixo `R$480/m²`; cortina `R$520/m linear` e articulado `R$580/m linear` (sobre a LARGURA). **O fixo vem primeiro e já selecionado** (27/10/26, a pedido do Étto — é o que ele mais orça). Campos fixos em `ToldoConfig`, não lista dinâmica — mesmo critério da Lona (três tipos estáveis).
- **Solda** (`soldaMetroLinear` R$9/m): a lona vem em rolo e só `lonaLarguraUtil` (**1,35m**, configurável) é aproveitável. Toldo mais largo precisa de faixas emendadas, e a emenda é **VERTICAL**: `faixas = ceil(largura / 1,35)`, `emendas = faixas − 1`, e o comprimento de cada emenda é a **outra** medida (caída no cortina/articulado, projeção no fixo). Confere com o exemplo do Étto: 5,00 × 2,00 m → 4 faixas, **3 emendas de 2,00 m = 6,00 m** = R$54.
- A caixa "Serviço de solda" **liga sozinha** quando a medida passa da faixa ("o sistema deve ser capaz de identificar isso e acionar o serviço de solda"). O vendedor pode desmarcar, e aí aparece aviso âmbar de que o preço está incompleto. A conta aparece na própria caixa ("4 faixas · 3 emendas de 2,00 m = 6,00 m").
- **Viseira** (`viseiraMetroLinear` R$50/m): só no cortina, sobre a largura.
- **Laterais do toldo fixo**: caixa + altura (padrão 0,60 m). ⚠️ **PREMISSA MINHA, confirmar com o Étto**: a área é somada como **retângulo** — `2 × projeção × altura` — ao mesmo R$/m². Se a lateral for triangular, ou se o R$480/m² já incluir as laterais, o valor cai pela metade ou sai do cálculo. Os três números (topo, laterais, total) aparecem separados na tela justamente para ele conferir.
- **Limites informados viram AVISO, não trava** (`TUBO_MAX_M = 6`, `CAIDA_MAX_M = 3`, lateral 0,40–0,90): o vendedor pode estar orçando caso especial.
- **Campo em metro não pode virar moeda**: `lonaLarguraUtil` foi registrado em `isMeasurementField` (`configUtils.ts`), senão apareceria como "R$ 1,35" em Configurações. Toda seção nova precisa entrar também no grupo 'Produtos' de `SettingsPanel.tsx` — sem isso a seção existe mas não aparece.
- Conferido no navegador (`.playwright/teste-toldo.mjs`): cortina 5×2 R$2.902,15 · com viseira R$3.175,52 · articulado 5×2 R$3.230,20 · fixo 5×2 com lateral 0,60 R$6.567,56 · cortina 1×2 sem solda R$568,62 · cortina 7×3,5 dispara os dois avisos.

## Encaixe por arquivo — também no Laser (27/10/26)
A mesma precificação por gasto de material da Letra Caixa foi ligada na aba **Laser** (`LaserManualCalculator`): seletor **"Como medir o material"** → *Medida da peça* (o que sempre existiu) ou *Pelo arquivo (SVG/DXF)*. A área do encaixe entra no lugar de `largura × altura × qtd` e o preço continua `área × R$/m²` do material escolhido, NF `ALIQUOTA_NF` 9,35%, deslocamento à parte. Reaproveita `useEncaixeSvg`/`EncaixeControles`/`EncaixeVisual` sem duplicar nada.
- **O vão depende da MÁQUINA, não do produto** — por isso `useEncaixeSvg` passou a receber um **`PerfilEncaixe`**. A roteadora tira o vão inteiro da fresa (10mm); o laser corta com fenda de décimos de milímetro. Usar os 10mm no laser encareceria o orçamento à toa. `PERFIL_ROTEADORA` = vão 10 (mín. 10) / borda 5 (mín. 5); `PERFIL_LASER` = vão 5 (mín. 2) / borda 5 (mín. 3).
- ⚠️ **Os números do laser são ESTIMATIVA, não vieram da produção** — confirmar com o Étto. A chapa 1220×2440 também é só o valor inicial do campo (acrílico costuma vir 1000×2000); é editável na tela.
- No modo arquivo a **quantidade vem do painel de encaixe** ("jogos"), já embutida na área — o campo Quantidade some para não multiplicar duas vezes.
- Teste: `.playwright/teste-laser-encaixe.mjs <arquivo>` (confere os dois modos e o preço final).

## Letra Caixa PVC por encaixe de SVG (21/10/26)
Na aba **Letra Caixa**, material **PVC**, existe o seletor **"Como medir o material"**: *Medida da placa* (o que sempre existiu) ou ***Pelo arquivo (SVG)***, que sobe o vetor do letreiro, encaixa as letras na chapa e cobra pelo material consumido. Só o PVC tem isso — os outros materiais são por altura da letra, não por m².
- **A tela é de duas colunas**: controles à esquerda, **pré-visualização à direita** (`EncaixeVisual`) com duas abas — *Arquivo* (o desenho como veio, cada peça no lugar original) e *Encaixe* (o resultado folha a folha) — e o botão **"Organizar automaticamente"**. A aba *Arquivo* existe para o vendedor conferir que o sistema entendeu o desenho ANTES de olhar o preço: se a letra aparecer quebrada ali, o orçamento está errado. O estado mora em `useEncaixeSvg` porque as duas colunas usam os mesmos dados.
- **Lê SVG e DXF.** O SVG é delegado ao navegador (`getPointAtLength`); o DXF tem parser próprio (`dxfParaPecas.ts`) — LWPOLYLINE/POLYLINE com bulge, LINE, ARC, CIRCLE, ELLIPSE, SPLINE (de Boor) e INSERT de blocos. Duas diferenças de convenção do DXF: **Y cresce para cima** (invertido na leitura, senão o desenho sai de cabeça para baixo) e **letra de CNC costuma vir como segmentos soltos**, então trechos abertos são **costurados pelas pontas** (tolerância 0,1mm) antes de virarem peça. Sem `$INSUNITS` no cabeçalho, assume milímetro e avisa.
- **O motor NÃO mudou.** `calc_letra_caixa` continua sendo a fonte do preço; a área do encaixe entra como `largura_placa_m = área, altura_placa_m = 1` (gotcha 2). Confirmado por SQL: o PVC é **linear na área** (R$524/m² na espessura 20mm) e tem **piso de projeto de R$300** — por isso a área agregada precisa ir numa chamada só, senão o piso seria cobrado por peça.
- **O preço sai SEMPRE da área ocupada** (`comprimento usado × largura da chapa`), decidido pelo Étto em 21/10/26 — **não é escolha do vendedor**. Cobrar só o contorno das letras jogaria o retalho por nossa conta; cobrar a chapa inteira cobraria material que volta para o estoque. As outras duas áreas continuam à vista na tela, mas como informação (aproveitamento e nº de chapas abertas).
- **Mínimos de produção, não preferências** (`VAO_MINIMO_MM = 10`, `MARGEM_MINIMA_MM = 5` em `useEncaixeSvg.ts`): pelo menos **10mm entre letras** e **5mm da borda da chapa**. Se o vendedor digitar menos, o cálculo usa o mínimo e a tela avisa — orçamento não pode prometer peça que não sai da máquina.
- **Vão e margem são independentes, e isso exigiu trabalho.** Inflar a peça em `vao/2` garante o vão, mas de quebra deixa a peça a `vao/2` da borda — ou seja, a margem só sairia certa por coincidência (quando vão = 2 × margem). A solução: o retângulo de colocação é a chapa **recuada em `margem − vao/2`**, recuo que pode ser **negativo** (bin maior que a chapa: com vão 20 e margem 5, o contorno inflado pode passar da borda porque a peça real continua 10mm para dentro). Como o bin deixa de ser a chapa, `medir()` recebe a **chapa real** e o desvio à parte, senão a faixa cobrada sairia medida no retângulo errado.
- **O offset arredondado corta para dentro**: pedindo `vao/2` exato, o vão medido saía ~0,3mm curto. Como a regra é "pelo menos", soma-se a tolerância da curva ao inflar. Conferido medindo distância real ponto-a-segmento no resultado (`.playwright/teste-folgas.mjs`): vão 10/margem 5 → 10,24 e 5,25; vão 20/margem 5 → 20,41 e 5,20; vão 10/margem 30 → 10,24 e 30,25.
- **Várias chapas já são cobradas certo** (conferido 22/10/26): cada folha cobra só a faixa que consumiu, não a chapa cheia. Teste com 12 peças de 560×900 → 3 folhas, 2,785 m² cada (a chapa inteira seria 2,977), total **8,354 m² = R$4.784,80**. A tela mostra "Folha 1 de 3 · 2,785 m² consumidos" em cada desenho.
- **Peça que não cabe NÃO pode virar preço** (defeito achado e corrigido em 22/10/26). O giro de cada peça é **sorteado** a cada tentativa; uma peça que só cabia em pé tirava 0° em todas as tentativas, ficava de fora do encaixe e **sumia do orçamento em silêncio** — num teste real, 0,257 m² em vez de 1,843 m² (7× menos). Duas correções: (a) `rotacoesViaveis()` restringe o sorteio aos giros em que a peça **cabe na chapa**, então toda peça que cabe é colocada; (b) se ainda assim sobrar peça fora, o resultado traz `pecasFora > 0`, `areaOcupada` vira **null** (sem preço) e a tela mostra erro vermelho. Quando nenhum giro permitido resolve, o worker recusa antes de rodar, com mensagem acionável ("escolha um giro de 90°…"). Teste: `.playwright/teste-multichapa.mjs`.
- **A regra de 10mm tem preço**: o mesmo letreiro de 40cm que dava R$398,32 com vão de 5mm passou a R$454,44 (0,695 → 0,793 m²), +14%.
- **Tamanho de chapa (1220×2440) e vão entre peças são campos na tela, não config.** Não estão em `pricing_configs` nem no banco da skill. Se precisarem virar padrão por vendedor, é o caminho normal de config (type + default + settingsConfig).
- Arquivos: `src/lib/nesting/geometria.ts` (tipos + simplificação + separar peça de vazado, comum aos dois formatos), `svgParaPecas.ts`, `dxfParaPecas.ts`, `lerArquivo.ts` (despacha por extensão); `src/hooks/useNesting.ts` (worker) e `useEncaixeSvg.ts` (estado da tela); `src/components/calculators/EncaixeControles.tsx` + `EncaixeVisual.tsx`; `public/nesting/*` (SVGnest vendorizado + `nest-worker.js`).
- **Testes**: `.playwright/teste-encaixe-ui.mjs <arquivo>` roda pela interface nos dois formatos. Os arquivos de prova são gerados à mão de propósito, para forçar os casos difíceis: o SVG tem grupo com transform, letra com vazado em subpath relativo e traço aberto que deve ser descartado; o DXF tem bulge de 90°, arruela (furo), triângulo em 3 LINE soltas (testa a costura), spline fechada por LINE e bloco INSERT deslocado — conferidos contra área exata (quadrado 10000mm², triângulo 4500mm²).

**Armadilhas que custaram caro aqui — todas pegas no navegador, nenhuma pelo compilador:**
1. **`getPointAtLength` na fronteira entre subpaths devolve o FIM do subpath anterior.** Amostrando a partir de `l0` exato, o vazado do "O" recebia um ponto do contorno externo: a peça ficava deformada (55×71mm em vez de 55×55) e a detecção de furo falhava em 100% dos casos. Corrigido amostrando no **meio de cada passo** (`i + 0.5`).
2. **`postMessage` (structured clone) copia os índices de um array mas DESCARTA propriedade colada nele.** `peca.id`/`.source`/`.children` sumiam no caminho para o worker. Por isso furos e sources vão em **listas paralelas**, não pendurados na peça.
3. **O cache de no-fit-polygon era indexado por peça, não por forma.** Num letreiro, 4 jogos de 5 letras são 20 ids mas 5 formas: 190 pares de NFP em vez de 15. 20 peças passavam de **180s**. Hoje o NFP é calculado uma vez por forma (`formaCache`) e a mesma referência é apontada em todas as chaves de id — o `placementworker.js` vendorizado continua intocado.
4. **Vértice custa quadrático** (Minkowski é O(n×m)) e o NFP é **~98% do tempo** do encaixe (medido). Baixar de 31 para ~19 vértices por letra (tolerância 0,8mm, erro de área <1%) cortou mais que tudo. Resultado: **20 peças de 180s+ para 6,6s**.
5. **Giro é caro, ordem é grátis**: cada combinação (giroA, giroB) entre duas formas é um NFP novo; embaralhar a ordem reaproveita o cache inteiro. Daí o seletor **"Giro das peças"** (22/10/26, a pedido do Étto, que usa isso no Aspire): *Sem giro*, *180°* (padrão), *90°* e *45°*. O tempo decorrido aparece na tela ("Organizado em X s") para o vendedor enxergar a troca.
5a. **Não existe modo "Automático", e isso é deliberado** (22/10/26). Existiu por um dia: a regra "≤12 peças → 4 ângulos, acima → 0°/180°" fazia o **preço mudar ao acrescentar uma letra** no letreiro, por um motivo invisível que não dá para explicar ao cliente. O giro é sempre o que o vendedor escolheu e `tentativas` é fixo em 20 — nenhuma regra escondida mexe no preço.
5c. **O melhor encaixe era escolhido pelo placar ERRADO** (achado 22/10/26). O `fitness` do SVGnest é `nº de chapas + largura do ÚLTIMO bin / área` — **não** é a faixa ocupada somada, que é o que cobramos. Escolhendo por fitness, uma tentativa de placar melhor podia ter faixa pior e a tentativa boa era descartada. Hoje cada tentativa é **medida** e a escolha é por `(pecasFora, areaFaixaOcupada)`. Medir por tentativa é barato perto do NFP (~98% do tempo).
5d. **Tentativa de menos desperdiça o giro — a medida de 21/10 estava errada.** Com 6 tentativas, 2 giros davam **0,822 m²**, PIOR que não girar (0,769); foi daí que saiu a afirmação (incorreta) de que "4 ângulos economizam 16%". Com **20 tentativas**, 2 giros dão **0,673 m²** — R$431 → R$353 no mesmo letreiro de 5 letras de 40cm. 20 é onde o cache de NFP satura (60 não melhorou mais). Efeito ponta a ponta: o letreiro de 40cm caiu de **R$454,44 para R$385,37**.
5e. **Girar rende quando a peça é grande perto da chapa; não rende quando é pequena.** Medido com 20 tentativas: 5 letras de 40cm → sem giro 0,761 · **180° 0,673** · 90° 0,741; 36 letras de 10cm → **0,253 em todos** os conjuntos, variando só o tempo (sem giro 11s · 180° 15s · 90° 57s). Por isso o padrão é 180°: melhor onde importa, empatado onde não importa.
5b. **Peça repetida era tratada como forma nova — era o gargalo real** (22/10/26). Num letreiro as letras se repetem ("A" quatro vezes), mas cada uma vinha com `source` próprio, então 36 letras viravam 36 formas = 2.079 NFPs e **80s**. `agruparFormas()` (em `geometria.ts`) agrupa contornos iguais (tolerância 0,3mm) e a duplicata passa a **apontar para o contorno da canônica** — mesma referência, não cópia parecida. Resultado: 36 peças → 8 formas, 266 NFPs, **13,9s** (0°/180°) ou **5,1s** (sem giro).
  - A comparação é **ponto a ponto NA MESMA ORDEM**, de propósito: dois polígonos iguais com vértice inicial diferente são a mesma forma geometricamente, mas **não podem compartilhar NFP** — o `placementworker` ancora a posição em `path[0]`, então o encaixe sairia deslocado. Copiar o contorno canônico para a duplicata torna o compartilhamento provadamente correto.
  - **Agrupar forma errada = peças sobrepostas = preço menor que o real, silenciosamente.** Por isso existe `.playwright/teste-sobreposicao.mjs`, que procura sobreposição de verdade (vértice de uma peça dentro de outra) nos 4 conjuntos de giro. Hoje: 0 em todos.
  - A tela mostra **"36 peças em 8 formas distintas"** — é o número que explica a demora, e revela na hora se o arquivo do cliente não está agrupando (aí o caminho é baixar o giro).
6. **A chapa tem que ir DEITADA** (X = comprimento): o `placementworker` pesa `width*2 + height`, então comprime no eixo X. Em pé, ele empilha numa coluna estreita e gasta mais chapa.
7. **Giro não precisa de NFP novo — só o giro RELATIVO importa** (30/10/26). `NFP(A girado θ, B girado φ) = girar( NFP(A, B girado φ−θ), θ )`, porque a soma de Minkowski comuta com rotação e o deslocamento final (`B[0]`) gira junto, cancelando. Era a maior conta desperdiçada do sistema: com R giros permitidos, cada par de formas custava **R² NFPs**; agora custa **R**, e os outros saem de uma multiplicação por vértice. Giro de 90° em 5 letras caiu de 175 NFPs para 98.
8. **Trocar quem é fixo por quem desliza também é de graça**: `NFP(P, Q girado δ) = −girar( NFP(Q, P girado −δ), δ ) + P[0] + girar(Q,δ)[0]`, porque `{p − q} = −{q − p}`. A reflexão pela origem é um giro de 180°, então **preserva área com sinal** e o sentido do polígono não muda. Atenção a um detalhe: a regra que descarta "NFP menor que a peça fixa" compara com a peça **fixa daquela direção**, que é outra depois da troca — o teste é refeito, não herdado. Junto com o item 7, 5 letras a 180° caíram de 85 NFPs para 30 calculados (+35 girados, +20 espelhados).
  - **Efeito medido, com área IDÊNTICA em todos os casos** (mesmo preço, só mais rápido): 5 letras sem giro 2,6→1,4s · **180° 10,2→2,2s** · 90° 19,7→4,0s; 15 peças 90° 50→6,6s; 45 peças 180° 26,1→12,3s · 90° 62,4→14,4s.
9. **As 20 tentativas são repartidas entre até 4 workers, e isso NÃO muda o preço** (30/10/26). O PRNG é consumido em sequência, então a tentativa 7 depende de todos os sorteios anteriores — repartir ingenuamente mudaria o sorteio e, com ele, o preço. Por isso **cada worker percorre todas as tentativas e sorteia todas** (custa microssegundos), mas só **avalia** as da fatia dele; o desempate na junção é por `(pecasFora, área, menor índice de tentativa)`, igual ao de dentro do worker. `.playwright/teste-paralelo.mjs` prova em 18 comparações que o resultado é o mesmo de rodar em série — **área igual até a sexta casa e o mesmo desenho, peça por peça** (id, giro e posição).
  - Fatia sem resultado **não é erro** — outra fatia pode ter conseguido. Quem decide que "nenhuma peça coube" é o hook, quando todas voltam vazias.
10. **O encaixe roda em DUAS fases, senão repartir não adianta** (31/10/26). Repartindo só as tentativas, cada worker **recalculava os mesmos no-fit-polygons** — e o NFP é o grosso do tempo justamente quando o letreiro tem muitas letras diferentes. Numa frase real de **36 peças em 13 formas** o ganho de 4 workers era quase zero; era disso que o Étto reclamava, já depois dos itens 7 e 8.
  - **Fase 1 (`config.fase = 'bases'`)**: cada worker calcula a fatia dele das bases de NFP e devolve. **Fase 2**: o hook junta tudo, manda o conjunto completo de volta para todos (`dados.bases` semeia o `baseCache`) e aí as tentativas são repartidas. Assim cada NFP é calculado **uma vez no total**, não uma vez por worker.
  - `enumerarBases()` lista as bases de forma **determinística e canônica** — a mesma lista, na mesma ordem, em qualquer worker (é isso que permite fatiar por índice sem combinar nada). Canônica = só um lado de cada par simétrico, pelas identidades 7 e 8: para formas diferentes, só o par com índice menor; para a mesma forma, δ e 360−δ são o mesmo par espelhado. Qualquer base que falte na lista ainda é calculada sob demanda na fase 2 — a lista é otimização, não contrato.
  - **A barra de progresso cobre as duas fases** (0–50% a fase 1, 50–100% a fase 2). Sem isso ela ficava parada em 0% exatamente no trecho mais demorado, que foi como o Étto viu o problema.
  - **O limiar de 26 peças foi REMOVIDO.** Ele existia porque dividir duplicava o NFP e deixava letreiro pequeno mais lento; com as duas fases, dividir ganha em tudo — 5 peças inclusive (2,3×). **Teto de workers subiu de 4 para 8**: numa máquina de 16 núcleos, a frase de 36 peças leva 20,6s com 4 · 14,7s com 6 · 12,8s com 8 · 10,9s com 10. Parou em 8 porque o retorno cai e não vale somar worker num tablet de balcão; `núcleos − 1` já protege máquina pequena.
  - **Efeito no caso real** (36 peças, 13 formas, letras de ~10cm, giro 180°): **169,9s → 27,5s, 6,2×**, com área idêntica (0,425173 m² nos dois). Medido também pela interface, não só pelo worker.
  - Nos cenários do banco de testes, agora o paralelo ganha em TODOS: 5 peças 180° 3,0→1,3s · 15 peças 90° 8,5→2,7s · 45 peças sem giro 15,6→5,1s. Tudo bit a bit igual à série.
11. **`kenzap/nesting-app` não dá para aproveitar** (avaliado 31/10/26, a pedido do Étto). Não é um algoritmo em JavaScript: é um app **Electron** que embrulha o **Sparrow** (JeroenGar/sparrow), um motor de nesting em **Rust** distribuído como binário nativo por plataforma (`native/{linux,macos,windows}/bin/`). Nosso app é uma SPA no navegador, hospedada na Vercel — não há onde rodar binário nativo. O Sparrow é MIT e tem versão que roda no navegador (sparrowstudio.app), então **um porte via WebAssembly é tecnicamente possível**, mas seria **trocar o motor inteiro**: outro algoritmo (exploração + compressão, não NFP com embaralhamento), portanto **outro encaixe e outro preço** em todos os orçamentos, além de revalidar vão, margem, área cobrada e peças-fora do zero. É projeto à parte, não ajuste.
12. **As bases de NFP sobrevivem de uma organização para a outra** (31/10/26, ideia vinda do `SheetNest`/DeepNestSharp — `dbCache.cs`/`CacheHelper.cs`). Antes jogávamos tudo fora no fim de cada encaixe, então o vendedor que troca o giro para comparar a área pagava o cálculo inteiro de novo — e é a própria tela que convida a fazer isso. O cache vive em `cacheBasesRef` (`useNesting.ts`), **em memória, enquanto a tela estiver aberta**; a fase 1 manda as chaves que já temos em `config.conhecidas` e o worker nem recalcula nem devolve essas.
  - **A chave é a GEOMETRIA, não o índice da forma** (`assinaturaFormas`). O `forma` é só a posição da peça na lista do arquivo atual: em outro arquivo, a forma 0 é outra letra. Reaproveitar NFP por índice poria peça em cima de peça e o preço sairia **menor que o real, em silêncio** — o pior defeito possível aqui. A assinatura é a lista de contornos arredondada a 3 casas, **sem hash**: colisão viraria encaixe errado virando preço.
  - Entram na chave o **vão** e a tolerância (a base é calculada sobre o contorno já inflado) e `useHoles`. **Não** entram chapa, margem, giro nem quantidade de jogos — nenhum deles altera o NFP entre duas peças, só quais deles são necessários. É exatamente por isso que trocar o giro reaproveita o que já existe.
  - **Uma entrada só**, substituída quando a assinatura muda: a memória fica limitada ao conjunto atual (um conjunto de 13 formas com 4 giros dá ~10MB). O preço disso é que ir e voltar no vão, ou alternar entre dois arquivos, recalcula.
  - A **fase 1 passou a rodar sempre**, mesmo com um worker só. Com um worker não há o que repartir, mas é ela que devolve as bases para o hook — sem isso não haveria o que guardar.
  - Medido na interface (frase de 36 peças em 13 formas): 1ª vez **25,2s**, 2ª vez **5,9s**; trocar para 90° e voltar para 180° → **6,2s**. Área **idêntica** (0,356 m²) em todas as vezes que o ajuste era o mesmo.
  - **Teste**: `.playwright/teste-cache-nfp.mjs <arquivo-grande> <outro-arquivo>` — mede as duas passadas e confere que a área volta a ser a mesma depois de trocar giro, vão e arquivo. Compara **área ocupada**, não o preço em R$: a área é o que o motor multiplica, e não depende da Edge Function (que pede login no dev-preview).
- **Onde o tempo vai** (`.playwright/bench-nfp.mjs`): com poucas peças é quase tudo NFP (91% em 5 peças a 180°); com muitas, é quase tudo posicionamento (85% em 45 peças sem giro). São gargalos diferentes — os itens 7 e 8 atacam o primeiro, o 9 ataca o segundo.
- **CSS Nesting não tem nada a ver com isto.** O guia da MDN com esse nome é sintaxe de folha de estilo (regra dentro de regra, com `&`). O nosso "nesting" é encaixe de peças em chapa, geometria computacional. Mesmo nome, assuntos sem relação.
- Teste de ponta a ponta: `.playwright/teste-encaixe-ui.mjs <arquivo.svg>` (sobe o arquivo pela interface, encaixa com vão 0 e 10mm, confere que o vão aumenta o consumo, e lê o preço final vindo da Edge Function).

## Letra Caixa com preço MANUAL, migrando material a material (11/11/26)
A pedido do Étto ("preciso definir os preços na página de configurações"). **Configurações > Produtos > Letra Caixa.** A conta fica em `src/lib/precoLetraCaixa.ts`, fora do componente de propósito: é a parte que vira dinheiro, então precisa ser testável sem navegador.

**Dois modelos na mesma aba, como no motor:**
- **PVC** → R$/m² da placa, por espessura, com **piso de projeto** (lista `pvcEspessuras`, reaproveita o `CustomVariationsManager`).
- **ACM, Galvanizado, Inox, 3D** → R$/cm de altura × nº de caracteres, por **faixa de altura** (`FaixasAlturaManager`, editor próprio).

**A migração é material a material, e isso é o ponto principal.** Enquanto a tabela de um material está em branco, **aquele material continua no motor**. Preencher tudo de uma vez deixaria a aba inteira sem preço até a última linha ser digitada. O painel mostra **"Origem do preço: tabela em Configurações / motor de precificação"** — sem isso, o vendedor não teria como saber qual dos dois valeu.

- **`LetraCaixaConfig` foi reescrita.** Os campos antigos (`espessura10mm: 50`, `pinturaAutomotiva`, `fitaDuplaFace`) eram resíduo de um esquema que **nunca bateu com o motor** — o PVC real é R$524/m², não R$70. Dados velhos salvos são inofensivos (deep-merge preserva; a calculadora lê só as chaves novas). `letraCaixa` também saiu de `SECTION_OPTIONS` em `productOptions.ts`, que semeava aquela lista morta.
- **Zero NÃO vira preço.** Toda função devolve `null` quando a tabela está vazia ou zerada, e a tela mostra aviso âmbar em vez de R$ 0,00 — um zero pareceria orçamento válido e sairia como proposta.
- **A faixa de maior `ateCm` cobre tudo acima dela.** Senão uma letra de 2m ficaria sem preço justamente no orçamento grande, que é o que menos pode falhar.
- **O frontal acrílico tem tabela própria** (LED já no preço) e **não** leva o +45% da retro por cima. Sem a tabela dele preenchida, devolve `null` em vez de cair na tabela padrão — que daria um preço mais barato e errado.
- **O piso de projeto incide DEPOIS da iluminação.** Antes, um letreiro pequeno retroiluminado pagaria piso + 45% sobre o piso.
- ⚠️ **A alíquota de NF muda junto**: manual usa `ALIQUOTA_NF` (9,35%), motor usa `ALIQUOTA_NF_MOTOR` (9,31%) — mesmo comportamento das outras abas manuais. Conferido: PVC 20mm, 1 m² → 524 × 1,0935 = **R$ 572,99**.
- **O encaixe por arquivo segue funcionando**: em modo arquivo a área entra como `largura = área, altura = 1`, então `área × R$/m²` dá o mesmo que a convenção do motor (gotcha 2).
- **Perdeu-se o fator de largura** que o motor aplicava quando a largura total era informada (`fator_largura_aplicado`). A regra dele não é conhecida fora da skill, e reproduzi-la por chute sairia como preço errado. No modo manual o campo não entra na conta.
- **Defeito pego e corrigido na hora**: o painel lia `result.alerta`, `result.preco_por_letra` etc. **sem guarda**, e no modo manual `result` é `null` — a aba quebraria ao abrir. O `tsc` não pegou. Hoje todas as leituras são `result?.`.
- **Testes**: `.playwright/teste-letra-caixa-preco.mjs` roda a conta **sem navegador** (compila o módulo com esbuild) em 17 casos — piso, limites de faixa, altura acima da última faixa, frontal sem tabela, retro, e os quatro casos de "cai no motor".

**O que falta, e é dado que só o Étto tem:** as faixas e os R$/cm de ACM, Galvanizado, Inox e 3D, as espessuras de PVC **10mm e 30mm**, e a tabela do frontal acrílico. Do motor só está confirmado **PVC 20mm = R$524/m² e piso R$300**. Enquanto não forem preenchidos, esses materiais seguem no motor — nada quebra, nada muda de preço.

## Perguntas do orçamento na aba Adesivos (18/12/26)
A pedido do Étto: *"é laminado? vai ter instalação externa? porque isso muda totalmente o preço da tabela, e reduz erros de quem está orçando"*. Janela que abre **depois da medida e antes do preço**, só na aba Adesivos. `PerguntasAdesivo.tsx` (hook + diálogo + resumo + caixa de instalação) consumido pelo `AdesivoManualCalculator`.

**🔴 Laminação na aba Adesivos NÃO é uma "função" que se liga — são DOIS itens da tabela dele.** "Adesivo Impresso" R$100/m² (só refilado) e "Adesivo Impresso Laminado Fosco ou Brilho" R$150/m². Por isso responder SIM **troca o tipo selecionado** (`PAR_LAMINACAO = { sem: 'digital', com: 'digitalPeliculaTransparente' }`) em vez de somar adicional: a diferença de R$50/m² **já é** o preço da laminação, posto por ele. Criar um adicional de laminação por m² (como a Placa PS tem) daria **dois caminhos para o mesmo serviço** — "Impresso + laminação" e "Impresso Laminado" —, que concordam só enquanto ninguém editar um dos dois. É o defeito que a Gráfica já custou a evitar (offset 180g, 07/12/26).
- **O chip do tipo troca junto**, à vista: sem isso o preço saltaria 50% sem o vendedor ver de onde veio.
- ⚠️ **Só este par tem versão laminada na tabela.** Transparente, perfurado, jateado, refletivo e imã não têm — neles a pergunta **não aparece** (perguntar sem ter com o que cobrar é pior que não perguntar). Para estendê-la seria preciso o R$/m² laminado de cada um, que **só o Étto tem**.
- A pergunta também some se ele **excluir** um dos dois itens em Configurações — o guarda olha a lista, não só o id selecionado.

**Instalação externa**: quatro valores **pré-fixados informados por ele** — **R$80 / R$120 / R$150 / R$250** (`instalacaoValor1..4` em `AdesivoConfig`, editáveis em Configurações > Produtos > Adesivos). Campos fixos e não lista dinâmica, mesmo critério do Toldo e da Lona. **Valor zerado não é oferecido** — é assim que se trabalha com duas ou três opções.
- **Entra ANTES da nota fiscal**, porque é serviço que nós prestamos e vai na nota — ao contrário do **deslocamento**, que é repasse e fica fora dela. Assim o desconto de "sem nota" continua sendo exatamente a alíquota do total. O diálogo diz essa diferença na tela, senão o vendedor cobraria as duas coisas achando que é a mesma.
- ⚠️ **NÃO multiplica pela quantidade** — é valor fechado por orçamento (vinte adesivos no mesmo lugar são uma instalação). **Premissa minha**, coberta por teste: se ele quiser por peça, é uma linha.
- Sai na **cópia para o cliente** ("Instalação inclusa: R$ X"), mesmo critério do adesivo no verso do Laser: senão vira discussão na entrega. Continua sem "com/sem nota" e sem linha de desconto, que são números internos.

**É a PRIMEIRA janela modal de uma calculadora** (o `Dialog` existia, usado só em Configurações). Daí as proteções, todas cobertas por teste:
- **Abre depois que ele PARA de digitar** (`ESPERA_MS = 700`), não a cada tecla. Sem isso, digitar "0,3" na altura abriria a janela entre o "0," e o "3" — a medida fica válida no meio da digitação.
- **Abre UMA vez por orçamento.** Trocar o tipo ou corrigir a medida **não** reabre; as respostas ficam à vista (`ResumoRespostas`) com botão "Alterar". Reabrir a cada clique viraria obstáculo, e vendedor com pressa aprende a fechar sem ler. **Apagar a medida zera as respostas** — é o gesto de "começar outro orçamento".
- **Fechar no Esc não responde por ele**: o preço fica **retido** com aviso âmbar e botão "Responder as perguntas". Assumir "não" no silêncio é exatamente o erro que isto existe para evitar.
- **Não dá para confirmar pela metade**: o botão fica desligado enquanto faltar resposta, e marcar instalação **sem escolher valor** não passa — seria somar R$ 0,00 em silêncio (mesmo critério de "zero não vira preço").
- **Conferida a 390px**: a janela cabe, não cria rolagem lateral e dá para responder — é o aparelho em que o app mais é usado.

**O Recorte 1 Cor e 2 Cores (motor) pergunta SÓ a instalação** (estendido no mesmo dia, a pedido do Étto: *"estenda para o recorte 1 e 2 cores também, porém adesivo recorte não tem laminação, nós já melhoramos a questão de preços adicionais com relação a acabamento, tem demora de limpeza etc... se vai máscara transparente"*).
- **`perguntaLaminacao={false}` ali não é economia, é a ausência do produto**: não existe vinil de recorte laminado na tabela, e o que a laminação seria no recorte já tem dois controles próprios — a **máscara de transferência** (caixa que vai como `p_com_mascara` para o motor) e o **nível de dificuldade** (minutos de bancada por peça, que é o "demora de limpeza"). Uma terceira pergunta sobre a mesma coisa daria caminhos concorrentes para o mesmo serviço.
- O diálogo **aceita uma pergunta só**: o texto de apoio troca para "Uma pergunta que muda o valor da tabela" e o `ResumoRespostas` entra com `mostrarLaminacao={false}`. Sem isso a janela anunciaria duas perguntas e mostraria uma.
- **São DOIS diálogos, não um compartilhado.** O manual segue com o dele sob `{!isEngine && …}` e o motor tem o seu dentro do `AdesivoRecorteEngineCalculator` — montar os dois ao mesmo tempo abriria duas janelas sobre a mesma medida. Cada painel tem o seu `usePerguntasAdesivo`, com a chave de medida do painel.
- **A chave de medida do motor carrega o `modo`** (`${modo}|${largura}|${altura}|${metrosLineares}|${quantidade}`): aquele painel tem medida por retângulo **e** por metro linear, e trocar de um para o outro é outro orçamento.
- **A instalação entra DEPOIS do `preco_final` e ANTES da NF**, pelo mesmo caminho da bancada de dificuldade (`extras = bancada + instalacao`), com a alíquota **do motor** (9,31%) — assim o desconto de "sem nota" continua sendo exatamente a alíquota do total. O app continua sem recalcular nada que a skill devolveu.
- ⚠️ **Trocar 1 Cor ↔ 2 Cores NÃO reabre a janela, e está certo**: é o mesmo componente, a mesma medida e o mesmo orçamento (só mudou o nº de cores). Quem começa outro orçamento é **apagar a medida**. A primeira versão do teste esperava o contrário — a expectativa é que estava errada, não o código.
- ⚠️ **O preço do motor não é testável no dev-preview** (a Edge Function `calc-adesivo-recorte` pede login — mesma limitação de Vidro, Luminoso e Letra Caixa). Por isso o teste **intercepta a resposta dela** (`p.route`) com `preco_final: 200 / preco_final_com_nota: 218,62`. Não é fingir o componente: como o app **nunca recalcula** a saída da skill, travar a parte dela deixa medida exatamente a nossa — instalação antes da NF, uma vez por orçamento. A alternativa era não testar o caminho do motor.

- **Três testes que já existiam passaram a esbarrar na janela** (`verifica-chips`, `teste-dificuldade-ui`, `teste-adesivos-painel`): eles preenchem medida de adesivo e esperam o preço, que agora fica retido. Ganharam `responderPerguntasAdesivo()` (`.playwright/ajuda-adesivos.mjs`) — e **nenhum valor esperado mudou**, o que prova que responder "não/não" devolve exatamente o preço de antes.
- Troca no `AdesivoManualCalculator` conferida **contando elementos antes e depois**: `<div>` 30→33 e `</div>` 30→33 (os 3 do bloco retido + a linha da instalação), `<Button>` 2→3, e `<Input>`, `CalcCheckbox`, `<label>`, `OptionChip`, `ChipProduto` **iguais**.
- Troca no `AdesivoRecorteEngineCalculator` conferida **contando elementos antes e depois**: `<div>` 35→38 e `</div>` 35→38 (2 do bloco retido + 1 da linha da composição), `<Button>` 2→3, `<span>` 18→21, e `<Input>`, `CalcCheckbox`, `<label>`, `OptionChip`, `<select>` **iguais**.
- **Teste**: `.playwright/teste-perguntas-adesivo.mjs`, **69 verificações em 9 partes** (eram 40 em 8 antes do recorte entrar). **Provado contra o defeito**: tirando o ramo de retenção reprova em 1 ponto; tirando também o `!!respostas` do `temPreco`, em 2 — inclusive o grave, **"o preço continua retido → R$ 106,00"**.
  - ⚠️ A primeira tentativa de prova **passou com o defeito dentro**: tirei só o `&& !!respostas` do `temPreco` e nada reprovou, porque quem de fato esconde o preço é o **ramo do JSX** (`!respostas ? aviso : …`). O `temPreco` é a segunda tranca (guarda copiar/cotação). Prova que não viu o defeito não prova nada — a injeção certa é no ramo.
  - **No ramo do motor, provado nas duas metades**: tirando a instalação do `extras` reprova em **5** pontos (R$ 349,79 → R$ 218,62, o de 3 un, o "sem nota" e o desconto); desligando o ramo de retenção, em **3** — inclusive o grave, **"o preço fica retido → R$ 218,62"** —, mais o botão de reabrir que deixa de existir.
  - ⚠️ **A composição podia mentir sozinha — corrigido em 18/12/26.** Tirar a instalação da soma **mantinha a linha "Instalação externa:" na tela**, porque o valor era devolvido como número à parte (`precos.instalacao`) do que entrava no preço: a linha anunciava um valor que não estava no total, e **só as verificações de preço pegavam** — a da linha passava com o defeito dentro. Hoje os extras vão numa **lista só** (`ExtraRecorte`/`ExtraAdesivo`: `chave` + `rotulo` + `valor`): o **mesmo array** é somado no preço e renderizado na composição, então tirar o extra da conta tira a linha junto, **por construção**. A **cópia para o cliente** e a **descrição da cotação** também leem a lista (`extraInstalacao`), pelo mesmo motivo: instalação que não foi cobrada não pode ser prometida na entrega.
    - **Feito nos DOIS painéis**, porque a fraqueza era a mesma: no motor são 2 extras (bancada + instalação) e no manual são 3 (bancada + instalação + máscara). A **máscara do motor não entra na lista** — ela vem de `result.custo_mascara`, é número da skill, não extra nosso. O mesmo vale para deslocamento.
    - **O rótulo mora junto com o valor** (inclusive o "Recorte complexo (8 min/peça):", montado no `useMemo`). É o que torna o acoplamento estrutural em vez de disciplina: não há como renderizar a linha sem o valor que foi somado.
    - **Provado nas duas metades**: injetando `if (false)` no `extras.push` da instalação, o motor reprova em **6** pontos (eram 5) e o manual em **7** — e em ambos **"a composição mostra a instalação" passou a reprovar junto**, que era exatamente a verificação que antes passava com o defeito dentro.
    - Troca conferida **contando elementos**: as 3 linhas condicionais do manual viraram 1 `map` (`<div>` 33→31, `<span>` 19→15) e as 2 do motor também (`<div>` 38→37, `<span>` 21→19) — exatamente o que foi colapsado, com `<Input>`, `CalcCheckbox`, `<label>`, `OptionChip` e `<Button>` **iguais** nos dois. **Nenhum valor esperado da suíte mudou** (27 de 27), o que prova que o preço e as linhas na tela continuam os mesmos.
- Suíte rápida: 26 → **27 testes** (o recorte entrou no mesmo arquivo, não num novo). Lint foi de 27 para 28 avisos, o do `PerguntasAdesivo.tsx` — `react-refresh/only-export-components`, o mesmo que `DificuldadeRecorte.tsx` e `Parcelamento.tsx` já têm (hook e componente no mesmo arquivo).

## Varredura: a linha da composição mente em outra aba? (19/12/26)
Pedida pelo Étto depois da correção dos Adesivos. **Medida no navegador, aba por aba, não inferida do código.**

**Resposta curta: hoje nenhuma linha está mentindo — mas em 5 abas ela PODE, e em três nada pegaria.** O que existia nos Adesivos era valor somado por um caminho e exibido por outro; isso se repete onde quer que o app tenha **adicional próprio** (algo que ele soma por fora do preço/m²).

**Conferido ligando e desligando cada adicional e medindo se o preço varia exatamente o que a linha anuncia** (× alíquota): Lona laca R$60→R$63,60 · Laser adesivo no verso R$180→R$190,80 · DTF Uber R$50→R$53,00 · Gráfica dobra R$3→R$3,18 · Toldo viseira R$250→R$265,00 · Toldo solda R$54→R$57,24. **Seis de seis coerentes.**

| aba | adicional | pode divergir? | algum teste pegaria? |
|---|---|---|---|
| **Lona** | laca UV | **sim, e é o pior caso** | **não** |
| **Toldo** | viseira · solda · laterais | sim | **não** (ver abaixo) |
| **DTF** | Uber | sim | **não** |
| Laser | adesivo no verso | sim | sim (`teste-laser-adesivo`) |
| Gráfica | dobra ABNT | sim | sim (`teste-grafica`) |
| Letra Caixa | pintura PU | só na caixa da esquerda, não há linha na composição | sim |
| Adesivos | instalação · bancada · máscara | **não** (lista única, 18/12/26) | sim |
| Placas PS/ACM, Etiquetas, Fachada | — (só área × preço) | não há o que divergir | — |
| Vidro, Luminoso, Cavaletes | — | **não**: o preço é o número do motor e as linhas são a decomposição **da própria skill**; o app não soma nada | — |

- 🔴 **A Lona é o pior caso porque lá são duas FÓRMULAS diferentes, não duas leituras do mesmo valor.** O preço faz `(base + laca) × área` (a laca é dobrada dentro do `precoM2`, em `LonaCalculator.tsx:55`) e a linha calcula `laca × área` **de novo, por fora**. As duas só concordam por **distributividade** — é acerto de álgebra, não valor compartilhado. **Provado**: tirando `precoM2Laca` do `precoM2`, o preço para em R$212,00 e a linha segue anunciando "Laca de proteção UV: R$60,00".
- As demais são o caso mais brando: termos nomeados somados numa expressão só (`base + viseira + custoSolda`) e devolvidos individualmente. Divergir exige editar a soma e não a linha — que foi exatamente o que aconteceu nos Adesivos.
- **Deslocamento tem a mesma forma em 7 abas** (somado à parte e renderizado à parte) e **nenhum teste da suíte preenche um valor de deslocamento** — as únicas menções nos testes são comentários. Ficou como está: é repasse, não entra na NF, e mexer nele tocaria 7 arquivos de uma vez.

### ⚠️ Achado de tabela: dois "testes" da suíte rápida NÃO conseguem reprovar
Descoberto ao tentar provar que o Toldo estava guardado: injetei o defeito (tirei a viseira da soma) e **`teste-toldo.mjs` passou com código 0**. Ele **imprime** os preços e a composição, mas não compara com nada e não tem `process.exit` — é script de **captura**, não de verificação. Os números do Toldo registrados neste arquivo ("cortina 5×2 R$2.902,15…") foram lidos à mão da saída dele, nunca travados.
- O mesmo vale para **`teste-ordem-fachada.mjs`**: calcula `reordenou` e **imprime** "ORDEM NOVA / preservada", sem reprovar. Os 4 casos que este arquivo diz que ele cobre são 4 casos **exibidos**.
- Na suíte rápida, 5 dos 27 scripts não têm `process.exit`: esses dois mais `auditoria-ui`, `larguras-chips` e `shot-adesivos-ordem` — os três últimos são relatórios por natureza e estão certos assim. **Só esbarram em erro de console ou em seletor que some**; valor errado passa.
- **Não foram corrigidos nesta passada** — virar asserção exige fixar valores esperados para cada um dos casos que eles percorrem, e isso é trabalho à parte. Fica registrado para não se confiar neles como portão.

### `teste-composicao.mjs` — a guarda que faltava
**Nenhum dos 27 testes media COERÊNCIA entre o que a tela diz e o que ela cobra** — todos mediam valor. Foi por isso que o defeito dos Adesivos atravessou a suíte: as verificações de preço pegaram, a da linha passou.
- Liga/desliga cada adicional e exige `variação do preço == valor da linha × alíquota`, nos **6 adicionais de 5 abas**. De quebra, **Lona e DTF ganharam seu primeiro teste** (a laca e o Uber não eram tocados por nenhum).
- ⚠️ **O Uber do DTF já nasce ligado**, então ali o clique **desliga** — por isso a comparação é pelo **módulo** da diferença. Descoberto medindo (o preço *caiu* de R$370,47 para R$317,47), não lendo o código.
- **Provado contra o defeito em DUAS abas de uma vez**: tirando a laca do `precoM2` e a viseira do `produtoSemNota`, reprova com saída 1 em **2 pontos** — e os outros 4 seguem OK, ou seja não é teste que reprova por qualquer coisa.
- Suíte rápida: 27 → **28 testes**.

## Alíquota de nota fiscal editável em Configurações (17/12/26)
A pedido do Étto: *"preciso ter uma opção de mudar o custo de nota fiscal em configurações"* — **a contadora apurou a alíquota real da empresa em 6%**, e trocar imposto não pode depender de deploy. **Configurações > Pagamento > Nota fiscal.**

A `ALIQUOTA_NF = 9,35` era **constante de propósito** desde 15/08/26, e a razão estava escrita: config salva por vendedor sobrescreve o default no deep-merge, então mudar só o default não alcançaria quem já salvou. Isso **continua verdade** — o que mudou é que agora existe **tela**, então o valor salvo é escolha dele e não resíduo. Vai pelo **`NotaFiscalContext`** (`useAliquotaNf`), mesmo caminho do `ParcelamentoContext`: são 11 calculadoras, e passar prop a prop seria 11 assinaturas mais 11 chamadas no `Index.tsx`.

**🔴 O campo JÁ EXISTIA na config dele, com 9,31% — e ligar a tela sem mais nada teria mudado o preço de 11 abas em silêncio.** `config.notaFiscal.percentual` vinha de um esquema antigo: **nunca teve tela** e **nenhuma calculadora o lia** (elas usavam a constante). Na config salva estava **9,31%**, que é a alíquota do **motor**; o padrão de fábrica era **15%**. Nenhum dos dois pode ter sido digitado por ele, porque não havia onde digitar. Daí `limparAliquotaNfResidual()` em `productOptions.ts`: os **dois valores anteriores conhecidos** voltam ao padrão, e **qualquer outro número fica** — mesmo critério de `atualizarLaserIntocado`. Sem isso, o primeiro carregamento baixaria todo orçamento manual de 9,35% para 9,31% sem ninguém pedir.
- **O padrão nasceu em 9,35% e virou 6% no mesmo dia.** A primeira versão manteve 9,35 de propósito (ligar a tela não mudava preço nenhum sozinha, e os 9 testes que cifravam ×1,0935 seguiam válidos); horas depois o Étto pediu *"deixe o padrão em 6%"* — senão pagar o imposto certo dependeria de ele abrir a tela e digitar, e quem nunca abrisse seguiria em 9,35%. **Isso mudou o preço de 11 abas de verdade**: todo orçamento manual caiu ~3,06% (1,0935 → 1,06), e os **9 testes tiveram os valores esperados recalculados** — A4 sulfite R$ 2,73 → **R$ 2,65**, acrílico 1 m² R$ 410,05 → **R$ 397,49**, piso do Laser R$ 65,61 → **R$ 63,60**, refletivo 20 un R$ 511,76 → **R$ 496,08**.
- ⚠️ **9,35 NÃO entrou na lista de resíduos, de propósito.** Agora que o campo tem tela, 9,35 é um número que ele **pode** digitar; pô-lo na lista o tornaria impossível de salvar (voltaria a 6% em todo carregamento). Conferido por SQL antes de decidir: a única config salva tinha **9,31** (de 09/12), então ninguém chegou a guardar 9,35 e não havia o que alcançar. O teste trava os dois lados — 9,31 volta ao padrão, 9,35 fica.
- A constante `ALIQUOTA_NF` **não sumiu**: virou o padrão de `defaultConfig.notaFiscal.percentual` e a rede de segurança do contexto. Precisou **subir no arquivo**, para antes do `defaultConfig` — referenciar `const` declarada depois, dentro de objeto avaliado na carga do módulo, estoura por TDZ.

**⚠️ As abas do MOTOR NÃO seguem os 6%, e isso é limitação real, não esquecimento.** Vidro, Luminoso, Cavaletes, Recorte 1-2 cores e a Letra Caixa quando cai no motor têm o valor com nota **calculado pela skill** (`preco_com_nota`, ×1,0931); o app só escolhe entre as duas colunas que ela devolve e **nunca recalcula**. Baixar `ALIQUOTA_NF_MOTOR` mudaria **só o rótulo** e passaria a anunciar alíquota diferente da cobrada — o defeito de "dois números para a mesma nota" (11/11/26). **Para essas abas seguirem os 6%, a mudança é nas funções `calc_*` da skill**, fora deste app. Configurações diz isso na própria tela, para ele não procurar o campo. ⚠️ Enquanto a skill não mudar, essas abas cobram **3,31 pontos de NF a mais** do que a alíquota real.
- **A Letra Caixa é a única tela com os dois caminhos juntos**: o rótulo da caixa de NF troca conforme a origem do preço (`usaManual ? aliquotaNf : ALIQUOTA_NF_MOTOR`).

**Guarda-corpos, porque o campo é imposto e alimenta 11 abas:**
- **Negativo, `NaN` e `Infinity` viram o padrão, nunca preço** (`aliquotaUtilizavel`). O grave é o negativo: faria "com nota" sair **mais barato** que "sem nota" e o desconto de dispensar a nota virar acréscimo. O campo da tela já barra sinal, mas quem alimenta o contexto é a config **salva**.
- **Zero PASSA de propósito** — 0% é configuração legítima (quem não emite nota), e ali "com nota" ser igual a "sem nota" é a resposta certa. Quem avisa é Configurações, onde dá para corrigir. **É a exceção à regra de "zero não vira preço"**: aqui zero não esconde preço faltando, é um preço válido.
- **Acima de 30% avisa que faltou a vírgula.** O campo aceita até 999,99: "600" em vez de "6" multiplicaria o preço por **7** em todas as abas manuais.
- Alíquota é **uma só para todos os manuais** — não volta a ser campo por produto. Os `notaFiscalPercentual` por seção seguem mortos nos types (compat de deep-merge), e era justamente isso que produzia dois números para a mesma nota.

- Troca nas 11 calculadoras conferida **contando elementos antes e depois**: `<div>`, `</div>`, `<Input>`, `CalcCheckbox`, `<Button>` iguais em **11 de 11 arquivos**. Paleta Ctrl+K ganhou o destino ("alíquota", "imposto", "nf" acham).
- **Teste**: `.playwright/teste-aliquota-nf.mjs`, 35 verificações em 5 partes — a migração e os guarda-corpos **sem navegador** (via esbuild), o padrão de 6% na tela, o vai-e-volta Configurações → preço (digita **9,35** e o A4 sulfite sobe de R$ 2,65 para **R$ 2,73**, desconto exato de R$ 0,23 — digitar 6 não provaria nada depois que 6 virou o padrão), as abas do motor **continuando** em 9,31%, e os dois avisos. **Provado contra o defeito duas vezes**: devolvendo a calculadora à constante reprova em 4 pontos; tirando a limpeza do resíduo, em 4. Depois da troca para 6%, **mais duas**: devolver `ALIQUOTA_NF` a 9,35 reprova em **15** pontos (e a Gráfica em 16); pôr 9,35 na lista de resíduos reprova no ponto que prova que ele consegue digitá-la.
  - A migração só dá para testar **fora** do navegador: o `dev-preview` parte sempre do `defaultConfig`, então o resíduo da config **salva** nunca apareceria num teste de tela.
  - ⚠️ **O que o teste NÃO pega**: a alíquota faltando nas dependências do `useMemo` do preço. Tirei a dependência da Gráfica e **o teste passou igual** — salvar a config troca a identidade do objeto `config` inteiro, então outras dependências mudam junto e o memo recalcula de qualquer jeito. A dependência ficou nas 11 por estar correta, mas quem garante o recálculo neste caminho é a troca de `config`.
- Suíte rápida: 25 → **26 testes**. Lint foi de 25 para 27 avisos, os dois do `NotaFiscalContext.tsx` — `react-refresh/only-export-components`, o mesmo que **todo** contexto do projeto já tem (`Parcelamento`, `Cotacao`, `Auth`).

## Painel "Orçamento" da aba Adesivos no alto da direita (07/12/26)
A pedido do Étto: *"o valor do orçamento fique ao lado direito em cima igual aos outros, atualmente os itens atrapalham a coluna de preço... veja como está em Gráfica"*.

**A aba Adesivos era a única em que a lista de produtos morava FORA da grade de 2 colunas** — em largura cheia, acima dela (decisão de 30/10/26). Com 10 tipos, a coluna da direita só começava depois do fim da lista: o número que a tela inteira existe para mostrar aparecia abaixo de 10 itens. O bloco de medidas tinha o mesmo problema, e levava um `lg:w-1/2 lg:pr-4` justamente para fingir a largura da coluna da esquerda.

**Agora os dois moram na coluna da esquerda e o painel começa no alto da direita**, como Gráfica, Laser e Lona. Medido: `painel.top == grade.top` e o painel **acima do primeiro chip** nos três estados da aba.

- **A lista voltou para UMA coluna** e o `lg:w-1/2` do bloco de medidas saiu. As duas colunas de 30/10/26 existiam porque, em largura cheia, o chip chegava a **1118px** — o dobro das outras abas. Dentro da coluna o chip tem **652px**, exatamente o de Lona, Placas, Fachada e DTF (conferido por `larguras-chips.mjs`: a aba deixou de ser a exceção). Uma coluna também é o que o rótulo mais longo exige — *"Adesivo Impresso Laminado Fosco ou Brilho"* não cabe numa linha em meia coluna, e o preço precisa ficar na mesma linha do nome.
- **O seletor de tipo entra no painel do motor por um prop novo, `seletorTipo`.** Era a parte que exigia trabalho: Recorte 1 Cor e 2 Cores trocam o **corpo inteiro** da tela (renderizam `AdesivoRecorteEngineCalculator`, que tem grade e painel próprios). O seletor **não pode morar dentro** desse componente — é ele que escolhe entre o motor e o manual, então trocar para um tipo manual desmontaria o próprio seletor. Ele é definido uma vez (`listaTipos`, uma const de JSX) e **colocado nos dois lugares**, em vez de duplicar a marcação.
- **Nenhum cálculo foi tocado**, nem no manual nem no motor: Refletivo 0,60×0,30 × 20 un continua **R$ 511,76**. Troca conferida **contando elementos antes e depois** nos dois arquivos, como manda a regra da casa: `<div>` 30→30 e 35→35, `<Input>`, `<label>`, `CalcCheckbox`, `OptionChip`, `ChipProduto`, `Button` iguais em **9 de 9**.
- **Teste**: `.playwright/teste-adesivos-painel.mjs` — painel no alto da grade **e acima do primeiro chip** nos três estados (manual, 1 cor, 2 cores), nenhum chip invadindo a faixa horizontal do painel, seletor sobrevivendo no modo motor, chip em 652px, sticky a 768px e **solto** a 390px, e o preço do refletivo. **Provado contra o defeito**: devolvendo a lista à largura cheia, reprova com saída 1 em **7 verificações**.
  - A verificação "painel acima do primeiro chip" é necessária junto com `painel.top == grade.top`: com a lista em largura cheia o painel **também** era o primeiro filho da coluna — era a grade inteira que começava tarde. Só a primeira metade passaria com o defeito no lugar.
- Suíte rápida: 24 → **25 testes**.

## Auditoria de preços da Gráfica + faixas de quantidade (07/12/26)
O Étto pediu auditoria dos preços da aba Gráfica contra o mercado do Vale do Paraíba, e informou o posicionamento: **"não quero ser o mais barato, mas também não quero ser o mais caro"** — papelaria é serviço que ele está **agregando**; o dinheiro de verdade vem de fachada em ACM, lona e adesivo em plotter de grande formato. Parque: **T3170x (24") + L1250**; mídia comprada no **Mercado Livre e na MLPrint**.

**Resultado da auditoria: os preços estavam compatíveis.** Diferente do Laser, não havia item fora de curva — a aba foi semeada em 05/12 com pesquisa de mercado e a conferência confirmou. Os três achados foram outros, e dois viraram código.

**Comparáveis usados** (nenhuma gráfica do Vale do Paraíba publica tabela — isso é um limite real desta auditoria): **Live Printer** (Niterói-RJ, PIX, 10/10/26) para plotagem; **Arquiprint** (Campinas-SP, sem data, rodapé ©2021) como piso agressivo; **Imprimir Express** (Tatuí-SP, catálogo 2026) para A4/A3 com faixas; Copiadora Master, Maisgrafika, Inove, Loja Kiwy, imprimir.shop e Quadratto para itens avulsos.
- ⚠️ **O `CLAUDE.md` atribuía a Live Printer a SP — ela é de Niterói-RJ.** Os preços de plotagem semeados em 05/12 foram ancorados numa gráfica do Rio. Como coincidem com o que ela cobra, o número está bom; a procedência estava errada.
- ⚠️ Os valores da Imprimir Express vieram de **resumo da página, não do texto literal** (a página é servida como imagem). Valem como faixa; reconferir antes de mexer em preço por causa deles.
- A conversão deles de metro linear para m² **bate entre A2 e A1 com 1–2%**, o que mostra que a tabela é real: sulfite 90g ~R$36/m² · sulfite 180g ~R$76 · foto matte 108g ~R$60 · foto matte 230g ~R$90 · UltraChrome 260g ~R$142 · adesivo sulfite 90g ~R$80.

### ⛔ A0 saiu da lista — a máquina não produz
**A T3170x é de 24" (61 cm) e o A0 mede 84,1 × 118,9 cm: os DOIS lados passam da largura.** Não sai nem girando o arquivo. Eram dois itens vendáveis (`plotA0Traco` R$15, `plotA0Cor` R$19) que a produção não entrega.

A regra já existia (`LARGURA_MAX_M = 0,61`), mas `foraDaLargura` só é avaliada no modo **por m²** (`!porFolha`) — itens por folha nunca a disparam. O vendedor podia fechar um A0.
- **A1 continua**: 59,4 ≤ 61, com 8 mm de folga de cada lado. É assim que plotter de 24" faz A1. A2, A3 e A3+ também cabem.
- **Terceirizar não fecha**: a Live Printer cobra **R$15 traço / R$18 colorida** em A0 — exatamente o que estava na lista. Seria revender ao custo, sem margem nem controle de prazo. Para oferecer A0 de verdade é máquina de 36" (a T5170 da mesma linha).

### 🔴 Faixas de quantidade — o maior buraco comercial, agora fechado
Era o **único bloco do app em que toda fonte de mercado tem desconto por volume e o app não tinha nenhum**. Um pedido de **100 folhas A3 fotográficas saía por R$900** aqui contra **~R$150** na Imprimir Express. A venda não se perde no avulso; se perde no volume.

| | 1 un | depois |
|---|---|---|
| Imprimir Express A3 foto 180g | 6,50 | 5,50 · 3,80 · 2,00 · **1,50 (>100)** = −77% |
| Imprimir Express A4 offset 180g | 3,50 | 2,50 · 2,00 · 1,50 |
| imprimir.shop adesivo A4 | 19,97 | 14,97 (≥4) · 11,97 (≥11) |
| Inove A3 foto | 15,00 | 9,00 (>30) |

**`FaixaQuantidade` + `precoPorQuantidade(item, qtd)`** em `pricing.ts`. Vale a faixa de **maior `aPartirDe`** que não passa da quantidade; item **sem** faixas usa `price`, que é como as outras 14 abas funcionam — por isso ligar isto não mexeu em nenhuma delas.
- **Quatro faixas**: avulso (1–9), 10–49, 50–99, 100+. Em **13 itens**: os 4 papéis de A4, os 5 de A3/A3+ e as 4 etiquetas.
- **Os valores respeitam o posicionamento dele**, e isso foi conferido por script antes de escrever: a faixa mais profunda fica **meio de caminho** entre o avulso dele e o piso do concorrente mais barato. **Nenhuma faixa fica abaixo do mais barato do mercado** e **nenhuma abaixo de 3× o insumo**. Queda do avulso até a faixa de 100: **26% a 44%**.
- **Plotagem NÃO tem faixa**, de propósito: as duas fontes com tabela de plotagem (Live Printer e Arquiprint) não têm faixa nenhuma, e a Live Printer diz explicitamente que dobrar ou enrolar não muda o preço.
- **Papel seda NÃO tem faixa**: já resolve tiragem com **três itens** na lista. Faixa por cima daria dois mecanismos de desconto se multiplicando no mesmo produto.
- ⚠️ **10 folhas custam MENOS que 9** (R$82,01 contra R$88,57). É inerente a tabela por faixa e é o que o mercado faz — a Imprimir Express tem a mesma inversão (6 × 6,50 = 39,00 contra 7 × 5,50 = 38,50). Por isso a tela mostra **a próxima faixa**: em 9 un o vendedor lê "a partir de 10 un o preço cai para R$7,50 cada" e fecha 10.
- **A tela diz qual faixa está valendo.** Sem isso o vendedor vê o unitário cair ao digitar a quantidade e não sabe por quê — nem tem como explicar ao cliente.
- **Faixa com preço zero devolve zero de propósito**: a calculadora trata como "sem preço cadastrado" e retém o orçamento com aviso âmbar, igual ao item zerado. Devolver o `price` no lugar esconderia o erro de digitação.
- ⚠️ **A faixa mais profunda assume a T3170x, não a L1250.** A tinta original da L1250 custa ~R$0,85/mL contra R$0,16/mL do bulk Melani (**5,3× mais**) e é **corante, não pigmentada** — não serve para etiqueta adesiva nem para nada manuseado. Pedido de volume em A4 vai na T3170x; na L1250 o insumo sobe e a faixa de 100 aperta.
- **Editor próprio: `FaixasQuantidadeManager.tsx`**, em Configurações > Produtos > Gráfica, abaixo das duas listas. Mesma razão do `FaixasAlturaManager`: a faixa tem **dois números** com significados diferentes e o `CustomVariationsManager` tem um campo de preço só — e ele é compartilhado por 9 seções, então somar lista dinâmica no diálogo dele cobraria o risco das outras oito para resolver problema de uma. Avisa quando a escada **sobe** (quase sempre erro de digitação) e quando tem faixa zerada.

### ❌ O offset 180g por m² NÃO foi aumentado — minha recomendação estava errada
Eu havia recomendado subir de R$45 para R$65–70/m², por estar 41% abaixo da Imprimir Express (~R$76/m²). **Conferindo melhor, isso criaria o defeito de "dois preços para o mesmo serviço"** que esta aba existe para evitar.

O preço por folha de A3 offset 180g (R$5,50) equivale a **R$42,94/m²**, e o de A4 (R$3,00) a **R$46,88/m²**. Com o rolo a R$68, a MESMA A3 sairia por R$8,71 pelo caminho do m² e R$5,50 pelo caminho da folha — 58% de diferença para um trabalho idêntico.
- E a recomendação se apoiava num **único** comparável. Olhando o conjunto, o padrão é o contrário: o rolo dele fica **em paridade** com a folha no offset (1,05×) e no foto (1,07×), e só o **sulfite** é 20% mais barato no rolo. Ou seja, o item fora do padrão é o sulfite estar barato no rolo, não o offset estar barato.
- **R$45/m² fica.** Está abaixo da Imprimir Express, coerente com as folhas dele, e dentro do padrão que o Étto pediu.

### Margens sobre o insumo (papel MLPrint + tinta Melani, área de rolo consumida)
- **Mais gordas**: etiqueta A4 com recorte **27,9×** · etiqueta A3 com recorte 22,2× · etiqueta A4 19,0× · A4 sulfite 15,4× · A3 sulfite 13,9×
- **Mais magras**: **papel seda 100+ 2,7×** · A3 couché 4,1× · A4 couché 4,6× · A3+ foto 4,9×
- O **seda na faixa de 100 é o ponto sem folga**: R$1,50 contra R$0,55 de insumo, por ~1,5 h de impressão e corte das 100 folhas. Decisão consciente de 05/12 para encostar no Mercado Livre — só não há margem ali para absorver nada.

### O que NÃO mudou, e está certo assim
- **`pedidoMinimo` continua 0.** Ao contrário do Laser, aqui está correto: nenhuma fonte de gráfica tem mínimo geral e o balcão vende A4 a R$2,50. A decisão de 05/12 se confirma.
- **Plotagem A2/A1 está dentro de 0–8% da Live Printer** (A2 7,00/9,00 vs 6,50/9,00 · A1 10,00/14,00 vs 9,50/13,50). Nada a ajustar. ⚠️ Mas a **Arquiprint cobra A1 R$3,86** — menos da metade. Site sem data; se for atual, plotagem não se defende por preço contra operação assim.
- **Etiquetas e A3 foto ficam onde estão**: a faixa de mercado é larguíssima (etiqueta A4 de R$4,90 a R$19,97; A3 foto de R$6,50 a R$15,86) e ele está no meio das duas. O notável é a margem, não o preço.

- **Testes**: `.playwright/teste-grafica-faixas.mjs` (32 verificações: os limites 9/10, 49/50, 99/100, plotagem e seda sem faixa, escada nunca subindo nos 13 itens, a tela anunciando faixa atual e próxima, A0 ausente da lista e do texto da aba). **Provado contra o defeito nas duas metades**: desligando as faixas reprova com saída 1 em 7 pontos; devolvendo o A0 à lista, em 3. De quebra, a primeira tentativa de devolver o A0 **com o preço semeado** passou — porque `atualizarGraficaIntocada` o removeu de novo, o que prova a migração sem teste extra.
- `teste-grafica.mjs` teve duas expectativas atualizadas (A4 sulfite 10 folhas R$27,34 → **R$21,87**; A4 offset 100 folhas R$328,05 → **R$218,70**) — são exatamente as faixas entrando.
- Suíte rápida: 23 → **24 testes**.

## Auditoria de preços do Laser + pedido mínimo (07/12/26)
O Étto pediu auditoria dos preços de corte a laser contra o mercado do Vale do Paraíba. **Dois resultados: os preços foram alinhados ao concorrente direto (decisão dele) e a aba ganhou pedido mínimo de R$60** — que era o defeito real.

**O preço por m² dele estava ACIMA do mercado em 13 dos 14 itens, não abaixo.** Não havia nada a subir. O comparável é a **Infinity Place** (São Paulo capital): corte por m² com material incluso, sem instalação, 2–3 dias — o mesmo modelo de negócio. ⚠️ **Varejo (`infinityplace.com.br`), não revenda** (`revendainfinity.com.br`, ~17% mais barato): o Étto vende a cliente final.

**O defeito que a auditoria achou não era preço, era a falta de piso.** A conta era `área × R$/m²` pura, sem mínimo: uma peça de **10×10cm em acrílico saía por R$4,16** com nota. Não paga ligar a máquina nem o atendimento no balcão — e é justamente nesta aba que cai o pedido pequeno de cliente final. O concorrente cobra **R$60 de mínimo** (R$50 no MDF); o guia de preços de SJC indica R$120–500 por serviço; e o **motor da skill já tinha `preco_minimo_projeto` de R$20**, piso que se perdeu quando a aba virou preço manual em 30/07/26.
- `pedidoMinimo` em `LaserConfig`, padrão **R$60**, editável em Configurações > Produtos > Laser. Mesmo padrão da Gráfica e da Fachada: `Math.max(bruto, piso)`.
- **O piso é do PEDIDO, não da peça**: 5 peças de 10×10cm pagam **um** mínimo (R$65,61), não cinco (R$328,05). Coberto por teste.
- **Incide sobre o valor SEM nota**, para o desconto de "sem nota" continuar sendo exatamente a alíquota (R$60,00 → R$65,61 = 9,35%).
- **O deslocamento fica FORA do piso** — é repasse, não pode ajudar a atingi-lo. O **adesivo no verso conta**, porque é produto.
- A linha "Pedido mínimo aplicado" aparece na composição quando o piso morde, em âmbar. Sem isso o vendedor não saberia por que a peça pequena não baixa de R$65,61.

**Os preços novos, e por que não são a cópia literal do concorrente.** Ele publica **um preço por material cobrindo várias espessuras** (incolor R$274,99 de 2 a 10mm) e a listagem diz **"a partir de"** — então o número é o da espessura mais FINA. Copiar R$274,99 para o 10mm venderia **abaixo do preço da própria chapa** (~R$500/m²), prejuízo de R$225/m² só de material. Decisão do Étto entre três alternativas: usar o preço dele na fina e somar **só a diferença de custo da chapa** nas grossas, mantendo a margem de serviço dele constante.

| item | antes | agora | concorrente |
|---|---|---|---|
| Acrílico Colorido 3mm | 390 | **374,99** | 374,99 |
| Transparente 2mm | 380 | **274,99** | 274,99 |
| Transparente 3mm | 430 | **324,99** | ⬑ mesma faixa |
| Transparente 5mm | 600 | **424,99** | ⬑ |
| Transparente 8mm | 980 | **574,99** | ⬑ |
| Transparente 10mm | 1.250 | **674,99** | ⬑ |
| Espelhado Dourado 2mm | 590 | **303,00** | 303,00 |
| Espelhado Prata 2mm | **780** | **262,99** | 262,99 |
| Espelhado Rosé 2mm | 590 | **303,00** | não vende rosé |
| MDF 3mm | 260 | **95,90** | 95,90 |
| MDF 6mm | 380 | **103,90** | ⬑ mesma faixa |
| MDF 9mm | 520 | **110,90** | ⬑ |
| PS Transparente 2mm | 380 | **150,00** | 150,00 |
| PS Transparente 3mm | 490 | **171,00** | ⬑ |

- **A escada de custo vem do custo REAL dele** (`materiais_custos`, fornecedores dele): colorido **2mm R$102,50/m² e 3mm R$153,50/m²** — exatamente linear, **~R$50/m² por mm**. Conferido contra fábrica (Tudo em Acrílico: 3mm R$191,69/m², 10mm R$621,21/m², também linear a R$63/mm no varejo). **Não é chute**: acrílico custa por peso.
- **Espelhado Prata a R$780 era o item mais fora de curva** — 7,2× o custo contra 5,4× do Dourado, que custa praticamente o mesmo (R$108,37 e R$109,75/m²). A semente era 540; alguém salvou 780. Nada no custo justificava.
- ⚠️ **MDF 6/9mm e acrílico transparente não têm custo cadastrado** em `materiais_custos` — a margem deles foi estimada (MDF 9mm por SINAPI 05/2026, R$29,89/m²). Cadastrar resolveria.

**`atualizarLaserIntocado()` alcança a config já salva** (em `productOptions.ts`). `migrateConfig` só semeia `itens` quando a lista está **ausente**, e a config dele está salva desde 23/11/26 — mexer só na semente não chegaria nele, e ele acharia que o pedido não foi atendido. Mesmo problema e mesma solução da Fachada e da Gráfica.
- A troca é **por item** e só acontece se o preço salvo for um dos **valores anteriores conhecidos**. Preço próprio fora dessa lista **fica** — corrigir seria desfazer escolha dele.
- `espelhadoPrata2mm` aceita **dois** valores antigos (540 da semente e 780 da config salva), senão o item mais importante da auditoria seria o único a não mudar.

**O que NÃO foi feito, e é decisão dele:**
- **O modelo por m² cobra material, não tempo** — e tempo é o que a máquina vende. O múltiplo é **17,7× no MDF** (material barato, preço quase todo serviço) e **2,4× no acrílico 5mm** (material caro, preço quase todo material). No CO2 100W o acrílico 8/10mm é o que leva **mais** tempo (passadas múltiplas), e é onde a margem está menor. O m² também ignora o **comprimento de corte**: quadrado liso e peça vazada de mesma área cobram igual. O caminho barato seria o mecanismo de **"Nível de dificuldade"** que a aba Adesivos já tem (minutos de bancada por peça, não multiplicador).
- **Não existe "gravação"** na lista nem como adicional, apesar de o laser CO2 gravar e o concorrente vender isso separado.
- **Dois rótulos com erro de digitação na config salva dele**: *"PS2mm Transparente 2mm"* e *"PS2mm Transparente 3mm"*. **Não corrigidos de propósito** — são rótulos que ele renomeou, e o critério da casa é não desfazer renomeação do vendedor. Ele troca em Configurações.

- **Testes**: `.playwright/teste-laser-minimo.mjs` (18 verificações: piso por pedido e não por peça, limite exato em 0,16 m², piso antes da NF, adesivo contando para o piso, MDF). **Provado contra o defeito**: desligando o piso, reprova com saída 1 em 8 verificações. O `teste-laser-adesivo.mjs` teve de mudar de área (0,072 → 0,72 m²): com o piso, a área antiga media o piso em vez do adesivo.
- Suíte rápida: 22 → **23 testes**.

## Link de pagamento — segunda tabela de taxas (07/12/26)
A pedido do Étto, que confirmou cobrar pelos **dois meios**. Até aqui o app tinha **uma tabela só**, então toda venda por link era simulada com a taxa da **maquininha** — e o "você recebe" saía **maior que o real**, que é justamente o número que o vendedor olha para decidir se dá desconto.

**Não é a mesma tabela com outro nome.** O link é bem mais caro: **9,67% contra 8,28% no 6x** e **16,66% contra 12,40% no 12x**.

| | 1x | 2x | 3x | 4x | 5x | 6x | 7x | 8x | 9x | 10x | 11x | 12x |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| maquininha | 3,15 | 5,39 | 6,12 | 6,85 | 7,57 | **8,28** | 8,99 | 9,69 | 10,38 | 11,06 | 11,74 | 12,40 |
| **link** | 4,20 | 6,09 | 7,01 | 7,91 | 8,80 | **9,67** | 12,59 | 13,42 | 14,25 | 15,06 | 15,87 | **16,66** |

**Conferidos, não inventados**: plano "1 dia útil" (D+1), Visa/Mastercard/Elo/Amex, lidos na página de taxas da InfinitePay e batidos **valor a valor** contra a Calculadora de Taxas — as duas trazem a mesma sequência.
- ⚠️ **O salto de 6x (9,67%) para 7x (12,59%) parece erro e não é** — é o que as duas fontes mostram. Não foi suavizado nem interpolado. Se o Étto vir outro número no app dele, é no campo que ele corrige.
- ⚠️ **Este bloco NÃO varia por faixa de faturamento**, ao contrário da maquininha. As tabelas por faixa que aparecem na mesma página são do plano **sem antecipação**, que é outro produto — não misturar.
- **A faixa da maquininha segue "até R$ 20 mil/mês"**, confirmado pelo Étto em 07/12/26. Nada mudou ali.

**Seletor "Como o cliente paga"** no `ParcelamentoBox`, maquininha primeiro (é o grosso do balcão). **Chip e não `<select>`**: são duas opções e o vendedor troca entre elas para comparar quanto sobra — num dropdown isso custa dois toques e esconde a alternativa (`DESIGN_SYSTEM §6.5`).
- **As colunas contam pela largura do CONTÊINER**, não da janela (`minmax(8.5rem,1fr)`). Com `grid-cols-2` cravado, "Maquininha" saía **cortado** e "Link de pagamento" quebrava em **três linhas** na coluna de 239px do iPad de balcão — o aparelho em que o app mais é usado. Mesma correção das listas de Laser e Gráfica.
- `useTaxasCartao` virou **`useTaxasPorMeio`** (devolve as duas tabelas; o box precisa das duas porque a lista de parcelas mostra a taxa do meio selecionado). Cheguei a deixar um `useTaxasCartao(meio)` ao lado — ninguém chamava, então saiu: **API nova nascendo morta é a mesma coisa que código morto velho**.
- Editável em **Configurações > Pagamento > Link de pagamento**; a seção antiga virou **"Cartão de crédito (maquininha)"**, senão os dois nomes ficariam ambíguos (link também é cartão). A paleta Ctrl+K ganhou o destino novo ("cobrança" e "link de pagamento" acham).

**Dois defeitos pré-existentes achados no caminho:**
- **`PercentageInput` mostrava `9.67%` com PONTO** num app inteiro em português — mesma família do `formatNumero` de 06/12/26, sobrevivendo aqui porque a varredura daquele teste **não entra em Configurações**. Digitar com vírgula **já funcionava**; era só a leitura. O valor guardado continua com ponto (é o que o JavaScript entende).
- **O `dev-preview` não montava o `ParcelamentoProvider`**, então o simulador caía no padrão do contexto: o caminho **"editar a taxa em Configurações → a calculadora usar a taxa nova"** era o único do parcelamento que **nenhum teste conseguia percorrer**. Ligado agora; enquanto ninguém edita, o valor é idêntico ao padrão.

**Testes** (em `teste-parcelamento.mjs`, que é a casa natural disso): compara as duas tabelas **item a item** em vez de conferir uma taxa só — se alguém reapontar o link para a tabela da maquininha, o defeito volta em silêncio e **nenhum preço em R$ muda de lugar na tela**. Confere que o link é mais caro em **todas** as parcelas, que o "você recebe" usa 9,67% e não 8,28%, que os chips não ficam cortados a 768px, e o vai-e-volta Configurações → calculadora (inclusive que mexer no link **não** mexe na maquininha). **Provado contra o defeito**: apontando o link para a tabela da maquininha, reprova com saída 1 em 5 verificações.

## "Exportar" morto removido do cabeçalho (06/12/26)
O cabeçalho tinha um botão **Exportar** que **nunca apareceu para ninguém**. Ele dependia de `currentBudget` do `useBudgets`, e **nada no app chamava `createBudget`/`setCurrentBudget`** — não havia tela para criar, nomear ou alimentar um orçamento. Confirmado no banco: `budgets` e `budget_items` com **0 linhas**.

**E o `exportToPDF` não fazia PDF.** Escrevia um Blob `text/plain` — um .txt com outro nome. Religar o botão seria entregar ao vendedor uma função que mente no próprio nome.

**Custava mais que confusão**: `useBudgets` roda `loadBudgets()` no `useEffect` e o `ModernHeader` está em **toda** página, então cada carregamento com usuário logado disparava um `budgetService.getAllBudgets()` cujo resultado nunca era exibido.

Removidos `src/hooks/useBudgets.ts` (236 linhas) e `src/services/supabase/budgetService.ts` (129), além do botão e do nome do orçamento no cabeçalho. Medido: bundle **825,65 → 819,53 kB** (gzip 234,65 → 232,94) e um aviso de lint a menos (26 → 25). Troca conferida **contando elementos antes e depois**, como manda a regra da casa: `<div>` 6→6, `<Button>` 3→2, `<span>` 6→4.

⚠️ **As tabelas NÃO foram tocadas** — só o código do app saiu, e o histórico do git tem o original. Mesmo critério das 8 calculadoras removidas em 31/10/26.

**Se um PDF de verdade for pedido, o lugar é o carrinho de cotação**, não este botão: lá os itens e o total já existem, e é o caminho que o vendedor de fato usa. Não confundir com `useBudgetSettings`/`budget_settings`, que é **outra coisa e está viva** (as observações do orçamento em Configurações).

## Cópia e parcelamento no carrinho de cotação (06/12/26)
O carrinho (`CotacaoBar`) acumula itens de qualquer aba e era **a única tela com preço sem botão de copiar** — o vendedor somava três produtos e redigitava tudo à mão no WhatsApp. Também era a única sem parcelamento, apesar de ser justamente o total que o cliente parcela.

**A cópia sai LIMPA, com UM valor por item.** O carrinho mostra as duas colunas (sem nota / com nota) porque é tela **interna**: ver o desconto lado a lado é o uso dela. O que não pode é esse número sair da empresa — regra de 15/08/26, pedido explícito do Étto. Os itens vão **numerados** porque o cliente responde apontando ("tira o 2").

**A caixa de nota fiscal decide qual dos dois a cópia usa**, e troca **itens e total juntos** — trocar só o total deixaria a conta do cliente sem fechar (coberto por teste).

⚠️ **O rótulo NÃO anuncia a alíquota, ao contrário das calculadoras.** Numa calculadora a tela é de um produto só e a alíquota é uma — 9,35% nas manuais, 9,31% nas do motor. O carrinho junta itens das **duas famílias**, então cravar "9,35%" ali seria anunciar uma alíquota que não vale para parte da lista. É o mesmo defeito de "dois números para a mesma nota" corrigido em 11/11/26, entrando por outro lado. **O carrinho não recalcula nada**: escolhe entre os dois preços que cada aba já mandou prontos (`handleAddCotacao` sempre manda o par).

**`ParcelamentoBox` ganhou um `id` opcional** — o carrinho fica na **mesma página** da calculadora, e o id estava cravado (`parcelas-cartao`). Com id repetido, clicar no rótulo do carrinho focaria o campo da calculadora e o leitor de tela anunciaria o campo errado. Os 15 pontos de uso existentes não mudaram (o padrão continua sendo o id antigo). O `CalcCheckbox` já usava `React.useId()`, então não tinha o problema.

**Defeito que a própria funcionalidade revelou**: a descrição da Lona era `Lona/Banner ${label}`, e os rótulos da aba já são "Banner / Faixa" — saía **"Lona/Banner Banner / Faixa"**. Era só feio enquanto ficava no carrinho; passou a importar quando essa linha começou a sair para o cliente. As outras 14 abas já usavam só o rótulo.

- **Teste**: `.playwright/teste-cotacao-copia.mjs` — monta um carrinho de 2 itens em abas diferentes e confere que a cópia não traz "nota fiscal", "desconto" nem o total sem nota; que **o total é a soma dos itens listados** nos dois modos; que o `select` de parcelas do carrinho é próprio e **nenhum id de parcelas se repete na página**; e que `6 × parcela = total` sem repasse.
- Suíte rápida: 21 → **22 testes**.
- **Não feito**: o carrinho ainda não mostra, por item, de qual aba veio — a descrição é o único identificador.

## Separador decimal pt-BR (06/12/26)
Achado numa varredura que o Étto pediu. A cópia do orçamento — **o único texto do app que o cliente lê** — saía `Medida: 1.50 x 2.00 m`, com ponto. `toFixed()` do JavaScript escreve ponto sempre, independente do idioma.

**Dinheiro nunca errou; medida sempre errou.** Todo valor em R$ passa por `formatCurrency` (`Intl` pt-BR), que já estava certo desde o início. O que ia de `toFixed` cru era **medida e área** — e são justamente os números que vão na linha copiada para o cliente.

**`formatNumero(valor, casas)`** em `src/types/pricing.ts`, ao lado do `formatCurrency`, aplicado em **116 lugares de 19 arquivos**. Só `toFixed(N)` com N≥1 foi trocado: `toFixed(0)` não tem separador nenhum, então não havia o que corrigir.

⚠️ **Três lugares NÃO podem ser trocados, e um deles quase virou defeito grave:**
- **Coordenada de SVG** (`EncaixeVisual.tsx:20`): o SVG usa **vírgula como separador de coordenada** (`M 120,450 L …`). Uma vírgula decimal ali corrompe o `path` e o desenho do encaixe sai quebrado. O codemod converteu o **Y** (meu guarda só protegia o X) — revertido na hora, antes de commitar. **O compilador não viu nada**: `string` continua `string`.
- **Valor que volta para um `<input type="number">`** (`useEncaixeSvg.ts`): o navegador só aceita ponto; com vírgula o campo fica vazio.
- **A assinatura do cache de NFP** (`useNesting.ts`): o `toFixed(3)` ali é **CHAVE de cache**, não texto de tela. Trocar o separador mudaria a chave, e com ela o encaixe e o **preço**.

**Nenhum dos 20 testes conferia separador** — todos olhavam **valor** (o R$ certo) e nenhum olhava **forma**. Foi por isso que o defeito atravessou a suíte inteira. `.playwright/teste-numero-ptbr.mjs` tem três partes, e as três são necessárias:
1. **O detector se prova primeiro**, em 9 casos. Regex errada faria o teste passar sempre — que é exatamente o modo de falha da suíte antiga. A regra: em pt-BR o ponto é separador de **milhar**, e milhar tem **sempre 3 dígitos**, então `1.234` é válido e `1.50`/`1.5`/`1.2345` não podem existir.
2. **A tela das 9 abas**, com medida preenchida — sem preencher, o número nem é renderizado e a varredura passaria vazia (foi o primeiro estado do teste: acusava `v2.0.0` do cabeçalho e **não preenchia campo nenhum**, porque **não existe `<main>` no dev-preview** e o seletor voltava vazio; hoje o corte é por exclusão de `header`/`nav`).
3. **A área de transferência**, depois de clicar em "Copiar orçamento". É a parte que mais importa e a que a varredura de tela **não** alcança: o texto da cópia é montado à mão em cada `handleCopy`, não sai do DOM — prova disso é que, revertendo o `formatNumero` da Lona, a tela continuou limpa e só a cópia acusou.

**O teste foi provado contra o defeito, não só contra o acerto**: revertendo um `formatNumero` da cópia e outro da tela, ele reprova com código de saída 1 nos dois casos (`Medida: 1.50`, `2.25`). Teste que nunca viu o defeito não prova nada.

Suíte rápida foi de 20 para **21 testes**. `npm run typecheck` e `vite build` limpos; o encaixe reconferido à parte (`teste-encaixe-ui.mjs`), com os `path` do SVG medidos um a um — 5 peças desenhadas, 247 coordenadas, todas finitas, e as letras com vazado continuam com 2 subpaths cada.

## Reforma visual — etapa 4 (05/12/26)
Pedido aberto do Étto, com autonomia sobre identidade, navegação, densidade e tipografia. **Nenhum preço, regra de negócio, Edge Function ou contrato da skill foi tocado** — a prova disso é que as 18 verificações que já existiam continuaram passando sem uma única alteração de valor esperado. Detalhes de design em **`docs/DESIGN_SYSTEM.md §6.6`**; ponto de retorno na tag `antes-do-layout-2026-12-05`.

**O defeito central era o preço sair da tela.** O painel "Orçamento" ficava no alto da coluna da direita; na aba Laser, com 16 materiais, descer para escolher o material deixava o número que a tela inteira existe para mostrar a 900px de distância. Hoje ele **acompanha a rolagem** a partir de **`md` (768px)** (`.painel-orcamento` em `index.css`, aplicado nas 15 calculadoras por uma troca de classe, com contagem de elementos antes/depois). Tem `max-height` e rolagem interna: sem o teto, um painel mais alto que a janela grudaria pelo topo e o rodapé ficaria inalcançável. **Abaixo de 768px NÃO gruda** — em coluna única comeria metade do celular.
- **768px e não 1024px porque o iPad de balcão em pé tem 768–834px.** Com o corte em `lg`, o aparelho em que o app mais é usado caía na coluna única do celular e o preço voltava para o fim da página — ou seja, a correção não alcançava justamente quem mais precisava dela.
- A coluna estreita que isso cria (239px a 768px) obrigou duas coisas a ceder junto. As **linhas do parcelamento** deixam o valor descer para a linha de baixo (`flex-wrap` + `whitespace-nowrap`) em vez de quebrar "Seu cliente paga" em três linhas, uma palavra por linha. E as listas de **Laser e Gráfica** passaram a contar colunas pela largura da **coluna**, não da janela: `grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]` no lugar de `sm:grid-cols-2`. Breakpoint de janela é a medida errada para uma grade que vive dentro de uma coluna — a 768px a lista do Laser caía em 2 colunas de ~205px dentro de uma coluna de 425px, e "Acrílico Espelhado Rosé 2mm" quebrava em três linhas encostando no preço. Hoje o tablet fica em 1 coluna e o desktop segue em 2, que é a exceção já documentada dessas duas abas.

**Chrome de 148px para ~101px, e agora fixo por inteiro.** Marca (`h-14`) e abas (`h-11`) são duas barras empilhadas, ambas `sticky`. Antes só a marca grudava e as abas sumiam ao rolar lista longa. A altura mora em `--chrome-h` porque o painel grudado precisa do mesmo número — cravado nos dois lugares, sai de sincronia no primeiro ajuste.

**A seleção passou a ser `primary`; o índigo saiu.** A lista de materiais inteira era pastel índigo e o escolhido ficava só um tom acima. Agora o não-selecionado é neutro e o selecionado é o único colorido — e a tela deixou de ter três acentos disputando atenção. Como isso fez "Adesivos / Etiquetas" ficar idêntico a "Acrílico 3mm", nasceu o **`Segmentado`**: navegação entre sub-calculadoras tem forma própria, chip colorido significa só "material escolhido".

**A transição global de 300ms era o que fazia o app parecer lento.** Havia `transition: ... 300ms` no seletor `*` — todo elemento da página. O realce do botão levava 0,3s e o chip demorava a confirmar o toque; num balcão, batendo em quatro opções seguidas, isso acumula. Hoje são **120ms**, só nos elementos que mudam de estado, mais um bloco `prefers-reduced-motion`.

**Paleta de comandos (Ctrl+K)** — `PaletaComandos.tsx`, com sinônimos de balcão ("banner" acha Lona, "maquininha" acha Cartão de crédito). `cmdk` e `ui/command.tsx` **já estavam instalados e sem uso**: não houve dependência nova para isso.
- ⚠️ **Duas armadilhas, as duas pegas só no navegador.** O casamento difuso padrão do `cmdk` aceita letras **salteadas**: "toldo" casava "Estruturas" (e-s-T-r-u-t-O) e o Enter abria a aba errada — daí o `filter` próprio. E ele ordena **dentro de cada grupo**, mantendo a ordem dos grupos: mesmo com o filtro certo, "Estruturas" continuava em primeiro por estar num grupo anterior. Por isso abas e sub-abas ficam num grupo só.
- **O teste puro passou enquanto a tela errava** — a função de ordenação estava correta e o resultado na tela, não. `teste-paleta.mjs` tem as duas partes por causa disso.

**Grade 60/40 em vez de 50/50** nas 15 calculadoras. A 50/50 o nome do material quebrava em duas linhas numa coluna de 268px enquanto o painel de preço sobrava largura; hoje o chip do Laser tem 320px e os de coluna única, 652px.

**Fonte Inter auto-hospedada** (`@fontsource-variable/inter`, **única dependência nova**). Não vem do Google Fonts de propósito: folha externa faria cada carregamento bater em servidor de terceiro, vazando o IP do balcão. O pacote traz 7 subconjuntos, mas o `unicode-range` faz o navegador baixar **só o latino, 47 kB** — conferido, e o teste reprova se subir. `cv11`/`ss01` ligados para o "1" não se confundir com "l" num preço.

**Defeito achado de passagem**: a lista de itens de Configurações mostrava preço como **`R$ 100.00`**, com ponto — era `toFixed(2)` cru, a única parte do app fora do `formatCurrency` pt-BR. Corrigido, e o preço foi para a direita, na mesma leitura de coluna do chip da calculadora.

**Também alinhados**: Configurações e Guia tinham cabeçalho de 80px com `text-2xl` contra 56px do app — abrir Configurações parecia entrar em outro produto. E o `<h2>` de subtipo ("Adesivos", "Placa em PS") era do mesmo tamanho do título da página logo acima.

**Testes novos**: `.playwright/teste-layout.mjs` (chrome fixo e dentro do teto, preço visível depois de rolar 1200px, painel grudado em 768/820/1440 e **solto** em 390, colunas de chip medidas pelas faixas que o CSS Grid criou, 9 abas sem erro de console nem rolagem lateral, fonte local e um arquivo só) e `.playwright/teste-paleta.mjs` (ordenação em 26 destinos, sem navegador, **mais** a conferência na tela). Suíte rápida foi de 18 para **20 testes** (hoje 21 — ver "Separador decimal pt-BR").

## Separação das categorias nas listas de produto (05/12/26)
O Étto pediu "uma separação para melhor definir os tipos de materiais" nas listas com categoria (**Laser**, 3 grupos, e **Gráfica**, 5), e sugeriu **uma barra colorida**.

**O defeito era ritmo, não falta de cor — e isso é mensurável.** Os grupos eram separados por **16px** (`space-y-4`) e as linhas de chip **dentro** de um grupo por **12px** (`gap-3`). Quatro pixels de diferença: o olho não lê isso como fronteira, então a lista parecia um bloco contínuo com rótulos soltos no meio. Pintar o rótulo não mudaria nada disso — continuaria sendo um limite pequeno demais, só que colorido.

**`TituloCategoria`** (em `CalcControls.tsx`): rótulo + **filete** ocupando o resto da linha, e a separação entre grupos subiu para **28px**, mais que o dobro do intervalo interno. É a proporção que faz a categoria existir; o filete dá a ela a largura da lista, mostrando até onde vai. Medido na tela: 28px entre grupos contra 12px do rótulo até os chips dele.

**Por que NÃO a barra colorida.** Neste app a cor tem função: `primary` quer dizer "este é o item selecionado", e é a única mancha forte da tela — foi exatamente o que a reforma de 05/12/26 acabou de arrumar, tirando o índigo que competia com ela. Uma barra por categoria ou repete a mesma cor (e aí não informa nada — é decoração, que o `DESIGN_SYSTEM` proíbe) ou usa uma cor por categoria, e então o vendedor vê cinco cores disputando com a única que significa algo no orçamento.

**E por que NÃO o azul do preço** (06/12/26, pergunta seguinte do Étto: *"e se deixar a escrita e a linha em azul, a mesma tonalidade do preço?"*). Montei as três versões, capturei lado a lado (`.playwright/cmp/`) e **ele decidiu olhando**. O azul fica bonito — a ressalva é honesta —, mas o cabeçalho fica logo **acima do chip selecionado**: na Gráfica seriam **5 cabeçalhos azuis fixos** contra **1 chip azul** que é a escolha real, e dois azuis vizinhos deixam de dizer qual é qual. É o mesmo defeito que a reforma de 05/12/26 tinha acabado de corrigir tirando o índigo da lista, entrando por outro lado. O cabeçalho ganhou presença por **peso** (cinza 700 + filete cinza 300), **não por cor** — se o que incomoda é estar apagado, o caminho é peso, não gastar o azul.

**Nenhum teste precisou mudar**, inclusive `teste-grafica.mjs`, que endereça chip por (categoria, rótulo) lendo `previousElementSibling.textContent`: o filete é um `<span>` vazio, então o texto do cabeçalho continua sendo só o nome da categoria.

## Lista da Gráfica reorganizada (05/12/26)
O Étto olhou o bloco de impressão e pediu para organizar melhor, sugerindo **ordenar da gramatura menor para a maior**. A ordem ficou a **escada de preço** (decisão dele, consultado entre as duas), mas o diagnóstico mudou: o problema não era a ordem.

**Dois defeitos reais, e nenhum deles era a ordem:**
- **Todo rótulo começava com o mesmo prefixo** — "Impressão A4 — sulfite 90g", "Etiqueta adesiva A4", "Plotagem A1 — colorida", "Papel seda impresso 60 × 50 cm — 100 ou mais". O prefixo repetia **o que o título da categoria já dizia** e empurrava o nome útil do papel para a segunda linha do chip. Hoje o rótulo é só o que distingue um item do outro: `Sulfite 90g`, `A4 — com recorte`, `A1 — colorida`, `100 ou mais folhas`.
- **A4 e A3 eram um bloco só de 9 itens**, sem separação. Viraram **"Impressão A4"** e **"Impressão A3 e A3+"**. A ordem do array **não mudou** — os quatro A4 já vinham antes dos cinco A3, então partir a categoria nesse ponto bastou.

Medido: altura média do chip **91px → 74px**, e os que quebram em duas linhas **22 de 22 → 12 de 22**. Continua em **2 colunas** (22 itens em 5 categorias — mesma exceção documentada do Laser; em uma coluna passaria de 1600px).

**Por que a escada de preço e não a gramatura.** As duas quase coincidem e discordam em **um par**: couché 210g (R$4,00) vem antes do fotográfico 180g (R$5,00). Gramatura não é o que encarece papel — **revestimento é**. Tanto que o couché 210g custa **mais** por m² (R$11,99) que o foto glossy 180g (R$10,79), e mesmo assim o mercado paga mais pelo "foto". Ordenar por gramatura faria o preço subir para 5,00 e **voltar** para 4,00 no meio da lista.
- O papel seda é a exceção proposital: lá o preço **desce** (4,00 → 3,00 → 1,50) porque é faixa de volume, não de qualidade. O teste só exige escada crescente nos dois blocos de impressão.

**`separarGraficaIntocada()` alcança quem já salvou** (em `productOptions.ts`). A aba subiu no mesmo dia, então é bem possível que exista config salva — sem isso ele continuaria vendo o bloco antigo e acharia que o pedido não foi atendido. A troca é **por item** e só acontece se o rótulo ainda for exatamente o padrão antigo: se o vendedor renomeou, o nome dele fica. É mais conservador que o critério da Fachada (`reordenarFachadaIntocada`), que olha a lista inteira — aqui um item renomeado não impede os outros de serem corrigidos.

**O teste precisou endereçar o chip por (categoria, rótulo)**: com o prefixo fora, **"Sulfite 90g" existe duas vezes na tela**. `mapaChips()` lê o cabeçalho da categoria logo acima da grade de cada chip. ⚠️ A categoria vem de `textContent`, que **não aplica o `uppercase` do CSS** — comparar com `'IMPRESSÃO A4'` não casa; o valor é o da config. Ganhou também a verificação de que **o preço sobe a cada linha**, lendo o R$ do chip: antes só a ordem dos nomes era conferida, e mexer num preço em Configurações poderia deixar a escada errada com a ordem certa.

## Nível de dificuldade do recorte (05/12/26)
A pedido do Étto, depois de um trabalho real de **20 adesivos de um logo cheio de letras** que demorou para limpar, cortar e mascarar. Caixa **"Nível de dificuldade"** nos três produtos de recorte: **Refletivo** (manual) e **Recorte 1 Cor / 2 Cores** (motor). Quatro níveis: *Simples* (0) / *Médio* / *Complexo* / *Muito complexo*. A conta fica em `src/lib/dificuldadeRecorte.ts`, fora do componente de propósito — é a parte que vira dinheiro, então precisa ser testável sem navegador (mesmo critério do `precoLetraCaixa.ts`).

**É TEMPO, não multiplicador do preço — esse é o ponto principal.** O R$/m² (e o preço do motor) cobre vinil e corte, que dependem da **área**. Limpar e mascarar dependem do **número de detalhes**: dois adesivos de 60×30 cm, um com uma palavra e outro com um logo de 90 caracteres, gastam a **mesma chapa** e tempos de bancada completamente diferentes. Multiplicar o preço cheio encareceria o vinil junto — e o vinil não fica mais caro porque o desenho é difícil.
- `custo = minutos do nível × quantidade ÷ 60 × acabamentoHora`. **A quantidade multiplica**, porque o trabalho é por peça: foi exatamente o caso dos 20 adesivos.
- ⚠️ **Os cinco números são PREMISSA MINHA, não dado do Étto** — `acabamentoHora` **R$60/h**, e **+3 / +8 / +15 min** por peça. Editáveis em **Configurações > Produtos > Adesivos**. A conta inteira aparece na tela ("20 peças × 8 min = 160 min (2,67 h) a R$ 60,00/h = R$ 160,00") para ele conferir cada passo e calibrar.
- **Não achei campo equivalente documentado no HoldPrint nem no Mubisys** (as duas referências que ele pediu). As calculadoras de vinil do mercado usam multiplicador de 1,0 a 1,5 sobre a **mão de obra**, não sobre o total, e as oficinas mais cuidadosas cobram por **"pick point"** (número de pontos a limpar). Cobrar por ponto é exato demais para balcão — ninguém conta 300 pontos com o cliente esperando. O nível com minutos por peça é o meio-termo: mesma ideia, numa pergunta que o vendedor responde olhando a arte.

**Ordem das operações, que é o que protege o orçamento:**
- No motor, a bancada entra **DEPOIS** do `preco_final` que a skill devolveu — o app **nunca recalcula** a saída do motor, só soma por cima (mesmo critério do adesivo no verso do Laser).
- Entra **ANTES da nota fiscal**, porque é produto, não repasse. A alíquota é a da aba: `ALIQUOTA_NF` 9,35% no refletivo (manual) e `ALIQUOTA_NF_MOTOR` 9,31% no 1/2 cores — assim o desconto de "sem nota" continua sendo exatamente a alíquota do total.
- **Zero não vira dificuldade de graça**: qualquer um dos números zerado faz `custoDificuldade` devolver `null`, e aí o **orçamento inteiro fica retido** com aviso âmbar nas duas colunas. Dificuldade escolhida que não entra no preço sairia mais barata que o serviço, em silêncio.
- *Simples* é a linha de base e **nunca cobra nada** — não é "nível 1 com um minutinho", é zero. Quem nunca mexer na caixa paga exatamente o que pagava antes.

**Os minutos são medida, não dinheiro**: os três campos `dificuldade*Min` entraram em `isMeasurementField` nos **dois** lugares (`ConfigSection.tsx` e `configUtils.ts`), senão apareceriam como "R$ 3,00". `acabamentoHora` fica **fora** dessa lista de propósito — é R$/hora, é moeda.

**Não entrou no "Adesivo corte contorno"** (`blackout`) nem nos impressos: ali o corte segue o contorno do desenho, não há vazado para limpar. Se o Étto quiser, é só somar o id ao conjunto.

Conferido na interface: Refletivo 0,60×0,30 × 20 un a R$130/m² → simples **R$511,76** · médio **R$577,37** · complexo **R$686,72** · muito complexo **R$839,81**; 1 peça complexa **R$34,34**; complexo sem nota **R$628,00**; o impresso não tem a caixa e segue em **R$393,66**.
- **Testes**: `.playwright/teste-dificuldade-recorte.mjs` (20 casos **sem navegador**, via esbuild: simples nunca cobra, R$60/h = R$1/min, os 5 campos zerados, minuto fracionado, R$120/h dobrando) e `.playwright/teste-dificuldade-ui.mjs` (interface: os 4 níveis no refletivo, a caixa existindo nos dois tipos do motor, e o impresso sem ela).

**Defeito de teste corrigido junto**: `teste-parcelamento.mjs` contava a caixa de parcelamento e o preço em **duas chamadas separadas** ao navegador. Em Cavaletes — produto de preço fechado, que mostra valor sozinho assim que o motor responde — o preço chegava **entre as duas contagens** e o teste reprovava com "preço SEM CAIXA" **sem haver defeito na tela**. Conferido abrindo a aba 6 vezes: preço e caixa nunca aparecem um sem o outro, porque saem do mesmo `precos` no mesmo render. Hoje os dois números saem de um `evaluate` só — do mesmo instante.

## Menu agrupado: aba “Estruturas” (05/12/26)
O menu chegou a **12 abas** e a última (Gráfica) ficava **cortada no meio da palavra** numa tela de 1450px. A faixa sempre rolou de lado, mas nada sinalizava isso — parecia defeito, não conteúdo escondido. Foi assim que o Étto viu o problema.

**Fachada, Toldo, Luminoso e Cavaletes viraram sub-abas de “Estruturas”** (`EstruturasCalculator.tsx`) — de 12 para **9 abas**, que cabem sem rolar em 1366px. São a mesma família: produto fabricado/instalado, não material impresso.

**É o mesmo invólucro fino de Placas e Adesivos**, não um padrão novo: seletor de chips no topo troca a calculadora de baixo, e **nenhuma lógica de cálculo foi tocada** — cada componente continua com a config e a Edge Function que já tinha.

**Por que NÃO menu suspenso** (a alternativa que o Étto aventou): é interação nova e pior no tablet de balcão — o app evita `Select` do Radix de propósito para não perder o toque nativo (`docs/DESIGN_SYSTEM.md §6.5`). O chip fica visível: dá para ver onde se está e trocar com um toque; o dropdown esconde as opções e custa dois toques sempre.

**Letra Caixa ficou de FORA, apesar de ser da mesma família.** É letreiro fabricado e instalado, mais parecido com Fachada e Luminoso do que Cavaletes — mas é das abas mais usadas, e enterrá-la custaria um toque a mais em todo orçamento. **Decisão do Étto**, consultado antes de implementar, entre três agrupamentos possíveis.

**Sombra de rolagem na faixa de abas** (`ModernTabs.tsx`): aparece **só quando há aba fora da tela daquele lado**, medindo `scrollWidth`/`scrollLeft` num listener de `scroll` + `resize`. Sombra fixa mentiria no desktop, onde as 9 abas cabem inteiras. **Não é decoração** (que o DESIGN_SYSTEM proíbe) — é a única pista de que existe aba escondida; mesma classe de exceção do `backdrop-blur` nos headers fixos. A folga de 1px evita que sub-pixel de zoom/DPI acenda a sombra numa faixa que já está no fim.

**Os 4 produtos continuam endereçáveis por `?tab=toldo`, `?tab=luminoso` etc.** no `dev-preview`: o grupo abre já no tipo pedido (`inicial`). Sem isso, ~6 arquivos da suíte quebrariam — `teste-toldo.mjs` e `teste-fachada.mjs` apontam diretamente para esses nomes.

**Defeito de teste corrigido junto**: `teste-celular.mjs` conferia “toda aba mostra o nome” contando **qualquer botão com ícone** (pegava Guia e Configurações) e comparando com o tamanho da lista de URLs do próprio teste. Com o agrupamento essa lista passou a ter mais entradas que o menu, e o teste reprovou **sem haver defeito na tela**. Agora conta só os botões dentro da faixa e exige que **todos** tenham rótulo — que é a regra de verdade.

**Teste**: `.playwright/teste-menu-estruturas.mjs` — 9 abas, cabe em 1366px sem rolar, os 4 produtos alcançáveis dentro do grupo, Letra Caixa fora dele, link direto funcionando, e a sombra acendendo/apagando conforme a rolagem.

## Offset 180g em A4 e A3 (05/12/26, pedido de cliente)
Não existia na tabela — só havia sulfite 90g, couché 210g e fotográfico 180g. **A4 R$3,00 · A3 R$5,50 · R$45,00/m²** na lista por medida.

**“Offset” e “sulfite” são a mesma família** (papel sem revestimento): o que a MLPrint vende em bobina de 610 mm com 180g se chama “sulfite para plotter”, e é o papel que a cliente pediu. Se alguém exigir offset certificado em folha, aí é resma, não bobina.

**As duas rotas custam praticamente o mesmo** — por isso a escolha é operacional, não de preço:
- **bobina** 610 × 25 m × 180g, R$103,06 = **R$6,76/m²** → A4 **R$0,43**, A3 **R$0,87** (cabem 2 A4 a cada 21 cm e 2 A3 a cada 42 cm; **2,7% de sobra**)
- **resma** A4 offset 180g, 500 folhas a ~R$201 → **R$0,40/folha**

⚠️ **A bandeja segura só 5 folhas de papel que não seja comum** (a Epson especifica 50 folhas de papel comum, 5 dos demais; espessura de 0,12 a 0,27 mm, e offset 180g dá ~0,22 mm, então **cabe**). Num pedido de 100 A4 pela resma seriam **20 recargas** — imprimir da bobina e refilar é mais rápido. A rota da bobina é a que a tabela assume.

**O preço foi posto ENTRE o sulfite 90g e o couché 210g**, que é onde o papel está. A escada da categoria tem que subir junto com a qualidade do papel, senão o vendedor acha o mesmo serviço mais barato por outro caminho — **e isso virou teste** (`teste-grafica.mjs` confere a ordem dos quatro papéis em A4 e em A3, lendo a tela):
| | sulfite 90g | **offset 180g** | couché 210g | foto 180g |
|---|---|---|---|---|
| A4 | 2,50 | **3,00** | 4,00 | 5,00 |
| A3 | 4,50 | **5,50** | 7,00 | 9,00 |

Margem: **6,6×** no A4 e **6,1×** no A3 sobre papel + tinta — em linha com o resto da tabela.

## Custo do papel CONFERIDO no site da MLPrint (05/12/26)
O Étto perguntou se os custos de papel batiam com a venda. **Fui ler o site** em vez de repetir a anotação — e três coisas estavam erradas. Bobinas de **610 mm**, preço à vista/Pix:

| bobina | preço | m² | **R$/m²** |
|---|---|---|---|
| Sulfite 75g 610×50m | 59,50 | 30,5 | **1,95** |
| Sulfite 90g 610×50m | 67,70 | 30,5 | **2,22** |
| Couché 210g 610×30m | 219,33 | 18,3 | **11,99** |
| Foto glossy 180g 610×30m | 197,50 | 18,3 | **10,79** |
| Foto matte 108g 610×30m | 208,40 | 18,3 | **11,39** ⚠️ indisponível |
| Foto microporoso 260g 610×30m | 463,07 | 18,3 | **25,30** |
| Sulfite adesivo acetinado 145g 610×30m | 197,99 | 18,3 | **10,82** |
| Couché adesivo 158g 610×50m | 418,35 | 30,5 | **13,72** |
| Foto adesivo matte 108g 610×30m | 260,76 | 18,3 | **14,25** |
| Foto adesivo glossy 130g 610×30m | 300,70 | 18,3 | **16,43** |
| Vinil branco fosco 610×20m | 615,08 | 12,2 | **50,42** |
| Papel seda 50g 610×90m | 101,90 | 54,9 | **1,86** |

**“X 2"” no nome do produto é o TUBETE, não pacote com 2.** Era a dúvida que motivou a conferência. As fichas dizem “Tubo interno: 2 polegadas” / “Tubete com 2 polegadas de diâmetro”, há itens com `X 3"`, e o único kit de verdade da loja é escrito **“KIT 2 UNIDADES”** por extenso. Ou seja, os preços já eram por bobina — esse ponto estava certo.

**O que estava errado:**
1. **Couché 170g não existe em bobina de 610 mm.** O que a loja vende é **210g**. Os itens A4/A3 nomeavam um papel que ele não tem como comprar; relabelados para 210g e repreçados (A4 R$3,00→**R$4,00**, A3 R$5,50→**R$7,00**), porque 210g é papel encorpado, quase cartão, e a R$3,00 a margem era **3,9×** — a mais magra da tabela.
2. **Foto glossy 180g custa R$197,50, não R$161,10.** O valor anterior era **preço promocional** (15% sobre R$189,49) pego numa busca. Custo real **R$10,79/m²** em vez de R$8,80. A R$75/m² ainda dá 6,1× — **preço mantido**.
3. **Matte 108g está indisponível** na loja (“Ops! Esse produto encontra-se indisponível”, sem preço). O item continua na tabela com aviso na descrição — ele pode comprar em outro lugar.

**O vinil saiu da aba** (era `adesivoVinil`, R$90/m²). A bobina custa **R$50,42/m²**: R$90 dava **1,7×**, contra 4,6× do penúltimo item da tabela. E adesivo impresso **já é produto da aba Adesivos** (R$100–150/m², no processo certo) — manter os dois seria dois preços para o mesmo serviço em abas diferentes. No lugar entrou **Papel adesivo acetinado 145g a R$70/m²** (custo R$10,82, 5,7×), que é o adesivo que de fato sai desta máquina: base papel, tinta aquosa.

**O papel seda dele continua sendo a melhor compra**: os R$45 da bobina 600×50m×40g no Mercado Livre dão **R$1,50/m²**, abaixo dos R$1,86/m² do seda 50g de 610×90m da MLPrint. A faixa de preço não mudou.

⚠️ Preço de loja muda. Esta tabela é de **05/12/26** e serve para conferir margem, não como valor corrente — reconferir antes de mexer em preço por causa de custo.

## Custo de tinta REAL do parque de máquinas (05/12/26)
Informado pelo Étto. Serve de referência para conferir margem — **não é config, e o app não calcula preço por custo**: a tabela da aba Gráfica foi montada por preço de MERCADO, e o custo só diz se a margem fecha.

**Epson SureColor T3170x** — bulk com tinta **pigmentada Melani (RJET)**, **R$160/litro = R$0,16/mL**. É a máquina de produção de tudo nessa aba.

**Consumo por m²**: a Epson não publica mL/m² (diz só que "varia"). Os números abaixo saem de uma apresentação técnica da linha T-Series que traz **três trabalhos de exemplo em 6 sq ft (0,5574 m²): 0,63 / 1,08 / 5,17 mL** — dividindo pela área:
| cobertura | mL/m² | custo |
|---|---|---|
| traço / CAD P&B | 1,13 | **R$ 0,18/m²** |
| colorida de projeto | 1,94 | **R$ 0,31/m²** |
| cobertura cheia (pôster/foto) | 9,27 | **R$ 1,48/m²** |

⚠️ **São trabalhos de exemplo, não rendimento garantido.** A própria máquina registra tinta e área por trabalho (e o histórico completo fica no **Epson LFP Accounting Tool**) — é de lá que sai o número real, se algum dia a margem apertar.

**A tinta é pequena perto do papel, e isso é a conclusão útil.** Conferindo a tabela inteira com esses números, a venda fica entre **4,8× e 17,7×** o insumo — as mais magras são A3 couché (4,8×), foto premium 260g (4,9×) e A4 couché (5,3×); as mais gordas, A4/A3 sulfite (17,7× e 16,0×), onde o que limita é o tempo de balcão, não o material. **Nenhum preço precisou mudar por causa disso** — exceto o papel seda (abaixo).

**Epson L1250** (tinta original Epson, refil T544 de 65 mL a ~R$55–60 = **~R$0,85/mL**): **5,3× mais cara por mL** que a Melani. Não é alternativa de custo — tudo que couber na T3170x sai mais barato nela. O L1250 serve de **reserva** e para não prender a plotter num A4 avulso. ⚠️ A tinta dele é **corante, não pigmentada**: não é resistente à água nem à luz como a da T3170x — não usar em etiqueta adesiva, nada que seja manuseado ou que vá para fora.

## Papel seda com custo real, 60 × 50 cm (05/12/26)
O Étto comprou a **bobina 600 mm × 50 m × 40 g por R$45** no Mercado Livre e pediu o preço de venda. Substituiu a semente anterior da aba Gráfica.

**A semente anterior (50 × 70 cm) não imprimia**: 70 cm passa dos 61 cm de largura da máquina. A medida certa é **60 × 50 cm**, porque 60 cm é a largura da própria bobina e cabe na impressora.

**A conta fecha redonda, e é o que torna a tabela auditável:**
- bobina = 0,60 × 50 = **30 m²** → R$45 / 30 = **R$1,50/m²** de papel
- folha 60 × 50 = **0,30 m²** → **R$0,45** de papel por folha
- cortando a cada 50 cm, a bobina rende **exatamente 100 folhas**

**Por que não dá para copiar o preço do concorrente.** O anúncio do ML vende 100 folhas 50×60 personalizadas por **R$90,99 (R$0,91/folha)**, caindo para R$0,815/folha em 15 unidades. Isso é impressão em escala (offset/flexo), não plotter folha a folha: a R$0,91 sobram R$0,46/folha para tinta, máquina e mão de obra. **O diferencial dele não é volume, é tiragem pequena no mesmo dia, sem mínimo** — o ML exige lote e entrega em dias.

**São TRÊS itens na lista, não uma regra de quantidade.** Nenhuma aba deste app tem faixa de preço; o vendedor escolhe a faixa no chip, igual a qualquer outro item. Isso evita inventar a primeira regra de faixa do sistema por causa de um produto só.
- até 24 folhas **R$4,00** · 25 a 99 **R$3,00** · 100 ou mais **R$1,50**
- por m²: rolo 60 cm **R$10,00/m²** (= R$6,00 o metro linear) e **acima de 20 m R$5,00/m²** (= R$3,00 o metro)

**A faixa de volume do rolo existe por um defeito real que a conferência pegou**: sem ela, a bobina inteira saía **R$300 pelo rolo** (30 m² × R$10) e bem menos pelas 100 folhas que ela rende — mesmo papel, mesmo trabalho, dois preços. Hoje R$5,00/m² × 0,30 m² dá exatamente os R$1,50 da faixa de 100, e os dois caminhos fecham no mesmo centavo (R$164,02 com nota).

**A faixa de 100 caiu de R$2,00 para R$1,50 quando a tinta virou número real** (05/12/26, ver seção acima). Eu tinha estimado ~R$30 de tinta por bobina; com os R$0,16/mL da Melani e cobertura de logo, são **R$9,30**. A bobina custa **R$54,30** (R$45 de papel + R$9,30 de tinta) e rende 100 folhas — **R$0,54 por folha**. A R$1,50 a folha, 100 folhas dão **R$95,70 de bruto** por ~1,5 h de impressão e corte, e o preço encosta no ML (R$150 contra R$91, com entrega no mesmo dia). O rolo de volume caiu junto, para **R$5,00/m²** — que é exatamente R$1,50 na folha de 0,30 m², **sem o desvio de centavos** que os R$6,67 deixavam.

**Teste**: `.playwright/teste-grafica.mjs` confere as três faixas e prova que rolo e folha fecham no mesmo valor (100 folhas **R$164,02** · a mesma bobina pelo rolo **R$164,02** · 3 m de rolo = 6 folhas da faixa do meio R$19,68).

## Aba Gráfica — gráfica rápida na Epson SureColor T3170x (05/12/26)
A pedido do Étto, que comprou a máquina. Aba nova **Gráfica** (`grafica`), preço **MANUAL** editável em **Configurações > Produtos > Gráfica**. `GraficaCalculator.tsx` + `GraficaConfig` em `pricing.ts`. **Sem deslocamento** — é serviço de balcão, o cliente retira.

**São DUAS listas, e isso é o ponto principal.** A gráfica rápida cobra de duas formas, e juntá-las numa lista só obrigaria o vendedor a converter de cabeça — e ninguém saberia se "R$ 28,00" é a folha ou o metro quadrado:
- **`folhas`** — formato pronto, **por FOLHA**, agrupado por categoria na tela (Impressão A4/A3 · Etiquetas adesivas · Plotagem de projeto · Diversos). É como o balcão pede: "uma A1 colorida".
- **`rolo`** — material **por M²**, para o pedido que não cai em formato nenhum (faixa, pôster, adesivo recortado). A impressora é de rolo.

Os dois caminhos são **coerentes de propósito**: a A1 colorida custa R$14 a folha, e a área da A1 (0,4995 m²) a R$28/m² de sulfite dá R$13,99. Se divergissem, o vendedor acharia dois preços para o mesmo serviço — coberto por teste.

**Limite da máquina, não config**: `LARGURA_MAX_M = 0,61` (rolo de 24" / 609,6 mm; bandeja de folha avulsa até 11×17" = A3+). O aviso dispara quando os **DOIS** lados passam de 0,61 m — um lado maior é normal (é o comprimento do rolo); só quando nenhum dos dois cabe é que nem girando o arquivo a peça sai da máquina. **É aviso, não trava**: pode ser peça que vai ser emendada ou impressa fora.

**Preços semeados (05/12/26) — meio de mercado, não os mais baratos nem os mais caros.** ⚠️ Revisados na auditoria de 07/12/26 (ver seção acima): **A0 foi removido** e os formatos de A4/A3 e etiquetas ganharam **faixa de quantidade**. A Live Printer, citada abaixo, é de **Niterói-RJ**, não de SP. Pesquisados, não inventados: plotagem A1/A0 (Live Printer, Cmyk, Ello, Alpha Art — A1 colorida R$12–16,50, A0 colorida R$16–20); A4/A3 couché (Dealgrafica, Leoartes); adesivo A4 R$12–31 e A3 R$25–34. Conferidos contra o **custo do insumo em rolo de 610 mm na ML Print**, que é onde ele compra: sulfite 75g R$1,95/m² · fotográfico 180g R$8,80/m² · matte 108g R$11,39/m² · autoadesivo 130g R$16,43/m² · microporoso 260g R$25,30/m².
- Por folha: A4 sulfite 2,50 · couché 3,00 · foto 5,00; A3 sulfite 4,50 · couché 5,50 · foto 9,00; A3+ foto 12,00; etiqueta A4 15,00 (com recorte 22,00) e A3 25,00 (com recorte 35,00); plotagem A2 traço 7,00 / cor 9,00 · A1 traço 10,00 / cor 14,00 (A0 saiu em 07/12/26 — não cabe na máquina de 24"); papel seda 50×70 6,00.
- Por m²: sulfite 90g 28,00 · foto glossy 180g 75,00 · foto matte 108g 80,00 · foto premium 260g 130,00 · adesivo fotográfico 130g 110,00 · adesivo vinil 90,00.

**⚠️ Duas coisas para o Étto decidir:**
- **Papel seda ganhou preço real em 05/12/26 — ver seção abaixo**, e a tinta também (R$0,16/mL da Melani). A gramatura (40 g/m², não os ~20 g/m² do seda comum) e o custo vieram da bobina que o Étto comprou. **Imprimir nessa gramatura continua sendo risco de alimentação e de borrão** — precisa de teste na máquina antes do primeiro pedido.
- **Não há faixa de quantidade (v1).** Toda fonte de mercado que achei tem (Dealgrafica 1–30/31–100, Leoartes em 4 faixas), mas **nenhuma aba deste app tem faixa hoje** — todas são lineares. Somar essa dimensão aqui seria o primeiro caso e merece pedido explícito.

**Decisões de preço:**
- **Dobra técnica ABNT** (`dobraTecnicaFolha`, R$1,50/folha) só aparece na categoria **Plotagem de projeto**, e **trocar para um item de outra categoria desliga a caixa** — senão o vendedor cobraria dobra num A4, serviço que não existe. Coberto por teste.
- **`pedidoMinimo` é 0 no padrão, de propósito.** Um piso de R$10 cravado faria toda impressão pequena sair por R$10 sem ele ter pedido — e o balcão vende A4 avulsa a R$2,50. O campo existe para ele ligar se quiser cobrar atendimento mínimo; quando liga, incide sobre o valor **sem nota** (como o mínimo da Fachada), para o desconto de "sem nota" continuar sendo exatamente a alíquota.
- **Zero não vira impressão de graça**: item escolhido com preço zerado retém o orçamento com aviso âmbar nas duas colunas, em vez de somar R$0,00 em silêncio. Mesmo critério do adesivo do Laser e da pintura da Letra Caixa.
- NF `ALIQUOTA_NF` **9,35%** (é preço manual), caixa ligada por padrão, cópia limpa, `ParcelamentoBox`, cotação.
- As duas listas usam o **`CustomVariationsManager`** que já existia (`LIST_MANAGERS.grafica`, duas entradas), não um editor novo. **Não** passam por `migrateConfig`/`ITENS_BASE`: não há campos planos de preço para semear a partir deles — as listas nascem direto no `defaultConfig`, e o `deepMergeConfig` entrega a seção inteira a quem já tinha config salva.
- Conferido na interface: A4 sulfite 1 folha **R$2,73** · 10 folhas **R$27,34** · A1 colorida **R$15,31** · com dobra **R$16,95** · 4 folhas com dobra **R$67,80** (sem nota R$62,00); por m²: sulfite 0,60×1,00 **R$18,37** · foto glossy **R$49,21** · 0,80×0,90 dispara o aviso e continua em **R$22,04**.
- **Teste**: `.playwright/teste-grafica.mjs`. A aba também entrou nas 5 varreduras que percorrem todas as abas (smoke, auditoria-ui, celular, clique-caixa, parcelamento) — passaram a ser **12 abas**.

## Adesivo no verso na aba Laser (01/12/26)
A pedido do Étto ("às vezes nós fazemos acrílico com adesivo no verso"). Bloco **Adesivo no verso** logo abaixo da lista de materiais: *Sem adesivo* / *Adesivo impresso* (comum, **R$90/m²**) / *Adesivo laminado* (transparente com laminação branca, **R$120/m²**). Editável em **Configurações > Produtos > Laser** (`adesivoImpressoM2`/`adesivoLaminadoM2`).
- **Não entrou na lista `itens` de propósito.** Ali o vendedor escolhe UM material de corte; o adesivo é **adicional**, vai junto com o acrílico, não no lugar dele. Virar mais dois "materiais" na mesma lista faria escolher adesivo **desmarcar** o acrílico.
- **Cobra a MESMA área do corte** (`área total × R$/m²`), nos dois modos de medida — medida da peça (já multiplicada pela quantidade) e pelo arquivo (área do encaixe). Entra **antes da NF**, porque é produto; só o deslocamento é repasse e fica fora dela.
- **Zero não vira adesivo de graça**: adesivo escolhido com preço zerado retém o orçamento com aviso âmbar nas duas colunas, em vez de somar R$0,00 em silêncio. Mesmo critério da pintura da Letra Caixa.
- A composição do orçamento passou a separar **Corte** e **Adesivo**; a cópia para o cliente ganha a linha do adesivo, e a descrição na cotação leva o sufixo ("+ adesivo laminado no verso").
- Conferido na interface: Acrílico Colorido 3mm (R$390/m²), 0,80×0,09 m = 0,072 m² → **R$30,71** sem adesivo · **R$37,79** com impresso · **R$40,15** com laminado; 3 peças com impresso **R$113,37**, e **R$103,68** com a nota desligada.
- **Teste**: `.playwright/teste-laser-adesivo.mjs`.

## Pintura automotiva (PU) na Letra Caixa (11/11/26)
Box **Pintura automotiva (PU)** na aba Letra Caixa, **só no PVC**: *Sem pintura* / *Tinta simples* (cor padrão) / *Tinta especial* (cor sob encomenda). Conta em `src/lib/precoLetraCaixa.ts` (`precoM2Pintura`/`custoPintura`), editável em **Configurações > Produtos > Letra Caixa**.

- **O R$/m² NÃO é digitado — é derivado da lata**, porque o que o vendedor sabe de cor é o preço da lata, não o do metro quadrado:
  `R$/litro = lata ÷ litros da lata` · `L/m² = demãos ÷ rendimento` · `R$/m² = R$/litro × L/m² × multiplicador`.
  Com os números do Étto (lata de 1/4 a **R$80** padrão / **R$200** especial): **cor padrão R$ 49,38/m² · cor especial R$ 123,46/m²**. A conta inteira aparece na tela (`0,96 m² × 2 demãos a 9 m²/L = 0,21 L (0,2 latas de 1/4) = R$47,41 de tinta × 2,5 = R$118,52`) para ele conferir cada passo.
- **De onde vieram os números que não são dele** (pesquisados em 11/11/26): **0,9 L** é o 1/4 de galão (galão = 3,6 L; há fabricante com quarto de 0,8 L); **9 m²/L por demão** é o meio da faixa das fichas técnicas de PU (Blascor PU HS 3:1 diz 8–10 m²/L por demão; Maxi Rubber, 10). **2 demãos** é o uso normal. O **multiplicador 2,5** é a mesma convenção custo→venda que o DTF e o Laser já usam neste app — ⚠️ **é premissa minha, não dado do Étto**: se ele achar caro/barato, é nesse campo que mexe.
- **⚠️ Não achei preço de mercado de pintura PU por m² para letra caixa.** As composições SINAPI que aparecem (R$4,55/m² pulverizada em perfil metálico de fábrica) são outro serviço, em escala industrial, e não servem de referência. Por isso o preço é **derivado do custo dele**, não copiado de tabela de terceiro.
- **A área pintada é a MESMA área de material já cobrada**, e é aproximação deliberada: a área da chapa inclui o retalho entre as letras, que não é pintado (aproveitamento ~60%), e esse retalho compensa de perto as **laterais** da letra, que são pintadas e não aparecem na área da chapa (num letreiro de 20mm as laterais dão ~metade da face). Face 60% + laterais 30% ≈ 90% da chapa. Faltando tinta na prática, o caminho é subir demãos ou multiplicador — **não** mexer numa área que ninguém mede.
- **Só no PVC porque só ele tem área em m².** ACM/galvanizado/inox/3D são cobrados por altura da letra × nº de caracteres: não há área nenhuma na conta, logo não há de onde tirar litro sem inventar número. O box some ao trocar de material (coberto por teste).
- **A pintura entra DEPOIS do piso de projeto.** Antes do piso, um letreiro pequeno (material abaixo dos R$300) teria a tinta engolida pelo mínimo e ela sairia **de graça**. Conferido na interface: 0,1 m² = R$328,05 sem pintura → R$333,45 com.
- **Funciona nos dois caminhos de preço**: no manual a pintura leva `ALIQUOTA_NF` (9,35%), no motor leva `ALIQUOTA_NF_MOTOR` (9,31%) — assim o desconto de "sem nota" continua sendo exatamente a alíquota do total.
- **Zero não vira tinta de graça**: qualquer um dos cinco números zerado faz a pintura recusar, e aí o **orçamento inteiro fica retido** com aviso âmbar nas duas colunas. Pintura escolhida que não entra no preço seria o pior defeito possível aqui — some em silêncio e o orçamento sai mais barato que o serviço.
- **Defeito pré-existente corrigido junto**: a caixa "Emitir com nota fiscal" dizia **9,31% fixo** enquanto o painel ao lado dizia **9,35% incluída** no mesmo instante — dois números para a mesma nota, na mesma tela, desde a migração de 11/11/26. Agora os dois leem a mesma origem.
- Configurações ganhou 6 campos; os quatro que **não são dinheiro** (litros, m²/L, demãos, multiplicador) precisaram entrar em `isMeasurementField` nos **dois** lugares (`ConfigSection.tsx` e `configUtils.ts`), senão apareceriam como "R$ 0,90", "R$ 9,00", "R$ 2,50".
- **Testes**: `.playwright/teste-letra-caixa-preco.mjs` (+17 casos, sem navegador: a derivação, os 5 campos zerados, dobrar demãos, melhorar rendimento) e `.playwright/teste-pintura-letra-caixa.mjs` (interface: o R$/m² que o chip anuncia, o preço final nos 3 modos, piso + pintura, e o box sumindo nos materiais sem área).

## Parcelamento no cartão, em todas as calculadoras (09/11/26)
A pedido do Étto, que usa o **InfinitePay**: o painel "Orçamento" das **14 calculadoras** ganhou um simulador de parcelamento igual ao da maquininha dele. `src/components/calculators/Parcelamento.tsx` (hook `useParcelamento` + `ParcelamentoBox`), taxas por `ParcelamentoContext`.

**São duas contas, e a diferença é o que a maquininha chama de "repassar a taxa":**
- **sem repasse** — o cliente paga o preço do orçamento e NÓS absorvemos a taxa: `você recebe = valor × (1 − taxa)`
- **com repasse** — o cliente paga a mais para recebermos o valor inteiro: `o cliente paga = valor ÷ (1 − taxa)`

⚠️ **Repassar NÃO é somar a taxa por cima.** Somar 8,28% a R$100 dá R$108,28, e 8,28% disso são R$8,97 — sobrariam R$99,31, não R$100. É dividir por `(1 − taxa)`. A própria tela do InfinitePay explica assim (`R$100 ÷ (1 − 5,49%) = R$105,81`), e o teste reprova explicitamente se a conta virar soma por cima.

- **A tabela de taxas JÁ EXISTIA e ninguém usava.** `CartaoCreditoConfig` estava em `pricing.ts` com os 12 valores certos, já registrada como campo de porcentagem em `ConfigSection.tsx` e `configUtils.ts` — mas **fora do `settingsConfig.ts`** (sem tela) e **não lida por nenhuma calculadora**. Era infraestrutura dormente de uma iteração anterior; o trabalho foi consumir, não criar.
- **Os valores conferem com a fonte**: é a tabela do InfinitePay **plano "1 dia útil", faixa até R$20 mil, Visa/Mastercard** (3,15 · 5,39 · 6,12 · 6,85 · 7,57 · **8,28** · 8,99 · 9,69 · 10,38 · 11,06 · 11,74 · 12,40), batida em 09/11/26 contra a página de taxas da InfinitePay e dois comparadores, e contra o print do Étto (6x = 8,28%).
  - ✅ **Resolvido em 07/12/26**: o Étto confirmou a faixa **até R$20 mil/mês** (os 12 valores ficam como estão) e que **também cobra por Link de pagamento** — que ganhou tabela própria. Ver "Link de pagamento — segunda tabela de taxas". Continuam **fora** do app: o plano "na hora" e tabela separada de Elo/Amex.
  - Editável em **Configurações > Pagamento > Cartão de crédito** (seção nova em `settingsConfig.ts` + grupo `'Pagamento'` em `SettingsPanel.tsx`).
- **O preço do orçamento NÃO muda por causa disto.** O simulador é camada de cima: o que vai para a cotação e para a linha `Valor:` da cópia continua sendo o preço à vista. O parcelamento entra como **uma linha a mais** — `Ou 6x de R$ 109,35`, e com repasse `Ou 6x de R$ 119,22 (total R$ 715,33)`, porque aí o total parcelado é maior que o à vista e o cliente precisa ver isso. Em 1x sem repasse a cópia fica **idêntica à de antes**.
- **Vai por contexto, não por prop** (`src/contexts/ParcelamentoContext.tsx`): são 14 calculadoras, e passar prop a prop seria 14 assinaturas mais 14 chamadas no `Index.tsx`. Mesmo caminho do `CotacaoContext`. O padrão sem provedor é `defaultConfig.cartaoCredito`, **não um objeto vazio** — no `dev-preview` (onde os testes rodam) taxa zero pareceria um preço certo e não seria.
- A caixa **só aparece quando já há preço**; sem medida preenchida, não existe.
- Troca em lote nos 14 arquivos conferida **contando elementos antes e depois** (`<div`, `</div>`, `<Input`, `CalcCheckbox`, `<Button`): iguais em 14 de 14.
- **Teste**: `.playwright/teste-parcelamento.mjs` — confere a conta nos dois modos contra os valores de referência dos prints, reprova se o repasse virar soma por cima, e verifica que a caixa aparece nas 11 abas (3 delas — Letra Caixa, Vidro, Luminoso — não dão preço no dev-preview porque dependem da Edge Function, que pede login; nessas o teste confirma só que a caixa fica escondida sem preço).
- ~~**Não feito**: o carrinho de cotação não mostra parcelamento do total.~~ **Feito em 06/12/26** — ver "Cópia e parcelamento no carrinho de cotação".

## Varredura geral de código e layout (31/10/26)
Pedida pelo Étto ("existe alguma melhoria que precisa ser feita?"). Medida, não opinada.

**Suíte de verificação versionada** — era o maior risco do projeto. Os ~30 scripts que provam os invariantes de preço estavam no `.gitignore`, junto com o `dev-preview.html`: **existiam só na máquina de quem rodou**, e este arquivo os citava como se fizessem parte do repo. Agora `.playwright/` é versionado (só os artefatos de cada rodada ficam ignorados), com `npm test` (rápido, ~2min) e `npm run test:tudo`. Detalhes em **`.playwright/README.md`**.
- Limpeza: 48 → 25 scripts, 6,6MB → 140KB. Saíram capturas, pastas de antes/depois e os `dbg-*`/`shot-*` de uso único.
- **Os testes não sinalizavam falha por código de saída** — imprimiam "FALHOU" e saíam 0, então qualquer runner daria tudo verde. Corrigido onde faltava.
- **Fixtures versionados** em `.playwright/fixtures`, inclusive um **DXF novo com áreas exatas conhecidas**: o parser de DXF (~530 linhas, código próprio) não tinha teste nenhum. Cobre bulge de 90°, arruela com furo, triângulo em 3 `LINE` soltas (costura) e bloco por `INSERT`.
  - **Área esperada de curva é a do polígono achatado, não a da curva exata.** Escrevi o teste conferindo contra a curva e ele reprovou o parser — que estava certo. Círculo de r=40 em 16 lados dá 4898 mm², não os 5026 do círculo; achatar com tolerância de 0,8mm corta para dentro de propósito.
- **CI** (`.github/workflows/verificacao.yml`): tipos, lint e build em push e PR. A suíte do navegador fica **de fora de propósito** — sobe o vite, abre o Chromium e os testes de encaixe levam minutos; seria caro e intermitente. Ela é o portão antes de commitar, na máquina de quem mexeu.

**Para o CI poder ser portão, duas coisas precisaram ser consertadas antes:**
- `npm run lint` lintava o `reference-ui` (clone de terceiros, gitignorado) e dava **8 erros falsos** de regra do Next que nem está instalada. Hoje ignora `reference-ui`, `.playwright` e `supabase/functions`. Os 6 `any` restantes são deliberados (percurso dinâmico da config, mesma família do `deepMergeConfig`) e levaram disable local com o motivo escrito.
- **Os 3 erros de tipo do `Index.tsx` foram corrigidos.** `deepMergeConfig` atribuía `merged[key] = ... as PricingConfig[typeof key]` dentro do laço: ali `key` é a **união** de todas as seções, então o destino passa a exigir a **interseção** de todos os tipos. Extraído para `mesclarSecao<K>`, que fixa a chave. Comportamento em execução idêntico — mesmas duas condições, mesmo espalhamento.

**Caixa de opção (`CalcCheckbox`) não alternava ao clicar no texto — defeito real, e o registro de 30/10 estava errado.**
- Eram dois problemas no mesmo componente: um `<label>` **dentro** de outro `<label>` (HTML não permite), e o `Checkbox` do shadcn, que é um `<button role="checkbox">` — **botão não é elemento rotulável**, então a ativação nativa do `<label>` nunca se aplicou. O único alvo de toque era o quadradinho de **16×16px**, quase impossível de acertar num tablet de balcão.
- Hoje a linha inteira alterna por `onClick`, ignorando o clique que vem do próprio controle (senão alternaria duas vezes). Nome acessível por `aria-labelledby`, já que `htmlFor` não alcança um botão. Teclado segue pelo controle, que é focável.
- **Como o teste antigo mentiu**: ele clicava em `span` **primeiro**, que nas caixas já MARCADAS é o indicador **dentro** do botão — essas "passavam" por acidente, e daí saiu a conclusão (errada) de que todas alternavam. Hoje clica no span de texto que está fora do botão: 24 de 24 alternam.

**Código morto removido**: 8 calculadoras que ninguém importava (`Acm3dCalculator`, `AdesivoImpressoCalculator`, `AdesivoRecorteCalculator`, `DtfCalculator`, `FachadaCalculator`, `LaserCalculator`, `PlacaACMCalculator`, `PlacaPSCalculator`) mais `useCurrencyInput` — ~2.970 linhas. O tree-shaking já as tirava do bundle, então **não custavam tamanho**; custavam confusão: apareciam em toda busca e faziam 7 Edge Functions parecerem em uso. **As funções da skill e as Edge Functions não foram tocadas** — reativar qualquer uma é recriar o componente no padrão atual, e o histórico do git tem o original.

**Layout de celular — três defeitos, todos medidos** (`.playwright/teste-celular.mjs`, que agora confere 390/768/1440px nas 11 abas):
- **Os rótulos das abas sumiam abaixo de 640px** (`hidden sm:inline` em `ModernTabs`): no celular eram 11 ícones sem nome nenhum. Agora o rótulo aparece sempre e a faixa rola de lado. De quebra saiu o `justify-center` (com `overflow-x-auto`, centralizar **corta as primeiras abas**) e o `px-[22px]` cravado dentro de um contêiner que já tinha `px-4 sm:px-6 lg:px-8`.
- **Os campos de medida tinham 76px.** O padding empilhava 128px dos 390px da tela: página `px-4` (32) + `Card p-6` (48) + raiz da calculadora `p-6` (48). Os dois `p-6` viraram `p-4 sm:p-6` e as trincas Largura/Altura/Quantidade viraram `grid-cols-2 sm:grid-cols-3`. **76px → 138px.** Desktop não mudou.
- **A página rolava 22px de lado em todas as abas** — e era **só o selo de ambiente** ("Local"/"Preview"), que não aparece em produção. O bloco do título não tinha `min-w-0`, então não encolhia e empurrava os botões para fora. Invisível no site publicado, atrapalhando justamente quem confere um Preview Deploy.
- A troca em lote (17 arquivos) foi conferida **contando elementos antes e depois** em cada arquivo (`<div`, `</div>`, `<Input`, `CalcCheckbox`): iguais em 22 de 22. É a regra que CLAUDE.md já mandava seguir — compilar não prova nada sobre JSX.

**Medições que deram certo e não viraram tarefa:** 0 de 30 campos sem nome acessível; 0 erros de console nas 11 abas em 390/768/1440px; nenhum segredo no bundle (só a chave `anon`); desktop e tablet sem rolagem horizontal.

**Pendências conhecidas, não feitas:**
- **Bundle num pedaço só** (744kB/210kB gzip em 31/10/26; **819kB/233kB em 06/12/26**), sem divisão. Guia e Configurações poderiam carregar sob demanda.
- **14–15 calculadoras repetem** a casca do painel "Orçamento", o `handleCopy` e o botão de cotação.
- **75 `<label>` que não apontam campo** são cabeçalhos de grupo — mesma conclusão de 30/10, ganho zero e risco real de quebrar JSX por regex.

## Auditoria geral de UI (30/10/26)
Varredura pedida pelo Étto. Medida no navegador, não por impressão — `.playwright/auditoria-ui.mjs` percorre as 11 abas e conta campo sem nome acessível, `<label>` sem alvo e chip com preço embutido na descrição.
- **Achado 1 — metade dos campos não tinha rótulo ligado**: 15 de 30. Clicar no rótulo não focava o campo e leitor de tela não anunciava nada; era também por isso que os testes de interface falhavam no `getByLabel`. Hoje **0 de 30**. Afetava Adesivos, Lona, Placas, Letra Caixa, Vidro, Luminoso, Etiquetas, Recorte e o `DeslocamentoField` (compartilhado por 12 calculadoras).
  - **Armadilha do codemod**: onde o `<Input` abre sozinho na linha (atributos multi-linha), o replace de `'<Input '` não casa — o `<label>` ganhava `htmlFor` e o campo ficava sem `id`, ou seja, **apontando para nada, pior que antes**. Eram 10 casos. Pegar isso exige comparar os `htmlFor` contra os `id` do mesmo arquivo, não só rodar o codemod.
- **Achado 2 — `ChipProduto`** (`CalcControls.tsx`): 5 calculadoras repetiam quase a mesma marcação de chip, com tamanhos de rótulo diferentes entre si, e o preço no fim da descrição (`"Estrutura em metalon + ACM · R$ 450,00/m²"`), em 12px e 70% de opacidade. Virou um componente só, com o padrão do `reference-ui/orbynadmin` (checkout → delivery method): nome e descrição à esquerda, **preço à direita com `tabular-nums`**, mínimo embaixo quando houver. Adotado em Adesivos, Lona, Placa PS, Placa ACM, Fachada, Laser e DTF.
  - Lista curta (≤8) foi para **uma coluna**, para os preços formarem uma coluna única de leitura. **Laser fica em 2 colunas** de propósito: são 16 materiais em 5 categorias e numa coluna passaria de 900px.
  - **Adesivos também fica em 2 colunas** (ajustado em 30/10/26): a lista dele é a única que mora **FORA** da grade de 2 colunas da página — fica no topo, em largura cheia, porque os tipos de recorte 1/2 cores trocam o corpo inteiro da tela. Em uma coluna o chip ficava com **1118px, o dobro de todas as outras abas (543px)**, e o preço ficava longe demais do nome. Com 2 colunas dá ~555px, a mesma largura de Lona/Placas/Fachada. Medido por `.playwright/larguras-chips.mjs`, que compara a largura do chip entre as abas — serve para pegar de novo se alguma lista sair do padrão.
  - **Ordem igual à da Lona (30/10/26)**: medida antes do tipo — Tipo (sub-aba) → Dimensões e quantidade → Tipo de adesivo → o resto. O bloco de medidas também mora fora da grade de 2 colunas, por isso leva `lg:w-1/2 lg:pr-4` (= 543px, a largura exata da coluna da esquerda); sem isso os 3 campos esticariam pela linha inteira. **Some no modo motor** (Recorte 1/2 cores), que tem os campos de medida próprios com alternância medida/metro linear — duas medidas na tela confundiriam. Conferido em `.playwright/shot-adesivos-ordem.mjs` (ordem, larguras, preço e o modo motor).
  - Lona saiu de `variant="neutral"` em uma linha para a mesma caixa índigo dos outros produtos — era a única lista de produto com visual diferente.
  - Verificação: `.playwright/verifica-chips.mjs` lê o preço que o CHIP anuncia, digita uma medida e confere contra `área × preço × NF` em 5 abas.
- **Achado 3 — descartado de propósito**: ~51 `<label>` são cabeçalhos de grupo ("Material", "Dimensões") e não apontam campo nenhum. Tentei trocar por `<span>`; o casamento do `</label>` pelo "primeiro que aparecer" **quebrou o então `AdesivoRecorteCalculator.tsx`** (label aninhado de `CalcCheckbox` fechando no lugar errado — esse aninhamento era de fato inválido e foi corrigido em 31/10/26, ver "Caixa de opção"). Revertido. **Ganho é zero visual e o risco é real** — se for feito algum dia, tem que ser com casamento por profundidade de tag, não por regex.
- **Não-achado útil**: as 24 caixas (`CalcCheckbox`) **alternam ao clicar no texto** nas 11 abas, apesar de o controle do shadcn ser `<button role="checkbox">` dentro de `<label>` sem `for` (`.playwright/teste-clique-caixa.mjs`). Suspeitei de bug, medi, não era.
- **Nada de gradiente, sombra pesada ou blur decorativo** sobrou nos componentes vivos — a etapa 1 de 23/09/26 resolveu e continua resolvido.

## Versionamento (23/09/26)
SemVer formalizado — processo completo em **`docs/VERSIONING.md`**, histórico em **`CHANGELOG.md`**.
- **Fonte única da versão: `package.json`** (`"version"`). Nunca escrever número de versão em outro arquivo — `vite.config.ts` lê o package.json no build e injeta `__APP_VERSION__`/`__BUILD_COMMIT__`/`__BUILD_ENV__`, consumidos via `src/lib/version.ts`.
- **Commit e ambiente vêm da Vercel**: `VERCEL_GIT_COMMIT_SHA` (cortado em 7) e `VERCEL_ENV`; fora da Vercel cai para `git rev-parse` e `'local'`. Nada mais é embutido no bundle (sem token/chave/URL interna).
- **Exibição**: `v2.0.0` discreto no cabeçalho + badge de ambiente quando **não** é produção (assim dá pra saber que a aba aberta é Preview); detalhe completo em Configurações → Geral → "Sobre".
- **Versão começa em 2.0.0** porque já era o valor do `package.json` e o sistema já está em produção — baixar para `0.x` seria falso. Marco zero; SemVer vale da próxima release em diante.
- **Produção = branch `main`** (default do repo). Qualquer outra branch/PR vira Preview Deploy e **não** muda versão. Confirmar uma vez em Vercel → Settings → Git → Production Branch (essa config vive no painel, não no repo).
- **A versão não sobe a cada commit.** Só release estável validada em produção ganha número novo + tag `vX.Y.Z` (criada à mão, depois de validar). Scripts: `npm run release:patch|minor|major` (usam `--no-git-tag-version`: mexem só no package.json, sem commitar nem taguear).
- **Zero tags no repo até 23/09/26** — a primeira sai na primeira release por esse processo.

## UI / Design System (23/09/26)
Fundação de referência visual criada a pedido do Étto para reduzir decisões de layout improvisadas — **documentação apenas, nenhuma tela foi redesenhada nesta etapa** (regras/dados/cálculos intocados). Fontes oficiais de UI a partir de agora: componentes já existentes no ettoprecifica → shadcn/ui (`src/components/ui/`) → OrbynAdmin (referência estrutural) → Lucide Icons.
- **`/docs/DESIGN_SYSTEM.md`** — cor, tipografia, espaçamento, o que a UI atual já segue vs. o que ainda foge do alvo (gradientes decorativos, backdrop-blur, blobs animados de fundo — resquício do scaffold inicial, concentrado no "chrome": `ModernHeader`/`ModernTabs`/`ModernCalculatorWrapper`/`Settings*`).
- **`/docs/UI_RULES.md`** — checklist obrigatório antes de criar tela, lista do que evitar ("aparência de IA"), regra para agentes.
- **`/docs/PAGE_PATTERNS.md`** — o padrão real já convergido nas ~20 calculadoras (título+descrição → grid 2 colunas: entradas | painel "Orçamento"), documentado como padrão oficial de página; Form Page = Configurações; List/Details/Dashboard ainda não existem no app.
- **`/docs/UI_COMPONENT_INVENTORY.md`** — auditoria real (via grep) do que é usado: shadcn/ui está quase todo instalado e não usado pelas calculadoras (nenhuma usa `Button`/`Input`/`Checkbox` do shadcn — usam `<button>`/`<input>` cru com uma função `btn()` e uma const `inputClass` duplicadas em 15 e 22 arquivos respectivamente); CSS utilitário paralelo em `index.css` (`.glass`, `.animate-float`, `.animate-glow`, `.text-title` etc.) majoritariamente morto/não usado.
- **`/reference-ui/orbynadmin`** — clone raso (MIT) de [masondevx/orbynadmin](https://github.com/masondevx/orbynadmin), **gitignorado de propósito** (código de terceiros, não faz sentido no histórico deste repo). Se a pasta não existir num checkout novo, o comando de restauração está em `reference-ui/README.md`. Só para consulta de estrutura/composição — nunca importar direto, nunca copiar branding.
- **Não é uma reformulação**: nenhum componente foi alterado, nenhuma regra de negócio tocada. A migração do que está documentado como "foge do alvo" é gradual e deliberada, tela por tela, quando houver motivo para mexer nela — não em lote.

**Migração gradual, etapa 1 — chrome (23/09/26)**: removidos gradientes decorativos (título, botão Salvar, chip de ícone, 11 cores por aba em `ModernTabs`), `backdrop-blur`+sombra pesada em cards estáticos (`ConfigSection`), blobs animados de fundo (`SettingsLayout`, `Index.tsx`) e o título centralizado com barra decorativa (`ModernCalculatorWrapper`) — afeta só `ModernHeader`/`ModernTabs`/`ModernCalculatorWrapper`/`SettingsHeader`/`SettingsLayout`/`ConfigSection`/`Index.tsx`, nenhuma calculadora tocada, nenhum cálculo/regra de negócio alterado. CSS órfão resultante (+ o que já estava morto antes: `.glass`, `.animate-float/glow`, `.elevation-*` etc., 15 classes no total) removido de `index.css` — CSS gerado caiu de 76,00kB para 68,70kB. `backdrop-blur-xl` foi mantido nos 3 headers sticky (exceção documentada em `UI_RULES.md` — blur só é permitido ali por legibilidade sobre conteúdo rolando por baixo, nunca por decoração). `tsc --noEmit`/`vite build` limpos.

**Migração gradual, etapa 2 — controles das calculadoras (23/09/26)**: criado `src/components/calculators/CalcControls.tsx` (`OptionChip`, `CalcCheckbox`, `selectClass`) e adotado o `Input` do shadcn direto, eliminando 22 cópias de `inputClass`, 15 de `btn(active)` e 20 `<input type="checkbox">` crus nos 16 componentes vivos (−218 linhas). Componentes mortos não foram tocados. **Nenhum preço mudou** — provado capturando o painel "Orçamento" inteiro antes/depois em 6 abas × 2 cenários (texto byte-a-byte idêntico).
- **Ferramenta de verificação criada** (gitignorada): `dev-preview.html` + `src/dev-preview.tsx` renderizam as calculadoras **sem login** (`/dev-preview.html?tab=placas`), e `.playwright/*.mjs` tiram screenshot e testam interação. `.env.local` (credenciais públicas do `.env.example`) é necessário. Playwright instalado como devDependency. Com isso dá para conferir UI de verdade no navegador em vez de só compilar.
- **Bug que só a verificação visual pegou**: o codemod fundiu 2 checkboxes num só no `AdesivoRecorteEngineCalculator` (a caixa "Emitir com nota fiscal" sumiu) — passou no `tsc` e no smoke das abas, porque aquele painel só aparece ao escolher "Adesivo Recorte 1/2 Cores". Pego comparando contagem de elementos antes/depois arquivo a arquivo. **Numa migração em lote, contar elementos antes/depois é obrigatório** — compilar não prova nada sobre JSX.
**Migração gradual, etapa 3 — botões de ação e título duplicado (23/09/26)**: os botões "Adicionar à cotação"/"Copiar orçamento" (14 calculadoras) viraram o `Button` do shadcn (`variant="outline"` + `default`) — a ação secundária perdeu a borda azul e ficou neutra, cor só na principal. E 9 calculadoras repetiam no `<h2>` o mesmo título que o `ModernCalculatorWrapper` já mostrava (ex.: "Calculadora de Cavaletes" duas vezes na tela) — o `<h2>` duplicado saiu, a descrição ficou. Onde o `<h2>` nomeia um **subtipo** ("Placa em PS", "Adesivos", "Etiquetas") ele fica: é título de seção, não duplicação. Preços reconferidos: idênticos. `tsc`/`build` limpos.
- **Decisão consciente de NÃO migrar**: `<select>` nativo (Vidro, Cavaletes, Letra Caixa, Recorte) continua nativo. Já parece um `Input` via `selectClass`, então a consistência visual já está resolvida; trocar pelo `Select` do Radix mudaria a API de 4 telas e **tiraria o seletor nativo do celular**, que é melhor para uso em balcão. Ver `docs/DESIGN_SYSTEM.md §6.5`.

## O que é
SPA React de precificação usada por vendedores de uma empresa de comunicação visual. Cada aba é uma calculadora de um produto. **Quase todo preço vem do "motor" da skill orcamentista-cv** (funções `calc_*` no banco Supabase `tabelapreco`, ref `ghyctsclpcsrznrqegrp`), consumido via **Edge Functions read-only**. **Exceções (29–30/07/26; Fachada em 21/09/26): as abas Lona, Adesivos, Placas (PS + ACM), Fachada, Laser e DTF voltaram a ter preço MANUAL, editável em Configurações** — ver "Estado atual". Fora dessas, não há precificação local.

## Stack e build
- React 18.3 + TypeScript 5.5 + Vite 5.4 (SWC — **não faz typecheck no build**).
- Tailwind + shadcn/ui, lucide-react, react-router-dom, sonner (toast), CotacaoContext (carrinho de cotação).
- **Sempre rodar os dois separados** antes de commitar:
  - `npm run typecheck` (= `tsc --noEmit -p tsconfig.app.json`)
  - `./node_modules/.bin/vite build` (esbuild é mais estrito que tsc; ex.: rejeita `??` misturado com `||` sem parênteses)
- ⚠️ **`tsc --noEmit` puro NÃO checa nada** (descoberto 01/10/26): o `tsconfig.json` da raiz tem `"files": []` + project references, então o comando compila zero arquivos e **sempre sai 0**. Era o que este arquivo mandava rodar — ou seja, o "typecheck limpo" de muitos commits anteriores era vazio. Use `npm run typecheck` (aponta para `tsconfig.app.json`). Ao rodar direto no shell, cuidado com `| head`: o `$?` passa a ser o do `head`, não o do tsc.
- **3 erros de tipo pré-existentes** em `src/pages/Index.tsx` (`deepMergeConfig`, linhas ~48/53/65) ficaram escondidos por isso. São imprecisão de tipagem (atribuição indexada sobre união de chaves), não bug de runtime — o merge funciona. Não corrigidos ainda porque `deepMergeConfig` é load-bearing (mescla a config salva do vendedor com o default); corrigir merece teste próprio.
- Commit: `git add src supabase` (NÃO `-A` — evita pegar temporários). Mensagens terminam com `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`. Push em `main` quando o usuário pedir (ele já autorizou "sempre faça o push" para esses ajustes).

## Arquitetura de preço
- Tabelas/funções da skill têm **RLS ligado e 0 policies** (trancadas de propósito). O app não acessa direto.
- **Edge Functions** (`supabase/functions/calc-*`) usam `SUPABASE_SERVICE_ROLE_KEY` interno para bypassar RLS e chamar `calc_*`. São `verify_jwt=true`, CORS, **somente leitura**. `action:'meta'`/`'materiais'`/`'cidades'` servem os dropdowns.
- O app chama via `supabase.functions.invoke('calc-xxx', { body })`.
- A NF (×1,0931) já vem embutida em `preco_com_nota`. **Não** re-aplicar taxas no app.
- **Deslocamento (26/07/26 em diante): opcional, não mais por cidade.** `deslocamento_cidades` está **obsoleta** (todas as linhas `ativo=false`) — nenhuma `calc_*` a lê mais. 12 das 14 funções trocaram `p_cidade` por `p_custo_deslocamento numeric DEFAULT 0` + `p_incluir_deslocamento boolean DEFAULT false`: o app manda um checkbox "Incluir deslocamento" (desmarcado por padrão) + valor manual em R$; a função só soma ao preço final quando `p_incluir_deslocamento=true`. `calc_letra_caixa` e `calc_ps_adesivado` ainda usam `p_cidade` (não migradas, mas essas duas nunca dependeram de fato de `deslocamento_cidades` — `p_cidade` é vestigial nelas). Existe uma função nova `calc_deslocamento(p_distancia_km, ...)` que calcula o custo a partir de km — mas a integração da API de rota (CEP→CEP) que forneceria essa distância é trabalho do **Devin**, ainda pendente; até lá o valor de deslocamento é sempre digitado manualmente pelo vendedor.

## Abas → Edge Function → função da skill (10 abas visíveis no menu; 14 funções continuam ativas na skill)
| Aba | Edge Function | Função |
|---|---|---|
| Adesivos (manual) + Etiquetas (manual), ver abaixo | **(preço manual local — não usa Edge Function)** | ~~`calc_adesivo_impresso`/`calc_adesivo_recorte`/`calc_etiquetas`~~ (intactas, não chamadas) |
| Lona | **(preço manual local — não usa Edge Function)** | ~~`calc_lona`~~ (intacta na skill, mas não é mais chamada) |
| Placas (PS + ACM, ver abaixo) | **(preço manual local — não usa Edge Function)** | ~~`calc_ps_adesivado`/`calc_placa_acm`~~ (intactas, não chamadas) |
| Fachada | **(preço manual local — não usa Edge Function)** | ~~`calc_fachada_acm`/`calc_fachada_lona`~~ (intactas, não chamadas) |
| Letra Caixa | calc-letra-caixa | `calc_letra_caixa` |
| Vidro | calc-vidro | `calc_vidro` |
| Luminoso | calc-luminoso | `calc_luminoso` |
| Laser | **(preço manual local — não usa Edge Function)** | ~~`calc_laser`~~ (intacta, não chamada) |
| DTF | **(preço manual local — não usa Edge Function)** | ~~`calc_dtf`~~ (intacta, não chamada) |
| Cavaletes | calc-cavaletes | `calc_cavaletes` / `calc_cavaletes_madeira` |

**Padrão de abas unificadas por wrapper fino** (27/07/26): quando produtos afins tinham abas separadas, a solução foi um componente wrapper com seletor de tipo no topo que renderiza o componente original por baixo, sem tocar na lógica de cálculo de nenhum:
- **Placas** = Placa PS + Placa ACM → `PlacasCalculator.tsx` renderiza `PlacaPSManualCalculator`/`PlacaACMManualCalculator` (preço manual, ver "Estado atual"). Os componentes antigos `PlacaPSCalculator`/`PlacaACMCalculator` (motor) foram **apagados em 31/10/26**.
- **Adesivos** = Adesivos (manual) + Etiquetas (manual) → `AdesivosCalculator.tsx` renderiza `AdesivoManualCalculator` e `EtiquetasCalculator`, ambos com preço manual (ver "Estado atual"). Recebe `config: AdesivoConfig` e `etiquetasConfig: EtiquetasConfig` do `Index.tsx`. Antes eram 3 sub-abas pelo motor (`AdesivoImpressoCalculator`/`AdesivoRecorteCalculator`/o antigo `EtiquetasCalculator`); Impresso+Recorte viraram a lista manual, e os dois componentes antigos foram **apagados em 31/10/26**.

Cada um continua chamando sua própria Edge Function como sempre — nenhuma mudança na skill foi necessária pra nenhuma dessas fusões.

**Gráfica (GIV) foi removida do menu** (27/07/26, a pedido do usuário): `GivCalculator.tsx` foi deletado, e o menu/rota removidos de `ModernTabs.tsx`/`Index.tsx`. A Edge Function `calc-giv` e a função `calc_giv` na skill **não foram tocadas** — só o acesso pelo app foi retirado. Se precisar reativar, é só recriar o componente (padrão idêntico aos outros) e religar no menu; a função do motor continua funcionando.

## Gotchas / padrões (aprendidos na marra)
1. **Overloads ambíguos** ("function is not unique"): quando a skill adiciona um parâmetro novo, cria um 2º overload e a chamada antiga fica ambígua → Edge Function retorna non-2xx. **Sempre passar o parâmetro novo** para desambiguar. Hoje têm 2 overloads (todos já tratados): `calc_dtf` (passar `p_incluir_uber`), `calc_lona` (`p_laca_uv`), `calc_adesivo_impresso` (`p_laca_uv`).
1b. **Parâmetro removido é pior que overload** (26/07/26): a skill trocou `p_cidade` por `p_custo_deslocamento`/`p_incluir_deslocamento` em 12 funções **sem manter overload de compatibilidade** — não virou ambiguidade, virou `function does not exist` (erro 42883), quebrando a precificação em produção até o app ser atualizado. Sempre que a skill mexer num parâmetro, testar a chamada real via SQL (`SELECT * FROM calc_x(...)`) antes de assumir que só "ganhou um novo overload".
2. **Quantidade + mínimo de projeto**: NÃO reconstruir por unidade (`preco_final × qtd` cobra o mínimo por peça). Enviar a **área agregada** (área unitária × qtd) como `largura = area_total, altura = 1`; o motor aplica mínimo/deslocamento uma vez. Aplicado em Adesivo, Lona, Placa ACM, Placa PS, Recorte. Laser aplica o mínimo ao pedido (`max(varUnit*qtd+desloc, minimo)`); Vidro não tem mínimo.
3. Abas são **self-contained** (sem o antigo `BudgetSummaryExtended`, já removido). Estado + cotação + copiar orçamento em cada componente.
4. Configurações só tem "Geral" (status do banco + observações). Nenhum preço é editável no app.
5. **Tabela e função com o mesmo nome não é bug, é convenção do banco**: `calc_lona` (tabela) + `calc_lona(...)` (função), `calc_placa_acm`, `calc_vidro`, `calc_dtf`, `calc_deslocamento` etc. — Postgres separa `pg_class`/`pg_proc`, sem conflito. Não estranhar nem "corrigir" isso ao ver os dois com o mesmo nome no schema.
6. **Geocodificação de endereço brasileiro: nunca usar o geocoder da OpenRouteService (Pelias) para CEP→coordenadas** — em teste real ele errou a cidade (endereços de Jacareí caíram em Conchal/Avaré, a centenas de km). Usar Nominatim (OpenStreetMap) com fallback logradouro+bairro → bairro → cidade; a ORS serve bem para a parte de rota/distância (`driving-car`), só não para geocode. Ver `calc-deslocamento-cep`.

## Como verificar o banco da skill
O MCP Supabase do claude.ai às vezes cai. Alternativa: API de Management com um Personal Access Token do Supabase:
```
curl -s -X POST "https://api.supabase.com/v1/projects/ghyctsclpcsrznrqegrp/database/query" \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d @payload.json   # {"query":"SELECT ..."}
```
Deploy de Edge Function: `POST .../v1/projects/<ref>/functions/deploy?slug=<slug>` com `-F metadata=...;type=application/json -F file=@index.ts`. **Nunca** salvar o token; pedir para revogar após uso.

## Nota fiscal fixa (9,35%) + caixa de NF por orçamento + cópia limpa (15/08/26)
A pedido do Étto ("não posso oferecer desconto sem Nota Fiscal aparecendo na cópia"): nos **produtos de preço manual** (Adesivos, Lona, Placas PS/ACM, Laser, DTF, Etiquetas) a NF deixou de ser um percentual editável por produto e virou uma **constante única `ALIQUOTA_NF = 9,35`** em `src/types/pricing.ts` (é a alíquota real; "sempre 9,35% embutido por padrão"). Motivo de ser constante e não config: config salva por vendedor sobrescreveria o default (deep-merge), então mudar só o default NÃO garantiria 9,35% pra quem já salvou — a constante garante igual pra todos. Se a alíquota mudar, é 1 lugar.
- Cada calculadora manual ganhou uma **caixa "Emitir com nota fiscal (9,35%)"** (ligada por padrão). Ligada → preço = base×1,0935 (+ deslocamento, que é repasse sem NF). Desligada → remove **exatamente** a alíquota (o desconto para quem não quer nota); o valor do desconto aparece **só pra nós** no painel Orçamento ("Sem nota fiscal — desconto de R$X"). É o `incluirNota` (state) → `calc.final = incluirNota ? comNota : semNota`.
- **Cópia do orçamento agora é limpa** (client-facing): só **produto (label) + medida + `Valor:`** — sem "com/sem nota fiscal", sem linha de desconto. O `handleCopy` de todas as 7 calculadoras manuais foi reescrito nesse formato.
- Os campos `notaFiscalPercentual` continuam nos types/`defaultConfig` (compat de deep-merge) mas **não são mais lidos** por nenhuma calculadora nem aparecem em `settingsConfig.ts` (removidos das 7 seções). O carrinho `CotacaoBar` **continua** mostrando colunas "Sem nota"/"Com nota" — é interno, então tudo bem (ganhou botão de copiar em 06/12/26, e a **cópia** emite um valor só).
- **Escopo estendido ao motor (17/09/26)**: as abas do **motor** (Fachada — depois virou manual —, ACM3D, Letra Caixa, Vidro, Luminoso, Cavaletes) ganharam o mesmo tratamento — checkbox "Emitir com nota fiscal" (ligado por padrão) + preço único + cópia limpa. Diferença: o motor já embute sua própria NF (×1,0931 ≈ **9,31%**, constante separada `ALIQUOTA_NF_MOTOR` em `pricing.ts`, distinta da `ALIQUOTA_NF` 9,35% dos manuais) — o app só escolhe entre os dois campos que a skill já retorna (`preco_final`/`preco_com_nota` ou equivalentes por aba), nunca recalcula. `handleAddCotacao` continua mandando os dois valores (semNota/comNota) pro carrinho, que ainda mostra as duas colunas internamente.

## Lona, Adesivos, Placas, Laser e DTF voltaram a ter preço MANUAL (29–30/07/26) — quebram o padrão "app só consome"
A pedido do Étto, as **abas Lona, Adesivos, Placas (PS + ACM), Laser e DTF deixaram de usar o motor da skill** e passaram a ser precificadas localmente, com preços editáveis em **Configurações > Produtos** (ele quer controlar o preço na mão). São as **únicas** exceções ao "todo preço vem da skill" — todo o resto continua no motor. Todas seguem o mesmo padrão (schema em `pricing.ts` → calculadora recebe `config` via `Index.tsx` → seção em `settingsConfig.ts` → percentual de NF tratado em `ConfigSection.tsx`/`configUtils.ts`, hoje genérico: qualquer campo `notaFiscalPercentual` é % → seção removida de `productOptions.ts` quando aplicável → materiais em botões pastel índigo).

**DTF** (30/07/26): `DtfManualCalculator` substitui o `DtfCalculator` (motor, apagado em 31/10/26). DTF é o único cobrado por **METRO LINEAR** (não m²). **DTF nunca teve config no app** (era 100% motor) — criei `DtfConfig` do zero e adicionei `dtf` a `PricingConfig`/`defaultConfig` (por isso não há o que remover de `productOptions.ts`). A pedido do Étto, **faixas de quantidade simplificadas** a um preço/metro por tipo (padrão = preço de venda de 1 metro que vinha da skill, custo ×2,5): **DTF Têxtil Premium (57cm) R$149,75/m**, **DTF UV Premium (38cm) R$224,75/m**. **Uber** mantido como adicional opcional de valor editável (`uberValor`, padrão R$50 = 20 de custo ×2,5); NF (9,31%) incide sobre material+uber, deslocamento é repasse sem NF. `calc_dtf`/`calc-dtf` intactos, não chamados.

**Laser** (30/07/26): `LaserManualCalculator` substitui o `LaserCalculator` (motor, apagado em 31/10/26). A pedido do Étto, **simplificado como os demais** — os recursos que só o Laser tinha (forma retangular/circular com perda de chapa, multiplicador de complexidade, LED) **foram removidos**; ficou material (botões pastel agrupados por categoria) + medidas + qtd + deslocamento, preço = área × R$/m². **Lista curada** (só os materiais dos prints do Étto — 14 de 32 ativos), preços de venda/m² reais lidos da `laser_materiais.preco_venda_m2`: Acrílico Colorido 3mm 390 · Cristal 2/3/5/8/10mm 380/430/600/980/1250 · Espelhado Dourado 2mm 590 / Prata 2mm 540 / Rosé 2mm 590 · MDF 3/6/9mm 260/380/520 · PS Cristal 2/3mm 380/490. NF 9,31%. `calc_laser`/`calc-laser` intactos, não chamados. Adicionar material = campo em config+default+settingsConfig+array `opcoes` (com `categoria`) do `LaserManualCalculator`.

**Placas** (30/07/26): a aba continua wrapper de 2 sub-tipos — **Placa PS** (`PlacaPSManualCalculator`, sem deslocamento) e **Placa ACM** (`PlacaACMManualCalculator`, com deslocamento por CEP). Preços padrão = **os preços de venda/m² reais que estavam no motor** (lidos via SQL com PAT temporário do Étto): PS `ps_placas_materiais.preco_mercado_m2` → Branco 1mm 180 / 2mm 220 / 3mm 250, Cristal 1,5mm 290 / 2mm 330 / 3mm 390; ACM via `calc_placa_acm(...,'com_adesivo',3,...)` = **R$280/m²** para qualquer espessura (o motor sempre resolve "ACM Branco Brilho 3mm" — 2/3/4/6mm todos caem em 280). Como o motor não diferencia material de ACM, semeei **Madeira 3mm também em 280** (o Étto pode subir, já que o custo da chapa madeira é bem maior — 96,72 vs 63,93). NF por **percentual único = 9,31%** (a NF do motor era ×1,0931, confirmado nos dois: 280→306,07 e 180→196,76). `PlacaPSConfig`/`PlacaACMConfig` reescritas; `calc_ps_adesivado`/`calc_placa_acm`/`calc-ps`/`calc-placa-acm` **intactos, só não são mais chamados**. Se pedir mais espessuras/materiais: campo em config+default+settingsConfig+array `opcoes` do respectivo calculator.

**Etiquetas/Rótulos** (14/08/26): passou de motor para **manual por m²** (`EtiquetasCalculator` reescrito, agora recebe `config: EtiquetasConfig`). Abandonou a matriz tamanho×lote da skill: **preço/un = área da etiqueta (largura×altura, cm) × `precoM2` (R$100/m² padrão), com piso `minPorUnidade` (R$0,25/un)** — etiquetas pequenas (ex.: 2×2cm) caem no piso. Medida e quantidade são **campos livres no topo**; as caixas de tamanho fixo (2×2…15×15) e os lotes (100/250/500/1000) são só **atalhos** que preenchem esses campos. **Sem deslocamento**. NF 9,31%. `EtiquetasConfig` (precoM2, minPorUnidade, notaFiscalPercentual) editável em Configurações > Etiquetas. `calc_etiquetas`/`calc-etiquetas` intactos, não chamados. (Antes, em 30/07, tinha virado botões+piso ainda no motor; agora é 100% local.)

**Adesivos** (mesma decisão que a Lona; wrapper de 2 sub-tipos — **"Adesivos"** `AdesivoManualCalculator` + **"Etiquetas"** `EtiquetasCalculator`, ambos manuais). NF por **percentual único** (9,31% hoje). Deslocamento como custo de repasse (sem NF), via CEP. `calc-adesivo-*` intactos, não chamados.

**Exceção dentro de Adesivos: Recorte 1 Cor e 2 Cores voltaram ao MOTOR (16/08/26)**. A pedido do Étto, os tipos **"Adesivo Recorte 1 Cor"** e **"Adesivo Recorte 2 Cores"** deixaram o preço manual e voltaram a ser precificados por `calc_adesivo_recorte` (via Edge Function `calc-adesivo-recorte`, ATIVA, v6, contrato reconferido por SQL: args `p_produto, largura_m, altura_m, p_percentual_area, p_area_m2, p_com_mascara, p_cores, p_produto_cor2, p_percentual_area_cor2, p_custo_deslocamento, p_incluir_deslocamento`; retorna `preco_final`/`preco_final_com_nota` — NF do motor ×1,0931). Implementação:
- Novo componente `AdesivoRecorteEngineCalculator.tsx` = painel do motor (material de `adesivo_recorte_materiais`, modo medida/área, aproveitamento %, máscara, 2ª cor, deslocamento por CEP). Segue o padrão novo de NF: **caixa "Emitir com nota fiscal"** (ligada por padrão; `final = incluirNota ? preco_final_com_nota : preco_final`) e **cópia limpa** (título + medida + `Valor:`). Foi adaptado do antigo `AdesivoRecorteCalculator.tsx`, apagado em 31/10/26 (está no histórico do git se precisar consultar).
- `AdesivoManualCalculator` roteia por **id**: `RECORTE_ENGINE_CORES = { recorte1Cor: 1, recorte2Cores: 2 }` → ao selecionar esses tipos, renderiza o painel do motor com `cores` fixo (o seletor de cores não aparece); os demais tipos continuam manuais. Renomear/reordenar mantém (id estável). A seleção de tipo foi subida para o topo (largura total), já que o corpo inteiro troca. Nos botões desses dois tipos aparece "cálculo pelo motor" em vez do R$/m².
- A **máscara de transferência manual** (R$30/m², adicionada 15/08/26) agora só vale para o **Refletivo** (`RECORTE_IDS = {'refletivo'}`) — a máscara do 1/2 cores é tratada pelo motor (`p_com_mascara`).
- Os dois tipos continuam em `config.adesivo.itens` (aparecem/renomeiam/reordenam em Configurações); o `price` manual deles fica ignorado.

**Listas de itens editáveis em Configurações — renomear + reordenar (15/08/26)** — feito primeiro em Adesivos e depois **replicado para Lona, Placa PS, Placa ACM, Laser e DTF** (a pedido do Étto; **por vendedor**, na config dele). Etiquetas fica de fora (é por área, sem lista de itens). Modelo comum:
- Cada seção guarda a lista em **`config.<secao>.itens: ProductVariation[]`** (id, `label`, `description?`, `price`, `category?` p/ Laser, ordem). `ProductVariation` ganhou `description?`. Os **campos planos** de cada config (`digital`/`branco1mm`/`bannerSemAcabamento`/…) **continuam só como semente**: `migrateConfig` (em `productOptions.ts`) cria `itens` a partir deles via `ITENS_BASE[secao]` **quando `itens` está ausente** (preserva preços já salvos; idempotente). Chave `itens` (não `variations`) de propósito, para não colidir com esquemas antigos.
- Cada calculadora renderiza **a partir de `config.itens`** (ordem/nome/descrição/preço; Laser agrupa por `category`); seleção por `id`, com `useEffect` que reescolhe o 1º se o id sumir.
- Em Configurações: cada `settingsConfig.<secao>` mantém só os campos não-item (NF%, e laca na Lona / uber no DTF); a lista é o `CustomVariationsManager` via **`LIST_MANAGERS.<secao>`** (`ConfigSection.tsx`), com `showDescription`+`showReorder` (e `showCategory` no Laser). O manager tem **campo Descrição** e **setas ↑/↓** (reordenar), além de add/editar/renomear/excluir/preço. Salva na config do usuário (Supabase).
- **Casos especiais**: DTF é por metro linear e o **mínimo de impressão do UV (35cm)** fica num mapa por id no `DtfManualCalculator` (`MIN_METROS`), não editável na lista — renomear mantém (id estável); tipo novo/reincluído fica sem mínimo. Laser usa `category` (agrupa na UI). Lona mantém laca (checkbox, campo plano `lacaProtecaoM2`).
- **Abrangência**: hoje é **por vendedor** (config do usuário). Para "igual para todos" seria uma config global (mudança maior, não feita).
- Adicionar nova seção = `itens?` na config + entrada em `ITENS_BASE` + calculator lendo `config.itens` + `LIST_MANAGERS.<secao>` + tirar os campos de item do `settingsConfig`.

**Fachada — ordem e layout dos tipos (30/10/26)**: a pedido do Étto a lista abre com **Lona Cantoneira, Lona Ilhós e depois o resto** (`FACHADA_BASE` em `productOptions.ts`). Como `migrateConfig` só semeia `itens` quando está **ausente**, mudar a semente não alcançaria quem já salvou — por isso existe `reordenarFachadaIntocada()`, que aplica a ordem nova **só se a lista salva estiver exatamente na ordem antiga** (`ORDEM_FACHADA_ANTIGA`). Se o vendedor reordenou à mão, ou adicionou/removeu tipo, a lista dele **fica como está** — reordenar seria desfazer uma escolha dele. Coberto por `.playwright/teste-ordem-fachada.mjs` nos 4 casos (intocada / reordenada à mão / tipo removido / config nova).
- **Layout dos tipos reescrito seguindo o `reference-ui/orbynadmin`** (padrão do `checkout/page.tsx`: rótulo + descrição à esquerda, **preço fixado à direita com `tabular-nums`**). Antes era grid de 2 colunas com o preço no fim da descrição (`"Estrutura em metalon + ACM · R$ 450,00/m²"`) — o número que o vendedor compara entre 7 tipos ficava no fim de uma frase, em 12px e 70% de opacidade. Agora é **uma coluna** e os preços formam uma coluna alinhada que se lê de cima a baixo. O **mínimo de cada tipo** passou a aparecer no chip e na composição do orçamento: o dado já existia (`minPrice`) mas só aparecia depois de aplicado. Nenhum componente novo — continua `OptionChip`/`Input`/`Button`, dentro do CALCULATOR PAGE de `PAGE_PATTERNS.md`.

**Fachada (21/09/26)**: passou a **preço MANUAL por m²** (`FachadaManualCalculator`, recebe `config.fachada`), editável em Configurações > Fachada (lista `itens`, com renomear/reordenar/descrição **e valor mínimo por item** via `showMinPrice`). Preço = `max(área × R$/m², minPrice do item)` (mínimo incide no valor sem nota, como no motor) × NF `ALIQUOTA_NF` 9,35% + deslocamento por CEP (repasse sem NF); caixa de NF + cópia limpa como nos demais manuais. Sementes = valores do motor lidos por SQL: ACM Simples 450, Recortes/dobras **500 (aproximação — no motor era custeio real, não-linear: 322–591/m² conforme a área, sem R$/m² fixo)**, Letra PVC 1050, Letra iluminada 1400 (mín. R$500); Lona Cantoneira 250, Ilhós 250, Iluminada/backlight 600 (mín. R$300). Perdeu-se a "composição" (chapas/metalon/ilhós) que o motor mostrava. `FachadaConfig` reescrita (campos antigos `lona/acm122/acm150/cantoneira/estruturaMetalica` saíram do tipo; dados velhos salvos são inofensivos). `calc-fachada` fica na skill, sem uso; o `FachadaCalculator.tsx` (motor) foi apagado em 31/10/26. ACM3D continua no motor.

**Lona:**
- **Schema** (`src/types/pricing.ts`): `LonaConfig` reescrita para 4 acabamentos fixos + laca + NF %: `bannerSemAcabamento` (100), `reforcoIlhos` (130), `lonaGrande` (150), `lonaTranslucida` (130), `lacaProtecaoM2` (30, adicional opcional por m²), `notaFiscalPercentual` (20). Defaults da planilha do Étto; ele ajusta em Configurações.
- **Cálculo** (`LonaCalculator.tsx`, agora recebe `config: LonaConfig` via `Index.tsx`): `semNota = (precoM² + laca?×lacaM²) × área × qtd + deslocamento`; `comNota = produto × (1 + NF%/100) + deslocamento`. Escolha entre **percentual único de NF** (não valor por linha) e **laca por m²** foi decisão explícita do usuário. O **deslocamento é somado como custo de repasse (sem incidir NF)** e continua vindo do fluxo por CEP (`useDeslocamentoCep`/`DeslocamentoField`) — "mantenha o deslocamento como está".
- **Configurações**: `settingsConfig.ts` ganhou a seção `lona`; `SettingsPanel.tsx` mostra o grupo "Produtos" → Lona (default ao abrir). `lona.notaFiscalPercentual` foi ensinado como campo de porcentagem em `ConfigSection.tsx` e `configUtils.ts` (senão viraria moeda).
- **`productOptions.ts`**: `lona` removida de `OptionListSection`/`SECTION_OPTIONS` (não é mais lista CRUD semeada; são 4 campos fixos editáveis). Configs salvas antigas com `lona.variations`/chaves velhas não quebram (deep-merge preserva; calculadora lê só as chaves novas, que vêm do default).
- **Skill intacta**: `calc-lona`/`calc_lona` **não foram tocadas**, só deixaram de ser chamadas (mesmo padrão do GIV). Reverter = repassar preço da skill de novo.
- Se o Étto pedir mais acabamentos de Lona, é adicionar campo em `LonaConfig`+`defaultConfig`+`settingsConfig`+array `opcoes` do `LonaCalculator` (4 lugares) — não é lista dinâmica.

## Estado atual (2026-07-27)
**Migração de deslocamento concluída no app** (skill já tinha mudado o contrato — ver gotcha 1b): as 12 Edge Functions afetadas (`calc-adesivo-impresso`, `calc-adesivo-recorte`, `calc-cavaletes`, `calc-dtf`, `calc-etiquetas`, `calc-fachada`, `calc-giv`, `calc-laser`, `calc-lona`, `calc-luminoso`, `calc-placa-acm`, `calc-vidro`) foram atualizadas e **deployadas** (Management API, já que o MCP Supabase estava fora do ar) pra usar `p_custo_deslocamento`/`p_incluir_deslocamento` em vez de `p_cidade`. Cada calculadora trocou o dropdown de cidade por um checkbox "Incluir deslocamento" (off por padrão) + input de valor manual em R$. `tsc --noEmit` e `vite build` limpos, commitado e pushado (`c52d6c4`).

**Deslocamento por CEP implementado (27/07/26)**: em vez de esperar o Devin, o próprio app passou a fazer a integração CEP→km→R$. Nova Edge Function **`calc-deslocamento-cep`** (`supabase/functions/calc-deslocamento-cep/index.ts`), deployada e ao vivo:
- **Request**: `{ cep_destino, tempo_instalacao_horas?, qtd_funcionarios? }`.
- Lê o CEP de origem da loja em `select cep_origem_loja from calc_deslocamento where ativo=true limit 1` (hoje `12321-150`, Jacareí).
- **Geocodificação via Nominatim (OpenStreetMap)**, não OpenRouteService: em teste real o geocoder da ORS (Pelias) **errou a cidade** para endereços de Jacareí (devolveu Conchal/Avaré, a centenas de km) — usar Pelias/ORS para geocode é uma armadilha conhecida agora. Nominatim com fallback logradouro+bairro → bairro → cidade deu resultado correto; usa `User-Agent` próprio e sem key.
- **Distância/rota via OpenRouteService** (`driving-car`), key do usuário guardada como secret `ORS_API_KEY` (Supabase, `supabase secrets set` via Management API — nunca no código).
- Chama `calc_deslocamento(p_distancia_km, p_tempo_instalacao_horas, p_qtd_funcionarios, p_cidade_destino)` — **retorno real** (confirmado por SQL): `TABLE(trecho, distancia_ida_km, distancia_total_km, taxa_km_aplicada, custo_km, velocidade_media_kmh, tempo_viagem_horas, horas_excedentes, qtd_funcionarios, custo_mao_obra_excedente, tempo_total_horas, custo_alimentacao, custo_calculado_km, cidade_destino_informada, piso_cidade_aplicado, custo_deslocamento_total, alerta)`. Note: **`custo_deslocamento_total`**, não `custo_deslocamento`; a função já dobra a distância internamente para ida+volta — o app manda só a distância de ida.
- Testado ponta a ponta: Jacareí→Jacareí (~4,86km) → R$8,18; Jacareí→Av. Paulista/SP (~82,77km) → trecho "estrada", R$133,54 com hora extra de mão de obra. CEP inexistente → 400 com mensagem clara.

**Piso mínimo por cidade (27/07/26, adicionado pela skill depois do deploy inicial)**: nova tabela `deslocamento_minimos_cidade` (`cidade`, `valor_minimo`, `ativo`) — hoje Jacareí R$80, São José dos Campos R$150. `calc_deslocamento` ganhou o parâmetro `p_cidade_destino text DEFAULT NULL` (mesma função, sem overload — não ambíguo) que, se informado, aplica esse piso quando o cálculo por km fica abaixo dele. **Bug real encontrado e corrigido**: o primeiro deploy de `calc-deslocamento-cep` não passava `p_cidade_destino`, então cobrava só o km puro e ignorava o piso (Jacareí saía R$6,83 em vez de R$80). Corrigido passando `enderecoDestino.localidade` (já resolvido via ViaCEP) como `p_cidade_destino`. O piso aplicado (se houver) aparece pro vendedor no `DeslocamentoField` ("piso mínimo de R$X aplicado para <cidade>"). **Lição**: sempre que a skill mexer num parâmetro de função já em uso, reconferir via SQL antes de assumir que o código antigo continua correto — não é só na primeira integração que isso quebra.

**Lado do app**: hook `src/hooks/useDeslocamentoCep.ts` (debounce 600ms, chama `calc-deslocamento-cep` quando o CEP tem 8 dígitos) + componente `src/components/calculators/DeslocamentoField.tsx` (checkbox "Incluir deslocamento" opt-in + campo de CEP + tempo estimado de instalação + valor em R$ pré-preenchido, mas **ainda editável** pelo vendedor) — compartilhados pelas 12 calculadoras (evita duplicar a lógica 12×). Cada calculadora só faz `const deslocamento = useDeslocamentoCep()` e usa `deslocamento.custoDeslocamento`/`incluirDeslocamento` onde antes usava o state local.

`calc_letra_caixa` e `calc_ps_adesivado` não foram tocadas (ainda usam `p_cidade`, que é vestigial nelas — nunca dependeram de `deslocamento_cidades` de fato) — não têm o campo de CEP.

**Bug real encontrado e corrigido: Placa ACM ficou sem preço nenhum depois de uma melhoria da skill (28/07/26)**. A skill renomeou as colunas de retorno de `calc_placa_acm` (`preco_sem_nota_60`/`preco_com_nota_60`/`custo_total` → `preco_final`/`preco_com_nota`/`custo_total_motor2`, + campo novo `motor_usado`) e trocou o default de `p_acabamento` pra `'com_adesivo'`. A Edge Function `calc-placa-acm` continuava mandando `p_acabamento:"sem_impressao"` e o componente continuava lendo os nomes antigos — a chamada RPC nunca dava erro (por isso passou despercebido), só que os campos lidos pelo app não existiam mais na resposta, então a aba nunca mostrava preço nenhum, silenciosamente, pra qualquer entrada. Corrigido: `p_acabamento:"com_adesivo"` (a skill confirmou via `alerta` que `"sem_impressao"` é destinado a fachada, não placa avulsa — o preço passou de custo+margem/motor 2 pra preço de mercado/motor 1, quase dobrando: R$319→R$560 pra 2m² de 3mm) e o então `PlacaACMCalculator.tsx` atualizado pros nomes de campo atuais (componente apagado depois, em 31/10/26). **Lição reforçada**: uma chamada RPC sem erro não significa que o resultado está sendo lido corretamente — sempre testar o valor final exibido, não só o status HTTP.

**Materiais novos de Adesivo confirmados na skill (27/07/26) — sem necessidade de mudança no app**: os 5 itens pedidos (Corte Especial R$100/m², Imantado R$350/m², Refletivo R$300/m², Adesivo Jateado R$150/m², Adesivo Blackout R$120/m²) estão ativos e testados via SQL direto:
- `corte_especial`, `imantado`, `blackout` → tabela `adesivo_impresso_opcoes` (consumidos por `calc_adesivo_impresso`).
- `Refletivo Shop Vinil 1,22m`, `Jateado Shop Vinil 1,22m` → tabela `adesivo_recorte_materiais`, campo `preco_mercado_m2` (consumidos por `calc_adesivo_recorte`, `motor_usado: "mercado (motor 1)"`).
- Ambas Edge Functions (`calc-adesivo-impresso`, `calc-adesivo-recorte`) já servem essas listas **dinamicamente** via `action:'meta'`/`'materiais'` (SELECT `WHERE ativo=true`) e os componentes React já renderizam o dropdown a partir dessa resposta — **por isso nenhum código precisou mudar**, a skill alimenta o app automaticamente.
- **Nota**: "Adesivo Perfurado" existe (R$150/m², decisão final do Étto "sem distinção de tier" registrada na observação da linha) mas não há um item separado "Microperfurado" — se isso ainda for necessário como produto distinto, precisa ser pedido de novo à skill.

**Bug real encontrado e corrigido: Lona tinha acabamentos fixos no código, ignorando o que já existia na skill (28/07/26)**. `lona_opcoes` já tinha 4 linhas ativas (`sem_acabamento`, `reforcada_ilhos`, `440g_externa`, `backlight` — este último é a lona translúcida, "para luminosos/fundos iluminados") e `calc-lona` já servia todas via `action:'meta'`, mas `LonaCalculator.tsx` tinha um array `TIPOS` hardcoded com só as 2 primeiras — os outros 2 acabamentos existiam e tinham preço, só não apareciam pro vendedor. Corrigido renderizando os botões de acabamento dinamicamente a partir da resposta da Edge Function (mesmo padrão do Adesivo Impresso). Zero mudança na skill.

Sem pendências de bug conhecidas além da integração de rota acima.

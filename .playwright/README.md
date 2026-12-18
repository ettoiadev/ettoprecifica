# Verificação no navegador

Esta pasta é a rede de proteção do sistema. Ela existe porque **quase nenhum
defeito importante deste projeto foi pego pelo compilador**: preço que some,
peça que não entra no encaixe, campo sem rótulo, caixa que não alterna, chip
com o dobro da largura — todos apareceram medindo no navegador.

## Como rodar

```bash
npm test          # suíte rápida (~2 min)
npm run test:tudo # inclui os testes de encaixe, que levam minutos
```

O runner (`executar.mjs`) sobe o `vite` sozinho se ele não estiver de pé, roda
cada teste num processo próprio e **sai com código ≠ 0 se algum reprovar**.
Para rodar um só:

```bash
node .playwright/teste-folgas.mjs
node .playwright/executar.mjs --só=encaixe
```

## Por que `dev-preview.html`

As calculadoras são renderizadas **sem login** em `/dev-preview.html?tab=lona`.
Sem isso, todo teste teria que autenticar no Supabase. O arquivo não entra no
build de produção (o `vite build` gera só `index.html`).

É preciso um `.env.local` com as credenciais públicas do `.env.example`.

## O que cada teste protege

| arquivo | o que reprova |
|---|---|
| `smoke-todas-abas.mjs` | aba que quebra ao abrir, em qualquer uma das 11 |
| `auditoria-ui.mjs` | campo sem nome acessível; `<label>` apontando para nada |
| `verifica-chips.mjs` | preço na tela ≠ área × preço do chip × NF |
| `larguras-chips.mjs` | lista de produto fora do padrão de largura das outras |
| `teste-clique-caixa.mjs` | caixa que não alterna ao clicar no texto |
| `shot-adesivos-ordem.mjs` | ordem e largura dos blocos da aba Adesivos |
| `teste-dxf.mjs` | parser de DXF: área lida ≠ área exata da figura |
| `teste-ordem-fachada.mjs` | reordenar a lista mexendo na escolha do vendedor |
| `teste-toldo.mjs` | contas de solda, viseira e laterais do toldo |
| `teste-celular.mjs` | rolagem de lado e campo estreito em 390/768/1440px |
| `teste-parcelamento.mjs` | repasse de taxa virando soma por cima |
| `teste-letra-caixa-preco.mjs` | tabela em branco virando R$ 0,00 em vez de recusar |
| `teste-pintura-letra-caixa.mjs` | pintura somada antes do piso (tinta de graça) |
| `teste-laser-adesivo.mjs` | adesivo de verso fora do preço ou fora da NF |
| `teste-laser-minimo.mjs` | pedido mínimo do Laser virando preço por peça, ou incidindo depois da NF |
| `teste-grafica-faixas.mjs` | faixa de quantidade errada no limite, A0 voltando a lista, ou faixa onde nao deve ter |
| `teste-grafica.mjs` | folha e m² se misturarem, dobra técnica em formato que não a tem, limite de 0,61 m da impressora |
| `teste-menu-estruturas.mjs` | produto sumir ao agrupar abas, menu voltar a estourar, sombra de rolagem mentir |
| `teste-dificuldade-recorte.mjs` | dificuldade virar R$ 0,00, não escalar com a quantidade, "simples" cobrar algo (sem navegador) |
| `teste-dificuldade-ui.mjs` | caixa de dificuldade em adesivo impresso, bancada entrar depois da NF, resíduo ao trocar de tipo |
| `teste-paleta.mjs` | paleta Ctrl+K: ordenação em 26 destinos (sem navegador) **e** na tela — digitar o nome tem que abrir aquela aba |
| `teste-layout.mjs` | chrome fixo e dentro do teto de altura, preço visível depois de rolar, painel solto no celular, fonte local |
| `teste-numero-ptbr.mjs` | separador decimal pt-BR: varre as 9 abas com medida preenchida **e** lê a cópia para o cliente da área de transferência |
| `teste-cotacao-copia.mjs` | cópia do carrinho vazar o desconto sem nota, total ≠ soma dos itens, id de parcelas repetido na página |
| `teste-adesivos-painel.mjs` | painel “Orçamento” da aba Adesivos sair do alto da direita, lista de tipos voltar à largura cheia, seletor sumir no modo motor |
| `teste-aliquota-nf.mjs` | alíquota de NF editada em Configurações não chegar no preço, resíduo de 9,31% virando a alíquota viva, abas do motor passando a anunciar a alíquota da tela |
| `teste-perguntas-adesivo.mjs` | preço de adesivo sair sem as perguntas respondidas, laminação virando adicional em vez de trocar o tipo, instalação multiplicando pela quantidade ou entrando depois da NF, janela reabrindo a cada clique |
| `teste-folgas.mjs` | folga real entre peças/borda menor que a pedida |
| `teste-sobreposicao.mjs` | peça em cima de peça (preço menor que o real) |
| `teste-encaixe-ui.mjs` | fluxo de arquivo → encaixe → preço, ponta a ponta |
| `teste-paralelo.mjs` | encaixe em paralelo ≠ encaixe em série |
| `teste-cache-nfp.mjs` | cache de NFP alterando a área cobrada |

## Fixtures

`fixtures/` tem os arquivos de prova, **feitos à mão de propósito** para forçar
os casos difíceis:

- `letreiro.svg` — grupo com `transform`, letra com vazado em subpath relativo
  e traço aberto que deve ser descartado.
- `frase-13-formas.svg` — 36 peças em 13 formas distintas, que é o caso que
  realmente pesa no encaixe (letras repetidas não custam, letras diferentes
  sim). Gerado por `fixtures/gera-letreiro13.mjs`.
- `pecas.dxf` — bulge de 90°, arruela (furo), triângulo em 3 `LINE` soltas
  (testa a costura por pontas) e bloco via `INSERT`. Cada figura tem **área
  exata conhecida**, conferida por `teste-dxf.mjs`. Gerado por
  `fixtures/gera-dxf.mjs`.

**Área esperada de curva é a do polígono achatado, não a da curva exata.**
Achatar com tolerância de 0,8mm corta para dentro de propósito: um círculo de
r=40 em 16 lados dá 4898 mm², não os 5026 do círculo. Conferir contra a curva
exata reprovaria o parser por fazer exatamente o que deve.

## Ao escrever um teste novo

1. **Saia com `process.exit(1)` quando reprovar.** Imprimir "FALHOU" e sair 0
   faz o runner dar tudo verde — já aconteceu aqui.
2. **Meça o número, não a aparência.** Captura de tela não reprova nada.
3. **Confira que o teste sabe falhar**: quebre o código de propósito uma vez e
   veja o teste reprovar. Um teste que compara `null` com `null` passa sempre —
   também já aconteceu aqui, no `teste-cache-nfp`.

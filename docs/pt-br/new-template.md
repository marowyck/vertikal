# Criar um template

Um template é uma pasta. Coloque-a em `templates/` e a API, o worker, o playground e este guia a encontram na próxima vez que iniciarem.

```text
templates/quote/
  index.ts          nome, campos, arquivos e cenas
  example.json      dados que funcionam, conferidos ao iniciar
  scenes.ts         desenha cada quadro
  examples.ts       opcional: o exemplo em outros idiomas
  translations.ts   opcional: nomes e notas dos campos em outros idiomas
```

Este é um completo. Mostra uma frase por cinco segundos, nos três formatos.

## Os campos

Os campos são um esquema Zod. Ele confere os pedidos, preenche a referência e monta o formulário do playground. Os textos de `describe` aparecem em todos.

```ts file=examples/templates/quote/index.ts
```

```json file=examples/templates/quote/example.json
```

`media` lista as fotos e a música que devem ser baixadas, tiradas dos dados. Este não tem nenhuma. Limite sempre o tamanho dos textos: é o que garante que eles cabem.

Outras duas funções são opcionais. `brand` diz quais campos uma [marca salva](media) preenche, e `title` dá o nome de cada vídeo no painel:

```ts
brand: ({ primaryColor }) => ({ primaryColor }),
title: ({ quote }) => quote,
```

## As cenas

Uma cena é uma função que desenha um quadro em um canvas.

```ts file=examples/templates/quote/scenes.ts
```

O kit em `src/modules/rendering/kit` resolve o que todo template precisa:

| Função | O que faz |
| --- | --- |
| `layoutOf` | Tamanho, área segura e escala do formato |
| `createTheme` | Cores legíveis a partir da cor do cliente |
| `fitText` | Quebra linhas e reduz o tamanho até o texto caber |
| `sequence` | Põe as cenas em ordem, com transições |
| `drawLogo`, `drawButton`, `drawIcon` | Desenham logo, botão e ícone |

## Uma regra

**Um quadro depende só dos dados e do seu número.** Sem relógio, sem sorteio, sem rede. É isso que faz o mesmo pedido gerar sempre o mesmo vídeo.

## Veja o resultado

Sem API nem fila:

```sh
docker build --target dev -f docker/Dockerfile -t vertikal-dev .
sh docker/dev.sh "node src/entrypoints/render-cli.ts --template quote --out out/quote.mp4"
sh docker/dev.sh "node scripts/review-sheet.ts quote out/quote.jpg --safe"
```

O segundo comando gera o vídeo. O terceiro põe todas as cenas nos três formatos em uma imagem, com a área segura contornada.

Teste textos curtos e longos, cores claras e escuras, fotos em pé e deitadas. Depois rode `npm run build:sdk`, para a biblioteca JavaScript conhecer os campos novos.

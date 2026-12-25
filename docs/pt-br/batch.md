# Da planilha aos vídeos

Sem código, use o [painel](panel): ele lê Excel e CSV, mostra os problemas em cada célula e baixa tudo em um ZIP. Esta página trata da API.

Um pedido gera até 100 vídeos. Cada linha da sua planilha vira um.

```http
POST /v1/videos/batch
```

```json
{
  "videos": [
    {
      "template": "product-offer",
      "data": {
        "productName": "Smash duplo com fritas", "price": 39.9,
        "photos": ["https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1800&fm=jpg"],
        "callToAction": "Peça agora", "contact": "brasa.example", "primaryColor": "#F2A413"
      }
    },
    {
      "template": "product-offer",
      "format": "1:1",
      "data": {
        "productName": "Cheeseburger com anéis de cebola", "price": 44.9,
        "photos": ["https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=1800&fm=jpg"],
        "callToAction": "Peça agora", "contact": "brasa.example", "primaryColor": "#F2A413"
      }
    }
  ]
}
```

Você pode misturar templates e formatos. A resposta traz um `id` por item, na mesma ordem.

## Tudo ou nada

Se um item estiver errado, nenhum vídeo é gerado e nada é contado. O erro aponta cada problema com a posição:

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Some fields are invalid",
    "fields": [{ "path": "videos.1.data.price", "message": "Invalid input: expected number, received string" }]
  }
}
```

Vale o mesmo para o limite do mês: se o lote não couber nele, a resposta é `402` e nenhum vídeo é gerado.

## Leia um arquivo CSV

Este script só precisa do Node, sem instalar nada. Ele lê um CSV com cabeçalho, monta uma oferta por linha e envia de cem em cem.

```js file=examples/batch-from-csv.mjs
```

O arquivo que ele espera:

```csv file=examples/offers.csv
```

Excel e Google Planilhas exportam esse formato. No Excel em português, o CSV costuma sair com ponto e vírgula e vírgula decimal: exporte pelo Google Planilhas ou troque o separador no script. Para outras colunas ou outro template, mude só o trecho que monta `videos`.

## Saiba quando terminam

Dê a cada item um `webhookUrl` e receba [uma mensagem por vídeo](webhooks), ou percorra a [lista](manage).

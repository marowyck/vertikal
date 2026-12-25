# Seu primeiro vídeo

Envie um pedido com seu texto, suas fotos e sua cor. Segundos depois você tem um MP4 para Reels, TikTok, Shorts ou feed.

Esta página leva você do zero ao vídeo pronto. Você precisa do endereço de um Vertikal no ar e de uma chave de API. Se ainda não tem, [instale no seu computador](install) primeiro.

Os exemplos usam `http://localhost:3400`, o endereço de uma instalação local.

```bash
export VERTIKAL_KEY=vk_test_...
```

## 1. Peça o vídeo

```bash
curl -X POST http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template": "product-offer",
    "data": {
      "productName": "Smash duplo com fritas",
      "price": 39.9,
      "originalPrice": 54.9,
      "photos": ["https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1800&fm=jpg"],
      "callToAction": "Peça agora",
      "contact": "brasa.example",
      "primaryColor": "#F2A413"
    }
  }'
```

> No Windows, o `curl` pode estragar os acentos digitados na linha de comando. Salve o JSON em um arquivo e envie com `-d @pedido.json`.

A resposta vem na hora, com status `202`. O vídeo já está na fila.

```json
{
  "id": "5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11",
  "template": "product-offer",
  "format": "9:16",
  "status": "queued",
  "test": true,
  "createdAt": "2027-03-10T12:00:00.000Z"
}
```

## 2. Pergunte se está pronto

Use o `id` que você recebeu.

```bash
curl http://localhost:3400/v1/videos/VIDEO_ID -H "Authorization: Bearer $VERTIKAL_KEY"
```

O `status` vai de `queued` (na fila) para `rendering` (em produção), com `progress` de 0 a 100, e termina em `ready` (pronto) ou `failed` (falhou). Perguntar a cada dois segundos é suficiente. Para ser avisado em vez de perguntar, use um [webhook](webhooks).

## 3. Baixe

Com o vídeo pronto, a resposta traz dois links:

- `url`: o MP4.
- `posterUrl`: uma capa em JPEG, do tamanho do vídeo.

[![O vídeo que este pedido gera](../../web/assets/media/pt-br-product-offer.webp)](../../web/assets/media/pt-br-product-offer.mp4)

Os dois param de funcionar em `urlExpiresAt`, por padrão uma hora depois. Pergunte de novo e você recebe links novos, ou guarde os arquivos do seu lado.

## E agora?

- Escolha um [template](templates): imóvel, produto, evento, vaga ou qualquer assunto.
- Escolha o [formato](formats) de acordo com o lugar onde vai publicar.
- [Veja as cenas](preview) antes de gerar o vídeo.
- Gere [cem de uma vez](batch) a partir de uma planilha.
- Use a [biblioteca JavaScript](javascript) em vez de escrever as chamadas.
- Consulte todos os campos na [referência interativa](api), em inglês.

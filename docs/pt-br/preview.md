# Prévia

Veja cada cena como imagem antes de gerar o vídeo. A prévia responde no próprio pedido, não gasta o limite do mês e não guarda nada.

![Cena 1](../../web/assets/docs/pt-br/job-opening-45-1.webp) ![Cena 2](../../web/assets/docs/pt-br/job-opening-45-2.webp) ![Cena 3](../../web/assets/docs/pt-br/job-opening-45-3.webp) ![Cena 4](../../web/assets/docs/pt-br/job-opening-45-4.webp)

```bash
curl -X POST http://localhost:3400/v1/previews \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template": "job-opening",
    "format": "4:5",
    "data": {
      "role": "Confeiteiro ou confeiteira",
      "company": "Padaria Rosa",
      "location": "Curitiba",
      "workModel": "onsite",
      "callToAction": "Envie seu currículo",
      "contact": "vagas@rosa.example",
      "primaryColor": "#2B4C7E"
    }
  }'
```

```json
{
  "template": "job-opening",
  "format": "4:5",
  "test": true,
  "durationSeconds": 8.47,
  "images": [
    { "scene": "role", "second": 2.13, "image": "data:image/jpeg;base64,..." }
  ]
}
```

- `images` tem uma imagem por cena, com 540 pixels de largura. O valor de `image` vai direto no `src` de um `<img>`.
- `second` é o momento do vídeo que a imagem mostra.
- `durationSeconds` é quanto tempo o vídeo teria.

O corpo é o mesmo de `POST /v1/videos`, sem `webhookUrl`. Campos e arquivos passam pelas mesmas verificações, então a prévia também diz se o pedido está certo.

## Quando usar

- Para mostrar o resultado a quem ainda está preenchendo um formulário.
- Para conferir textos muito curtos ou longos antes de um lote grande.

Cada chave pode pedir 20 prévias por minuto, a menos que a instalação defina outro número. Se nenhum worker responder a tempo, você recebe `503` com o código `preview_unavailable`: tente de novo em instantes.

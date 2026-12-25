# Webhooks

Coloque um `webhookUrl` no pedido e o Vertikal chama você quando o vídeo fica pronto ou falha. Não é preciso ficar perguntando.

```json
{
  "template": "story",
  "webhookUrl": "https://example.com/hooks/vertikal",
  "data": {
    "slides": [{ "title": "Primeira" }, { "title": "Segunda" }, { "title": "Terceira" }],
    "primaryColor": "#C8553D"
  }
}
```

O endereço precisa ser público e usar `https`. Redirecionamentos não são seguidos.

## O que chega

Um `POST` com este corpo:

```json
{
  "id": "b0c9d7f2-3f0e-4c8e-8a53-6d8b8f6c1c55",
  "event": "video.ready",
  "createdAt": "2027-03-10T12:00:11.000Z",
  "data": {
    "id": "5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11",
    "template": "story",
    "format": "9:16",
    "status": "ready",
    "test": false,
    "error": null
  }
}
```

`event` é `video.ready` ou `video.failed`. A mensagem não traz link de download: consulte o vídeo com `GET /v1/videos/:id` quando precisar, e o link virá novo.

## Confira a assinatura

Qualquer pessoa pode mandar um `POST` para o seu endereço. O cabeçalho `Vertikal-Signature` prova quem enviou:

```http
Vertikal-Signature: t=1804680011,v1=5257a869e7ec...
```

`v1` é o HMAC-SHA256 de `t`, um ponto e o corpo exatamente como chegou, feito com o segredo de webhook que você recebeu junto com o id do cliente. Calcule sobre o corpo bruto, antes de interpretar o JSON, e recuse mensagens com mais de cinco minutos.

### Node

```js file=examples/webhook.mjs
```

### Python

```python file=examples/webhook.py
```

### PHP

```php file=examples/webhook.php
```

Com a [biblioteca JavaScript](javascript), `verifyWebhook` faz tudo isso.

## Responda rápido

Qualquer `2xx` em até 10 segundos conta como recebido. Deixe o trabalho demorado, como baixar o vídeo, para depois da resposta.

Se o seu servidor não responder, há mais sete tentativas, depois de 30 segundos, 2 minutos, 10 minutos, 1 hora, 3 horas, 8 horas e 24 horas. A mesma mensagem pode chegar duas vezes: guarde o `id` e ignore as repetidas.

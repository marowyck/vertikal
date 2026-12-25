# Repetir sem duplicar

A conexão caiu antes da resposta. O vídeo foi gerado? Envie um `Idempotency-Key` e você não precisa saber: repita o pedido quantas vezes quiser e só um vídeo é gerado.

```bash
curl -X POST http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: pedido-4821" \
  -d '{
    "template": "story",
    "data": {
      "slides": [{ "title": "Primeira" }, { "title": "Segunda" }, { "title": "Terceira" }],
      "primaryColor": "#C8553D"
    }
  }'
```

Repetir devolve a primeira resposta, com o mesmo `id`.

## Regras

- A chave é qualquer texto que você escolher, como o número do pedido.
- Ela é lembrada por 24 horas e vale só para o seu cliente.
- A mesma chave com um pedido diferente é recusada com `409` e o código `idempotency_conflict`. Em geral, dois pedidos ganharam o mesmo número.
- Vale também para lotes: uma chave para o lote inteiro.

## O que repetir

Repita depois de um problema de conexão, de um `429` ou de um `5xx`. Depois de um `429`, espere os segundos indicados em `Retry-After`. Qualquer outro `4xx` vai falhar de novo enquanto o pedido não mudar.

A [biblioteca JavaScript](javascript) faz isso por você.

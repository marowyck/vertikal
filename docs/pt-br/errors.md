# Erros

Toda recusa tem o mesmo formato. O `code` é estável e feito para o seu programa. A `message`, em inglês, é feita para pessoas.

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Some fields are invalid",
    "fields": [{ "path": "data.photos.0", "message": "Address is not allowed" }]
  }
}
```

`fields` aparece quando o problema está nos dados e lista todos de uma vez, com o caminho de cada campo.

## Quando o pedido é recusado

| Status | Código | O que fazer |
| --- | --- | --- |
| 400 | `invalid_request` | O corpo não é um JSON válido |
| 401 | `unauthorized` | Confira a chave: ausente, errada ou revogada |
| 402 | `monthly_limit_reached` | O pedido não cabe no mês. Nada foi gerado |
| 403 | `account_suspended` | O operador do serviço suspendeu a conta. Fale com ele |
| 404 | `not_found` | Não existe ou não é seu |
| 409 | `idempotency_conflict` | Esse `Idempotency-Key` já foi usado com outro pedido |
| 409 | `video_rendering` | Não dá para apagar o vídeo enquanto ele é gerado |
| 409 | `file_in_use` | Uma marca ou um vídeo na fila precisa deste arquivo |
| 409 | `too_many_brands` | Apague uma marca antes de criar outra |
| 413 | `invalid_request` | O corpo ou o arquivo é grande demais |
| 422 | `validation_failed` | Corrija o que está em `fields` |
| 422 | `media_invalid` | O arquivo enviado não é imagem ou som aceito |
| 429 | `rate_limited` | Espere os segundos de `Retry-After` |
| 500 | `internal_error` | O problema é do nosso lado. Tente de novo |
| 503 | `preview_unavailable` | Nenhum worker livre para a prévia. Tente de novo |
| 507 | `storage_full` | Apague arquivos para abrir espaço |

## Quando o vídeo falha

O pedido estava certo, mas não deu para gerar o vídeo. O `status` vira `failed`, `error` diz o motivo e o vídeo volta para o seu limite do mês.

| Código | Significado | Vale tentar de novo? |
| --- | --- | --- |
| `media_unavailable` | Um arquivo não pôde ser baixado | Sim, quando o endereço responder |
| `media_invalid` | Um arquivo não é imagem ou som aceito | Só com outro arquivo |
| `media_blocked` | Um endereço leva a uma rede privada | Só com outro endereço |
| `render_timeout` | Demorou demais | Sim |
| `render_failed` | Algo deu errado ao desenhar | Sim. Se repetir, informe o `id` |

Problemas que podem passar sozinhos já são tentados de novo antes de o vídeo falhar.

Na prévia, os erros de arquivo vêm na própria resposta, com status `422`.

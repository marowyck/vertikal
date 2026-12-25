# Listar e apagar

## Liste seus vídeos

```bash
curl "http://localhost:3400/v1/videos?status=ready&limit=50" -H "Authorization: Bearer $VERTIKAL_KEY"
```

Os mais novos vêm primeiro. Todos os filtros são opcionais:

| Filtro | Aceita |
| --- | --- |
| `status` | `queued`, `rendering`, `ready` ou `failed` |
| `template` | O id de um template |
| `limit` | De 1 a 100, padrão 20 |
| `cursor` | O `nextCursor` da página anterior |

A resposta traz `videos` e `nextCursor`. Enquanto `nextCursor` não for `null`, há mais: envie o valor em `cursor`, com os mesmos filtros. Vídeos novos não deslocam as páginas, então nada se repete nem fica de fora.

## Apague um vídeo

```bash
curl -X DELETE http://localhost:3400/v1/videos/VIDEO_ID -H "Authorization: Bearer $VERTIKAL_KEY"
```

`204` significa que ele não existe mais: nem o MP4, nem a capa, nem os dados que você enviou. Não dá para desfazer.

| Status do vídeo | O que acontece |
| --- | --- |
| `queued` | É cancelado e não conta no mês |
| `rendering` | Recusado com `409`. Tente de novo quando terminar |
| `ready` ou `failed` | Arquivos e dados são apagados. O vídeo pronto continua contando, porque foi gerado |

## Os vídeos expiram

Arquivos e dados enviados são apagados 30 dias depois que o vídeo termina, a menos que a instalação defina outro prazo. A partir daí o vídeo continua na lista, com `erasedAt` preenchido e sem links. Baixe o que quiser guardar.

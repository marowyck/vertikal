# Fotos e música

Envie um endereço ou um arquivo. Todo campo que aceita um endereço também aceita um arquivo já enviado.

## Envie um arquivo

```bash
curl -X POST "http://localhost:3400/v1/files?name=burger.jpg" \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/octet-stream" \
  --data-binary @burger.jpg
```

A resposta traz uma `reference`, como `vertikal:file/5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11`. Use-a no lugar de um endereço. O arquivo é conferido na chegada, então um errado é recusado na hora.

`GET /v1/files` lista os arquivos, com `kind`, `limit` e `cursor`. `DELETE /v1/files/:id` apaga um, ou responde `409` enquanto uma marca ou um vídeo na fila precisar dele. Os arquivos ficam até você apagar, e cada cliente tem 500 MB.

## Salve uma marca

`POST /v1/brands` guarda o que se repete em todo vídeo: `name`, `logoUrl`, `primaryColor`, `contact`, `phone`, `locale`, `currency` e `musicUrl`. Depois envie `"brand": "BRAND_ID"` ao lado de `template`. A marca preenche só o que o pedido não trouxer, e mudanças nela não afetam vídeos já pedidos. Até 20 por cliente.

## Fotos e logos

- JPEG, PNG ou WebP. SVG e GIF não são aceitos.
- Até 15 MB e 50 megapixels cada.
- Qualquer proporção. As fotos ocupam a tela sem esticar, e a câmera passeia devagar pelo que ficou cortado.
- Com 1080 pixels ou mais no lado menor fica melhor. As menores são ampliadas.
- O logo com fundo transparente ganha um fundo que contrasta com ele.

## Música

- MP3, M4A, WAV ou OGG, até 20 MB.
- Se for curta, repete. No final, o som some aos poucos.
- Use só música que você tem o direito de usar. Sem `musicUrl` o vídeo sai mudo, e você pode pôr um som em alta no aplicativo na hora de publicar.

## Endereços

O Vertikal baixa tudo enquanto gera o vídeo, então os endereços precisam estar públicos nesse momento.

- `http` ou `https`, na porta padrão, sem usuário nem senha.
- Só endereços públicos. `localhost` e redes privadas são recusados, inclusive por redirecionamento.
- Cada arquivo tem 20 segundos para baixar.

Endereços que expiram servem, desde que durem mais do que a fila. Uma hora é uma folga boa.

## Quando não dá para usar um arquivo

O vídeo termina como `failed`, com o motivo em `error`, e não conta no mês.

| Código | Significado |
| --- | --- |
| `media_unavailable` | O endereço não respondeu ou respondeu com erro |
| `media_invalid` | Não é um dos tipos aceitos, está danificado ou é grande demais |
| `media_blocked` | O endereço leva a uma rede privada |

Esses limites são os padrões. Cada instalação pode [mudá-los](configuration).

# Fotos e música

Você envia endereços, não arquivos. O Vertikal baixa tudo enquanto gera o vídeo, então os endereços precisam estar públicos nesse momento.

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

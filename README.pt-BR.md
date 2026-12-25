# Vertikal

Envie um JSON com textos, fotos e uma cor. Receba um MP4 pronto para Reels, TikTok, Shorts e feed.

Os vídeos são desenhados por código, quadro a quadro. Não há modelo nem serviço de IA, e o mesmo pedido gera sempre o mesmo vídeo.

[Read in English](README.md)

| Template | Para |
| --- | --- |
| `property-spotlight` | Imobiliárias |
| `product-offer` | Lojas e restaurantes |
| `event-invite` | Eventos, cursos e shows |
| `job-opening` | Empresas que estão contratando |
| `story` | Qualquer assunto, de três a oito telas |

Todos saem em 9:16, 4:5 e 1:1, com rótulos em português, inglês, espanhol, francês, alemão e italiano.

## Como rodar

Você só precisa do Docker.

```bash
git clone https://github.com/marowyck/vertikal.git && cd vertikal
cp .env.example .env
```

Preencha o `.env`: duas senhas e a `ENCRYPTION_KEY` (crie com `openssl rand -base64 32`). Depois:

```bash
docker compose up -d --build

# Um cliente e uma chave de teste. Os segredos aparecem uma única vez e não podem ser recuperados.
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme"
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client ID_DO_CLIENTE --mode test --monthly-limit 100 --rpm 60
```

| Endereço | O que é |
| --- | --- |
| http://localhost:3400/pt-br/ | Site, em sete idiomas |
| http://localhost:3400/pt-br/playground | Preencha os campos, veja a prévia das cenas e gere um vídeo |
| http://localhost:3400/docs/pt-br | Guia, em português e inglês |
| http://localhost:3400/docs/api | Referência interativa, em inglês |

Dá para ler o guia aqui também: [primeiro vídeo](docs/pt-br/index.md), [formatos](docs/pt-br/formats.md), [prévia](docs/pt-br/preview.md), [da planilha aos vídeos](docs/pt-br/batch.md), [webhooks](docs/pt-br/webhooks.md), [biblioteca JavaScript](docs/pt-br/javascript.md), [configurações](docs/pt-br/configuration.md), [produção](docs/pt-br/production.md), [segurança](docs/pt-br/security.md) e [criar um template](docs/pt-br/new-template.md).

A organização do código e os comandos de desenvolvimento estão no [README em inglês](README.md#how-it-is-built).

## Desempenho

Um vídeo 9:16 fica pronto em 7,2 a 14,9 segundos em média, conforme o template, já contando o download das fotos. A prévia leva 0,9 segundo em média. Medido em 25/12/2026 em um computador de 6 núcleos; a tabela completa está no [README em inglês](README.md#performance).

## Limites desta versão

- Os textos aceitam a maioria das línguas escritas com letras latinas. Emojis e outros alfabetos são recusados com uma mensagem clara.
- Os arquivos são enviados só por URL, sem upload.
- Não há cadastro, cobrança nem painel. Clientes e chaves são geridos pela linha de comando.
- As áreas cobertas pela interface dos aplicativos são aproximadas, porque nenhum deles publica números exatos.

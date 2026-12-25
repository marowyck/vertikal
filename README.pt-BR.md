<h1 align="center">Vertikal</h1>

<p align="center">
  <strong>Uma API que transforma JSON em vídeos prontos para Reels, TikTok, Shorts e feed.</strong><br>
  Desenhados por código, quadro a quadro. Sem IA, e o mesmo pedido gera sempre o mesmo vídeo.
</p>

<p align="center">
  <a href="https://github.com/marowyck/vertikal/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/marowyck/vertikal/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Versão 1.2.0" src="https://img.shields.io/badge/vers%C3%A3o-1.2.0-c93f23">
  <img alt="Node 24" src="https://img.shields.io/badge/node-24-3c873a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6">
</p>

<p align="center">
  <a href="#como-começar">Como começar</a> ·
  <a href="docs/pt-br/quickstart.md">Guia</a> ·
  <a href="#arquitetura">Arquitetura</a> ·
  <a href="CHANGELOG.md">Novidades (em inglês)</a> ·
  <a href="README.md">English</a>
</p>

<table>
  <tr>
    <td><img alt="Oferta de hambúrguer com 27% de desconto" src="web/assets/media/pt-br-product-offer.webp"></td>
    <td><img alt="Casa contemporânea à venda" src="web/assets/media/pt-br-property-spotlight.webp"></td>
    <td><img alt="Cartaz de um festival de música" src="web/assets/media/pt-br-event-invite.webp"></td>
    <td><img alt="Vaga para desenvolvimento back-end" src="web/assets/media/pt-br-job-opening.webp"></td>
    <td><img alt="Dicas sobre café" src="web/assets/media/pt-br-story.webp"></td>
  </tr>
  <tr>
    <td><code>product-offer</code><br>Lojas e restaurantes</td>
    <td><code>property-spotlight</code><br>Imobiliárias</td>
    <td><code>event-invite</code><br>Eventos e cursos</td>
    <td><code>job-opening</code><br>Vagas</td>
    <td><code>story</code><br>Qualquer assunto</td>
  </tr>
</table>

## Recursos

- **Cinco templates**, cada um com composição, ritmo e transições próprios.
- **Três formatos** com o mesmo pedido: 9:16, 4:5 e 1:1. O vídeo é recomposto, não cortado.
- **Seis idiomas dentro do vídeo:** português, inglês, espanhol, francês, alemão e italiano.
- **Prévia** de cada cena como imagem, sem gastar o limite mensal.
- **Painel para quem não programa:** formulários com arquivos e marcas próprios, planilhas Excel e CSV de até 500 linhas e tudo em um ZIP.
- **Até 100 vídeos por pedido**, com um script pronto que lê uma planilha.
- **Webhooks assinados** com novas tentativas, e chaves de idempotência para que repetir um pedido nunca gere um segundo vídeo.
- **Arquivos e marcas guardados por cliente**, conferidos na chegada e usados por referência.
- **Chaves de API por cliente**, de produção ou de teste, com limites por mês e por minuto.
- **Exclusão automática** dos arquivos e dos dados enviados depois de 30 dias, ou a pedido.
- **Biblioteca JavaScript** com tipos para todos os campos, além de exemplos em Python e PHP.
- **Painel para quem opera:** convidar clientes, definir limites, suspender, encerrar contas e ver o que foi feito.
- **Site, playground e guia incluídos.** O site e os painéis falam sete idiomas.

## Como começar

Você só precisa do [Docker](https://docs.docker.com/get-docker/).

**1. Baixe o código e crie as configurações**

```bash
git clone https://github.com/marowyck/vertikal.git && cd vertikal
cp .env.example .env
```

Preencha `POSTGRES_PASSWORD`, `MINIO_PASSWORD` e `ENCRYPTION_KEY` no `.env`. Crie a última com `openssl rand -base64 32`.

**2. Inicie, e crie um cliente com uma chave de teste**

```bash
docker compose up -d --build
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme"
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client ID_DO_CLIENTE --mode test --monthly-limit 100 --rpm 60
```

Os segredos aparecem uma única vez e não podem ser recuperados.

**3. Gere um vídeo**

```bash
curl http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template": "product-offer",
    "format": "9:16",
    "data": {
      "productName": "Smash duplo com fritas",
      "price": 39.9,
      "originalPrice": 54.9,
      "photos": ["https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1800&fm=jpg"],
      "callToAction": "Peça pelo WhatsApp",
      "contact": "(11) 95555-0188",
      "primaryColor": "#F2A413",
      "locale": "pt-BR",
      "currency": "BRL"
    }
  }'
```

No Windows, o `curl` pode estragar os acentos: salve o JSON em um arquivo e envie com `-d @pedido.json`.

A resposta traz o `id` do vídeo. Consulte `/v1/videos/ID` até `status` ser `ready`: `url` é o seu MP4.

| Endereço | O que é |
| --- | --- |
| http://localhost:3400/pt-br/ | Site |
| http://localhost:3400/pt-br/playground | Preencha os campos, veja a prévia das cenas e gere um vídeo |
| http://localhost:3400/app | Painel dos clientes |
| http://localhost:3400/admin | Painel de quem opera. [Crie o primeiro administrador](docs/pt-br/clients.md) |
| http://localhost:3400/pt-br/docs | Guia, em português e inglês |
| http://localhost:3400/docs/api | Referência interativa da API, em inglês |

## API

| Rota | O que faz |
| --- | --- |
| `GET /v1/templates` | Templates, com os campos em JSON Schema e um exemplo |
| `POST /v1/previews` | Uma imagem por cena |
| `POST /v1/videos` | Cria um vídeo |
| `POST /v1/videos/batch` | Cria até 100 |
| `GET /v1/videos` | Lista, com filtros e páginas |
| `GET /v1/videos/:id` | Status, progresso e links |
| `DELETE /v1/videos/:id` | Apaga um vídeo terminado ou cancela um que está na fila |
| `POST` `GET /v1/files`, `DELETE /v1/files/:id` | Fotos, logos e músicas |
| `POST` `GET /v1/brands`, `PUT` `DELETE /v1/brands/:id` | O que se repete em todo vídeo |
| `GET /v1/usage` | Quanto resta do mês |

## Documentação

| Para usar | Para operar |
| --- | --- |
| [O painel](docs/pt-br/panel.md) | [Cuidar dos clientes](docs/pt-br/clients.md) |
| [Seu primeiro vídeo](docs/pt-br/quickstart.md) | [Instalação](docs/pt-br/install.md) |
| [Formatos](docs/pt-br/formats.md) e [prévia](docs/pt-br/preview.md) | [Configurações](docs/pt-br/configuration.md) |
| [Da planilha aos vídeos](docs/pt-br/batch.md) | [Produção](docs/pt-br/production.md) |
| [Webhooks](docs/pt-br/webhooks.md) e [idempotência](docs/pt-br/idempotency.md) | [Segurança](docs/pt-br/security.md) |
| [Erros](docs/pt-br/errors.md) e [limites](docs/pt-br/limits.md) | [Criar um template](docs/pt-br/new-template.md) |
| [Biblioteca JavaScript](docs/pt-br/javascript.md) e [arquivos e marcas](docs/pt-br/media.md) | |

## Arquitetura

```mermaid
flowchart LR
  client([Seu sistema]) -->|JSON| api[API]
  api --> postgres[(PostgreSQL)]
  api --> redis[(Fila no Redis)]
  redis --> worker[Worker]
  worker -->|quadros| ffmpeg[Canvas e FFmpeg]
  ffmpeg -->|MP4 e capa| storage[(Armazenamento S3)]
  worker -->|webhook assinado| client
  storage -->|link que expira| client
```

TypeScript no Node 24, Fastify, Zod, BullMQ, PostgreSQL e qualquer armazenamento compatível com S3. É um monólito modular com camadas de DDD. API e worker são processos separados sobre os mesmos módulos, então a renderização cresce sem mexer na API. As pastas e os comandos de desenvolvimento estão no [README em inglês](README.md#architecture).

## Segurança

Os endereços enviados pelos clientes não alcançam redes internas, nem por redirecionamento ou troca de DNS. Os arquivos são reconhecidos pelos bytes, e cada vídeo é feito em um processo isolado com tempo máximo. As chaves ficam guardadas apenas como hash, e um cliente nunca vê os vídeos de outro. A [página de segurança](docs/pt-br/security.md) descreve cada medida.

## Desempenho

Um vídeo 9:16 fica pronto em 7,2 a 14,9 segundos em média, conforme o template, já contando o download das fotos. A prévia leva 0,9 segundo em média. Medido em 25/12/2026 em um computador de 6 núcleos; a tabela completa está no [README em inglês](README.md#performance).

## Limites atuais

- Os textos aceitam a maioria das línguas escritas com letras latinas. Emojis e outros alfabetos são recusados com uma mensagem clara.
- Não há cadastro aberto nem cobrança: quem opera convida cada cliente.
- A entrada no painel precisa de um provedor de e-mail (SMTP). Sem ele, os links saem da linha de comando.
- As áreas cobertas pela interface dos aplicativos são aproximadas, porque nenhum deles publica números exatos.

## Licença e créditos

© 2026 marowyck. Todos os direitos reservados. Nenhuma licença de código aberto foi concedida para este código.

Os [termos de uso](legal/pt-br/terms.md), a [política de privacidade](legal/pt-br/privacy.md), a [política de uso aceitável](legal/pt-br/acceptable-use.md) e o [acordo de tratamento de dados](legal/pt-br/data-processing.md) são rascunhos até que o operador seja identificado nas configurações.

Fontes: Bricolage Grotesque, Figtree, Archivo, Anton, Familjen Grotesk, Young Serif, Big Shoulders Display, Instrument Sans e JetBrains Mono (SIL Open Font License). Ícones: Lucide (ISC). Fotos de exemplo: Unsplash (Unsplash License). As empresas e pessoas dos exemplos são fictícias.

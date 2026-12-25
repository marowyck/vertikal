# Vertikal

Envie um JSON com textos, fotos e uma cor. Receba um MP4 vertical (1080x1920, 30 fps, H.264) pronto para Reels, TikTok e Shorts.

Os vídeos são desenhados por código, quadro a quadro. Não há modelo nem serviço de IA, e o mesmo JSON gera sempre o mesmo vídeo.

[Read in English](README.md)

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
|---|---|
| http://localhost:3400 | Site, em sete idiomas (português em `/pt-br/`) |
| http://localhost:3400/pt-br/playground | Preencha os campos, gere e assista ao vídeo (também em sete idiomas) |
| http://localhost:3400/docs | Documentação OpenAPI |
| http://localhost:9401 | Painel do armazenamento (MinIO) |

Outros comandos do administrador: `key:list` (chaves e uso do mês) e `key:revoke --key ID`. Use `--mode live` para uma chave sem marca d'água.

## Como usar a API

```bash
export VERTIKAL_KEY=vk_test_...
```

**Criar um vídeo.** A resposta é imediata: `202` com o id.

```bash
curl -X POST http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: imovel-4821" \
  -d '{
    "template": "property-spotlight",
    "webhookUrl": "https://example.com/hooks/vertikal",
    "data": {
      "title": "Casa contemporânea com jardim",
      "neighborhood": "Alto da Boa Vista",
      "city": "São Paulo",
      "price": 450000,
      "bedrooms": 4, "bathrooms": 3, "parkingSpots": 2, "area": 312,
      "photos": [
        "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1800&fm=jpg",
        "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1800&fm=jpg",
        "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=1800&fm=jpg"
      ],
      "primaryColor": "#D9482B",
      "agent": { "name": "Helena Duarte", "phone": "(11) 95555-0142" }
    }
  }'
```

| Campo de `data` | Regra |
|---|---|
| `title`, `neighborhood`, `city` | Até 90, 50 e 50 caracteres |
| `price` | Número inteiro, sem centavos: `450000` vira `R$ 450.000` |
| `bedrooms`, `bathrooms`, `parkingSpots` | Zero esconde o item |
| `area` | Metros quadrados |
| `photos` | De 3 a 6 URLs de JPEG, PNG ou WebP, em qualquer proporção |
| `primaryColor` | Cor no formato `#D9482B` |
| `agent.name`, `agent.phone` | Contato da cena final |
| `logoUrl`, `musicUrl` | Opcionais. Música em MP3, M4A, WAV ou OGG |
| `coverPhotoIndex` | Opcional. Foto de abertura; sem ele, a que melhor cabe na vertical |
| `locale`, `currency` | Opcionais. `pt-BR` e `BRL` por padrão; também há `en` e `es` |

**Acompanhar.** O `status` é `queued` (na fila), `rendering` (renderizando), `ready` (pronto) ou `failed` (falhou).

```bash
curl http://localhost:3400/v1/videos/ID_DO_VIDEO -H "Authorization: Bearer $VERTIKAL_KEY"
```

A `url` do vídeo é temporária (uma hora por padrão). Consulte de novo para receber outra.

**Criar até 100 de uma vez.** É tudo ou nada: com um item inválido, nenhum vídeo é criado.

```bash
curl -X POST http://localhost:3400/v1/videos/batch \
  -H "Authorization: Bearer $VERTIKAL_KEY" -H "Content-Type: application/json" \
  -d '{ "videos": [ { "template": "property-spotlight", "data": { … } }, … ] }'
```

**Listar templates**, com os campos em JSON Schema. Não precisa de chave.

```bash
curl http://localhost:3400/v1/templates
```

### Erros

| Status | Código | Significado |
|---|---|---|
| 401 | `unauthorized` | Chave ausente, errada ou revogada |
| 402 | `monthly_limit_reached` | O pedido passaria do limite do mês. Nada foi criado |
| 404 | `not_found` | Este cliente não tem esse vídeo |
| 409 | `idempotency_conflict` | A chave de idempotência já foi usada com outro pedido |
| 422 | `validation_failed` | A lista `fields` aponta cada campo errado |
| 429 | `rate_limited` | Espere os segundos indicados em `Retry-After` |

Um vídeo que falha traz seu próprio `error.code`: `media_blocked`, `media_unavailable`, `media_invalid`, `render_timeout` ou `render_failed`. Ele volta para o limite mensal.

### Webhooks

Quando o vídeo fica pronto ou falha, a `webhookUrl` recebe um POST com `event` (`video.ready` ou `video.failed`) e os dados do vídeo. Confira o cabeçalho `Vertikal-Signature: t=<horário>,v1=<hmac>` com o segredo mostrado por `client:create`, sobre o corpo sem alterações:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

function veioDaVertikal(corpo, cabecalho, segredo) {
  const [, horario, assinatura] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(cabecalho) ?? [];
  if (!horario || Math.abs(Date.now() / 1000 - horario) > 300) return false;
  const esperado = createHmac('sha256', segredo).update(`${horario}.${corpo}`).digest();
  return timingSafeEqual(esperado, Buffer.from(assinatura, 'hex'));
}
```

Qualquer resposta `2xx` em até 10 segundos vale como recebida. Senão, há mais sete tentativas, após 30 s, 2 min, 10 min, 1 h, 3 h, 8 h e 24 h. A mesma entrega pode chegar duas vezes: use o `id` dela para ignorar repetições.

## Criar um template

Crie uma pasta em `templates/` com `index.ts`, `schema.ts`, `example.json` e `scenes/`. Um `translations.ts` opcional traduz os nomes e as dicas dos campos no playground, e um `examples.ts` opcional adapta o exemplo a cada idioma. A API, o worker, a documentação e o playground a encontram ao reiniciar. Cada cena deve depender só dos dados e do número do quadro. Para testar sem API nem fila:

```bash
docker build --target dev -f docker/Dockerfile -t vertikal-dev .
sh docker/dev.sh "node src/entrypoints/render-cli.ts --template meu-template --out out/video.mp4"
sh docker/dev.sh "node src/entrypoints/render-cli.ts --template meu-template --out out/quadro --frames 0,60,120"
```

A arquitetura e as medidas de segurança estão detalhadas no [README em inglês](README.md#how-it-is-built).

## Antes de publicar

- Coloque um proxy reverso com HTTPS na frente e ajuste `PUBLIC_URL`, `S3_PUBLIC_ENDPOINT` e `TRUSTED_PROXIES`.
- Defina `CONTACT_EMAIL` para mostrar o pedido de acesso no site.
- Como camada extra, bloqueie no firewall o acesso do worker à sua rede interna.

## Testes

```bash
npm install
npm test            # tudo, com Postgres, Redis, MinIO e FFmpeg reais, em containers
npm run test:unit   # só os rápidos, na sua máquina
```

## Desempenho

**Média de 9,8 segundos por vídeo**, do pedido até o arquivo guardado, incluindo o download das fotos. Medido em 24/12/2026 com 10 vídeos seguidos (mais rápido 9,5 s, mais lento 10,2 s), a requisição de exemplo, um worker, Docker Desktop no Windows com 6 núcleos e 8 GB, e outros containers ligados.

Para repetir: `node scripts/benchmark.mjs http://localhost:3400 chave.txt 10`.

## Limites desta versão

- Os textos do vídeo aceitam a maioria dos idiomas escritos com letras latinas. Emojis e outros alfabetos são recusados com uma mensagem clara.
- Os arquivos são enviados só por URL.
- Os vídeos prontos ficam guardados até você apagar. Uma regra de expiração no bucket resolve isso.
- Não há cadastro, cobrança nem painel. Clientes e chaves são administrados por comando.
- As áreas cobertas pela interface dos aplicativos são aproximadas, porque nenhum deles publica medidas exatas.

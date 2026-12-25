# Configurações

Todas são variáveis de ambiente, lidas do `.env`. A API e o worker se recusam a iniciar se alguma for inválida, e dizem qual. Depois de mudar, rode `docker compose up -d`.

## Obrigatórias

| Variável | O que é |
| --- | --- |
| `POSTGRES_PASSWORD` | Senha do banco de dados |
| `MINIO_USER`, `MINIO_PASSWORD` | Usuário e senha do armazenamento |
| `ENCRYPTION_KEY` | 32 bytes em base64. Cifra os segredos de webhook: se você a perder, todos os clientes precisarão de um novo |

## Endereços

| Variável | Padrão | O que é |
| --- | --- | --- |
| `PUBLIC_URL` | `http://localhost:3400` | Endereço do site, usado nos links e na referência |
| `S3_PUBLIC_ENDPOINT` | `http://localhost:9400` | Endereço do armazenamento visto por quem abre um link de download |
| `S3_REGION`, `S3_BUCKET` | `us-east-1`, `vertikal-videos` | Onde ficam os vídeos |
| `API_PORT` | `3400` | Porta na sua máquina |
| `TRUSTED_PROXIES` | `0` | Quantos proxies reversos há na frente da API |

## Vídeos

| Variável | Padrão | O que é |
| --- | --- | --- |
| `VIDEO_RETENTION_DAYS` | `30` | Dias até apagar arquivos e dados de um vídeo terminado. `0` guarda para sempre |
| `DOWNLOAD_URL_TTL_SECONDS` | `3600` | Validade de um link de download |
| `RENDER_CONCURRENCY` | `1` | Vídeos gerados ao mesmo tempo por worker. Cada um usa de dois a quatro núcleos |
| `RENDER_TIMEOUT_SECONDS` | `180` | Tempo máximo para um vídeo |

## Prévias

| Variável | Padrão | O que é |
| --- | --- | --- |
| `PREVIEWS_PER_MINUTE` | `20` | Por chave |
| `PREVIEW_CONCURRENCY` | `2` | Prévias desenhadas ao mesmo tempo por worker |
| `PREVIEW_TIMEOUT_SECONDS` | `25` | Espera máxima por uma resposta |

## Arquivos dos clientes

| Variável | Padrão |
| --- | --- |
| `DOWNLOAD_TIMEOUT_SECONDS` | `20` |
| `MAX_IMAGE_MB` | `15` |
| `MAX_AUDIO_MB` | `20` |
| `MAX_IMAGE_MEGAPIXELS` | `50` |
| `FILES_MB_PER_CLIENT` | `500` |

## E-mail

O painel envia links de entrada e convites por e-mail. Sem ele, todo o resto funciona, e os links saem da [linha de comando](clients).

| Variável | O que é |
| --- | --- |
| `SMTP_URL` | Qualquer provedor: `smtps://usuario:senha@smtp.example.com:465` |
| `MAIL_FROM` | O remetente, como `Vertikal <videos@example.com>`. Obrigatório com `SMTP_URL` |

Para ver as mensagens na sua máquina sem enviar nenhuma, rode `docker compose --profile mail up -d` e abra `http://localhost:3425`. Use `SMTP_URL=smtp://mailpit:1025`.

## Site

| Variável | O que é |
| --- | --- |
| `CONTACT_EMAIL` | Recebe os pedidos de acesso. Vazio esconde o botão |
| `PUBLIC_DEMO_KEY` | Uma chave de **teste** oferecida a quem visita o playground. Dê a ela um limite mensal pequeno |

As páginas em `/legal/` ficam marcadas como rascunho até que `CONTACT_EMAIL` e todas estas estejam preenchidas. Também continuam rascunho quando `VIDEO_RETENTION_DAYS` é `0`, porque o texto promete a exclusão. Peça a revisão de um advogado nos arquivos de `legal/` antes de publicar.

| Variável | O que é |
| --- | --- |
| `LEGAL_NAME` | Empresa que opera o serviço |
| `LEGAL_ID` | CNPJ ou registro equivalente |
| `LEGAL_ADDRESS` | Endereço dela |
| `LEGAL_JURISDICTION` | Cidade e país cuja lei e foro valem |

## Desenvolvimento

`ALLOW_INTERNAL_HOSTS` recebe pares `host:porta` que podem ser internos, como `host.docker.internal:8080` para receber webhooks na sua máquina. Ela desliga uma proteção, por isso é recusada quando `NODE_ENV` é `production`.

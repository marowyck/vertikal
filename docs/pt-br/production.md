# Colocar em produção

O mesmo `compose.yml` funciona em um servidor. Antes de abrir para a internet:

1. **Coloque um proxy reverso com HTTPS na frente** da API e do armazenamento. O Compose abre as portas deles só para a própria máquina.
2. **Defina os endereços.** `PUBLIC_URL` é o da API, `S3_PUBLIC_ENDPOINT` é o do armazenamento e `TRUSTED_PROXIES` é o número de proxies.
3. **Use senhas fortes** e guarde a `ENCRYPTION_KEY` em um lugar seguro, fora do servidor.
4. **Bloqueie a rede interna no firewall.** O worker já recusa endereços internos. Uma regra que o impeça de alcançá-los é mais uma camada.
5. **Escolha por quanto tempo guardar os vídeos** em `VIDEO_RETENTION_DAYS`. Os dados enviados pelos clientes podem ter nomes e telefones.
6. **Configure o e-mail**, com [`SMTP_URL` e `MAIL_FROM`](configuration), para que as pessoas entrem no painel.

## Usar outro armazenamento

Qualquer serviço compatível com S3 funciona, como AWS S3, Cloudflare R2 ou Backblaze B2. Mude `S3_ENDPOINT`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` no `compose.yml` e remova o serviço `minio`. Mantenha o bucket privado: os downloads usam links assinados.

## Gerar mais vídeos ao mesmo tempo

Gerar vídeo usa processador. A API e o worker são separados, então aumente só o worker:

- Mais núcleos na máquina: aumente `RENDER_CONCURRENCY`, contando de dois a quatro núcleos por vídeo.
- Mais máquinas: rode outros workers com o mesmo banco, a mesma fila e o mesmo armazenamento.

Os lotes esperam na fila sem segurar as prévias, que têm fila própria.

## Acompanhar

- `GET /health` responde `200` quando a API alcança o banco e a fila, e `503` quando não alcança.
- Os logs são JSON, uma linha por evento. As chaves nunca aparecem neles.
- Se um worker parar no meio de um vídeo, outro assume.

## Fazer backup

Guarde cópias do banco PostgreSQL e da `ENCRYPTION_KEY`. O Redis só tem a fila, que é refeita a partir do banco. Os vídeos podem ser gerados de novo enquanto os dados deles não expirarem.

# Instalar

Você só precisa do Docker. Tudo roda na sua máquina: API, worker, banco de dados, fila e armazenamento.

```sh
git clone https://github.com/marowyck/vertikal.git && cd vertikal
cp .env.example .env
```

Abra o `.env` e preencha três valores: duas senhas e a `ENCRYPTION_KEY`, que você cria com `openssl rand -base64 32`. Depois:

```sh
docker compose up -d --build
```

A primeira vez leva alguns minutos. Em seguida, crie um cliente e uma chave de teste:

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme"
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client CLIENT_ID --mode test --monthly-limit 100 --rpm 60
```

O segredo dos webhooks e a chave aparecem uma única vez e não podem ser recuperados. Guarde os dois.

## O que está rodando

| Endereço | O que é |
| --- | --- |
| `http://localhost:3400/pt-br/` | O site, com o playground em `/pt-br/playground` |
| `http://localhost:3400/pt-br/docs` | Este guia |
| `http://localhost:3400/app` | O [painel](panel) dos clientes |
| `http://localhost:3400/admin` | O [painel de quem opera](clients) |
| `http://localhost:3400/docs/api` | Referência interativa, em inglês |
| `http://localhost:9401` | Painel do armazenamento |

Agora [gere seu primeiro vídeo](quickstart).

## Atualizar

```sh
git pull
docker compose up -d --build
```

As mudanças no banco são aplicadas ao iniciar. Os vídeos em produção terminam antes de o worker parar.

## Parar

`docker compose down` para tudo e mantém seus dados. Com `-v`, apaga também o banco e os vídeos.

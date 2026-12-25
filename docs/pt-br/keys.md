# Chaves e marca d'água

Todo pedido leva uma chave de API. Existem dois tipos.

| Chave | Começa com | Gera |
| --- | --- | --- |
| Teste | `vk_test_` | Vídeos completos, com marca d'água |
| Produção | `vk_live_` | Vídeos sem marca d'água |

Envie a chave no cabeçalho `Authorization`:

```http
Authorization: Bearer vk_live_...
```

Só `GET /v1/templates` funciona sem chave.

## Guarde a chave no servidor

Quem tem a chave pode gastar o seu limite. Não a coloque em uma página, em um aplicativo ou em um repositório público. Se ela vazar, revogue e crie outra: a chave revogada deixa de funcionar no pedido seguinte.

A chave aparece uma única vez, na criação. O Vertikal guarda apenas um hash dela, então ninguém consegue dizer qual era.

## De quem é cada vídeo

Os vídeos são do cliente, não da chave. Duas chaves do mesmo cliente veem os mesmos vídeos, e nenhum cliente vê os de outro. Elas também dividem o [limite do mês](limits).

## Criar e revogar chaves

Donos fazem isso no [painel](panel), em **Conta**. Quem cuida da instalação também pode usar a linha de comando.

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme" --live-limit 1000 --test-limit 100
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client CLIENT_ID --mode live --monthly-limit 1000 --rpm 120
docker compose run --rm api node src/entrypoints/admin-cli.ts key:list
docker compose run --rm api node src/entrypoints/admin-cli.ts key:revoke --key KEY_ID
```

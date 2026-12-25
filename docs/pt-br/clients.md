# Cuidar dos clientes

Quem opera o serviço tem um painel próprio, em `/admin`. Ele convida clientes, define limites, suspende contas e mostra quanto cada um usa.

## Crie o primeiro administrador

Administradores só são criados na linha de comando.

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts admin:create --email voce@example.com
```

Ela mostra um link de entrada, válido por 15 minutos. Depois disso, a página de entrada envia os links por e-mail. Sem [e-mail configurado](configuration), peça um na linha de comando:

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts link --email voce@example.com
```

## Convide um cliente

**Convidar cliente** pede um nome, o e-mail do dono e dois limites mensais: vídeos e vídeos de teste. Todas as chaves e pessoas do cliente dividem esses limites. O convite vale 7 dias. Sem e-mail configurado, o painel mostra o link para você enviar.

## O que você vê

Uso, falhas por motivo, espaço e pessoas. Os vídeos, arquivos e marcas dos clientes nunca aparecem: são deles.

O **Histórico** guarda quem fez o quê e quando: convites, chaves, limites, suspensões e contas encerradas, feitos ali, pelo cliente ou na linha de comando.

## Suspender ou encerrar

| Ação | O que acontece |
| --- | --- |
| Suspender | Pessoas e chaves param na hora. Nada é apagado, e os vídeos na fila ainda são feitos |
| Reativar | Tudo volta a funcionar |
| Encerrar conta | O acesso acaba na hora. Vídeos, arquivos, marcas e pessoas são apagados de vez em minutos. Ficam só os números e o histórico, sem os e-mails das pessoas do cliente |

Uma conta encerrada não pode ser reaberta.

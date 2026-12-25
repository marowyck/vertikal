# Limites

Dois limites valem para todo pedido: quantos vídeos cabem no mês e quantos pedidos cabem em um minuto.

- **Vídeos por mês.** Definido para cada cliente, um para vídeos de produção e outro para testes, e dividido por todas as chaves e pessoas dele. Uma chave pode ter um limite próprio, menor. A conta recomeça no primeiro dia do mês, em UTC. Vídeos que falham ou são cancelados voltam para ela. Prévias não contam.
- **Pedidos por minuto.** Definido para cada chave. Todo pedido conta, inclusive os que perguntam se o vídeo está pronto.

## Veja quanto resta

```bash
curl http://localhost:3400/v1/usage -H "Authorization: Bearer $VERTIKAL_KEY"
```

```json
{
  "month": "2027-03",
  "used": 240,
  "limit": 1000,
  "remaining": 760,
  "resetsAt": "2027-04-01T00:00:00.000Z",
  "requestsPerMinute": 60,
  "test": false
}
```

## Outros limites

| O quê | Limite |
| --- | --- |
| Vídeos em um lote | 100 |
| Prévias por minuto, por chave | 20 |
| Duração de um vídeo | 60 segundos |
| Foto ou logo | 15 MB, 50 megapixels |
| Música | 20 MB |
| Arquivos guardados por um cliente | 500 MB |
| Marcas de um cliente | 20 |
| Tempo que o vídeo fica disponível | 30 dias |
| Validade do link de download | 1 hora |

Cada instalação pode mudá-los, menos o tamanho do lote, a duração do vídeo e a quantidade de marcas. O tamanho de cada texto está na página do seu [template](templates).

## Texto

Os vídeos aceitam línguas escritas com letras latinas, com acentos. Emojis e outros alfabetos são recusados com uma mensagem clara, em vez de deixar quadrados vazios no vídeo.

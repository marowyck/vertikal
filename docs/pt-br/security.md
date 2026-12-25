# Segurança

O que o Vertikal faz para proteger você, seus clientes e sua rede.

## Chaves e segredos

- As chaves de API têm 256 bits aleatórios. Só o SHA-256 delas é guardado.
- Os segredos de webhook são cifrados com AES-256-GCM.
- Os clientes são isolados em todas as consultas: um vídeo de outro cliente responde `404`, como se não existisse.

## Entrada no painel

- Não há senhas. Um link vale uma vez, por 15 minutos, e só depois de um clique, para que antivírus de e-mail não o gastem.
- A resposta é a mesma quando o e-mail tem conta e quando não tem, e as tentativas são limitadas.
- A sessão é um cookie `HttpOnly`, do qual só um hash é guardado. Mudanças vindas de outro site são recusadas.
- Membros não veem chaves, segredos nem convites. Administradores não veem os vídeos nem os arquivos dos clientes.

## Endereços enviados pelos clientes

Um endereço malicioso poderia tentar alcançar a sua rede interna. Em fotos, logos, música e webhooks:

- Endereços privados, de loopback, link-local e outros especiais são recusados, em IPv4 e IPv6.
- A verificação roda de novo quando a conexão abre, sobre o endereço usado de fato. Mudar a resposta do DNS no meio do caminho não adianta.
- Ela roda de novo a cada redirecionamento. Webhooks exigem `https` e não seguem nenhum.

## Arquivos

- O tipo vem dos bytes, não do nome nem do cabeçalho.
- As dimensões são lidas antes de abrir a imagem, então um arquivo pequeno não consegue virar um gigante.
- Tamanho, resolução e tempo são limitados. SVG não é aceito.

## Geração do vídeo

- Cada vídeo é gerado em um processo próprio, sem senhas no ambiente. Ele é interrompido no tempo limite, e sua pasta é sempre apagada.
- O FFmpeg roda sem shell e nunca recebe texto do cliente.
- Os contêineres rodam sem root e com sistema de arquivos só de leitura.

## Dados

Vídeos terminados, capas e os dados por trás deles são apagados depois do [prazo de retenção](manage), ou assim que o cliente pedir. Prévias nunca são guardadas.

Nenhum dado vai para outros serviços: não há IA, ferramenta de análise nem script de terceiros no site.

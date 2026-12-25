import type { Messages } from './en.ts';

export default {
  meta: {
    title: 'Vertikal: vídeo vertical a partir de JSON',
    description: 'Envie textos, fotos e uma cor. Receba um MP4 1080x1920 pronto para Reels, TikTok e Shorts. Feito por código, sem IA.',
  },
  nav: { docs: 'Documentação', playground: 'Testar', language: 'Idioma', skip: 'Ir para o conteúdo' },
  hero: {
    title: 'Envie JSON. Receba vídeo.',
    lead: 'Uma requisição com seus textos, fotos e cor volta como um MP4 vertical, pronto para Reels, TikTok e Shorts.',
    try: 'Criar um vídeo',
    docs: 'Ler a documentação',
    color: 'Mude a primaryColor',
    colors: { vermilion: 'Vermelho', amber: 'Âmbar', pine: 'Verde' },
    hint: 'Escolha uma linha para ir até a cena dela.',
    play: 'Reproduzir vídeo',
    pause: 'Pausar vídeo',
    video: 'Vídeo criado pela API a partir da requisição ao lado',
  },
  scenes: {
    title: 'Quinze segundos, cinco cenas',
    lead: 'O primeiro template vende um imóvel. Estes quadros saíram direto do vídeo acima.',
    items: [
      { name: 'Abertura', text: 'A foto que melhor cabe na vertical, com o título.' },
      { name: 'Fotos', text: 'De três a seis fotos, em qualquer formato, com zoom lento.' },
      { name: 'Características', text: 'Os números que o comprador procura, um por linha.' },
      { name: 'Preço', text: 'Cor cheia e mais nada para ler.' },
      { name: 'Contato', text: 'Para quem ligar, na sua cor.' },
    ],
  },
  same: {
    title: 'O mesmo JSON gera sempre o mesmo vídeo',
    text: 'Cada quadro é desenhado por código. Nenhum modelo adivinha nada, então o vídeo que você aprova hoje é o que seus clientes recebem amanhã. Títulos longos quebram linha ou diminuem, cores claras e escuras continuam legíveis e nada fica embaixo dos botões dos aplicativos.',
    specs: { size: 'Quadro', codec: 'Formato', length: 'Duração', render: 'Tempo de renderização' },
    length: 'cerca de 15 segundos',
    render: 'cerca de {seconds} segundos',
    renderNote: 'Média de {runs} vídeos seguidos em um computador de 6 núcleos.',
  },
  code: {
    title: 'Três chamadas e está no ar',
    steps: [
      { title: 'Crie', text: 'Envie o JSON. A resposta é imediata e traz o id.' },
      { title: 'Acompanhe', text: 'Consulte o status ou deixe um webhook assinado avisar.' },
      { title: 'Baixe', text: 'Receba um link temporário para o MP4 pronto.' },
    ],
    batch: 'Tem um catálogo inteiro? Um único lote aceita até 100 vídeos.',
    copy: 'Copiar',
    copied: 'Copiado',
  },
  security: {
    title: 'Seguro para usar no seu produto',
    items: [
      { title: 'As chaves nunca são guardadas', text: 'Guardamos só um hash. Cada chave tem limites próprios por mês e por minuto.' },
      { title: 'Sem acesso à rede interna', text: 'Cada URL é verificada de novo quando a conexão abre e a cada redirecionamento.' },
      { title: 'Arquivos são o que dizem ser', text: 'O tipo e o tamanho vêm dos bytes, não do nome.' },
      { title: 'Repetir não duplica', text: 'Repita a requisição com a mesma Idempotency-Key e receba a primeira resposta.' },
      { title: 'Webhooks confiáveis', text: 'Todos são assinados com HMAC e reenviados se o seu servidor estiver fora do ar.' },
      { title: 'Privado por padrão', text: 'Cada cliente só vê os próprios vídeos, e os links de download expiram.' },
    ],
  },
  faq: {
    title: 'Perguntas',
    items: [
      { q: 'Usa IA?', a: 'Não. Não há nenhum modelo nem serviço de IA. Os vídeos são desenhados quadro a quadro por código.' },
      { q: 'E as fotos que não são verticais?', a: 'Elas preenchem o quadro sem distorcer, e a câmera passeia devagar pela parte cortada. Fotos em pé preservam mais detalhes.' },
      { q: 'Posso colocar música?', a: 'Sim. Envie a URL de uma faixa que você tenha direito de usar. Ela repete se for curta e some aos poucos no final.' },
      { q: 'Vídeos que falham contam no limite?', a: 'Não. Se um vídeo falhar, ele volta para o seu limite mensal e você recebe o motivo.' },
      { q: 'Posso testar antes?', a: 'Sim. As chaves de teste geram vídeos completos com marca d’água.' },
      { q: 'Quais idiomas o vídeo aceita?', a: 'Seus textos podem estar na maioria dos idiomas escritos com letras latinas. Os rótulos prontos existem em português, inglês e espanhol.' },
    ],
  },
  access: {
    title: 'Peça sua chave',
    text: 'Conte o que você quer criar e quantos vídeos por mês. Respondemos com uma chave de teste.',
    button: 'Pedir acesso',
    subject: 'Acesso à Vertikal',
  },
  footer: 'Fotos de exemplo do Unsplash. A imobiliária e a corretora mostradas são fictícias.',
} satisfies Messages;

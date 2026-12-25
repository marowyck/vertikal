import type { Messages } from './en.ts';

export default {
  meta: {
    title: 'Vertikal: video verticali da JSON',
    description: 'Invia testi, foto e un colore. Ricevi un MP4 1080x1920 pronto per Reels, TikTok e Shorts. Disegnato dal codice, senza IA.',
  },
  nav: { docs: 'Documentazione', playground: 'Prova', language: 'Lingua', skip: 'Vai al contenuto' },
  hero: {
    title: 'Invia JSON. Ricevi video.',
    lead: 'Una richiesta con i tuoi testi, le foto e il colore torna come MP4 verticale, pronto per Reels, TikTok e Shorts.',
    try: 'Crea un video',
    docs: 'Leggi la documentazione',
    color: 'Cambia primaryColor',
    colors: { vermilion: 'Vermiglio', amber: 'Ambra', pine: 'Pino' },
    hint: 'Scegli una riga per andare alla sua scena.',
    play: 'Riproduci il video',
    pause: 'Metti in pausa il video',
    video: 'Video creato dall’API a partire dalla richiesta accanto',
  },
  scenes: {
    title: 'Quindici secondi, cinque scene',
    lead: 'Il primo modello vende un immobile. Questi fotogrammi vengono dal video qui sopra.',
    items: [
      { name: 'Apertura', text: 'La foto che si adatta meglio al verticale, con il titolo.' },
      { name: 'Foto', text: 'Da tre a sei foto, di qualsiasi formato, con zoom lento.' },
      { name: 'Caratteristiche', text: 'I numeri che cerca chi compra, uno per riga.' },
      { name: 'Prezzo', text: 'Colore pieno e nient’altro da leggere.' },
      { name: 'Contatto', text: 'Chi chiamare, nel tuo colore.' },
    ],
  },
  same: {
    title: 'Lo stesso JSON dà sempre lo stesso video',
    text: 'Ogni fotogramma è disegnato dal codice. Nessun modello tira a indovinare, quindi il video che approvi oggi è quello che i tuoi clienti riceveranno domani. I titoli lunghi vanno a capo o si riducono, i colori chiari e scuri restano leggibili e nulla finisce sotto i pulsanti delle app.',
    specs: { size: 'Fotogramma', codec: 'Formato', length: 'Durata', render: 'Tempo di rendering' },
    length: 'circa 15 secondi',
    render: 'circa {seconds} secondi',
    renderNote: 'Media di {runs} video consecutivi su un computer a 6 core.',
  },
  code: {
    title: 'Tre chiamate e sei online',
    steps: [
      { title: 'Crea', text: 'Invia il JSON. La risposta è immediata e contiene l’id.' },
      { title: 'Segui', text: 'Controlla lo stato o lascia che un webhook firmato ti avvisi.' },
      { title: 'Scarica', text: 'Ricevi un link temporaneo all’MP4 finito.' },
    ],
    batch: 'Hai un intero catalogo? Un solo lotto accetta fino a 100 video.',
    copy: 'Copia',
    copied: 'Copiato',
  },
  security: {
    title: 'Sicuro da integrare nel tuo prodotto',
    items: [
      { title: 'Le chiavi non vengono mai salvate', text: 'Conserviamo solo un hash. Ogni chiave ha i propri limiti al mese e al minuto.' },
      { title: 'Nessun accesso alla rete interna', text: 'Ogni URL viene ricontrollato all’apertura della connessione e a ogni reindirizzamento.' },
      { title: 'File verificati', text: 'Tipo e dimensioni si leggono dai byte, non dal nome.' },
      { title: 'Riprovare non crea doppioni', text: 'Ripeti la richiesta con la stessa Idempotency-Key e ricevi la prima risposta.' },
      { title: 'Webhook affidabili', text: 'Sono tutti firmati con HMAC e inviati di nuovo se il tuo server non risponde.' },
      { title: 'Privato per impostazione predefinita', text: 'Ogni cliente vede solo i propri video e i link di download scadono.' },
    ],
  },
  faq: {
    title: 'Domande',
    items: [
      { q: 'Usa l’IA?', a: 'No. Non c’è alcun modello né servizio di IA. I video sono disegnati fotogramma per fotogramma dal codice.' },
      { q: 'E le foto che non sono verticali?', a: 'Riempiono il quadro senza deformarsi e la camera scorre lentamente sulla parte ritagliata. Le foto verticali conservano più dettagli.' },
      { q: 'Posso aggiungere la musica?', a: 'Sì. Invia l’URL di un brano di cui hai i diritti. Se è corto si ripete, e alla fine sfuma.' },
      { q: 'I video non riusciti contano?', a: 'No. Se un video non riesce, torna nel tuo limite mensile e ricevi il motivo.' },
      { q: 'Posso provare prima?', a: 'Sì. Le chiavi di prova creano video completi con una filigrana.' },
      { q: 'Quali lingue può usare il video?', a: 'I tuoi testi possono essere nella maggior parte delle lingue scritte con lettere latine. Le etichette incluse sono in portoghese, inglese e spagnolo.' },
    ],
  },
  access: {
    title: 'Richiedi una chiave',
    text: 'Raccontaci che cosa vuoi creare e quanti video al mese. Ti rispondiamo con una chiave di prova.',
    button: 'Richiedi l’accesso',
    subject: 'Accesso a Vertikal',
  },
  footer: 'Foto di esempio da Unsplash. L’agenzia e l’agente mostrate sono immaginarie.',
} satisfies Messages;

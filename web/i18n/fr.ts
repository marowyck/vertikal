import type { Messages } from './en.ts';

export default {
  meta: {
    title: 'Vertikal : la vidéo verticale à partir de JSON',
    description: 'Envoyez des textes, des photos et une couleur. Recevez un MP4 1080x1920 prêt pour Reels, TikTok et Shorts. Dessiné par du code, sans IA.',
  },
  nav: { docs: 'Documentation', playground: 'Essayer', language: 'Langue', skip: 'Aller au contenu' },
  hero: {
    title: 'Du JSON. Une vidéo.',
    lead: 'Une requête avec vos textes, vos photos et votre couleur devient un MP4 vertical, prêt pour Reels, TikTok et Shorts.',
    try: 'Créer une vidéo',
    docs: 'Lire la documentation',
    color: 'Changez primaryColor',
    colors: { vermilion: 'Vermillon', amber: 'Ambre', pine: 'Pin' },
    hint: 'Choisissez une ligne pour aller à sa scène.',
    play: 'Lire la vidéo',
    pause: 'Mettre la vidéo en pause',
    video: 'Vidéo créée par l’API à partir de la requête ci-contre',
  },
  scenes: {
    title: 'Quinze secondes, cinq scènes',
    lead: 'Le premier modèle présente un bien immobilier. Ces images sont tirées de la vidéo ci-dessus.',
    items: [
      { name: 'Ouverture', text: 'La photo qui se recadre le mieux à la verticale, et le titre.' },
      { name: 'Photos', text: 'De trois à six photos, de tout format, avec un zoom lent.' },
      { name: 'Atouts', text: 'Les chiffres que cherche l’acheteur, un par ligne.' },
      { name: 'Prix', text: 'Une couleur pleine et rien d’autre à lire.' },
      { name: 'Contact', text: 'Qui appeler, dans votre couleur.' },
    ],
  },
  same: {
    title: 'Le même JSON donne toujours la même vidéo',
    text: 'Chaque image est dessinée par du code. Aucun modèle ne devine quoi que ce soit : la vidéo validée aujourd’hui est celle que vos clients recevront demain. Les titres longs passent à la ligne ou rétrécissent, les couleurs claires et foncées restent lisibles, et rien ne se cache sous les boutons des applications.',
    specs: { size: 'Image', codec: 'Format', length: 'Durée', render: 'Temps de rendu' },
    length: 'environ 15 secondes',
    render: 'environ {seconds} secondes',
    renderNote: 'Moyenne de {runs} vidéos d’affilée sur un ordinateur à 6 cœurs.',
  },
  code: {
    title: 'Trois appels et c’est en ligne',
    steps: [
      { title: 'Créez', text: 'Envoyez le JSON. La réponse est immédiate et contient l’id.' },
      { title: 'Suivez', text: 'Consultez le statut ou laissez un webhook signé vous prévenir.' },
      { title: 'Téléchargez', text: 'Recevez un lien temporaire vers le MP4 terminé.' },
    ],
    batch: 'Tout un catalogue ? Un seul lot accepte jusqu’à 100 vidéos.',
    copy: 'Copier',
    copied: 'Copié',
  },
  security: {
    title: 'Prêt à servir derrière votre produit',
    items: [
      { title: 'Les clés ne sont jamais stockées', text: 'Nous ne gardons qu’un hash. Chaque clé a ses propres limites par mois et par minute.' },
      { title: 'Aucun accès au réseau interne', text: 'Chaque URL est revérifiée à l’ouverture de la connexion et à chaque redirection.' },
      { title: 'Des fichiers vérifiés', text: 'Le type et la taille sont lus dans les octets, pas dans le nom.' },
      { title: 'Réessayer sans doublon', text: 'Répétez la requête avec la même Idempotency-Key et recevez la première réponse.' },
      { title: 'Des webhooks fiables', text: 'Tous sont signés en HMAC et renvoyés si votre serveur est indisponible.' },
      { title: 'Privé par défaut', text: 'Chaque client ne voit que ses vidéos, et les liens de téléchargement expirent.' },
    ],
  },
  faq: {
    title: 'Questions',
    items: [
      { q: 'Utilisez-vous l’IA ?', a: 'Non. Il n’y a aucun modèle ni service d’IA. Les vidéos sont dessinées image par image par du code.' },
      { q: 'Et les photos qui ne sont pas verticales ?', a: 'Elles remplissent le cadre sans être déformées, et la caméra glisse lentement sur la partie recadrée. Les photos en portrait gardent le plus de détails.' },
      { q: 'Puis-je ajouter de la musique ?', a: 'Oui. Envoyez l’URL d’un morceau dont vous avez les droits. Il se répète s’il est court et s’éteint en fondu à la fin.' },
      { q: 'Les vidéos en échec sont-elles décomptées ?', a: 'Non. En cas d’échec, la vidéo est recréditée sur votre limite mensuelle et vous recevez la raison.' },
      { q: 'Puis-je essayer avant ?', a: 'Oui. Les clés de test produisent des vidéos complètes avec un filigrane.' },
      { q: 'Quelles langues la vidéo accepte-t-elle ?', a: 'Vos textes peuvent être dans la plupart des langues écrites en lettres latines. Les libellés intégrés existent en portugais, en anglais et en espagnol.' },
    ],
  },
  access: {
    title: 'Obtenir une clé',
    text: 'Dites-nous ce que vous voulez créer et combien de vidéos par mois. Nous répondons avec une clé de test.',
    button: 'Demander un accès',
    subject: 'Accès à Vertikal',
  },
  footer: 'Photos d’exemple issues d’Unsplash. L’agence et l’agente présentées sont fictives.',
} satisfies Messages;

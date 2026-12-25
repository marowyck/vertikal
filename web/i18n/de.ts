import type { Messages } from './en.ts';

export default {
  meta: {
    title: 'Vertikal: Hochkantvideos aus JSON',
    description: 'Texte, Fotos und eine Farbe senden. Ein MP4 in 1080x1920 erhalten, fertig für Reels, TikTok und Shorts. Per Code gezeichnet, ohne KI.',
  },
  nav: { docs: 'Dokumentation', playground: 'Ausprobieren', language: 'Sprache', skip: 'Zum Inhalt' },
  hero: {
    title: 'JSON rein. Video raus.',
    lead: 'Eine Anfrage mit deinen Texten, Fotos und deiner Farbe kommt als Hochkant-MP4 zurück, fertig für Reels, TikTok und Shorts.',
    try: 'Video erstellen',
    docs: 'Dokumentation lesen',
    color: 'primaryColor ändern',
    colors: { vermilion: 'Zinnober', amber: 'Bernstein', pine: 'Kiefer' },
    hint: 'Wähle eine Zeile, um zu ihrer Szene zu springen.',
    play: 'Video abspielen',
    pause: 'Video anhalten',
    video: 'Video, das die API aus der Anfrage daneben erstellt hat',
  },
  scenes: {
    title: 'Fünfzehn Sekunden, fünf Szenen',
    lead: 'Die erste Vorlage verkauft eine Immobilie. Diese Bilder stammen direkt aus dem Video oben.',
    items: [
      { name: 'Eröffnung', text: 'Das Foto, das hochkant am besten passt, und der Titel.' },
      { name: 'Fotos', text: 'Drei bis sechs Fotos in jedem Format, mit langsamem Zoom.' },
      { name: 'Merkmale', text: 'Die Zahlen, auf die Käufer achten, eine pro Zeile.' },
      { name: 'Preis', text: 'Volle Farbe und sonst nichts zu lesen.' },
      { name: 'Kontakt', text: 'Wen man anruft, in deiner Farbe.' },
    ],
  },
  same: {
    title: 'Gleiches JSON, immer gleiches Video',
    text: 'Jedes Bild wird per Code gezeichnet. Kein Modell rät etwas, also bekommen deine Kunden morgen genau das Video, das du heute freigibst. Lange Titel brechen um oder werden kleiner, helle und dunkle Farben bleiben lesbar, und nichts liegt unter den Schaltflächen der Apps.',
    specs: { size: 'Bild', codec: 'Format', length: 'Länge', render: 'Renderzeit' },
    length: 'etwa 15 Sekunden',
    render: 'etwa {seconds} Sekunden',
    renderNote: 'Durchschnitt aus {runs} Videos in Folge auf einem Rechner mit 6 Kernen.',
  },
  code: {
    title: 'Drei Aufrufe und du bist live',
    steps: [
      { title: 'Erstellen', text: 'JSON senden. Die Antwort kommt sofort und enthält die id.' },
      { title: 'Verfolgen', text: 'Status abfragen oder von einem signierten Webhook informiert werden.' },
      { title: 'Herunterladen', text: 'Einen temporären Link zum fertigen MP4 erhalten.' },
    ],
    batch: 'Ein ganzer Katalog? Ein einziger Stapel nimmt bis zu 100 Videos an.',
    copy: 'Kopieren',
    copied: 'Kopiert',
  },
  security: {
    title: 'Sicher genug für dein Produkt',
    items: [
      { title: 'Schlüssel werden nie gespeichert', text: 'Wir behalten nur einen Hash. Jeder Schlüssel hat eigene Limits pro Monat und Minute.' },
      { title: 'Kein Weg ins interne Netz', text: 'Jede URL wird beim Verbindungsaufbau und bei jeder Weiterleitung erneut geprüft.' },
      { title: 'Geprüfte Dateien', text: 'Typ und Größe kommen aus den Bytes, nicht aus dem Namen.' },
      { title: 'Wiederholen ohne Duplikate', text: 'Sende die Anfrage mit demselben Idempotency-Key erneut und erhalte die erste Antwort.' },
      { title: 'Verlässliche Webhooks', text: 'Alle sind mit HMAC signiert und werden wiederholt, wenn dein Server nicht erreichbar ist.' },
      { title: 'Standardmäßig privat', text: 'Kunden sehen nur ihre eigenen Videos, und Download-Links laufen ab.' },
    ],
  },
  faq: {
    title: 'Fragen',
    items: [
      { q: 'Wird KI verwendet?', a: 'Nein. Es gibt kein Modell und keinen KI-Dienst. Die Videos werden Bild für Bild per Code gezeichnet.' },
      { q: 'Was passiert mit Fotos im Querformat?', a: 'Sie füllen das Bild ohne Verzerrung, und die Kamera fährt langsam über den Ausschnitt. Hochformatfotos behalten die meisten Details.' },
      { q: 'Kann ich Musik hinzufügen?', a: 'Ja. Sende die URL eines Titels, an dem du die Rechte hast. Kurze Titel wiederholen sich, und am Ende wird ausgeblendet.' },
      { q: 'Zählen fehlgeschlagene Videos?', a: 'Nein. Schlägt ein Video fehl, wird es deinem Monatslimit gutgeschrieben, und du erfährst den Grund.' },
      { q: 'Kann ich es vorher testen?', a: 'Ja. Testschlüssel erzeugen vollständige Videos mit Wasserzeichen.' },
      { q: 'Welche Sprachen kann das Video verwenden?', a: 'Deine Texte können in den meisten Sprachen mit lateinischen Buchstaben sein. Die eingebauten Beschriftungen gibt es auf Portugiesisch, Englisch und Spanisch.' },
    ],
  },
  access: {
    title: 'Schlüssel anfordern',
    text: 'Schreib uns, was du erstellen möchtest und wie viele Videos pro Monat. Wir antworten mit einem Testschlüssel.',
    button: 'Zugang anfragen',
    subject: 'Zugang zu Vertikal',
  },
  footer: 'Beispielfotos von Unsplash. Agentur und Maklerin sind frei erfunden.',
} satisfies Messages;

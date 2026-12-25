import type { TemplateTexts } from '../../src/modules/catalog/index.ts';
import { COMMON } from '../shared/field-texts.ts';

const common = (language: string) => {
  const { logoUrl, primaryColor, musicUrl } = COMMON[language]!;
  return { logoUrl, primaryColor, musicUrl };
};

/** What the playground and the docs show for each field. English comes from the schema itself. */
export const translations: Record<string, TemplateTexts> = {
  'pt-BR': {
    name: 'História',
    description: 'De três a oito telas sobre qualquer assunto: dicas, notícias, depoimentos, avisos. De 8 a 60 segundos, conforme o tamanho do texto.',
    fields: {
      slides: { label: 'Telas', note: 'De três a oito, em ordem. Cada uma fica na tela o tempo de ser lida.' },
      'slides.title': { label: 'Título' },
      'slides.text': { label: 'Texto' },
      'slides.photoUrl': { label: 'URL da foto' },
      author: { label: 'Autor', note: 'Nome ou perfil mostrado em todas as telas.' },
      callToAction: { label: 'Chamada para ação', note: 'Acrescenta uma última tela, como “Siga para uma receita nova por semana”.' },
      contact: { label: 'Contato', note: 'Na última tela: site, telefone ou perfil. Exige a chamada para ação.' },
      ...common('pt-BR'),
    },
  },
  es: {
    name: 'Historia',
    description: 'De tres a ocho pantallas sobre cualquier tema: consejos, noticias, testimonios, avisos. De 8 a 60 segundos, según la longitud del texto.',
    fields: {
      slides: { label: 'Pantallas', note: 'De tres a ocho, en orden. Cada una permanece lo que se tarda en leerla.' },
      'slides.title': { label: 'Título' },
      'slides.text': { label: 'Texto' },
      'slides.photoUrl': { label: 'URL de la foto' },
      author: { label: 'Autor', note: 'Nombre o perfil que aparece en todas las pantallas.' },
      callToAction: { label: 'Llamada a la acción', note: 'Añade una última pantalla, como “Síguenos para una receta nueva cada semana”.' },
      contact: { label: 'Contacto', note: 'En la última pantalla: web, teléfono o perfil. Requiere la llamada a la acción.' },
      ...common('es'),
    },
  },
  fr: {
    name: 'Récit',
    description: 'De trois à huit écrans sur n’importe quel sujet : conseils, actualités, témoignages, annonces. De 8 à 60 secondes selon la longueur du texte.',
    fields: {
      slides: { label: 'Écrans', note: 'De trois à huit, dans l’ordre. Chacun reste affiché le temps d’être lu.' },
      'slides.title': { label: 'Titre' },
      'slides.text': { label: 'Texte' },
      'slides.photoUrl': { label: 'URL de la photo' },
      author: { label: 'Auteur', note: 'Nom ou profil affiché sur chaque écran.' },
      callToAction: { label: 'Appel à l’action', note: 'Ajoute un dernier écran, comme « Suivez-nous pour une recette par semaine ».' },
      contact: { label: 'Contact', note: 'Sur le dernier écran : site, téléphone ou profil. Nécessite l’appel à l’action.' },
      ...common('fr'),
    },
  },
  de: {
    name: 'Story',
    description: 'Drei bis acht Seiten zu jedem Thema: Tipps, Neuigkeiten, Stimmen, Ankündigungen. 8 bis 60 Sekunden, je nach Textlänge.',
    fields: {
      slides: { label: 'Seiten', note: 'Drei bis acht, der Reihe nach. Jede bleibt so lange, wie man zum Lesen braucht.' },
      'slides.title': { label: 'Titel' },
      'slides.text': { label: 'Text' },
      'slides.photoUrl': { label: 'Foto-URL' },
      author: { label: 'Absender', note: 'Name oder Profil, auf jeder Seite zu sehen.' },
      callToAction: { label: 'Handlungsaufruf', note: 'Fügt eine letzte Seite hinzu, etwa „Folge uns für ein neues Rezept pro Woche“.' },
      contact: { label: 'Kontakt', note: 'Auf der letzten Seite: Website, Telefon oder Profil. Braucht den Handlungsaufruf.' },
      ...common('de'),
    },
  },
  it: {
    name: 'Storia',
    description: 'Da tre a otto schermate su qualsiasi tema: consigli, notizie, testimonianze, annunci. Da 8 a 60 secondi, in base al testo.',
    fields: {
      slides: { label: 'Schermate', note: 'Da tre a otto, in ordine. Ognuna resta il tempo necessario per leggerla.' },
      'slides.title': { label: 'Titolo' },
      'slides.text': { label: 'Testo' },
      'slides.photoUrl': { label: 'URL della foto' },
      author: { label: 'Autore', note: 'Nome o profilo mostrato in ogni schermata.' },
      callToAction: { label: 'Invito all’azione', note: 'Aggiunge un’ultima schermata, come “Seguici per una ricetta nuova a settimana”.' },
      contact: { label: 'Contatto', note: 'Nell’ultima schermata: sito, telefono o profilo. Richiede l’invito all’azione.' },
      ...common('it'),
    },
  },
  ja: {
    name: 'ストーリー',
    description: 'コツ、ニュース、お客様の声、お知らせなど、どんな内容でも3〜8画面で伝えます。文章の長さに応じて8〜60秒です。',
    fields: {
      slides: { label: '画面', note: '順番に3〜8件。読むのに必要な時間だけ表示されます。' },
      'slides.title': { label: 'タイトル' },
      'slides.text': { label: '本文' },
      'slides.photoUrl': { label: '写真のURL' },
      author: { label: '作成者', note: 'すべての画面に表示される名前またはアカウントです。' },
      callToAction: { label: '行動の呼びかけ', note: '「毎週の新しいレシピはフォローで」のような最後の画面を追加します。' },
      contact: { label: '連絡先', note: '最後の画面に表示されます。行動の呼びかけが必要です。' },
      ...common('ja'),
    },
  },
};

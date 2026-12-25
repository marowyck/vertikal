import type { TemplateTexts } from '../../src/modules/catalog/index.ts';

type CommonField = 'primaryColor' | 'logoUrl' | 'musicUrl' | 'locale' | 'currency';

/** Texts of the fields that most templates share. */
export const COMMON: Record<string, Record<CommonField, TemplateTexts['fields'][string]>> = {
  'pt-BR': {
    primaryColor: { label: 'Cor principal' },
    logoUrl: { label: 'URL do logo', note: 'PNG, JPEG ou WebP. Logos transparentes ganham um fundo contrastante.' },
    musicUrl: { label: 'URL da música', note: 'MP3, M4A, WAV ou OGG. Repete se for curta e some aos poucos no final.' },
    locale: { label: 'Idioma do vídeo', note: 'Idioma dos rótulos, preços e datas dentro do vídeo.' },
    currency: { label: 'Moeda' },
  },
  es: {
    primaryColor: { label: 'Color principal' },
    logoUrl: { label: 'URL del logo', note: 'PNG, JPEG o WebP. Los logos transparentes reciben un fondo que contrasta.' },
    musicUrl: { label: 'URL de la música', note: 'MP3, M4A, WAV u OGG. Se repite si es corta y se apaga poco a poco al final.' },
    locale: { label: 'Idioma del vídeo', note: 'Idioma de las etiquetas, los precios y las fechas dentro del vídeo.' },
    currency: { label: 'Moneda' },
  },
  fr: {
    primaryColor: { label: 'Couleur principale' },
    logoUrl: { label: 'URL du logo', note: 'PNG, JPEG ou WebP. Les logos transparents reçoivent un fond contrasté.' },
    musicUrl: { label: 'URL de la musique', note: 'MP3, M4A, WAV ou OGG. Se répète si elle est courte et s’éteint en fondu à la fin.' },
    locale: { label: 'Langue de la vidéo', note: 'Langue des libellés, des prix et des dates dans la vidéo.' },
    currency: { label: 'Devise' },
  },
  de: {
    primaryColor: { label: 'Hauptfarbe' },
    logoUrl: { label: 'Logo-URL', note: 'PNG, JPEG oder WebP. Transparente Logos erhalten einen kontrastierenden Hintergrund.' },
    musicUrl: { label: 'Musik-URL', note: 'MP3, M4A, WAV oder OGG. Kurze Titel wiederholen sich, am Ende wird ausgeblendet.' },
    locale: { label: 'Sprache des Videos', note: 'Sprache der Beschriftungen, Preise und Daten im Video.' },
    currency: { label: 'Währung' },
  },
  it: {
    primaryColor: { label: 'Colore principale' },
    logoUrl: { label: 'URL del logo', note: 'PNG, JPEG o WebP. I loghi trasparenti ricevono uno sfondo a contrasto.' },
    musicUrl: { label: 'URL della musica', note: 'MP3, M4A, WAV o OGG. Se è corta si ripete, e alla fine sfuma.' },
    locale: { label: 'Lingua del video', note: 'Lingua di etichette, prezzi e date nel video.' },
    currency: { label: 'Valuta' },
  },
  ja: {
    primaryColor: { label: 'メインカラー' },
    logoUrl: { label: 'ロゴのURL', note: 'PNG、JPEG、WebP。透過ロゴには見やすい背景が付きます。' },
    musicUrl: { label: '音楽のURL', note: 'MP3、M4A、WAV、OGG。短い曲は繰り返し、最後はフェードアウトします。' },
    locale: { label: '動画の言語', note: '動画内のラベル、価格、日付の言語です。' },
    currency: { label: '通貨' },
  },
};

import type { TemplateTexts } from '../../src/modules/catalog/index.ts';
import { COMMON } from '../shared/field-texts.ts';

const common = (language: string) => {
  const { logoUrl, primaryColor, musicUrl, locale, currency } = COMMON[language]!;
  return { logoUrl, primaryColor, musicUrl, locale, currency };
};

/** What the playground and the docs show for each field. English comes from the schema itself. */
export const translations: Record<string, TemplateTexts> = {
  'pt-BR': {
    name: 'Oferta de produto',
    description: 'De 10 a 15 segundos para lojas e restaurantes: o produto, os benefícios, o preço com desconto e como comprar.',
    fields: {
      productName: { label: 'Produto', note: 'O que está em oferta.' },
      price: { label: 'Preço', note: 'Até duas casas decimais. 39.9 vira R$ 39,90.' },
      originalPrice: { label: 'Preço anterior', note: 'Maior que o preço. Aparece riscado, com o desconto já calculado.' },
      priceNote: { label: 'Observação do preço', note: 'Linha pequena sob o preço, como parcelas ou unidade.' },
      headline: { label: 'Destaque', note: 'Motivo curto para olhar agora, como “Só neste fim de semana”.' },
      benefits: { label: 'Benefícios', note: 'Até quatro, um por cena.' },
      photos: { label: 'Fotos', note: 'De uma a cinco URLs de JPEG, PNG ou WebP. A primeira abre o vídeo.' },
      callToAction: { label: 'Chamada para ação', note: 'O próximo passo, como “Peça agora”.' },
      contact: { label: 'Contato', note: 'Onde comprar: telefone, site, endereço ou perfil.' },
      validUntil: { label: 'Válido até', note: 'Último dia da oferta, no formato AAAA-MM-DD.' },
      ...common('pt-BR'),
    },
  },
  es: {
    name: 'Oferta de producto',
    description: 'De 10 a 15 segundos para tiendas y restaurantes: el producto, sus ventajas, el precio con descuento y cómo comprar.',
    fields: {
      productName: { label: 'Producto', note: 'Lo que está en oferta.' },
      price: { label: 'Precio', note: 'Hasta dos decimales. 39.9 pasa a ser R$ 39,90.' },
      originalPrice: { label: 'Precio anterior', note: 'Mayor que el precio. Aparece tachado, con el descuento ya calculado.' },
      priceNote: { label: 'Nota del precio', note: 'Línea pequeña bajo el precio, como cuotas o unidad.' },
      headline: { label: 'Destacado', note: 'Motivo breve para mirar ahora, como “Solo este fin de semana”.' },
      benefits: { label: 'Ventajas', note: 'Hasta cuatro, una por escena.' },
      photos: { label: 'Fotos', note: 'De una a cinco URL de JPEG, PNG o WebP. La primera abre el vídeo.' },
      callToAction: { label: 'Llamada a la acción', note: 'El siguiente paso, como “Pide ahora”.' },
      contact: { label: 'Contacto', note: 'Dónde comprar: teléfono, web, dirección o perfil.' },
      validUntil: { label: 'Válido hasta', note: 'Último día de la oferta, en formato AAAA-MM-DD.' },
      ...common('es'),
    },
  },
  fr: {
    name: 'Offre produit',
    description: 'De 10 à 15 secondes pour boutiques et restaurants : le produit, ses atouts, le prix remisé et comment acheter.',
    fields: {
      productName: { label: 'Produit', note: 'Ce qui est en promotion.' },
      price: { label: 'Prix', note: 'Deux décimales au maximum. 39.9 devient R$ 39,90.' },
      originalPrice: { label: 'Ancien prix', note: 'Supérieur au prix. Il apparaît barré, avec la remise calculée.' },
      priceNote: { label: 'Note sur le prix', note: 'Petite ligne sous le prix : paiement en plusieurs fois, unité…' },
      headline: { label: 'Accroche', note: 'Une raison courte de regarder maintenant, comme « Ce week-end seulement ».' },
      benefits: { label: 'Atouts', note: 'Jusqu’à quatre, un par plan.' },
      photos: { label: 'Photos', note: 'D’une à cinq URL de JPEG, PNG ou WebP. La première ouvre la vidéo.' },
      callToAction: { label: 'Appel à l’action', note: 'La prochaine étape, comme « Commandez ».' },
      contact: { label: 'Contact', note: 'Où acheter : téléphone, site, adresse ou profil.' },
      validUntil: { label: 'Valable jusqu’au', note: 'Dernier jour de l’offre, au format AAAA-MM-JJ.' },
      ...common('fr'),
    },
  },
  de: {
    name: 'Produktangebot',
    description: '10 bis 15 Sekunden für Läden und Restaurants: Produkt, Vorteile, Preis mit Rabatt und wie man kauft.',
    fields: {
      productName: { label: 'Produkt', note: 'Was im Angebot ist.' },
      price: { label: 'Preis', note: 'Höchstens zwei Nachkommastellen. Aus 39.9 wird R$ 39,90.' },
      originalPrice: { label: 'Alter Preis', note: 'Höher als der Preis. Erscheint durchgestrichen, der Rabatt wird berechnet.' },
      priceNote: { label: 'Hinweis zum Preis', note: 'Kleine Zeile unter dem Preis, etwa Raten oder Einheit.' },
      headline: { label: 'Aufhänger', note: 'Kurzer Grund, jetzt hinzusehen, etwa „Nur dieses Wochenende“.' },
      benefits: { label: 'Vorteile', note: 'Bis zu vier, einer pro Szene.' },
      photos: { label: 'Fotos', note: 'Eine bis fünf URLs von JPEG, PNG oder WebP. Die erste eröffnet das Video.' },
      callToAction: { label: 'Handlungsaufruf', note: 'Der nächste Schritt, etwa „Jetzt bestellen“.' },
      contact: { label: 'Kontakt', note: 'Wo man kauft: Telefon, Website, Adresse oder Profil.' },
      validUntil: { label: 'Gültig bis', note: 'Letzter Tag des Angebots, als JJJJ-MM-TT.' },
      ...common('de'),
    },
  },
  it: {
    name: 'Offerta prodotto',
    description: 'Da 10 a 15 secondi per negozi e ristoranti: il prodotto, i vantaggi, il prezzo scontato e come acquistare.',
    fields: {
      productName: { label: 'Prodotto', note: 'Che cosa è in offerta.' },
      price: { label: 'Prezzo', note: 'Al massimo due decimali. 39.9 diventa R$ 39,90.' },
      originalPrice: { label: 'Prezzo precedente', note: 'Più alto del prezzo. Appare barrato, con lo sconto già calcolato.' },
      priceNote: { label: 'Nota sul prezzo', note: 'Riga piccola sotto il prezzo, come rate o unità.' },
      headline: { label: 'Richiamo', note: 'Un motivo breve per guardare ora, come “Solo questo weekend”.' },
      benefits: { label: 'Vantaggi', note: 'Fino a quattro, uno per scena.' },
      photos: { label: 'Foto', note: 'Da una a cinque URL di JPEG, PNG o WebP. La prima apre il video.' },
      callToAction: { label: 'Invito all’azione', note: 'Il passo successivo, come “Ordina ora”.' },
      contact: { label: 'Contatto', note: 'Dove acquistare: telefono, sito, indirizzo o profilo.' },
      validUntil: { label: 'Valido fino al', note: 'Ultimo giorno dell’offerta, nel formato AAAA-MM-GG.' },
      ...common('it'),
    },
  },
  ja: {
    name: '商品のご案内',
    description: 'お店や飲食店向けの10〜15秒の動画です。商品、特長、割引価格、購入方法を伝えます。',
    fields: {
      productName: { label: '商品名', note: 'ご案内する商品です。' },
      price: { label: '価格', note: '小数点以下2桁まで。39.9はR$ 39,90と表示されます。' },
      originalPrice: { label: '元の価格', note: '価格より高い金額です。取り消し線付きで表示され、割引率は自動で計算されます。' },
      priceNote: { label: '価格の補足', note: '価格の下の小さな行です。分割払いや単位などを入れます。' },
      headline: { label: '見出し', note: '「今週末のみ」のような、今見る理由を短く書きます。' },
      benefits: { label: '特長', note: '4つまで。1場面に1つ表示されます。' },
      photos: { label: '写真', note: 'JPEG、PNG、WebPのURLを1〜5件。1枚目が冒頭に使われます。' },
      callToAction: { label: '行動の呼びかけ', note: '「今すぐ注文」のような次の行動です。' },
      contact: { label: '連絡先', note: '購入先です。電話、サイト、住所、アカウントなど。' },
      validUntil: { label: '有効期限', note: 'ご案内の最終日（YYYY-MM-DD）です。' },
      ...common('ja'),
    },
  },
};

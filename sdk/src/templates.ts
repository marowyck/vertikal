// Generated from the templates by scripts/build-sdk.ts. Do not edit.

/** A moving poster of about 10 to 16 seconds for events, courses and shows: the date, the title, who takes part, and how to join. */
export interface EventInviteData {
  /** Name of the event, course or show. */
  title: string;
  /** First day, as YYYY-MM-DD. */
  date: string;
  /** Last day, when the event takes more than one. */
  endDate?: string;
  /** Drawn as written, such as “7:30 pm” or “19h30”. */
  time?: string;
  /** Name of the place, or “Online”. */
  venue: string;
  city?: string;
  /** Up to six artists, speakers or topics. Default: `[]`. */
  lineup?: {
    name: string;
    role?: string;
  }[];
  /** Price or condition, such as “Free entry”. */
  admission?: string;
  /** One or two JPEG, PNG or WebP URLs. They are tinted with your colour. */
  photos: string[];
  /** What to do next, such as “Get your ticket”. */
  callToAction: string;
  /** Where to do it: website, phone or profile. */
  contact: string;
  /** PNG, JPEG or WebP. Transparent logos get a contrasting backdrop. */
  logoUrl?: string;
  primaryColor: string;
  /** MP3, M4A, WAV or OGG. Loops if short and fades out at the end. */
  musicUrl?: string;
  /** Language of the labels, prices and dates drawn in the video. Default: `"pt-BR"`. */
  locale?: 'pt-BR' | 'en' | 'es' | 'fr' | 'de' | 'it';
}

/** About 10 to 20 seconds for a vacancy: the role, where and how, the salary, what you ask and offer, and how to apply. Needs no photos. */
export interface JobOpeningData {
  /** Job title. */
  role: string;
  company: string;
  /** City, region or country. */
  location: string;
  workModel: 'onsite' | 'hybrid' | 'remote';
  /** Such as “Full time” or “Internship”. */
  contract?: string;
  /** Whole amounts. Leave max out for a fixed salary. */
  salary?: {
    min: number;
    max?: number;
    /** Default: `"month"`. */
    period?: 'hour' | 'month' | 'year';
  };
  /** Up to five short lines. Default: `[]`. */
  requirements?: string[];
  /** Up to six short lines. Default: `[]`. */
  benefits?: string[];
  /** What to do next, such as “Apply by Friday”. */
  callToAction: string;
  /** Where to apply: website, e-mail or phone. */
  contact: string;
  /** Last day to apply, as YYYY-MM-DD. */
  applyBy?: string;
  /** The team or the workplace, as JPEG, PNG or WebP. */
  photoUrl?: string;
  /** PNG, JPEG or WebP. Transparent logos get a contrasting backdrop. */
  logoUrl?: string;
  primaryColor: string;
  /** MP3, M4A, WAV or OGG. Loops if short and fades out at the end. */
  musicUrl?: string;
  /** Language of the labels, prices and dates drawn in the video. Default: `"pt-BR"`. */
  locale?: 'pt-BR' | 'en' | 'es' | 'fr' | 'de' | 'it';
  /** Default: `"BRL"`. */
  currency?: 'BRL' | 'USD' | 'EUR' | 'GBP' | 'MXN' | 'ARS' | 'CLP' | 'COP';
}

/** About 10 to 15 seconds for shops and restaurants: the product, its benefits, the price with the discount, and how to buy. */
export interface ProductOfferData {
  /** What is on offer. */
  productName: string;
  /** Up to two decimals. 39.9 becomes R$ 39,90. */
  price: number;
  /** Higher than the price. Appears struck through, with the discount worked out. */
  originalPrice?: number;
  /** Small line under the price, such as instalments or the unit. */
  priceNote?: string;
  /** Short reason to look now, such as “This weekend only”. */
  headline?: string;
  /** Up to four, one per beat of the video. Default: `[]`. */
  benefits?: string[];
  /** One to five JPEG, PNG or WebP URLs. The first one opens the video. */
  photos: string[];
  /** What to do next, such as “Order now”. */
  callToAction: string;
  /** Where to do it: phone, website, address or profile. */
  contact: string;
  /** Last day of the offer, as YYYY-MM-DD. */
  validUntil?: string;
  /** PNG, JPEG or WebP. Transparent logos get a contrasting backdrop. */
  logoUrl?: string;
  primaryColor: string;
  /** MP3, M4A, WAV or OGG. Loops if short and fades out at the end. */
  musicUrl?: string;
  /** Language of the labels, prices and dates drawn in the video. Default: `"pt-BR"`. */
  locale?: 'pt-BR' | 'en' | 'es' | 'fr' | 'de' | 'it';
  /** Default: `"BRL"`. */
  currency?: 'BRL' | 'USD' | 'EUR' | 'GBP' | 'MXN' | 'ARS' | 'CLP' | 'COP';
}

/** About 15 seconds for a real estate listing: cover, photo tour, features, price and agent contact. */
export interface PropertySpotlightData {
  /** Headline of the opening scene. */
  title: string;
  neighborhood: string;
  city: string;
  /** Whole amount, without cents. 450000 becomes R$ 450.000. */
  price: number;
  /** Zero hides this feature, as in all counters below. */
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  /** Square metres. */
  area: number;
  /** Three to six JPEG, PNG or WebP URLs, any aspect ratio. */
  photos: string[];
  /** PNG, JPEG or WebP. Transparent logos get a contrasting backdrop. */
  logoUrl?: string;
  primaryColor: string;
  agent: {
    name: string;
    phone: string;
  };
  /** MP3, M4A, WAV or OGG. Loops if short and fades out at the end. */
  musicUrl?: string;
  /** Photo used in the opening. By default, the one that keeps the most detail in a vertical crop. */
  coverPhotoIndex?: number;
  /** Language of the labels drawn in the video. Default: `"pt-BR"`. */
  locale?: 'pt-BR' | 'en' | 'es' | 'fr' | 'de' | 'it';
  /** Default: `"BRL"`. */
  currency?: 'BRL' | 'USD' | 'EUR' | 'GBP' | 'MXN' | 'ARS' | 'CLP' | 'COP';
}

/** Three to eight slides on any subject: tips, news, testimonials, announcements. From 8 to 60 seconds, depending on how much there is to read. */
export interface StoryData {
  /** Three to eight, in order. Each stays on screen for as long as it takes to read. */
  slides: {
    title: string;
    text?: string;
    photoUrl?: string;
  }[];
  /** Name or profile shown on every slide. */
  author?: string;
  /** Adds a last slide, such as “Follow for a new recipe every week”. */
  callToAction?: string;
  /** Under the last slide: website, phone or profile. Needs callToAction. */
  contact?: string;
  /** PNG, JPEG or WebP. Transparent logos get a contrasting backdrop. */
  logoUrl?: string;
  primaryColor: string;
  /** MP3, M4A, WAV or OGG. Loops if short and fades out at the end. */
  musicUrl?: string;
}

/** Fields of `data` for each template. */
export interface TemplateData {
  'event-invite': EventInviteData;
  'job-opening': JobOpeningData;
  'product-offer': ProductOfferData;
  'property-spotlight': PropertySpotlightData;
  'story': StoryData;
}

export type TemplateId = keyof TemplateData;

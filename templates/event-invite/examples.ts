import type { EventData } from './schema.ts';

/** What changes in example.json for each language of the playground. */
export const examples: Record<string, Partial<EventData>> = {
  en: {
    title: 'High Tide Festival',
    time: '5 pm',
    venue: 'Dunes Park',
    city: 'Galveston',
    lineup: [
      { name: 'Luna Nogueira', role: 'Samba meets electric guitar' },
      { name: 'Trio Faro', role: 'Instrumental folk' },
      { name: 'DJ Caju', role: 'Closing Saturday night' },
      { name: 'Harbour Choir' },
    ],
    admission: 'Free entry',
    callToAction: 'Save your spot',
    contact: 'hightide.example',
    locale: 'en',
  },
  es: {
    title: 'Festival Marea Alta',
    time: '17:00 h',
    venue: 'Parque de las Dunas',
    city: 'Cádiz',
    lineup: [
      { name: 'Luna Nogueira', role: 'Samba y guitarra eléctrica' },
      { name: 'Trio Faro', role: 'Folk instrumental' },
      { name: 'DJ Caju', role: 'Cierre del sábado' },
      { name: 'Coro del Puerto' },
    ],
    admission: 'Entrada gratuita',
    callToAction: 'Reserva tu plaza',
    contact: 'mareaalta.example',
    locale: 'es',
  },
  fr: {
    title: 'Festival Marée Haute',
    time: '17h',
    venue: 'Parc des Dunes',
    city: 'Biarritz',
    lineup: [
      { name: 'Luna Nogueira', role: 'Samba et guitare électrique' },
      { name: 'Trio Faro', role: 'Folk instrumental' },
      { name: 'DJ Caju', role: 'Clôture du samedi' },
      { name: 'Chœur du Port' },
    ],
    admission: 'Entrée libre',
    callToAction: 'Réservez votre place',
    contact: 'mareehaute.example',
    locale: 'fr',
  },
  de: {
    title: 'Hochwasser Festival',
    time: '17 Uhr',
    venue: 'Dünenpark',
    city: 'Kiel',
    lineup: [
      { name: 'Luna Nogueira', role: 'Samba trifft E-Gitarre' },
      { name: 'Trio Faro', role: 'Instrumentaler Folk' },
      { name: 'DJ Caju', role: 'Abschluss am Samstag' },
      { name: 'Hafenchor' },
    ],
    admission: 'Eintritt frei',
    callToAction: 'Sichere dir deinen Platz',
    contact: 'hochwasser.example',
    locale: 'de',
  },
  it: {
    title: 'Festival Alta Marea',
    time: 'ore 17',
    venue: 'Parco delle Dune',
    city: 'Rimini',
    lineup: [
      { name: 'Luna Nogueira', role: 'Samba e chitarra elettrica' },
      { name: 'Trio Faro', role: 'Folk strumentale' },
      { name: 'DJ Caju', role: 'Chiusura del sabato' },
      { name: 'Coro del Porto' },
    ],
    admission: 'Ingresso gratuito',
    callToAction: 'Prenota il tuo posto',
    contact: 'altamarea.example',
    locale: 'it',
  },
};

// The bundled fonts have no Japanese characters yet, so a Japanese example would be refused.
examples.ja = examples.en!;

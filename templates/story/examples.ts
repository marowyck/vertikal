import type { StoryData } from './schema.ts';

/** What changes in example.json for each language of the playground. */
export const examples: Record<string, Partial<StoryData>> = {
  en: {
    slides: [
      { title: 'Three mistakes that ruin coffee at home', photoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1800&q=80&fm=jpg' },
      { title: 'Boiling water', text: 'Above 96 °C, water burns the grounds and turns bitter. Wait one minute after it boils.' },
      { title: 'Coffee ground weeks ago', text: 'The aroma is gone in a few days. Buy whole beans and grind only what you need.', photoUrl: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1800&q=80&fm=jpg' },
      { title: 'Guessing the amount', text: 'Use 10 g of coffee for every 160 ml of water. A simple scale is enough.' },
    ],
    author: 'Calm Roast',
    callToAction: 'Save this for your next cup',
    contact: '@calmroast',
  },
  es: {
    slides: [
      { title: 'Tres errores que arruinan el café en casa', photoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1800&q=80&fm=jpg' },
      { title: 'Agua hirviendo', text: 'Por encima de 96 °C el agua quema el café y amarga. Espera un minuto después de hervir.' },
      { title: 'Café molido hace semanas', text: 'El aroma se va en pocos días. Compra en grano y muele solo lo que vas a usar.', photoUrl: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1800&q=80&fm=jpg' },
      { title: 'Medir a ojo', text: 'Usa 10 g de café por cada 160 ml de agua. Basta una balanza sencilla.' },
    ],
    author: 'Tueste Sereno',
    callToAction: 'Guárdalo para tu próximo café',
    contact: '@tuestesereno',
  },
  fr: {
    slides: [
      { title: 'Trois erreurs qui gâchent le café à la maison', photoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1800&q=80&fm=jpg' },
      { title: 'L’eau bouillante', text: 'Au-dessus de 96 °C, l’eau brûle la mouture et devient amère. Attendez une minute après l’ébullition.' },
      { title: 'Un café moulu depuis des semaines', text: 'L’arôme disparaît en quelques jours. Achetez en grains et moulez juste ce qu’il faut.', photoUrl: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1800&q=80&fm=jpg' },
      { title: 'Doser à l’œil', text: 'Comptez 10 g de café pour 160 ml d’eau. Une simple balance suffit.' },
    ],
    author: 'Torréfaction Sereine',
    callToAction: 'À garder pour le prochain café',
    contact: '@torrefactionsereine',
  },
  de: {
    slides: [
      { title: 'Drei Fehler, die Kaffee zu Hause verderben', photoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1800&q=80&fm=jpg' },
      { title: 'Kochendes Wasser', text: 'Über 96 °C verbrennt das Wasser das Pulver und wird bitter. Warte nach dem Kochen eine Minute.' },
      { title: 'Vor Wochen gemahlen', text: 'Das Aroma ist nach wenigen Tagen weg. Kaufe ganze Bohnen und mahle nur, was du brauchst.', photoUrl: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1800&q=80&fm=jpg' },
      { title: 'Nach Augenmaß', text: 'Nimm 10 g Kaffee auf 160 ml Wasser. Eine einfache Waage reicht.' },
    ],
    author: 'Ruhige Röstung',
    callToAction: 'Merk dir das für den nächsten Kaffee',
    contact: '@ruhigeroestung',
  },
  it: {
    slides: [
      { title: 'Tre errori che rovinano il caffè a casa', photoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1800&q=80&fm=jpg' },
      { title: 'Acqua bollente', text: 'Oltre i 96 °C l’acqua brucia la polvere e diventa amara. Aspetta un minuto dopo il bollore.' },
      { title: 'Caffè macinato da settimane', text: 'L’aroma svanisce in pochi giorni. Compra in grani e macina solo quello che usi.', photoUrl: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1800&q=80&fm=jpg' },
      { title: 'Dosi a occhio', text: 'Usa 10 g di caffè ogni 160 ml d’acqua. Basta una bilancia semplice.' },
    ],
    author: 'Tosta Serena',
    callToAction: 'Salvalo per il prossimo caffè',
    contact: '@tostaserena',
  },
};

// The bundled fonts have no Japanese characters yet, so a Japanese example would be refused.
examples.ja = examples.en!;

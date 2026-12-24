// All copy lives here so the founders can edit it in one place.
// Everything marked DRAFT was written as a starting point and should be reviewed.

export const BRAND = {
  name: 'Drink Mischif',
  tagline: 'Never fit the mould.', // DRAFT
  email: 'hello@drinkmischif.com', // PLACEHOLDER: confirm real inbox
  currency: 'INR',
};

// To add a flavour: copy one block below and give it a unique id, name, short name, price,
// colours and can image. Everything on the site (hero, shop, cart, links) builds itself from
// this list. The 3D can label art is drawn per flavour in src/shared/label.js; a new flavour
// uses the lemon artwork until its own fruit drawing / print file is added there.
//   colour: the flat flavour colour (hero colour field, shop background, buttons)
//   tint:   a pale version of it (giant backdrop word in the shop section)
export const FLAVOURS = [
  {
    id: 'lemon',
    sku: 'MSC-LEMON-330',
    name: 'Classic Lemonade',
    short: 'Lemon',
    lines: ['CLASSIC', 'LEMONADE'],
    price: 120,
    accent: '#f5d90a',
    accentDeep: '#b88a00',
    colour: '#f2de5c',
    tint: '#fffbe6',
    glow: 'rgba(245, 217, 10, 0.32)',
    image: 'img/can-lemon.webp',
    // DRAFT copy
    blurb: 'Sharp, bright, unapologetic.',
    description: 'Real lemon, ice-cold fizz, zero sugar. Sharp, clean, impossible to put down.',
    notes: ['Zesty lemon', 'Crisp fizz', 'Clean finish'],
    specs: [
      ['Size', '330 ml'],
      ['Sugar', 'Zero'],
      ['Flavour', 'Lemon'],
    ],
  },
  {
    id: 'guava',
    sku: 'MSC-GUAVA-330',
    name: 'Spicy Guava',
    short: 'Guava',
    lines: ['SPICY GUAVA', 'LEMONADE'],
    price: 120,
    accent: '#ff3d7f',
    accentDeep: '#9fdc4c',
    colour: '#ea638c',
    tint: '#fff0f5',
    glow: 'rgba(255, 61, 127, 0.30)',
    image: 'img/can-guava.webp',
    // DRAFT copy
    blurb: 'Sweet heat. Zero sugar.',
    description: 'Ripe pink guava up front, slow chilli heat behind. Zero sugar.',
    notes: ['Ripe guava', 'Slow chilli heat', 'Lemon zing'],
    specs: [
      ['Size', '330 ml'],
      ['Sugar', 'Zero'],
      ['Flavour', 'Guava + chilli'],
    ],
  },
];

export const ABOUT = {
  title: 'About us',
  lead: 'Two friends. One obsession.',
  teaser:
    'Meet <strong>Nimay Parikh</strong> and <strong>Rishab Jiandani</strong>. Gym regulars who think twice before adding sugar to literally anything, so they made a lemonade that’s actually good for you.',
  body: [
    'Meet Nimay Parikh and Rishab Jiandani. One studied psychology at KC, the other finance at Jai Hind. Different degrees, different career experiments, but somehow the same brain.',
    "We're both gym regulars, health-conscious (most of the time) and the kind of people who think twice before ordering a beer or adding sugar to literally anything. Except, of course, when it comes to our Friday ritual of heading to 145 KG.",
    "Somewhere between all the overthinking and thirst for something refreshing, we thought: why isn't there a lemonade that's actually good for you? And that's how Drink Mischif happened. High electrolytes, high vitamins, zero sugar. All the good stuff, none of the unnecessary.",
  ],
  founders: [
    { name: 'Nimay Parikh', initials: 'NP', study: 'Psychology, KC College', accent: 'lemon' },
    { name: 'Rishab Jiandani', initials: 'RJ', study: 'Finance, Jai Hind College', accent: 'guava' },
  ],
};

export const CONTACT = {
  title: 'Contact',
  lead: 'Stockists, collabs or love letters. We read everything.', // DRAFT
};

export const formatPrice = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: BRAND.currency,
    maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);

export const flavourById = (id) => FLAVOURS.find((f) => f.id === id);

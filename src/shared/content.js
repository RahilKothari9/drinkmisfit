// All copy lives here so the founders can edit it in one place.
// Everything marked DRAFT was written as a starting point and should be reviewed.

export const BRAND = {
  name: 'Drink Misfit',
  tagline: 'Never fit the mould.', // DRAFT
  email: 'hello@drinkmisfit.com', // PLACEHOLDER: confirm real inbox
  currency: 'INR',
};

export const FLAVOURS = [
  {
    id: 'lemon',
    sku: 'MSF-LEMON-330',
    name: 'Classic Lemonade',
    short: 'Lemon',
    lines: ['CLASSIC', 'LEMONADE'],
    price: 120,
    accent: '#f5d90a',
    accentDeep: '#b88a00',
    glow: 'rgba(245, 217, 10, 0.32)',
    image: 'img/can-lemon.webp',
    // DRAFT copy
    blurb: 'Sharp, bright, unapologetic.',
    description:
      'Real lemon, ice-cold fizz and not a gram of sugar. Tart up front, clean at the finish, impossible to put down. The lemonade you grew up with, minus the rules.',
    notes: ['Zesty lemon', 'Crisp fizz', 'Clean finish'],
    specs: [
      ['Size', '330 ml'],
      ['Sugar', 'Zero'],
      ['Flavour', 'Lemon'],
    ],
  },
  {
    id: 'guava',
    sku: 'MSF-GUAVA-330',
    name: 'Spicy Guava',
    short: 'Guava',
    lines: ['SPICY GUAVA', 'LEMONADE'],
    price: 120,
    accent: '#ff3d7f',
    accentDeep: '#9fdc4c',
    glow: 'rgba(255, 61, 127, 0.30)',
    image: 'img/can-guava.webp',
    // DRAFT copy
    blurb: 'Sweet heat. Zero sugar.',
    description:
      'Lush pink guava hits first, then a slow chilli burn sneaks up behind it. Tropical, fiery and a little bit wrong in all the right ways. The lemonade that refuses to behave.',
    notes: ['Ripe guava', 'Slow chilli heat', 'Lemon zing'],
    specs: [
      ['Size', '330 ml'],
      ['Sugar', 'Zero'],
      ['Flavour', 'Guava + chilli'],
    ],
  },
];

// DRAFT copy
export const ABOUT = {
  title: 'About us',
  lead: 'Lemonade got boring. So we broke it.',
  body: [
    'Misfit started with one complaint: every lemonade on the shelf tasted the same. Too sweet, too safe, too polite. So we went the other way.',
    'Real fruit. Zero sugar. Flavours that don\u2019t ask for permission. Two cans, one attitude, made for anyone who never fit the mould and never wanted to.',
  ],
};

export const CONTACT = {
  title: 'Contact',
  lead: 'Stockists, collabs, or just want to say hi? Drop us a line.', // DRAFT
};

export const formatPrice = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: BRAND.currency,
    maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);

export const flavourById = (id) => FLAVOURS.find((f) => f.id === id);

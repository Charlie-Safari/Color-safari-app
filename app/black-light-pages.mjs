// Stable IDs double as private asset keys. Each standalone has its own draft history.
export const blackLightPages = [
  { id: 'octopus-reef', title: 'Psychedelic Octopus Reef', level: 'Easy', width: 1102, height: 1427,
    description: 'A smiling octopus curls its arms above a flower-filled reef.' },
  { id: 'pearl-sisters', title: 'Pearl Sisters', level: 'Easy', width: 1102, height: 1427,
    description: 'Two mermaids cradle a pearl between their flowing tails.' },
  { id: 'earthrise-boogie', title: 'Earthrise Boogie', level: 'Easy', width: 1103, height: 1426,
    description: 'A shooting star sweeps over the Americas.' },
  { id: 'greetings-from-orbit', title: 'Greetings from Orbit', level: 'Easy', width: 1102, height: 1427,
    description: 'Two aliens beam up a surprised daisy.' },
  { id: 'soho-soundcheck', title: 'Soho Soundcheck', level: 'Intermediate', width: 1103, height: 1426,
    description: 'A 1960s London rock trio plays beneath Big Ben.' },
  { id: 'blue-ridge-daydream', title: 'Blue Ridge Daydream', level: 'Intermediate', width: 1102, height: 1427,
    description: 'A flower-hatted hiker follows a winding Appalachian mountain trail.' },
  { id: 'canopy-duet', title: 'Canopy Duet', level: 'Intermediate', width: 1102, height: 1427,
    description: 'A toucan and macaw face one another among hibiscus flowers.' },
  { id: 'firefly-lane', title: 'Firefly Lane', level: 'Most Difficult', width: 1103, height: 1426,
    description: 'Tiny winged fae light their mushroom cottages in an enchanted forest.' },
  { id: 'elves-of-the-skywood', title: 'Elves of the Skywood', level: 'Most Difficult', width: 1102, height: 1427,
    description: 'Two elves cross a bridge above waterfalls in a treetop village.' },
  { id: 'prism-overdrive', title: 'Prism Overdrive', level: 'Most Difficult', width: 1103, height: 1426,
    description: 'A ribbon racetrack winds through stars, crystals and a hexagonal portal.' },
].map(page => ({
  ...page, slug: 'black-light-' + page.id, tokenCost: 1, royalCost: 1, blackLight: true,
  thumbnail: 'assets/black-light/' + page.id + '.webp',
  tags: ['Black Light', page.title, 'Psychedelic', page.level],
}));

// PostgreSQL serializes a non-expiring timestamp as the string "infinity".
export const ownedForLife = expiry => expiry === 'infinity';
export const hasBlackLightAccess = expiry => ownedForLife(expiry) ||
  (typeof expiry === 'string' && Date.parse(expiry) > Date.now());

// Starfall Sigils — the card pool. Every card belongs to one of four
// sigils (Ember, Tide, Grove, Star). Creatures fight on the board with
// attack/health; spells resolve at once. Keywords: Guard (must be
// attacked first), Swift (may attack the turn it is played), Drain
// (heals its hero for the damage it deals), Surge (draws a card when
// played). Costs are paid in mana, which grows by one each round.

export const SIGILS = {
  ember: { name: 'Ember', color: '#ff7a3c', deep: '#7a2408' },
  tide:  { name: 'Tide',  color: '#39c2d7', deep: '#0a4a63' },
  grove: { name: 'Grove', color: '#7ed957', deep: '#1e5c26' },
  star:  { name: 'Star',  color: '#ffd94d', deep: '#7a5a08' },
  void:  { name: 'Void',  color: '#b388ff', deep: '#3d1a78' },
};

const C = (id, name, sigil, cost, atk, hp, kw, text) =>
  ({ id, name, sigil, cost, atk, hp, kw: kw || [], text: text || '', kind: 'creature' });
const S = (id, name, sigil, cost, effect, amount, text) =>
  ({ id, name, sigil, cost, effect, amount, text, kind: 'spell' });

export const CARD_POOL = [
  C('spark-imp',    'Spark Imp',        'ember', 1, 2, 1, ['swift'], 'Swift. A grin made of cinders.'),
  C('cinder-hound', 'Cinder Hound',     'ember', 2, 3, 2, [], 'It fetches whatever burns.'),
  C('ash-warden',   'Ash Warden',       'ember', 3, 2, 5, ['guard'], 'Guard. The gate remembers fire.'),
  C('magma-brute',  'Magma Brute',      'ember', 5, 6, 5, [], 'Slow steps, sudden weather.'),
  C('phoenix-kin',  'Phoenix Kin',      'ember', 6, 5, 6, ['drain'], 'Drain. Warmth, returned.'),
  C('tide-sprite',  'Tide Sprite',      'tide',  1, 1, 2, ['surge'], 'Surge: draw a card.'),
  C('reef-sentinel','Reef Sentinel',    'tide',  2, 1, 4, ['guard'], 'Guard. Coral does not blink.'),
  C('wave-rider',   'Wave Rider',       'tide',  3, 4, 3, ['swift'], 'Swift. Arrives with the swell.'),
  C('deep-leviathan','Deep Leviathan',  'tide',  7, 8, 8, [], 'The harbour bell tolls itself.'),
  C('sprout-fox',   'Sprout Fox',       'grove', 1, 1, 1, ['surge'], 'Surge: draw a card.'),
  C('thornback',    'Thornback Boar',   'grove', 3, 3, 4, [], 'Every hug is negotiated.'),
  C('elder-treant', 'Elder Treant',     'grove', 5, 4, 8, ['guard'], 'Guard. Older than the road.'),
  C('moon-stag',    'Moon Stag',        'grove', 4, 4, 5, ['drain'], 'Drain. It drinks the dew of wounds.'),
  C('star-acolyte', 'Star Acolyte',     'star',  2, 2, 3, [], 'She charts falling light.'),
  C('comet-lancer', 'Comet Lancer',     'star',  4, 5, 3, ['swift'], 'Swift. A lance with a tail of fire.'),
  C('nova-seraph',  'Nova Seraph',      'star',  8, 8, 8, ['drain', 'guard'], 'Guard, Drain. The last light, standing.'),
  C('gloom-rat',    'Gloom Rat',        'void',  1, 2, 1, [], 'It nests in forgotten wishes.'),
  C('void-reaper',  'Void Reaper',      'void',  4, 4, 4, ['drain'], 'Drain. The scythe is a question.'),
  S('ember-bolt',   'Ember Bolt',       'ember', 2, 'damage', 3, 'Deal 3 damage to any target.'),
  S('starfall',     'Starfall',         'star',  5, 'damageAllEnemy', 3, 'Deal 3 damage to all enemy creatures.'),
  S('tide-mend',    'Tide Mend',        'tide',  2, 'heal', 6, 'Restore 6 health to your hero.'),
  S('grove-bloom',  'Grove Bloom',      'grove', 3, 'buffAll', 2, 'Give your creatures +2/+2.'),
  S('void-insight', 'Void Insight',     'void',  3, 'draw', 2, 'Draw 2 cards.'),
  S('sigil-surge',  'Sigil Surge',      'star',  0, 'mana', 2, 'Gain 2 mana this turn.'),
];

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map(c => [c.id, c]));

// A 32-card duelling deck: pairs of the early game, single finishers.
const RECIPE = [
  ['spark-imp', 2], ['tide-sprite', 2], ['sprout-fox', 2], ['gloom-rat', 2],
  ['cinder-hound', 2], ['reef-sentinel', 2], ['star-acolyte', 2],
  ['ash-warden', 1], ['wave-rider', 1], ['thornback', 1], ['ember-bolt', 2],
  ['tide-mend', 1], ['moon-stag', 1], ['comet-lancer', 1], ['void-reaper', 1],
  ['magma-brute', 1], ['elder-treant', 1], ['starfall', 1], ['sigil-surge', 1],
  ['phoenix-kin', 1], ['deep-leviathan', 1], ['nova-seraph', 1],
  ['void-insight', 1], ['grove-bloom', 1],
];

export function buildDeck() {
  const deck = [];
  for (const [id, n] of RECIPE) for (let i = 0; i < n; i++) deck.push(id);
  return deck;
}

// cards.js — the four banners and every card in Starfall Court.
//
// A card definition is plain data: banner (its suit), cost in starlight,
// attack/health for minions, keywords, and an optional battlecry or spell
// effect named by `effect`. The engine (engine.js) interprets the effects;
// the renderer (render.js) paints the face from the same data, so a card
// can never show numbers the rules do not use.

export const BANNERS = {
  ember: { name: 'Ember', glyph: '◆', colour: '#e4572e', deep: '#7a2410', pale: '#ffd9c4' },
  tide:  { name: 'Tide',  glyph: '●', colour: '#2e86e4', deep: '#123a63', pale: '#cfe8ff' },
  grove: { name: 'Grove', glyph: '▲', colour: '#3fa34d', deep: '#17451f', pale: '#d8f3dc' },
  star:  { name: 'Star',  glyph: '✦', colour: '#8b5cf6', deep: '#3b1d73', pale: '#e9defc' },
  court: { name: 'Court', glyph: '♜', colour: '#c9a227', deep: '#5c4708', pale: '#f7ecc8' },
};

// Keyword glossary shown on card faces and in the help overlay.
export const KEYWORDS = {
  guard:  { label: 'Guard',  text: 'Enemies must attack this first.' },
  swift:  { label: 'Swift',  text: 'Can attack the turn it arrives.' },
  aegis:  { label: 'Aegis',  text: 'Ignores the first damage it takes.' },
  venom:  { label: 'Venom',  text: 'Destroys any minion it wounds.' },
  leech:  { label: 'Leech',  text: 'Heals your hero as it deals damage.' },
  rally:  { label: 'Rally',  text: 'Battlecry: your other minions gain +1 attack.' },
};

// Minion pool. `art` is a large glyph painted as the card's portrait —
// every portrait is drawn from type and gradients, never an image file.
export const MINIONS = [
  { id: 'cinder-squire',   name: 'Cinder Squire',   banner: 'ember', cost: 1, atk: 2, hp: 1, art: '♟', keywords: [],            text: 'First to the fire, last to leave it.' },
  { id: 'tidepool-adept',  name: 'Tidepool Adept',  banner: 'tide',  cost: 1, atk: 1, hp: 3, art: '♙', keywords: [],            text: 'Reads fortunes in the shallows.' },
  { id: 'bramble-warden',  name: 'Bramble Warden',  banner: 'grove', cost: 2, atk: 1, hp: 5, art: '♜', keywords: ['guard'],     text: 'The hedge that walks.' },
  { id: 'starling-scout',  name: 'Starling Scout',  banner: 'star',  cost: 2, atk: 3, hp: 2, art: '♞', keywords: ['swift'],     text: 'Arrives before the echo of her wings.' },
  { id: 'ember-duelist',   name: 'Ember Duelist',   banner: 'ember', cost: 3, atk: 4, hp: 3, art: '♝', keywords: [],            text: 'Every scar a signature.' },
  { id: 'drowned-knight',  name: 'Drowned Knight',  banner: 'tide',  cost: 3, atk: 3, hp: 4, art: '♞', keywords: ['aegis'],     text: 'The river kept his oath for him.' },
  { id: 'mossback-elder',  name: 'Mossback Elder',  banner: 'grove', cost: 3, atk: 2, hp: 6, art: '♜', keywords: ['leech'],     text: 'Old roots drink deep.' },
  { id: 'comet-herald',    name: 'Comet Herald',    banner: 'star',  cost: 4, atk: 4, hp: 4, art: '♛', keywords: ['rally'],     text: 'Battlecry: your other minions gain +1 attack.' },
  { id: 'ashen-lancer',    name: 'Ashen Lancer',    banner: 'ember', cost: 4, atk: 5, hp: 3, art: '♞', keywords: ['swift'],     text: 'A lance of cooled cinder, still warm.' },
  { id: 'pearl-bastion',   name: 'Pearl Bastion',   banner: 'tide',  cost: 4, atk: 2, hp: 8, art: '♜', keywords: ['guard', 'aegis'], text: 'Built from everything the sea gave back.' },
  { id: 'thornmother',     name: 'Thornmother',     banner: 'grove', cost: 5, atk: 4, hp: 6, art: '♛', keywords: ['venom'],     text: 'Her garden has no gate. It has teeth.' },
  { id: 'void-cartographer', name: 'Void Cartographer', banner: 'star', cost: 5, atk: 5, hp: 5, art: '♝', keywords: [],        text: 'Battlecry: draw a card.', effect: 'draw1' },
  { id: 'magma-colossus',  name: 'Magma Colossus',  banner: 'ember', cost: 6, atk: 7, hp: 6, art: '♜', keywords: [],            text: 'The mountain, standing up to stretch.' },
  { id: 'leviathan-calf',  name: 'Leviathan Calf',  banner: 'tide',  cost: 6, atk: 6, hp: 8, art: '♞', keywords: ['guard'],     text: 'Only a calf. The court holds its breath.' },
  { id: 'worldroot-avatar', name: 'Worldroot Avatar', banner: 'grove', cost: 7, atk: 8, hp: 8, art: '♛', keywords: ['leech', 'guard'], text: 'When it kneels, forests bow back.' },
  { id: 'fallen-star',     name: 'The Fallen Star', banner: 'star',  cost: 8, atk: 9, hp: 9, art: '✦', keywords: ['aegis', 'swift'], text: 'It chose this court. It chose you.' },
  { id: 'court-champion',  name: 'Court Champion',  banner: 'court', cost: 4, atk: 4, hp: 5, art: '♞', keywords: [],            text: 'Sworn to whichever banner still flies.' },
  { id: 'banner-bearer',   name: 'Banner Bearer',   banner: 'court', cost: 2, atk: 2, hp: 3, art: '⚑', keywords: ['rally'],     text: 'Battlecry: your other minions gain +1 attack.' },
];

// Spell pool. `effect` names the engine routine; `needsTarget` spells ask
// the player to click a minion or hero after choosing the card.
export const SPELLS = [
  { id: 'kindled-bolt',    name: 'Kindled Bolt',    banner: 'ember', cost: 2, art: '⚡', effect: 'damage3',  needsTarget: true,  text: 'Deal 3 damage to any target.' },
  { id: 'tidal-mending',   name: 'Tidal Mending',   banner: 'tide',  cost: 2, art: '✚', effect: 'heal6',    needsTarget: false, text: 'Restore 6 life to your hero. Draw a card.' },
  { id: 'grove-blessing',  name: 'Grove Blessing',  banner: 'grove', cost: 3, art: '❀', effect: 'buffAll',  needsTarget: false, text: 'Your minions gain +1/+2.' },
  { id: 'starfall-barrage', name: 'Starfall Barrage', banner: 'star', cost: 5, art: '☄', effect: 'damageAll2', needsTarget: false, text: 'Deal 2 damage to all enemy minions.' },
  { id: 'court-decree',    name: 'Court Decree',    banner: 'court', cost: 3, art: '♜', effect: 'armorDraw', needsTarget: false, text: 'Gain 5 armor. Draw a card.' },
  { id: 'ember-surge',     name: 'Ember Surge',     banner: 'ember', cost: 1, art: '♨', effect: 'buffOne',  needsTarget: true,  text: 'Give a friendly minion +3 attack this duel.' },
];

export const ALL_CARDS = [...MINIONS, ...SPELLS];
export const cardById = (id) => ALL_CARDS.find((c) => c.id === id);
export const isSpell = (card) => SPELLS.some((s) => s.id === card.id);

// A 24-card deck: two copies of the early curve, single legends at the top,
// so every duel opens differently but nobody draws a dead hand of giants.
export function buildDeckList() {
  const list = [];
  const add = (id, n) => { for (let i = 0; i < n; i++) list.push(id); };
  add('cinder-squire', 2); add('tidepool-adept', 1); add('bramble-warden', 2);
  add('starling-scout', 2); add('banner-bearer', 1); add('ember-duelist', 2);
  add('drowned-knight', 1); add('mossback-elder', 1); add('kindled-bolt', 2);
  add('tidal-mending', 1); add('comet-herald', 1); add('ashen-lancer', 1);
  add('pearl-bastion', 1); add('court-champion', 1); add('starfall-barrage', 1);
  add('thornmother', 1); add('void-cartographer', 1); add('magma-colossus', 1);
  add('fallen-star', 1);
  return list; // 24 cards
}

// The Regent's deck leans on guards and late weight — a wall you must
// dismantle, readable enough to plan around.
export function buildRegentDeckList() {
  const list = [];
  const add = (id, n) => { for (let i = 0; i < n; i++) list.push(id); };
  add('tidepool-adept', 2); add('bramble-warden', 2); add('cinder-squire', 1);
  add('drowned-knight', 2); add('mossback-elder', 2); add('kindled-bolt', 1);
  add('pearl-bastion', 2); add('court-champion', 2); add('court-decree', 1);
  add('thornmother', 1); add('leviathan-calf', 1); add('starfall-barrage', 1);
  add('magma-colossus', 1); add('banner-bearer', 1); add('ember-duelist', 2);
  add('starling-scout', 1);
  add('tidal-mending', 1);
  return list; // 24 cards
}

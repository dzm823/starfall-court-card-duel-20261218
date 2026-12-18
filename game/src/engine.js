// engine.js — the rules of Starfall Court, with no DOM in sight.
//
// A match is two heroes (you and the Pale Regent), each with a deck, hand,
// board of at most five minions, life, armor and starlight crystals.
// Functions here mutate the match and append human-readable events to
// match.events; the UI drains those events for the battle log, floating
// damage numbers and sound cues. Keeping rules pure makes the AI honest:
// it plans with exactly the same legality checks the player is held to.

import { cardById, isSpell, buildDeckList, buildRegentDeckList } from './cards.js';

export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const MAX_MANA = 8;

// Small seeded RNG (mulberry32) so a duel can be replayed from its seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

let uidCounter = 1;
function makeMinion(cardId) {
  const def = cardById(cardId);
  return {
    uid: uidCounter++,
    cardId,
    name: def.name,
    banner: def.banner,
    atk: def.atk,
    hp: def.hp,
    maxHp: def.hp,
    keywords: [...(def.keywords || [])],
    aegisUp: (def.keywords || []).includes('aegis'),
    ready: (def.keywords || []).includes('swift'),
    justArrived: true,
  };
}

function makeHero(name, life, deckIds, rng) {
  return {
    name,
    life,
    maxLife: life,
    armor: 0,
    mana: 0,
    manaCap: 0,
    deck: shuffle(deckIds, rng),
    hand: [],
    board: [],
    fatigue: 0,
  };
}

export const DIFFICULTIES = {
  squire:    { foeLife: 20, foeHand: 4, label: 'Squire' },
  regent:    { foeLife: 26, foeHand: 5, label: 'Regent' },
  nightmare: { foeLife: 32, foeHand: 6, label: 'Nightmare' },
};

export function createMatch(difficulty = 'regent', seed = Date.now() % 2147483647) {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.regent;
  const match = {
    difficulty,
    seed,
    rng,
    round: 0,
    active: 'me',
    over: false,
    winner: null,
    events: [],
    stats: { cardsPlayed: 0, damageDealt: 0, minionsSlain: 0, spellsCast: 0 },
    me: makeHero('You', 26, buildDeckList(), rng),
    foe: makeHero('The Pale Regent', diff.foeLife, buildRegentDeckList(), rng),
  };
  for (let i = 0; i < 4; i++) drawCard(match, 'me', true);
  for (let i = 0; i < diff.foeHand; i++) drawCard(match, 'foe', true);
  startTurn(match, 'me');
  return match;
}

export const other = (side) => (side === 'me' ? 'foe' : 'me');
export const heroName = (match, side) => (side === 'me' ? 'You' : 'The Pale Regent');

function log(match, text, kind = 'info') {
  match.events.push({ kind, text });
}

export function drawCard(match, side, silent = false) {
  const hero = match[side];
  if (hero.deck.length === 0) {
    hero.fatigue += 1;
    damageHero(match, side, hero.fatigue, 'fatigue');
    log(match, `${heroName(match, side)} ${side === 'me' ? 'draw' : 'draws'} from an empty deck — fatigue ${hero.fatigue}!`, 'hurt');
    return null;
  }
  const cardId = hero.deck.pop();
  if (hero.hand.length >= HAND_LIMIT) {
    log(match, `${heroName(match, side)} ${side === 'me' ? 'burn' : 'burns'} ${cardById(cardId).name} — hand full.`, 'info');
    return null;
  }
  hero.hand.push(cardId);
  if (!silent) match.events.push({ kind: 'draw', side, text: side === 'me' ? `You draw ${cardById(cardId).name}.` : 'The Regent draws a card.' });
  return cardId;
}

export function startTurn(match, side) {
  match.active = side;
  if (side === 'me') match.round += 1;
  const hero = match[side];
  hero.manaCap = Math.min(MAX_MANA, hero.manaCap + 1);
  hero.mana = hero.manaCap;
  for (const minion of hero.board) {
    minion.ready = true;
    minion.justArrived = false;
  }
  if (match.round > 1 || side === 'foe') drawCard(match, side);
  log(match, side === 'me' ? `— Round ${match.round}: your turn (${hero.mana} starlight) —` : '— The Pale Regent broods, then moves —', 'turn');
}

export function damageHero(match, side, amount, source = '') {
  const hero = match[side];
  let remaining = amount;
  if (hero.armor > 0 && source !== 'fatigue') {
    const absorbed = Math.min(hero.armor, remaining);
    hero.armor -= absorbed;
    remaining -= absorbed;
  }
  hero.life -= remaining;
  match.events.push({ kind: 'heroDamage', side, amount, text: '' });
  if (side === 'foe') match.stats.damageDealt += amount;
  checkEnd(match);
}

export function healHero(match, side, amount) {
  const hero = match[side];
  const healed = Math.min(amount, hero.maxLife - hero.life);
  hero.life += healed;
  match.events.push({ kind: 'heroHeal', side, amount: healed, text: '' });
  return healed;
}

// Damage to a minion, honouring Aegis and Venom. Returns true if it died.
export function damageMinion(match, ownerSide, uid, amount, venom = false) {
  const board = match[ownerSide].board;
  const minion = board.find((m) => m.uid === uid);
  if (!minion || amount <= 0) return false;
  if (minion.aegisUp) {
    minion.aegisUp = false;
    match.events.push({ kind: 'aegis', side: ownerSide, uid, amount: 0, text: `${minion.name}'s Aegis swallows the blow.` });
    return false;
  }
  minion.hp -= amount;
  match.events.push({ kind: 'minionDamage', side: ownerSide, uid, amount, text: '' });
  if (minion.hp <= 0 || venom) {
    match[ownerSide].board = board.filter((m) => m.uid !== uid);
    if (ownerSide === 'foe') match.stats.minionsSlain += 1;
    log(match, `${minion.name} falls${venom && minion.hp > 0 ? ' to venom' : ''}.`, 'death');
    return true;
  }
  return false;
}

function checkEnd(match) {
  if (match.over) return;
  if (match.foe.life <= 0 && match.me.life > 0) finish(match, 'me');
  else if (match.me.life <= 0) finish(match, 'foe');
}

function finish(match, winner) {
  match.over = true;
  match.winner = winner;
  log(match, winner === 'me' ? 'The Pale Regent\'s court collapses. Victory!' : 'Your banner falls. The Regent endures.', 'end');
}

// ---- Legality -----------------------------------------------------------

export function canAfford(match, side, cardId) {
  return cardById(cardId).cost <= match[side].mana;
}

export function playableIndexes(match, side) {
  const hero = match[side];
  const out = [];
  hero.hand.forEach((cardId, i) => {
    if (!canAfford(match, side, cardId)) return;
    if (!isSpell(cardById(cardId)) && hero.board.length >= BOARD_LIMIT) return;
    out.push(i);
  });
  return out;
}

// Legal attack targets for a minion: Guard minions must be struck first.
export function legalAttackTargets(match, side) {
  const foeBoard = match[other(side)].board;
  const guards = foeBoard.filter((m) => m.keywords.includes('guard'));
  if (guards.length > 0) return guards.map((m) => ({ type: 'minion', uid: m.uid }));
  return [
    ...foeBoard.map((m) => ({ type: 'minion', uid: m.uid })),
    { type: 'hero' },
  ];
}

// ---- Playing cards ------------------------------------------------------

export function playCard(match, side, handIndex, target = null) {
  const hero = match[side];
  const cardId = hero.hand[handIndex];
  if (!cardId) return false;
  const def = cardById(cardId);
  if (def.cost > hero.mana) return false;
  if (!isSpell(def) && hero.board.length >= BOARD_LIMIT) return false;
  hero.hand.splice(handIndex, 1);
  hero.mana -= def.cost;
  if (side === 'me') match.stats.cardsPlayed += 1;

  if (isSpell(def)) {
    if (side === 'me') match.stats.spellsCast += 1;
    log(match, `${heroName(match, side)} ${side === 'me' ? 'cast' : 'casts'} ${def.name}.`, 'spell');
    castSpell(match, side, def, target);
  } else {
    const minion = makeMinion(cardId);
    hero.board.push(minion);
    match.events.push({ kind: 'summon', side, uid: minion.uid, text: `${heroName(match, side)} ${side === 'me' ? 'summon' : 'summons'} ${def.name} (${def.atk}/${def.hp}).` });
    if (minion.keywords.includes('rally')) {
      for (const ally of hero.board) if (ally.uid !== minion.uid) ally.atk += 1;
      log(match, `${def.name} rallies the court: other minions +1 attack.`, 'buff');
    }
    if (def.effect === 'draw1') drawCard(match, side);
  }
  checkEnd(match);
  return true;
}

function castSpell(match, side, def, target) {
  const foeSide = other(side);
  switch (def.effect) {
    case 'damage3': {
      if (!target) break;
      if (target.type === 'hero') {
        damageHero(match, target.side, 3, 'spell');
        log(match, `Kindled Bolt sears ${target.side === 'me' ? 'you' : 'the Regent'} for 3.`, 'hurt');
      } else {
        const victim = match[target.side].board.find((m) => m.uid === target.uid);
        log(match, `Kindled Bolt strikes ${victim ? victim.name : 'a minion'} for 3.`, 'hurt');
        damageMinion(match, target.side, target.uid, 3);
      }
      break;
    }
    case 'heal6': {
      const healed = healHero(match, side, 6);
      log(match, `Tidal Mending restores ${healed} life.`, 'heal');
      drawCard(match, side);
      break;
    }
    case 'buffAll': {
      for (const ally of match[side].board) { ally.atk += 1; ally.hp += 2; ally.maxHp += 2; }
      log(match, 'Grove Blessing: friendly minions gain +1/+2.', 'buff');
      break;
    }
    case 'damageAll2': {
      log(match, 'Starfall Barrage rains on the enemy court!', 'spell');
      for (const victim of [...match[foeSide].board]) damageMinion(match, foeSide, victim.uid, 2);
      break;
    }
    case 'armorDraw': {
      match[side].armor += 5;
      log(match, `Court Decree: +5 armor (${match[side].armor} total).`, 'buff');
      drawCard(match, side);
      break;
    }
    case 'buffOne': {
      if (target && target.type === 'minion') {
        const ally = match[target.side].board.find((m) => m.uid === target.uid);
        if (ally) { ally.atk += 3; log(match, `Ember Surge: ${ally.name} gains +3 attack.`, 'buff'); }
      }
      break;
    }
    default:
      break;
  }
}

// ---- Combat -------------------------------------------------------------

export function attack(match, side, attackerUid, target) {
  const foeSide = other(side);
  const attacker = match[side].board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.ready || attacker.atk <= 0) return false;
  const legal = legalAttackTargets(match, side);
  const ok = legal.some((t) => t.type === target.type && (t.type === 'hero' || t.uid === target.uid));
  if (!ok) return false;
  attacker.ready = false;

  if (target.type === 'hero') {
    match.events.push({ kind: 'attackHero', side, uid: attackerUid, amount: attacker.atk, text: `${attacker.name} strikes ${foeSide === 'me' ? 'you' : 'the Regent'} for ${attacker.atk}!` });
    damageHero(match, foeSide, attacker.atk, 'attack');
    if (attacker.keywords.includes('leech')) healHero(match, side, attacker.atk);
  } else {
    const defender = match[foeSide].board.find((m) => m.uid === target.uid);
    if (!defender) return false;
    match.events.push({ kind: 'attackMinion', side, uid: attackerUid, targetUid: target.uid, amount: attacker.atk, text: `${attacker.name} (${attacker.atk}/${attacker.hp}) attacks ${defender.name} (${defender.atk}/${defender.hp}).` });
    const dealt = attacker.atk;
    const taken = defender.atk;
    damageMinion(match, foeSide, defender.uid, dealt, attacker.keywords.includes('venom'));
    damageMinion(match, side, attacker.uid, taken, defender.keywords.includes('venom'));
    if (attacker.keywords.includes('leech')) healHero(match, side, dealt);
  }
  checkEnd(match);
  return true;
}

// ---- The Pale Regent's mind ---------------------------------------------
// Readable, counterable AI: it spends starlight on its biggest affordable
// cards, removes threats it can kill profitably, hides behind Guards, and
// only races your face when ahead or when you are low. One action per call
// so the UI can animate each step of the Regent's turn.

export function aiNextAction(match) {
  const foe = match.foe;
  const me = match.me;

  // 1) Cast a removal bolt at your most dangerous minion, or finish you.
  const boltIdx = foe.hand.findIndex((id) => id === 'kindled-bolt');
  if (boltIdx >= 0 && foe.mana >= 2) {
    if (me.life + me.armor <= 3) return { type: 'play', handIndex: boltIdx, target: { type: 'hero', side: 'me' } };
    const threat = [...me.board].sort((a, b) => b.atk - a.atk)[0];
    if (threat && threat.atk >= 4 && threat.hp <= 3 && !threat.aegisUp) {
      return { type: 'play', handIndex: boltIdx, target: { type: 'minion', side: 'me', uid: threat.uid } };
    }
  }

  // 2) Barrage a wide player board; heal when hurt; decree when behind.
  const barrageIdx = foe.hand.findIndex((id) => id === 'starfall-barrage');
  if (barrageIdx >= 0 && foe.mana >= 5 && me.board.length >= 3) {
    return { type: 'play', handIndex: barrageIdx, target: null };
  }
  const mendIdx = foe.hand.findIndex((id) => id === 'tidal-mending');
  if (mendIdx >= 0 && foe.mana >= 2 && foe.life <= foe.maxLife - 6) {
    return { type: 'play', handIndex: mendIdx, target: null };
  }

  // 3) Play the most expensive affordable minion (board space permitting).
  let best = -1;
  let bestCost = -1;
  foe.hand.forEach((cardId, i) => {
    const def = cardById(cardId);
    if (isSpell(def)) return;
    if (def.cost <= foe.mana && def.cost > bestCost && foe.board.length < BOARD_LIMIT) {
      best = i; bestCost = def.cost;
    }
  });
  if (best >= 0) return { type: 'play', handIndex: best, target: null };

  // 4) Attacks: trade up where possible, else press the hero.
  const ready = foe.board.filter((m) => m.ready && m.atk > 0);
  for (const attacker of ready) {
    const targets = legalAttackTargets(match, 'foe');
    const minionTargets = targets.filter((t) => t.type === 'minion')
      .map((t) => me.board.find((m) => m.uid === t.uid)).filter(Boolean);
    const lethal = me.life + me.armor <= foe.board.filter((m) => m.ready).reduce((s, m) => s + m.atk, 0);
    const mustTrade = minionTargets.length > 0 && targets.every((t) => t.type === 'minion');
    if (!mustTrade && (lethal || me.board.length === 0)) {
      return { type: 'attack', uid: attacker.uid, target: { type: 'hero' } };
    }
    // Favourable trade: kill a bigger attacker and survive, or remove venom.
    const trade = minionTargets
      .filter((d) => (attacker.atk >= d.hp && attacker.hp > d.atk) || d.keywords.includes('venom') || d.atk >= 6)
      .sort((a, b) => b.atk - a.atk)[0];
    if (trade) return { type: 'attack', uid: attacker.uid, target: { type: 'minion', uid: trade.uid } };
    if (mustTrade && minionTargets.length > 0) {
      const weakest = [...minionTargets].sort((a, b) => a.hp - b.hp)[0];
      return { type: 'attack', uid: attacker.uid, target: { type: 'minion', uid: weakest.uid } };
    }
    if (!mustTrade) return { type: 'attack', uid: attacker.uid, target: { type: 'hero' } };
  }

  return { type: 'end' };
}

export function scoreOf(match) {
  const s = match.stats;
  return s.damageDealt * 10 + s.minionsSlain * 25 + s.cardsPlayed * 5 + s.spellsCast * 8
    + (match.winner === 'me' ? 500 + match.me.life * 10 : 0);
}

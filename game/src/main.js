// main.js — Starfall Court's table manners: input, animation pacing,
// the Regent's animated turn, keyboard play, and the win/loss ceremony.
// All rules live in engine.js; this file only asks the engine what is
// legal and paints the answer through render.js.

import { cardById, isSpell } from './cards.js';
import {
  createMatch, playCard, attack, startTurn, aiNextAction,
  legalAttackTargets, playableIndexes, scoreOf, BOARD_LIMIT,
} from './engine.js';
import { cardFaceHTML, minionHTML, cardBackHTML, manaCrystalsHTML, titleFanHTML } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let match = null;
let difficulty = 'regent';
let selectedHand = -1;      // hand index of a chosen targeted spell
let selectedAttacker = null; // uid of a chosen friendly minion
let keyboardCursor = 0;      // index into current legal targets
let busy = false;            // true while the Regent is moving
let logLines = [];

// ---------- record keeping (local only, no network) ----------
function loadRecord() {
  try { return JSON.parse(localStorage.getItem('starfall-court-record') || '{"wins":0,"losses":0,"best":0}'); }
  catch { return { wins: 0, losses: 0, best: 0 }; }
}
function saveRecord(rec) {
  try { localStorage.setItem('starfall-court-record', JSON.stringify(rec)); } catch { /* private mode */ }
}
function paintRecord() {
  const rec = loadRecord();
  $('title-record').textContent = (rec.wins + rec.losses) > 0
    ? `Your court record: ${rec.wins} victories · ${rec.losses} defeats · best score ${rec.best}`
    : 'No duels fought yet. The Regent is waiting.';
}

// ---------- rendering ----------
function currentTargets() {
  if (!match || match.over || busy) return [];
  if (selectedAttacker !== null) {
    return legalAttackTargets(match, 'me').map((t) => ({ ...t, side: 'foe' }));
  }
  if (selectedHand >= 0) {
    const def = cardById(match.me.hand[selectedHand]);
    if (def.id === 'ember-surge') {
      return match.me.board.map((m) => ({ type: 'minion', side: 'me', uid: m.uid }));
    }
    return [
      ...match.foe.board.map((m) => ({ type: 'minion', side: 'foe', uid: m.uid })),
      ...match.me.board.map((m) => ({ type: 'minion', side: 'me', uid: m.uid })),
      { type: 'hero', side: 'foe' },
    ];
  }
  return [];
}

function render() {
  if (!match) return;
  const targets = currentTargets();
  const cursorTarget = targets[Math.min(keyboardCursor, targets.length - 1)];
  const isCursor = (t) => cursorTarget && t.type === cursorTarget.type
    && t.side === cursorTarget.side && t.uid === cursorTarget.uid && targets.length > 0
    && (selectedAttacker !== null || selectedHand >= 0);
  const isTargetable = (side, uid) => targets.some((t) => t.type === 'minion' && t.side === side && t.uid === uid);

  // Heroes
  for (const side of ['me', 'foe']) {
    const hero = match[side];
    const lifeEl = $(side === 'me' ? 'my-life' : 'foe-life');
    lifeEl.querySelector('span').textContent = Math.max(0, hero.life);
    lifeEl.classList.toggle('low', hero.life <= 8);
    const armorEl = $(side === 'me' ? 'my-armor' : 'foe-armor');
    armorEl.classList.toggle('hidden', hero.armor <= 0);
    armorEl.textContent = `ARMOR ${hero.armor}`;
    $(side === 'me' ? 'my-deck' : 'foe-deck').querySelector('.pile-count').textContent = hero.deck.length;
    const badge = $(side === 'me' ? 'my-badge' : 'foe-badge');
    badge.classList.toggle('targetable', targets.some((t) => t.type === 'hero' && t.side === side));
    badge.classList.toggle('cursor', isCursor({ type: 'hero', side }));
  }
  $('foe-mana').textContent = `◆ ${match.foe.mana}/${match.foe.manaCap} starlight`;
  $('mana-text').textContent = `${match.me.mana}/${match.me.manaCap}`;
  $('mana-crystals').innerHTML = manaCrystalsHTML(match.me.mana, match.me.manaCap);
  $('score-read').textContent = `Score ${scoreOf(match)}`;

  // Opponent hand (backs) and both boards
  $('foe-hand').innerHTML = match.foe.hand.map((_, i) => cardBackHTML(i, match.foe.hand.length)).join('');
  const boardHTML = (side) => match[side].board.length === 0
    ? `<div class="board-empty">${side === 'foe' ? '— the Regent\'s court stands empty —' : '— your court awaits its first banner —'}</div>`
    : match[side].board.map((m) => minionHTML(m, {
        side,
        targetable: isTargetable(side, m.uid),
        selected: selectedAttacker === m.uid,
        cursor: isCursor({ type: 'minion', side, uid: m.uid }),
      })).join('');
  $('foe-board').innerHTML = boardHTML('foe');
  $('my-board').innerHTML = boardHTML('me');

  // Player hand
  const playable = new Set(match.active === 'me' && !busy && !match.over ? playableIndexes(match, 'me') : []);
  $('my-hand').innerHTML = match.me.hand
    .map((cardId, i) => cardFaceHTML(cardId, { playable: playable.has(i), selected: selectedHand === i, index: i }))
    .join('');

  // Turn furniture
  const myTurn = match.active === 'me' && !match.over;
  $('turn-label').textContent = match.over ? 'DUEL OVER' : myTurn ? 'YOUR TURN' : 'REGENT\'S TURN';
  $('round-label').textContent = `Round ${match.round} · ${difficultyLabel()}`;
  $('turn-medallion').classList.toggle('foe', !myTurn && !match.over);
  $('end-turn-btn').disabled = !myTurn || busy;
  $('hint-line').textContent = hintText(myTurn, playable.size);
  paintLog();
}

function difficultyLabel() {
  return { squire: 'Squire', regent: 'Regent', nightmare: 'Nightmare' }[match.difficulty] || 'Regent';
}

function hintText(myTurn, playableCount) {
  if (match.over) return match.winner === 'me' ? 'The court is yours, Bannerlord.' : 'The Hollow Throne endures… this time.';
  if (busy) return 'The Pale Regent is moving — watch which banner it raises.';
  if (selectedAttacker !== null) return 'Choose a target: click a highlighted enemy (← → + Enter works too). Esc cancels.';
  if (selectedHand >= 0) return 'Choose a target for your spell, or press Esc to hold it.';
  if (!myTurn) return 'Waiting for the Regent…';
  const readyCount = match.me.board.filter((m) => m.ready && m.atk > 0).length;
  if (playableCount === 0 && readyCount === 0) return 'Nothing left to play or swing — End Turn (Space) and draw fresh starlight.';
  return 'Glowing cards can be played. READY minions can attack — click one, then its target.';
}

function paintLog() {
  $('battle-log').innerHTML = logLines.slice(-3)
    .map((line) => `<div class="log-${line.kind}">${line.text}</div>`).join('');
}

// ---------- events: log, floaters, sound ----------
function elementFor(side, uid) {
  if (uid) return document.querySelector(`.minion[data-uid="${uid}"]`);
  return $(side === 'me' ? 'my-badge' : 'foe-badge');
}

function floater(side, uid, text, cls = '') {
  const el = elementFor(side, uid);
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const node = document.createElement('div');
  node.className = `floater ${cls}`;
  node.textContent = text;
  node.style.left = `${rect.left + rect.width / 2}px`;
  node.style.top = `${rect.top + rect.height / 2}px`;
  $('floaters').appendChild(node);
  setTimeout(() => node.remove(), 1100);
}

function drainEvents() {
  const events = match.events.splice(0, match.events.length);
  for (const ev of events) {
    if (ev.text) logLines.push({ kind: ev.kind, text: ev.text });
    if (ev.kind === 'heroDamage' && ev.amount > 0) { floater(ev.side, null, `-${ev.amount}`); sfx.hurt(); }
    if (ev.kind === 'heroHeal' && ev.amount > 0) { floater(ev.side, null, `+${ev.amount}`, 'heal'); sfx.heal(); }
    if (ev.kind === 'minionDamage' && ev.amount > 0) {
      floater(ev.side, ev.uid, `-${ev.amount}`);
      const el = elementFor(ev.side, ev.uid);
      if (el) el.classList.add('shaking');
    }
    if (ev.kind === 'aegis') { floater(ev.side, ev.uid, 'AEGIS', 'buff'); sfx.aegis(); }
    if (ev.kind === 'summon') sfx.play();
    if (ev.kind === 'spell') sfx.spell();
    if (ev.kind === 'attackHero' || ev.kind === 'attackMinion') sfx.attack();
    if (ev.kind === 'death') sfx.death();
    if (ev.kind === 'draw' && ev.side === 'me') sfx.draw();
  }
  if (logLines.length > 60) logLines = logLines.slice(-60);
}

function flashBanner(text) {
  const el = $('banner-flash');
  el.textContent = text;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  setTimeout(() => el.classList.add('hidden'), 1180);
}

// ---------- player actions ----------
function clearSelection() {
  selectedHand = -1;
  selectedAttacker = null;
  keyboardCursor = 0;
}

function tryPlayHand(index) {
  if (busy || match.over || match.active !== 'me') return;
  const cardId = match.me.hand[index];
  if (!cardId) return;
  const def = cardById(cardId);
  if (!playableIndexes(match, 'me').includes(index)) {
    sfx.error();
    logLines.push({ kind: 'hurt', text: def.cost > match.me.mana
      ? `Not enough starlight for ${def.name} (needs ${def.cost}).`
      : `Your court is full (${BOARD_LIMIT} minions).` });
    render();
    return;
  }
  if (isSpell(def) && def.needsTarget) {
    selectedHand = selectedHand === index ? -1 : index;
    selectedAttacker = null;
    keyboardCursor = 0;
    sfx.select();
    render();
    return;
  }
  clearSelection();
  playCard(match, 'me', index, null);
  render();
  drainEvents();
  render();
  maybeFinish();
}

function trySelectAttacker(uid) {
  if (busy || match.over || match.active !== 'me') return;
  const minion = match.me.board.find((m) => m.uid === uid);
  if (!minion) return;
  if (!minion.ready || minion.atk <= 0) {
    sfx.error();
    logLines.push({ kind: 'info', text: minion.justArrived
      ? `${minion.name} is still arriving — it can attack next round (Swift minions strike at once).`
      : `${minion.name} has already attacked this turn.` });
    render();
    return;
  }
  selectedAttacker = selectedAttacker === uid ? null : uid;
  selectedHand = -1;
  keyboardCursor = 0;
  sfx.select();
  render();
}

function tryTarget(target) {
  if (busy || match.over) return;
  const targets = currentTargets();
  const legal = targets.some((t) => t.type === target.type && t.side === target.side && t.uid === target.uid);
  if (!legal) return;
  if (selectedAttacker !== null) {
    const uid = selectedAttacker;
    clearSelection();
    attack(match, 'me', uid, target.type === 'hero' ? { type: 'hero' } : { type: 'minion', uid: target.uid });
  } else if (selectedHand >= 0) {
    const index = selectedHand;
    clearSelection();
    playCard(match, 'me', index, target);
  } else {
    return;
  }
  render();
  drainEvents();
  render();
  maybeFinish();
}

async function endMyTurn() {
  if (busy || match.over || match.active !== 'me') return;
  clearSelection();
  busy = true;
  sfx.foeTurn();
  startTurn(match, 'foe');
  render();
  drainEvents();
  render();
  await sleep(750);
  // The Regent acts one readable step at a time.
  for (let step = 0; step < 24 && !match.over; step++) {
    const action = aiNextAction(match);
    if (action.type === 'end') break;
    if (action.type === 'play') playCard(match, 'foe', action.handIndex, action.target);
    if (action.type === 'attack') attack(match, 'foe', action.uid, action.target);
    render();
    drainEvents();
    render();
    if (maybeFinish()) return;
    await sleep(720);
  }
  if (match.over) return;
  startTurn(match, 'me');
  busy = false;
  sfx.turn();
  flashBanner(`ROUND ${match.round}`);
  render();
  drainEvents();
  render();
  maybeFinish();
}

function maybeFinish() {
  if (!match.over) return false;
  busy = false;
  const won = match.winner === 'me';
  const rec = loadRecord();
  if (won) rec.wins += 1; else rec.losses += 1;
  rec.best = Math.max(rec.best, scoreOf(match));
  saveRecord(rec);
  setTimeout(() => showEnd(won), 650);
  if (won) sfx.victory(); else sfx.defeat();
  return true;
}

function showEnd(won) {
  const card = document.querySelector('.end-card');
  card.classList.toggle('defeat', !won);
  $('end-crest').textContent = won ? '♞' : '♜';
  $('end-title').textContent = won ? 'VICTORY' : 'DEFEAT';
  $('end-flavour').textContent = won
    ? 'The Pale Regent bows. The Hollow Throne — and its banners — are yours.'
    : 'Your banner is folded, not burned. Raise it again, Bannerlord.';
  const s = match.stats;
  const cells = [
    [scoreOf(match), 'FINAL SCORE'],
    [match.round, 'ROUNDS FOUGHT'],
    [`${Math.max(0, match.me.life)} ♥`, 'YOUR LIFE LEFT'],
    [s.damageDealt, 'DAMAGE DEALT'],
    [s.minionsSlain, 'MINIONS SLAIN'],
    [s.cardsPlayed, 'CARDS PLAYED'],
  ];
  $('end-stats').innerHTML = cells
    .map(([value, label]) => `<div class="end-stat"><b>${value}</b><span>${label}</span></div>`).join('');
  $('end-overlay').classList.remove('hidden');
  paintRecord();
}

// ---------- match setup ----------
function beginMatch(diff) {
  difficulty = diff;
  match = createMatch(diff, (Date.now() % 1000000007) + Math.floor(Math.random() * 997));
  logLines = [{ kind: 'turn', text: `The duel begins — ${difficultyLabel()} difficulty. First to empty the other's life wins.` }];
  clearSelection();
  busy = false;
  $('title-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
  $('end-overlay').classList.add('hidden');
  flashBanner('YOUR TURN');
  render();
  drainEvents();
  render();
}

// A staged mid-duel tableau, reached with ?shot=battle (and victory /
// defeat for the end screens). It is the real engine and renderer with a
// seeded, hand-arranged position — used for the entry screenshots so the
// table can be judged at its most complete, and handy for a quick look.
function stageTableau(kind) {
  match = createMatch('regent', 20261218);
  match.round = 6;
  match.me.life = 19; match.me.armor = 3;
  match.foe.life = 14; match.foe.armor = 0;
  match.me.manaCap = 6; match.me.mana = 4;
  match.foe.manaCap = 6; match.foe.mana = 2;
  match.me.hand = ['kindled-bolt', 'ashen-lancer', 'tidal-mending', 'thornmother', 'starling-scout'];
  match.foe.hand = ['court-decree', 'leviathan-calf', 'ember-duelist', 'kindled-bolt'];
  match.me.deck = match.me.deck.slice(0, 11);
  match.foe.deck = match.foe.deck.slice(0, 12);
  const summon = (side, cardId, hp, atkBonus = 0, ready = true) => {
    const def = cardById(cardId);
    match[side].board.push({
      uid: 9000 + match[side].board.length + (side === 'foe' ? 100 : 0),
      cardId, name: def.name, banner: def.banner,
      atk: def.atk + atkBonus, hp, maxHp: def.hp,
      keywords: [...(def.keywords || [])],
      aegisUp: (def.keywords || []).includes('aegis'),
      ready, justArrived: false,
    });
  };
  match.me.board = []; match.foe.board = [];
  summon('foe', 'pearl-bastion', 5);
  summon('foe', 'ember-duelist', 3);
  summon('foe', 'drowned-knight', 4);
  summon('me', 'comet-herald', 4, 0, true);
  summon('me', 'bramble-warden', 3, 1, true);
  summon('me', 'starling-scout', 2, 0, true);
  match.stats = { cardsPlayed: 11, damageDealt: 15, minionsSlain: 4, spellsCast: 2 };
  logLines = [
    { kind: 'turn', text: '— Round 6: your turn (4 starlight) —' },
    { kind: 'spell', text: 'You cast Grove Blessing: friendly minions gain +1/+2.' },
    { kind: 'info', text: 'Comet Herald rallies the court: other minions +1 attack.' },
  ];
  match.events = [];
  clearSelection();
  busy = false;
  $('title-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
  render();
  if (kind === 'victory') { match.over = true; match.winner = 'me'; match.foe.life = 0; render(); showEnd(true); }
  if (kind === 'defeat') { match.over = true; match.winner = 'foe'; match.me.life = 0; render(); showEnd(false); }
}

// ---------- wiring ----------
function wire() {
  $('title-fan').innerHTML = titleFanHTML();
  paintRecord();
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff;
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('chosen', b === btn));
      sfx.select();
    });
  });
  $('start-btn').addEventListener('click', () => beginMatch(difficulty));
  $('help-btn').addEventListener('click', () => $('help-overlay').classList.remove('hidden'));
  $('help-close').addEventListener('click', () => $('help-overlay').classList.add('hidden'));
  $('end-turn-btn').addEventListener('click', endMyTurn);
  $('concede-btn').addEventListener('click', () => {
    if (!match || match.over || busy) return;
    match.over = true; match.winner = 'foe';
    logLines.push({ kind: 'end', text: 'You fold your banner. The Regent keeps the throne.' });
    render(); maybeFinish();
  });
  $('mute-btn').addEventListener('click', toggleMute);
  $('rematch-btn').addEventListener('click', () => { $('end-overlay').classList.add('hidden'); beginMatch(difficulty); });
  $('menu-btn').addEventListener('click', () => {
    $('end-overlay').classList.add('hidden');
    $('game-screen').classList.add('hidden');
    $('title-screen').classList.remove('hidden');
    paintRecord();
  });

  // Delegated clicks: hand cards, minions, hero badges.
  $('my-hand').addEventListener('click', (ev) => {
    const card = ev.target.closest('[data-hand-index]');
    if (card) tryPlayHand(Number(card.dataset.handIndex));
  });
  for (const boardId of ['my-board', 'foe-board']) {
    $(boardId).addEventListener('click', (ev) => {
      const el = ev.target.closest('.minion');
      if (!el) return;
      const uid = Number(el.dataset.uid);
      const side = el.dataset.side;
      if (selectedAttacker !== null || selectedHand >= 0) tryTarget({ type: 'minion', side, uid });
      else if (side === 'me') trySelectAttacker(uid);
    });
  }
  $('foe-badge').addEventListener('click', () => tryTarget({ type: 'hero', side: 'foe' }));
  $('my-badge').addEventListener('click', () => tryTarget({ type: 'hero', side: 'me' }));

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'm' || ev.key === 'M') { toggleMute(); return; }
    if (!$('help-overlay').classList.contains('hidden')) {
      if (ev.key === 'Escape' || ev.key === 'Enter') $('help-overlay').classList.add('hidden');
      return;
    }
    if (!$('title-screen').classList.contains('hidden')) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); beginMatch(difficulty); }
      return;
    }
    if (!match || match.over || busy) {
      if (match && match.over && (ev.key === 'r' || ev.key === 'R')) { $('end-overlay').classList.add('hidden'); beginMatch(difficulty); }
      return;
    }
    if (ev.key >= '1' && ev.key <= '7') tryPlayHand(Number(ev.key) - 1);
    else if (ev.key === ' ') { ev.preventDefault(); endMyTurn(); }
    else if (ev.key === 'Escape') { clearSelection(); render(); }
    else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      const targets = currentTargets();
      if (targets.length > 0) {
        keyboardCursor = (keyboardCursor + (ev.key === 'ArrowRight' ? 1 : -1) + targets.length) % targets.length;
        sfx.select();
        render();
      }
    } else if (ev.key === 'Enter') {
      const targets = currentTargets();
      if (targets.length > 0) tryTarget(targets[Math.min(keyboardCursor, targets.length - 1)]);
    }
  });
}

function toggleMute() {
  setMuted(!isMuted());
  $('mute-btn').textContent = isMuted() ? '♪ Muted' : '♪ Sound';
}

wire();
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'battle' || shot === 'victory' || shot === 'defeat') stageTableau(shot);

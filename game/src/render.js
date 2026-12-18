// render.js — painting Starfall Court's cards and table with DOM and CSS.
//
// Every card face is built here from the same definition the engine rules
// with: cost gem top-left, banner ribbon, a big glyph portrait over a
// banner-coloured gradient, rules text, and attack/health orbs in the
// corners. Nothing is an image file — type, gradients and shadows only —
// so faces stay crisp at any size and the game ships as plain text files.

import { BANNERS, KEYWORDS, cardById, isSpell } from './cards.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function keywordTags(keywords = []) {
  return keywords
    .map((k) => `<span class="kw-tag kw-${k}" title="${esc(KEYWORDS[k].text)}">${KEYWORDS[k].label}</span>`)
    .join('');
}

// A full card face, as held in hand or fanned on the title screen.
export function cardFaceHTML(cardId, { playable = false, selected = false, index = -1 } = {}) {
  const def = cardById(cardId);
  const banner = BANNERS[def.banner];
  const spell = isSpell(def);
  const stats = spell
    ? `<div class="card-kind">✦ SPELL</div>`
    : `<div class="stat-orb atk-orb" title="Attack">⚔ ${def.atk}</div>
       <div class="stat-orb hp-orb" title="Health">♥ ${def.hp}</div>`;
  return `
  <article class="card banner-${def.banner} ${spell ? 'is-spell' : 'is-minion'} ${playable ? 'playable' : ''} ${selected ? 'selected' : ''}"
           ${index >= 0 ? `data-hand-index="${index}"` : ''}
           style="--banner:${banner.colour};--banner-deep:${banner.deep};--banner-pale:${banner.pale}"
           title="${esc(def.name)} — ${esc(def.text)}">
    <div class="card-cost" title="Starlight cost">${def.cost}</div>
    <header class="card-head">
      <span class="card-name">${esc(def.name)}</span>
      <span class="card-banner" title="${banner.name} banner">${banner.glyph}</span>
    </header>
    <div class="card-art"><span class="art-glyph">${def.art}</span><span class="art-ring"></span></div>
    <div class="card-body">
      <div class="kw-row">${keywordTags(def.keywords)}</div>
      <p class="card-text">${esc(def.text)}</p>
    </div>
    ${stats}
    ${index >= 0 && index < 7 ? `<div class="key-hint">${index + 1}</div>` : ''}
  </article>`;
}

// A minion standing on the board: portrait tile with live attack/health,
// keyword pips, Aegis bubble and a ready glow when it may attack.
export function minionHTML(minion, { side, targetable = false, selected = false, cursor = false } = {}) {
  const def = cardById(minion.cardId);
  const banner = BANNERS[minion.banner];
  const hurt = minion.hp < minion.maxHp;
  const buffed = minion.atk > def.atk;
  return `
  <article class="minion banner-${minion.banner} ${minion.ready && side === 'me' ? 'ready' : ''} ${targetable ? 'targetable' : ''} ${selected ? 'selected' : ''} ${cursor ? 'cursor' : ''} ${minion.justArrived ? 'arriving' : ''}"
           data-uid="${minion.uid}" data-side="${side}"
           style="--banner:${banner.colour};--banner-deep:${banner.deep};--banner-pale:${banner.pale}"
           title="${esc(minion.name)} — ${esc(def.text)}">
    ${minion.aegisUp ? '<div class="aegis-bubble" title="Aegis: ignores the first damage">✦</div>' : ''}
    <div class="minion-art"><span>${def.art}</span></div>
    <div class="minion-name">${esc(minion.name)}</div>
    <div class="kw-row small">${keywordTags(minion.keywords)}</div>
    <div class="stat-orb atk-orb ${buffed ? 'buffed' : ''}">⚔ ${minion.atk}</div>
    <div class="stat-orb hp-orb ${hurt ? 'hurt' : ''}">♥ ${minion.hp}</div>
    ${minion.ready && side === 'me' ? '<div class="ready-flag">READY</div>' : ''}
    ${!minion.ready && side === 'me' && minion.justArrived ? '<div class="ready-flag dim">SUMMONING…</div>' : ''}
  </article>`;
}

// The Regent's hand: identical star-backed cards, fanned and face down.
export function cardBackHTML(i, total) {
  const tilt = (i - (total - 1) / 2) * 4;
  return `<div class="card-back" style="--tilt:${tilt}deg"><span>✦</span></div>`;
}

// Starlight crystals: filled for mana you can spend, hollow for spent.
export function manaCrystalsHTML(mana, cap) {
  let out = '';
  for (let i = 0; i < Math.max(cap, 1); i++) {
    out += `<span class="crystal ${i < mana ? 'lit' : 'spent'}">◆</span>`;
  }
  return out;
}

// The title screen fan: five hero cards from four banners, tilted.
export function titleFanHTML() {
  const picks = ['fallen-star', 'magma-colossus', 'worldroot-avatar', 'leviathan-calf', 'comet-herald'];
  return picks
    .map((id, i) => `<div class="fan-slot" style="--tilt:${(i - 2) * 7}deg;--lift:${Math.abs(i - 2) * 10}px">${cardFaceHTML(id)}</div>`)
    .join('');
}

// Starfall Sigils — rendering. The whole table is DOM: cards are real
// elements with readable cost, attack and health, so the game is
// legible at screenshot size and playable by mouse or keyboard.

import { CARD_BY_ID, SIGILS } from './cards.js';
import { canPlay, legalTargets, readyAttackers, DIFFICULTIES } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// One small original glyph per sigil, drawn as inline SVG.
export function sigilGlyph(sigil, size = 44) {
  const c = SIGILS[sigil].color;
  const paths = {
    ember: `<path d="M22 3 C27 12 34 16 34 26 a12 12 0 1 1 -24 0 C10 17 17 13 19 6 C21 11 24 13 26 14 C24 10 23 6 22 3Z" fill="${c}"/><circle cx="22" cy="29" r="5" fill="#ffe9b0"/>`,
    tide: `<path d="M4 16 C11 8 17 24 24 16 C30 9 35 12 40 16 L40 24 C33 17 28 31 21 24 C15 18 9 27 4 24Z" fill="${c}"/><path d="M4 30 C11 23 17 37 24 30 C30 24 35 27 40 30 L40 36 C33 30 28 42 21 36 C15 31 9 39 4 36Z" fill="${c}" opacity=".65"/>`,
    grove: `<path d="M22 4 C33 10 37 20 34 30 C31 39 25 42 22 42 C19 42 13 39 10 30 C7 20 11 10 22 4Z" fill="${c}"/><path d="M22 10 L22 40 M22 20 L15 15 M22 27 L29 21" stroke="#0d3316" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    star: `<path d="M22 2 L27 17 L42 17 L30 26 L34 41 L22 32 L10 41 L14 26 L2 17 L17 17Z" fill="${c}"/><circle cx="22" cy="23" r="4.5" fill="#fff6d8"/>`,
    void: `<circle cx="22" cy="22" r="15" fill="none" stroke="${c}" stroke-width="5"/><circle cx="22" cy="22" r="5.5" fill="${c}"/><path d="M22 2 L25 9 L19 9Z M42 22 L35 25 L35 19Z M22 42 L19 35 L25 35Z M2 22 L9 19 L9 25Z" fill="${c}"/>`,
  };
  return `<svg class="glyph" width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true">${paths[sigil] || paths.star}</svg>`;
}

function keywordChips(card) {
  const label = { guard: 'GUARD', swift: 'SWIFT', drain: 'DRAIN', surge: 'SURGE' };
  return (card.kw || []).map(k => `<span class="kw kw-${k}">${label[k]}</span>`).join('');
}

export function cardFace(cardId, { small = false } = {}) {
  const card = CARD_BY_ID[cardId];
  const sig = SIGILS[card.sigil];
  const stats = card.kind === 'creature'
    ? `<span class="stat atk" title="Attack">${card.atk}</span><span class="stat hp" title="Health">${card.hp}</span>`
    : `<span class="spell-tag">SPELL</span>`;
  return `<div class="card-face sig-${card.sigil} ${small ? 'small' : ''}" style="--sig:${sig.color};--deep:${sig.deep}">
    <div class="card-head"><span class="cost" title="Mana cost">${card.cost}</span><span class="card-name">${esc(card.name)}</span></div>
    <div class="card-art">${sigilGlyph(card.sigil, small ? 40 : 52)}<span class="sigil-name">${sig.name}</span></div>
    <div class="card-kws">${keywordChips(card)}</div>
    <p class="card-text">${esc(card.text)}</p>
    <div class="card-foot">${stats}</div>
  </div>`;
}

function cardBack() {
  return `<div class="card-back">${sigilGlyph('star', 34)}<span>✦</span></div>`;
}

function manaPips(side) {
  let out = '';
  for (let i = 0; i < 10; i++) {
    out += `<span class="pip ${i < side.mana ? 'full' : i < side.maxMana ? 'spent' : 'locked'}"></span>`;
  }
  return `<span class="mana" title="Mana ${side.mana}/${side.maxMana}">${out}<b>${side.mana}/${side.maxMana}</b></span>`;
}

function heroBar(state, side, ui) {
  const s = state[side];
  const isAi = side === 'ai';
  const targetable = ui.targeting && legalTargets(state, 'player')
    .some(t => t.kind === 'hero' && t.side === side);
  const hpPct = Math.max(0, Math.round(100 * s.hp / s.maxHp));
  return `<div class="hero ${isAi ? 'hero-ai' : 'hero-player'} ${targetable ? 'targetable' : ''}"
      ${targetable ? `data-action="target-hero" data-side="${side}" role="button" tabindex="0"` : ''}>
    <div class="hero-portrait">${sigilGlyph(isAi ? 'void' : 'star', 40)}</div>
    <div class="hero-meta">
      <div class="hero-name">${esc(s.name)}${isAi ? ` <span class="diff-tag">${DIFFICULTIES[state.difficulty].label}</span>` : ''}</div>
      <div class="hp-bar"><span style="width:${hpPct}%"></span></div>
    </div>
    <div class="hero-hp" title="Health">♥ ${s.hp}<small>/${s.maxHp}</small></div>
    ${manaPips(s)}
    <div class="deck-count" title="Cards left in deck">▤ ${s.deck.length}</div>
  </div>`;
}

function boardRow(state, side, ui) {
  const s = state[side];
  const ready = new Set(readyAttackers(state, 'player').map(c => c.uid));
  const targets = ui.targeting ? legalTargets(state, 'player') : [];
  const slots = s.board.map(c => {
    const card = CARD_BY_ID[c.cardId];
    const isTarget = targets.some(t => t.kind === 'creature' && t.uid === c.uid);
    const canAttack = side === 'player' && ready.has(c.uid) && state.turn === 'player';
    const hurt = c.hp < c.maxHp;
    return `<div class="board-card ${canAttack ? 'ready' : ''} ${ui.selectedAttacker === c.uid ? 'selected' : ''}
        ${isTarget ? 'targetable' : ''} ${c.sick && side === 'player' ? 'sick' : ''}"
        data-action="${side === 'player' ? 'select-attacker' : 'target-creature'}"
        data-uid="${c.uid}" data-side="${side}" role="button" tabindex="0"
        title="${esc(card.name)} — ${esc(card.text)}">
      ${cardFace(c.cardId, { small: true })}
      <span class="board-stats"><b class="b-atk">${c.atk}</b><b class="b-hp ${hurt ? 'hurt' : ''}">${c.hp}</b></span>
      ${canAttack ? '<span class="ready-tag">READY</span>' : ''}
    </div>`;
  }).join('');
  const empty = s.board.length === 0
    ? `<div class="board-empty">${side === 'ai' ? 'The Warden\'s board is empty' : 'Your board — summon creatures from your hand'}</div>` : '';
  return `<div class="board board-${side}">${slots}${empty}</div>`;
}

function opponentHand(state) {
  const backs = state.ai.hand.map((_, i) =>
    `<div class="opp-card" style="--i:${i};--n:${state.ai.hand.length}">${cardBack()}</div>`).join('');
  return `<div class="opp-hand" title="The Warden holds ${state.ai.hand.length} cards">${backs}
    <span class="hand-count">${state.ai.hand.length} cards</span></div>`;
}

function playerHand(state, ui) {
  const cards = state.player.hand.map((id, i) => {
    const playable = canPlay(state, 'player', i);
    const card = CARD_BY_ID[id];
    return `<div class="hand-card ${playable ? 'playable' : 'unplayable'} ${ui.selectedHand === i ? 'selected' : ''}"
        style="--i:${i};--n:${state.player.hand.length}"
        data-action="hand" data-index="${i}" role="button" tabindex="0"
        title="${esc(card.name)} (${card.cost} mana) — ${esc(card.text)}">
      ${cardFace(id)}
      <span class="hotkey">${i + 1}</span>
    </div>`;
  }).join('');
  return `<div class="hand">${cards || '<div class="hand-empty">No cards in hand</div>'}</div>`;
}

function logPanel(state) {
  const lines = state.log.slice(-9).map(l => `<div class="log-line">${esc(l)}</div>`).join('');
  return `<aside class="log"><h3>Duel Chronicle</h3>${lines}</aside>`;
}

export function renderTitle(ui) {
  const fan = ['nova-seraph', 'comet-lancer', 'deep-leviathan', 'phoenix-kin', 'elder-treant']
    .map((id, i) => `<div class="title-card" style="--i:${i}">${cardFace(id)}</div>`).join('');
  const diffs = Object.entries(DIFFICULTIES).map(([key, d]) =>
    `<button class="diff-btn ${ui.difficulty === key ? 'chosen' : ''}" data-action="difficulty" data-diff="${key}">
       <b>${d.label}</b><span>${d.blurb}</span><small>You ♥${d.heroHp} · Warden ♥${d.aiHp}</small>
     </button>`).join('');
  return `<div class="screen title-screen">
    <div class="stars"></div>
    <header class="title-head">
      <div class="title-sigil">${sigilGlyph('star', 54)}</div>
      <h1>STARFALL SIGILS</h1>
      <p class="tagline">A duelling card game beneath a falling sky.<br>
      Summon sigil-bound creatures, spend mana wisely, and bring the Warden to zero.</p>
    </header>
    <div class="title-fan">${fan}</div>
    <div class="title-actions">
      <div class="diff-row">${diffs}</div>
      <button class="big-btn" data-action="start">⚔ Begin the Duel</button>
      <button class="ghost-btn" data-action="help">How to play (H)</button>
    </div>
    ${ui.showHelp ? renderHelp() : ''}
  </div>`;
}

export function renderHelp() {
  return `<div class="overlay" data-action="close-help">
    <div class="help-card" role="dialog" aria-label="How to play">
      <h2>How to play Starfall Sigils</h2>
      <ul>
        <li><b>Goal:</b> reduce the Warden's ♥ health to 0 before yours falls.</li>
        <li><b>Mana:</b> you gain one more mana crystal each round (up to 10) and refill fully. Card costs sit in the blue gem, top-left.</li>
        <li><b>Summon:</b> click a glowing hand card (or press 1–8). Creatures wait a turn before attacking — unless they have <b>SWIFT</b>.</li>
        <li><b>Attack:</b> click a READY creature, then click an enemy creature or the Warden. Both deal their attack to each other.</li>
        <li><b>GUARD</b> creatures must be attacked first. <b>DRAIN</b> heals its hero. <b>SURGE</b> draws a card when played.</li>
        <li><b>Spells</b> resolve at once; Ember Bolt asks you to pick a target.</li>
        <li><b>Keys:</b> 1–8 play/select · Enter confirm · E end turn · Esc cancel · H help · M mute.</li>
      </ul>
      <button class="big-btn" data-action="close-help">Back to the duel</button>
    </div>
  </div>`;
}

export function renderDuel(state, ui) {
  const over = state.phase === 'over';
  const prompt = ui.prompt || (state.turn === 'ai' && !over
    ? 'The Warden is playing…' : 'Your move: play cards, attack, then end your turn.');
  return `<div class="screen duel-screen">
    <div class="stars"></div>
    <div class="table">
      <div class="top-row">${heroBar(state, 'ai', ui)}${opponentHand(state)}</div>
      ${boardRow(state, 'ai', ui)}
      <div class="midline">
        <span class="round-tag">Round ${state.round}</span>
        <span class="prompt">${esc(prompt)}</span>
        <span class="mid-btns">
          <button class="ghost-btn small" data-action="help">? Help</button>
          <button class="ghost-btn small" data-action="mute">${ui.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
          <button class="ghost-btn small" data-action="quit">Title</button>
        </span>
      </div>
      ${boardRow(state, 'player', ui)}
      <div class="bottom-row">
        ${heroBar(state, 'player', ui)}
        ${playerHand(state, ui)}
        <button class="end-turn" data-action="end-turn" ${state.turn !== 'player' || over ? 'disabled' : ''}>
          End Turn<small>press E</small></button>
      </div>
    </div>
    ${logPanel(state)}
    ${ui.showHelp ? renderHelp() : ''}
    ${over ? renderEnd(state, ui) : ''}
  </div>`;
}

export function renderEnd(state, ui) {
  const won = state.winner === 'player';
  const fan = (won ? ['nova-seraph', 'starfall', 'comet-lancer'] : ['void-reaper', 'gloom-rat', 'deep-leviathan'])
    .map((id, i) => `<div class="title-card" style="--i:${i}">${cardFace(id)}</div>`).join('');
  return `<div class="overlay end-overlay">
    <div class="end-card ${won ? 'won' : 'lost'}">
      <div class="end-sigil">${sigilGlyph(won ? 'star' : 'void', 64)}</div>
      <h2>${won ? 'VICTORY — THE SKY IS YOURS' : 'DEFEAT — THE SIGILS DIM'}</h2>
      <p>${won
        ? `The Warden kneels among fallen stars. You finish at ♥ ${state.player.hp} after ${state.round} rounds on ${DIFFICULTIES[state.difficulty].label}.`
        : `The Warden keeps the Ninth Sky this time, at ♥ ${state.ai.hp}. Shuffle the sigils and duel again.`}</p>
      <div class="end-fan">${fan}</div>
      <div class="end-score">You ♥ ${state.player.hp} &nbsp;·&nbsp; The Warden ♥ ${state.ai.hp} &nbsp;·&nbsp; Round ${state.round}</div>
      <button class="big-btn" data-action="restart">↻ Duel Again (R)</button>
      <button class="ghost-btn" data-action="quit">Back to Title</button>
    </div>
  </div>`;
}

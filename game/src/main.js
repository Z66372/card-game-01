// Starfall Sigils — boot, input and turn flow. The engine owns the
// rules; this file owns the screen: title, duel, help and end screens,
// mouse + keyboard input, the Warden's paced turns, and the seeded
// screenshot states (?shot=title|play|win|loss).

import { CARD_BY_ID } from './cards.js';
import { newDuel, playCard, attack, endTurn, aiStep, canPlay, legalTargets } from './engine.js';
import { renderTitle, renderDuel } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const app = document.getElementById('app');
const ui = {
  screen: 'title', difficulty: 'adept', showHelp: false, muted: false,
  selectedHand: null, selectedAttacker: null, targeting: null, prompt: '',
};
let state = null;
let aiTimer = null;

function render() {
  app.innerHTML = ui.screen === 'title' ? renderTitle(ui) : renderDuel(state, ui);
}

function setPrompt(text) { ui.prompt = text; }

function clearSelection() {
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  ui.targeting = null;
}

function startDuel(difficulty, seed) {
  stopAi();
  ui.difficulty = difficulty || ui.difficulty;
  state = newDuel(ui.difficulty, seed ?? (Date.now() % 2147483647));
  ui.screen = 'duel';
  ui.showHelp = false;
  clearSelection();
  setPrompt('Your move: play cards, attack, then end your turn.');
  render();
  sfx.draw();
}

function afterAction(eventType) {
  if (eventType === 'summon') sfx.summon();
  else if (eventType === 'spell') sfx.spell();
  else if (eventType === 'attack') sfx.attack();
  if (state.phase === 'over') {
    stopAi();
    if (state.winner === 'player') sfx.win(); else sfx.loss();
  }
  render();
}

function tryPlayHand(index) {
  if (!state || state.turn !== 'player' || state.phase !== 'play') return;
  const card = CARD_BY_ID[state.player.hand[index]];
  if (!card) return;
  if (!canPlay(state, 'player', index)) {
    sfx.deny();
    setPrompt(state.player.board.length >= 5 && card.kind === 'creature'
      ? 'Your board is full (5 creatures).' : `Not enough mana for ${card.name} (${card.cost}).`);
    render();
    return;
  }
  if (card.kind === 'spell' && card.effect === 'damage') {
    ui.selectedHand = index;
    ui.selectedAttacker = null;
    ui.targeting = 'spell';
    setPrompt(`${card.name}: choose a target — an enemy creature or the Warden.`);
    sfx.select();
    render();
    return;
  }
  const res = playCard(state, 'player', index);
  clearSelection();
  if (res.ok) {
    setPrompt(card.kind === 'creature'
      ? `${card.name} joins your board${card.kw.includes('swift') ? ' — SWIFT, it can attack now!' : '.'}`
      : `${card.name} resolves.`);
    afterAction(card.kind === 'creature' ? 'summon' : 'spell');
  }
}

function tryAttack(target) {
  if (ui.selectedAttacker == null) return;
  const res = attack(state, 'player', ui.selectedAttacker, target);
  clearSelection();
  if (res.ok) { setPrompt('A clean strike. Anything else before you end the turn?'); afterAction('attack'); }
  else { sfx.deny(); setPrompt('That target is protected — a GUARD creature must be attacked first.'); render(); }
}

function playerEndTurn() {
  if (!state || state.turn !== 'player' || state.phase !== 'play') return;
  clearSelection();
  endTurn(state, 'player');
  sfx.endTurn();
  setPrompt('The Warden is playing…');
  render();
  runAi();
}

function runAi() {
  stopAi();
  aiTimer = setInterval(() => {
    if (!state || state.phase !== 'play' || state.turn !== 'ai') { stopAi(); render(); return; }
    const step = aiStep(state);
    if (step && step.kind === 'play') sfx.play();
    if (step && step.kind === 'attack') sfx.attack();
    if (state.phase === 'over') { afterAction(); return; }
    if (state.turn === 'player') {
      stopAi();
      setPrompt(`Round ${state.round} — your move. Mana refilled, card drawn.`);
      sfx.draw();
    }
    render();
  }, 720);
}

function stopAi() { if (aiTimer) { clearInterval(aiTimer); aiTimer = null; } }

const actions = {
  'difficulty': (el) => { ui.difficulty = el.dataset.diff; sfx.select(); render(); },
  'start': () => startDuel(ui.difficulty),
  'restart': () => startDuel(ui.difficulty),
  'quit': () => { stopAi(); ui.screen = 'title'; ui.showHelp = false; render(); },
  'help': () => { ui.showHelp = true; render(); },
  'close-help': () => { ui.showHelp = false; render(); },
  'mute': () => { ui.muted = !ui.muted; setMuted(ui.muted); render(); },
  'end-turn': () => playerEndTurn(),
  'hand': (el) => tryPlayHand(Number(el.dataset.index)),
  'select-attacker': (el) => {
    if (!state || state.turn !== 'player' || state.phase !== 'play') return;
    const uid = Number(el.dataset.uid);
    const creature = state.player.board.find(c => c.uid === uid);
    if (!creature) return;
    if (creature.sick) { sfx.deny(); setPrompt(`${CARD_BY_ID[creature.cardId].name} just arrived — it attacks next turn (SWIFT excepted).`); render(); return; }
    if (creature.attacked) { sfx.deny(); setPrompt(`${CARD_BY_ID[creature.cardId].name} has already attacked this turn.`); render(); return; }
    ui.selectedAttacker = uid;
    ui.selectedHand = null;
    ui.targeting = 'attack';
    const guards = legalTargets(state, 'player').every(t => t.kind === 'creature');
    setPrompt(guards
      ? `${CARD_BY_ID[creature.cardId].name} readies — a GUARD blocks the way; strike it.`
      : `${CARD_BY_ID[creature.cardId].name} readies — click an enemy creature or the Warden.`);
    sfx.select();
    render();
  },
  'target-creature': (el) => {
    const target = { kind: 'creature', side: 'ai', uid: Number(el.dataset.uid) };
    if (ui.targeting === 'spell') {
      const res = playCard(state, 'player', ui.selectedHand, target);
      clearSelection();
      if (res.ok) { setPrompt('The bolt finds its mark.'); afterAction('spell'); }
    } else if (ui.targeting === 'attack') tryAttack(target);
  },
  'target-hero': () => {
    const target = { kind: 'hero', side: 'ai' };
    if (ui.targeting === 'spell') {
      const res = playCard(state, 'player', ui.selectedHand, target);
      clearSelection();
      if (res.ok) { setPrompt('The bolt scorches the Warden.'); afterAction('spell'); }
    } else if (ui.targeting === 'attack') tryAttack(target);
  },
};

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el, event);
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.showHelp = !ui.showHelp; render(); return; }
  if (key === 'm') { actions.mute(); return; }
  if (ui.showHelp) { if (key === 'escape' || key === 'enter') { ui.showHelp = false; render(); } return; }
  if (ui.screen === 'title') {
    if (key === 'enter' || key === ' ') startDuel(ui.difficulty);
    if (key === '1') { ui.difficulty = 'casual'; render(); }
    if (key === '2') { ui.difficulty = 'adept'; render(); }
    if (key === '3') { ui.difficulty = 'warden'; render(); }
    return;
  }
  if (!state) return;
  if (state.phase === 'over') {
    if (key === 'r' || key === 'enter') startDuel(ui.difficulty);
    return;
  }
  if (key >= '1' && key <= '8') tryPlayHand(Number(key) - 1);
  else if (key === 'e') playerEndTurn();
  else if (key === 'escape') { clearSelection(); setPrompt('Selection cleared.'); render(); }
  else if (key === 'enter' && ui.targeting) {
    // Enter confirms the boldest legal target: the Warden if reachable.
    const targets = legalTargets(state, 'player');
    const hero = targets.find(t => t.kind === 'hero');
    const target = hero || targets[0];
    if (target) {
      const fake = { dataset: { uid: String(target.uid ?? '') } };
      if (target.kind === 'hero') actions['target-hero'](fake);
      else actions['target-creature'](fake);
    }
  }
});

// ---- seeded screenshot states: real renders of real duel states ----
function shotState(kind) {
  startDuel('adept', 20261218);
  const put = (side, ids, ready = true) => {
    state[side].board = ids.map(id => {
      const card = CARD_BY_ID[id];
      return { uid: Math.floor(Math.random() * 1e9), cardId: id, atk: card.atk,
               hp: card.hp, maxHp: card.hp, sick: !ready, attacked: false };
    });
  };
  if (kind === 'play' || kind === 'win' || kind === 'loss') {
    state.round = 6;
    state.player.hp = 23; state.ai.hp = 19;
    state.player.mana = 4; state.player.maxMana = 6;
    state.ai.mana = 0; state.ai.maxMana = 6;
    state.player.hand = ['comet-lancer', 'ember-bolt', 'tide-mend', 'star-acolyte'];
    state.ai.hand = ['magma-brute', 'void-insight', 'cinder-hound', 'ash-warden', 'sigil-surge'];
    put('player', ['wave-rider', 'elder-treant', 'moon-stag']);
    put('ai', ['ash-warden', 'void-reaper', 'cinder-hound']);
    state.player.board[0].hp = 2;
    state.ai.board[1].hp = 3;
    state.log = [
      'The Warden summons Void Reaper (4/4).',
      'Moon Stag strikes The Warden for 4.',
      'Moon Stag drains 4 health back to You.',
      'Wave Rider trades with Cinder Hound (4 into 3).',
      'Round 6 — your move.',
    ];
    setPrompt('Your move: 4 mana left — Comet Lancer has SWIFT, Ember Bolt awaits a target.');
    if (kind === 'win') {
      state.ai.hp = 0; state.player.hp = 17; state.phase = 'over'; state.winner = 'player';
      state.log.push('Comet Lancer strikes The Warden for 5.', 'The Warden kneels. The sky is yours.');
    }
    if (kind === 'loss') {
      state.player.hp = 0; state.ai.hp = 11; state.phase = 'over'; state.winner = 'ai';
      state.log.push('Deep Leviathan strikes You for 8.', 'The sigils dim. The Warden keeps the sky.');
    }
    render();
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'play' || shot === 'win' || shot === 'loss') shotState(shot);
else render();

// Hooks for headless play-tests: drive the real UI state, no shortcuts
// around the rules.
window.__starfall = {
  get state() { return state; },
  ui, startDuel, tryPlayHand, playerEndTurn,
  selectAttacker: (uid) => actions['select-attacker']({ dataset: { uid: String(uid) } }),
  targetHero: () => actions['target-hero'](),
  targetCreature: (uid) => actions['target-creature']({ dataset: { uid: String(uid) } }),
};

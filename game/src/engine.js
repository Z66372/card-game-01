// Starfall Sigils — duel engine. Pure state transitions: the renderer
// reads state, the AI and the player both act through the same verbs
// (playCard, attack, endTurn). A seeded RNG keeps screenshot states and
// tests reproducible; live games seed from the clock.

import { CARD_BY_ID, buildDeck } from './cards.js';

export const DIFFICULTIES = {
  casual: { label: 'Casual', heroHp: 26, aiHp: 24, aiSkill: 0.35, blurb: 'A gentle Warden. Learn the sigils.' },
  adept:  { label: 'Adept',  heroHp: 30, aiHp: 30, aiSkill: 0.7,  blurb: 'An even duel under falling stars.' },
  warden: { label: 'Warden', heroHp: 30, aiHp: 36, aiSkill: 1.0,  blurb: 'The Warden of the Ninth Sky, unkind.' },
};

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let uid = 1;
function instance(cardId) {
  const base = CARD_BY_ID[cardId];
  return { uid: uid++, cardId, atk: base.atk || 0, hp: base.hp || 0,
           maxHp: base.hp || 0, sick: true, attacked: false };
}

function makeSide(name, hp, deckIds, rng) {
  const deck = deckIds.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { name, hp, maxHp: hp, mana: 0, maxMana: 0, deck, hand: [],
           board: [], fatigue: 0 };
}

export function newDuel(difficulty = 'adept', seed = Date.now()) {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.adept;
  const state = {
    difficulty, rng, round: 1, turn: 'player', phase: 'play',
    winner: null, log: [], lastEvent: null,
    player: makeSide('You', diff.heroHp, buildDeck(), rng),
    ai: makeSide('The Warden', diff.aiHp, buildDeck(), rng),
  };
  for (let i = 0; i < 4; i++) drawCard(state, 'player');
  for (let i = 0; i < 4; i++) drawCard(state, 'ai');
  beginTurn(state, 'player');
  log(state, 'The sigils fall. Your move — spend mana, summon, strike.');
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCard(state, side) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    s.hp -= s.fatigue;
    log(state, `${s.name} has no cards left — fatigue bites for ${s.fatigue}.`);
    checkEnd(state);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= 8) { log(state, `${s.name}'s hand is full; a card burns away.`); return null; }
  s.hand.push(id);
  return id;
}

function beginTurn(state, side) {
  const s = state[side];
  s.maxMana = Math.min(10, state.round);
  s.mana = s.maxMana;
  for (const c of s.board) { c.sick = false; c.attacked = false; }
}

export function canPlay(state, side, handIndex) {
  if (state.phase !== 'play' || state.turn !== side) return false;
  const s = state[side];
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (!card || card.cost > s.mana) return false;
  if (card.kind === 'creature' && s.board.length >= 5) return false;
  return true;
}

// target: {kind:'hero', side} | {kind:'creature', side, uid} | null
export function playCard(state, side, handIndex, target = null) {
  if (!canPlay(state, side, handIndex)) return { ok: false, why: 'cannot play' };
  const s = state[side];
  const foe = state[side === 'player' ? 'ai' : 'player'];
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (card.kind === 'spell' && card.effect === 'damage' && !target) {
    return { ok: false, why: 'needs target' };
  }
  s.hand.splice(handIndex, 1);
  s.mana -= card.cost;
  state.lastEvent = { type: 'play', side, cardId: card.id };
  if (card.kind === 'creature') {
    const c = instance(card.id);
    if (card.kw.includes('swift')) c.sick = false;
    s.board.push(c);
    log(state, `${s.name} summons ${card.name} (${c.atk}/${c.hp}).`);
    if (card.kw.includes('surge')) drawCard(state, side);
  } else {
    resolveSpell(state, side, card, target, foe);
  }
  sweep(state);
  checkEnd(state);
  return { ok: true };
}

function resolveSpell(state, side, card, target, foe) {
  const s = state[side];
  log(state, `${s.name} casts ${card.name}.`);
  if (card.effect === 'damage') damageTarget(state, target, card.amount);
  else if (card.effect === 'damageAllEnemy') {
    for (const c of foe.board) c.hp -= card.amount;
    log(state, `Stars rain on ${foe.name}'s board for ${card.amount}.`);
  } else if (card.effect === 'heal') {
    s.hp = Math.min(s.maxHp, s.hp + card.amount);
    log(state, `${s.name} mends ${card.amount} health.`);
  } else if (card.effect === 'buffAll') {
    for (const c of s.board) { c.atk += card.amount; c.hp += card.amount; c.maxHp += card.amount; }
    log(state, `${s.name}'s creatures bloom +${card.amount}/+${card.amount}.`);
  } else if (card.effect === 'draw') {
    for (let i = 0; i < card.amount; i++) drawCard(state, side);
  } else if (card.effect === 'mana') {
    s.mana += card.amount;
    log(state, `${s.name} surges with +${card.amount} mana.`);
  }
}

function damageTarget(state, target, amount) {
  if (!target) return;
  if (target.kind === 'hero') {
    state[target.side].hp -= amount;
    log(state, `${state[target.side].name} takes ${amount} damage.`);
  } else {
    const c = state[target.side].board.find(x => x.uid === target.uid);
    if (c) { c.hp -= amount; log(state, `${CARD_BY_ID[c.cardId].name} takes ${amount} damage.`); }
  }
}

export function readyAttackers(state, side) {
  return state[side].board.filter(c => !c.sick && !c.attacked && c.atk > 0);
}

export function legalTargets(state, side) {
  const foeSide = side === 'player' ? 'ai' : 'player';
  const foe = state[foeSide];
  const guards = foe.board.filter(c => CARD_BY_ID[c.cardId].kw.includes('guard'));
  if (guards.length) return guards.map(c => ({ kind: 'creature', side: foeSide, uid: c.uid }));
  return [{ kind: 'hero', side: foeSide },
          ...foe.board.map(c => ({ kind: 'creature', side: foeSide, uid: c.uid }))];
}

export function attack(state, side, attackerUid, target) {
  if (state.phase !== 'play' || state.turn !== side) return { ok: false };
  const s = state[side];
  const atk = s.board.find(c => c.uid === attackerUid);
  if (!atk || atk.sick || atk.attacked || atk.atk <= 0) return { ok: false, why: 'not ready' };
  const legal = legalTargets(state, side);
  const okTarget = legal.some(t => t.kind === target.kind && t.side === target.side && t.uid === target.uid);
  if (!okTarget) return { ok: false, why: 'guard blocks' };
  atk.attacked = true;
  const name = CARD_BY_ID[atk.cardId].name;
  state.lastEvent = { type: 'attack', side, uid: attackerUid, target };
  if (target.kind === 'hero') {
    state[target.side].hp -= atk.atk;
    log(state, `${name} strikes ${state[target.side].name} for ${atk.atk}.`);
  } else {
    const def = state[target.side].board.find(c => c.uid === target.uid);
    def.hp -= atk.atk;
    atk.hp -= def.atk;
    log(state, `${name} trades with ${CARD_BY_ID[def.cardId].name} (${atk.atk} into ${def.atk}).`);
  }
  if (CARD_BY_ID[atk.cardId].kw.includes('drain') && atk.hp > 0) {
    s.hp = Math.min(s.maxHp, s.hp + atk.atk);
    log(state, `${name} drains ${atk.atk} health back to ${s.name}.`);
  }
  sweep(state);
  checkEnd(state);
  return { ok: true };
}

function sweep(state) {
  for (const side of ['player', 'ai']) {
    const dead = state[side].board.filter(c => c.hp <= 0);
    for (const c of dead) log(state, `${CARD_BY_ID[c.cardId].name} shatters into stardust.`);
    state[side].board = state[side].board.filter(c => c.hp > 0);
  }
}

function checkEnd(state) {
  if (state.phase === 'over') return;
  if (state.ai.hp <= 0 && state.player.hp > 0) finish(state, 'player');
  else if (state.player.hp <= 0) finish(state, 'ai');
}

function finish(state, winner) {
  state.phase = 'over';
  state.winner = winner;
  log(state, winner === 'player' ? 'The Warden kneels. The sky is yours.'
                                 : 'The sigils dim. The Warden keeps the sky.');
}

export function endTurn(state, side) {
  if (state.phase !== 'play' || state.turn !== side) return { ok: false };
  const next = side === 'player' ? 'ai' : 'player';
  state.turn = next;
  if (next === 'player') state.round += 1;
  beginTurn(state, next);
  drawCard(state, next);
  log(state, next === 'player' ? `Round ${state.round} — your move.` : 'The Warden considers the falling sky…');
  checkEnd(state);
  return { ok: true };
}

// ---- The Warden's brain -------------------------------------------------
// Greedy but not stupid: spends mana on the best curve it can, bolts
// threats, clears Guards, trades up, and goes face when ahead. Skill
// scales how often it takes the best line instead of a random legal one.

function cardScore(card) {
  if (card.kind === 'creature') return card.atk * 1.15 + card.hp + card.kw.length * 1.4;
  return { damage: 3.4, damageAllEnemy: 4.6, heal: 2.2, buffAll: 3.8, draw: 3.2, mana: 1.6 }[card.effect] || 2;
}

export function aiStep(state) {
  const skill = DIFFICULTIES[state.difficulty].aiSkill;
  const pick = (options) => {
    if (!options.length) return null;
    const sorted = options.slice().sort((a, b) => b.score - a.score);
    return state.rng() < skill ? sorted[0] : sorted[Math.floor(state.rng() * sorted.length)];
  };
  if (state.phase !== 'play' || state.turn !== 'ai') return null;
  {
    const options = [];
    state.ai.hand.forEach((id, i) => {
      if (!canPlay(state, 'ai', i)) return;
      const card = CARD_BY_ID[id];
      if (card.kind === 'spell' && card.effect === 'damage') {
        for (const t of legalTargets(state, 'ai')) {
          const bonus = t.kind === 'hero' ? (state.player.hp <= card.amount ? 99 : 0.4) : 1.2;
          options.push({ kind: 'play', i, target: t, score: cardScore(card) + bonus });
        }
      } else if (card.kind === 'spell' && card.effect === 'heal' && state.ai.hp > state.ai.maxHp - 4) {
        // hold the heal
      } else if (card.kind === 'spell' && card.effect === 'damageAllEnemy' && state.player.board.length < 2) {
        // hold the starfall for a real board
      } else {
        options.push({ kind: 'play', i, target: null, score: cardScore(card) });
      }
    });
    for (const c of readyAttackers(state, 'ai')) {
      for (const t of legalTargets(state, 'ai')) {
        let score;
        if (t.kind === 'hero') {
          score = 2 + c.atk * 0.55 + (state.player.hp <= c.atk ? 99 : 0);
        } else {
          const def = state.player.board.find(x => x.uid === t.uid);
          const kills = c.atk >= def.hp, survives = def.atk < c.hp;
          score = (kills ? 3.4 + def.atk * 0.5 : 0.6) + (survives ? 1.6 : -1.2);
        }
        options.push({ kind: 'attack', uid: c.uid, target: t, score });
      }
    }
    const choice = pick(options);
    if (!choice) {
      endTurn(state, 'ai');
      return { kind: 'end' };
    }
    const res = choice.kind === 'play'
      ? playCard(state, 'ai', choice.i, choice.target)
      : attack(state, 'ai', choice.uid, choice.target);
    if (!res.ok) { endTurn(state, 'ai'); return { kind: 'end' }; }
    if (state.phase === 'play' && state.turn === 'ai' &&
        !state.ai.hand.some((_, i) => canPlay(state, 'ai', i)) &&
        readyAttackers(state, 'ai').length === 0) {
      endTurn(state, 'ai');
    }
    return choice;
  }
}

export function aiTakeTurn(state) {
  const steps = [];
  let guard = 0;
  while (state.phase === 'play' && state.turn === 'ai' && guard++ < 40) {
    const step = aiStep(state);
    if (!step || step.kind === 'end') break;
    steps.push(step);
  }
  return steps;
}

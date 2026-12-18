// Hand evaluator for 5 to 7 cards. evaluate() returns one number; a bigger number
// is a better hand, and equal numbers split the pot.

import { RANK_NAME, RANK_PLURAL } from './cards.js';

export const CAT = {
  HIGH: 0, PAIR: 1, TWO_PAIR: 2, TRIPS: 3, STRAIGHT: 4,
  FLUSH: 5, FULL_HOUSE: 6, QUADS: 7, STRAIGHT_FLUSH: 8,
};
export const CAT_NAME = [
  'High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight',
  'Flush', 'Full house', 'Four of a kind', 'Straight flush',
];

const B = 13;
const CAT_UNIT = B ** 5;

function pack(cat, t) {
  let s = cat;
  for (let i = 0; i < 5; i++) s = s * B + (t[i] ?? 0);
  return s;
}

// Highest card of a straight in a 13-bit rank mask, or -1. The wheel (A-2-3-4-5) is five-high.
function straightHigh(mask) {
  for (let hi = 12; hi >= 4; hi--) {
    if (((mask >> (hi - 4)) & 0x1f) === 0x1f) return hi;
  }
  return (mask & 0x100f) === 0x100f ? 3 : -1;
}

function topBits(mask, n) {
  const out = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if (mask & (1 << r)) out.push(r);
  return out;
}

export function evaluate(cards) {
  const count = new Array(13).fill(0);
  const suitMask = [0, 0, 0, 0];
  const suitCount = [0, 0, 0, 0];
  let mask = 0;
  for (const c of cards) {
    const r = c >> 2;
    const s = c & 3;
    count[r]++;
    suitCount[s]++;
    suitMask[s] |= 1 << r;
    mask |= 1 << r;
  }

  let flush = -1;
  for (let s = 0; s < 4; s++) if (suitCount[s] >= 5) flush = s;
  if (flush >= 0) {
    const sf = straightHigh(suitMask[flush]);
    if (sf >= 0) return pack(CAT.STRAIGHT_FLUSH, [sf]);
  }

  let quad = -1;
  const trips = [];
  const pairs = [];
  for (let r = 12; r >= 0; r--) {
    if (count[r] === 4) quad = r;
    else if (count[r] === 3) trips.push(r);
    else if (count[r] === 2) pairs.push(r);
  }

  if (quad >= 0) return pack(CAT.QUADS, [quad, topBits(mask & ~(1 << quad), 1)[0]]);

  if (trips.length && (trips.length > 1 || pairs.length)) {
    const under = Math.max(trips[1] ?? -1, pairs[0] ?? -1);
    return pack(CAT.FULL_HOUSE, [trips[0], under]);
  }

  if (flush >= 0) return pack(CAT.FLUSH, topBits(suitMask[flush], 5));

  const st = straightHigh(mask);
  if (st >= 0) return pack(CAT.STRAIGHT, [st]);

  if (trips.length) {
    return pack(CAT.TRIPS, [trips[0], ...topBits(mask & ~(1 << trips[0]), 2)]);
  }
  if (pairs.length >= 2) {
    const rest = mask & ~(1 << pairs[0]) & ~(1 << pairs[1]);
    return pack(CAT.TWO_PAIR, [pairs[0], pairs[1], topBits(rest, 1)[0]]);
  }
  if (pairs.length === 1) {
    return pack(CAT.PAIR, [pairs[0], ...topBits(mask & ~(1 << pairs[0]), 3)]);
  }
  return pack(CAT.HIGH, topBits(mask, 5));
}

export const categoryOf = (score) => Math.floor(score / CAT_UNIT);

// Split a score back into its category and tiebreak ranks.
export function decode(score) {
  const t = [];
  let s = score;
  for (let i = 0; i < 5; i++) {
    t.unshift(s % B);
    s = Math.floor(s / B);
  }
  return { cat: s, t };
}

// The five cards (out of 5-7) that make the best hand.
export function bestFive(cards) {
  if (cards.length <= 5) return cards.slice();
  const target = evaluate(cards);
  const n = cards.length;
  for (let a = 0; a < n; a++) {
    if (n === 6) {
      const five = cards.filter((_, i) => i !== a);
      if (evaluate(five) === target) return five;
      continue;
    }
    for (let b = a + 1; b < n; b++) {
      const five = cards.filter((_, i) => i !== a && i !== b);
      if (evaluate(five) === target) return five;
    }
  }
  return cards.slice(0, 5);
}

// "Two pair, Kings and Sevens"
export function describe(score) {
  const { cat, t } = decode(score);
  const one = (r) => RANK_NAME[r];
  const many = (r) => RANK_PLURAL[r];
  switch (cat) {
    case CAT.HIGH: return `${one(t[0])} high`;
    case CAT.PAIR: return `Pair of ${many(t[0])}`;
    case CAT.TWO_PAIR: return `Two pair, ${many(t[0])} and ${many(t[1])}`;
    case CAT.TRIPS: return `Three ${many(t[0])}`;
    case CAT.STRAIGHT: return t[0] === 3 ? 'Five-high straight' : `${one(t[0])}-high straight`;
    case CAT.FLUSH: return `${one(t[0])}-high flush`;
    case CAT.FULL_HOUSE: return `Full house, ${many(t[0])} full of ${many(t[1])}`;
    case CAT.QUADS: return `Four ${many(t[0])}`;
    case CAT.STRAIGHT_FLUSH: return t[0] === 12 ? 'Royal flush' : `${one(t[0])}-high straight flush`;
    default: return '';
  }
}

// What each tiebreak slot means, per category. Used to explain close showdowns.
const ROLES = {
  [CAT.HIGH]: ['high card', 'second card', 'third card', 'fourth card', 'fifth card'],
  [CAT.PAIR]: ['pair', 'kicker', 'second kicker', 'third kicker'],
  [CAT.TWO_PAIR]: ['top pair', 'second pair', 'kicker'],
  [CAT.TRIPS]: ['three of a kind', 'kicker', 'second kicker'],
  [CAT.STRAIGHT]: ['top card'],
  [CAT.FLUSH]: ['top flush card', 'second flush card', 'third flush card', 'fourth flush card', 'fifth flush card'],
  [CAT.FULL_HOUSE]: ['three of a kind', 'pair'],
  [CAT.QUADS]: ['four of a kind', 'kicker'],
  [CAT.STRAIGHT_FLUSH]: ['top card'],
};

// Compare two scores. Returns which side wins and, for a same-category win,
// the slot that decided it: { winner: 1 | -1 | 0, sameCat, role, hi, lo }.
export function compare(a, b) {
  if (a === b) return { winner: 0, sameCat: true };
  const A = decode(a);
  const Bd = decode(b);
  const winner = a > b ? 1 : -1;
  if (A.cat !== Bd.cat) return { winner, sameCat: false };
  for (let i = 0; i < 5; i++) {
    if (A.t[i] !== Bd.t[i]) {
      return {
        winner,
        sameCat: true,
        slot: i,
        role: ROLES[A.cat][i],
        hi: Math.max(A.t[i], Bd.t[i]),
        lo: Math.min(A.t[i], Bd.t[i]),
      };
    }
  }
  return { winner: 0, sameCat: true };
}

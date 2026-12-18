// Preflop hand classes ("AKs", "77", "T9o") and range notation ("55+, A2s+, KJo+").

import { RANKS } from './cards.js';

// The 13x13 grid, aces first. Above the diagonal is suited, below is offsuit.
export const GRID_RANKS = 'AKQJT98765432';

export function handClass(c1, c2) {
  let r1 = c1 >> 2;
  let r2 = c2 >> 2;
  if (r1 < r2) [r1, r2] = [r2, r1];
  if (r1 === r2) return RANKS[r1] + RANKS[r2];
  return RANKS[r1] + RANKS[r2] + ((c1 & 3) === (c2 & 3) ? 's' : 'o');
}

export function gridCell(row, col) {
  const a = GRID_RANKS[row];
  const b = GRID_RANKS[col];
  if (row === col) return a + b;
  return row < col ? a + b + 's' : b + a + 'o';
}

export function cellOf(hand) {
  const i = GRID_RANKS.indexOf(hand[0]);
  const j = GRID_RANKS.indexOf(hand[1]);
  if (hand.length === 2) return [i, i];
  return hand[2] === 's' ? [i, j] : [j, i];
}

export const combosOf = (hand) => (hand.length === 2 ? 6 : hand[2] === 's' ? 4 : 12);

export const ALL_HANDS = [];
for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) ALL_HANDS.push(gridCell(i, j));

// "55+" pairs up to aces. "A9s+" keeps the high card and walks the kicker up. "T9s" is one hand.
export function parseRange(text) {
  const out = new Set();
  for (const raw of text.split(',')) {
    const tok = raw.trim();
    if (!tok) continue;
    const plus = tok.endsWith('+');
    const h = plus ? tok.slice(0, -1) : tok;
    const hi = RANKS.indexOf(h[0]);
    const lo = RANKS.indexOf(h[1]);
    if (hi < 0 || lo < 0 || hi < lo) throw new Error(`bad range token "${tok}"`);
    if (hi === lo) {
      if (h.length !== 2) throw new Error(`bad range token "${tok}"`);
      for (let r = hi; r <= (plus ? 12 : hi); r++) out.add(RANKS[r] + RANKS[r]);
    } else {
      const kind = h[2];
      if (kind !== 's' && kind !== 'o') throw new Error(`bad range token "${tok}"`);
      for (let r = lo; r <= (plus ? hi - 1 : lo); r++) out.add(RANKS[hi] + RANKS[r] + kind);
    }
  }
  return out;
}

export function rangePercent(set) {
  let n = 0;
  for (const h of set) n += combosOf(h);
  return (n / 1326) * 100;
}

// Six-max opening ranges, 100 big blinds deep, raise or fold when everyone before
// you has folded. These are simplified house charts in the spirit of common
// published starting charts. They are a sound place to start, not solver output.
// `mixed` lists hands close enough to the line that either play is fine.
export const POSITIONS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

export const POSITION_NAME = {
  UTG: 'under the gun',
  HJ: 'the hijack',
  CO: 'the cutoff',
  BTN: 'the button',
  SB: 'the small blind',
  BB: 'the big blind',
};

const CHARTS = {
  UTG: {
    open: '66+, A2s+, KTs+, QTs+, JTs, T9s, 98s, 87s, 76s, AJo+, KQo',
    mixed: '55, K9s, Q9s, J9s, 65s, ATo, KJo',
  },
  HJ: {
    open: '44+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, 87s, 76s, 65s, ATo+, KJo+, QJo',
    mixed: '33, K8s, T8s, 54s, A9o, KTo, QJo',
  },
  CO: {
    open: '22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, A8o+, KTo+, QTo+, JTo',
    mixed: 'K5s, Q7s, J7s, 64s, A7o, K9o, Q9o, T9o',
  },
  BTN: {
    open: '22+, A2s+, K2s+, Q3s+, J5s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K8o+, Q9o+, J9o+, T8o+, 98o',
    mixed: 'Q2s, J4s, T5s, 95s, 84s, 63s, K7o, Q8o, J8o, 97o, 87o',
  },
  SB: {
    open: '22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A4o+, K9o+, Q9o+, J9o+, T9o',
    mixed: 'Q3s, J5s, 74s, 53s, A3o, K8o, T8o, 98o',
  },
};

export const OPEN_RANGES = {};
for (const [pos, c] of Object.entries(CHARTS)) {
  const open = parseRange(c.open);
  OPEN_RANGES[pos] = { open, mixed: parseRange(c.mixed), percent: rangePercent(open) };
}

// How many grid cells a hand sits from the edge of a range (1 = right on the line).
export function edgeDistance(set, hand) {
  const [r, c] = cellOf(hand);
  const inside = set.has(hand);
  let best = 13;
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 13; j++) {
      if (set.has(gridCell(i, j)) !== inside) {
        best = Math.min(best, Math.max(Math.abs(i - r), Math.abs(j - c)));
      }
    }
  }
  return best;
}

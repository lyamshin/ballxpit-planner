// Cards are integers 0..51: rank * 4 + suit.
// Rank 0 is a deuce, 12 is an ace. Suits: 0 clubs, 1 diamonds, 2 hearts, 3 spades.
// Nothing in engine/ touches the DOM, so the same code can run on a table server later.

export const RANKS = '23456789TJQKA';
export const SUITS = 'cdhs';
export const SUIT_SYMBOL = ['♣', '♦', '♥', '♠'];

export const RANK_NAME = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
export const RANK_PLURAL = ['Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];

export const rankOf = (c) => c >> 2;
export const suitOf = (c) => c & 3;
export const makeCard = (rank, suit) => rank * 4 + suit;

export const cardStr = (c) => RANKS[c >> 2] + SUITS[c & 3];
export const cardPretty = (c) => RANKS[c >> 2].replace('T', '10') + SUIT_SYMBOL[c & 3];

export function parseCard(s) {
  const r = RANKS.indexOf(s[0].toUpperCase());
  const u = SUITS.indexOf(s[1].toLowerCase());
  if (r < 0 || u < 0) throw new Error(`bad card "${s}"`);
  return r * 4 + u;
}
export const parseCards = (s) => s.trim().split(/\s+/).filter(Boolean).map(parseCard);

// Small seedable PRNG so a puzzle can be reproduced from its seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randInt = (rng, n) => Math.floor(rng() * n);
export const pick = (rng, arr) => arr[randInt(rng, arr.length)];

export function pickWeighted(rng, items, weightOf) {
  let total = 0;
  for (const it of items) total += weightOf(it);
  let x = rng() * total;
  for (const it of items) {
    x -= weightOf(it);
    if (x <= 0) return it;
  }
  return items[items.length - 1];
}

export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Every card not in `exclude`, in order.
export function remaining(exclude = []) {
  const gone = new Set(exclude);
  const out = [];
  for (let c = 0; c < 52; c++) if (!gone.has(c)) out.push(c);
  return out;
}

// Deal n random cards that are not in `exclude`.
export function deal(rng, n, exclude = []) {
  return shuffle(rng, remaining(exclude)).slice(0, n);
}

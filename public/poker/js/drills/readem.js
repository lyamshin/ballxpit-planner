// Read 'Em: name the best hand you can make from your two cards and the board.

import { makeCard, shuffle, deal, randInt, pickWeighted } from '../engine/cards.js';
import { evaluate, categoryOf, decode, describe, bestFive, CAT, CAT_NAME } from '../engine/eval.js';

const BASE_RATING = [700, 500, 650, 650, 900, 750, 800, 600, 900];
const WEIGHT = [1, 2, 2.2, 1.6, 2.2, 1.6, 1.6, 0.7, 0.4];

const RULE = [
  'Nothing pairs up, and there is no straight or flush. Your highest card names the hand.',
  'Two cards of one rank, plus your three best side cards (kickers).',
  'Two different pairs, plus one kicker.',
  'Three cards of one rank.',
  'Five ranks in a row. Suits don\'t matter.',
  'Five cards of one suit. They don\'t need to be in a row.',
  'Three of one rank and two of another.',
  'All four cards of one rank.',
  'Five in a row, all one suit. Nothing beats it.',
];

function ranks(rng, n) {
  return shuffle(rng, [...Array(13).keys()]).slice(0, n);
}
function suits(rng, n) {
  return shuffle(rng, [0, 1, 2, 3]).slice(0, n);
}
const anySuit = (rng) => randInt(rng, 4);

// Five cards intended to make `cat`. The caller re-checks, since random suits
// and ranks can land on something better by accident.
function madeHand(rng, cat) {
  switch (cat) {
    case CAT.HIGH:
      return ranks(rng, 5).map((r) => makeCard(r, anySuit(rng)));
    case CAT.PAIR: {
      const [p, a, b, c] = ranks(rng, 4);
      const [s1, s2] = suits(rng, 2);
      return [makeCard(p, s1), makeCard(p, s2), ...[a, b, c].map((r) => makeCard(r, anySuit(rng)))];
    }
    case CAT.TWO_PAIR: {
      const [p, q, k] = ranks(rng, 3);
      const [s1, s2] = suits(rng, 2);
      const [s3, s4] = suits(rng, 2);
      return [makeCard(p, s1), makeCard(p, s2), makeCard(q, s3), makeCard(q, s4), makeCard(k, anySuit(rng))];
    }
    case CAT.TRIPS: {
      const [p, a, b] = ranks(rng, 3);
      const ss = suits(rng, 3);
      return [...ss.map((s) => makeCard(p, s)), makeCard(a, anySuit(rng)), makeCard(b, anySuit(rng))];
    }
    case CAT.STRAIGHT: {
      // One straight in five is the wheel, so the low ace shows up often enough to learn.
      const hi = rng() < 0.2 ? 3 : 4 + randInt(rng, 9);
      const rs = hi === 3 ? [12, 0, 1, 2, 3] : [hi - 4, hi - 3, hi - 2, hi - 1, hi];
      return rs.map((r) => makeCard(r, anySuit(rng)));
    }
    case CAT.FLUSH: {
      const s = anySuit(rng);
      return ranks(rng, 5).map((r) => makeCard(r, s));
    }
    case CAT.FULL_HOUSE: {
      const [p, q] = ranks(rng, 2);
      return [...suits(rng, 3).map((s) => makeCard(p, s)), ...suits(rng, 2).map((s) => makeCard(q, s))];
    }
    case CAT.QUADS: {
      const [p, k] = ranks(rng, 2);
      return [0, 1, 2, 3].map((s) => makeCard(p, s)).concat(makeCard(k, anySuit(rng)));
    }
    default: {
      const s = anySuit(rng);
      const hi = rng() < 0.15 ? 3 : 4 + randInt(rng, 9);
      const rs = hi === 3 ? [12, 0, 1, 2, 3] : [hi - 4, hi - 3, hi - 2, hi - 1, hi];
      return rs.map((r) => makeCard(r, s));
    }
  }
}

function traits(hero, board) {
  const all = [...hero, ...board];
  const score = evaluate(all);
  const { cat, t } = decode(score);
  const count = new Array(13).fill(0);
  for (const c of all) count[c >> 2]++;
  const pairsOrBetter = count.filter((n) => n >= 2).length;
  const tripsCount = count.filter((n) => n >= 3).length;
  return {
    all,
    score,
    cat,
    wheel: (cat === CAT.STRAIGHT || cat === CAT.STRAIGHT_FLUSH) && t[0] === 3,
    threePairs: cat === CAT.TWO_PAIR && pairsOrBetter >= 3,
    twoTrips: cat === CAT.FULL_HOUSE && tripsCount >= 2,
    bigBoat: cat === CAT.FULL_HOUSE && tripsCount === 1 && pairsOrBetter >= 3,
    boardPlays: board.length === 5 && evaluate(board) === score,
  };
}

function ratingOf(hero, board) {
  const tr = traits(hero, board);
  let r = BASE_RATING[tr.cat];
  if (board.length === 5) r += 150;
  if (tr.wheel) r += 200;
  if (tr.threePairs || tr.twoTrips || tr.bigBoat) r += 150;
  if (tr.boardPlays) r += 150;
  return r;
}

function one(rng, target) {
  // Beginners read five cards (the flop). Seven cards come once that is easy.
  const river = target >= 750 ? rng() < 0.85 : rng() < 0.25;
  for (let tries = 0; tries < 200; tries++) {
    const cat = pickWeighted(rng, [0, 1, 2, 3, 4, 5, 6, 7, 8], (c) => WEIGHT[c]);
    const five = madeHand(rng, cat);
    const all = river ? [...five, ...deal(rng, 2, five)] : five;
    if (new Set(all).size !== all.length) continue;
    if (categoryOf(evaluate(all)) !== cat) continue;
    shuffle(rng, all);
    const hero = all.slice(0, 2);
    const board = all.slice(2);
    return { hero, board, rating: ratingOf(hero, board) };
  }
  const all = deal(rng, 7);
  return { hero: all.slice(0, 2), board: all.slice(2), rating: 700 };
}

export default {
  id: 'readem',
  name: "Read 'Em",
  tagline: 'Name your hand',
  icon: 'eye',
  primer: [
    'Your hand is the best five cards you can make from your two and the board.',
    'From weakest to strongest: high card, pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush.',
    'You never get more than five. A third pair or a sixth flush card is just along for the ride.',
  ],

  generate(rng, target) {
    let best = null;
    for (let i = 0; i < 10; i++) {
      const s = one(rng, target);
      const d = Math.abs(s.rating - target) + rng() * 120;
      if (!best || d < best.d) best = { s, d };
    }
    return best.s;
  },

  build(spec) {
    const tr = traits(spec.hero, spec.board);
    const lines = [RULE[tr.cat]];
    if (tr.wheel) lines.push('The ace plays low here: A-2-3-4-5, the smallest straight there is.');
    if (tr.threePairs) lines.push('There are three pairs on show, but a hand is five cards. Only the top two pairs count.');
    if (tr.twoTrips) lines.push('Two sets of three: the bigger one stays three of a kind and the smaller one supplies the pair.');
    if (tr.bigBoat) lines.push('With two pairs to choose from, the higher one fills the house.');
    if (tr.boardPlays) lines.push('Your two cards don\'t play. The board alone is your best five, so everyone still in has it too.');
    return {
      scene: { hero: spec.hero, board: spec.board },
      prompt: "What's your best hand?",
      options: CAT_NAME.map((label) => ({ label })),
      layout: 'grid',
      correct: [tr.cat],
      explain: {
        title: describe(tr.score),
        lines,
        highlight: bestFive(tr.all),
      },
    };
  },
};

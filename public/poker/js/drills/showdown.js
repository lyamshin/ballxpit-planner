// Showdown: two hands are turned over. Who takes the pot?

import { makeCard, deal, randInt, pickWeighted, RANK_NAME, RANK_PLURAL } from '../engine/cards.js';
import { evaluate, decode, describe, bestFive, compare, CAT } from '../engine/eval.js';

export const FOES = ['Dutch', 'Belle', 'Doc', 'Slim', 'Calamity', 'Tex'];

const RATING = { easy: 600, rank: 800, kicker: 1050, split: 1200 };

function classify(hero, villain, board) {
  const h = evaluate([...hero, ...board]);
  const v = evaluate([...villain, ...board]);
  const cmp = compare(h, v);
  let type;
  if (cmp.winner === 0) type = 'split';
  else if (!cmp.sameCat) type = 'easy';
  else type = cmp.slot === 0 ? 'rank' : 'kicker';
  return { h, v, cmp, type };
}

function dealOne(rng) {
  const hero = deal(rng, 2);
  let villain;
  if (rng() < 0.5) {
    // Give both players the same rank half the time, so kickers matter.
    const r = hero[0] >> 2;
    const s = ((hero[0] & 3) + 1 + randInt(rng, 3)) % 4;
    const shared = makeCard(r, s);
    villain = shared === hero[1] ? deal(rng, 2, hero) : [shared, ...deal(rng, 1, [...hero, shared])];
  } else {
    villain = deal(rng, 2, hero);
  }
  const board = deal(rng, 5, [...hero, ...villain]);
  return { hero, villain, board };
}

const lower = (s) => s[0].toLowerCase() + s.slice(1);

function sameCatLead(cat, slot, t) {
  switch (cat) {
    case CAT.HIGH: return 'Neither hand has a pair.';
    case CAT.PAIR: return `You both have a pair of ${RANK_PLURAL[t[0]]}.`;
    case CAT.TWO_PAIR: return slot === 1 ? 'You both have the same top pair.' : 'You both have the same two pair.';
    case CAT.TRIPS: return `You both have three ${RANK_PLURAL[t[0]]}.`;
    case CAT.FLUSH: return 'You both have a flush.';
    case CAT.FULL_HOUSE: return 'You both have the same three of a kind.';
    case CAT.QUADS: return 'The four of a kind is on the board.';
    default: return 'You both have the same kind of hand.';
  }
}

export default {
  id: 'showdown',
  name: 'Showdown',
  tagline: 'Who takes the pot?',
  icon: 'pistols',
  primer: [
    'Both hands are face up. Each player makes their best five from their own two cards and the board.',
    'The better kind of hand wins. If both have the same kind, the higher ranks win, then the kickers.',
    'If the best five match exactly, the pot is split. Suits never break a tie.',
  ],

  generate(rng, target) {
    const w = target < 750
      ? { easy: 6, rank: 3, kicker: 1, split: 0.5 }
      : target < 1000
        ? { easy: 2, rank: 3, kicker: 3, split: 1.5 }
        : { easy: 1, rank: 2, kicker: 4, split: 3 };
    const want = pickWeighted(rng, Object.keys(w), (k) => w[k]);
    let d;
    let c;
    for (let tries = 0; tries < 5000; tries++) {
      d = dealOne(rng);
      c = classify(d.hero, d.villain, d.board);
      if (c.type === want) break;
    }
    return { ...d, foe: randInt(rng, FOES.length), rating: RATING[c.type] };
  },

  build(spec) {
    const foe = FOES[spec.foe % FOES.length];
    const { h, v, cmp } = classify(spec.hero, spec.villain, spec.board);
    const lines = [`You: ${describe(h)}.`, `${foe}: ${describe(v)}.`];
    let title;
    let highlight;
    if (cmp.winner === 0) {
      title = 'Split pot';
      highlight = bestFive([...spec.hero, ...spec.board]);
      lines.push(evaluate(spec.board) === h
        ? 'Neither of you can beat the board, so you both play it and split.'
        : 'Your best five cards match exactly. Suits never break a tie, so you split.');
    } else {
      const heroWins = cmp.winner === 1;
      title = heroWins ? 'You take the pot' : `${foe} takes the pot`;
      highlight = bestFive(heroWins ? [...spec.hero, ...spec.board] : [...spec.villain, ...spec.board]);
      const win = heroWins ? h : v;
      const lose = heroWins ? v : h;
      if (!cmp.sameCat || cmp.slot === 0) {
        lines.push(`${describe(win)} beats ${lower(describe(lose))}.`);
      } else {
        const { cat, t } = decode(win);
        lines.push(`${sameCatLead(cat, cmp.slot, t)} The ${cmp.role} settles it: ${RANK_NAME[cmp.hi]} beats ${RANK_NAME[cmp.lo]}.`);
      }
    }
    return {
      scene: { hero: spec.hero, villain: spec.villain, board: spec.board, foe },
      prompt: 'Who takes the pot?',
      options: [{ label: 'You' }, { label: 'Split' }, { label: foe }],
      layout: 'row',
      correct: [cmp.winner === 1 ? 0 : cmp.winner === 0 ? 1 : 2],
      explain: { title, lines, highlight },
    };
  },
};

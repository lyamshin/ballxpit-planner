import test from 'node:test';
import assert from 'node:assert/strict';

import { parseCards, mulberry32, deal } from '../../public/poker/js/engine/cards.js';
import { evaluate, categoryOf, describe, bestFive, compare, CAT } from '../../public/poker/js/engine/eval.js';
import {
  parseRange, rangePercent, handClass, gridCell, cellOf, ALL_HANDS, OPEN_RANGES, edgeDistance,
} from '../../public/poker/js/engine/ranges.js';

const ev = (s) => evaluate(parseCards(s));
const cat = (s) => categoryOf(ev(s));

test('categories', () => {
  assert.equal(cat('As Kd 9h 7c 3s 2d 4h'), CAT.HIGH);
  assert.equal(cat('As Ad 9h 7c 3s 2d 5h'), CAT.PAIR);
  assert.equal(cat('As Ad 9h 9c 3s 2d 5h'), CAT.TWO_PAIR);
  assert.equal(cat('As Ad Ah 9c 3s 2d 5h'), CAT.TRIPS);
  assert.equal(cat('5s 6d 7h 8c 9s 2d Kh'), CAT.STRAIGHT);
  assert.equal(cat('As 2d 3h 4c 5s 9d Kh'), CAT.STRAIGHT);
  assert.equal(cat('As Ks 9s 7s 3s 2d 5h'), CAT.FLUSH);
  assert.equal(cat('As Ad Ah 9c 9s 2d 5h'), CAT.FULL_HOUSE);
  assert.equal(cat('As Ad Ah Ac 9s 2d 5h'), CAT.QUADS);
  assert.equal(cat('5s 6s 7s 8s 9s 2d Kh'), CAT.STRAIGHT_FLUSH);
  assert.equal(cat('As 2s 3s 4s 5s 9d Kh'), CAT.STRAIGHT_FLUSH);
});

test('a flush and a straight in different suits is only a flush', () => {
  assert.equal(cat('5s 6s 7s 8d 9s Ks 2h'), CAT.FLUSH);
});

test('ordering inside and across categories', () => {
  assert.ok(ev('As Ad Kh 7c 3s') > ev('As Ad Qh Jc Ts'), 'kicker decides a pair');
  assert.ok(ev('2s 2d 3h 4c 5s') > ev('As Kd Qh Jc 9s'), 'any pair beats ace high');
  assert.ok(ev('6s 2d 3h 4c 5s') > ev('As 2d 3h 4c 5s'), 'six-high straight beats the wheel');
  assert.ok(ev('As 2d 3h 4c 5s') > ev('As Ad Ah Kc Qs'), 'the wheel beats trips');
  assert.ok(ev('2s 2d 2h 3c 3s') > ev('As Ks Qs Js 9s'), 'full house beats a flush');
  assert.equal(ev('As Kd Qh Jc 9s'), ev('Ah Kc Qs Jd 9h'), 'suits never break a tie');
});

test('seven cards: three pairs, two sets of trips, board plays', () => {
  assert.equal(describe(ev('As Ad Kh Kc Qs Qd 2h')), 'Two pair, Aces and Kings');
  assert.equal(ev('As Ad Kh Kc Qs Qd 2h'), ev('As Ad Kh Kc Qs 3d 2h'), 'third pair is only a kicker');
  assert.equal(describe(ev('As Ad Ah Kc Ks Kd 2h')), 'Full house, Aces full of Kings');
  assert.equal(describe(ev('Ts Js Qs Ks As 2d 2h')), 'Royal flush');
  assert.equal(describe(ev('As 2d 3h 4c 5s 9d Kh')), 'Five-high straight');
});

test('bestFive returns five cards that score the same as all seven', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 3000; i++) {
    const seven = deal(rng, 7);
    const five = bestFive(seven);
    assert.equal(five.length, 5);
    assert.equal(evaluate(five), evaluate(seven));
    const six = seven.slice(0, 6);
    assert.equal(evaluate(bestFive(six)), evaluate(six));
  }
});

test('evaluate agrees with a brute-force best-of-21 on random deals', () => {
  const rng = mulberry32(99);
  for (let i = 0; i < 3000; i++) {
    const seven = deal(rng, 7);
    let best = 0;
    for (let a = 0; a < 7; a++) {
      for (let b = a + 1; b < 7; b++) {
        best = Math.max(best, evaluate(seven.filter((_, k) => k !== a && k !== b)));
      }
    }
    assert.equal(evaluate(seven), best);
  }
});

test('category frequencies over seven random cards look like the known odds', () => {
  const rng = mulberry32(2024);
  const n = 200000;
  const seen = new Array(9).fill(0);
  for (let i = 0; i < n; i++) seen[categoryOf(evaluate(deal(rng, 7)))]++;
  const expected = [0.174, 0.438, 0.235, 0.0483, 0.0462, 0.0303, 0.026, 0.00168, 0.00031];
  expected.forEach((p, c) => {
    const got = seen[c] / n;
    assert.ok(Math.abs(got - p) < Math.max(0.004, p * 0.5), `category ${c}: ${got} vs ${p}`);
  });
});

test('compare explains what decided it', () => {
  const k = compare(ev('As Kd Kh 7c 3s 2d 4h'), ev('Qs Kc Kh 7c 3s 2d 4h'));
  assert.equal(k.winner, 1);
  assert.equal(k.role, 'kicker');
  assert.equal(compare(ev('As Ad 2h 3c 4s'), ev('Ks Kd Kh 3c 4s')).sameCat, false);
  assert.equal(compare(ev('As Kd Qh Jc 9s'), ev('Ah Kc Qs Jd 9h')).winner, 0);
});

test('range notation', () => {
  assert.deepEqual([...parseRange('TT+')].sort(), ['AA', 'JJ', 'KK', 'QQ', 'TT']);
  assert.deepEqual([...parseRange('KTs+')].sort(), ['KJs', 'KQs', 'KTs']);
  assert.deepEqual([...parseRange('A2o+')].length, 12);
  assert.deepEqual([...parseRange('76s, 22')].sort(), ['22', '76s']);
  assert.ok(Math.abs(rangePercent(new Set(ALL_HANDS)) - 100) < 1e-9);
  assert.equal(ALL_HANDS.length, 169);
  assert.equal(new Set(ALL_HANDS).size, 169);
});

test('hand classes and grid cells round-trip', () => {
  assert.equal(handClass(...parseCards('Ks Ad')), 'AKo');
  assert.equal(handClass(...parseCards('9h Th')), 'T9s');
  assert.equal(handClass(...parseCards('7h 7d')), '77');
  for (const h of ALL_HANDS) assert.equal(gridCell(...cellOf(h)), h);
});

test('opening charts widen toward the button and stay in a sane band', () => {
  const pct = (p) => OPEN_RANGES[p].percent;
  assert.ok(pct('UTG') > 12 && pct('UTG') < 18, `UTG ${pct('UTG')}`);
  assert.ok(pct('HJ') > pct('UTG'));
  assert.ok(pct('CO') > pct('HJ'));
  assert.ok(pct('BTN') > pct('CO') && pct('BTN') < 50);
  assert.ok(pct('SB') > pct('CO') && pct('SB') < pct('BTN'));
  for (const pos of ['UTG', 'HJ', 'CO']) {
    const next = { UTG: 'HJ', HJ: 'CO', CO: 'BTN' }[pos];
    for (const h of OPEN_RANGES[pos].open) {
      assert.ok(OPEN_RANGES[next].open.has(h), `${h} opens ${pos} but not ${next}`);
    }
  }
});

test('every mixed hand sits on the edge of its chart', () => {
  for (const [pos, r] of Object.entries(OPEN_RANGES)) {
    for (const h of r.mixed) {
      assert.equal(edgeDistance(r.open, h), 1, `${pos} ${h}`);
    }
  }
});

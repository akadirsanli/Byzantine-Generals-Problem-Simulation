'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');

function* subsets(n, size, start = 0) {
  if (size === 0) return yield [];
  for (let i = start; i < n; i++) for (const rest of subsets(n, size - 1, i + 1)) yield [i, ...rest];
}

test('majority falls back to retreat on a tie', () => {
  assert.equal(E.majority(['A', 'R']), 'R');
  assert.equal(E.majority(['A', 'A', 'R']), 'A');
});

test('OM(m) sends the expected number of messages', () => {
  assert.equal(E.simulate({ n: 4, traitors: [1] }).messages.length, 3 + 3 * 2);
  assert.equal(E.simulate({ n: 7, traitors: [1, 2] }).messages.length, 6 + 6 * 5 + 6 * 5 * 4);
  assert.equal(E.simulate({ n: 10, traitors: [1, 2, 3] }).messages.length, 9 + 72 + 504 + 3024);
});

test('without traitors everyone follows the order', () => {
  for (const protocol of ['oral', 'signed'])
    for (const order of ['A', 'R'])
      for (let n = 3; n <= 10; n++) {
        const r = E.simulate({ n, traitors: [], protocol, order });
        assert.ok(r.ok && Object.values(r.decisions).every((d) => d === order));
      }
});

test('four generals survive every possible plan of one traitor (exhaustive)', () => {
  for (const order of ['A', 'R'])
    for (const t of [0, 1, 2, 3])
      for (let bits = 0; bits < 8; bits++) {
        const plan = { oral: (path, to) => ((bits >> (to - 1)) & 1 ? 'A' : 'R') };
        const r = E.simulate({ n: 4, traitors: [t], order, plan });
        assert.ok(r.ok, JSON.stringify({ order, t, bits }));
      }
});

test('oral messages: every n <= 3t can be broken, no attack breaks n > 3t', () => {
  for (let t = 1; t <= 3; t++)
    for (let n = Math.max(3, t + 2); n <= 10; n++)
      assert.equal(E.probe(n, t, 'oral', 10).broken, n <= 3 * t, `n=${n} t=${t}`);
});

test('whenever a guarantee is claimed, no attack succeeds', () => {
  for (const protocol of ['oral', 'signed'])
    for (let n = 3; n <= 7; n++)
      for (let t = 1; t <= Math.min(3, n - 1); t++)
        for (const traitors of subsets(n, t))
          for (const order of ['A', 'R'])
            for (let rounds = 1; rounds <= Math.min(4, n - 1); rounds++) {
              const r = E.simulate({ n, traitors, order, protocol, rounds });
              if (r.guaranteed) assert.ok(r.ok, JSON.stringify(r.cfg));
            }
});

test('signed messages: t + 1 rounds hold, t rounds do not', () => {
  for (let t = 1; t <= 3; t++) {
    const traitors = Array.from({ length: t }, (_, i) => i);
    for (let n = t + 2; n <= 8; n++) {
      assert.ok(E.simulate({ n, traitors, protocol: 'signed', rounds: t + 1 }).ok);
      assert.ok(!E.simulate({ n, traitors, protocol: 'signed', rounds: t }).ok, `n=${n} t=${t}`);
    }
  }
});

test('a forged order is never believed', () => {
  const r = E.simulate({ n: 4, traitors: [2], protocol: 'signed', strategy: 'liar' });
  assert.ok(r.messages.some((m) => !m.valid));
  assert.ok(r.ok && r.decisions[1] === 'A' && r.decisions[3] === 'A');
});

test('the same seed replays the same run', () => {
  const run = () => E.simulate({ n: 6, traitors: [0, 2], strategy: 'random', seed: 42 });
  assert.deepEqual(run().messages, run().messages);
});

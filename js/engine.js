/*
 * Byzantine agreement engine. No DOM, no dependencies.
 *
 * Implements both algorithms from Lamport, Shostak and Pease,
 * "The Byzantine Generals Problem" (1982):
 *   - OM(m): oral messages. Anyone can misreport what they heard.
 *   - SM(m): signed messages. Orders carry a chain of signatures that cannot be forged.
 *
 * General 0 is the commander. `rounds` is m + 1.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ATTACK = 'A';
  const RETREAT = 'R';
  const MAX_ROUNDS = 4;
  const opposite = (v) => (v === ATTACK ? RETREAT : ATTACK);

  /** Strict majority; a tie falls back to RETREAT, as in the paper. */
  function majority(values) {
    let attack = 0;
    for (const v of values) if (v === ATTACK) attack++;
    return attack * 2 > values.length ? ATTACK : RETREAT;
  }

  function autoRounds(n, traitorCount) {
    return Math.max(1, Math.min(Math.max(2, traitorCount + 1), n - 1, MAX_ROUNDS));
  }

  /** Small deterministic PRNG (mulberry32), so every run can be replayed from its seed. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- oral

  function runOral(cfg, plan) {
    const { n, order, rounds } = cfg;
    const traitor = new Set(cfg.traitors);
    const messages = [];
    const heard = new Map(); // "path>receiver" -> value
    const key = (path, to) => path.join('.') + '>' + to;

    let paths = [[0]];
    for (let round = 1; round <= rounds; round++) {
      const next = [];
      for (const path of paths) {
        const from = path[path.length - 1];
        const truth = round === 1 ? order : heard.get(key(path.slice(0, -1), from));
        for (let to = 1; to < n; to++) {
          if (path.includes(to)) continue;
          const value = traitor.has(from) ? plan.oral(path, to, truth) : truth;
          heard.set(key(path, to), value);
          messages.push({ round, from, to, path, value, valid: true, lie: value !== truth });
          if (round < rounds) next.push(path.concat(to));
        }
      }
      paths = next;
    }

    // What `who` concludes was sent along `path`, by recursive majority.
    function conclude(path, who) {
      const direct = heard.get(key(path, who));
      if (path.length === rounds) return direct;
      const votes = [direct];
      for (let j = 1; j < n; j++) {
        if (j !== who && !path.includes(j)) votes.push(conclude(path.concat(j), who));
      }
      return majority(votes);
    }

    const ledger = {};
    const decisions = { 0: order };
    for (let i = 1; i < n; i++) {
      const row = { 0: [heard.get(key([0], i))] };
      if (rounds > 1) {
        for (let j = 1; j < n; j++) if (j !== i) row[j] = [conclude([0, j], i)];
      }
      ledger[i] = row;
      decisions[i] = majority(Object.values(row).map((cell) => cell[0]));
    }
    return { messages, ledger, decisions };
  }

  // -------------------------------------------------------------- signed

  function runSigned(cfg, plan) {
    const { n, order, rounds } = cfg;
    const traitor = new Set(cfg.traitors);
    const messages = [];
    const known = [];
    const ledger = {};
    for (let i = 0; i < n; i++) {
      known.push(new Set());
      if (i) ledger[i] = {};
    }

    let inbox = []; // valid letters delivered in the previous round
    const deliver = (round, from, to, chain, value, valid, truth) => {
      messages.push({ round, from, to, path: chain, value, valid, lie: !valid || value !== truth });
      const cell = (ledger[to][from] = ledger[to][from] || []);
      const mark = valid ? value : 'X';
      if (!cell.includes(mark)) cell.push(mark);
      if (valid) inbox.push({ to, chain, value });
    };

    for (let to = 1; to < n; to++) {
      const value = traitor.has(0) ? plan.signedOrder(to) : order;
      if (value) deliver(1, 0, to, [0], value, true, order);
    }

    for (let round = 2; round <= rounds + 1; round++) {
      const letters = inbox;
      inbox = [];
      const relays = [];
      const relayed = new Set();
      for (const letter of letters) {
        const isNew = !known[letter.to].has(letter.value);
        known[letter.to].add(letter.value);
        const id = letter.to + letter.value;
        // Loyal generals pass on each order once; traitors may reuse any letter they hold.
        if ((isNew || traitor.has(letter.to)) && !relayed.has(id)) {
          relayed.add(id);
          relays.push(letter);
        }
      }
      if (round > rounds) break;
      for (const { to: from, chain, value } of relays) {
        for (let to = 1; to < n; to++) {
          if (to === from || chain.includes(to)) continue;
          const signed = chain.concat(from);
          const action = traitor.has(from) ? plan.signedRelay({ from, to, value, round, rounds }) : 'send';
          if (action === 'send') deliver(round, from, to, signed, value, true, value);
          else if (action === 'forge') deliver(round, from, to, signed, opposite(value), false, value);
        }
      }
    }

    const decisions = { 0: order };
    for (let i = 1; i < n; i++) {
      decisions[i] = known[i].size === 1 ? [...known[i]][0] : RETREAT;
    }
    return { messages, ledger, decisions };
  }

  // ------------------------------------------------------- traitor plans

  const always = (oral, signedOrder, signedRelay) => ({ oral, signedOrder, signedRelay });

  function liarPlan(cfg) {
    return always((p, to, truth) => opposite(truth), () => opposite(cfg.order), () => 'forge');
  }

  function loyalLieutenants(cfg) {
    const out = [];
    for (let i = 1; i < cfg.n; i++) if (!cfg.traitors.includes(i)) out.push(i);
    return out;
  }

  /** Tell the first `cut` loyal lieutenants one thing and everyone else the other. */
  function splitPlan(cfg, cut, first = ATTACK) {
    const loyal = loyalLieutenants(cfg);
    if (cut === undefined) cut = Math.ceil(loyal.length / 2);
    const side = (to) => {
      const at = loyal.indexOf(to);
      return at >= 0 && at < cut ? first : opposite(first);
    };
    return always((p, to) => side(to), side, ({ to, value }) => (side(to) === value ? 'send' : 'withhold'));
  }

  function randomPlan(seed) {
    const next = rng(seed);
    const coin = () => (next() < 0.5 ? ATTACK : RETREAT);
    return always(coin, coin, () => ['send', 'withhold', 'forge'][Math.floor(next() * 3)]);
  }

  /**
   * The impossibility proof turned into an attack. With n <= 3m the loyal generals
   * fit in two camps no larger than the traitors' own. The traitors then act out an
   * imaginary ring in which a second copy of everyone follows the opposite order,
   * showing each camp a perfectly consistent, and different, war.
   */
  function mirrorPlan(cfg, swap) {
    const traitor = new Set(cfg.traitors);
    const loyal = [];
    for (let i = 0; i < cfg.n; i++) if (!traitor.has(i)) loyal.push(i);
    const half = Math.ceil(loyal.length / 2);
    const camp = {}; // 0 holds the commander; links between camps 2 and 0 cross into the mirror
    const bad = traitor.has(0) ? 0 : swap ? 1 : 2;
    const [first, second] = [0, 1, 2].filter((c) => c !== bad);
    loyal.forEach((id, k) => (camp[id] = k < half ? first : second));
    traitor.forEach((id) => (camp[id] = bad));
    const base = bad === 0 ? (swap ? RETREAT : ATTACK) : bad === 1 ? opposite(cfg.order) : cfg.order;
    const oral = (path, to) => {
      let world = 0;
      if (bad === 1 && camp[to] === 0) world = 1;
      let at = to;
      for (let k = path.length - 1; k >= 0; k--) {
        if (Math.abs(camp[at] - camp[path[k]]) === 2) world ^= 1;
        at = path[k];
      }
      return world ? opposite(base) : base;
    };
    const split = splitPlan(cfg);
    return always(oral, split.signedOrder, split.signedRelay);
  }

  /** Pass a hidden second order between traitors; show it to one victim in the last round. */
  function whisperPlan(cfg) {
    const victim = loyalLieutenants(cfg)[0];
    const ring = cfg.traitors.filter((i) => i !== 0).sort((a, b) => a - b);
    const split = splitPlan(cfg);
    const hidden = (v) => v === RETREAT;
    return always(
      split.oral,
      (to) => (to === ring[0] ? RETREAT : ATTACK),
      ({ from, to, value, round, rounds }) => {
        if (!hidden(value)) return 'send';
        if (round === rounds) return to === victim ? 'send' : 'withhold';
        return to === ring[ring.indexOf(from) + 1] ? 'send' : 'withhold';
      }
    );
  }

  function* attacks(cfg, randomTries) {
    if (cfg.protocol === 'oral') {
      yield mirrorPlan(cfg, false);
      yield mirrorPlan(cfg, true);
    } else {
      yield whisperPlan(cfg);
    }
    const loyal = loyalLieutenants(cfg).length;
    for (let cut = Math.ceil(loyal / 2); cut >= 0; cut--) {
      yield splitPlan(cfg, cut, ATTACK);
      yield splitPlan(cfg, cut, RETREAT);
    }
    yield liarPlan(cfg);
    for (let s = 1; s <= randomTries; s++) yield randomPlan(s);
  }

  // ------------------------------------------------------------- running

  function judge(cfg, decisions) {
    const loyal = loyalLieutenants(cfg);
    const commanderLoyal = !cfg.traitors.includes(0);
    const agreement = loyal.every((i) => decisions[i] === decisions[loyal[0]]);
    const validity = commanderLoyal ? loyal.every((i) => decisions[i] === cfg.order) : null;
    return { agreement, validity, ok: agreement && validity !== false };
  }

  /** True when the theorem rules out every possible traitor strategy. */
  function guaranteed({ n, traitors, protocol, rounds }) {
    const t = traitors.length;
    if (t === 0 || n - t < 2) return true;
    if (protocol === 'signed') return rounds >= t + 1 || !traitors.includes(0);
    return rounds >= t + 1 && n > 3 * (rounds - 1);
  }

  function execute(cfg, plan) {
    const result = (cfg.protocol === 'signed' ? runSigned : runOral)(cfg, plan);
    return Object.assign(result, judge(cfg, result.decisions));
  }

  /** Try many traitor plans; return the first that breaks the army, if any does. */
  function findBreak(cfg, randomTries = 60) {
    let tried = 0;
    for (const plan of attacks(cfg, randomTries)) {
      tried++;
      const result = execute(cfg, plan);
      if (!result.ok) return { result, tried, broken: true };
    }
    return { result: execute(cfg, splitPlan(cfg)), tried, broken: false };
  }

  /**
   * cfg: { n, traitors: number[], order, protocol: 'oral'|'signed', rounds?, strategy?, seed?, plan? }
   * strategy: 'worst' | 'split' | 'liar' | 'random'
   */
  function simulate(input) {
    const cfg = Object.assign({ order: ATTACK, protocol: 'oral', strategy: 'worst', seed: 1 }, input);
    cfg.rounds = Math.max(1, Math.min(cfg.rounds || autoRounds(cfg.n, cfg.traitors.length), cfg.n - 1));
    let result;
    let tried = 1;
    if (cfg.plan) result = execute(cfg, cfg.plan);
    else if (!cfg.traitors.length) result = execute(cfg, liarPlan(cfg));
    else if (cfg.strategy === 'liar') result = execute(cfg, liarPlan(cfg));
    else if (cfg.strategy === 'split') result = execute(cfg, splitPlan(cfg));
    else if (cfg.strategy === 'random') result = execute(cfg, randomPlan(cfg.seed));
    else ({ result, tried } = findBreak(cfg));
    return Object.assign(result, { cfg, tried, guaranteed: guaranteed(cfg) });
  }

  /** Can t traitors among n break the protocol, over both traitor placements and both orders? */
  function probe(n, t, protocol, randomTries = 20) {
    if (n - t < 2) return { empty: true };
    const ids = (from) => Array.from({ length: t }, (_, k) => from + k);
    let tried = 0;
    for (const traitors of [ids(n - t), [0].concat(ids(n - t + 1).slice(0, t - 1))]) {
      for (const order of [ATTACK, RETREAT]) {
        const cfg = { n, traitors, order, protocol, rounds: autoRounds(n, t) };
        const found = findBreak(cfg, randomTries);
        tried += found.tried;
        if (found.broken) return { broken: true, tried, cfg };
      }
    }
    return { broken: false, tried, cfg: { n, traitors: ids(n - t), order: ATTACK, protocol } };
  }

  return { ATTACK, RETREAT, MAX_ROUNDS, opposite, majority, autoRounds, guaranteed, simulate, probe };
});

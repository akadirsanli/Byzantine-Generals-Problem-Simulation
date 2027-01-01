/* The simulator: controls, animated scene, evidence table, and the map of what can be broken. */
{
  const { NAMES, WORDS, INK, icon, token, bust, city } = Draw;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  const press = (box, value) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(value))));

  const MAX_TRAITORS = 3;
  const PRESETS = [
    { name: 'Three are not enough', n: 3, traitors: [1] },
    { name: 'Four are', n: 4, traitors: [1] },
    { name: 'Two traitors, seven generals', n: 7, traitors: [0, 3] },
    { name: 'One round too few', n: 7, traitors: [0, 3], rounds: 2 },
    { name: 'Seals beat a traitor majority', n: 5, traitors: [0, 1, 2], protocol: 'signed' },
  ];
  const BASE = { order: 'A', protocol: 'oral', rounds: 0, strategy: 'worst', seed: 1 };

  let war = { ...BASE, ...PRESETS[2], traitors: [...PRESETS[2].traitors] };
  let run;
  let clock = 0; // one unit per round, plus one for the march
  let goal = 0;
  let playing = false;
  let last = 0;
  let place = [];
  let flights = [];
  let shownPhase = -1;

  const end = () => run.cfg.rounds + 1;

  // ------------------------------------------------------------- scene
  function layout() {
    const svg = $('scene');
    const w = svg.clientWidth || 700;
    const h = svg.clientHeight || 500;
    const n = war.n;
    const s = Math.min(1.15, w / (n > 6 ? 560 : 420), 1.35 - n * 0.045);
    const rx = Math.min(w / 2 - 46 * s, 400);
    const ry = h / 2 - 56 * s;
    place = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const down = Math.sin(a) > 0 && n % 2 ? Math.cos(Math.PI / n) : 1; // odd rings still reach the bottom edge
      return { x: w / 2 + rx * Math.cos(a), y: h / 2 - 8 + (ry * Math.sin(a)) / down, s };
    });
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<g transform="translate(${w / 2} ${h / 2}) scale(${Math.min(1.25, w / 480)})">${city()}</g><g id="trails" fill="none"></g>
      ${place.map((p, i) => {
        const bad = war.traitors.includes(i);
        return `<g class="gen ${bad ? 'bad' : ''}" data-i="${i}" role="button" tabindex="0" aria-pressed="${bad}" aria-label="${NAMES[i]}${i ? '' : ', commander'}, ${bad ? 'traitor' : 'loyal'}. Switch side."><circle class="hit" cx="${p.x}" cy="${p.y}" r="${33 * s}"/>${bust(i, { ...p, traitor: bad })}
          <text x="${p.x}" y="${p.y + 42 * s + 15}" text-anchor="middle" font-size="${w < 500 ? 13 : 15}" font-weight="700" stroke="#f6d77c" stroke-width="4" paint-order="stroke">${NAMES[i]}</text></g>`;
      }).join('')}<g id="riders" pointer-events="none"></g>`;
    shownPhase = -1;
  }

  /** One rider per sender, receiver and round, carrying everything sent between them. */
  function bundle() {
    flights = Array.from({ length: run.cfg.rounds + 1 }, () => []);
    const index = new Map();
    for (const m of run.messages) {
      const key = `${m.round}:${m.from}:${m.to}`;
      let f = index.get(key);
      if (!f) {
        f = { from: m.from, to: m.to, values: new Set(), count: 0, forged: true };
        index.set(key, f);
        flights[m.round].push(f);
      }
      f.values.add(m.value);
      f.count++;
      if (m.valid) f.forged = false;
    }
  }

  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  function curve(f) {
    const p = place[f.from];
    const q = place[f.to];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    return { p, q, c: { x: (p.x + q.x) / 2 - dy * 0.14, y: (p.y + q.y) / 2 + dx * 0.14 } };
  }

  function paint() {
    const rounds = run.cfg.rounds;
    const phase = Math.min(rounds + 1, Math.floor(clock) + 1);
    const t = clock - (phase - 1);
    let riders = '';
    if (phase <= rounds && clock > 0) {
      const group = flights[phase];
      if (shownPhase !== phase) {
        $('trails').innerHTML = group.map((f) => {
          const { p, q, c } = curve(f);
          return `<path d="M${p.x} ${p.y}Q${c.x} ${c.y} ${q.x} ${q.y}" stroke="${INK}" stroke-width="1.500" opacity="${group.length > 30 ? 0.16 : 0.3}"/>`;
        }).join('');
      }
      const r = group.length > 30 ? 9 : 13;
      for (const f of group) {
        const wait = phase === 1 ? 0 : ((f.from - 1) / war.n) * 0.4;
        const k = ease(Math.max(0, Math.min(1, (t - wait) / 0.58)));
        if (k <= 0 || k >= 1) continue;
        const { p, q, c } = curve(f);
        const a = (1 - k) ** 2;
        const b = 2 * k * (1 - k);
        const x = a * p.x + b * c.x + k * k * q.x;
        const y = a * p.y + b * c.y + k * k * q.y;
        riders += token(f.values.size > 1 ? 'M' : [...f.values][0], { x, y, r, forged: f.forged });
      }
    } else if (phase > rounds) {
      let march = '';
      const svg = $('scene').viewBox.baseVal;
      const k = ease(Math.min(1, t));
      place.forEach((p, i) => {
        if (war.traitors.includes(i)) return;
        const d = run.decisions[i];
        const reach = d === 'A' ? 0.5 * k : -0.02;
        const x = p.x + (svg.width / 2 - p.x) * reach - (d === 'A' ? 0 : 26 * p.s);
        const y = p.y + (svg.height / 2 - p.y) * reach + (d === 'A' ? 0 : 24 * p.s);
        if (d === 'A') march += `<path d="M${p.x} ${p.y}L${x} ${y}" stroke="${Draw.COLORS.A}" stroke-width="5" opacity=".6"/>`;
        riders += token(d, { x, y, r: 17 });
      });
      $('trails').innerHTML = march;
    } else if (shownPhase !== phase) $('trails').innerHTML = '';
    $('riders').innerHTML = riders;
    shownPhase = clock > 0 ? phase : -1;
  }

  // ---------------------------------------------------------- readouts
  function verdict() {
    const box = $('verdict');
    const { n, traitors, protocol, rounds, strategy, order } = run.cfg;
    const t = traitors.length;
    if (clock < end()) {
      const round = Math.min(rounds + 1, Math.floor(clock) + 1);
      const sent = flights[round]?.length || 0;
      box.className = '';
      box.innerHTML = clock === 0
        ? `<strong>${plural(n, 'general')}, ${plural(t, 'traitor')}</strong><p>${NAMES[0]} ${t && traitors.includes(0) ? 'is a traitor and will not give everyone the same order' : `will order everyone to ${WORDS[order].toLowerCase()}`}. Press Play.</p>`
        : round > rounds
          ? '<strong>The generals decide</strong><p>Each loyal general weighs what they heard and moves.</p>'
          : `<strong>${round === 1 ? 'The commander sends orders' : 'The lieutenants compare notes'}</strong><p>${round === 1
            ? `${NAMES[0]} sends ${plural(sent, 'messenger')}.`
            : protocol === 'signed'
              ? 'Each new sealed order is countersigned and passed on. Crossed-out tokens are forgeries.'
              : `“This is what I heard” travels between ${plural(sent, 'pair')} of generals. Two-coloured messengers carry conflicting reports.`}</p>`;
      return;
    }
    const loyal = Array.from({ length: n }, (_, i) => i).filter((i) => !traitors.includes(i));
    const go = loyal.filter((i) => run.decisions[i] === 'A').map((i) => NAMES[i]);
    const back = loyal.filter((i) => run.decisions[i] === 'R').map((i) => NAMES[i]);
    const everyone = loyal.length === 2 ? 'Both' : `All ${loyal.length}`;
    let why;
    if (!run.ok) {
      why = rounds < t + 1
        ? `${plural(t, 'traitor')} can hide a contradiction until the last messenger when there are only ${plural(rounds, 'round')}. They needed ${t + 1}.`
        : n <= 3 * t
          ? `${n} generals cannot survive ${plural(t, 'traitor')} on oral messages. They needed at least ${3 * t + 1}.`
          : `${plural(rounds, 'round')} of oral reports are only safe with more than ${3 * (rounds - 1)} generals. Extra rounds give the traitors more chances to lie.`;
    } else if (!t) why = 'Nobody lied. Consensus is easy when everyone is honest.';
    else if (run.guaranteed) {
      why = protocol === 'signed'
        ? `No luck involved. Seals cannot be forged${traitors.includes(0) ? `, and ${plural(rounds, 'round')} leave ${plural(t, 'traitor')} nowhere to hide a second order` : ' and the commander is loyal'}.`
        : `No luck involved. ${n} is more than 3 × ${rounds - 1}, so no plan the traitors could make would split this army.`;
    } else {
      why = strategy === 'worst'
        ? `The search tried ${plural(run.tried, 'attack')} and none worked from these posts, but the theorem gives no guarantee. Move a traitor or change the order.`
        : 'They were lucky. Nothing guarantees this result. Let the traitors search for the worst attack.';
    }
    box.className = run.ok ? 'good' : 'bad';
    box.innerHTML = (run.ok
      ? go.length
        ? `<strong>The city falls</strong><p>${everyone} loyal generals attacked together.</p>`
        : `<strong>An orderly retreat</strong><p>${everyone} loyal generals withdrew together and live to fight again.</p>`
      : `<strong>The army is destroyed</strong><p>${list(go)} attacked while ${list(back)} retreated.</p>`) + `<p>${why}</p>`;
  }

  function track() {
    const names = ['Orders', ...Array.from({ length: run.cfg.rounds - 1 }, (_, i) => `Reports ${run.cfg.rounds > 2 ? i + 1 : ''}`), 'Decision'];
    const items = $('track').children;
    if (items.length !== names.length) $('track').innerHTML = names.map((x) => `<li>${x}</li>`).join('');
    [...$('track').children].forEach((li, i) => li.style.setProperty('--p', `${Math.max(0, Math.min(1, clock - i)) * 100}%`));
    $('play').textContent = playing ? 'Pause' : clock >= end() ? 'Play again' : 'Play';
    $('step').disabled = clock >= end();
    $('step').textContent = clock >= run.cfg.rounds ? 'See decision' : 'Next round';
  }

  function ledger() {
    const { n, traitors, rounds, protocol } = run.cfg;
    const done = clock >= end();
    $('ledgerNote').textContent = protocol === 'oral'
      ? 'Read a row to sit in that general’s tent: the order they got, then what they concluded each colleague was told. The majority wins, and a tie means retreat.'
      : 'Read a row to sit in that general’s tent. One sealed order is obeyed. Two different ones expose the commander, so the rule says retreat. Forgeries are crossed out.';
    const cols = Array.from({ length: n }, (_, j) => j);
    const head = (j) => `${NAMES[j]}${traitors.includes(j) ? '<br><span class="tr">traitor</span>' : j ? '' : '<br>commander'}`;
    const cell = (i, j) => {
      if (i === j) return '';
      if (!(clock >= 1 && j === 0) && !(rounds > 1 && clock >= rounds)) return '<span aria-label="not yet heard">·</span>';
      const marks = run.ledger[i][j];
      if (!marks) return '<span aria-label="silent">–</span>';
      return marks.map((m) => (m === 'X' ? icon('M', { size: 26, forged: true, label: 'unsealed order' }) : icon(m, { size: 26 }))).join(' ');
    };
    const loyal = cols.filter((i) => i && !traitors.includes(i));
    const odd = (i) => done && !run.ok && run.decisions[i] !== (traitors.includes(0) ? run.decisions[loyal[0]] : run.cfg.order);
    $('ledger').innerHTML = `<thead><tr><th scope="col">Loyal general</th>${cols.map((j) => `<th scope="col">${head(j)}</th>`).join('')}<th scope="col">Decides</th></tr></thead><tbody>${loyal
      .map((i) => `<tr class="${odd(i) ? 'bad' : ''}"><th scope="row">${NAMES[i]}</th>${cols.map((j) => `<td>${cell(i, j)}</td>`).join('')}<td>${done ? `${icon(run.decisions[i], { size: 26, label: '' })} ${WORDS[run.decisions[i]]}` : '·'}</td></tr>`)
      .join('')}</tbody>`;
  }

  function log() {
    const LIMIT = 400;
    const lies = run.messages.filter((m) => m.lie).length;
    $('logHead').textContent = `All ${plural(run.messages.length, 'message').replace(/^\d+/, (x) => (+x).toLocaleString('en'))}, including ${lies.toLocaleString('en')} ${lies === 1 ? 'lie' : 'lies'}`;
    if (!$('logBox').open) return;
    $('log').innerHTML = run.messages.slice(0, LIMIT).map((m) => {
      const via = m.path.slice(0, -1).reverse().map((i) => NAMES[i]);
      const word = WORDS[m.value].toLowerCase();
      const text = m.round === 1 ? `${NAMES[0]} orders ${NAMES[m.to]} to ${word}`
        : run.cfg.protocol === 'signed' ? `${NAMES[m.from]} shows ${NAMES[m.to]} an order to ${word} sealed by ${list(m.path.map((i) => NAMES[i]))}`
          : `${NAMES[m.from]} tells ${NAMES[m.to]}: “${via[0]} told me ${word}${via.length > 1 ? `, relayed from ${via.slice(1).join(' from ')}` : ''}”`;
      return `<li>${text}${m.valid ? (m.lie ? ' <span class="tr">lie</span>' : '') : ' <span class="tr">forgery, rejected</span>'}</li>`;
    }).join('') + (run.messages.length > LIMIT ? `<li>The remaining ${(run.messages.length - LIMIT).toLocaleString('en')} messages follow the same pattern.</li>` : '');
  }

  // ---------------------------------------------------------- playback
  let readKey = '';
  function refresh() {
    paint();
    track();
    Sound.mood(!playing ? 'calm' : clock < run.cfg.rounds ? 'ride' : 'march');
    const key = `${Math.floor(clock)}|${clock > 0}|${clock >= end()}`;
    if (key !== readKey) {
      readKey = key;
      verdict();
      ledger();
    }
  }

  /** Sound the turning points crossed since the previous frame. */
  function announce(before) {
    const rounds = run.cfg.rounds;
    if (clock >= end()) {
      const loyal = place.findIndex((_, i) => i && !war.traitors.includes(i));
      Sound.cue(!run.ok ? 'ruin' : run.decisions[loyal] === 'A' ? 'victory' : 'withdraw');
    } else if (before === 0 || Math.floor(clock) > Math.floor(before)) {
      if (playing) Sound.cue(Math.floor(clock) < rounds ? 'round' : 'march');
    }
  }

  function frame(now) {
    if (!playing) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const before = clock;
    clock = calm.matches ? goal : Math.min(goal, clock + (dt * +$('speed').value) / 2.4);
    if (clock >= goal) playing = false;
    refresh();
    announce(before);
    if (playing) requestAnimationFrame(frame);
  }

  function go(target) {
    goal = target;
    if (!playing) {
      playing = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  function rebuild({ finished = false } = {}) {
    war.traitors = war.traitors.filter((i) => i < war.n).sort((a, b) => a - b);
    if (war.rounds > war.n - 1) war.rounds = 0;
    run = Engine.simulate(war);
    bundle();
    playing = false;
    clock = finished ? end() : 0;
    readKey = '';

    $('cN').value = war.n;
    $('oN').textContent = war.n;
    press($('cOrder'), war.order);
    press($('cProtocol'), war.protocol);
    const auto = Engine.autoRounds(war.n, war.traitors.length);
    $('cRounds').innerHTML = `<option value="0">As many as needed (${auto})</option>` +
      Array.from({ length: Math.min(Engine.MAX_ROUNDS, war.n - 1) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
    $('cRounds').value = war.rounds;
    $('cStrategy').value = war.strategy;
    $('reroll').hidden = war.strategy !== 'random';
    const same = (p) => ['n', 'order', 'protocol', 'rounds', 'strategy'].every((k) => ({ ...BASE, ...p })[k] === war[k]) && p.traitors.join() === war.traitors.join();
    $('presets').innerHTML = PRESETS.map((p, i) => `<button data-i="${i}" aria-pressed="${same(p)}">${p.name}</button>`).join('');
    layout();
    log();
    refresh();
  }

  const set = (patch) => { Object.assign(war, patch); rebuild(); go(end()); };

  $('presets').addEventListener('click', (e) => {
    const i = e.target.closest('button')?.dataset.i;
    if (!i) return;
    set({ ...BASE, ...PRESETS[i], traitors: [...PRESETS[i].traitors] });
    $('presets').children[i].focus();
  });
  $('controls').addEventListener('submit', (e) => e.preventDefault());
  $('cN').addEventListener('input', (e) => set({ n: +e.target.value }));
  $('cOrder').addEventListener('click', (e) => e.target.closest('button') && set({ order: e.target.closest('button').dataset.v }));
  $('cProtocol').addEventListener('click', (e) => e.target.closest('button') && set({ protocol: e.target.closest('button').dataset.v }));
  $('cRounds').addEventListener('change', (e) => set({ rounds: +e.target.value }));
  $('cStrategy').addEventListener('change', (e) => set({ strategy: e.target.value }));
  $('reroll').addEventListener('click', () => set({ seed: 1 + Math.floor(Math.random() * 1e6) }));
  $('logBox').addEventListener('toggle', log);

  function toggle(target) {
    const g = target.closest('.gen');
    if (!g) return;
    const i = +g.dataset.i;
    const bad = war.traitors.includes(i);
    if (!bad && (war.traitors.length >= MAX_TRAITORS || war.n - war.traitors.length <= 2)) {
      $('verdict').className = '';
      $('verdict').innerHTML = `<strong>That is enough traitors</strong><p>${war.traitors.length >= MAX_TRAITORS ? `The war room allows up to ${MAX_TRAITORS}.` : 'At least two loyal generals must remain, or there is nobody left to agree.'} Turn one loyal first.</p>`;
      return;
    }
    Sound.cue(bad ? 'pardon' : 'betray');
    set({ traitors: bad ? war.traitors.filter((x) => x !== i) : [...war.traitors, i] });
    document.querySelector(`.gen[data-i="${i}"]`).focus({ preventScroll: true });
  }
  $('scene').addEventListener('click', (e) => toggle(e.target));
  $('scene').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(e.target);
    }
  });

  $('play').addEventListener('click', () => {
    if (playing) {
      playing = false;
      refresh();
      return;
    }
    if (clock >= end()) clock = 0;
    go(end());
  });
  $('step').addEventListener('click', () => go(Math.min(end(), Math.floor(playing ? goal - 1e-9 : clock) + 1)));
  $('restart').addEventListener('click', () => { playing = false; clock = 0; refresh(); });

  // ------------------------------------------------------ shared links
  const encode = () => ['war', war.n, war.traitors.join('') || 'x', war.order, war.protocol, war.rounds, war.strategy, war.seed].join('-');
  function decode(hash) {
    const m = /^#war-(\d+)-(x|\d{1,3})-([AR])-(oral|signed)-([0-4])-(worst|split|liar|random)-(\d{1,7})$/.exec(hash);
    if (!m || +m[1] < 3 || +m[1] > 10) return false;
    const n = +m[1];
    const traitors = m[2] === 'x' ? [] : [...new Set(m[2])].map(Number).filter((i) => i < n);
    if (n - traitors.length < 2) return false;
    war = { n, traitors, order: m[3], protocol: m[4], rounds: +m[5], strategy: m[6], seed: +m[7] };
    return true;
  }
  $('share').addEventListener('click', async () => {
    const url = location.href.split('#')[0] + '#' + encode();
    let text = 'Link copied';
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      location.hash = encode();
      text = 'Link is in the address bar';
    }
    $('share').textContent = text;
    setTimeout(() => ($('share').textContent = 'Copy link to this war'), 2200);
  });

  const shared = decode(location.hash);
  rebuild();
  if (shared) $('war-room').scrollIntoView();
  addEventListener('hashchange', () => {
    if (!decode(location.hash)) return;
    rebuild();
    $('war-room').scrollIntoView();
    go(end());
  });

  let width = $('scene').clientWidth;
  const sizes = new ResizeObserver(() => {
    if ($('scene').clientWidth === width) return;
    width = $('scene').clientWidth;
    layout();
    paint();
  });
  sizes.observe($('scene'));

  // The first battle starts when it comes into view.
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((x) => x.isIntersecting)) return;
    seen.disconnect();
    if (clock === 0) go(end());
  }, { threshold: 0.5 });
  seen.observe($('scene'));

  // ---------------------------------------------------------- frontier
  const probes = {};
  let mode = 'oral';
  const pair = (n, t) => `${mode}-${n}-${t}`;
  const NS = [3, 4, 5, 6, 7, 8, 9, 10];

  function grid() {
    press($('fProtocol'), mode);
    const at = document.activeElement?.dataset?.cell;
    $('grid').innerHTML = `<span class="side"><em>Generals</em></span>${NS.map((n) => `<span>${n}</span>`).join('')}` + [1, 2, 3].map((t) =>
      `<span class="side">${t}<em> ${t > 1 ? 'traitors' : 'traitor'}</em></span>` + NS.map((n) => {
        const p = probes[pair(n, t)];
        const kind = !p ? 'wait' : p.empty ? 'none' : p.broken ? 'breaks' : 'holds';
        const word = { wait: 'Testing', none: 'Nobody left to agree', breaks: 'Breaks', holds: 'Holds' }[kind];
        const mark = kind === 'breaks' ? 'M-7-7 7 7M7-7-7 7' : kind === 'holds' ? 'M-8 0-2 6 8-6' : 'M-3 0h6';
        return `<button class="${kind}" data-cell="${n}-${t}" ${p && !p.empty ? '' : 'disabled'} aria-label="${n} generals, ${plural(t, 'traitor')}: ${word}"><svg viewBox="-10 -10 20 20" width="20" height="20" aria-hidden="true"><path d="${mark}" fill="none" stroke="currentColor" stroke-width="3"/></svg>${kind === 'breaks' || kind === 'holds' ? `<span class="w">${word}</span>` : ''}</button>`;
      }).join('')).join('');
    if (at) document.querySelector(`[data-cell="${at}"]`)?.focus({ preventScroll: true });
    const done = NS.flatMap((n) => [1, 2, 3].map((t) => probes[pair(n, t)])).filter(Boolean);
    const attacks = done.reduce((sum, p) => sum + (p.tried || 0), 0);
    $('gridNote').textContent = done.length < 24 ? 'Testing armies…'
      : mode === 'oral'
        ? `${attacks.toLocaleString('en')} attacks run. Each extra traitor needs three more generals to outvote. A search can only find failures, but the 1982 proof shows that every square marked as holding always will.`
        : `${attacks.toLocaleString('en')} attacks run and not one succeeded. When lies leave evidence, even a majority of traitors cannot split the loyal generals.`;
  }

  function survey() {
    const wanted = mode;
    const todo = NS.flatMap((n) => [1, 2, 3].map((t) => [n, t])).filter(([n, t]) => !probes[pair(n, t)]);
    grid();
    const next = () => {
      if (mode !== wanted || !todo.length) return;
      const [n, t] = todo.shift();
      probes[`${wanted}-${n}-${t}`] = Engine.probe(n, t, wanted, n > 8 && t > 2 ? 4 : 20);
      grid();
      setTimeout(next);
    };
    setTimeout(next);
  }
  $('fProtocol').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    mode = b.dataset.v;
    survey();
  });
  $('grid').addEventListener('click', (e) => {
    const cell = e.target.closest('button')?.dataset.cell;
    const p = cell && probes[`${mode}-${cell}`];
    if (!p || p.empty) return;
    set({ ...BASE, n: p.cfg.n, traitors: [...p.cfg.traitors], order: p.cfg.order, protocol: p.cfg.protocol });
    $('war-room').scrollIntoView();
  });
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((x) => x.isIntersecting)) return;
    near.disconnect();
    survey();
  }, { rootMargin: '300px' });
  near.observe($('frontier'));
  grid();
}

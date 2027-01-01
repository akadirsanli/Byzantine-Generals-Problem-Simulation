/* The guided part of the page: be lied to, be the traitor, then discover seals. */
{
  const { NAMES, WORDS, icon, diagram } = Draw;
  const $ = (id) => document.getElementById(id);
  const press = (box, value) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(value))));

  Sound.mount($('sound'));
  Mosaic.mount($('mosaic'));
  $('mosaic').addEventListener('pointermove', () => Sound.cue('tile', 0.16));

  // ------------------------------------------------------ 1. who lies?
  // Draw.bust ids: 0 Belisarius, 1 Narses, 2 you.
  const trio = (extra = {}) => [
    { id: 0, x: 210, y: 62, side: 'right', sub: 'commander', ...extra[0] },
    { id: 2, x: 78, y: 272, name: 'You', ...extra[2] },
    { id: 1, x: 342, y: 272, ...extra[1] },
  ];
  const figure = (nodes, arrows, label) => diagram({ w: 420, h: 372, nodes, arrows, label });

  $('letters').innerHTML = `
    <li>${icon('A', { size: 44 })}<span><b>Belisarius tells you</b>“We attack at dawn.”</span></li>
    <li>${icon('R', { size: 44 })}<span><b>Narses tells you</b>“He ordered me to retreat.”</span></li>`;
  $('siegeFig').innerHTML = figure(
    trio(),
    [{ from: 0, to: 2, value: 'A' }, { from: 1, to: 2, value: 'R' }, { from: 0, to: 1, value: '?', strong: false }],
    'Belisarius tells you to attack. Narses tells you he was ordered to retreat. You cannot see what Belisarius told Narses.'
  );

  $('accuse').addEventListener('click', (e) => {
    const who = e.target.closest('button')?.dataset.who;
    if (!who) return;
    $('worldsTitle').textContent = `You might be right about ${NAMES[who]}. You will never know.`;
    const world = (liar, told, caption) => `<figure><figcaption>${caption}</figcaption><div class="gold">${figure(
      trio({ [liar]: { traitor: true } }),
      [{ from: 0, to: 2, value: 'A' }, { from: 1, to: 2, value: 'R' }, { from: 0, to: 1, value: told, strong: false }],
      `${caption} You still hear attack from Belisarius and retreat from Narses.`
    )}</div></figure>`;
    $('worldsFig').innerHTML =
      world(0, 'R', 'Belisarius lies. He gave you two different orders.') +
      world(1, 'A', 'Narses lies. He was told to attack, like you.');
    Sound.cue('reveal');
    $('worlds').hidden = false;
    $('worldsTitle').focus({ preventScroll: true });
    $('worlds').scrollIntoView({ block: 'start' });
  });

  // ------------------------------------------------- 2. be the traitor
  const game = { n: 3, role: 1, choice: {}, tried: {} };
  const gameKey = () => `${game.n}${game.role}`;
  const targets = () => [1, 2, 3].filter((i) => i < game.n && i !== game.role);
  const planId = () => targets().map((i) => game.choice[i] || 'A').join('');

  function playTraitor() {
    const { n, role } = game;
    const run = Engine.simulate({ n, traitors: [role], order: 'A', rounds: 2, plan: { oral: (path, to) => game.choice[to] || 'A' } });
    const tried = (game.tried[gameKey()] = game.tried[gameKey()] || new Map());
    tried.set(planId(), !run.ok);

    press($('tN'), n);
    press($('tRole'), role);
    $('orders').innerHTML = targets()
      .map((i) => `<div class="order"><span>${role ? `Tell ${NAMES[i]} the order was` : `Order ${NAMES[i]} to`}</span><div class="seg" data-to="${i}">${['A', 'R']
        .map((v) => `<button data-v="${v}" aria-pressed="${(game.choice[i] || 'A') === v}">${icon(v, { label: '' })}${WORDS[v]}</button>`)
        .join('')}</div></div>`)
      .join('');

    const spots = n === 3 ? [[210, 62], [78, 290], [342, 290]] : [[210, 58], [62, 222], [210, 380], [358, 222]];
    const nodes = spots.map(([x, y], id) => ({ id, x, y, traitor: id === role, side: id ? '' : 'right', name: id === role ? 'You' : NAMES[id], decision: id === role ? '' : run.decisions[id] }));
    $('traitorFig').innerHTML = diagram({
      w: 420, h: n === 3 ? 388 : 470, s: n === 3 ? 1.1 : 1, nodes,
      arrows: run.messages.map((m) => ({ from: m.from, to: m.to, value: m.value, strong: m.from === role, at: 0.34 })),
      label: `Your messages are the thick arrows. ${nodes.filter((x) => x.decision).map((x) => `${x.name} decides to ${WORDS[x.decision].toLowerCase()}`).join(', ')}.`,
    });

    const total = 2 ** targets().length;
    const wins = [...tried.values()].filter(Boolean).length;
    const loyal = Object.keys(run.decisions).map(Number).filter((i) => i !== role);
    const attackers = loyal.filter((i) => run.decisions[i] === 'A').map((i) => NAMES[i]);
    const quitters = loyal.filter((i) => run.decisions[i] === 'R').map((i) => NAMES[i]);
    const verb = run.decisions[loyal[0]] === 'A' ? 'attacks' : 'retreats';
    let title = `You failed. Every loyal general ${verb}.`;
    let text = 'They acted as one, so your lies changed nothing that matters. Change a message and try again.';
    if (!run.ok) {
      title = `Betrayal. ${attackers.join(' and ')} attacks alone.`;
      text = `${quitters.join(' and ')} heard one vote for each side and retreated. One lie was enough. Now try it against four generals.`;
    } else if (tried.size === total && !wins) {
      text = n === 4
        ? `That was your last plan. All ${total} fail, because the honest majority outvotes you however you lie. Four generals beat one traitor.`
        : 'That was your last plan. Retreating on a tie protects them from a lying commander. The same rule is what betrays them to a lying lieutenant.';
    }
    $('tResult').innerHTML = `<strong>${title}</strong><p>${text}</p>`;
    const squares = Array.from({ length: total }, (_, k) => {
      const id = targets().map((_, b) => ((k >> b) & 1 ? 'R' : 'A')).join('');
      const state = tried.has(id) ? (tried.get(id) ? 'hit' : 'miss') : '';
      return `<i class="${state} ${id === planId() ? 'now' : ''}"></i>`;
    });
    $('tally').innerHTML = `${tried.size} of ${total} possible plans tried, ${wins} worked<div class="plans" aria-hidden="true">${squares.join('')}</div>`;
    return run.ok;
  }

  const choose = (e, apply) => {
    const b = e.target.closest('button');
    if (!b) return;
    apply(b.dataset.v, b);
    const held = playTraitor();
    if (!held) Sound.cue('ruin');
    else if (b.closest('#orders')) Sound.cue(b.dataset.v === 'A' ? 'attack' : 'retreat');
  };
  $('tN').addEventListener('click', (e) => choose(e, (v) => { game.n = +v; game.choice = {}; }));
  $('tRole').addEventListener('click', (e) => choose(e, (v) => { game.role = +v; game.choice = {}; }));
  $('orders').addEventListener('click', (e) => {
    const to = e.target.closest('.seg')?.dataset.to;
    choose(e, (v) => { game.choice[to] = v; });
    const value = game.choice[to];
    if (to) document.querySelector(`#orders [data-to="${to}"] [data-v="${value}"]`)?.focus();
  });
  playTraitor();

  // ---------------------------------------------------------- 3. seals
  $('sealA').innerHTML = figure(
    trio({ 1: { traitor: true }, 2: { decision: 'A' }, 0: { decision: 'A' } }),
    [{ from: 0, to: 2, value: 'A' }, { from: 0, to: 1, value: 'A' }, { from: 1, to: 2, value: 'R', forged: true }],
    'Narses sends a retreat order without a valid seal. You reject it and attack with Belisarius.'
  );
  $('sealB').innerHTML = figure(
    trio({ 0: { traitor: true }, 1: { decision: 'R' }, 2: { decision: 'R' } }),
    [{ from: 0, to: 2, value: 'A' }, { from: 0, to: 1, value: 'R' }, { from: 1, to: 2, value: 'R' }, { from: 2, to: 1, value: 'A' }],
    'Belisarius seals attack for you and retreat for Narses. You exchange the letters, see both, and both retreat.'
  );
}

/* Shared SVG vocabulary: generals, order tokens, arrows. Every function returns markup. */
(function (root) {
  'use strict';

  const INK = '#3a0d24';
  const COLORS = { A: '#c92a1a', R: '#1f4e9e' };
  const WORDS = { A: 'Attack', R: 'Retreat' };
  const NAMES = ['Belisarius', 'Narses', 'Mundus', 'Sittas', 'Bessas', 'Germanus', 'Solomon', 'Maurice', 'Priscus', 'Heraclius'];
  const CLOAKS = ['#6d1740', '#2c6e63', '#a8471f', '#35548f', '#7a5a1e', '#8c2f4d', '#3f6b2f', '#574080', '#99641a', '#2f5f78'];
  const HAIR = ['#4a2f1d', '#8a8078', '#2b1d16', '#6e3f1d', '#3b2a22', '#a39a8e', '#2b1d16', '#7a4a20', '#4a2f1d', '#5c5048'];
  const SKIN = ['#e0b088', '#d3a077', '#c48f66', '#e2b68f', '#b98259', '#dcab82', '#a87048', '#e0b088', '#cf9a70', '#d8a67c'];

  /** A frontal, haloed figure after the Ravenna mosaics, centred on its face. */
  function bust(i, { traitor = false, x = 0, y = 0, s = 1, body = 42 } = {}) {
    const hair = HAIR[i % 10];
    const skin = SKIN[i % 10];
    const halo = traitor ? '#2a1420' : '#fbe08a';
    const ring = traitor ? '#c92a1a' : '#7b1f3f';
    const beard = [1, 1, 0, 1, 1, 1, 0, 1, 0, 1][i % 10];
    const crown =
      i === 0
        ? `<path d="M-15-13h30l2-10h-34z" fill="#d79a16"/><path d="M-15-13h30" stroke="#7b1f3f" stroke-width="2.4"/>
           <g fill="#1f7a6b"><circle cx="-9" cy="-18" r="2.4"/><circle cx="9" cy="-18" r="2.4"/></g><circle cy="-18" r="3" fill="#c92a1a"/>
           <g fill="#fff8e6"><circle cx="-16" cy="-4" r="1.8"/><circle cx="-16" cy="1" r="1.8"/><circle cx="16" cy="-4" r="1.8"/><circle cx="16" cy="1" r="1.8"/></g>`
        : '';
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <circle r="30" fill="${ring}"/><circle r="27.5" fill="${halo}"/>
      <path d="M-35 ${body}C-35 24-20 19-8 17h16C20 19 35 24 35 ${body}z" fill="${CLOAKS[i % 10]}"/>
      <path d="M0 18 8 17C20 19 35 24 35 ${body}H6z" fill="#000" opacity=".16"/>
      <path d="M-8 17 0 27 8 17z" fill="#fff4d6"/><circle cx="16" cy="25" r="4.5" fill="#d79a16"/><circle cx="16" cy="25" r="2.2" fill="#c92a1a"/>
      <path d="M-6 10h12v9L0 24l-6-5z" fill="${skin}"/>
      <ellipse cy="-5" rx="15" ry="18" fill="${hair}"/>
      <ellipse cy="-1" rx="12" ry="15.5" fill="${skin}"/>
      <path d="M2-16C10-15 12-8 12-1S8 14 1 14.500C7 8 6-8 2-16z" fill="#7a3f1c" opacity=".22"/>
      ${beard ? `<path d="M-12 1C-12 13-6 19 0 19S12 13 12 1C9 7 6 6 0 6S-9 7-12 1z" fill="${hair}"/>` : ''}
      <path d="M-12.500-7C-12-20 12-20 12.500-7 7-12.500-7-12.500-12.500-7z" fill="${hair}"/>
      <path d="M-9.500-6.500h7M2.500-6.500h7" stroke="${hair}" stroke-width="1.900"/>
      <ellipse cx="-5.500" cy="-2.600" rx="3.400" ry="2.500" fill="#fff"/><ellipse cx="5.500" cy="-2.600" rx="3.400" ry="2.500" fill="#fff"/>
      <circle cx="-5.200" cy="-2.600" r="1.900" fill="#20120c"/><circle cx="5.800" cy="-2.600" r="1.900" fill="#20120c"/>
      <path d="M0-4v6.500h-2" stroke="#7a3f1c" stroke-width="1.300" fill="none"/>
      <path d="M-3.500 8.800h7" stroke="#8d2b1e" stroke-width="2"/>${crown}</g>`;
  }

  const SWORD = '<g transform="rotate(35)"><path d="M0-9.500 1.500-7V2.500h-3V-7z"/><path d="M-4.200 2.500h8.400v1.800h-8.400zM-.900 4h1.800v3h-1.800z"/><circle cy="7.600" r="1.500"/></g>';
  const TURN = '<path d="M5.500 6V0.500C5.500-5-2.500-5-2.500-.200" fill="none" stroke="#fff" stroke-width="2.300"/><path d="M-6.800-.800h8.600L-2.500 5.400z"/>';

  /** An order token: sword on red for attack, turning arrow on blue for retreat. */
  function token(value, { x = 0, y = 0, r = 11, forged = false } = {}) {
    const k = r / 11;
    const face =
      value === '?'
        ? `<circle r="11" fill="#fff8e6" stroke="${INK}" stroke-width="1.500" stroke-dasharray="3 2"/><text y="5" text-anchor="middle" font-size="14" font-weight="700" fill="${INK}">?</text>`
        : value === 'M'
          ? `<path d="M0-11a11 11 0 0 0 0 22z" fill="${COLORS.A}"/><path d="M0-11a11 11 0 0 1 0 22z" fill="${COLORS.R}"/><circle r="11" fill="none" stroke="#fff" stroke-width="1.600"/>`
          : `<circle r="11" fill="${COLORS[value]}" stroke="#fff" stroke-width="1.600"/><g fill="#fff">${value === 'A' ? SWORD : TURN}</g>`;
    const cross = forged ? '<path d="M-10-10 10 10M10-10-10 10" stroke="#fff" stroke-width="5"/><path d="M-10-10 10 10M10-10-10 10" stroke="#3a0d24" stroke-width="2.600"/>' : '';
    return `<g transform="translate(${x} ${y}) scale(${k})">${face}${cross}</g>`;
  }

  /** Token as a standalone inline image, for buttons, tables and prose. */
  function icon(value, { size = 24, forged = false, label = WORDS[value] || '' } = {}) {
    const a11y = label ? `role="img" aria-label="${forged ? 'Rejected forgery: ' : ''}${label}"` : 'aria-hidden="true"';
    return `<svg class="tok" viewBox="-12 -12 24 24" width="${size}" height="${size}" ${a11y}>${token(value, { forged })}</svg>`;
  }

  /**
   * nodes: { id, x, y, name?, traitor?, decision?, side? }
   * arrows: { from, to, value, forged?, strong?, at? }
   */
  function diagram({ w, h, nodes, arrows, s = 1.1, label }) {
    const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const pairs = new Set(arrows.map((a) => a.from + '-' + a.to));
    const lines = arrows.map((a) => {
      const p = by[a.from];
      const q = by[a.to];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const ux = (q.x - p.x) / len;
      const uy = (q.y - p.y) / len;
      const shift = pairs.has(a.to + '-' + a.from) ? 13 : 0;
      const ox = -uy * shift;
      const oy = ux * shift;
      const gap = 40 * s;
      const x1 = p.x + ux * gap + ox;
      const y1 = p.y + uy * gap + oy;
      const x2 = q.x - ux * gap + ox;
      const y2 = q.y - uy * gap + oy;
      const c = a.value === '?' ? INK : COLORS[a.value];
      const at = a.at || 0.5;
      return `<g ${a.strong === false ? 'opacity=".55"' : ''}><path d="M${x1} ${y1}L${x2 - ux * 8} ${y2 - uy * 8}" stroke="${c}" stroke-width="${a.strong === false ? 2 : 4}" ${a.value === '?' || a.forged ? 'stroke-dasharray="6 5"' : ''}/>
        <path d="M0 0-12-6.500v13z" fill="${c}" transform="translate(${x2} ${y2}) rotate(${(Math.atan2(uy, ux) * 180) / Math.PI})"/></g>
        ${token(a.value, { x: x1 + (x2 - x1) * at, y: y1 + (y2 - y1) * at, r: a.strong === false ? 10 : 15, forged: a.forged })}`;
    });
    const people = nodes.map((n) => {
      const side = n.side === 'right';
      const tx = side ? n.x + 42 * s : n.x;
      const ty = side ? n.y - 2 : n.y + 60 * s;
      const anchor = side ? 'start' : 'middle';
      const sub = n.traitor ? 'traitor' : n.sub || '';
      return `${bust(n.id, { x: n.x, y: n.y, s, traitor: n.traitor })}
        <text x="${tx}" y="${ty}" text-anchor="${anchor}" class="nm">${n.name || NAMES[n.id]}</text>
        ${sub ? `<text x="${tx}" y="${ty + 17}" text-anchor="${anchor}" class="sub">${sub}</text>` : ''}
        ${n.decision ? token(n.decision, { x: n.x - 29 * s, y: n.y + 30 * s, r: 14 }) : ''}`;
    });
    return `<svg class="diagram" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${lines.join('')}${people.join('')}</svg>`;
  }

  /** The besieged city, centred on 0,0, roughly 130 wide. */
  function city() {
    const tower = (x, h) => `<path d="M${x - 9} 30v-${h}h18v${h}z" fill="#f4e6cf"/><path d="M${x + 2} 30v-${h}h7v${h}z" fill="#c9a98a"/>
      <path d="M${x - 11} ${30 - h}v-7h5v4h3.500v-4h5v4h3.500v-4h5v7z" fill="#a85a3a"/><path d="M${x - 2} ${44 - h}h4v8h-4z" fill="${INK}"/>`;
    return `<ellipse cy="33" rx="74" ry="9" fill="${INK}" opacity=".18"/>
      <path d="M-30 8V-14h60V8z" fill="#e9cfae"/><path d="M-22-14C-22-42 22-42 22-14z" fill="#2c6e63"/><path d="M4-34.500C16-32 22-26 22-14H10C12-24 10-30 4-34.500z" fill="#1c4f47"/>
      <path d="M-1.200-50h2.400v14h-2.400z" fill="#d79a16"/><circle cy="-50" r="3" fill="#d79a16"/>
      <path d="M-46 6C-46-10-26-10-26 6zM26 6C26-10 46-10 46 6z" fill="#3c8376"/>
      <g fill="${INK}"><path d="M-16-10h5v8h-5zM-2.500-10h5v8h-5zM11-10h5v8h-5z"/></g>
      <path d="M-60 30V4h120v26z" fill="#ead6b8"/><path d="M-60 12H60v3H-60z" fill="#a85a3a"/><path d="M-60 21H60v2H-60z" fill="#a85a3a"/>
      ${tower(-62, 40)}${tower(-28, 34)}${tower(28, 34)}${tower(62, 40)}
      <path d="M-9 30V16C-9 6 9 6 9 16v14z" fill="${INK}"/>`;
  }

  root.Draw = { INK, COLORS, WORDS, NAMES, bust, token, icon, diagram, city };
})(window);

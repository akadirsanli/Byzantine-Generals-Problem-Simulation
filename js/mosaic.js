/* Renders SVG markup as a field of hand-set tesserae that catch the light under the pointer. */
(function (root) {
  'use strict';

  function scene(w, h) {
    const s = Math.min(3.7, Math.max(2.3, h / 125));
    const gap = 66 * s;
    const count = Math.max(3, Math.floor(w / gap) | 1);
    const y = h - 50 * s;
    const order = [5, 3, 1, 0, 2, 4, 6, 7, 8];
    const start = 3 - (count - 1) / 2;
    let figures = '';
    for (let k = 0; k < count; k++) {
      const id = order[(start + k + 9) % 9];
      figures += Draw.bust(id, { x: w / 2 + (k - (count - 1) / 2) * gap, y, s, body: 56 });
    }
    let wall = '';
    const top = y - 46 * s;
    for (let x = -10; x < w; x += 84) {
      wall += `<path d="M${x} ${h}V${top + 30}h84V${h}z" fill="#d9b98f"/><path d="M${x} ${h}V${top}h34V${h}z" fill="#efdcb8"/><path d="M${x + 22} ${h}V${top}h12V${h}z" fill="#bf9468"/>
        <path d="M${x - 4} ${top}v-12h10v6h11v-6h10v6h11v-6h4v12z" fill="#a04a2e"/><path d="M${x + 34} ${top + 30}h50v7h-50z" fill="#a04a2e"/><path d="M${x + 12} ${top + 20}h8v18h-8z" fill="#3a0d24"/>`;
    }
    let border = `<path d="M0 ${h - 26}h${w}v26H0z" fill="#3a0d24"/>`;
    for (let x = 10; x < w; x += 40) border += `<path d="M${x} ${h - 13}l10-9 10 9-10 9z" fill="#f2c544"/><circle cx="${x + 30}" cy="${h - 13}" r="4.500" fill="#1f8a78"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="M0 0h${w}v${h}H0z" fill="#edb534"/>${wall}${figures}${border}</svg>`;
  }

  function mount(canvas) {
    const ctx = canvas.getContext('2d');
    let tiles = [];
    let cols = 0;
    let size = 5;
    let lit = [];
    let width = 0;

    function paint(t, glow) {
      const k = t.k * (1 + glow * t.tilt);
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = '#8a5524';
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.rotate(t.a);
      ctx.fillStyle = `rgb(${Math.min(255, t.r * k)},${Math.min(255, t.g * k)},${Math.min(255, t.b * k)})`;
      const e = size - 0.6;
      ctx.fillRect(-e / 2, -e / 2, e, e);
      ctx.restore();
    }

    async function build() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || w === width) return;
      width = w;
      size = w < 600 ? 4 : 5;
      const img = new Image();
      img.src = 'data:image/svg+xml,' + encodeURIComponent(scene(w, h));
      await img.decode();
      if (w !== width) return;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.drawImage(img, 0, 0, w, h);
      const px = octx.getImageData(0, 0, w, h).data;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      tiles = [];
      lit = [];
      cols = Math.ceil(w / size);
      let seed = 7;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let y = 0; y < Math.ceil(h / size); y++) {
        for (let x = 0; x < cols; x++) {
          const cx = x * size + size / 2;
          const cy = y * size + size / 2;
          const p = (Math.min(h - 1, cy | 0) * w + Math.min(w - 1, cx | 0)) * 4;
          const t = { x: cx, y: cy, r: px[p], g: px[p + 1], b: px[p + 2], a: (rand() - 0.5) * 0.35, k: 0.92 + rand() * 0.24, tilt: rand() };
          tiles.push(t);
          paint(t, 0);
        }
      }
    }

    function glint(px, py) {
      for (const t of lit) paint(t, 0);
      lit = [];
      const R = 95;
      const x0 = Math.max(0, Math.floor((px - R) / size));
      const x1 = Math.min(cols - 1, Math.floor((px + R) / size));
      for (let y = Math.max(0, Math.floor((py - R) / size)); y <= (py + R) / size; y++) {
        for (let x = x0; x <= x1; x++) {
          const t = tiles[y * cols + x];
          const d = t && 1 - Math.hypot(t.x - px, t.y - py) / R;
          if (d > 0) {
            paint(t, d * 0.9);
            lit.push(t);
          }
        }
      }
    }

    let queued = null;
    canvas.addEventListener('pointermove', (e) => {
      if (!queued) requestAnimationFrame(() => { glint(queued[0], queued[1]); queued = null; });
      queued = [e.offsetX, e.offsetY];
    });
    canvas.addEventListener('pointerleave', () => requestAnimationFrame(() => glint(-999, -999)));
    const resize = new ResizeObserver(() => build().catch(() => {}));
    resize.observe(canvas);
  }

  root.Mosaic = { mount };
})(window);

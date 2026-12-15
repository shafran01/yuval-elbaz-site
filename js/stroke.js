/* One oil-stick line through the whole site. The texture (oil-line.webp) is a real
   stroke, photographed and unrolled; here it is laid along a path and drawn as you scroll. */
(() => {
  const cv = document.getElementById('oil'), ctx = cv.getContext('2d'), main = document.querySelector('main');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* waypoints per section, as fractions of its width and height */
  const WIDE = {
    hero: [[-0.03, 0.60], [0.07, 0.655], [0.11, 0.61], [0.20, 0.665], [0.40, 0.60], [0.60, 0.67], [0.80, 0.655], [0.955, 0.70], [0.93, 0.80], [0.975, 0.95]],
    about: [[0.90, 0.075], [0.62, 0.05], [0.44, 0.095], [0.24, 0.07], [0.10, 0.22], [0.20, 0.42], [0.06, 0.60], [0.16, 0.78], [0.10, 0.90]],
    things: [[0.012, 0.10], [0.014, 0.58], [0.10, 0.76], [0.30, 0.71], [0.42, 0.87], [0.62, 0.76], [0.80, 0.83], [0.95, 0.80]],
    how: [[0.84, 0.05], [0.96, 0.16], [0.78, 0.30], [0.95, 0.42], [0.80, 0.58], [0.94, 0.72], [0.77, 0.86], [0.88, 0.96]],
    heard: [[0.72, 0.05], [0.50, 0.085], [0.34, 0.05], [0.325, 0.20], [0.30, 0.55], [0.08, 0.62], [0.20, 0.74], [0.05, 0.90], [0.36, 0.88], [0.60, 0.93], [0.90, 0.89]],
    hello: [[0.96, 0.10], [0.74, 0.16], [0.95, 0.34], [0.78, 0.52], [0.96, 0.70], [0.72, 0.80]],
  };
  const SLIM = {
    hero: [[-0.05, 0.20], [0.20, 0.27], [0.55, 0.22], [1.0, 0.33], [0.985, 0.60], [1.01, 0.92]],
    about: [[0.80, 0.045], [0.42, 0.07], [0.08, 0.045], [-0.005, 0.20], [0.005, 0.70], [0.0, 0.92]],
    things: [[0.30, 0.0], [0.70, -0.03], [1.0, 0.06], [0.995, 0.70], [0.60, 0.80], [0.12, 0.84]],
    how: [[-0.005, 0.05], [0.40, 0.035], [0.75, 0.06], [1.0, 0.12], [0.995, 0.60], [1.0, 0.88], [0.5, 0.94]],
    heard: [[0.06, 0.04], [0.50, 0.07], [0.95, 0.04], [1.0, 0.25], [0.995, 0.70], [0.60, 0.84], [0.10, 0.87]],
    hello: [[-0.005, 0.02], [0.50, 0.045], [1.0, 0.02], [0.995, 0.50], [1.0, 0.70]],
  };
  let black, white, pts = [], drawn = 0, size = 34, W = 0, H = 0, night = [0, 0];

  function tint(img, c) {
    const t = document.createElement('canvas'); t.width = img.width; t.height = img.height;
    const x = t.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, t.width, t.height);
    return t;
  }
  function wobble(d) { return Math.sin(d / 61) * 3 + Math.sin(d / 23 + 1) * 1.4 + Math.sin(d / 137 + 4) * 5; }
  function layout() {
    const w = main.clientWidth, h = main.scrollHeight;
    if (!black || (w === W && h === H)) return;
    W = w; H = h;
    const slim = w <= 760, plan = slim ? SLIM : WIDE, rtl = document.documentElement.dir === 'rtl', r = Math.min(devicePixelRatio || 1, slim ? 1.5 : 1.25, Math.sqrt(15e6 / (w * h)));
    size = slim ? 15 : Math.min(40, w * 0.024);
    cv.width = w * r; cv.height = h * r; cv.style.height = h + 'px'; ctx.setTransform(r, 0, 0, r, 0, 0);
    const top = main.getBoundingClientRect().top, way = [];
    for (const [k, list] of Object.entries(plan)) {
      const b = document.querySelector('.' + k).getBoundingClientRect();
      if (k === 'how') night = [b.top - top, b.bottom - top];
      for (const [x, y] of list) way.push([(rtl ? 1 - x : x) * w, b.top - top + y * b.height]);
    }
    /* a hand pulls fairly straight and turns sharply, so: splines with short handles */
    let raw = [];
    for (let i = 0; i < way.length - 1; i++) {
      const a = way[Math.max(0, i - 1)], b = way[i], c = way[i + 1], e = way[Math.min(way.length - 1, i + 2)];
      const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2), k = 0.26;
      for (let q = 0; q < n; q++) {
        const t = q / n, t2 = t * t, t3 = t2 * t;
        const f = (z) => (2 * t3 - 3 * t2 + 1) * b[z] + (t3 - 2 * t2 + t) * k * (c[z] - a[z]) + (3 * t2 - 2 * t3) * c[z] + (t3 - t2) * k * (e[z] - b[z]);
        raw.push([f(0), f(1)]);
      }
    }
    /* round the corners to about the width of the stick, so the paint can get round them */
    const soft = Math.round(size / 4);
    for (let pass = 0; pass < 2; pass++) raw = raw.map((_, i) => {
      let x = 0, y = 0, m = Math.min(soft, i, raw.length - 1 - i);
      for (let j = i - m; j <= i + m; j++) { x += raw[j][0]; y += raw[j][1]; }
      return [x / (2 * m + 1), y / (2 * m + 1)];
    });
    pts = []; let d = 0, next = 0;
    for (let i = 1; i < raw.length; i++) {
      const [x0, y0] = raw[i - 1], [x1, y1] = raw[i], s = Math.hypot(x1 - x0, y1 - y0); if (!s) continue;
      while (next <= d + s) {
        const t = (next - d) / s, nx = -(y1 - y0) / s, ny = (x1 - x0) / s, o = wobble(next) * (slim ? 0.5 : 1);
        pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]); next += 2;
      }
      d += s;
    }
    /* how far down the page each bit of line lets you get */
    let low = 0; for (const p of pts) { low = Math.max(low, p[1]); p[2] = low; }
    drawn = 0; draw();
  }
  function slice(i) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const tw = black.width - 12, scale = size / 46, u = i * 2 / scale, lap = Math.floor(u / tw);
    const sx = 6 + (lap % 2 ? tw - (u % tw) : u % tw);          /* there and back, so the ends always meet */
    const hh = black.height * scale, A = pts[Math.max(i - 3, 0)], B = pts[Math.min(i + 3, pts.length - 1)];
    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
    let bend = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(p[1] - o[1], p[0] - o[0])); if (bend > Math.PI) bend = 2 * Math.PI - bend;
    const wide = 2.9 + Math.min(bend, 0.4) * size * 0.6;        /* fill the outside of a turn */
    const put = (src, y0, y1) => {
      ctx.save();
      if (y1) { ctx.beginPath(); ctx.rect(0, y0, W, y1 - y0); ctx.clip(); }
      ctx.translate(p[0], p[1]); ctx.rotate(ang); if (lap % 4 > 1) ctx.scale(1, -1);
      ctx.drawImage(src, Math.min(sx, black.width - 4), 0, 3, black.height, -wide / 2, -hh / 2, wide, hh);
      ctx.restore();
    };
    const [n0, n1] = night, y = p[1];
    if (Math.abs(y - n0) < size) { put(black, 0, n0); put(white, n0, n1); }
    else if (Math.abs(y - n1) < size) { put(white, n0, n1); put(black, n1, H); }
    else put(y > n0 && y < n1 ? white : black);
  }
  function draw() {
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const reach = calm.matches || end ? Infinity : scrollY + innerHeight * 0.82 - main.offsetTop;
    while (drawn < pts.length && pts[drawn][2] <= reach) slice(drawn++);
  }
  const img = new Image();
  img.onload = () => {
    black = tint(img, '#000'); white = tint(img, '#fff');
    layout(); new ResizeObserver(layout).observe(main); document.fonts?.ready.then(layout);
    new MutationObserver(() => { W = 0; layout(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });
    let want = 0;
    (function tick() { const y = scrollY; if (y !== want) { want = y; draw(); } requestAnimationFrame(tick); })();
  };
  img.src = 'assets/marks/oil-line.webp';
})();

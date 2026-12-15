/* The eye. The iris photo is wrapped onto a sphere in WebGL so it can really
   look around; eyelids, lashes, arms and legs are drawn on top in SVG. */
(() => {
  const root = document.getElementById('eye');
  const canvas = root.querySelector('canvas');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (id) => document.getElementById(id);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* up: upper lid (-1 wide open, .3 shut). lo: lower lid (1 open). */
  const MOODS = {
    rest:      { up: -0.74, lo: 0.96, tilt: 0,  pupil: 1.05 },
    happy:     { up: -0.60, lo: 0.44, tilt: 0,  pupil: 1.35 },
    sad:       { up: -0.40, lo: 0.90, tilt: 15, pupil: 1.25, look: [-0.12, -0.36] },
    surprised: { up: -1.00, lo: 1.00, tilt: 0,  pupil: 0.62, look: [0, 0.1] },
    sleepy:    { up: -0.04, lo: 0.82, tilt: 3,  pupil: 1.1,  look: [0.05, -0.2] },
    shy:       { up: -0.42, lo: 0.72, tilt: -7, pupil: 1.45, look: [0.46, -0.3] },
    silly:     { up: -0.86, lo: 0.92, tilt: 0,  pupil: 1.2 },
  };
  let mood = 'rest', moodAt = -1e9;
  const now = { up: -0.74, lo: 0.96, tilt: 0, pupil: 1, x: 0, y: 0, vx: 0, vy: 0, spin: 0 };
  let pointer = null, pointerAt = -1e9, wander = [0, 0], wanderAt = 0;
  let blinkAt = 1800, blinkStart = -1e9;

  /* ---------- WebGL ---------- */
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  let uni = null;

  const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
  precision highp float;
  varying vec2 v;
  uniform sampler2D sclera, irisTex;
  uniform vec2 look; uniform float dilate, spin, px;
  const float S = .98;                /* sphere radius inside the canvas */
  const float P0 = .285;              /* pupil edge, as a share of the iris */
  void main(){
    vec2 p = v / S;
    float r = length(p);
    float a = 1. - smoothstep(1. - px * 1.5, 1., r);
    if (a <= 0.) { gl_FragColor = vec4(0.); return; }
    vec2 q = p * min(1., .985 / max(r, .0001));
    vec3 base = texture2D(sclera, vec2(.5) + vec2(q.x, -q.y) * (317. / 644.)).rgb;
    float mid = 1. - smoothstep(.2, .95, r);
    vec3 col = base * (1. + .13 * mid) + vec3(.01, .005, 0.) * mid;
    float lum = dot(base, vec3(.333));

    /* rotate the visible point back into the eye's own frame */
    vec3 n = vec3(p, sqrt(max(0., 1. - r * r)));
    float cy = cos(look.x), sy = sin(look.x), cx = cos(look.y), sx = sin(look.y);
    n = vec3(cy * n.x - sy * n.z, n.y, sy * n.x + cy * n.z);
    n = vec3(n.x, cx * n.y - sx * n.z, sx * n.y + cx * n.z);
    if (n.z > 0.) {
      float s = length(n.xy) / .632;
      if (s < 1.05) {
        float pe = P0 * dilate;
        float w = s < pe ? s * P0 / pe : (s < 1. ? P0 + (s - pe) * (1. - P0) / (1. - pe) : s);
        float an = atan(n.y, n.x) + spin;
        vec2 uv = vec2(cos(an), -sin(an)) * w * (201. / 440.) + .5;
        vec4 i = texture2D(irisTex, uv);
        vec3 ic = i.rgb * mix(1., lum / .78, .55) * 1.08;
        col = mix(col, ic, i.a);
      }
    }
    /* the light stays put while the eye moves, as on a real glass eye */
    vec2 h = (p - vec2(-.2, .33)) * mat2(.94, .34, -.34, .94);
    float spec = 1. - smoothstep(.75, 1.1, length(h / vec2(.105, .075)));
    float soft = 1. - smoothstep(0., 1., length((p - vec2(.2, -.3)) / vec2(.17, .11)));
    col = mix(col, vec3(1., .995, .98), spec * .93);
    col += soft * .10;
    gl_FragColor = vec4(min(col, 1.) * a, a);
  }`;

  function setupGL() {
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    for (const k of ['sclera', 'irisTex', 'look', 'dilate', 'spin', 'px']) u[k] = gl.getUniformLocation(prog, k);
    return u;
  }

  const load = (src) => new Promise((ok, no) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src;
  });
  function upload(img, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  async function start() {
    if (!gl) throw new Error('no webgl');
    const u = setupGL();
    const [a, b] = await Promise.all([load(EYE_TEXTURES.sclera), load(EYE_TEXTURES.iris)]);
    upload(a, 0); upload(b, 1);
    gl.uniform1i(u.sclera, 0); gl.uniform1i(u.irisTex, 1);
    uni = u;
  }
  function fallback() { root.classList.add('flat'); uni = null; }
  start().catch(fallback);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback(); });

  function paint() {
    if (!uni) return;
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
    if (size && canvas.width !== size) { canvas.width = canvas.height = size; gl.viewport(0, 0, size, size); }
    gl.uniform2f(uni.look, now.x, now.y);
    gl.uniform1f(uni.dilate, now.pupil);
    gl.uniform1f(uni.spin, now.spin);
    gl.uniform1f(uni.px, 2 / (canvas.width || 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- Lids and lashes ---------- */
  const R = 100.6;
  /* lashes: loose marker strokes around the top, like the rays of the drawn sun */
  const RAYS = [[198, 25, 0], [215, 17, 1], [231, 31, 0], [247, 15, 1], [262, 27, 0], [280, 33, 0], [296, 16, 1], [311, 29, 0], [327, 19, 1], [343, 26, 0]];
  function lids(up, lo, tilt) {
    const edge = (k) => `A${R} ${Math.max(0.01, Math.abs(k) * R).toFixed(2)} 0 0 ${k < 0 ? 0 : 1} ${-R} 0`;
    $('lid-up').setAttribute('d', `M${-R} 0A${R} ${R} 0 0 1 ${R} 0${edge(up)}Z`);
    $('lid-lo').setAttribute('d', lo < 0.985 ? `M${-R} 0A${R} ${R} 0 0 0 ${R} 0${edge(lo)}Z` : '');
    /* fully shut he would be a plain black ball, so leave a smile of white paper */
    $('lid-shut').setAttribute('d', up > lo - 0.1 ? `M66 ${(up * 76).toFixed(1)}Q0 ${(up * 100 + 18).toFixed(1)} -66 ${(up * 76).toFixed(1)}` : '');
    const open = clamp((0.36 - up) / 1.3, 0, 1);
    const d = ['', ''];
    RAYS.forEach(([deg, len, thin]) => {
      const a = (deg + (270 - deg) * 0.05 * (1 - open)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const r0 = 117, r1 = r0 + len * (0.45 + 0.65 * open), bend = len * 0.12;
      d[thin] += `M${(c * r0).toFixed(1)} ${(s * r0).toFixed(1)}Q${(c * (r0 + r1) / 2 - s * bend).toFixed(1)} ${(s * (r0 + r1) / 2 + c * bend).toFixed(1)} ${(c * r1).toFixed(1)} ${(s * r1).toFixed(1)}`;
    });
    $('ray-fat').setAttribute('d', d[0]); $('ray-thin').setAttribute('d', d[1]);
    $('lids').setAttribute('transform', `rotate(${tilt.toFixed(2)})`);
  }

  /* ---------- Behaviour ---------- */
  function target(t) {
    const m = MOODS[mood];
    if (m.look && t - moodAt < 2600) return m.look;
    if (pointer && t - pointerAt < 4000) {
      const b = canvas.getBoundingClientRect();
      const dx = pointer[0] - (b.left + b.width / 2), dy = (b.top + b.height / 2) - pointer[1];
      const d = Math.hypot(dx, dy) || 1;
      const pull = 0.56 * (1 - Math.exp(-d / (b.width * 0.75)));
      return [dx / d * pull, dy / d * pull];
    }
    if (t > wanderAt) {
      wanderAt = t + 1100 + Math.random() * 2300;
      wander = Math.random() < 0.35 ? [0, 0] : [(Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.5];
    }
    return wander;
  }
  function blinkAmount(t) {
    const d = t - blinkStart;
    if (d < 0 || d > 300) return 0;
    return d < 95 ? d / 95 : d < 135 ? 1 : 1 - (d - 135) / 165;
  }

  /* ---------- Walking from perch to perch ---------- */
  const stops = [...document.querySelectorAll('[data-stop]')].map((el) => ({ el, perch: el.querySelector('.perch') }));
  const night = document.getElementById('how');
  let stop = null, pos = null, off = { x: 0, y: 0, s: 0 }, phase = 0, stride = 0, lastY = scrollY;
  function place(dt) {
    const line = innerHeight * 0.55;
    const here = stops.find(({ el }) => { const b = el.getBoundingClientRect(); return b.top <= line && b.bottom > line; }) || stop || stops[0];
    const p = here.perch.getBoundingClientRect(), base = root.offsetWidth;
    let to;
    if (p.width) to = { x: p.left, y: p.top, s: p.width / base };
    else { /* small screens: he tags along in the corner */
      const w = 74, rtl = document.documentElement.dir === 'rtl';
      to = { x: rtl ? 26 : innerWidth - w - 26, y: innerHeight - w * 1.26 - 12, s: w / base };
    }
    if (here !== stop) {
      if (pos && !calm.matches) off = { x: pos.x - to.x, y: pos.y - to.y, s: pos.s - to.s };
      stop = here;
      window.Eye.onstop?.(here.el.dataset.stop, here.el);
    }
    const k = Math.exp(-dt * 3.6), moved = Math.hypot(off.x, off.y) * (1 - k);
    off.x *= k; off.y *= k; off.s *= k;
    const scrolled = Math.abs(scrollY - lastY); lastY = scrollY;
    const speed = calm.matches ? 0 : (moved + Math.min(scrolled, 60) * 0.5) / Math.max(dt, 0.004);
    stride = lerp(stride, clamp(speed / 260, 0, 1), 1 - Math.exp(-dt * 9));
    phase += dt * 15 * Math.min(1, stride * 2);
    const swing = Math.sin(phase) * 30 * stride;
    $('leg-l').setAttribute('transform', `rotate(${swing.toFixed(1)} 75 190)`);
    $('leg-r').setAttribute('transform', `rotate(${(-swing).toFixed(1)} 128 190)`);
    pos = { x: to.x + off.x, y: to.y + off.y, s: to.s + off.s };
    /* white lines while he is standing on the black section */
    const mid = pos.y + base * pos.s / 2, dark = night.getBoundingClientRect();
    root.classList.toggle('night', dark.top < mid && dark.bottom > mid);
    const hop = Math.abs(Math.cos(phase)) * stride * 9 * pos.s, rock = Math.sin(phase) * stride * 2.5;
    root.style.transform = `translate(${pos.x.toFixed(2)}px,${(pos.y - hop).toFixed(2)}px) scale(${pos.s.toFixed(4)}) rotate(${rock.toFixed(2)}deg)`;
  }

  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    {
      place(dt);
      const m = MOODS[mood];
      const [gx, gy] = target(t);
      /* springy, slightly eager */
      now.vx += ((gx - now.x) * 190 - now.vx * 21) * dt;
      now.vy += ((gy - now.y) * 190 - now.vy * 21) * dt;
      now.x += now.vx * dt; now.y += now.vy * dt;
      const k = 1 - Math.exp(-dt * 10);
      now.up = lerp(now.up, m.up - now.y * 0.14, k);
      now.lo = lerp(now.lo, m.lo, k);
      now.tilt = lerp(now.tilt, m.tilt, k);
      let pupil = m.pupil;
      if (pointer && t - pointerAt < 4000) {
        const b = canvas.getBoundingClientRect();
        const d = Math.hypot(pointer[0] - b.left - b.width / 2, pointer[1] - b.top - b.height / 2);
        pupil += 0.3 * clamp(1 - d / (b.width * 0.9), 0, 1);
      }
      if (!calm.matches) {
        pupil += Math.sin(t / 900) * 0.03;
        if (mood === 'silly') { now.spin += dt * 5; pupil += Math.sin(t / 130) * 0.35; }
        if (t > blinkAt) { blinkStart = t; blinkAt = t + (Math.random() < 0.15 ? 380 : 2400 + Math.random() * 3800); }
      }
      now.pupil = lerp(now.pupil, pupil, k);
      const b = blinkAmount(t);
      lids(clamp(lerp(now.up, 0.36, b), -1, 0.36), lerp(now.lo, 0.4, b), now.tilt);
      paint();
    }
    requestAnimationFrame(frame);
  }
  lids(now.up, now.lo, 0);
  requestAnimationFrame(frame);

  const see = (e) => { pointer = [e.clientX, e.clientY]; pointerAt = performance.now(); };
  addEventListener('pointermove', see, { passive: true });
  addEventListener('pointerdown', see, { passive: true });

  root.querySelector('button').addEventListener('click', () => {
    blinkStart = performance.now();
    root.classList.remove('poked'); void root.offsetWidth; root.classList.add('poked');
  });

  window.Eye = {
    setMood(name) {
      mood = MOODS[name] ? name : 'rest';
      moodAt = performance.now();
      blinkStart = moodAt;
      root.dataset.mood = mood;
    },
  };
})();

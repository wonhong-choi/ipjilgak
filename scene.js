// 밤바다 장면. 규칙은 모르고, Scene.set() 으로 받은 상태만 그린다
const Scene = (() => {
  const cv = document.getElementById('sea'), ctx = cv.getContext('2d', { alpha: false });
  let c = ctx;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const T = { d: 9, t: 5, s: 0, max: 24, lim: 10, fish: '감성돔', won: false, lost: false, foe: null, home: true, big: 1, wind: 0 };
  const P = { d: 9, t: 5, foe: 0, up: 0 };
  // 카드를 냈을 때의 짧은 움직임. pull 당기는 힘, sway 대 끝 흔들림, sag 줄 처짐, swell 물결
  const DUR = { haul: 850, wave: 900, reel: 600 }, E = { pull: 0, sway: 0, sag: 0, swell: 0, spin: 0 };
  let cast = null, ck = 1;
  function motion(now) {
    ck = cast ? Math.max(0, (now - cast.at) / (DUR[cast.id] || 650)) : 1; if (ck >= 1) { cast = null; ck = 1; }
    const id = cast?.id, hump = Math.sin(Math.PI * ck);
    E.pull = id === 'haul' ? hump * .42 : id === 'reel' ? hump * .22 : id === 'snap' ? hump * -.2 : 0;
    E.sway = id === 'shake' ? Math.sin(ck * 26) * 9 * (1 - ck) : id === 'snap' ? Math.sin(ck * 40) * 5 * (1 - ck) : 0;
    E.sag = id === 'slack' ? hump * 26 : 0; E.swell = id === 'wave' ? hump * 1.7 : 0;
    E.spin = id === 'haul' ? ck * 25 : id === 'reel' ? ck * 13 : 0;
  }
  const top = document.getElementById('veil');
  let W, H, u, hz, clouds, back, rock, lit = '', flash = 0, shake = 0, last = 0;
  // 기기가 느리면 해상도를 스스로 낮춘다
  let q = Math.min(1.5, devicePixelRatio || 1), slow = 0, seenAt = 0;
  // 등, 옆구리, 배, 몸 높이, 길이, 무늬, 꼬리 갈라짐
  const SP = {
    '볼락': ['#17130f', '#5b4a3b', '#a39482', .36, 78, 'bar', .1], '노래미': ['#20140b', '#75502f', '#b39a78', .27, 92, 'spot', .05],
    '우럭': ['#0f1212', '#454b49', '#8b908c', .38, 88, 'spot', .05], '도다리': ['#1d160d', '#6b5535', '#a08c68', .44, 86, 'spot', .02],
    '광어': ['#1a170f', '#5d5338', '#a49a7c', .42, 104, 'spot', .04], '숭어': ['#131b20', '#63747b', '#c9d2d2', .23, 112, 'line', .35],
    '감성돔': ['#0c1012', '#59646a', '#c3cbcb', .43, 106, 'bar', .3], '참돔': ['#2c0c0b', '#96483f', '#d8b3a5', .43, 108, 'dot', .32],
    '농어': ['#141c1f', '#6d7d80', '#d3dad7', .26, 126, 'dot', .25], '돌돔': ['#080b0d', '#77858a', '#bcc5c4', .45, 112, 'stripe', .25],
    '방어': ['#0b1c25', '#5f7b85', '#d5dbd6', .28, 132, 'gold', .55], '부시리': ['#0a1d25', '#587985', '#d5dcd8', .25, 142, 'gold', .6],
    '산갈치': ['#3a1512', '#8d9ba0', '#dfe6e6', .13, 172, 'oar', .02], '심해 아귀': ['#070808', '#2b2622', '#4a413a', .62, 96, 'angler', .03], '흰 돗돔': ['#5b6260', '#b3bab6', '#e4e8e3', .4, 134, 'pale', .1],
  };
  const rnd = s => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, k) => a + (b - a) * k;
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), n = (p, q) => rnd(p + q * 57.3);
    return mix(mix(n(i, j), n(i + 1, j), a), mix(n(i, j + 1), n(i + 1, j + 1), a), b);
  }
  function tex(w, h, fn) {
    const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'), d = x.createImageData(w, h);
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const [v, a] = fn(i, j); d.data[k] = v; d.data[k + 1] = v * 1.03; d.data[k + 2] = v * 1.02; d.data[k + 3] = a; }
    x.putImageData(d, 0, 0); return o;
  }
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return false;
    const w = Math.round(r.width * q), h = Math.round(r.height * q);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    u = Math.min(w / 420, h / 262); W = w / u; H = h / u; hz = H * (T.home ? .4 : .43);
    clouds ||= tex(240, 90, (i, j) => { let v = 0, a = .55, f = .035; for (let o = 0; o < 4; o++) { v += a * noise(i * f, j * f * 2.1 + o * 9); a *= .5; f *= 2.1; } const e = Math.min(1, i / 30, (239 - i) / 30); return [40 + v * 85, Math.max(0, (v - .34) * 430) * e * (1 - j / 100)]; });
    const k = w + 'x' + h + T.home; if (k !== lit) { lit = k; bake(w, h); }
    return true;
  }
  // 움직이지 않는 그림은 한 번만 그려 둔다: 하늘 바탕, 갯바위, 화면 가장자리 어둠과 입자
  function bake(w, h) {
    const layer = fn => { const o = document.createElement('canvas'); o.width = w; o.height = h; const keep = c; c = o.getContext('2d'); c.setTransform(u, 0, 0, u, 0, 0); fn(); c = keep; return o; };
    back = layer(skyBase); rock = layer(rockBase);
    top.width = Math.round(w / 2); top.height = Math.round(h / 2); const x = top.getContext('2d'), a = top.width, b = top.height;
    const g = x.createRadialGradient(a / 2, b / 2, b * .35, a / 2, b / 2, Math.max(a, b) * .72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g; x.fillRect(0, 0, a, b);
    const n = tex(128, 128, () => [Math.random() * 255, 11]); for (let j = 0; j < b; j += 128) for (let i = 0; i < a; i += 128) x.drawImage(n, i, j);
  }
  const grad = (x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach(([p, k]) => g.addColorStop(p, k)); return g; };
  const glow = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const wave = (x, t, k) => Math.sin(x * .031 + t * .9 + k) * 2.6 + Math.sin(x * .073 - t * 1.4 + k * 2) * 1.5 + Math.sin(x * .17 + t * 2.1) * .6 + Math.sin(x * .05 - t * 6) * 2.6 * E.swell;

  function skyBase() {
    c.fillStyle = grad(0, 0, 0, hz, [0, '#070b0c'], [.6, '#18211f'], [1, '#3a4743']); c.fillRect(0, 0, W, hz + 8);
    const mx = W * .68, my = hz * .36; glow(mx, my, 120, '205,220,212', .34);
    c.fillStyle = '#dfe6df'; c.beginPath(); c.arc(mx, my, 13, 0, 7); c.fill();
    c.fillStyle = '#aab5ad'; for (const [a, b, r] of [[-4, -3, 3.4], [4, 3, 2.6], [2, -6, 1.8], [-5, 5, 2]]) { c.beginPath(); c.arc(mx + a, my + b, r, 0, 7); c.fill(); }
  }
  const paste = o => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(o, 0, 0); c.restore(); };
  function sky(t) {
    paste(back);
    const s = (t * 5) % (W * 1.5); c.globalAlpha = .92; for (const o of [0, -W * 1.5]) c.drawImage(clouds, s + o, -8, W * 1.6, hz * 1.12); c.globalAlpha = 1;
    // 먼 곶과 등대
    c.fillStyle = '#141c1b'; c.beginPath(); c.moveTo(W * .7, hz + 6); for (let x = W * .7; x <= W + 4; x += 6) c.lineTo(x, hz - 3 - (x - W * .7) * .16 - noise(x * .06, 3) * 9); c.lineTo(W + 4, hz + 6); c.fill();
    const lx = W * .87, ly = hz - 58, a = t * .5, cs = Math.cos(a), l = 330 * Math.abs(cs) + 30, dir = cs < 0 ? -1 : 1;
    c.fillStyle = grad(lx, 0, lx + dir * l, 0, [0, 'rgba(235,240,225,.5)'], [1, 'rgba(235,240,225,0)']);
    c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + dir * l, ly - 20); c.lineTo(lx + dir * l, ly + 26); c.fill();
    c.fillStyle = '#0b1110'; c.beginPath(); c.moveTo(lx - 6, hz - 14); c.lineTo(lx - 3.6, ly + 4); c.lineTo(lx + 3.6, ly + 4); c.lineTo(lx + 6, hz - 14); c.fill(); c.fillRect(lx - 5, ly + 2, 10, 2); c.fillRect(lx - 3, ly - 6, 6, 2);
    glow(lx, ly, 16, '245,245,225', .4 + .5 * (1 - Math.abs(cs))); c.fillStyle = '#f1f2e0'; c.fillRect(lx - 2, ly - 3, 4, 5);
  }
  function water(t) {
    for (let k = 0; k < 3; k++) {
      const y = hz - 5 + k * 4; c.fillStyle = ['#24302e', '#182322', '#0f1a1a'][k];
      c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 9; x += 9) c.lineTo(x, y + wave(x, t * (.6 + k * .25), k * 2)); c.lineTo(W, H); c.fill();
      c.strokeStyle = `rgba(200,216,208,${.13 + k * .11})`; c.lineWidth = .7; c.beginPath();
      for (let x = 0; x <= W; x += 9) { const v = y + wave(x, t * (.6 + k * .25), k * 2); noise(x * .05 + t * .3, k * 7) > .5 ? c.lineTo(x, v) : c.moveTo(x, v); } c.stroke();
    }
    c.save(); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 9; x += 9) c.lineTo(x, hz + 3 + wave(x, t * 1.1, 4)); c.lineTo(W, H); c.clip();
    c.fillStyle = grad(0, hz, 0, H, [0, '#2b4b4b'], [.45, '#142d2f'], [1, '#050b0c']); c.fillRect(0, hz - 8, W, H);
    for (let i = 0; i < 6; i++) { const x = W * (.42 + i * .1) + Math.sin(t * .3 + i) * 8, w = 9 + rnd(i) * 16; c.fillStyle = grad(0, hz, 0, H, [0, `rgba(175,205,196,${.1 + .05 * Math.sin(t * .7 + i * 2)})`], [.8, 'rgba(175,205,196,0)']); c.beginPath(); c.moveTo(x, hz); c.lineTo(x + w, hz); c.lineTo(x + w * 2 - 40, H); c.lineTo(x - 55, H); c.fill(); }
    for (let i = 0; i < 46; i++) { const x = (rnd(i) * W + t * (2 + rnd(i + 9) * 5)) % W, y = hz + 12 + ((rnd(i + 40) * (H - hz) - t * 2.4 * rnd(i + 3)) % (H - hz) + (H - hz)) % (H - hz); c.fillStyle = `rgba(190,210,202,${.1 + rnd(i + 70) * .26})`; c.fillRect(x, y, 1 + rnd(i + 5), 1); }
    c.restore();
  }
  const ridge = (x0, x1, top, seed, col, amp = 10) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, H + 4); for (let x = x0; x <= x1; x += 4) { const k = (x - x0) / (x1 - x0); c.lineTo(x, H - (H - top) * Math.pow(Math.sin(Math.PI * k), .6) + (noise(x * .11, seed) - .5) * amp); } c.lineTo(x1, H + 4); c.fill(); };
  const RX = () => W * .56, RY = () => H - 50;
  function bed(t) {
    ridge(-60, W * .5, H - 34, 2, '#0a1516'); ridge(W * .6, W + 80, H - 44, 5, '#0a1516');
    ridge(RX() - 46, RX() + 52, RY(), 8, grad(0, RY() - 8, 0, H, [0, '#22302f'], [.35, '#0b1314'], [1, '#040808']), 15);
    c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = RX() - 40 + i * 10 + rnd(i) * 6, y = H - 12 - rnd(i + 2) * 12, h = 18 + rnd(i + 4) * 24, s = Math.sin(t * .9 + i) * 7; c.strokeStyle = i % 2 ? '#142321' : '#1c302c'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y + 14); c.quadraticCurveTo(x + s * .2, y - h * .4, x + s, y - h); c.stroke(); }
  }
  // 갯바위와 낚시꾼. 끝점을 돌려준다
  function rockBase() {
    c.fillStyle = grad(0, hz - 14, 0, H, [0, '#26302e'], [.2, '#0f1615'], [1, '#040707']); c.beginPath(); c.moveTo(-4, H);
    c.lineTo(-4, hz - 16); for (const [x, y] of [[20, -19], [46, -13], [74, -12], [101, -11], [113, -4], [121, 8], [112, 24], [118, 46], [98, 70], [92, 104], [70, 150]]) c.lineTo(x, hz + y); c.lineTo(60, H); c.fill();
    c.strokeStyle = 'rgba(205,220,212,.42)'; c.lineWidth = 1; c.beginPath(); c.moveTo(20, hz - 19); c.lineTo(46, hz - 13); c.lineTo(101, hz - 11); c.lineTo(113, hz - 4); c.lineTo(120, hz + 7); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.moveTo(60, hz - 12); c.lineTo(70, hz + 14); c.lineTo(58, hz + 44); c.moveTo(94, hz - 8); c.lineTo(88, hz + 20); c.stroke();
  }
  function angler(t) {
    paste(rock);
    for (let i = 0; i < 16; i++) { const p = (t * .55 + rnd(i)) % 1, x = 108 + rnd(i + 3) * 24 - p * 8, y = hz + 4 - Math.sin(p * Math.PI) * (6 + rnd(i + 6) * 17); c.fillStyle = `rgba(215,228,220,${(1 - p) * .5})`; c.fillRect(x, y, 1.4, 1.4); }
    const k = Math.min(1.15, P.t / T.lim) + E.pull, x = 82 - k * 5, y = hz - 12, b = Math.sin(t * 1.3) * .5;
    c.fillStyle = '#060a0a'; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x - 3, y - 17); c.lineTo(x + 5, y - 17); c.lineTo(x + 11, y + 1); c.lineTo(x + 5, y + 1); c.lineTo(x + 1, y - 10); c.lineTo(x + 1, y); c.fill();
    c.beginPath(); c.moveTo(x - 9, y - 12); c.quadraticCurveTo(x - 10 - k * 2, y - 32 + b, x - 3 - k * 3, y - 40 + b); c.lineTo(x + 5 - k * 3, y - 40 + b); c.quadraticCurveTo(x + 10, y - 27, x + 9, y - 12); c.fill();
    c.beginPath(); c.moveTo(x - 6 - k * 3, y - 38 + b); c.quadraticCurveTo(x - 7 - k * 3, y - 52 + b, x + 2 - k * 3, y - 52 + b); c.quadraticCurveTo(x + 9 - k * 3, y - 50 + b, x + 7 - k * 3, y - 42 + b); c.lineTo(x + 5 - k * 3, y - 37 + b); c.fill();
    c.strokeStyle = 'rgba(215,228,220,.62)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 2 - k * 3, y - 52 + b); c.quadraticCurveTo(x + 9 - k * 3, y - 50 + b, x + 7 - k * 3, y - 42 + b); c.moveTo(x + 5 - k * 3, y - 38 + b); c.quadraticCurveTo(x + 10, y - 27, x + 9, y - 13); c.stroke();
    const gx = x + 17, gy = y - 26; c.strokeStyle = '#060a0a'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 2, y - 33); c.lineTo(x + 10, y - 24); c.lineTo(gx, gy); c.stroke();
    const tx = 172 - k * 12 + E.sway, ty = hz - 74 + k * 34, n = 14; let px = gx - 9, py = gy + 7; const qx = gx + 32, qy = hz - 84 + k * 4;
    for (let i = 1; i <= n; i++) { const f = i / n, X = (1 - f) ** 2 * (gx - 9) + 2 * f * (1 - f) * qx + f * f * tx, Y = (1 - f) ** 2 * (gy + 7) + 2 * f * (1 - f) * qy + f * f * ty; c.strokeStyle = f < .25 ? '#050808' : '#77827d'; c.lineWidth = 2.8 - f * 2.1; c.beginPath(); c.moveTo(px, py); c.lineTo(X, Y); c.stroke(); px = X; py = Y; }
    c.fillStyle = '#8f9a94'; c.beginPath(); c.arc(gx + 1, gy + 4, 3, 0, 7); c.fill();
    if (E.spin) { c.strokeStyle = '#dfe6df'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(gx + 1, gy + 4); c.lineTo(gx + 1 + Math.cos(E.spin) * 7, gy + 4 + Math.sin(E.spin) * 7); c.stroke(); }
    if (cast?.id === 'drag') { c.strokeStyle = `rgba(226,87,75,${1 - ck})`; c.lineWidth = 1.6; c.beginPath(); c.arc(gx + 1, gy + 4, 4 + (1 - ck) * 16, 0, 7); c.stroke(); }
    return [tx, ty];
  }
  function fish(x, y, t, rot) {
    const [bk, md, bl, hr, len, pat, fork] = SP[T.fish] || SP['감성돔'], h = len * hr * .5, N = 26, up = [], dn = [];
    const pf = s => s < .02 ? .1 : Math.pow(Math.sin(Math.PI * Math.pow(s, .62)), .8) * (1 - s * .25) + .1 * s;
    const sp = 3 + P.t * .4, bend = s => Math.sin(t * sp - s * 4.2) * s * s * 7;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(T.big, T.big); glow(len * .45, 0, len * .85, '150,185,176', .13);
    const X = s => s * len;
    for (let i = 0; i <= N; i++) { const s = i / N; up.push([X(s), bend(s) - h * pf(s)]); dn.push([X(s), bend(s) + h * pf(s) * .92]); }
    const e = bend(1), th = h * .95 + 5, sw = Math.sin(t * sp - 5) * 3;
    c.fillStyle = bk; c.beginPath(); c.moveTo(len * .96, e - 3); c.quadraticCurveTo(len * 1.08, e - th * .5, len * 1.26 + sw * .4, e - th + sw); c.quadraticCurveTo(len * (1.25 - fork * .28), e + sw, len * 1.26 + sw * .4, e + th + sw); c.quadraticCurveTo(len * 1.08, e + th * .5, len * .96, e + 3); c.fill();
    c.strokeStyle = 'rgba(190,206,200,.24)'; c.lineWidth = .6; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(len, e); c.lineTo(len * 1.21, e + th * i / 4.6 + sw); c.stroke(); }
    const at = s => { const k = s * N, i = Math.min(N - 1, k | 0), f = k - i; return [mix(up[i][0], up[i + 1][0], f), mix(up[i][1], up[i + 1][1], f)]; };
    c.fillStyle = bk; c.beginPath(); let [ax, ay] = at(.3); c.moveTo(ax, ay + 3); for (let i = 0; i <= 11; i++) { const s = .3 + i * .052, [qx, qy] = at(s), v = h * (.5 - i * .027) + 3; c.lineTo(qx + 3, qy - v); c.lineTo(qx + 5, qy - v * .72); } [ax, ay] = at(.9); c.lineTo(ax, ay + 2); c.fill();
    c.beginPath(); c.moveTo(len * .66, bend(.66) + h * .7); c.quadraticCurveTo(len * .72, bend(.7) + h * 1.35, len * .86, bend(.86) + h * .45 + 2); c.fill();
    const body = () => { c.beginPath(); c.moveTo(-2, 1); for (const q of up) c.lineTo(...q); for (let i = N; i >= 0; i--) c.lineTo(...dn[i]); c.closePath(); };
    body(); c.fillStyle = grad(0, -h, 0, h, [0, bk], [.48, md], [.78, bl], [1, md]); c.fill(); c.save(); c.clip();
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .5; c.beginPath(); for (let j = -4; j <= 4; j++) for (let i = 0; i < len / 6; i++) { const qx = len * .24 + i * 5.4 + (j & 1) * 2.7, qy = bend(qx / len) + j * h * .22; c.moveTo(qx + 1, qy - 2.6); c.quadraticCurveTo(qx + 4, qy, qx + 1, qy + 2.6); } c.stroke();
    if (pat === 'stripe' || pat === 'bar') { c.fillStyle = pat === 'stripe' ? 'rgba(6,9,10,.86)' : 'rgba(6,9,10,.34)'; for (let i = 0; i < 6; i++) { const s = .25 + i * .125; c.beginPath(); c.ellipse(X(s), bend(s), len * .032, h * 1.1, .08, 0, 7); c.fill(); } }
    if (pat === 'spot' || pat === 'dot') for (let i = 0; i < 26; i++) { const s = .25 + rnd(i + 2) * .68; c.fillStyle = pat === 'dot' ? 'rgba(12,18,20,.5)' : `rgba(14,10,5,${.25 + rnd(i) * .3})`; c.beginPath(); c.arc(X(s), bend(s) + (rnd(i + 30) - .68) * h * 1.2, pat === 'dot' ? 1 : 1.6 + rnd(i + 8) * 3, 0, 7); c.fill(); }
    if (pat === 'gold') { c.strokeStyle = 'rgba(196,170,88,.75)'; c.lineWidth = 2.4; c.beginPath(); for (let s = .16; s <= 1; s += .06) c.lineTo(X(s), bend(s) - h * .08); c.stroke(); }
    if (pat === 'pale') { c.strokeStyle = 'rgba(70,30,28,.7)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 6; i++) { const s = .36 + i * .08, q = bend(s) + (rnd(i + 4) - .6) * h; c.moveTo(X(s), q - 9); c.lineTo(X(s) + 8, q + 9); } c.stroke(); }
    c.fillStyle = grad(0, 0, len * .25, 0, [0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']); c.fillRect(-4, -h, len * .3, h * 2);
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.3; c.beginPath(); c.arc(len * .12, 0, h * .86, -.95, .95); c.stroke(); c.restore();
    c.strokeStyle = 'rgba(214,228,220,.66)'; c.lineWidth = 1; c.beginPath(); up.slice(1, 22).forEach(q => c.lineTo(q[0], q[1] + .6)); c.stroke();
    c.fillStyle = md; c.globalAlpha = .92; c.beginPath(); const fl = Math.sin(t * 4) * 4; c.moveTo(len * .29, h * .2); c.quadraticCurveTo(len * .4, h * .26, len * .47, h * .66 + fl); c.quadraticCurveTo(len * .34, h * .72, len * .28, h * .4); c.fill(); c.globalAlpha = 1;
    if (pat === 'oar') { c.strokeStyle = '#a33a30'; c.lineWidth = 1.3; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(len * (.06 + i * .014), -h * .6); c.quadraticCurveTo(len * (.05 + i * .02), -h * 2.6, len * (.1 + i * .035) + Math.sin(t * 2 + i) * 4, -h * (4 - i * .35)); } for (let i = 4; i < N; i++) { c.moveTo(...up[i]); c.lineTo(up[i][0] + 4, up[i][1] - 6); } c.stroke(); }
    if (pat === 'angler') {
      const lx = -16 + Math.sin(t * 1.3) * 3, ly = -h * 1.25 + Math.sin(t * 1.7) * 2; c.strokeStyle = '#4a413a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(len * .2, -h * .8); c.quadraticCurveTo(len * .08, -h * 1.9, lx, ly); c.stroke();
      glow(lx, ly, 24, '190,235,215', .6 + Math.sin(t * 3) * .15); c.fillStyle = '#eef7ee'; c.beginPath(); c.arc(lx, ly, 2.6, 0, 7); c.fill();
      c.fillStyle = '#040505'; c.beginPath(); c.moveTo(-3, -h * .1); c.quadraticCurveTo(len * .15, h * .15, len * .2, h * .3); c.quadraticCurveTo(len * .1, h * .75, -4, h * .35); c.fill();
      c.fillStyle = '#d9ddd4'; for (let i = 0; i < 6; i++) { const q = i * len * .03; c.beginPath(); c.moveTo(q, h * (-.03 + i * .05)); c.lineTo(q + 1.6, h * (.2 + i * .04)); c.lineTo(q + 3, h * (.01 + i * .05)); c.moveTo(q, h * (.45 + i * .02)); c.lineTo(q + 1.6, h * (.24 + i * .03)); c.lineTo(q + 3, h * (.46 + i * .02)); c.fill(); }
    }
    const ex = len * .115, ey = -h * .24; c.fillStyle = '#0a0d0d'; c.beginPath(); c.arc(ex, ey, 4.6, 0, 7); c.fill(); c.fillStyle = '#c9c39a'; c.beginPath(); c.arc(ex, ey, 3.6, 0, 7); c.fill(); c.fillStyle = '#050606'; c.beginPath(); c.arc(ex, ey, 2.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(ex - 1.5, ey - 1.7, 1.2, 1.2);
    c.strokeStyle = '#050606'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-1, 2); c.quadraticCurveTo(len * .035, h * .17, len * .08, h * .14); c.stroke(); c.restore();
  }
  // 줄을 타고 가는 빛과 물속 거품. 감을 때는 물고기에서 낚싯대로, 풀 때는 반대로 간다
  function lineFx(at, fx, fy, tx, ty) {
    const id = cast?.id; if (!id) return; const a = Math.sin(Math.PI * ck);
    if (cast.stuck) { c.strokeStyle = `rgba(216,72,60,${1 - ck})`; c.lineWidth = 2; for (const r of [8, 18]) { c.beginPath(); c.arc(RX(), RY() + 3, r + ck * 24, 0, 7); c.stroke(); } return; }
    if (id === 'reel' || id === 'haul' || id === 'slack' || id === 'wave') {
      const n = id === 'haul' ? 5 : 3; for (let i = 0; i < n; i++) { const f = ck * 1.3 - i * .08; if (f <= 0 || f >= 1) continue; const [x, y] = at(id === 'slack' ? 1 - f : f); glow(x, y, id === 'haul' ? 12 : 8, '235,242,236', .85 * a); }
    }
    if (id === 'reel' || id === 'haul') for (let i = 0; i < (id === 'haul' ? 22 : 11); i++) { const r = rnd(i + 3) * Math.PI * 2, d = ck * (14 + rnd(i) * 34); c.fillStyle = `rgba(215,230,222,${(1 - ck) * .7})`; c.beginPath(); c.arc(fx + 10 + Math.cos(r) * d, fy + Math.sin(r) * d * .7 - ck * 10, 1 + rnd(i + 7) * 1.6, 0, 7); c.fill(); }
    if (id === 'snap') { c.strokeStyle = `rgba(240,245,240,${1 - ck})`; c.lineWidth = 3 * (1 - ck) + .5; c.beginPath(); for (let i = 0; i <= 12; i++) { const [x, y] = at(i / 12); c.lineTo(x, y + (i % 12 ? Math.sin(i * 2.2 + ck * 30) * 7 * (1 - ck) : 0)); } c.stroke(); }
    if (id === 'greed') glow(82, hz - 38, 60, '190,45,35', .6 * a);
    if (id === 'breath') for (let i = 0; i < 5; i++) glow(96 + ck * (14 + i * 7), hz - 56 - ck * i * 3, 5 + ck * 9, '220,230,225', .3 * a);
    if (id === 'hold' || id === 'brace' || id === 'tide' || id === 'oil') { glow(82, hz - 30, 46, '190,215,205', .3 * a); c.strokeStyle = `rgba(222,232,226,${.9 * (1 - ck)})`; c.lineWidth = 1.8; c.beginPath(); c.ellipse(82, hz - 12, 12 + ck * 34, 3 + ck * 8, 0, 0, 7); c.stroke(); }
  }
  function shark(t) {
    const near = T.foe.left < 2, k = P.foe, L = near ? 250 : 150, x = mix(W + 60, near ? W * .5 : W * .66, k) + Math.sin(t * .5) * 9, y = near ? hz + (H - hz) * .5 : hz + 40, b = s => Math.sin(t * 2.2 - s * 3) * s * s * L * .05;
    c.save(); c.translate(x, y); c.globalAlpha = near ? .97 : .62; const h = L * .1;
    c.beginPath(); c.moveTo(0, 0); for (let s = 0; s <= 1; s += .05) c.lineTo(s * L, b(s) - h * Math.sin(Math.PI * Math.pow(s, .55)) * (1 - s * .3) - 1); c.lineTo(L * 1.17, b(1) - h * 1.9); c.quadraticCurveTo(L * 1.06, b(1), L * 1.12, b(1) + h * 1.05); c.lineTo(L, b(1) + 2);
    for (let s = 1; s >= 0; s -= .05) c.lineTo(s * L, b(s) + h * .8 * Math.sin(Math.PI * Math.pow(s, .6)) * (1 - s * .4)); c.fillStyle = grad(0, -h, 0, h, [0, '#151d1f'], [.5, '#3d4a4c'], [.62, '#98a5a2'], [1, '#6a7776']); c.fill();
    c.fillStyle = '#121a1c'; c.beginPath(); c.moveTo(L * .4, -h * .8); c.quadraticCurveTo(L * .5, -h * 1.7, L * .54, -h * 2.4); c.quadraticCurveTo(L * .53, -h * 1.3, L * .57, -h * .7); c.fill(); c.beginPath(); c.moveTo(L * .3, h * .35); c.quadraticCurveTo(L * .42, h * 1.2, L * .5, h * 1.9); c.quadraticCurveTo(L * .42, h * .8, L * .43, h * .4); c.fill();
    c.strokeStyle = 'rgba(200,215,208,.5)'; c.lineWidth = 1; c.beginPath(); for (let s = .03; s < .9; s += .05) c.lineTo(s * L, b(s) - h * Math.sin(Math.PI * Math.pow(s, .55)) * (1 - s * .3) - .4); c.stroke();
    c.strokeStyle = '#0a0f10'; c.lineWidth = 1.3; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(L * (.21 + i * .022), 0, h * .5, -.7, .7); c.stroke(); }
    c.fillStyle = '#080a0a'; c.beginPath(); c.moveTo(L * .035, h * .28); c.quadraticCurveTo(L * .1, h * .2, L * .165, h * .52); c.quadraticCurveTo(L * .1, h * .72, L * .035, h * .28); c.fill(); c.fillStyle = '#d9ddd4'; for (let i = 0; i < 9; i++) { const q = L * (.045 + i * .0125); c.beginPath(); c.moveTo(q, h * (.26 + i * .018)); c.lineTo(q + L * .006, h * (.42 + i * .022)); c.lineTo(q + L * .012, h * (.27 + i * .02)); c.fill(); }
    c.fillStyle = '#040505'; c.beginPath(); c.arc(L * .105, -h * .22, L * .0115, 0, 7); c.fill(); c.fillStyle = '#c43a30'; c.beginPath(); c.arc(L * .104, -h * .24, L * .0045, 0, 7); c.fill(); c.restore();
  }
  function jelly(t) {
    for (let i = 0; i < 7; i++) { const x = W * (.42 + rnd(i) * .5) + Math.sin(t * .4 + i) * 6, y = mix(H + 40, hz + 34 + rnd(i + 5) * (H - hz - 80), P.foe) + Math.sin(t + i) * 5, r = 9 + rnd(i + 9) * 10, p = 1 + Math.sin(t * 2 + i) * .1;
      glow(x, y, r * 2.8, '176,214,204', .2); c.strokeStyle = 'rgba(190,220,210,.42)'; c.lineWidth = .8; for (let j = -3; j <= 3; j++) { c.beginPath(); c.moveTo(x + j * r * .26, y); c.bezierCurveTo(x + j * r * .3 + Math.sin(t * 2 + j) * 4, y + r, x + j * r * .2 - Math.sin(t * 2 + j) * 5, y + r * 2, x + j * r * .3, y + r * 3); c.stroke(); }
      c.fillStyle = grad(0, y - r, 0, y + 3, [0, 'rgba(215,235,226,.72)'], [1, 'rgba(120,165,155,.2)']); c.beginPath(); c.ellipse(x, y, r * p, r / p, 0, Math.PI, 0); c.quadraticCurveTo(x, y + r * .4, x - r * p, y); c.fill(); }
  }
  function puffer(t) {
    for (let i = 0; i < 4; i++) { const x = mix(W + 40, W * (.4 + i * .1), P.foe) + Math.sin(t + i * 2) * 6, y = hz + 44 + rnd(i + 4) * (H - hz - 100) + Math.sin(t * 1.6 + i) * 4, r = 9 + rnd(i) * 7;
      c.strokeStyle = '#8c927f'; c.lineWidth = .9; for (let a = 0; a < 6.3; a += .37) { c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a) * (r + 4.5), y + Math.sin(a) * (r + 4.5)); c.stroke(); }
      c.fillStyle = grad(0, y - r, 0, y + r, [0, '#2f2f22'], [.5, '#8b8462'], [1, '#d2cfb8']); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + r * .9, y); c.lineTo(x + r + 9, y - 5 + Math.sin(t * 6) * 2); c.lineTo(x + r + 9, y + 5); c.fill();
      c.fillStyle = '#e6e4d4'; c.beginPath(); c.arc(x - r * .4, y - r * .25, 2.6, 0, 7); c.fill(); c.fillStyle = '#060707'; c.beginPath(); c.arc(x - r * .45, y - r * .25, 1.6, 0, 7); c.fill(); c.fillRect(x - r - 1, y + 1, 3, 1.4); }
  }
  function frame(now) {
    if (!still.matches) requestAnimationFrame(frame);
    if (now - last < 30 || document.hidden) return; const gap = now - last; last = now; if (!cv.offsetWidth || document.querySelector('dialog[open]') && gap < 120) return;
    if (gap < 400 && now - seenAt > 1200) { slow += gap > 45 ? 1 : -.5; slow = Math.max(0, slow); if (slow > 12 && q > .6) { q = Math.max(.6, q * .75); slow = 0; seenAt = now; } }
    seenAt ||= now; if (!size()) return;
    const t = now / 1000, z = still.matches ? 1 : .2; P.d += (T.d - P.d) * z; P.t += (T.t - P.t) * z; P.foe += ((T.foe ? 1 : 0) - P.foe) * (still.matches ? 1 : .045); P.up += ((T.won ? 1 : 0) - P.up) * (still.matches ? 1 : .07);
    motion(now);
    c.setTransform(u, 0, 0, u, 0, 0); if (shake > .1) { c.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .9; }
    sky(t); water(t); bed(t);
    const k = Math.min(1, P.d / T.max), len = (SP[T.fish] || SP['감성돔'])[4] * T.big, fx = mix(mix(176, W - len * 1.12, k), 168, P.up), low = T.home ? .22 : .64, fy = mix(hz + 34 + (H - hz - 78) * k * low * 1.4, hz - 26, P.up) + Math.sin(t * 1.9) * 3;
    if (T.foe?.type === 'shark') shark(t);
    fish(T.lost ? fx + 16 : fx, Math.min(fy, H - 38), t, P.up * 1.15 + Math.sin(t * 1.4) * .035);
    if (T.foe?.type === 'jelly') jelly(t); if (T.foe?.type === 'puffer') puffer(t);
    const [tx, ty] = angler(t), hot = T.t > T.lim - 3, sag = (1 - Math.min(1, P.t / T.lim)) * 34 + E.sag, jit = hot ? Math.sin(t * 60) * .7 : 0, my = Math.min(fy, H - 38) + 1;
    c.strokeStyle = hot ? '#d8483c' : 'rgba(222,232,226,.8)'; c.lineWidth = hot ? 1.2 : .9; c.beginPath(); c.moveTo(tx, ty);
    if (T.lost) c.quadraticCurveTo(tx + 10, ty + 20, tx - 3, ty + 40); else if (T.s) { c.quadraticCurveTo((tx + RX()) / 2, (ty + RY()) / 2 + sag, RX(), RY() + 3); c.lineTo(fx, my); } else c.quadraticCurveTo((tx + fx) / 2 + jit, (ty + my) / 2 + sag, fx, my); c.stroke();
    if (!T.lost) { const mx = (tx + fx) / 2, cy = (ty + my) / 2 + sag; lineFx(T.s ? f => [mix(RX(), tx, f), mix(RY(), ty, f) + Math.sin(Math.PI * f) * sag / 2] : f => [(1 - f) ** 2 * fx + 2 * f * (1 - f) * mx + f * f * tx, (1 - f) ** 2 * my + 2 * f * (1 - f) * cy + f * f * ty], fx, my, tx, ty); }
    if (T.s && !T.lost) { const r = 7 + Math.sin(t * 3); c.strokeStyle = '#d8483c'; c.lineWidth = 1.4; c.beginPath(); c.arc(RX(), RY() + 3, r, 0, 7); c.stroke(); }
    c.strokeStyle = 'rgba(200,215,208,.2)'; c.lineWidth = .7; c.beginPath(); const wd = 2.6 + Math.max(0, T.wind) * 7, rn = T.wind < 0 ? 35 : 90 + T.wind * 50; for (let i = 0; i < rn; i++) { const v = 250 + rnd(i) * 160, y = (rnd(i + 20) * hz + t * v) % (hz + 6), x = (rnd(i + 60) * (W + 60) - t * v * .07 * wd) % (W + 60), X = (x + W + 60) % (W + 60); c.moveTo(X, y); c.lineTo(X - wd, y + 13); } c.stroke();
    if (flash > .02) { c.fillStyle = `rgba(170,28,22,${flash * .5})`; c.fillRect(-9, -9, W + 18, H + 18); flash *= .92; }
  }
  requestAnimationFrame(frame);
  return {
    set(o) { const f = T.foe?.type, n = T.fish; Object.assign(T, o); if (T.foe?.type !== f) P.foe = 0; if (T.fish !== n) { P.d = T.max; P.up = 0; } if (still.matches) { last = 0; requestAnimationFrame(frame); } },
    // 카드 이펙트. stuck 은 바위에 걸려 헛감은 경우
    act(id, stuck) { if (!still.matches) { cast = { id, stuck, at: performance.now() }; if (id === 'haul') shake = Math.max(shake, 4); } },
    hit() { flash = 1; shake = still.matches ? 0 : 14; },
  };
})();

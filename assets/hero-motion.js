/* FEET Lab — 홈 첫 화면 모션 v2 (약 18초 반복, 첫 화면 전체를 채우는 캔버스)
   산업단지 굴뚝에서 나온 입자가 바람을 타고 흐른다.
   1막 측정: 드론과 차량이 지나간 자리의 입자가 농도 색으로 바뀐다
   2막 추적: 흐름을 거슬러 배출원까지 선이 이어진다
   3막 합성: 입자가 모여 2차원 격자 소재가 된다
   모든 위치는 시각 t 만으로 계산한다(어느 시각으로든 바로 이동 가능).
   motion.js(FEETMotionKit)·motion-audio.js 다음에 불러올 것.
   디버그: ?hero=6.5, window.__hero.seek(초) */
(function () {
  'use strict';
  var K = window.FEETMotionKit;
  var root = document.querySelector('[data-hero-motion]');
  if (!K || !root) return;
  var hero = root.closest('.hero');
  var seg = K.seg, eio = K.eio, rnd = K.rnd, lerp = K.lerp, mod = K.mod, reduced = K.reduced;

  var TOTAL = 18, STILL = 8.6;
  var ACTS = [[0, 6], [6, 11.4], [11.4, 18]];
  var cv = document.createElement('canvas'), cx = cv.getContext('2d');
  if (!cx) return;
  cv.setAttribute('aria-hidden', 'true');
  root.appendChild(cv);
  root.classList.add('hm-on');

  var W = 0, H = 0, DPR = 1, GY = 0, U = 1, mob = false, N = 0, PT = [], city = null, SPR = {};

  /* ---------- 입자 그림: 색마다 한 번만 그려 두고 찍는다 ---------- */
  function sprite(r, g, b) {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32), q = r + ',' + g + ',' + b;
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.13, 'rgba(' + q + ',1)');
    gr.addColorStop(0.3, 'rgba(' + q + ',.34)'); gr.addColorStop(1, 'rgba(' + q + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return c;
  }
  function smokeSprite() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(176,200,222,.5)'); gr.addColorStop(0.5, 'rgba(150,178,204,.18)'); gr.addColorStop(1, 'rgba(150,178,204,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return c;
  }
  SPR.air = sprite(150, 186, 216); SPR.low = sprite(150, 205, 92); SPR.mid = sprite(244, 184, 72);
  SPR.high = sprite(240, 112, 78); SPR.sky = sprite(120, 200, 240); SPR.smoke = smokeSprite();

  /* ---------- 배치 ---------- */
  var stacks = [];
  function layout() {
    var b = hero.getBoundingClientRect();
    W = Math.max(320, Math.round(b.width)); H = Math.max(420, Math.round(b.height));
    mob = W < 768;
    DPR = Math.min(window.devicePixelRatio || 1, mob ? 2 : 1.75);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = mob ? 0.62 : Math.max(0.8, Math.min(1.25, W / 1440));
    GY = H - (mob ? 104 : 136 * U);
    /* 첫 굴뚝은 제목 오른쪽 끝(본문 왼쪽 선 + 660)보다 오른쪽에 */
    var SX = W < 1100 ? W * 0.62 : Math.max(W * 0.5, (W - Math.min(W, 1240)) / 2 + 700);
    /* 굴뚝 두 개: [x, 꼭대기 y, 비중] */
    stacks = mob ? [[W * 0.2, GY - 150, 0.68], [W * 0.36, GY - 104, 0.32]]
      : [[SX, GY - 300 * U, 0.68], [SX + 108 * U, GY - 205 * U, 0.32]];
    N = mob ? 520 : 1300;
    PT = [];
    for (var k = 0; k < N; k++) {
      var g = (rnd(k * 7 + 2) + rnd(k * 11 + 3) + rnd(k * 13 + 5)) / 1.5 - 1;
      PT.push({ s: rnd(k * 3 + 1) < stacks[0][2] ? 0 : 1, u: rnd(k * 17 + 4), g: g, sp: 0.8 + rnd(k * 19) * 0.5, ph: rnd(k * 23) * 6.28, z: 0.45 + 0.9 * Math.pow(rnd(k * 29), 2) });
    }
    buildLattice();
    drawCity();
  }

  /* 연기 중심선: u(0–1) → 위치. 굴뚝에서 떠올라 오른쪽으로 눕는다 */
  function axis(s, u, t) {
    var S = stacks[s], len = W - S[0] + 160, rise = (mob ? 74 : 150 * U) * (s ? 0.8 : 1);
    return [S[0] + u * len, S[1] - rise * (1 - Math.exp(-u * 5)) + Math.sin(u * 7 - t * 0.7 + s * 2) * 13 * U * u - u * (mob ? 14 : 34 * U)];
  }
  function spread(u) { return 6 + (mob ? 74 : 168 * U) * Math.pow(u, 0.75); }
  function plume(p, t) {
    var u = mod(p.u + t * p.sp / 21, 1), a = axis(p.s, u, t), w = spread(u);
    return [a[0] + Math.sin(p.ph + t * 0.6) * 9 * u, a[1] + p.g * w + Math.sin(p.ph * 3 + t * 0.9) * 6 * u, u];
  }

  /* ---------- 3막: 물결치는 육각 격자 ---------- */
  var LAT = [], EDGE = [], LC = [0, 0];
  function buildLattice() {
    LAT = []; EDGE = [];
    var a = mob ? 21 : 37 * U, nx = mob ? 5 : 7, ny = mob ? 5 : 6, q = Math.sqrt(3), i, j;
    LC = mob ? [W * 0.56, GY - 176] : [W * 0.775, H * 0.39];
    for (i = -nx; i <= nx; i++) for (j = -ny; j <= ny; j++) {
      var bx = i * q * a + (j & 1) * q * a / 2, by = j * 1.5 * a;
      if (Math.abs(bx) > nx * q * a * 0.5 + 2 || Math.abs(by) > ny * a * 0.8) continue;
      LAT.push([bx, by, 0]); LAT.push([bx, by + a, 1]);
    }
    if (LAT.length > N) LAT.length = N;
    for (i = 0; i < LAT.length; i++) for (j = i + 1; j < LAT.length; j++) {
      var dx = LAT[i][0] - LAT[j][0], dy = LAT[i][1] - LAT[j][1];
      if (Math.abs(Math.sqrt(dx * dx + dy * dy) - a) < 1.2) EDGE.push([i, j]);
    }
  }
  function latP(i, t) {
    var L = LAT[i], th = -0.5 + 0.34 * Math.sin((t - 13) * 0.5), ti = 0.98;
    var x = L[0], y = L[1], z = Math.sin(x * 0.012 + t * 1.3) * 13 * U + (L[2] ? 5 : -5) * U;
    var X = x * Math.cos(th) - y * Math.sin(th), Y = x * Math.sin(th) + y * Math.cos(th);
    var Y2 = Y * Math.cos(ti) - z * Math.sin(ti), Z2 = Y * Math.sin(ti) + z * Math.cos(ti), f = 900 / (900 - Z2);
    return [LC[0] + X * f, LC[1] + Y2 * f, f];
  }

  /* ---------- 도시: 안개 낀 겹겹의 실루엣. 크기가 바뀔 때만 그린다 ---------- */
  function drawCity() {
    city = document.createElement('canvas'); city.width = cv.width; city.height = cv.height;
    var c = city.getContext('2d'), k, q, x, w, h, L, g, u = mob ? 0.6 : U;
    c.scale(DPR, DPR);
    var layers = [{ col: '#1B3A57', top: '#234865', base: 120, vary: 74, seed: 3, dy: 0 }, { col: '#132C44', top: '#1A3853', base: 72, vary: 62, seed: 41, dy: 10 }];
    for (L = 0; L < 2; L++) {
      var la = layers[L]; x = -20;
      for (k = 0; x < W + 40; k++) {
        w = (38 + rnd(k * 5 + la.seed) * 84) * u; h = (la.base * 0.4 + rnd(k * 9 + la.seed) * la.vary) * u;
        g = c.createLinearGradient(0, GY - h, 0, GY); g.addColorStop(0, la.top); g.addColorStop(1, la.col);
        c.fillStyle = g;
        if (rnd(k * 3 + la.seed) > 0.62) {                                   /* 톱니 지붕 */
          c.beginPath(); c.moveTo(x, GY + la.dy);
          for (q = 0; q < 3; q++) { c.lineTo(x + w * q / 3, GY - h * 0.7); c.lineTo(x + w * q / 3, GY - h); c.lineTo(x + w * (q + 1) / 3, GY - h * 0.7); }
          c.lineTo(x + w, GY + la.dy); c.fill();
        } else c.fillRect(x, GY - h, w, h + la.dy);
        if (rnd(k * 13 + la.seed) > 0.78) c.fillRect(x + w * 0.3, GY - h - 34 * u, 6 * u, 36 * u);
        if (L === 1) for (q = 0; q < 5; q++) if (rnd(k * 31 + q) > 0.55) { c.fillStyle = 'rgba(246,213,138,.62)'; c.fillRect(x + 6 * u + q * (w - 10 * u) / 5, GY - h * 0.45, 4 * u, 5 * u); }
        x += w + (rnd(k + la.seed) > 0.7 ? 16 : 2) * u;
      }
      g = c.createLinearGradient(0, GY - 150 * u, 0, GY); g.addColorStop(0, 'rgba(94,140,176,0)'); g.addColorStop(1, 'rgba(94,140,176,.2)');
      c.fillStyle = g; c.fillRect(0, GY - 150 * u, W, 150 * u);
    }
    /* 배출원 사업장: 굴뚝 두 개와 본관 */
    stacks.forEach(function (S, n) {
      var r = (n ? 8 : 11) * u, R = r * 1.55, gr = c.createLinearGradient(S[0] - R, 0, S[0] + R, 0);
      gr.addColorStop(0, '#24394D'); gr.addColorStop(0.34, '#8FA5B9'); gr.addColorStop(0.6, '#5A738A'); gr.addColorStop(1, '#1B3044');
      c.fillStyle = gr; c.beginPath(); c.moveTo(S[0] - r, S[1]); c.lineTo(S[0] + r, S[1]); c.lineTo(S[0] + R, GY); c.lineTo(S[0] - R, GY); c.fill();
      c.fillStyle = '#C4553F'; [10, 32].forEach(function (d) { c.fillRect(S[0] - r - 0.4, S[1] + d * u, r * 2 + 0.8, 10 * u); });
      c.fillStyle = '#0A1724'; c.beginPath(); c.ellipse(S[0], S[1], r, r * 0.3, 0, 0, 7); c.fill();
    });
    var bx = stacks[0][0] - 74 * u, bw = stacks[1][0] - stacks[0][0] + 150 * u, bh = 62 * u;
    g = c.createLinearGradient(0, GY - bh, 0, GY); g.addColorStop(0, '#36536E'); g.addColorStop(1, '#1D354B');
    c.fillStyle = g; c.fillRect(bx, GY - bh, bw, bh); c.fillStyle = '#4A6985'; c.fillRect(bx, GY - bh, bw, 4 * u);
    for (k = 0; k < 14; k++) { c.fillStyle = k % 4 === 2 ? 'rgba(12,28,43,.8)' : 'rgba(246,213,138,.88)'; c.fillRect(bx + (10 + k * (bw / u - 20) / 14) * u, GY - bh * 0.62, 7 * u, 9 * u); }
    /* 땅과 도로 */
    g = c.createLinearGradient(0, GY, 0, H); g.addColorStop(0, '#0D1F31'); g.addColorStop(1, '#091623');
    c.fillStyle = g; c.fillRect(0, GY, W, H - GY);
    c.fillStyle = '#203A52'; c.fillRect(0, GY, W, 1.5);
    c.fillStyle = 'rgba(174,191,207,.28)'; for (x = 0; x < W; x += 46 * u) c.fillRect(x, GY + 32 * u, 22 * u, 2);
  }

  /* ---------- 장비 ---------- */
  function drawDrone(x, y, s, t) {
    cx.save(); cx.translate(x, y); cx.rotate(0.05 * Math.sin(t * 1.4)); cx.scale(s, s);
    cx.strokeStyle = '#8FA4B7'; cx.lineWidth = 4; cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(-44, -5); cx.lineTo(44, -5); cx.stroke();
    cx.fillStyle = 'rgba(226,235,243,.5)';
    [-44, 44].forEach(function (d) { cx.beginPath(); cx.ellipse(d, -16, 25 * (0.55 + 0.45 * Math.abs(Math.sin(t * 26 + d))), 2.6, 0, 0, 7); cx.fill(); cx.fillRect(d - 2.5, -16, 5, 11); });
    var g = cx.createLinearGradient(0, -13, 0, 11); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#8FA4B7');
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(-23, -6); cx.quadraticCurveTo(0, -20, 23, -6); cx.lineTo(18, 9); cx.lineTo(-18, 9); cx.closePath(); cx.fill();
    cx.fillStyle = '#A3CF62'; cx.beginPath(); cx.arc(0, 2, 3.6, 0, 7); cx.fill();
    cx.strokeStyle = 'rgba(214,226,236,.7)'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(0, 9); cx.lineTo(0, 32); cx.stroke();
    cx.fillStyle = '#DCE6EF'; cx.beginPath(); cx.ellipse(0, 40, 7, 10, 0, 0, 7); cx.fill();
    cx.restore();
  }
  function drawVan(x, y, s) {
    cx.save(); cx.translate(x, y); cx.scale(s, s);
    cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(0, 7, 70, 6, 0, 0, 7); cx.fill();
    var b = cx.createRadialGradient(66, -14, 0, 66, -14, 120); b.addColorStop(0, 'rgba(255,236,190,.34)'); b.addColorStop(1, 'rgba(255,236,190,0)');
    cx.fillStyle = b; cx.beginPath(); cx.moveTo(62, -16); cx.lineTo(180, -30); cx.lineTo(180, 6); cx.closePath(); cx.fill();
    var g = cx.createLinearGradient(0, -52, 0, 0); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#A5B6C6');
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(-62, -4); cx.lineTo(-62, -46); cx.quadraticCurveTo(-62, -52, -56, -52); cx.lineTo(28, -52); cx.quadraticCurveTo(36, -52, 41, -46); cx.lineTo(56, -28); cx.quadraticCurveTo(64, -25, 64, -16); cx.lineTo(64, -4); cx.closePath(); cx.fill();
    cx.fillStyle = '#6BA03A'; cx.fillRect(-62, -24, 86, 6);
    cx.fillStyle = '#1C3247'; cx.beginPath(); cx.moveTo(29, -46); cx.lineTo(37, -46); cx.lineTo(51, -28); cx.lineTo(29, -28); cx.closePath(); cx.fill();
    cx.fillStyle = '#C9D5E0'; cx.fillRect(-34, -72, 5, 20); cx.beginPath(); cx.moveTo(-42, -70); cx.lineTo(-31.5, -80); cx.lineTo(-21, -70); cx.closePath(); cx.fill();
    [-36, 38].forEach(function (d) { cx.fillStyle = '#0B1723'; cx.beginPath(); cx.arc(d, -3, 11.5, 0, 7); cx.fill(); cx.fillStyle = '#93A7BA'; cx.beginPath(); cx.arc(d, -3, 5, 0, 7); cx.fill(); });
    cx.restore();
  }
  function label(x, y, s, o) {
    cx.globalAlpha = o; cx.font = '700 ' + Math.round(mob ? 15 : 21 * U) + 'px ' + K.BODY; cx.textAlign = 'left';
    cx.fillStyle = '#D5F0A2'; cx.fillText(s, x, y); cx.globalAlpha = 1;
  }

  /* ---------- 한 순간 그리기 ---------- */
  function render(t) {
    var k, p, q, e, r, g;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    /* 하늘 */
    g = cx.createLinearGradient(0, 0, 0, GY);
    g.addColorStop(0, '#071422'); g.addColorStop(0.55, '#0F2A43'); g.addColorStop(1, '#2C5474');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    g = cx.createRadialGradient(W * 0.72, GY, 0, W * 0.72, GY, W * 0.55); g.addColorStop(0, 'rgba(236,190,128,.26)'); g.addColorStop(1, 'rgba(236,190,128,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, GY);

    var gather = eio(seg(t, 11.5, 13.4)) * (1 - eio(seg(t, 16.6, 18))), dimP = 1 - 0.72 * gather, ns = mob ? 26 : 46;
    /* 굵은 연기 */
    for (k = 0; k < ns; k++) {
      var s = k % 3 === 2 ? 1 : 0, u = mod(k / ns + t / 24 + rnd(k) * 0.05, 1), a = axis(s, u, t);
      r = spread(u) * 1.15 + 9 * U;
      cx.globalAlpha = 0.62 * Math.min(1, u * 14) * Math.pow(1 - u, 0.8) * dimP;
      cx.drawImage(SPR.smoke, a[0] - r, a[1] + (rnd(k * 3) - 0.5) * r * 0.5 - r, r * 2, r * 2);
    }
    cx.globalAlpha = 1;
    cx.drawImage(city, 0, 0, W, H);

    /* 측정 장비 위치 */
    var mp = eio(seg(t, 0.9, 5.4)), back = eio(seg(t, 15.8, 17.9)), prog = mp * (1 - back);
    var droneX = lerp(stacks[0][0] + 20 * U, W * (mob ? 0.86 : 0.93), prog);
    var da = axis(0, Math.max((droneX - stacks[0][0]) / (W - stacks[0][0] + 160), 0), t);
    var droneY = da[1] + Math.sin(t * 1.5) * 7 - 4 + (mob ? 16 : 34 * U) * Math.sin(prog * 9);
    var vanX = lerp(mob ? -60 : W * 0.3, W * (mob ? 0.6 : 0.8), eio(seg(t, 0.2, 6.2))) + back * W * 0.6;
    var front = lerp(stacks[0][0] - 60, W + 90, mp), colorOn = 1 - seg(t, 16.4, 17.8);

    /* 입자 */
    cx.globalCompositeOperation = 'lighter';
    var nl = LAT.length, lat = [];
    if (gather > 0) for (k = 0; k < nl; k++) lat.push(latP(k, t));
    for (k = 0; k < N; k++) {
      p = PT[k]; q = plume(p, t);
      var x = q[0], y = q[1], al = Math.min(1, q[2] * 12) * Math.pow(1 - q[2] * 0.8, 0.9), sz = (mob ? 5.4 : 8.4) * p.z * (0.8 + 0.5 * q[2]);
      var sp = SPR.air, c = Math.exp(-p.g * p.g * 5) * Math.exp(-q[2] * 1.15), on = seg(front - x, 0, 90) * colorOn;
      if (on > 0) sp = c > 0.6 ? SPR.high : c > 0.33 ? SPR.mid : SPR.low;
      if (k < nl && gather > 0) {
        var ge = eio(seg(gather * 1.35 - rnd(k * 37) * 0.35, 0, 1)), lp = lat[k];
        x = lerp(x, lp[0], ge); y = lerp(y, lp[1], ge) - Math.sin(ge * Math.PI) * 40 * U * (rnd(k) - 0.3);
        sz = lerp(sz, (mob ? 9 : 17) * lp[2] * Math.max(U, 1), ge); al = lerp(al, 1, ge);
        if (ge > 0.5) sp = LAT[k][2] ? SPR.low : SPR.sky;
      } else al *= dimP;
      cx.globalAlpha = Math.min(1, al * (0.62 + 0.38 * on));
      cx.drawImage(sp, x - sz, y - sz, sz * 2, sz * 2);
      if (on > 0 && on < 1 && p.z > 0.8) { cx.globalAlpha = (1 - on) * 0.8; cx.drawImage(sp, x - sz * 2, y - sz * 2, sz * 4, sz * 4); }
    }
    /* 격자 결합선 */
    cx.globalAlpha = 1;
    if (gather > 0.7) {
      cx.strokeStyle = 'rgba(178,220,240,' + (0.5 * seg(gather, 0.72, 1)).toFixed(3) + ')'; cx.lineWidth = mob ? 1 : 1.6;
      cx.beginPath();
      for (k = 0; k < EDGE.length; k++) { var a1 = lat[EDGE[k][0]], b1 = lat[EDGE[k][1]]; cx.moveTo(a1[0], a1[1]); cx.lineTo(b1[0], b1[1]); }
      cx.stroke();
    }
    cx.globalCompositeOperation = 'source-over';

    /* 2막: 배출원까지 거슬러 오르는 선 */
    var tv = seg(t, 6.2, 6.5) * (1 - seg(t, 10.9, 11.6));
    if (tv > 0) {
      var u1 = (W * (mob ? 1 : 0.95) - stacks[0][0]) / (W - stacks[0][0] + 160);
      var lg = cx.createLinearGradient(stacks[0][0], 0, W, 0);
      lg.addColorStop(0, 'rgba(196,236,130,' + tv.toFixed(3) + ')'); lg.addColorStop(1, 'rgba(196,236,130,' + (0.1 * tv).toFixed(3) + ')');
      cx.strokeStyle = lg; cx.lineCap = 'round';
      for (k = 0; k < 5; k++) {
        e = eio(seg(t, 6.3 + k * 0.22, 8.5 + k * 0.22));
        var u0 = lerp(u1, 0.002, e), off = (k - 2) * 0.32, ax, yy;
        cx.beginPath();
        for (var n = 0; n <= 60; n++) { var uu = lerp(u1, u0, n / 60); ax = axis(0, uu, t); yy = ax[1] + off * spread(uu); if (n) cx.lineTo(ax[0], yy); else cx.moveTo(ax[0], yy); }
        cx.lineWidth = (k === 2 ? 3.4 : 1.7) * (mob ? 0.8 : U); cx.stroke();
        if (e > 0 && e < 1) { cx.globalCompositeOperation = 'lighter'; cx.drawImage(SPR.low, ax[0] - 22, yy - 22, 44, 44); cx.globalCompositeOperation = 'source-over'; }
      }
      e = seg(t, 8.4, 9.1) * tv;
      if (e > 0) {
        r = 130 * U; cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.42 * e * (0.85 + 0.15 * Math.sin(t * 4));
        cx.drawImage(SPR.low, stacks[0][0] - r, stacks[0][1] - r, r * 2, r * 2); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
        label(stacks[0][0] + (mob ? 13 : 22 * U), stacks[0][1] + (mob ? 32 : 44 * U), '배출원', e);
      }
    }
    /* 차량·드론 */
    drawVan(vanX, GY + (mob ? 15 : 24 * U), mob ? 0.55 : 0.92 * U);
    cx.globalAlpha = Math.min(1, 1 - seg(t, 11.3, 12) + seg(t, 17, 17.8));
    drawDrone(droneX, droneY, mob ? 0.62 : 1.05 * U, t);
    cx.globalAlpha = 1;

    /* 글이 놓이는 쪽(넓은 화면은 왼쪽, 휴대폰은 위쪽)을 차분하게 */
    if (mob) { g = cx.createLinearGradient(0, 0, 0, H * 0.72); g.addColorStop(0, 'rgba(7,20,34,.9)'); g.addColorStop(0.7, 'rgba(7,20,34,.5)'); }
    else { g = cx.createLinearGradient(0, 0, W * 0.6, 0); g.addColorStop(0, 'rgba(7,20,34,.82)'); g.addColorStop(0.6, 'rgba(7,20,34,.5)'); }
    g.addColorStop(1, 'rgba(7,20,34,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    setAct(t);
  }

  /* ---------- 아래 세 단계 글과 진행 막대 ---------- */
  var acts = [].slice.call(document.querySelectorAll('[data-hero-act]')), curAct = -1;
  function setAct(t) {
    var a = t < ACTS[1][0] ? 0 : t < ACTS[2][0] ? 1 : 2;
    acts.forEach(function (n, i) { n.style.setProperty('--p', i === a ? seg(t, ACTS[i][0], ACTS[i][1]).toFixed(3) : i < a ? 1 : 0); });
    if (a === curAct) return;
    curAct = a;
    acts.forEach(function (n, i) { if (i === a) n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current'); });
  }

  /* ---------- 조작부 ---------- */
  var ctrl = hero.querySelector('[data-hero-ctrl]') || root;
  var play = document.createElement('button');
  play.type = 'button'; play.className = 'hm-btn hm-play';
  if (reduced) play.hidden = true;
  ctrl.appendChild(play);
  var AUD = window.FEETAudio || null;
  var snd = AUD ? AUD.attach({ theme: 'hero', screen: root, ctrl: ctrl, btnClass: 'hm-btn' }) : null;
  var CUES = [[1.4, 'ping', 0], [2.8, 'ping', 3], [4.2, 'ping', 7], [6.2, 'whoosh'], [8.5, 'ping', 5], [11.5, 'whoosh'], [13.4, 'chime'], [16.6, 'whoosh']];
  var st = { t: reduced ? STILL : 0, playing: false, userPaused: false, inView: false, debug: false, raf: 0, last: 0 };

  function sync() {
    var want = !reduced && !st.debug && !st.userPaused && st.inView && !document.hidden;
    if (want && !st.playing) { st.playing = true; st.last = 0; st.raf = requestAnimationFrame(tick); }
    else if (!want && st.playing) { st.playing = false; cancelAnimationFrame(st.raf); }
    var showPause = st.playing || (!st.userPaused && !st.debug && !st.inView);
    play.innerHTML = showPause ? K.ICON_PAUSE : K.ICON_PLAY;
    play.setAttribute('aria-label', showPause ? '소개 모션 일시정지' : '소개 모션 재생');
    if (snd) snd.active(st.playing);
  }
  function tick(ts) {
    if (!st.playing) return;
    var dt = st.last ? Math.min(ts - st.last, 60) / 1000 : 0, prev = st.t;
    st.last = ts; st.t += dt;
    if (st.t >= TOTAL) st.t -= TOTAL;
    if (snd && dt > 0) snd.cues(prev, st.t, CUES, TOTAL);
    render(st.t);
    st.raf = requestAnimationFrame(tick);
  }
  play.addEventListener('click', function () {
    if (st.userPaused || st.debug) { st.userPaused = false; st.debug = false; } else st.userPaused = true;
    sync();
  });
  acts.forEach(function (n, i) {
    n.addEventListener('click', function () {
      st.t = reduced ? [5.2, STILL, 14.6][i] : ACTS[i][0] + 0.05;
      st.debug = false; st.userPaused = false; render(st.t); sync();
    });
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { st.inView = en[0].isIntersecting; sync(); }, { threshold: 0.15 }).observe(hero);
  else st.inView = true;
  document.addEventListener('visibilitychange', sync);
  function relayout() {
    var b = hero.getBoundingClientRect();
    if (Math.round(b.width) === W && Math.abs(Math.round(b.height) - H) < 2) return;
    layout(); render(st.t);
  }
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(hero); else window.addEventListener('resize', relayout);

  var m = /[?&]hero=([0-9.]+)/.exec(location.search);
  if (m) { st.debug = true; st.t = mod(parseFloat(m[1]) || 0, TOTAL); }
  layout(); render(st.t); sync();
  window.__hero = {
    total: TOTAL, state: st,
    seek: function (t) { st.debug = true; st.t = mod(t, TOTAL); render(st.t); sync(); },
    play: function () { st.debug = false; st.userPaused = false; sync(); }
  };
})();

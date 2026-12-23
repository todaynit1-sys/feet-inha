/* FEET Lab — 모션 무대 v2 (대표 과제 소개): 입체 산업단지 장면 5개
   순수 SVG + JS. 외부 라이브러리 없음. 자막은 HTML. assets/scene-kit.js 를 먼저 불러올 것.
   소리는 assets/motion-audio.js(있으면, 이 파일보다 먼저 불러옴)가 맡는다 — 기본 꺼짐, 합성음만.
   마크업: <section class="mstage" data-motion="platform"> … </section>
   디버그: 주소 뒤에 ?t=12.5 → 그 시각에서 멈춘 화면 (window.__mstage 로 조작) */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }

  var C = {
    bg: '#0F2337', panel: '#132B43', panelLine: '#2B4866', block: '#17324D',
    fill: '#1E3D5C', line: '#B8CCE0', dim: '#56718D', mute: '#9FB4CA',
    text: '#DCE7F2', green: '#6BA03A', greenL: '#8BC35A', sky: '#7CC4E8',
    orange: '#F2A33A', red: '#E5533C'
  };
  var S = window.FEETScene, SP = S.P;                 /* 입체 도구(assets/scene-kit.js) */
  var BODY = S.FONT, DISP = BODY;

  /* ---------- 도우미 ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function eo(p) { return 1 - Math.pow(1 - p, 3); }
  function eio(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function back(p) {
    if (p <= 0) return 0;
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function f2(v) { return Math.round(v * 100) / 100; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function mod(a, n) { return ((a % n) + n) % n; }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* 휴대폰은 세로 무대(1000×1200)로 짓고, 작은 글자를 키운다 */
  var MOB = false;
  try { MOB = window.matchMedia('(max-width: 767px)').matches; } catch (e2) { MOB = false; }
  var VW = MOB ? 1000 : 1600, VH = MOB ? 1200 : 900;
  function tx(p, x, y, s, size, o) { return text(p, x, y, s, MOB && size < 60 ? Math.max(37, size * 1.1) : size, o); }
  function text(parent, x, y, s, size, o) {
    o = o || {};
    var n = el('text', {
      x: x, y: y, 'font-size': size, fill: o.fill || SP.text,
      'font-family': o.disp ? DISP : BODY, 'font-weight': o.w || 700,
      'text-anchor': o.anchor || 'start', 'letter-spacing': o.ls || '-0.02em'
    }, parent);
    n.textContent = s;
    return n;
  }
  function A(n, k, v) { if (k === 'r' && typeof v === 'number' && v < 0) v = 0; n.setAttribute(k, typeof v === 'number' ? f2(v) : v); }
  function O(n, v) { n.setAttribute('opacity', f2(clamp(v, 0, 1))); }
  function T(n, s) { n.setAttribute('transform', s); }
  function vis(n, on) { n.style.display = on ? '' : 'none'; }

  /* 폴리라인을 고르게 나눈 점 [x, y, 각도] */
  function samplePoly(pts, n) {
    var lens = [], tot = 0, i;
    for (i = 1; i < pts.length; i++) {
      var d = Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
      lens.push(d); tot += d;
    }
    var out = [];
    for (var k = 0; k <= n; k++) {
      var want = tot * k / n, s = 0;
      for (i = 0; i < lens.length; i++) {
        if (s + lens[i] >= want || i === lens.length - 1) {
          var p = lens[i] ? (want - s) / lens[i] : 0, a = pts[i], b = pts[i + 1];
          out.push([lerp(a[0], b[0], p), lerp(a[1], b[1], p), Math.atan2(b[1] - a[1], b[0] - a[0])]);
          break;
        }
        s += lens[i];
      }
    }
    return out;
  }
  function polyAt(samples, p) {
    var f = clamp(p, 0, 1) * (samples.length - 1), i = Math.floor(f), r = f - i;
    var a = samples[i], b = samples[Math.min(i + 1, samples.length - 1)];
    return [lerp(a[0], b[0], r), lerp(a[1], b[1], r), a[2]];
  }
  function bez(P, t) {
    var u = 1 - t;
    return [
      u * u * u * P[0] + 3 * u * u * t * P[2] + 3 * u * t * t * P[4] + t * t * t * P[6],
      u * u * u * P[1] + 3 * u * u * t * P[3] + 3 * u * t * t * P[5] + t * t * t * P[7]
    ];
  }
  function bezD(P) { return 'M' + P[0] + ' ' + P[1] + 'C' + P.slice(2).join(' '); }

  /* 작은 공장 (바닥 기준 0,0) */
  function factory(parent, fill, stroke, sw) {
    var g = el('g', {}, parent);
    el('rect', { x: -38, y: -98, width: 12, height: 54, fill: fill, stroke: stroke, 'stroke-width': sw }, g);
    el('path', { d: 'M-46 0V-46L-28-62V-46L-10-62V-46L8-62V-46L26-62V-46H46V0Z', fill: fill, stroke: stroke, 'stroke-width': sw, 'stroke-linejoin': 'round' }, g);
    el('rect', { x: -8, y: -22, width: 16, height: 22, fill: stroke, opacity: 0.45 }, g);
    return g;
  }

  /* =========================================================
     입체 산업단지 — 장면 1·2·4 가 같은 땅을 쓴다
     칸 6×4, 칸 사이는 도로. 한 칸 폭 LOT, 도로 폭 RD
     ========================================================= */
  var LOT = 3, RD = 1.3, STEP = LOT + RD;
  function lotAt(i) { return RD / 2 + i * STEP; }

  function softPuffs(parent, D, n, warm) {
    var a = [];
    for (var k = 0; k < n; k++) a.push(S.puff(parent, D, warm));
    return a;
  }
  /* 연기 줄기: 굴뚝 끝(x,y)에서 바람 방향으로 퍼진다 */
  function drawPuffs(list, l, x, y, o) {
    var life = o.life || 4, n = list.length;
    for (var k = 0; k < n; k++) {
      var a = mod(l + k * life / n, life) / life;
      A(list[k], 'cx', x + a * o.dx + Math.sin(a * 5 + k * 1.7) * o.r * 0.3);
      A(list[k], 'cy', y + o.dy * Math.pow(a, 0.7) + Math.cos(a * 4 + k) * o.r * 0.15);
      A(list[k], 'r', o.r * (0.35 + 1.5 * a));
      O(list[k], (o.op || 0.7) * Math.min(1, a * 8) * (1 - a));
    }
  }
  /* 바닥판 + 칸 */
  function groundSlab(g, V, nx, ny) {
    var W = nx * STEP + RD / 2 - RD / 2, D2 = ny * STEP;
    S.box(g, V, -RD / 2, -RD / 2, -0.7, W + RD, D2 + RD, 0.7, { top: SP.road, left: '#0B1A29', right: '#081420' });
    for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++) S.tile(g, V, lotAt(i), lotAt(j), LOT, LOT, { fill: SP.lot });
    /* 도로 중앙선 */
    var ln = el('g', { stroke: '#31506B', 'stroke-width': 1.6, 'stroke-dasharray': '9 9' }, g), a, b;
    for (i = 0; i <= nx; i++) { a = V.p(i * STEP, 0, 0); b = V.p(i * STEP, D2, 0); el('line', { x1: f2(a[0]), y1: f2(a[1]), x2: f2(b[0]), y2: f2(b[1]) }, ln); }
    for (j = 0; j <= ny; j++) { a = V.p(0, j * STEP, 0); b = V.p(W, j * STEP, 0); el('line', { x1: f2(a[0]), y1: f2(a[1]), x2: f2(b[0]), y2: f2(b[1]) }, ln); }
  }
  /* 칸 하나에 소규모 사업장 1~3동. kind 로 모양이 달라진다 */
  function smallLot(g, V, D, i, j, lit) {
    var x = lotAt(i), y = lotAt(j), q = rnd(i * 13 + j * 7), sd = Math.floor(q * 90);
    var o = { lit: lit, seed: sd, stack: 1.9 + q, stackR: 0.13 }, r;
    if (q < 0.36) {
      r = S.plant(g, V, D, x + 0.3, y + 0.35, 2.4, 2.2, 1, o);
      return r.stack.top;
    }
    if (q < 0.7) {
      r = S.plant(g, V, D, x + 0.2, y + 0.25, 1.5, 1.2, 0.8, { teeth: 2, lit: lit, seed: sd + 1, stack: 1.8, stackR: 0.12, nL: 3, nR: 2 });
      S.box(g, V, x + 1.95, y + 0.3, 0, 0.8, 1.2, 0.7 + q * 0.6);
      S.windows(g, V, x + 1.95, y + 0.3, 0.3, 0.8, 1.2, 'R', 3, 0.2, function (n) { return lit && (n + sd) % 2 === 0; });
      S.plant(g, V, D, x + 0.3, y + 1.75, 2.3, 0.95, 0.65, { teeth: 3, lit: lit, seed: sd + 2, nL: 5, nR: 2 });
      return r.stack.top;
    }
    S.box(g, V, x + 0.3, y + 0.3, 0, 1.2, 1.1, 1.5);
    S.windows(g, V, x + 0.3, y + 0.3, 0.95, 1.2, 1.1, 'L', 3, 0.22, function (n) { return lit && (n + sd) % 2 === 0; });
    S.windows(g, V, x + 0.3, y + 0.3, 0.45, 1.2, 1.1, 'R', 3, 0.22, function (n) { return lit && (n + sd) % 3 === 0; });
    S.cyl(g, V, D, x + 2.2, y + 0.75, 0, 0.4, 0.95, { top: '#6C859C' });
    r = S.plant(g, V, D, x + 0.3, y + 1.7, 2.4, 1, 0.75, { teeth: 3, lit: lit, seed: sd, stack: 1.7, stackR: 0.12, nL: 5, nR: 2 });
    return r.stack.top;
  }

  /* =========================================================
     장면 1 — 감시 사각지대: 큰 굴뚝 하나와 수많은 소규모 사업장
     ========================================================= */
  function sceneBlind(g, D) {
    var V = MOB ? S.view(505, 262, 23) : S.view(965, 296, 25), nx = 5, ny = 5, i, j, k;
    groundSlab(g, V, nx, ny);
    /* 소규모 사업장 구역에 깔리는 빛 */
    var zoneA = S.tile(g, V, STEP * 0 + 0.1, STEP * 1.0, STEP * nx - 0.2, STEP * 4 - 0.1, { fill: SP.amber, opacity: 0 });
    var zoneB = S.tile(g, V, STEP * 2 + 0.1, 0.1, STEP * 3 - 0.2, STEP - 0.1, { fill: SP.amber, opacity: 0 });
    var lots = [], order = [];
    for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) order.push([i, j]);
    order.sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]) || a[0] - b[0]; });
    var big, bigG, tms, bigTop, smoke;
    order.forEach(function (c) {
      i = c[0]; j = c[1];
      if (j === 0 && i < 2) {
        if (i === 1) return;
        /* 대형 사업장: 두 칸 */
        bigG = el('g', {}, g);
        S.tile(bigG, V, lotAt(0), lotAt(0), STEP + LOT, LOT, { fill: '#1F3B55' });
        smoke = softPuffs(el('g', {}, bigG), D, 16);
        big = S.cyl(bigG, V, D, 1.7, 1.55, 0, 0.44, 8.6, { r2: 0.3, hole: true });
        var a0 = V.p(1.7, 1.55, 6.4);
        [7.9, 7.2].forEach(function (z) { var q = V.p(1.7, 1.55, z); el('path', { d: 'M' + f2(q[0] - 11.6) + ' ' + f2(q[1]) + 'A11.6 6.6 0 0 0 ' + f2(q[0] + 11.6) + ' ' + f2(q[1]) + 'v9A11.6 6.6 0 0 1 ' + f2(q[0] - 11.6) + ' ' + f2(q[1] + 9) + 'Z', fill: '#C8553F' }, bigG); });
        tms = { pool: el('circle', { cx: f2(a0[0]), cy: f2(a0[1]), r: 86, fill: D.poolGreen }, bigG), box: el('rect', { x: f2(a0[0] + 6), y: f2(a0[1] - 13), width: 17, height: 24, rx: 3, fill: SP.green }, bigG), at: a0 };
        S.box(bigG, V, 2.9, 0.9, 0, 3.6, 1.1, 2.5);
        S.windows(bigG, V, 2.9, 0.9, 1.6, 3.6, 1.1, 'L', 9, 0.4, function (n) { return n % 4 !== 2; });
        S.windows(bigG, V, 2.9, 0.9, 0.7, 3.6, 1.1, 'L', 9, 0.4, function (n) { return n % 3 !== 1; });
        S.windows(bigG, V, 2.9, 0.9, 1.1, 3.6, 1.1, 'R', 3, 0.5, function () { return true; });
        S.plant(bigG, V, D, 2.5, 2.1, 4.4, 1.2, 1.1, { teeth: 5, lit: true, seed: 4, nL: 8, nR: 3 });
        bigTop = big.top;
        return;
      }
      var lg = el('g', {}, g), top = smallLot(lg, V, D, i, j, true);
      lots.push({ g: lg, top: top, d: 1.2 + (i + j) * 0.17, ph: rnd(i * 5 + j * 11) * 3, p: S.puff(lg, D), p2: S.puff(lg, D) });
    });
    /* 이름표 */
    var lab = el('g', {}, g);
    var lx = tms.at[0], ly = tms.at[1];
    el('path', { d: 'M' + f2(lx - 16) + ' ' + f2(ly) + 'H' + f2(lx - 96), stroke: SP.green, 'stroke-width': 2.5, fill: 'none' }, lab);
    tx(lab, lx - 112, ly - 8, '굴뚝 자동측정기기', 32, { anchor: 'end', w: 600 });
    tx(lab, lx - 112, ly + 32, '실시간 측정', 28, { anchor: 'end', fill: SP.green, w: 600 });

    var numG = el('g', {}, g);
    var num = tx(numG, MOB ? 54 : 84, MOB ? 986 : 640, '0%', 134, { w: 700, ls: '-0.045em' });
    var numS = tx(numG, MOB ? 336 : 366, MOB ? 986 : 640, '이상', 40, { w: 600 });
    tx(numG, MOB ? 60 : 90, MOB ? 1054 : 704, '전체 배출원 가운데', 34, { fill: SP.sub, w: 500 });
    tx(numG, MOB ? 60 : 90, MOB ? 1106 : 752, '소규모 사업장이 차지하는 비율', 34, { fill: SP.sub, w: 500 });
    var gap = el('g', {}, g), ga = V.p(STEP * 5, STEP * 2.4, 0);
    tx(gap, MOB ? 950 : ga[0] + 40, MOB ? 800 : ga[1] + 40, '감시 사각지대', 40, { fill: SP.amber, w: 700, anchor: MOB ? 'end' : 'start' });
    void numS;

    return function (l) {
      var k2, e;
      drawPuffs(smoke, l, bigTop[0], bigTop[1], { dx: 420, dy: -80, r: 40, life: 6, op: 1 });
      e = eo(seg(l, 0.6, 1.4));
      O(lab, e); T(lab, 'translate(' + f2(-20 * (1 - e)) + ',0)');
      O(tms.pool, e * (0.7 + 0.3 * Math.sin(l * 3)));
      for (k2 = 0; k2 < lots.length; k2++) {
        var L = lots[k2], p = eo(seg(l, L.d, L.d + 0.9));
        O(L.g, 0.3 + 0.7 * p);
        var a = mod(l * 0.55 + L.ph, 1.6) / 1.6, b = mod(a + 0.5, 1);
        A(L.p, 'cx', L.top[0] + a * 34); A(L.p, 'cy', L.top[1] - a * 26); A(L.p, 'r', 5 + a * 17); O(L.p, 0.5 * p * Math.min(1, a * 6) * (1 - a));
        A(L.p2, 'cx', L.top[0] + b * 34); A(L.p2, 'cy', L.top[1] - b * 26); A(L.p2, 'r', 5 + b * 17); O(L.p2, 0.5 * p * Math.min(1, b * 6) * (1 - b));
      }
      e = eo(seg(l, 1.6, 2.3));
      O(numG, e); T(numG, 'translate(0,' + f2(20 * (1 - e)) + ')');
      num.textContent = Math.round(92 * eo(seg(l, 1.7, 3.6))) + '%';
      e = eio(seg(l, 3.4, 4.5));
      O(zoneA, 0.24 * e); O(zoneB, 0.24 * e);
      e = eo(seg(l, 3.9, 4.6)); O(gap, e);
    };
  }

  /* =========================================================
     장면 2 — 이동 측정: 달린 길을 따라 농도 벽이 솟는다
     ========================================================= */
  function sceneDrive(g, D) {
    var V = S.view(MOB ? 500 : 560, MOB ? 130 : 150, MOB ? 29 : 34), nx = 4, ny = 4, i, j, k;
    groundSlab(g, V, nx, ny);
    /* 경로(도로 중심선 좌표): 뒤 → 앞으로 한 바퀴 */
    var R = [[0, 4], [0, 1], [2, 1], [2, 3], [4, 3], [4, 4]].map(function (q) { return [q[0] * STEP, q[1] * STEP]; });
    var SS = samplePoly(R, 84), N = 84;
    function conc(x, y) {
      var a = Math.pow(x - STEP * 2, 2) + Math.pow(y - STEP * 2.1, 2), b = Math.pow(x - STEP * 0.1, 2) + Math.pow(y - STEP * 2.6, 2);
      return 0.12 + 0.86 * Math.exp(-a / 14) + 0.42 * Math.exp(-b / 7);
    }
    /* 건물과 벽을 깊이 순으로 함께 그린다 */
    var items = [], walls = [], dep;
    for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) items.push({ d: (i + j + 1) * STEP, t: 'l', i: i, j: j });
    for (k = 0; k < N; k++) {
      var p0 = SS[k], p1 = SS[k + 1];
      dep = (p0[0] + p0[1] + p1[0] + p1[1]) / 2;
      items.push({ d: dep, t: 'w', a: p0, b: p1, k: k });
    }
    items.sort(function (a, b) { return a.d - b.d; });
    items.forEach(function (it) {
      if (it.t === 'l') { smallLot(el('g', { opacity: 0.8 }, g), V, D, it.i, it.j, false); return; }
      var v = conc((it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2);
      var va = conc(it.a[0], it.a[1]), vb = conc(it.b[0], it.b[1]);
      walls[it.k] = {
        a: it.a, b: it.b, va: va, vb: vb,
        n: el('polygon', { fill: S.heat(v), opacity: 0 }, g),
        e: el('line', { stroke: S.mix(S.heat(v), '#ffffff', 0.35), 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0 }, g), on: -1
      };
    });
    /* 차량은 진행 방향별로 만들어 두고 바꿔 보인다. 벽보다 위 층(가려질 일이 거의 없다) */
    var V0 = S.view(0, 0, MOB ? 42 : 44), cars = {}, carG = el('g', {}, g);
    var pool = el('ellipse', { rx: 86, ry: 50, fill: D.poolGreen }, carG);
    ['y-', 'x+', 'y+'].forEach(function (d) { cars[d] = S.van(carG, V0, d).g; });

    /* 오른쪽: 측정값 */
    var pn = el('g', {}, g), X = MOB ? 60 : 1130, PY = MOB ? 580 : 0, GX = MOB ? 540 : 1130, GY = MOB ? 786 : 566;
    tx(pn, X, 206 + PY, '대기 중 입자 크기 분포', 32, { w: 600 });
    var area = el('path', { fill: 'url(#msarea)', opacity: 0.9 }, pn), line = el('path', { fill: 'none', stroke: SP.sky, 'stroke-width': 4, 'stroke-linejoin': 'round' }, pn);
    var ag = el('linearGradient', { id: 'msarea', x1: 0, y1: 0, x2: 0, y2: 1 }, D.node);
    el('stop', { offset: 0, 'stop-color': SP.sky, 'stop-opacity': 0.55 }, ag); el('stop', { offset: 1, 'stop-color': SP.sky, 'stop-opacity': 0.04 }, ag);
    el('line', { x1: X, y1: 432 + PY, x2: X + 384, y2: 432 + PY, stroke: SP.hair, 'stroke-width': 2 }, pn);
    [['0.01', 0], ['0.1', 128], ['1', 256], ['10 ㎛', 384]].forEach(function (q, n) { tx(pn, X + q[1], (MOB ? 480 : 470) + PY, q[0], 26, { fill: SP.sub, w: 500, anchor: n === 0 ? 'start' : n === 3 ? 'end' : 'middle' }); });
    var gasT = tx(pn, GX, GY, '가스 15종 이상 동시 측정', 32, { w: 600 });
    var gases = ['벤젠', '톨루엔', '에틸벤젠', '자일렌', '이산화황', '질소산화물', '오존', '이산화탄소'], gs = [];
    for (k = 0; k < gases.length; k++) {
      var gx = GX + (k % 2) * 200, gy = GY + (MOB ? 66 : 54) + Math.floor(k / 2) * (MOB ? 62 : 50), gg = el('g', {}, pn);
      el('circle', { cx: gx + 7, cy: gy - 9, r: 7, fill: D.sGreen }, gg);
      tx(gg, gx + 28, gy, gases[k], 28, { w: 500 });
      gs.push(gg);
    }
    /* 풍향 */
    void gasT;

    function place(p) {
      var q = polyAt(SS, p), a = V.p(q[0], q[1], 0), f = clamp(p, 0, 0.9999) * N, w = SS[Math.floor(f)];
      var dir = Math.abs(Math.cos(w[2])) > 0.5 ? 'x+' : Math.sin(w[2]) < 0 ? 'y-' : 'y+';
      T(carG, 'translate(' + f2(a[0]) + ',' + f2(a[1]) + ')');
      for (var d in cars) vis(cars[d], d === dir);
    }
    return function (l) {
      var k2, p = eio(seg(l, 0.3, 6.4)) * 0.5 + seg(l, 0.3, 6.4) * 0.5, now = p * N;
      place(p);
      O(pool, 0.7 + 0.3 * Math.sin(l * 5));
      for (k2 = 0; k2 < N; k2++) {
        var w = walls[k2], on = eo(clamp((now - k2 - 1) / 7, 0, 1));
        if (Math.abs(on - w.on) < 0.004) continue;
        w.on = on;
        var a0 = V.p(w.a[0], w.a[1], 0), b0 = V.p(w.b[0], w.b[1], 0), a1 = V.p(w.a[0], w.a[1], 4.4 * w.va * on), b1 = V.p(w.b[0], w.b[1], 4.4 * w.vb * on);
        w.n.setAttribute('points', [a0, b0, b1, a1].map(function (q) { return f2(q[0]) + ',' + f2(q[1]); }).join(' '));
        A(w.e, 'x1', a1[0]); A(w.e, 'y1', a1[1]); A(w.e, 'x2', b1[0]); A(w.e, 'y2', b1[1]);
        O(w.n, 0.52 * on); O(w.e, on);
      }
      /* 분포 곡선 */
      var pt = [], e = eo(seg(l, 0.8, 1.9));
      for (k2 = 0; k2 <= 48; k2++) {
        var u = k2 / 48, h = 0.52 * Math.exp(-Math.pow((u - 0.27) / 0.1, 2)) * (0.85 + 0.15 * Math.sin(l * 1.3)) + 0.86 * Math.exp(-Math.pow((u - 0.63) / 0.15, 2)) * (0.86 + 0.14 * Math.sin(l * 0.9 + 1));
        pt.push(f2(X + u * 384) + ' ' + f2(430 + PY - 178 * h * e));
      }
      A(line, 'd', 'M' + pt.join('L')); A(area, 'd', 'M' + X + ' ' + (430 + PY) + 'L' + pt.join('L') + 'L' + (X + 384) + ' ' + (430 + PY) + 'Z');
      O(pn, eo(seg(l, 0.5, 1.2)));
      for (k2 = 0; k2 < gs.length; k2++) { e = eo(seg(l, 1.8 + k2 * 0.22, 2.4 + k2 * 0.22)); O(gs[k2], 0.12 + 0.88 * e); }
    };
  }

  /* =========================================================
     장면 3 — 굴뚝 배출가스 측정: 굴뚝 단면과 입자 크기별 채취
     ========================================================= */
  function sceneStack(G, D) {
    var k, g = MOB ? el('g', { transform: 'translate(-72,0) scale(.86)' }, G) : G;   /* 좁은 화면: 그림은 위, 글은 아래 */
    D.lin('wall', [[0, '#24384B'], [0.3, '#8BA0B4'], [0.65, '#54697E'], [1, '#22364A']]);
    D.lin('hot', [[0, '#1A1512'], [0.5, '#4A2E1A'], [1, '#1A1512']]);
    D.lin('fadeV', [[0, SP.bg0, 1], [0.12, SP.bg0, 0], [0.88, SP.bg1, 0], [1, SP.bg1, 1]], { x2: 0, y2: 1 });
    D.lin('glass', [[0, '#DCE8F2', 0.3], [0.16, '#DCE8F2', 0.06], [0.8, '#DCE8F2', 0.04], [1, '#DCE8F2', 0.22]]);
    /* 굴뚝: 앞쪽 벽을 잘라 안이 보인다 */
    el('rect', { x: 120, y: -20, width: 380, height: 940, fill: D.stack }, g);
    el('rect', { x: 158, y: -20, width: 304, height: 940, fill: D.hot }, g);
    var hotG = el('g', {}, g), gas = [], puffs = softPuffs(hotG, D, 12, true);
    for (k = 0; k < 46; k++) {
      var big = rnd(k + 9);
      gas.push({ n: el('circle', { r: f2(3 + big * big * 13), fill: big > 0.62 ? D.sAmber : big > 0.3 ? D.sGrey : D.sBlack }, hotG), x: 186 + rnd(k + 1) * 248, ph: rnd(k + 5) * 960, sp: 120 + rnd(k + 11) * 90 });
    }
    el('rect', { x: 120, y: -20, width: 38, height: 940, fill: D.wall }, g);
    el('rect', { x: 462, y: -20, width: 38, height: 940, fill: D.wall }, g);
    el('rect', { x: 110, y: -20, width: 400, height: 940, fill: D.fadeV }, g);
    tx(g, 310, 850, '굴뚝 내부', 32, { anchor: 'middle', w: 600 });
    /* 채취관 */
    D.lin('pipe', [[0, '#5C7389'], [0.3, '#E2EAF1'], [1, '#4A6177']], { x2: 0, y2: 1 });
    var probe = el('g', {}, g);
    el('path', { d: 'M286 392L316 378V414L286 400Z', fill: '#C9D5E0' }, probe);
    el('rect', { x: 312, y: 378, width: 420, height: 36, fill: D.pipe }, probe);
    el('rect', { x: 470, y: 362, width: 56, height: 68, rx: 5, fill: D.pipe }, probe);
    var hose = el('path', { d: 'M732 396H800Q850 396 850 346V170Q850 120 900 120H1010Q1060 120 1060 160', fill: 'none', stroke: '#8197AB', 'stroke-width': 20, pathLength: 1, 'stroke-dasharray': '1 1' }, g);
    var hoseL = el('path', { d: 'M732 392H798Q844 392 844 344V168Q846 116 900 115H1010', fill: 'none', stroke: '#DCE6EF', 'stroke-width': 5, opacity: 0.6, pathLength: 1, 'stroke-dasharray': '1 1' }, g);
    var TP = [[290, 396], [732, 396], [800, 396], [838, 384], [850, 346], [850, 170], [862, 132], [900, 120], [1010, 120], [1048, 130], [1060, 170]];
    var TS = samplePoly(TP, 200), flow = [];
    for (k = 0; k < 16; k++) flow.push(el('circle', { r: f2(4 + rnd(k) * 6), fill: k % 3 ? D.sSky : D.sAmber }, g));
    /* 온도 */
    var th = el('g', {}, G), TX = MOB ? 54 : 556;
    var tv = tx(th, TX, MOB ? 990 : 632, '20', 150, { w: 700, ls: '-0.045em' });
    var tu = tx(th, 740, MOB ? 990 : 632, '℃', 64, { w: 600, fill: SP.amber });
    tx(th, TX + 6, MOB ? 1052 : 690, '고온 배출가스 직접 채취', 32, { fill: SP.sub, w: 500 });
    /* 입자 크기별 채취 장치: 금속 단 10개를 쌓은 원통 */
    var ICX = 1060, IY = 176, IH = 60, RX = 122, RY = 26, deps = [], drops = [], imp = el('g', {}, g);
    el('ellipse', { cx: ICX, cy: IY + IH * 10 + 34, rx: 190, ry: 40, fill: D.poolSky, opacity: 0.6 }, imp);
    for (k = 9; k >= 0; k--) {
      var y = IY + k * IH;
      el('path', { d: 'M' + (ICX - RX) + ' ' + y + 'V' + (y + IH) + 'A' + RX + ' ' + RY + ' 0 0 0 ' + (ICX + RX) + ' ' + (y + IH) + 'V' + y + 'Z', fill: '#0E2032' }, imp);
      el('ellipse', { cx: ICX, cy: y + IH, rx: RX, ry: RY, fill: '#243E57' }, imp);
      deps[k] = el('ellipse', { cx: ICX, cy: y + IH - 3, rx: 0, ry: 0, fill: S.mix(SP.sky, '#D9E3EC', 1 - k / 9), opacity: 0.95 }, imp);
    }
    for (k = 0; k < 40; k++) {
      var sg = k % 10;
      drops.push({ n: el('circle', { r: f2(Math.max(3, 12 - sg)), fill: sg < 4 ? D.sGrey : D.sSky }, imp), st: sg, ph: rnd(k + 21) * 1.3, jx: (rnd(k + 41) - 0.5) * 150 });
    }
    for (k = 0; k < 10; k++) {
      y = IY + k * IH;
      el('path', { d: 'M' + (ICX - RX - 6) + ' ' + (y + IH - 7) + 'A' + (RX + 6) + ' ' + RY + ' 0 0 0 ' + (ICX + RX + 6) + ' ' + (y + IH - 7) + 'v14A' + (RX + 6) + ' ' + RY + ' 0 0 1 ' + (ICX - RX - 6) + ' ' + (y + IH + 7) + 'Z', fill: D.metal }, imp);
    }
    el('path', { d: 'M' + (ICX - RX) + ' ' + IY + 'V' + (IY + IH * 10) + 'A' + RX + ' ' + RY + ' 0 0 0 ' + (ICX + RX) + ' ' + (IY + IH * 10) + 'V' + IY + 'Z', fill: D.glass }, imp);
    el('path', { d: 'M' + (ICX - RX - 6) + ' ' + (IY - 6) + 'A' + (RX + 6) + ' ' + RY + ' 0 0 0 ' + (ICX + RX + 6) + ' ' + (IY - 6) + 'v12A' + (RX + 6) + ' ' + RY + ' 0 0 1 ' + (ICX - RX - 6) + ' ' + (IY + 6) + 'Z', fill: D.metal }, imp);
    el('ellipse', { cx: ICX, cy: IY - 6, rx: RX + 6, ry: RY, fill: '#A9BAC9' }, imp);
    el('rect', { x: ICX - 14, y: IY - 28, width: 28, height: 26, fill: D.metal }, imp);
    var lb = el('g', MOB ? { display: 'none' } : {}, g);
    tx(lb, 1226, 242, '큰 입자', 32, { w: 600 });
    tx(lb, 1226, 776, '작은 입자', 32, { w: 600 });
    el('path', { d: 'M1234 270V728M1226 716L1234 730L1242 716', stroke: SP.dim, 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, lb);
    var an = el('g', {}, G), ans = [], AX = MOB ? 530 : 1286, AY = MOB ? 988 : 400;
    tx(an, AX - 2, AY, '10단 이상', 60, { w: 700, ls: '-0.03em' });
    tx(an, AX, MOB ? 1052 : 450, '입자 크기별로 나누어 채취', 28, { fill: SP.sub, w: 500 });
    ['블랙카본', '중금속', '결정구조'].forEach(function (s, n) { ans.push(tx(an, MOB ? AX + [0, 166, 296][n] : AX, MOB ? 1130 : 540 + n * 48, s, 32, { w: 600 })); });
    var anl = el('line', { x1: AX, y1: MOB ? 1080 : 490, x2: MOB ? 940 : 1530, y2: MOB ? 1080 : 490, stroke: SP.hair, 'stroke-width': 2 }, an);
    void anl; void tu;

    return function (l) {
      var k2, a, e;
      drawPuffs(puffs, l, 310, 940, { dx: 0, dy: -960, r: 90, life: 5, op: 0.3 });
      for (k2 = 0; k2 < gas.length; k2++) {
        var gp = gas[k2];
        a = mod(l * gp.sp + gp.ph, 960);
        A(gp.n, 'cx', gp.x + Math.sin(a / 70 + k2) * 14); A(gp.n, 'cy', 930 - a);
      }
      e = eo(seg(l, 0.3, 1.4));
      T(probe, 'translate(' + f2(460 * (1 - e)) + ',0)'); O(probe, seg(l, 0.3, 0.7));
      e = eio(seg(l, 1.1, 2.0));
      A(hose, 'stroke-dashoffset', 1 - e); A(hoseL, 'stroke-dashoffset', 1 - e); O(hose, e > 0.01 ? 1 : 0); O(hoseL, e > 0.01 ? 0.6 : 0);
      for (k2 = 0; k2 < flow.length; k2++) {
        a = mod(l * 0.3 + k2 / flow.length, 1);
        var fp = polyAt(TS, a);
        A(flow[k2], 'cx', fp[0]); A(flow[k2], 'cy', fp[1]);
        O(flow[k2], seg(l, 1.8, 2.2) * Math.min(1, a * 8, (1 - a) * 8));
      }
      O(th, eo(seg(l, 0.6, 1.2)));
      tv.textContent = Math.round(20 + 160 * eio(seg(l, 0.8, 3.0)));
      A(tu, 'x', TX + 10 + (tv.textContent.length) * 80);
      for (k2 = 0; k2 < 10; k2++) { e = eo(seg(l, 2.0 + k2 * 0.12, 5.4)); A(deps[k2], 'rx', (92 - k2 * 3) * e); A(deps[k2], 'ry', 15 * e); }
      for (k2 = 0; k2 < drops.length; k2++) {
        var d = drops[k2];
        a = mod(l - 1.9 + d.ph, 1.3) / 1.3;
        A(d.n, 'cx', ICX + d.jx * Math.sin(a * 1.6)); A(d.n, 'cy', lerp(IY, IY + d.st * IH + IH - 10, a * a));
        O(d.n, l < 1.9 ? 0 : Math.min(1, (1 - a) * 7, a * 8));
      }
      O(lb, seg(l, 2.2, 2.9));
      e = eo(seg(l, 2.6, 3.3)); O(an, e);
      for (k2 = 0; k2 < ans.length; k2++) O(ans[k2], eo(seg(l, 3.5 + k2 * 0.4, 4.1 + k2 * 0.4)));
    };
  }

  /* =========================================================
     장면 4 — 배출원 추적: 농도가 기둥으로 솟고 풍향을 거슬러 배출원으로
     ========================================================= */
  function sceneTrace(g, D) {
    var NC = 18, V = S.view(MOB ? 500 : 800, MOB ? 318 : 214, MOB ? 27 : 32), i, j, k;
    S.box(g, V, -0.6, -0.6, -0.8, NC + 1.2, NC + 1.2, 0.8, { top: '#122A3F', left: '#0B1A29', right: '#081420' });
    var SX = 4.2, SY = 13.6, WX = 0.72, WY = -0.69, cells = [];   /* 배출원과 바람 방향(바닥 좌표) */
    for (var s = 0; s <= (NC - 1) * 2; s++) for (i = 0; i < NC; i++) {
      j = s - i;
      if (j < 0 || j >= NC) continue;
      var dx = i + 0.5 - SX, dy = j + 0.5 - SY, al = dx * WX + dy * WY, cr = Math.abs(dx * WY - dy * WX), v = 0;
      if (al > -0.4) {
        var sp = 0.8 + 0.2 * Math.max(al, 0), aa = Math.max(al, 0) / 6.2, fa = aa * Math.exp(1 - aa);
        v = Math.exp(-cr * cr / (2 * sp * sp)) * Math.pow(fa, 1.4);
      }
      if (v < 0.05) { S.tile(g, V, i + 0.05, j + 0.05, 0.9, 0.9, { fill: S.mix('#1B3850', '#25506A', rnd(i * 31 + j)) }); continue; }
      var c = S.heat(v * 1.05), b = S.box(g, V, i + 0.05, j + 0.05, 0, 0.9, 0.9, 0.02, { top: S.mix(c, '#ffffff', 0.12), left: S.mix(c, SP.bg0, 0.32), right: S.mix(c, SP.bg0, 0.52) });
      cells.push({ b: b, v: v, al: al, h: -1 });
    }
    /* 배출원 공장(기둥이 없는 자리) */
    var fg = el('g', {}, g), fp0 = V.p(SX, SY, 0);
    var pool = el('ellipse', { cx: f2(fp0[0]), cy: f2(fp0[1]), rx: 170, ry: 98, fill: D.poolGreen }, fg);
    var pl = S.plant(fg, V, D, SX - 1.5, SY - 1.1, 2.6, 2.4, 1.2, { stack: 3.6, stackR: 0.2, lit: true, seed: 3 });
    var smoke = softPuffs(el('g', {}, g), D, 12);
    /* 거슬러 오르는 선: 공중의 곡선 */
    var pk = V.p(SX + WX * 6.2, SY + WY * 6.2, 6.6), tp = pl.stack.top;
    var P4 = [pk[0], pk[1], pk[0] - 60, pk[1] - 60, tp[0] + 90, tp[1] - 130, tp[0], tp[1] - 4];
    var tr = el('path', { d: bezD(P4), fill: 'none', stroke: '#FFFFFF', 'stroke-width': 5, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': '1 1' }, g);
    var runner = el('circle', { r: 11, fill: D.sWhite }, g);
    /* 글 */
    var l1 = el('g', {}, g);
    var LX = MOB ? 660 : 1140;
    tx(l1, LX, 214, '고농도 지점', 38, { w: 700 });
    el('path', { d: 'M' + (LX - 14) + ' 202H' + f2(pk[0] + 60) + 'L' + f2(pk[0] + 12) + ' ' + f2(pk[1] - 8), stroke: '#FFFFFF', 'stroke-width': 2, fill: 'none', opacity: 0.6 }, l1);
    var l2 = el('g', {}, g);
    tx(l2, MOB ? 54 : tp[0] - 150, MOB ? 214 : tp[1] - 70, '배출원', 46, { w: 700, fill: SP.green, anchor: MOB ? 'start' : 'end' });
    tx(l2, MOB ? 54 : tp[0] - 150, MOB ? 266 : tp[1] - 26, '풍향과 농도로 추적', 28, { w: 500, fill: SP.sub, anchor: MOB ? 'start' : 'end' });
    el('path', { d: 'M' + f2(MOB ? tp[0] - 70 : tp[0] - 134) + ' ' + f2(MOB ? 288 : tp[1] - 84) + 'L' + f2(tp[0] - 14) + ' ' + f2(tp[1] + 6), stroke: SP.green, 'stroke-width': 2.5, fill: 'none' }, l2);
    var src = el('g', {}, g), ss = [];
    tx(src, MOB ? 60 : 84, MOB ? 940 : 640, '함께 분석하는 자료', 28, { fill: SP.sub, w: 500 });
    ['이동 측정', '고정 측정', '센서', '기상 자료'].forEach(function (q, n) { ss.push(tx(src, MOB ? [60, 262, 464, 584][n] : 84, MOB ? 996 : 692 + n * 48, q, 34, { w: 600 })); });
    /* 바람: 바닥 위로 흐르는 가는 선 */
    var wind = [], wg = el('g', { fill: 'none', stroke: '#DCE8F2', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    for (k = 0; k < 9; k++) wind.push({ n: el('line', {}, wg), x: 1 + rnd(k + 2) * 11, y: 7 + rnd(k + 8) * 10, ph: rnd(k) * 6 });
    var wl = el('g', {}, g), wq = MOB ? [30, 1066] : V.p(NC + 0.6, NC * 0.55, 0), WG = MOB ? 24 : 0;
    tx(wl, wq[0] + 30, wq[1] + 30, '낮음', 26, { fill: SP.sub, w: 500 });
    D.lin('ht', [[0, S.heat(0)], [0.5, S.heat(0.5)], [1, S.heat(1)]]);
    el('rect', { x: f2(wq[0] + 92 + WG), y: f2(wq[1] + 12), width: 150, height: 14, fill: D.ht }, wl);
    tx(wl, wq[0] + 256 + WG * 1.5, wq[1] + 30, '높음', 26, { fill: SP.sub, w: 500 });
    tx(wl, MOB ? 464 : wq[0] + 30, wq[1] + (MOB ? 30 : 74), '오염물질 농도', 28, { w: 600 });

    return function (l) {
      var k2, e, a;
      for (k2 = 0; k2 < ss.length; k2++) O(ss[k2], eo(seg(l, 0.2 + k2 * 0.25, 0.8 + k2 * 0.25)));
      for (k2 = 0; k2 < cells.length; k2++) {
        var c = cells[k2], h = 6.4 * c.v * eo(seg(l, 0.9 + c.al * 0.07, 2.4 + c.al * 0.07)) * (1 + 0.03 * Math.sin(l * 1.8 + c.al)) + 0.03;
        if (Math.abs(h - c.h) > 0.02) { c.h = h; c.b.set(h); }
      }
      drawPuffs(smoke, l, tp[0], tp[1], { dx: 250, dy: -40, r: 24, life: 4.5, op: 0.6 });
      for (k2 = 0; k2 < wind.length; k2++) {
        var w = wind[k2]; a = mod(l * 0.35 + w.ph, 1);
        var q0 = V.p(w.x + WX * a * 7, w.y + WY * a * 7, 2.6), q1 = V.p(w.x + WX * (a * 7 + 1.5), w.y + WY * (a * 7 + 1.5), 2.6);
        A(w.n, 'x1', q0[0]); A(w.n, 'y1', q0[1]); A(w.n, 'x2', q1[0]); A(w.n, 'y2', q1[1]);
        O(w.n, 0.34 * Math.sin(Math.PI * a));
      }
      O(wl, eo(seg(l, 1.2, 1.8)));
      O(l1, eo(seg(l, 2.4, 3.0)));
      e = eio(seg(l, 3.1, 4.4));
      A(tr, 'stroke-dashoffset', 1 - e); O(tr, e > 0.005 ? 0.95 : 0);
      a = bez(P4, e); A(runner, 'cx', a[0]); A(runner, 'cy', a[1]); O(runner, seg(l, 3.0, 3.2) * (1 - seg(l, 4.6, 4.9)));
      e = eo(seg(l, 4.3, 5.0)); O(l2, e); O(pool, e);
    };
  }

  /* =========================================================
     장면 5 — 관리기관 연계: 측정·분석·시각화 세 층이 하나의 플랫폼으로
     ========================================================= */
  function sceneLink(g, D) {
    var OX = MOB ? 560 : 500, V = S.view(OX, 306, 40), k, i, layers = [], N = 8, zs = [-4.1, 0, 4.1];
    el('ellipse', { cx: OX, cy: 760, rx: 420, ry: 120, fill: D.poolSky, opacity: 0.5 }, g);
    var beams = el('g', { stroke: SP.green, 'stroke-width': 3, 'stroke-dasharray': '3 12', 'stroke-linecap': 'round' }, g);
    [[0.4, N - 0.4], [N - 0.4, N - 0.4], [N - 0.4, 0.4]].forEach(function (c) { var a = V.p(c[0], c[1], zs[0]), b = V.p(c[0], c[1], zs[2]); el('line', { x1: f2(a[0]), y1: f2(a[1]), x2: f2(b[0]), y2: f2(b[1]) }, beams); });
    function plate(z, c) { var q = el('g', {}, g); S.box(q, V, 0, 0, z - 0.3, N, N, 0.3, c); layers.push({ g: q, z: z }); return q; }
    /* 1층 측정: 도로와 차량, 사업장 */
    var a = plate(zs[0], { top: '#1C374F', left: '#10253A', right: '#0C1C2C' }), Va = S.view(V.p(0, 0, zs[0])[0], V.p(0, 0, zs[0])[1], 40);
    S.tile(a, Va, 0, 3.4, N, 1.4, { fill: SP.road });
    S.plant(a, Va, D, 1, 0.7, 2.2, 1.9, 0.9, { stack: 2, stackR: 0.13, lit: true, seed: 2 });
    S.plant(a, Va, D, 4.6, 0.8, 2.4, 1.7, 0.8, { lit: true, seed: 5 });
    var carO = el('g', {}, a); S.van(carO, S.view(0, 0, 40), 'x+');
    S.plant(a, Va, D, 0.9, 5.5, 2.6, 1.6, 0.8, { lit: true, seed: 1 }); S.plant(a, Va, D, 4.8, 5.4, 2.2, 1.8, 0.9, { stack: 1.9, stackR: 0.13, lit: true, seed: 7 });
    /* 2층 분석: 막대 기둥 */
    var b = plate(zs[1], { top: '#21425E', left: '#14304A', right: '#0F2438' }), Vb = S.view(V.p(0, 0, zs[1])[0], V.p(0, 0, zs[1])[1], 40), cols = [];
    for (k = 0; k < 3; k++) for (i = 0; i < 6; i++) {
      var cc = k === 1 ? SP.sky : '#8FA6BB';
      cols.push({ b: S.box(b, Vb, 0.9 + i * 1.1, 1.2 + k * 2.1, 0, 0.7, 0.9, 0.1, { top: S.mix(cc, '#ffffff', 0.2), left: S.mix(cc, SP.bg0, 0.3), right: S.mix(cc, SP.bg0, 0.5) }), h: 0.4 + 1.5 * rnd(k * 7 + i), ph: k + i });
    }
    /* 3층 시각화: 농도 지도 */
    var c3 = plate(zs[2], { top: '#27506E', left: '#183B57', right: '#122C43' }), Vc = S.view(V.p(0, 0, zs[2])[0], V.p(0, 0, zs[2])[1], 40), cells = [];
    for (i = 0; i < 9; i++) for (k = 0; k < 9; k++) {
      var v = Math.exp(-(Math.pow(i - 5.4, 2) + Math.pow(k - 3.4, 2)) / 6) + 0.45 * Math.exp(-(Math.pow(i - 1.6, 2) + Math.pow(k - 6, 2)) / 4);
      cells.push({ n: S.tile(c3, Vc, 0.4 + i * 0.8, 0.4 + k * 0.8, 0.74, 0.74, { fill: S.heat(v) }), v: v, d: i + k });
    }
    /* 층 이름 */
    var names = ['측정', '분석', '시각화'], nm = [];
    for (k = 0; k < 3; k++) { var q = V.p(0, N, zs[k]); nm.push(tx(g, q[0] - 26, q[1] + 6, names[k], 40, { w: 700, anchor: 'end' })); }
    /* 기관 */
    var orgs = ['국립환경과학원', '지방환경청', '지방자치단체'], oy = [250, 400, 550], ox = [190, 502, 806], links = [];
    for (k = 0; k < 3; k++) {
      var st = V.p(N, 3 + k * 0.7, zs[2]), PP = [st[0], st[1], st[0] + 130, st[1] - 10, 920, oy[k], 1040, oy[k]];
      if (MOB) { st = V.p(N, N, zs[0] - 0.3); PP = [st[0], st[1] + 8, st[0], st[1] + 90, ox[k], 850, ox[k], 926]; }
      var og = el('g', {}, g);
      tx(og, MOB ? ox[k] : 1074, MOB ? 984 : oy[k] + 15, orgs[k], MOB ? 36 : 44, { w: 600, anchor: MOB ? 'middle' : 'start' });
      var dots = [];
      var pa = el('path', { d: bezD(PP), fill: 'none', stroke: SP.green, 'stroke-width': 3, opacity: 0.7, pathLength: 1, 'stroke-dasharray': '1 1' }, g);
      for (i = 0; i < 3; i++) dots.push(el('circle', { r: 8, fill: D.sGreen }, g));
      links.push({ P: PP, p: pa, d: dots, g: og });
    }
    var ti = el('g', {}, g);
    el('line', { x1: MOB ? 60 : 1074, y1: MOB ? 1030 : 640, x2: MOB ? 940 : 1500, y2: MOB ? 1030 : 640, stroke: SP.hair, 'stroke-width': 2 }, ti);
    tx(ti, MOB ? 500 : 1074, MOB ? 1096 : 710, '고정·이동형 측정 플랫폼', 40, { w: 700, anchor: MOB ? 'middle' : 'start' });
    tx(ti, MOB ? 500 : 1074, MOB ? 1148 : 762, '2026–2030년 개발', 30, { w: 500, fill: SP.sub, anchor: MOB ? 'middle' : 'start' });

    return function (l) {
      var k2, e, j2, a2;
      for (k2 = 0; k2 < 3; k2++) {
        e = eo(seg(l, 0.1 + k2 * 0.5, 1.1 + k2 * 0.5));
        O(layers[k2].g, e); T(layers[k2].g, 'translate(0,' + f2(-90 * (1 - e) + 4 * Math.sin(l * 1.1 + k2)) + ')'); O(nm[k2], e);
      }
      O(beams, 0.7 * seg(l, 1.4, 2)); A(beams, 'stroke-dashoffset', l * 30);
      var cp = Va.p(1 + mod(l * 0.8, 6), 4.1, 0); T(carO, 'translate(' + f2(cp[0]) + ',' + f2(cp[1]) + ')');
      for (k2 = 0; k2 < cols.length; k2++) cols[k2].b.set(0.05 + cols[k2].h * eo(seg(l, 0.9 + k2 * 0.02, 1.8 + k2 * 0.02)) * (0.86 + 0.14 * Math.sin(l * 1.5 + cols[k2].ph)));
      for (k2 = 0; k2 < cells.length; k2++) O(cells[k2].n, eo(seg(l, 1.4 + cells[k2].d * 0.05, 1.9 + cells[k2].d * 0.05)) * (0.7 + 0.3 * cells[k2].v));
      for (k2 = 0; k2 < 3; k2++) {
        var L = links[k2], s = 2.1 + k2 * 0.25;
        e = eio(seg(l, s, s + 0.8)); A(L.p, 'stroke-dashoffset', 1 - e); O(L.p, e > 0.01 ? 0.7 : 0);
        O(L.g, eo(seg(l, s + 0.5, s + 1)));
        for (j2 = 0; j2 < 3; j2++) { a2 = mod(l * 0.4 + j2 / 3 + k2 * 0.13, 1); var bp = bez(L.P, a2); A(L.d[j2], 'cx', bp[0]); A(L.d[j2], 'cy', bp[1]); O(L.d[j2], seg(l, s + 0.8, s + 1.1) * Math.min(1, a2 * 6, (1 - a2) * 6)); }
      }
      O(ti, eo(seg(l, 3.2, 3.9)));
    };
  }

  /* ---------- 장면 목록 ---------- */
  /* sfx: [장면 안 시각(초), 효과음, 인자] — assets/motion-audio.js 가 타임라인에 맞춰 울린다 */
  var SCENES = [
    { title: '감시 사각지대', cap: '대형 사업장의 굴뚝은 실시간으로 측정하지만, 전체 배출원의 92% 이상인 소규모 사업장은 감시 사각지대에 있습니다.', dur: 6.5, cam: [800, 450, 1.05], build: sceneBlind,
      sfx: [[-0.35, 'whoosh'], [0.95, 'ping', 0], [1.7, 'count', 1.9], [3.9, 'ping', 5]] },
    { title: '이동 측정', cap: '측정 차량이 산업단지를 이동하며 대기 중 입자와 가스를 10초 간격으로 측정합니다.', dur: 7, cam: [620, 450, 1.05], build: sceneDrive,
      sfx: [[-0.35, 'whoosh'], [1.2, 'ping', 0], [3.0, 'ping', 3], [4.6, 'ping', 7]] },
    { title: '굴뚝 배출가스 측정', cap: '최고 180℃의 굴뚝 배출가스를 직접 채취하고, 입자를 크기별로 10단 이상 나누어 분석합니다.', dur: 6.5, cam: [420, 430, 1.05], build: sceneStack,
      sfx: [[-0.35, 'whoosh'], [0.8, 'count', 2.2], [3.6, 'ping', 5]] },
    { title: '배출원 추적', cap: '이동 측정, 고정 측정, 센서 자료를 기상 자료와 함께 분석해 오염물질을 배출한 곳을 추적합니다.', dur: 6.5, cam: [800, 450, 1.05], build: sceneTrace,
      sfx: [[-0.35, 'whoosh'], [1.0, 'ping', 0], [3.2, 'whoosh'], [4.4, 'ping', 7]] },
    { title: '관리기관 연계', cap: '측정, 분석, 시각화를 하나의 플랫폼에서 처리하고 결과를 관리기관에 실시간으로 제공합니다.', dur: 6, cam: [700, 450, 1.05], build: sceneLink,
      sfx: [[-0.35, 'whoosh'], [0.4, 'ping', 0], [0.9, 'ping', 3], [1.4, 'ping', 7], [3.4, 'ping', 12]] }
  ];
  var XF = 0.45, START = [], TOTAL = 0;
  for (var si = 0; si < SCENES.length; si++) { START.push(TOTAL); TOTAL += SCENES[si].dur; }
  var AUD = window.FEETAudio || null;
  var CUES = AUD ? AUD.flatten(SCENES, START, TOTAL) : [];

  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var ICON_RESTART = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M4 4v5h5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var uid = 0;

  /* ---------- 터치 조작: 탭 = 재생/일시정지, 좌우 스와이프 = 이전/다음 장면 ----------
     CSS 의 touch-action: pan-y 덕분에 세로 스크롤은 브라우저가 그대로 처리하고(pointercancel),
     가로 이동이 뚜렷할 때만 장면을 넘긴다. */
  function gestures(target, onTap, onSwipe) {
    var sx = 0, sy = 0, st = 0, pid = null;
    if (!window.PointerEvent) return;
    target.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; st = Date.now();
    });
    target.addEventListener('pointerup', function (e) {
      if (pid === null || e.pointerId !== pid) return;
      pid = null;
      var dx = e.clientX - sx, dy = e.clientY - sy, ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax >= 40 && ax > ay * 1.6) onSwipe(dx < 0 ? 1 : -1);
      else if (ax < 12 && ay < 12 && Date.now() - st < 600) onTap();
    });
    target.addEventListener('pointercancel', function () { pid = null; });
  }
  /* 장면 칩 줄이 가로로 넘칠 때, 지금 장면 칩을 가운데로(페이지는 움직이지 않음) */
  function chipIntoView(ol, b) {
    if (!ol || !b || ol.scrollWidth <= ol.clientWidth + 1) return;
    var or = ol.getBoundingClientRect(), br = b.getBoundingClientRect();
    var left = ol.scrollLeft + (br.left - or.left) - (or.width - br.width) / 2;
    if (ol.scrollTo) ol.scrollTo({ left: left, behavior: reduced ? 'auto' : 'smooth' });
    else ol.scrollLeft = left;
  }

  /* ---------- 무대 ---------- */
  function Stage(root) {
    var self = this;
    uid++;
    this.root = root;
    this.t = XF;
    this.cur = -1;
    this.playing = false;
    this.userPaused = false;
    this.inView = false;
    this.debug = false;
    this.raf = 0;
    this.last = 0;

    var fb = root.querySelector('.ms-fallback');
    if (fb) fb.hidden = true;
    root.className += ' ms-on' + (reduced ? ' ms-still' : '');

    /* 화면 */
    var screen = document.createElement('div');
    screen.className = 'ms-screen';
    screen.tabIndex = 0;
    screen.setAttribute('role', 'group');
    screen.setAttribute('aria-roledescription', '모션 그래픽');
    screen.setAttribute('aria-label', reduced
      ? '대표 과제 소개 그림. 아래 장면 버튼이나 좌우 화살표 키로 장면을 넘겨 볼 수 있습니다.'
      : '대표 과제 소개 모션 그래픽. 스페이스 키나 탭으로 재생과 일시정지, 좌우 화살표 키나 옆으로 밀어 장면 이동.');
    var svg = el('svg', { viewBox: '0 0 ' + VW + ' ' + VH, 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    screen.appendChild(svg);

    var D = S.defs(svg);
    el('rect', { width: VW, height: VH, fill: D.bg }, svg);
    if (MOB) root.classList.add('ms-tall');

    /* 자막 */
    var cap = document.createElement('div');
    cap.className = 'ms-cap';
    cap.innerHTML = '<p class="ms-title"><b></b><span></span></p><p class="ms-sub" aria-live="polite"></p>';
    this.capEl = cap;
    this.capNo = cap.querySelector('b');
    this.capTitle = cap.querySelector('.ms-title span');
    this.capSub = cap.querySelector('.ms-sub');

    /* 조작부 */
    var ctrl = document.createElement('div');
    ctrl.className = 'ms-ctrl';
    var play = document.createElement('button');
    play.type = 'button'; play.className = 'ms-btn ms-play';
    var chipsOl = document.createElement('ol');
    chipsOl.className = 'ms-chips';
    chipsOl.setAttribute('aria-label', '장면 목록');
    var restart = document.createElement('button');
    restart.type = 'button'; restart.className = 'ms-btn ms-restart';
    restart.setAttribute('aria-label', '처음부터 다시 보기');
    restart.innerHTML = ICON_RESTART;
    this.chips = []; this.bars = [];
    for (var i = 0; i < SCENES.length; i++) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ms-chip';
      b.setAttribute('aria-label', '장면 ' + (i + 1) + ', ' + SCENES[i].title + (reduced ? ' 보기' : '부터 보기'));
      b.innerHTML = '<span class="n">0' + (i + 1) + '</span><span class="t">' + SCENES[i].title + '</span><span class="bar" aria-hidden="true"><i></i></span>';
      (function (idx) { b.addEventListener('click', function () { self.go(idx); }); })(i);
      li.appendChild(b); chipsOl.appendChild(li);
      this.chips.push(b); this.bars.push(b.querySelector('.bar i'));
    }
    ctrl.appendChild(play); ctrl.appendChild(chipsOl); ctrl.appendChild(restart);
    if (reduced) { play.hidden = true; restart.hidden = true; }
    this.playBtn = play;
    /* 소리(기본 꺼짐) */
    this.snd = AUD ? AUD.attach({ theme: 'stage', screen: screen, ctrl: ctrl, btnClass: 'ms-btn' }) : null;

    root.insertBefore(ctrl, root.firstChild);
    root.insertBefore(cap, ctrl);
    root.insertBefore(screen, cap);

    /* 장면 짓기 */
    this.scenes = [];
    for (i = 0; i < SCENES.length; i++) {
      var sg = el('g', {}, svg), cam = el('g', {}, sg);
      this.scenes.push({ g: sg, cam: cam, upd: SCENES[i].build(cam, D), def: SCENES[i] });
    }

    play.addEventListener('click', function () {
      if (self.userPaused || self.debug) { self.userPaused = false; self.debug = false; }
      else self.userPaused = true;
      self.sync();
    });
    restart.addEventListener('click', function () {
      self.t = XF; self.userPaused = false; self.debug = false; self.render(); self.sync();
    });
    this.chipsOl = chipsOl;
    gestures(screen,
      function () { if (!reduced) play.click(); },
      function (dir) { self.go((self.cur + (dir > 0 ? 1 : SCENES.length - 1)) % SCENES.length); });
    root.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowLeft') {
        e.preventDefault();
        self.go((self.cur + (k === 'ArrowRight' ? 1 : SCENES.length - 1)) % SCENES.length);
      } else if ((k === ' ' || k === 'Spacebar' || k === 'Enter') && e.target === screen) {
        e.preventDefault();
        if (!reduced) play.click();
      } else if (k === 'Home' && e.target === screen) {
        e.preventDefault(); restart.click();
      }
    });

    /* 화면에 보일 때만 재생 */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        self.inView = en[0].isIntersecting;
        self.sync();
      }, { threshold: 0.3 }).observe(screen);
    } else {
      this.inView = true;
    }
    document.addEventListener('visibilitychange', function () { self.sync(); });

    /* 디버그 진입점: ?t=초 */
    var m = /[?&]t=([0-9.]+)/.exec(window.location.search);
    if (m) { this.debug = true; this.t = mod(parseFloat(m[1]) || 0, TOTAL); }

    if (reduced && !this.debug) this.t = this.stillTime(0);
    this.render();
    this.sync();
  }

  Stage.prototype.stillTime = function (i) { return START[i] + SCENES[i].dur - XF - 0.08; };

  Stage.prototype.go = function (i) {
    this.t = reduced ? this.stillTime(i) : START[i] + (i === 0 ? XF : 0.12);
    this.render();
    this.sync();
    if (reduced && this.snd) this.snd.sfx('whoosh');
  };

  Stage.prototype.sync = function () {
    var want = !reduced && !this.debug && !this.userPaused && this.inView && !document.hidden;
    if (want && !this.playing) {
      var self = this;
      this.playing = true; this.last = 0;
      this.raf = requestAnimationFrame(function (ts) { self.tick(ts); });
    } else if (!want && this.playing) {
      this.playing = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    var showPause = this.playing || (!this.userPaused && !this.debug && !this.inView);
    this.playBtn.innerHTML = showPause ? ICON_PAUSE : ICON_PLAY;
    this.playBtn.setAttribute('aria-label', showPause ? '일시정지' : '재생');
    this.root.className = this.root.className.replace(' ms-paused', '') + (showPause ? '' : ' ms-paused');
    this.root.classList.toggle('ms-held', this.userPaused && !this.debug);
    if (this.snd) this.snd.active(this.playing);
  };

  Stage.prototype.tick = function (ts) {
    if (!this.playing) return;
    var self = this;
    var dt = this.last ? Math.min(ts - this.last, 60) / 1000 : 0;
    this.last = ts;
    var prev = this.t;
    this.t += dt;
    if (this.t >= TOTAL) this.t -= TOTAL;
    if (this.snd && dt > 0) this.snd.cues(prev, this.t, CUES, TOTAL);
    this.render();
    this.raf = requestAnimationFrame(function (t2) { self.tick(t2); });
  };

  Stage.prototype.render = function () {
    var t = this.t, i;
    for (i = 0; i < this.scenes.length; i++) {
      var s = this.scenes[i], d = s.def.dur, l = t - START[i];
      if (l < -XF) l += TOTAL; else if (l > d + XF) l -= TOTAL;
      var o = eio(seg(l, -XF, XF)) * (1 - eio(seg(l, d - XF, d + XF)));
      if (o <= 0.001) { vis(s.g, false); continue; }
      vis(s.g, true);
      O(s.g, o);
      var cm = MOB ? [500, 600, s.def.cam[2]] : s.def.cam;
      var sc = 1 + (cm[2] - 1) * (1 - eio(seg(l, -XF, 1.8))) + 0.03 * eio(seg(l, d - XF, d + XF));
      var dx = -10 * seg(l, 0, d);
      T(s.cam, 'translate(' + f2(cm[0] + dx) + ' ' + cm[1] + ') scale(' + f2(sc * 1000) / 1000 + ') translate(' + (-cm[0]) + ' ' + (-cm[1]) + ')');
      s.upd(l);
    }
    var cur = 0;
    for (i = 0; i < START.length; i++) if (t >= START[i]) cur = i;
    for (i = 0; i < this.bars.length; i++) {
      var p = i < cur ? 1 : i > cur ? 0 : seg(t, START[i], START[i] + SCENES[i].dur);
      if (reduced) p = i === cur ? 1 : 0;
      this.bars[i].style.transform = 'scaleX(' + f2(p) + ')';
    }
    if (cur !== this.cur) this.setCap(cur);
  };

  Stage.prototype.setCap = function (i) {
    var self = this, first = this.cur < 0;
    this.cur = i;
    for (var k = 0; k < this.chips.length; k++) {
      if (k === i) this.chips[k].setAttribute('aria-current', 'step');
      else this.chips[k].removeAttribute('aria-current');
    }
    chipIntoView(this.chipsOl, this.chips[i]);
    function put() {
      self.capNo.textContent = '0' + (i + 1);
      self.capTitle.textContent = SCENES[i].title;
      self.capSub.textContent = SCENES[i].cap;
      self.capEl.className = 'ms-cap';
    }
    if (first || reduced) { put(); return; }
    this.capEl.className = 'ms-cap swap';
    clearTimeout(this.capT);
    this.capT = setTimeout(put, 200);
  };

  /* ---------- 다른 무대(assets/papers-motion.js)와 나눠 쓰는 도우미 ---------- */
  window.FEETMotionKit = {
    C: C, DISP: DISP, BODY: BODY, reduced: reduced,
    clamp: clamp, seg: seg, eo: eo, eio: eio, back: back, rnd: rnd, f2: f2, lerp: lerp, mod: mod,
    el: el, text: text, A: A, O: O, T: T, vis: vis,
    samplePoly: samplePoly, polyAt: polyAt, bez: bez, bezD: bezD,
    gestures: gestures, chipIntoView: chipIntoView, factory: factory,
    ICON_PAUSE: ICON_PAUSE, ICON_PLAY: ICON_PLAY, ICON_RESTART: ICON_RESTART
  };

  /* ---------- 시작 ---------- */
  var roots = document.querySelectorAll('[data-motion="platform"]'), list = [];
  for (var r = 0; r < roots.length; r++) {
    try { list.push(new Stage(roots[r])); } catch (err) { if (window.console) console.error(err); }
  }
  window.__mstage = {
    stages: list, total: TOTAL, starts: START,
    seek: function (t) { for (var q = 0; q < list.length; q++) { list[q].debug = true; list[q].t = mod(t, TOTAL); list[q].render(); list[q].sync(); } }
  };

  /* ---------- 스크롤에 따라 선 그리기: [data-draw] → --p (0–1) ---------- */
  var draws = document.querySelectorAll('[data-draw]');
  if (draws.length) {
    var dq = false;
    var drawUpd = function () {
      dq = false;
      var vh = window.innerHeight || 800;
      for (var q = 0; q < draws.length; q++) {
        var rc = draws[q].getBoundingClientRect();
        var p = reduced ? 1 : clamp((vh * 0.9 - rc.top) / (rc.height + vh * 0.4), 0, 1);
        draws[q].style.setProperty('--p', f2(p));
      }
    };
    window.addEventListener('scroll', function () {
      if (dq) return; dq = true; requestAnimationFrame(drawUpd);
    }, { passive: true });
    window.addEventListener('resize', drawUpd, { passive: true });
    drawUpd();
  }
})();

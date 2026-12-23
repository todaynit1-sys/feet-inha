/* FEET Lab — 논문 모션 플레이어 v3 (입체 장면. 논문마다 장면 수가 달라도 된다)
   scene-kit.js(FEETScene) → motion.js(FEETMotionKit) 다음에 불러올 것.
   소리: assets/motion-audio.js(있으면). 장면마다 sfx 큐 목록.
   마크업: <div class="pm-player" data-papers-motion> … (publications.html), 탭 id = paper-<key>
   논문: voc(5장면), bc(4장면), amp(4장면)
   디버그: ?paper=voc&t=12 → 그 논문, 그 시각에서 멈춘 화면. window.__pmotion.seek('amp', 8) */
(function () {
  'use strict';

  var K = window.FEETMotionKit, S = window.FEETScene;
  var root = document.querySelector('[data-papers-motion]');
  if (!K || !S || !root) return;

  var el = K.el, A = K.A, O = K.O, T = K.T, vis = K.vis, seg = K.seg, eo = K.eo, eio = K.eio,
    rnd = K.rnd, f2 = K.f2, lerp = K.lerp, mod = K.mod, clamp = K.clamp;
  var reduced = K.reduced, P = S.P, mix = S.mix;

  /* 그림은 1200×900 좌표로 그린다. 휴대폰은 세로 무대(1000×1200)에 장면마다 m: [배율, x, y] 로 옮겨 놓고 글자 자리만 따로 잡는다 */
  var MOB = false;
  try { MOB = window.matchMedia('(max-width: 767px)').matches; } catch (e) { MOB = false; }
  var W = 1200, H = 900, CX = 600, CY = 450, TAU = Math.PI * 2;
  var SW = MOB ? 1000 : W, SH = MOB ? 1200 : H, MZ = MOB ? [0.95, -70, 172] : [1, 0, 0]; /* MZ = 확대가 끝까지 들어갔을 때의 자리 */
  function pick2(wide, tall) { return MOB ? tall : wide; }
  var TEAL = '#63C7DC', SOFT = '#D3DEE8';
  var D; /* 그라데이션 모음: 플레이어가 svg 를 만든 뒤 채운다 */
  var ZOUT = 1.0; /* 장면 끝 확대에 걸리는 시간 */
  var MIN_STILL = ZOUT + 0.05; /* 장면 끝에서 이만큼 앞 = 완성 정지 화면 */

  /* ---------- 작은 도우미 ---------- */
  function txt(parent, x, y, s, size, o) {
    o = o || {};
    if (MOB && size < 60) size = Math.max(38, size);
    var n = el('text', {
      x: x, y: y, 'font-size': size, fill: o.fill || P.text, 'font-family': S.FONT,
      'font-weight': o.w || 600, 'text-anchor': o.anchor || 'start', 'letter-spacing': o.ls || '-0.02em'
    }, parent);
    n.textContent = s;
    return n;
  }
  /* 큰 숫자: 살짝 올라오며 나타난다 */
  function big(parent, x, y, size, o) {
    o = o || {};
    var t = txt(parent, x, y, '', size, { fill: o.fill, anchor: o.anchor, w: 700, ls: '-0.03em' });
    return { t: t, set: function (p, s) { var e = eo(p); O(t, e); T(t, 'translate(0,' + f2(22 * (1 - e)) + ')'); if (s != null) t.textContent = s; } };
  }
  function show(g, l, a, dur, dy) {
    var e = eo(seg(l, a, a + (dur || 0.6)));
    O(g, e);
    if (dy !== 0) T(g, 'translate(0,' + f2((dy || 14) * (1 - e)) + ')');
    return e;
  }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function smooth(p) { return p * p * (3 - 2 * p); }
  /* 카메라 상태 → 화면 좌표 */
  function scr(cam, x, y) { var m = cam.m; return [m[1] + m[0] * (cam.sx + (x - cam.fx) * cam.s) + (cam.dx || 0), m[2] + m[0] * (cam.sy + (y - cam.fy) * cam.s)]; }
  function grp(parent) { return el('g', {}, parent); }
  function rect(parent, x, y, w, h, fill, o) { var n = el('rect', { x: f2(x), y: f2(y), width: f2(w), height: f2(h), fill: fill }, parent); if (o != null) O(n, o); return n; }
  function circ(parent, x, y, r, fill) { return el('circle', { cx: f2(x), cy: f2(y), r: f2(r), fill: fill }, parent); }
  function ell(parent, x, y, rx, ry, fill) { return el('ellipse', { cx: f2(x), cy: f2(y), rx: f2(rx), ry: f2(ry), fill: fill }, parent); }
  /* 물체를 가리키는 얇은 지시선 */
  function lead(parent) { return el('path', { fill: 'none', stroke: SOFT, 'stroke-width': 2, opacity: 0.75 }, parent); }

  /* 초점이 흐린 먼지 몇 알 (배경 층) */
  function motes(parent, n, seed, op) {
    var list = [], g = el('g', { opacity: op || 0.32 }, parent);
    for (var k = 0; k < n; k++) list.push({
      n: el('circle', { r: f2(14 + rnd(seed + k * 3) * 34), fill: 'url(#pmsoft)' }, g),
      x: rnd(seed + k * 7) * (W + 200), y: rnd(seed + k * 11) * H, v: 5 + rnd(seed + k * 13) * 9, ph: rnd(seed + k * 17) * 6.28
    });
    return function (l) {
      for (var q = 0; q < list.length; q++) {
        var d = list[q];
        T(d.n, 'translate(' + f2(mod(d.x + l * d.v, W + 200) - 100) + ',' + f2(d.y + Math.sin(l * 0.5 + d.ph) * 10) + ')');
      }
    };
  }

  /* 이 파일에서만 쓰는 그라데이션 */
  function moreDefs() {
    var k;
    el('stop', { offset: 0, 'stop-color': '#BFD4E6', 'stop-opacity': 0.34 }, el('radialGradient', { id: 'pmsoft' }, D.node));
    el('stop', { offset: 1, 'stop-color': '#BFD4E6', 'stop-opacity': 0 }, D.node.lastChild);
    D.sphere('sTeal', TEAL);
    D.sphere('sTree', '#4E7F55');
    D.sphere('sMoon', '#D9DFE2');
    D.rad('shade', [[0, '#030910', 0.62], [0.6, '#030910', 0.34], [1, '#030910', 0]]);
    /* 유리구슬: 가운데는 비치고 가장자리는 밝다 */
    D.rad('glass', [[0, '#A9D2EC', 0.05], [0.62, '#A9D2EC', 0.1], [0.86, '#B9DDF3', 0.26], [0.97, '#E4F4FF', 0.62], [1, '#E4F4FF', 0.3]]);
    D.rad('glassWarm', [[0, P.amber, 0.34], [0.6, P.amber, 0.2], [0.9, '#FFD79A', 0.44], [1, '#FFE6BD', 0.6]]);
    D.rad('spec', [[0, '#ffffff', 0.95], [0.5, '#ffffff', 0.4], [1, '#ffffff', 0]]);
    D.rad('hot', [[0, '#FFC46B', 0.85], [0.4, P.amber, 0.42], [1, P.amber, 0]]);
    D.lin('beamIn', [[0, '#FFF3D6', 0], [0.5, '#FFF3D6', 0.4], [0.88, '#FFF3D6', 0.8], [1, '#FFF3D6', 0]]);
    D.lin('beamThru', [[0, '#FFF3D6', 0], [0.5, '#FFF3D6', 0.35], [1, '#FFF3D6', 0.55]]);
    D.lin('beamOut', [[0, '#FFF3D6', 0.55], [1, '#FFF3D6', 0]]);
    D.lin('beamDown', [[0, '#FFF3D6', 0], [0.4, '#FFF3D6', 0.4], [0.88, '#FFF3D6', 0.8], [1, '#FFF3D6', 0]], { x2: 0, y2: 1 });
    D.lin('beamDownThru', [[0, '#FFF3D6', 0], [0.4, '#FFF3D6', 0.35], [1, '#FFF3D6', 0.55]], { x2: 0, y2: 1 });
    D.lin('beamDownOut', [[0, '#FFF3D6', 0.55], [1, '#FFF3D6', 0]], { x2: 0, y2: 1 });
    /* 농도 커튼: 위 가장자리가 밝고 아래로 비친다 */
    D.curtain = [];
    for (k = 0; k < 12; k++) {
      var c = S.heat(k / 11);
      D.lin('cur' + k, [[0, mix(c, '#ffffff', 0.35), 0.95], [0.1, c, 0.8], [1, c, 0.2]], { x2: 0, y2: 1 });
      D.curtain.push(D['cur' + k]);
    }
    D.lin('scale', [[0, S.heat(0)], [0.5, S.heat(0.5)], [1, S.heat(1)]]);
  }

  /* 음영이 있는 불규칙 조각: 비스듬한 옆면과 윗면 */
  var FRAG = [[-1, -0.35], [-0.55, -0.92], [0.18, -0.78], [0.72, -0.95], [1, -0.2], [0.68, 0.42], [0.8, 0.8], [0.05, 0.74], [-0.6, 0.92], [-0.88, 0.3]];
  function fragD(s, rot) {
    var c = Math.cos(rot || 0), sn = Math.sin(rot || 0), d = '';
    for (var k = 0; k < FRAG.length; k++) {
      var x = FRAG[k][0] * s, y = FRAG[k][1] * s;
      d += (k ? 'L' : 'M') + f2(x * c - y * sn) + ' ' + f2(x * sn + y * c);
    }
    return d + 'Z';
  }
  function frag(parent, s, rot, c) {
    var g = grp(parent), cs = Math.cos(rot), sn = Math.sin(rot), o = [], q = [], n = FRAG.length, k;
    for (k = 0; k < n; k++) {
      var x = FRAG[k][0] * s, y = FRAG[k][1] * s, X = x * cs - y * sn, Y = x * sn + y * cs;
      o.push([X, Y]);
      q.push([X * 0.6 - s * 0.07, Y * 0.6 - s * 0.1]);
    }
    el('path', { d: fragD(s * 1.01, rot), fill: mix(c, '#07121d', 0.45) }, g);
    function P2(a) { return f2(a[0]) + ' ' + f2(a[1]); }
    for (k = 0; k < n; k++) {
      var a = o[k], b = o[(k + 1) % n], e = q[(k + 1) % n], f = q[k];
      var nx = b[1] - a[1], ny = a[0] - b[0], m = Math.sqrt(nx * nx + ny * ny) || 1, li = (nx * -0.5 + ny * -0.86) / m;
      el('path', { d: 'M' + P2(a) + 'L' + P2(b) + 'L' + P2(e) + 'L' + P2(f) + 'Z', fill: li > 0 ? mix(c, '#ffffff', 0.12 + li * 0.42) : mix(c, '#07121d', 0.2 - li * 0.5) }, g);
    }
    var d1 = '', d2 = '';
    for (k = 0; k < n; k++) d1 += (k ? 'L' : 'M') + P2(q[k]);
    el('path', { d: d1 + 'Z', fill: mix(c, '#ffffff', 0.18) }, g);
    for (k = 0; k < 5; k++) d2 += (k ? 'L' : 'M') + P2(q[k]);
    el('path', { d: d2 + 'Z', fill: '#ffffff', opacity: 0.16 }, g);
    return g;
  }
  /* 섬유: 어두운 몸통, 본색, 가는 반사광 */
  function fiber(parent, s, w, c, bend) {
    var g = grp(parent), d = 'M' + f2(-s) + ' ' + f2(s * 0.2) + 'C' + f2(-s * 0.4) + ' ' + f2(-s * bend) + ' ' + f2(s * 0.3) + ' ' + f2(s * bend) + ' ' + f2(s) + ' ' + f2(-s * 0.15);
    [[mix(c, '#07121d', 0.5), 1, 0], [c, 0.7, -0.1], [mix(c, '#ffffff', 0.6), 0.2, -0.22]].forEach(function (a) {
      el('path', { d: d, fill: 'none', stroke: a[0], 'stroke-width': f2(w * a[1]), 'stroke-linecap': 'round', transform: 'translate(0,' + f2(w * a[2]) + ')' }, g);
    });
    return g;
  }

  /* =========================================================
     논문 — VOC 배출원 추적 (Atmospheric Environment 369, 121807)
     화면의 지도·막대는 개념도: 단지 모양·경로·농도·막대 높이는 실제 측정값이 아니다.
     ========================================================= */
  var VS = 31, VV = S.view(600, 158, VS), VB = 5.4, VR = 2.2, VE = 0.7;
  /* 측정 경로(도로 중심선)와 개념상의 고농도 구간 세 곳 */
  var VROUTE = [[7.2, 21.6], [7.2, 7.2], [14.8, 7.2], [14.8, 14.8], [21.6, 14.8]];
  var VHOT = [[7.2, 17.4], [9.6, 7.2], [18.3, 14.8]];
  var VSAMP = K.samplePoly(VROUTE, 400);
  var VSEG = 88;
  function vConc(x, y) {
    var v = 0.1 + 0.05 * Math.sin(x * 1.7 + y * 0.9) + 0.03 * Math.cos(y * 2.3);
    for (var k = 0; k < 3; k++) {
      var dx = x - VHOT[k][0], dy = y - VHOT[k][1];
      v += (k === 1 ? 0.88 : 0.8) * Math.exp(-(dx * dx + dy * dy) / 3.4);
    }
    return clamp(v, 0, 1);
  }
  /* 건물 배치: 뒤쪽은 낮고 앞쪽이 높아야 도로가 가려지지 않는다. [종류, x, y, 폭, 깊이, 높이, 굴뚝] */
  var VT = [
    [['b', 0.4, 0.4, 2.1, 1.9, 0.5], ['b', 2.9, 0.4, 2.1, 1.9, 0.42], ['p', 0.4, 2.8, 2.1, 2.2, 0.6], ['p', 2.9, 2.8, 2.1, 2.2, 0.85, 2.5]],
    [['t', 0.9, 0.9, 0.36, 0.6], ['t', 2.1, 0.9, 0.36, 0.6], ['t', 3.3, 0.9, 0.36, 0.6], ['t', 4.5, 0.9, 0.36, 0.6], ['b', 0.4, 1.7, 1.5, 3.3, 0.55], ['p', 2.3, 1.7, 2.7, 1.5, 0.62], ['b', 2.3, 3.6, 2.7, 1.4, 1.1]],
    [['b', 0.4, 0.4, 1.35, 4.6, 0.5], ['b', 2.05, 0.4, 1.35, 4.6, 0.55], ['p', 3.7, 0.4, 1.35, 2.2, 0.45], ['b', 3.7, 3.0, 1.35, 2.0, 1.5]]
  ];
  (function () {
    var t = [];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) t.push([(i * 2 + j) % 3 === 1 ? 'p' : 'b', 0.38 + i * 1.6, 0.38 + j * 1.6, 1.36, 1.36, 0.4 + (i + j) * 0.14 + rnd(i * 5 + j) * 0.16, i === 2 && j === 1 ? 2 : 0]);
    VT.push(t);
  })();
  var TONES = [
    { top: '#5F84A5', left: '#3B5C7A', right: '#223F5A' }, { top: '#8199AD', left: '#526E86', right: '#30495F' },
    { top: '#4F7391', left: '#345470', right: '#1F3A53' }, { top: '#9AA9B2', left: '#667A89', right: '#3D5263' }
  ];
  /* 창문은 한 면에 path 하나로 묶는다 */
  function winRow(g, V, x, y, z, w, d, face, n, wh, color, op) {
    var len = face === 'L' ? w : d, st = len / n, m = st * 0.24, s = '';
    for (var i = 0; i < n; i++) {
      var a = i * st + m, b = (i + 1) * st - m;
      var q = face === 'L' ? [[x + a, y + d, z], [x + b, y + d, z], [x + b, y + d, z + wh], [x + a, y + d, z + wh]] : [[x + w, y + a, z], [x + w, y + b, z], [x + w, y + b, z + wh], [x + w, y + a, z + wh]];
      s += 'M' + q.map(function (r) { var p = V.p(r[0], r[1], r[2]); return f2(p[0]) + ' ' + f2(p[1]); }).join('L') + 'Z';
    }
    return el('path', { d: s, fill: color, opacity: op }, g);
  }
  function building(g, V, b, x, y, seed) {
    var c = TONES[Math.floor(rnd(seed) * 4)], w = b[3], d = b[4], h = b[5], lit = rnd(seed + 3) > 0.45;
    if (b[0] === 't') { S.cyl(g, V, D, x, y, 0, b[3], b[4], { fill: D.metal, top: '#C4D1DC' }); return; }
    if (b[0] === 'p') {
      S.plant(g, V, D, x, y, w, d, h, { c: c, win: false, teeth: w > 2 ? 3 : 2, stack: b[6] || 0, stackR: 0.13 });
    } else {
      S.box(g, V, x, y, 0, w, d, h, c);
      S.tile(g, V, x + 0.09, y + 0.09, w - 0.18, d - 0.18, { fill: mix(c.top, '#0A1826', 0.12) }, h);
      S.box(g, V, x + w * 0.2, y + d * 0.24, h, Math.min(w, d) * 0.3, Math.min(w, d) * 0.3, 0.14, TONES[3]);
      if (d > 3) S.box(g, V, x + w * 0.3, y + d * 0.68, h, 0.4, 0.4, 0.12, TONES[1]);
      if (b[6]) S.cyl(g, V, D, x + w * 0.7, y + d * 0.3, h, 0.12, b[6] - h, { hole: true });
    }
    var rows = h > 0.95 ? 2 : 1, r;
    for (r = 0; r < rows; r++) {
      var z = h * (rows === 2 ? 0.2 + r * 0.38 : 0.36), wh = rows === 2 ? h * 0.2 : h * 0.3;
      winRow(g, V, x, y, z, w, d, 'L', Math.max(2, Math.round(w * 1.8)), wh, lit ? P.lit : '#0E2132', lit ? 0.8 : 0.6);
      winRow(g, V, x, y, z, w, d, 'R', Math.max(2, Math.round(d * 1.8)), wh, lit && r === 0 ? P.lit : '#0E2132', lit && r === 0 ? 0.5 : 0.6);
    }
  }
  function tree(g, V, x, y, s) {
    var p = V.p(x, y, 0), r = V.s * 0.17 * (s || 1);
    ell(g, p[0] + r * 0.3, p[1], r, r * 0.45, '#071320');
    circ(g, p[0], p[1] - r * 0.7, r * 0.95, D.sTree); circ(g, p[0] - r * 0.1, p[1] - r * 1.55, r * 0.66, D.sTree);
  }
  function kind(i, j) { return (3 + i * 3 + j * 5 + i * j) % 4; }
  function parkSize(n) { return n * (VB + VR) - VR + VE * 2; }
  /* 산업단지 한 덩이(n×n 구역). o.curtain: 농도 커튼, o.van: 측정 차량 */
  function park(L, o) {
    var g = grp(L.mid), V = o.V || VV, n = o.n || 3, VN = parkSize(n), i, j, k, items = [], pt = VB + VR;
    var c = V.p(VN / 2, VN / 2, -0.9);
    ell(g, c[0], c[1] + 40, 640, 330, D.shade);
    S.box(g, V, 0, 0, -0.75, VN, VN, 0.75, { top: '#172E44', left: '#0F2133', right: '#0A1928' });
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) S.tile(g, V, VE + i * pt, VE + j * pt, VB, VB, { fill: '#27455F' });
    /* 차선 */
    var d = '';
    function dash(x0, y0, x1, y1) { var a = V.p(x0, y0), b = V.p(x1, y1); d += 'M' + f2(a[0]) + ' ' + f2(a[1]) + 'L' + f2(b[0]) + ' ' + f2(b[1]); }
    for (i = 1; i < n; i++) { var r = VE + i * pt - VR / 2; for (k = 0.5; k < VN - 0.6; k += 1.1) { dash(r, k, r, k + 0.5); dash(k, r, k + 0.5, r); } }
    el('path', { d: d, stroke: '#5B7690', 'stroke-width': 1.6, opacity: 0.75 }, g);
    var pools = grp(g);
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) (function (i, j) {
      VT[kind(i, j)].forEach(function (b, q) {
        var x = VE + i * pt + b[1], y = VE + j * pt + b[2], tk = b[0] === 't';
        items.push({ d: x + y + (tk ? 0 : (b[3] + b[4]) / 2), f: function (gg) { building(gg, V, b, x, y, i * 31 + j * 17 + q * 7 + 1); } });
      });
      [[0.14, 1.4], [0.14, 3.9], [5.26, 2.5], [2.6, 5.26], [5.26, 5.26]].forEach(function (a, q) {
        if (rnd(i * 9 + j * 4 + q) < 0.35) return;
        var x = VE + i * pt + a[0], y = VE + j * pt + a[1];
        items.push({ d: x + y, f: function (gg) { tree(gg, V, x, y, 0.9 + rnd(q + i) * 0.4); } });
      });
    })(i, j);
    /* 농도 커튼 조각 */
    var cur = [];
    if (o.curtain) for (k = 0; k < VSEG; k++) (function (k) {
      var a = K.polyAt(VSAMP, k / VSEG), b = K.polyAt(VSAMP, (k + 1) / VSEG), va = vConc(a[0], a[1]), vb = vConc(b[0], b[1]);
      var s = { u: k / VSEG, a: a, b: b, va: va, vb: vb, h: -1, n: null }, near = 9;
      VHOT.forEach(function (h) { near = Math.min(near, Math.sqrt(Math.pow(h[0] - a[0], 2) + Math.pow(h[1] - a[1], 2))); });
      s.hot = near < 2.6;
      cur.push(s);
      items.push({ d: (a[0] + a[1] + b[0] + b[1]) / 2, f: function (gg) { s.n = el('polygon', { fill: D.curtain[Math.round((va + vb) / 2 * 11)] }, gg); } });
    })(k);
    items.sort(function (a, b) { return a.d - b.d; });
    var world = grp(g);
    items.forEach(function (it) { it.n = grp(world); it.f(it.n); });
    function curH(v) { return 0.3 + 3.5 * v; }
    var van = null;
    if (o.van) {
      van = { g: grp(world), dirs: {}, now: '', at: -1 };
      ['x+', 'y+', 'y-'].forEach(function (q) { van.dirs[q] = S.van(van.g, S.view(0, 0, VS * 1.85), q).g; });
    }
    return {
      g: g, pools: pools,
      /* 커튼 높이: grow(조각) → 0–1 */
      curtain: function (grow) {
        for (var q = 0; q < cur.length; q++) {
          var s = cur[q], h = grow(s);
          if (Math.abs(h - s.h) < 0.002) continue;
          s.h = h;
          vis(s.n, h > 0.01);
          s.n.setAttribute('points', S.pts(V, [[s.a[0], s.a[1], curH(s.va) * h], [s.b[0], s.b[1], curH(s.vb) * h], [s.b[0], s.b[1], 0], [s.a[0], s.a[1], 0]]));
        }
      },
      /* 차량을 경로의 p(0–1) 자리에. 앞뒤 순서도 맞춘다 */
      drive: function (p) {
        var a = K.polyAt(VSAMP, p), q = V.p(a[0], a[1], 0), i2 = 0, dep = a[0] + a[1] + 0.9;
        var dir = Math.abs(Math.cos(a[2])) > 0.5 ? 'x+' : Math.sin(a[2]) > 0 ? 'y+' : 'y-';
        if (dir !== van.now) { van.now = dir; for (var z in van.dirs) vis(van.dirs[z], z === dir); }
        while (i2 < items.length && items[i2].d < dep) i2++;
        if (i2 !== van.at) { van.at = i2; world.insertBefore(van.g, i2 < items.length ? items[i2].n : null); }
        T(van.g, 'translate(' + f2(q[0]) + ',' + f2(q[1]) + ')');
        return q;
      }
    };
  }
  /* 굴뚝과 지붕에서 피어오르는 옅은 연기 */
  function plumes(parent, src, n, o) {
    var g = grp(parent), list = [];
    src.forEach(function (s, i) { for (var q = 0; q < n; q++) list.push({ n: S.puff(g, D, s[2]), x: s[0], y: s[1], ph: q / n + rnd(i * 3) * 0.4, sp: o.sp * (0.85 + rnd(i * 7) * 0.3) }); });
    return function (l, amt) {
      O(g, amt);
      for (var q = 0; q < list.length; q++) {
        var p = list[q], a = mod(l * p.sp + p.ph, 1);
        T(p.n, 'translate(' + f2(p.x + o.dx * a * a + Math.sin(a * 5 + q) * 4) + ',' + f2(p.y - o.dy * a) + ')');
        A(p.n, 'r', o.r0 + a * o.r1);
        O(p.n, Math.min(1, a * 8) * (1 - a) * o.a);
      }
    };
  }
  function parkSmoke(L, V, n) {
    var src = [], pt = VB + VR;
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) VT[kind(i, j)].forEach(function (b) {
      if (!b[6]) return;
      var x = VE + i * pt + b[1], y = VE + j * pt + b[2], pl = b[0] === 'p', p = V.p(x + b[3] * (pl ? 0.16 : 0.7), y + b[4] * (pl ? 0.2 : 0.3), b[6]);
      src.push([p[0], p[1], false]);
    });
    return plumes(L.front, src, 5, { sp: 0.2, dx: 80, dy: 95, r0: 4, r1: 30, a: 0.62 });
  }

  /* 1. 시설이 밀집한 산업단지 */
  function vcPark(L, hud) {
    var V = S.view(600, 158, VS * 22.2 / parkSize(4));
    park(L, { n: 4, V: V });
    var smoke = parkSmoke(L, V, 4);
    var num = big(hud, pick2(56, 48), pick2(156, 176), 116, {});
    var lab = grp(hud); txt(lab, pick2(62, 54), pick2(222, 246), '중소 제조시설', 38, { fill: P.sub });
    var ar = grp(hud);
    txt(ar, pick2(1140, 950), pick2(812, 1098), '15.4 km²', pick2(68, 76), { anchor: 'end', w: 700, ls: '-0.03em' });
    txt(ar, pick2(1140, 950), pick2(860, 1154), '산업단지 면적', 34, { anchor: 'end', fill: P.sub });
    return function (l) {
      smoke(l, 1);
      num.set(seg(l, 0.9, 1.5), '약 ' + comma(Math.round(9000 * (0.6 + 0.4 * eo(seg(l, 1.0, 2.5))) / 100) * 100) + '곳');
      show(lab, l, 1.3); show(ar, l, 2.4);
    };
  }
  /* 2. 차량 이동 측정 */
  function vDrive(l) { return smooth(seg(l, 0.35, 4.7)) * 0.995; }
  function vcDrive(L, hud) {
    var pk = park(L, { curtain: true, van: true });
    var num = big(hud, pick2(56, 48), pick2(156, 176), 116, {});
    var lab = grp(hud); txt(lab, pick2(62, 54), pick2(216, 240), '4초마다 농도 측정', 38, { fill: P.sub });
    var leg = el('g', {}, el('g', { transform: pick2('', 'translate(-8,276)') }, hud));
    el('rect', { x: 62, y: 806, width: 260, height: 14, rx: 7, fill: D.scale }, leg);
    txt(leg, 62, 862, '낮음', 32, { fill: P.sub }); txt(leg, 322, 862, '높음', 32, { anchor: 'end', fill: P.sub });
    txt(leg, 62, 784, 'VOC 농도', 34, {});
    return function (l) {
      var p = vDrive(l);
      pk.drive(p);
      pk.curtain(function (s) { return eo(clamp((p - s.u - 0.05) * 11, 0, 1)); });
      num.set(seg(l, 0.2, 0.8), '약 ' + Math.round(80 * clamp(p / 0.995, 0, 1)) + ' km');
      show(lab, l, 0.7); show(leg, l, 1.0);
    };
  }
  /* 3. 공간 통계 분석으로 우선 조사 지역 선정 */
  function vcHot(L, hud, ctx) {
    var pk = park(L, { curtain: true }), k;
    /* 바닥에 고이는 빛 */
    var pool = VHOT.map(function (h) { var p = VV.p(h[0], h[1], 0); return [ell(pk.pools, p[0], p[1], 210, 121, D.poolAmber), ell(pk.pools, p[0], p[1], 120, 69, D.poolAmber)]; });
    /* 나머지 어둡게: 세 곳만 부드럽게 뚫린 덮개 */
    var mid = ctx.id('m'), m = el('mask', { id: mid, maskUnits: 'userSpaceOnUse', x: -400, y: -400, width: 2000, height: 1700 }, ctx.defs);
    rect(m, -400, -400, 2000, 1700, '#fff');
    var hid = ctx.id('h'), rg = el('radialGradient', { id: hid }, ctx.defs);
    [[0, 1], [0.5, 0.92], [1, 0]].forEach(function (a) { el('stop', { offset: a[0], 'stop-color': '#000', 'stop-opacity': a[1] }, rg); });
    VHOT.forEach(function (h) { var p = VV.p(h[0], h[1], 1.2); ell(m, p[0], p[1], 150, 150, 'url(#' + hid + ')'); });
    var dark = el('rect', { x: -400, y: -400, width: 2000, height: 1700, fill: '#071320', mask: 'url(#' + mid + ')' }, L.mid);
    var tag = grp(hud);
    txt(tag, pick2(60, 52), pick2(104, 116), '공간 통계 분석', 50, { w: 700 });
    txt(tag, pick2(62, 54), pick2(156, 172), '95% 신뢰수준', 36, { fill: P.sub });
    /* 이름표: 물체 위 z 만큼 떠 있는 자리에서 [dx, dy] 만큼 */
    var LP = [[-52, -78, 'middle'], [pick2(170, 126), -66, 'start'], [118, 44, 'start']], labs = [];
    for (k = 0; k < 3; k++) {
      var g = grp(hud);
      labs.push({ g: g, ln: lead(g), t: txt(g, 0, 0, '우선 조사 지역 ' + (k + 1), 36, { w: 700, anchor: LP[k][2] }), p: VV.p(VHOT[k][0], VHOT[k][1], k === 2 ? 2.6 : 3.6) });
    }
    return function (l, cam, d) {
      var fall = eio(seg(l, 0.7, 2.0));
      pk.curtain(function (s) { return s.hot ? 1 : 1 - fall; });
      O(dark, 0.72 * eio(seg(l, 0.9, 2.2)));
      var hide = 1 - seg(l, d - ZOUT, d - ZOUT + 0.35);
      for (k = 0; k < 3; k++) {
        var st = 1.7 + k * 0.4, e = eo(seg(l, st, st + 0.8)), b = labs[k], q = scr(cam, b.p[0], b.p[1]);
        O(pool[k][0], e); O(pool[k][1], e * (0.75 + 0.25 * Math.sin(l * 2 + k)));
        A(b.t, 'x', q[0] + LP[k][0]); A(b.t, 'y', q[1] + LP[k][1]);
        var side = LP[k][2] === 'start', ex = q[0] + LP[k][0] - (side ? 12 : 0), ey = q[1] + LP[k][1] + (side ? -12 : 14);
        A(b.ln, 'd', 'M' + f2(q[0]) + ' ' + f2(q[1]) + 'L' + f2(ex) + ' ' + f2(ey));
        O(b.g, e * hide);
      }
      O(tag, eo(seg(l, 0.3, 0.9)) * hide);
    };
  }

  /* 4. 드론 상공 측정. 1칸 = 4 m 로 보고 높이를 맞춘다 */
  var DV = S.view(650, 588, 62), DM = 62 / 4, DR = { x: 672, y: 588 - 25 * 62 / 4 };
  /* 옥상 설비가 있는 중심 건물: 난간, 채광창, 공조기, 배관, 굴뚝 */
  function roof(g, V) {
    var x = -2.3, y = -2.0, w = 4.2, d = 3.8, h = 1.6, c = TONES[1], k;
    S.box(g, V, x, y, 0, w, d, h, c);
    S.tile(g, V, x + 0.14, y + 0.14, w - 0.28, d - 0.28, { fill: '#5F788D' }, h);
    S.poly(g, V, [[x + 0.14, y + 0.14, h], [x + w - 0.14, y + 0.14, h], [x + w - 0.14, y + 0.3, h], [x + 0.3, y + 0.3, h], [x + 0.3, y + d - 0.14, h], [x + 0.14, y + d - 0.14, h]], { fill: '#3F586E' });
    [0.42, 0.98].forEach(function (z, i) {
      winRow(g, V, x, y, z, w, d, 'L', 8, 0.3, i ? P.lit : '#0E2132', i ? 0.85 : 0.6); winRow(g, V, x, y, z, w, d, 'R', 7, 0.3, i ? '#0E2132' : P.lit, 0.6);
    });
    S.cyl(g, V, D, x + 0.95, y + 0.9, h, 0.2, 1.5, { hole: true });
    S.cyl(g, V, D, x + 1.7, y + 0.75, h, 0.14, 1.05, { hole: true });
    S.box(g, V, x + 2.6, y + 0.55, h, 1.1, 0.8, 0.42, TONES[3]);
    for (k = 0; k < 3; k++) S.box(g, V, x + 0.55, y + 1.75 + k * 0.62, h, 1.5, 0.3, 0.16, { top: '#A9CFE4', left: '#4E6E86', right: '#38546A' });
    [[2.65, 1.9], [2.65, 2.75]].forEach(function (a) {
      S.box(g, V, x + a[0], y + a[1], h, 1.05, 0.6, 0.36, TONES[1]);
      var p = V.p(x + a[0] + 0.52, y + a[1] + 0.3, h + 0.36); ell(g, p[0], p[1], 19, 11, '#22394F'); ell(g, p[0], p[1], 6, 3.5, '#8199AD');
    });
  }
  function vcDrone(L, hud) {
    var V = DV, g = grp(L.mid), k;
    ell(g, 650, 690, 640, 300, D.shade);
    S.box(g, V, -5.1, -5.1, -0.5, 10.2, 10.2, 0.5, { top: '#223E58', left: '#0F2133', right: '#0A1928' });
    S.tile(g, V, -5.1, 2.7, 10.2, 1.9, { fill: '#152B40' });
    var dd = '';
    for (k = -4.8; k < 5; k += 0.9) { var a = V.p(k, 3.65), b = V.p(k + 0.42, 3.65); dd += 'M' + f2(a[0]) + ' ' + f2(a[1]) + 'L' + f2(b[0]) + ' ' + f2(b[1]); }
    el('path', { d: dd, stroke: '#6A859F', 'stroke-width': 3, opacity: 0.8 }, g);
    building(g, V, ['b', 0, 0, 1.9, 2.4, 1.0], -4.7, -4.7, 4);
    building(g, V, ['b', 0, 0, 3.6, 1.6, 0.85], -2.2, -4.7, 12);
    building(g, V, ['b', 0, 0, 2.4, 2.2, 1.25], 2.2, -4.7, 23);
    building(g, V, ['b', 0, 0, 1.7, 3.6, 0.8], -4.7, -1.6, 31);
    roof(g, V);
    [[3.5, -1.2], [3.5, 0.3], [3.5, 1.8]].forEach(function (a) { S.cyl(g, V, D, a[0], a[1], 0, 0.5, 1.15, { fill: D.metal, top: '#C4D1DC' }); });
    [[-4.6, 2.35], [-3.2, 2.35], [-1.0, 2.35], [0.6, 2.35], [2.1, 2.35]].forEach(function (a) { tree(g, V, a[0], a[1], 1.1); });
    /* 측정 차량(정차) */
    var vp = V.p(1.4, 3.65, 0), vg = grp(g);
    T(vg, 'translate(' + f2(vp[0]) + ',' + f2(vp[1]) + ')');
    S.van(vg, S.view(0, 0, 80), 'x+');
    [[-4.4, 4.85], [-2.4, 4.85], [3.4, 4.85], [4.85, 4.85]].forEach(function (a) { tree(g, V, a[0], a[1], 1.1); });
    /* 굴뚝에서 오르는 연기: 드론이 이 안을 가로지른다 */
    var st = V.p(-1.35, -1.1, 3.1);
    var sm = plumes(L.mid, [[st[0], st[1], true]], 16, { sp: 0.12, dx: 230, dy: 330, r0: 14, r1: 96, a: 0.7 });
    var sm2 = plumes(L.mid, [[st[0], st[1], false]], 9, { sp: 0.14, dx: 250, dy: 330, r0: 12, r1: 90, a: 0.6 });
    /* 높이 눈금: 지면에서 수직으로 */
    var hp = V.p(-5.1, 5.1, 0), rul = grp(L.mid), y20 = hp[1] - 20 * DM, y30 = hp[1] - 30 * DM;
    el('path', { d: 'M' + f2(hp[0]) + ' ' + hp[1] + 'V' + f2(y30), stroke: '#7E97AE', 'stroke-width': 2 }, rul);
    var band = el('path', { d: 'M' + f2(hp[0]) + ' ' + f2(y20) + 'V' + f2(y30), stroke: P.green, 'stroke-width': 7, 'stroke-linecap': 'round' }, rul);
    /* 드론 */
    var dg = grp(L.mid), tube = el('path', { fill: 'none', stroke: '#C9D6E2', 'stroke-width': 4, 'stroke-linecap': 'round' }, dg);
    var bag = grp(dg), bagB = ell(bag, 0, 0, 30, 38, D.glass);
    ell(bag, 0, 0, 26, 34, 'rgba(242,174,69,.32)'); ell(bag, -9, -13, 9, 12, D.spec); rect(bag, -6, -44, 12, 9, '#DCE6EF');
    var dr = S.drone(dg, D, 1.45);
    var alt = grp(hud), altT = txt(alt, 0, 0, '상공 20–30 m', 40, { w: 700 });
    var sl = grp(hud), ln = lead(sl), sT = txt(sl, 0, 0, '공기 시료 채취', 38, { w: 700 });
    return function (l, cam) {
      sm(l + 9, 1); sm2(l + 9, 1);
      var up = eio(seg(l, 0.3, 2.0)), ac = eio(seg(l, 1.1, 3.0));
      var x = lerp(1010, DR.x, ac), y = lerp(500, DR.y, up) + Math.sin(l * 1.9) * 4;
      T(dg, 'translate(' + f2(x) + ',' + f2(y) + ')');
      T(dr.g, 'rotate(' + f2(-8 * Math.sin(Math.PI * ac) + Math.sin(l * 1.4)) + ')');
      for (var q = 0; q < 4; q++) A(dr.props[q], 'rx', (q < 2 ? 32 : 40) * (0.62 + 0.38 * Math.abs(Math.cos(l * 31 + q))));
      var dn = eio(seg(l, 2.7, 3.3)), fi = eio(seg(l, 3.0, 4.3)), by = 24 + 66 * dn, bs = lerp(0.35, 1, fi);
      A(tube, 'd', 'M0 20V' + f2(by)); O(tube, seg(l, 2.7, 2.9));
      T(bag, 'translate(0,' + f2(by + 40 * bs) + ') scale(' + f2(bs) + ')'); O(bag, seg(l, 2.9, 3.2));
      A(bagB, 'rx', 30 + Math.sin(l * 2));
      O(band, eo(seg(l, 0.9, 1.6)));
      var a = scr(cam, hp[0], (y20 + y30) / 2);
      A(altT, 'x', a[0] + 26); A(altT, 'y', a[1] + 14); O(alt, eo(seg(l, 1.0, 1.6)));
      var b = scr(cam, x + 32, y + by + 40), e = eo(seg(l, 3.4, 4.0));
      A(ln, 'd', 'M' + f2(b[0]) + ' ' + f2(b[1]) + 'L' + f2(lerp(b[0], pick2(838, 712), e)) + ' ' + f2(lerp(b[1], pick2(236, 486), e)));
      A(sT, 'x', pick2(852, 724)); A(sT, 'y', pick2(248, 498)); O(sl, e);
    };
  }

  /* 5. 지역별 화학 조성 — 개념도: 수치·축 눈금 없음 */
  var VPROF = [
    { dom: ['톨루엔', '자일렌+에틸벤젠'], near: '화학제품 제조시설 인근', h: [1.0, 0.78, 0.2, 0.14, 0.22, 0.16], hi: [0, 1] },
    { dom: ['메틸에틸케톤(MEK)', '톨루엔'], near: '페인트 제조시설 인근', h: [0.74, 0.18, 1.0, 0.16, 0.2, 0.24], hi: [2, 0] },
    { dom: ['톨루엔', '아크롤레인'], near: '도장시설 인근', h: [1.0, 0.2, 0.16, 0.7, 0.22, 0.18], hi: [0, 3] }
  ];
  function vcProfile(L, hud) {
    var MAXH = pick2(262, 196), BW = pick2(19, 23), GAP = pick2(56, 64), cols = [], k, q;
    D.lin('barG', [[0, mix(P.green, '#ffffff', 0.18)], [1, P.greenD]], { x2: 0, y2: 1 });
    D.lin('barS', [[0, mix(P.sky, '#ffffff', 0.2)], [1, '#4B8FB4']], { x2: 0, y2: 1 });
    for (k = 0; k < 3; k++) {
      var pr = VPROF[k], cx = 206 + k * 394, x0 = pick2(cx - 162, 566), BASE = pick2(566, 362 + k * 358), bars = [];
      for (q = 0; q < 6; q++) {
        var hi = pr.hi.indexOf(q) >= 0, bx = x0 + q * GAP;
        [D.barG, D.barS].forEach(function (f, i) {
          bars.push({ n: el('rect', { x: bx + i * (BW + 3), y: BASE, width: BW, height: 0, rx: 5, fill: hi ? f : i ? '#54708A' : '#3E5870' }, L.mid), h: MAXH * pr.h[q], t: 0.6 + k * 0.3 + q * 0.06 + i * 0.7, y: BASE });
        });
      }
      el('rect', { x: x0 - 14, y: BASE, width: pick2(350, 396), height: 3, fill: '#5B7690' }, L.mid);
      /* 받침 위의 시설 모형 */
      var V = S.view(cx, 672, 31), mg = grp(L.mid);
      vis(mg, !MOB);
      ell(mg, cx, 722, 172, 56, D.shade);
      S.box(mg, V, -2.6, -1.9, -0.3, 5.2, 3.8, 0.3, { top: '#223E58', left: '#0F2133', right: '#0A1928' });
      if (k === 0) {
        building(mg, V, ['b', 0, 0, 2.2, 2.6, 1.1], -2.2, -1.4, 4);
        [[0.9, -0.8], [2.0, -0.8], [0.9, 0.7], [2.0, 0.7]].forEach(function (a) { S.cyl(mg, V, D, a[0], a[1], 0, 0.4, 1.2, { fill: D.metal, top: '#C4D1DC' }); });
      } else if (k === 1) {
        building(mg, V, ['p', 0, 0, 3.0, 2.8, 1.0, 1.9], -2.2, -1.5, 2);
        building(mg, V, ['b', 0, 0, 1.1, 2.6, 0.7], 1.2, -1.4, 12);
      } else {
        building(mg, V, ['b', 0, 0, 2.6, 2.8, 0.9, 1.7], -2.2, -1.5, 23);
        building(mg, V, ['b', 0, 0, 1.5, 1.3, 0.8, 1.5], 0.8, -1.5, 31);
        building(mg, V, ['b', 0, 0, 1.5, 1.2, 1.2], 0.8, 0.1, 4);
      }
      var hd = grp(hud), dm = grp(hud), nr = grp(hud);
      var tx0 = pick2(cx, 54), an = pick2('middle', 'start'), ty = k * 358;
      txt(hd, tx0, pick2(134, 188 + ty), '우선 조사 지역 ' + (k + 1), pick2(40, 48), { anchor: an, w: 700 });
      txt(dm, tx0, pick2(192, 250 + ty), pr.dom[0], pick2(34, 40), { anchor: an, fill: P.green }); txt(dm, tx0, pick2(236, 302 + ty), pr.dom[1], pick2(34, 40), { anchor: an, fill: P.green });
      txt(nr, tx0, pick2(806, 360 + ty), pr.near, 32, { anchor: an, fill: P.sub });
      cols.push({ bars: bars, hd: hd, dm: dm, nr: nr, d: k * 0.3 });
    }
    var leg = el('g', {}, el('g', { transform: pick2('', 'translate(-386,-784)') }, hud));
    el('rect', { x: 442, y: 846, width: 26, height: 26, rx: 5, fill: D.barG }, leg); txt(leg, 480, 871, '지상', 34, {});
    el('rect', { x: 632, y: 846, width: 26, height: 26, rx: 5, fill: D.barS }, leg); txt(leg, 670, 871, '드론', 34, {});
    return function (l) {
      for (k = 0; k < 3; k++) {
        var c = cols[k];
        show(c.hd, l, 0.2 + c.d); show(c.dm, l, 1.7 + c.d); show(c.nr, l, 2.3 + c.d);
        for (q = 0; q < c.bars.length; q++) { var b = c.bars[q], h = b.h * eo(seg(l, b.t, b.t + 1.1)); A(b.n, 'y', b.y - h); A(b.n, 'height', h); }
      }
      show(leg, l, 1.2);
    };
  }

  /* =========================================================
     논문 — 블랙카본
     ========================================================= */
  var BC1 = { x: 620, y: 452, R: 224, r: 92 };
  var BC2 = { x0: 606, y0: 196, p: 57, r: 25, fr: 4, fc: 2 }; /* 확대 시작 칸 */
  var BC3 = { lx: 310, rx: 890, y: 252, R: 150 };
  var BC4 = { x: 770, y: 446, R: 318 };
  var MATCH_R = 300; /* 이어지는 장면에서 화면 속 물체의 반지름 */

  /* 유리구슬: 뒷면 → (속) → 앞면 반사광. 돌려받은 g 안에 속을 넣는다 */
  function glass(parent, x, y, r) {
    var g = el('g', { transform: 'translate(' + f2(x) + ',' + f2(y) + ')' }, parent);
    circ(g, 0, 0, r, D.glass);
    var warm = circ(g, 0, 0, r, D.glassWarm), core = grp(g);
    O(warm, 0);
    /* 오른쪽 아래 되비침, 왼쪽 위 반사광 */
    el('path', { d: 'M' + f2(r * 0.86) + ' ' + f2(r * 0.12) + 'A' + f2(r * 0.87) + ' ' + f2(r * 0.87) + ' 0 0 1 ' + f2(r * 0.02) + ' ' + f2(r * 0.87) + 'A' + f2(r * 1.02) + ' ' + f2(r * 1.02) + ' 0 0 0 ' + f2(r * 0.86) + ' ' + f2(r * 0.12) + 'Z', fill: '#E4F4FF', opacity: 0.3 }, g);
    el('ellipse', { rx: f2(r * 0.3), ry: f2(r * 0.15), fill: D.spec, opacity: 0.85, transform: 'translate(' + f2(-r * 0.45) + ',' + f2(-r * 0.58) + ') rotate(-38)' }, g);
    return { g: g, warm: warm, core: core };
  }
  /* 그을음 뭉치: 작은 검은 구를 깊이 순서로 쌓는다 */
  function soot(parent, r, n, seed) {
    var g = grp(parent), list = [], k;
    for (k = 0; k < n; k++) {
      var a = k * 2.399 + rnd(seed + k) * 0.8, z = 1 - 2 * (k + 0.5) / n, q = Math.sqrt(1 - z * z), d = r * (0.5 + rnd(seed + k * 5) * 0.26);
      list.push([Math.cos(a) * q * d, Math.sin(a) * q * d, z, r * (0.27 + rnd(seed + k * 9) * 0.1)]);
    }
    list.push([0, 0, -2, r * 0.62]);
    list.sort(function (a, b) { return a[2] - b[2]; });
    list.forEach(function (s) { circ(g, s[0], s[1], s[3], D.sBlack); });
    return g;
  }

  /* 부드러운 빛줄기: 넓고 옅은 띠 위에 좁고 밝은 띠. 길이는 폭/높이 속성으로 바꾼다 */
  function beam(parent, x, y, w, h, thick, fill, down) {
    var g = grp(parent), n = [[1, 0.22], [0.62, 0.32], [0.3, 0.5], [0.1, 0.9]].map(function (a) {
      var t = thick * a[0];
      return down ? rect(g, x - t / 2, y, t, h, fill, a[1]) : rect(g, x, y - t / 2, w, t, fill, a[1]);
    });
    return { g: g, len: function (v) { n.forEach(function (r) { A(r, down ? 'height' : 'width', Math.max(1, v)); }); } };
  }

  function bcModel(L, hud) {
    var mv = motes(L.back, 14, 3), g = grp(L.mid), beams = [], B = BC1;
    ell(g, B.x + 20, B.y + 300, 330, 60, D.shade);
    var bg = grp(g);
    [-150, -75, 0, 75, 150].forEach(function (dy, k) {
      var hit = Math.abs(dy) < 90, y = B.y + dy, h = 54, xe = hit ? B.x - Math.sqrt(B.r * B.r - dy * dy * 0.7) + 26 : B.x + Math.sqrt(B.R * B.R - dy * dy);
      var b = { hit: hit, xe: xe, y: y, n: beam(bg, -80, y, 10, 0, h, hit ? D.beamIn : D.beamThru), o: hit ? null : beam(bg, xe, y, W + 80 - xe, 0, h, D.beamOut), p: [], k: k };
      for (var q = 0; q < 2; q++) b.p.push(ell(bg, 0, y, 74, 9, D.spec));
      beams.push(b);
    });
    var gl = glass(g, B.x, B.y, B.R), hot = circ(gl.core, 0, 0, 190, D.hot), core = soot(gl.core, B.r, 30, 5);
    var tag = grp(hud); txt(tag, pick2(60, 52), pick2(104, 116), '기존 기후 모델', 50, { w: 700 });
    var lab = grp(hud), ln = lead(lab); txt(lab, pick2(912, 700), pick2(812, 1040), '핵 1개', 66, { w: 700 });
    return function (l, cam, d) {
      mv(l);
      var hide = 1 - seg(l, d - ZOUT, d - ZOUT + 0.35), ab = eio(seg(l, 1.3, 2.6));
      beams.forEach(function (b) {
        var e = eio(seg(l, 0.3 + b.k * 0.06, 1.6 + b.k * 0.06));
        if (b.hit) b.n.len((b.xe + 80) * e); else { b.n.len(b.xe + 80); O(b.n.g, e); }
        if (b.o) O(b.o.g, e);
        for (var q = 0; q < 2; q++) {
          var a = mod(l * 0.42 + q * 0.5 + b.k * 0.17, 1), end = b.hit ? b.xe - 60 : W + 100;
          A(b.p[q], 'cx', lerp(-80, end, a));
          O(b.p[q], e * (b.hit ? 1 - Math.pow(a, 6) : 1 - 0.75 * a) * 0.7);
        }
      });
      O(hot, ab * (0.82 + 0.12 * Math.sin(l * 2.2)));
      T(core, 'rotate(' + f2(l * 3) + ')');
      O(tag, eo(seg(l, 0.2, 0.8)) * hide);
      var c = scr(cam, B.x + 58, B.y + 66), e2 = eo(seg(l, 1.8, 2.5));
      A(ln, 'd', 'M' + f2(c[0]) + ' ' + f2(c[1]) + 'L' + f2(lerp(c[0], pick2(896, 716), e2)) + ' ' + f2(lerp(c[1], pick2(780, 974), e2)));
      O(lab, e2 * hide);
    };
  }

  function bcShare(L, hud) {
    var mv = motes(L.back, 12, 61), k, r, c, order = [], pick = {}, cnt = 0, focus = BC2.fr * 10 + BC2.fc;
    /* 21개 고르기: 확대 시작 칸은 제외 */
    for (k = 0; k < 100; k++) order.push({ k: k, v: rnd(k * 3 + 17) });
    order.sort(function (a, b) { return a.v - b.v; });
    for (k = 0; k < 100 && cnt < 21; k++) if (order[k].k !== focus) pick[order[k].k] = cnt++;
    var one = [], multi = [], g = grp(L.mid), rows = [];
    for (r = 0; r < 10; r++) {
      var rg = [grp(g), grp(g)]; rows.push(rg);
      for (c = 0; c < 10; c++) {
        k = r * 10 + c;
        var m = pick[k] != null, b = glass(rg[m ? 1 : 0], BC2.x0 + c * BC2.p, BC2.y0 + r * BC2.p, BC2.r), n = m ? 2 + Math.floor(rnd(k * 5 + 1) * 2) : 1, cs = [];
        for (var q = 0; q < n; q++) {
          var an = q / n * TAU + rnd(k) * 3;
          cs.push({ n: soot(b.core, m ? 9.4 : 11.5, 7, k + q * 3), x: Math.cos(an) * 10.5, y: Math.sin(an) * 10.5 });
        }
        if (m) multi.push({ b: b, cs: cs, at: 1.6 + pick[k] * 0.085, x: BC2.x0 + c * BC2.p, y: BC2.y0 + r * BC2.p });
      }
    }
    var tag = grp(hud); txt(tag, pick2(60, 52), pick2(104, 116), '산불 연기 속 블랙카본', 50, { w: 700 });
    var num = big(hud, pick2(50, 44), pick2(540, 1112), pick2(230, 196), { fill: P.amber });
    var lab = grp(hud); txt(lab, pick2(62, 500), pick2(618, 1038), '핵이 여러 개인 입자', 44, { w: 700 }); txt(lab, pick2(62, 500), pick2(672, 1096), '입자 100개 중 21개', 36, { fill: P.sub });
    return function (l) {
      mv(l);
      var lit = 0, q, dim = 1 - 0.35 * eio(seg(l, 1.8, 3.4));
      for (q = 0; q < 10; q++) O(rows[q][0], dim);
      for (k = 0; k < multi.length; k++) {
        var m = multi[k], p = seg(l, m.at, m.at + 0.6), e = eio(p);
        if (p >= 0.5) lit++;
        O(m.b.warm, e);
        T(m.b.g, 'translate(' + m.x + ',' + m.y + ') scale(' + f2(1 + 0.12 * e) + ')');
        for (q = 0; q < m.cs.length; q++) T(m.cs[q].n, 'translate(' + f2(m.cs[q].x * e) + ',' + f2(m.cs[q].y * e) + ')');
      }
      show(tag, l, 1.3);
      num.set(seg(l, 1.4, 2.0), lit + '%');
      show(lab, l, 2.0);
    };
  }

  function bcRatio(L, hud) {
    var mv = motes(L.back, 12, 91), BASE = 772, UNIT = pick2(138, 168);
    D.lin('barA', [[0, '#FFCB80'], [1, '#C97F22']], { x2: 0, y2: 1 });
    D.lin('barN', [[0, '#8BA2B7'], [1, '#4C657C']], { x2: 0, y2: 1 });
    function particle(x, pos) {
      var g = grp(L.mid), R = BC3.R, y = BC3.y, bs = [];
      [-102, -51, 0, 51, 102].forEach(function (dx, k) {
        var hit = null;
        pos.forEach(function (p) { if (Math.abs(dx - p[0]) < p[2] + 6) { var yy = y + p[1]; if (hit === null || yy < hit) hit = yy; } });
        if (hit !== null) hit += 26;
        var ye = hit === null ? y + Math.sqrt(R * R - dx * dx) : hit;
        var b = { ye: ye, hit: hit !== null, k: k, x: x + dx, n: beam(g, x + dx, -240, 0, 1, 36, hit === null ? D.beamDownThru : D.beamDown, true), o: hit === null ? beam(g, x + dx, ye, 0, 110, 36, D.beamDownOut, true) : null, p: ell(g, x + dx, 0, 7, 46, D.spec) };
        bs.push(b);
      });
      var gl = glass(g, x, y, R), hots = pos.map(function (p) { return circ(gl.core, p[0], p[1], p[2] * 2.3, D.hot); });
      var cores = pos.map(function (p, i) { var w = el('g', { transform: 'translate(' + p[0] + ',' + p[1] + ')' }, gl.core); return soot(w, p[2], 16, 7 + i * 5); });
      return { bs: bs, gl: gl, hots: hots, cores: cores };
    }
    var pl = particle(BC3.lx, [[0, 4, 58]]), pr = particle(BC3.rx, [[-52, -30, 45], [47, -40, 41], [4, 52, 47]]);
    ell(L.mid, 600, BASE + 8, 560, 26, D.shade);
    rect(L.mid, 110, BASE, 980, 3, '#5B7690');
    var bl = el('rect', { x: BC3.lx - 74, width: 148, rx: 10, fill: D.barN }, L.mid), br = el('rect', { x: BC3.rx - 74, width: 148, rx: 10, fill: D.barA }, L.mid);
    var v1 = txt(hud, 0, 0, '1배', 60, { anchor: 'middle', w: 700 }), v2 = txt(hud, 0, 0, '', 124, { w: 700, fill: P.amber, ls: '-0.03em' });
    var lb = grp(hud);
    txt(lb, pick2(BC3.lx, 210), pick2(828, 990), '핵 1개로 계산', 38, { anchor: 'middle' }); txt(lb, pick2(BC3.rx, 790), pick2(828, 990), '핵 여러 개', 38, { anchor: 'middle' });
    txt(lb, pick2(600, 500), pick2(876, 1086), '빛 흡수 비교 (지름 400 nm 초과 입자)', 32, { anchor: 'middle', fill: P.sub, w: 500 });
    function upd(pp, l, amt) {
      pp.bs.forEach(function (b) {
        var e = eio(seg(l, 0.3 + b.k * 0.05, 1.4 + b.k * 0.05)), a = mod(l * 0.6 + b.k * 0.23, 1);
        if (b.hit) b.n.len((b.ye + 240) * e); else { b.n.len(b.ye + 240); O(b.n.g, e); }
        if (b.o) O(b.o.g, e);
        A(b.p, 'cy', lerp(-220, b.hit ? b.ye - 40 : b.ye + 80, a)); O(b.p, e * (1 - Math.pow(a, 4)) * 0.75);
      });
      pp.hots.forEach(function (h, i) { O(h, amt * (0.85 + 0.12 * Math.sin(l * 2.2 + i))); });
      pp.cores.forEach(function (c, i) { T(c, 'rotate(' + f2(l * (i % 2 ? -4 : 4)) + ')'); });
    }
    return function (l, cam, d) {
      mv(l);
      var ab = eio(seg(l, 1.2, 2.4)), hide = 1 - seg(l, d - ZOUT, d - ZOUT + 0.35);
      upd(pl, l, 0.55 * ab); upd(pr, l, ab); O(pr.gl.warm, 0.55 * ab);
      var e = eo(seg(l, 1.5, 2.5)), k = eio(seg(l, 2.1, 3.6)), hl = UNIT * e, hr = UNIT * lerp(1, 1.81, k) * e;
      A(bl, 'y', BASE - hl); A(bl, 'height', hl); A(br, 'y', BASE - hr); A(br, 'height', hr);
      var a = scr(cam, BC3.lx, BASE - hl - 20), b = scr(cam, BC3.rx + 96, BASE - hr + 92);
      A(v1, 'x', a[0]); A(v1, 'y', a[1]); O(v1, seg(l, 1.8, 2.3) * hide);
      A(v2, 'x', b[0] - 356 * pick2(1, 1.03)); A(v2, 'y', b[1]); v2.setAttribute('text-anchor', 'middle');
      v2.textContent = lerp(1, 1.81, k).toFixed(2) + '배'; O(v2, seg(l, 2.1, 2.6) * hide);
      O(lb, eo(seg(l, 1.6, 2.2)) * hide);
    };
  }

  /* 단순화한 대륙 윤곽 [위도, 경도] */
  var LANDS = [
    [[70, -160], [71, -128], [68, -95], [60, -94], [52, -80], [62, -76], [58, -62], [47, -56], [44, -66], [35, -76], [25, -80], [30, -90], [22, -98], [16, -88], [8, -80], [18, -104], [32, -116], [42, -124], [56, -132], [60, -148], [56, -162], [65, -166]],
    [[11, -74], [8, -60], [0, -50], [-7, -35], [-22, -41], [-34, -54], [-45, -66], [-54, -69], [-40, -73], [-18, -71], [-5, -81]],
    [[36, -6], [37, 10], [31, 24], [30, 33], [12, 43], [11, 51], [-4, 40], [-20, 35], [-34, 24], [-33, 18], [-15, 12], [4, 9], [5, -6], [14, -17], [28, -12]],
    [[37, -8], [44, -1], [50, 2], [57, 10], [62, 6], [71, 26], [68, 60], [76, 104], [70, 150], [66, -172], [60, 162], [54, 138], [40, 124], [30, 121], [21, 108], [9, 105], [21, 90], [8, 78], [24, 67], [28, 50], [14, 44], [30, 34], [36, 30], [40, 20], [44, 9]],
    [[82, -35], [76, -20], [66, -36], [60, -44], [70, -54], [78, -70]],
    [[-12, 132], [-12, 142], [-26, 153], [-38, 147], [-34, 135], [-34, 116], [-22, 114]]
  ];
  function bcGlobe(L, hud, ctx) {
    var E = BC4, k, sg = el('g', { fill: P.text }, L.back);
    for (k = 0; k < 60; k++) O(circ(sg, rnd(k * 3 + 5) * W, rnd(k * 5 + 9) * H, 0.7 + rnd(k * 7) * 1.3, P.text), 0.15 + rnd(k * 9) * 0.5);
    D.rad('atmo', [[0, '#7FC4F0', 0], [0.84, '#7FC4F0', 0], [0.865, '#8FD0F6', 0.6], [0.92, '#5AA6DA', 0.2], [1, '#5AA6DA', 0]]);
    D.rad('atmoW', [[0, P.amber, 0], [0.8, P.amber, 0], [0.865, '#FFD9A3', 0.55], [0.9, P.amber, 0.22], [1, P.amber, 0]]);
    D.rad('sea', [[0, '#3C7FA8'], [0.5, '#1F5478'], [1, '#0C2A44']], { cx: '34%', cy: '28%', r: '80%' });
    D.rad('night', [[0, '#04101C', 0], [0.55, '#04101C', 0.06], [0.82, '#04101C', 0.5], [1, '#04101C', 0.86]], { cx: '34%', cy: '28%', r: '82%' });
    D.lin('land', [[0, '#7FA383'], [1, '#4C7560']], { x2: 0.4, y2: 1 });
    D.rad('fire', [[0, '#FFE2A8', 1], [0.25, P.amber, 0.95], [1, P.red, 0]]);
    circ(L.mid, E.x, E.y, E.R / 0.865, D.atmo);
    var at = circ(L.mid, E.x, E.y, E.R / 0.865, D.atmoW);
    var cid = ctx.id('g'); circ(el('clipPath', { id: cid }, ctx.defs), E.x, E.y, E.R, '#fff');
    circ(L.mid, E.x, E.y, E.R, D.sea);
    var inn = el('g', { 'clip-path': 'url(#' + cid + ')' }, L.mid), tl = el('g', { transform: 'rotate(-14 ' + E.x + ' ' + E.y + ')' }, inn);
    var land = LANDS.map(function (a, i) { return el('path', { fill: i === 4 ? '#C6D5DE' : D.land }, tl); });
    /* 구름: 옅은 덩이 셋씩 */
    var clouds = [[48, -40], [30, -58], [-28, -96], [12, -28], [-40, -20], [-6, -112], [58, -10], [26, -150], [-34, 10]].map(function (a, i) {
      var g = grp(tl);
      [[-34, 5, 40], [0, 0, 56], [38, 7, 36]].forEach(function (q) { ell(g, q[0], q[1], q[2], q[2] * 0.26, D.puff); });
      return { g: g, a: a, s: 0.9 + rnd(i) * 0.7 };
    });
    var fires = [[40, -120], [54, -112], [-8, -58], [-14, -50], [4, 22], [-12, 24], [60, -105], [-20, -60]], fs = fires.map(function (a, i) {
      var g = grp(tl);
      var hz = [0, 1, 2].map(function (q) { return el('circle', { r: 10, fill: D.puffWarm }, g); });
      return { g: g, hz: hz, dot: el('circle', { r: 9, fill: D.fire }, g), a: a, at: 1.0 + i * 0.14 };
    });
    circ(L.mid, E.x, E.y, E.R + 0.5, D.night);
    function proj(la, lo) {
      var a = la * Math.PI / 180, b = lo * Math.PI / 180, X = Math.cos(a) * Math.sin(b), Y = Math.sin(a), Z = Math.cos(a) * Math.cos(b);
      if (Z < 0) { var m = Math.sqrt(X * X + Y * Y) || 1; X /= m; Y /= m; }
      return [E.x + E.R * X, E.y - E.R * Y, Z];
    }
    var tag = grp(hud); txt(tag, pick2(60, 52), pick2(104, 116), '전 지구 모델에 적용', 50, { w: 700 });
    var num = big(hud, pick2(52, 44), pick2(780, 1082), 172, { fill: P.amber });
    var lab = grp(hud); txt(lab, pick2(62, 54), pick2(846, 1150), '에어로졸의 빛 흡수 증가', 42, { w: 700 });
    return function (l) {
      var rot = 48 + l * 9, q, j;
      for (q = 0; q < LANDS.length; q++) {
        var pp = LANDS[q].map(function (a) { return proj(a[0], a[1] + rot); }), n = pp.length, on = 0, d = '';
        for (j = 0; j < n; j++) {
          var a = pp[j], b = pp[(j + 1) % n], z = pp[(j + n - 1) % n];
          if (a[2] > 0) on++;
          if (!j) d = 'M' + f2((z[0] + a[0]) / 2) + ' ' + f2((z[1] + a[1]) / 2);
          d += 'Q' + f2(a[0]) + ' ' + f2(a[1]) + ' ' + f2((a[0] + b[0]) / 2) + ' ' + f2((a[1] + b[1]) / 2);
        }
        vis(land[q], on > 0); if (on) A(land[q], 'd', d + 'Z');
      }
      clouds.forEach(function (c) { var p = proj(c.a[0], c.a[1] + rot + l * 2); O(c.g, clamp(p[2] * 2.4 - 0.2, 0, 0.85)); T(c.g, 'translate(' + f2(p[0]) + ',' + f2(p[1]) + ') scale(' + f2(c.s * Math.max(0.05, p[2])) + ',' + f2(c.s) + ')'); });
      var sp = eio(seg(l, 1.4, 3.8));
      for (q = 0; q < fs.length; q++) {
        var f = fs[q], p = proj(f.a[0], f.a[1] + rot), o = eo(seg(l, f.at, f.at + 0.6)) * clamp(p[2] * 3, 0, 1);
        T(f.g, 'translate(' + f2(p[0]) + ',' + f2(p[1]) + ')'); O(f.g, o);
        A(f.dot, 'r', 10 + Math.sin(l * 4 + q));
        for (j = 0; j < 3; j++) { A(f.hz[j], 'cx', (j * 34) * sp * p[2]); A(f.hz[j], 'cy', -j * 12 * sp); A(f.hz[j], 'r', (14 + (44 + j * 16) * sp) * (0.4 + 0.6 * p[2])); }
      }
      O(at, 0.9 * sp);
      show(tag, l, 0.9);
      num.set(seg(l, 1.7, 2.3), '+' + Math.round(19 * eo(seg(l, 1.9, 3.4))) + '%');
      show(lab, l, 2.4);
    };
  }

  /* =========================================================
     논문 — 미세플라스틱
     ========================================================= */
  var AM1 = { x: 660, y: 400, s: 40 };    /* 확대해 들어갈 조각 */
  var AM2 = { x: 730, y: 438, s: 138 };   /* 다음 장면의 같은 조각 */
  var FROT = 0.3;

  /* 도시 한 겹: 앞면·옆면·창문을 각각 path 하나로 */
  function city(parent, seed, base, h0, h1, front, side, win) {
    var g = grp(parent), x = -160, k = 0, a = '', b = '', c = '';
    function R(x, y, w, h) { return 'M' + f2(x) + ' ' + f2(y) + 'h' + f2(w) + 'v' + f2(h) + 'h' + f2(-w) + 'Z'; }
    while (x < W + 160) {
      var w = 54 + rnd(seed + k) * 62, h = h0 + Math.pow(rnd(seed + k * 3), 1.6) * (h1 - h0), sw = w * 0.26, y = base - h;
      a += R(x, y, w, h + 700); b += R(x + w - sw, y, sw, h + 700);
      if (rnd(seed + k * 5) > 0.55) { a += R(x + w * 0.2, y - h * 0.12, w * 0.5, h * 0.13); b += R(x + w * 0.56, y - h * 0.12, w * 0.14, h * 0.12); }
      if (rnd(seed + k * 11) > 0.8) a += R(x + w * 0.42, y - h * 0.12 - 40, 3, 44);
      if (win) for (var wy = y + 20; wy < base + 60; wy += 26) for (var wx = x + 9; wx < x + w - sw - 12; wx += 17) if (rnd(wx * 0.37 + wy * 0.11 + seed) > 0.62) c += R(wx, wy, 8, 11);
      x += w + rnd(seed + k * 7) * 14; k++;
    }
    el('path', { d: a, fill: front }, g); el('path', { d: b, fill: side }, g);
    return win ? el('path', { d: c, fill: P.lit }, g) : null;
  }
  /* 지평선 쪽 안개 */
  function fog(parent, y, h, name) { return rect(parent, -200, y, W + 400, h, D[name]); }

  function amAir(L, hud) {
    var k, parts = [], back = grp(L.back);
    D.lin('dusk', [[0, '#16354F'], [0.5, '#3F6E8B'], [0.82, '#93B1BD'], [1, '#B9C8C9']], { x2: 0, y2: 1 });
    D.lin('fogA', [[0, '#A9C2CC', 0], [0.6, '#A9C2CC', 0.62], [1, '#A9C2CC', 0.75]], { x2: 0, y2: 1 });
    D.lin('fogB', [[0, '#7FA2B4', 0], [0.7, '#7FA2B4', 0.5], [1, '#7FA2B4', 0.6]], { x2: 0, y2: 1 });
    rect(back, -600, -400, W + 1200, H + 700, D.dusk);
    city(back, 12, 800, 120, 330, '#7E9FB1', '#7093A7'); fog(back, 560, 360, 'fogA');
    city(back, 41, 830, 90, 290, '#557A92', '#486C85'); fog(back, 640, 320, 'fogB');
    city(L.mid, 23, 880, 80, 270, '#2C4E68', '#223F58'); fog(L.mid, 760, 260, 'fogB');
    city(L.front, 90, 960, 90, 230, '#142C42', '#0F2337', true);
    var pg = grp(L.mid), fg = grp(L.front);
    for (k = 0; k < 46; k++) {
      var pl = k % 4 === 1, near = k % 6 === 1, sz = (near ? 20 : 9) + rnd(k * 3 + 1) * (near ? 12 : 9), g = grp(near ? fg : pg), rot = rnd(k) * 6, t = pl ? (k % 8 === 1 ? 0 : 1) : k % 3;
      var make = function (c, sp) { return t === 0 ? frag(g, sz, rot, c) : t === 1 ? fiber(g, sz * 1.7, sz * 0.34, c, 0.6 + rnd(k) * 0.6) : circ(g, 0, 0, sz * 0.62, sp); };
      parts.push({ g: g, gr: make('#8DA0B1', D.sGrey), pl: pl ? make(TEAL, D.sTeal) : null, x: rnd(k * 7 + 3) * (W + 200), y: 230 + rnd(k * 11 + 5) * 440, v: (near ? 16 : 7) + rnd(k * 13) * 9, ph: rnd(k * 17) * 6.28, at: 1.5 + rnd(k * 19) * 1.3, a: rnd(k * 23) * 360 });
    }
    /* 이름표 자리는 비운다 */
    parts.forEach(function (p) { if (p.x > 740 && p.x < 1270 && p.y > 250 && p.y < 410) p.y += 170; });
    var fo = grp(L.mid), foG = frag(fo, AM1.s, FROT, '#8DA0B1'), foC = frag(fo, AM1.s, FROT, TEAL);
    var tag = grp(hud);
    txt(tag, pick2(56, 48), pick2(142, 176), 'PM10', pick2(104, 116), { w: 700, ls: '-0.03em' }); txt(tag, pick2(62, 54), pick2(200, 242), '도시 대기의 미세먼지', 40, { fill: SOFT });
    var leg = grp(hud), ln = lead(leg); txt(leg, pick2(806, 592), pick2(344, 466), '미세플라스틱', pick2(48, 54), { w: 700 });
    return function (l, cam, d) {
      var grey = 1 - 0.45 * eio(seg(l, 1.4, 3));
      for (var q = 0; q < parts.length; q++) {
        var p = parts[q];
        T(p.g, 'translate(' + f2(mod(p.x + l * p.v, W + 200) - 100) + ',' + f2(p.y + Math.sin(l * 0.8 + p.ph) * 9) + ') rotate(' + f2(p.a + l * 7) + ')');
        if (p.pl) { var e = eio(seg(l, p.at, p.at + 0.7)); O(p.pl, e); O(p.gr, 0.8 * (1 - e)); } else O(p.gr, 0.8 * grey);
      }
      var a = eio(seg(l, 1.2, 1.9));
      T(fo, 'translate(' + AM1.x + ',' + f2(AM1.y + Math.sin(l * 0.8) * 4 * (1 - seg(l, d - 1.6, d - ZOUT))) + ')');
      O(foC, a); O(foG, 1 - a);
      var hide = 1 - seg(l, d - ZOUT, d - ZOUT + 0.35), c = scr(cam, AM1.x + 36, AM1.y - 22), e2 = eo(seg(l, 1.9, 2.6));
      A(ln, 'd', 'M' + f2(c[0]) + ' ' + f2(c[1]) + 'L' + f2(lerp(c[0], pick2(792, 578), e2)) + ' ' + f2(lerp(c[1], pick2(330, 450), e2)));
      O(leg, e2 * hide); O(tag, eo(seg(l, 0.3, 0.9)) * hide);
    };
  }

  function amLens(L, hud, ctx) {
    var F = AM2, k, mv = motes(L.back, 12, 301), g = grp(L.mid), TOP = 226;
    D.lin('cone', [[0, '#7FB6FF', 0.75], [1, '#7FB6FF', 0.08]], { x2: 0, y2: 1 });
    D.lin('barrel', [[0, '#22384C'], [0.2, '#8FA5B8'], [0.36, '#E3EBF2'], [0.58, '#8499AD'], [1, '#1D3144']]);
    D.lin('barrelD', [[0, '#0E1C2A'], [0.22, '#4B6176'], [0.38, '#93A7B8'], [0.6, '#3F5468'], [1, '#0B1824']]);
    D.lin('plate', [[0, '#5C7C96'], [0.5, '#A9C3D6'], [1, '#48677F']]);
    D.rad('fluo', [[0, '#8CF0E4', 0.75], [0.5, '#4FD3D0', 0.3], [1, '#4FD3D0', 0]]);
    D.rad('laser', [[0, '#F2FFE8', 1], [0.3, '#9BEB7A', 0.8], [1, '#9BEB7A', 0]]);
    D.lin('specF', [[0, TEAL, 0.5], [1, TEAL, 0]], { x2: 0, y2: 1 });
    /* 시료 받침 */
    ell(g, F.x, 636, 330, 66, D.shade);
    ell(g, F.x, 612, 262, 46, '#1C3448'); ell(g, F.x, 602, 262, 46, D.plate); ell(g, F.x, 602, 244, 40, '#6F90A8');
    ell(g, F.x + 14, 600, 150, 24, D.shade);
    var glow = circ(g, F.x, F.y, 270, D.fluo);
    var bodyG = el('g', { transform: 'translate(' + F.x + ',' + F.y + ')' }, g);
    frag(bodyG, F.s, FROT, TEAL);
    var fl = frag(bodyG, F.s, FROT, '#7DF2DF'), em = frag(bodyG, F.s, FROT, '#A3ADB6');
    /* 전자현미경 표면 질감 */
    var cid = ctx.id('f'); el('path', { d: fragD(F.s, FROT) }, el('clipPath', { id: cid }, ctx.defs));
    var tx = el('g', { 'clip-path': 'url(#' + cid + ')' }, em);
    for (k = 0; k < 46; k++) { var px = (rnd(k * 3 + 1) - 0.5) * 270, py = (rnd(k * 5 + 2) - 0.5) * 250, pr = 3 + rnd(k * 7) * 9; ell(tx, px, py, pr * 1.3, pr, '#2B343C').setAttribute('opacity', 0.35); ell(tx, px - 1.5, py - 2, pr * 1.1, pr * 0.7, '#D6DDE2').setAttribute('opacity', 0.3); }
    /* 빛: 넓은 여기광, 가는 레이저, 훑는 전자선 */
    var cone = el('path', { d: 'M' + (F.x - 34) + ' ' + TOP + 'H' + (F.x + 34) + 'L' + (F.x + 128) + ' 470H' + (F.x - 128) + 'Z', fill: D.cone }, g);
    var las = grp(g); rect(las, F.x - 8, TOP, 16, 176, '#9BEB7A', 0.28); rect(las, F.x - 2.5, TOP, 5, 176, '#EFFFE6'); var spot = circ(las, F.x, 402, 34, D.laser);
    var ele = el('path', { fill: '#DDE8F2', opacity: 0.5 }, g);
    /* 대물렌즈 통 셋: 차례로 내려온다 */
    var brl = ['barrel', 'barrel', 'barrelD'].map(function (n, i) {
      var b = grp(g), x = F.x, w = i === 2 ? 118 : 96;
      el('path', { d: 'M' + (x - w) + ' -260V96Q' + (x - w) + ' 112 ' + (x - w + 14) + ' 112H' + (x + w - 14) + 'Q' + (x + w) + ' 112 ' + (x + w) + ' 96V-260Z', fill: D[n] }, b);
      el('path', { d: 'M' + (x - w * 0.8) + ' 112H' + (x + w * 0.8) + 'L' + (x + 46) + ' ' + (TOP - 8) + 'H' + (x - 46) + 'Z', fill: D[n] }, b);
      rect(b, x - w, 62, w * 2, 12, i === 0 ? '#4C8FE0' : i === 1 ? '#7CCB5C' : '#C4D1DC', 0.9); rect(b, x - w, 28, w * 2, 4, '#0B1826', 0.45);
      ell(b, x, TOP - 8, 46, 9, '#0E1C2A'); ell(b, x, TOP - 8, 32, 6, i === 2 ? '#5D7387' : '#9CCBE8');
      return b;
    });
    var names = ['형광 현미경', '라만 분광', '전자현미경'], AT = [0.5, 1.75, 3.1], its = names.map(function (n, i) {
      var t = grp(hud), bar = el('rect', { x: 62, y: pick2(296, 330) + i * 86, width: 5, height: 44, rx: 2.5, fill: TEAL }, t);
      return { g: t, bar: bar, t: txt(t, 86, pick2(334, 368) + i * 86, n, 46, { w: 700 }) };
    });
    var tag = grp(hud); txt(tag, pick2(60, 52), pick2(104, 116), '단일 입자 분석', 50, { w: 700 });
    /* 스펙트럼: 부드러운 봉우리 */
    var sp = grp(hud), sd = '', N = 200, X0 = pick2(70, 54), X1 = pick2(1130, 946), SB = pick2(852, 1128);
    for (k = 0; k <= N; k++) {
      var u = k / N, v = 0.05;
      [[0.2, 0.012, 0.7], [0.27, 0.014, 0.3], [0.46, 0.016, 0.45], [0.63, 0.011, 1], [0.69, 0.014, 0.36], [0.83, 0.02, 0.34]].forEach(function (a) { v += a[2] * Math.exp(-Math.pow((u - a[0]) / a[1], 2)); });
      sd += (k ? 'L' : 'M') + f2(lerp(X0, X1, u)) + ' ' + f2(SB - v * 132);
    }
    var cid2 = ctx.id('s'), cr = rect(el('clipPath', { id: cid2 }, ctx.defs), X0, SB - 200, 0, 250, '#fff'), sc = el('g', { 'clip-path': 'url(#' + cid2 + ')' }, sp);
    el('path', { d: sd + 'V' + SB + 'H' + X0 + 'Z', fill: D.specF }, sc); el('path', { d: sd, fill: 'none', stroke: TEAL, 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, sc);
    rect(sp, X0, SB, X1 - X0, 2, '#5B7690');
    txt(sp, X0, SB - 144, '라만 스펙트럼', 34, { fill: P.sub });
    return function (l) {
      mv(l);
      var p = [], i;
      for (i = 0; i < 3; i++) {
        p[i] = eio(seg(l, AT[i], AT[i] + 0.75)) * (i < 2 ? 1 - eio(seg(l, AT[i + 1] - 0.1, AT[i + 1] + 0.5)) : 1);
        T(brl[i], 'translate(0,' + f2(-370 * (1 - p[i])) + ')'); vis(brl[i], p[i] > 0.01);
        var on = l >= AT[i] && (i === 2 || l < AT[i + 1]);
        A(its[i].t, 'fill', on ? P.text : '#8FA5B9'); O(its[i].bar, on ? 1 : 0); O(its[i].g, seg(l, 0.3, 0.8));
      }
      var lit = p.map(function (v2) { return seg(v2, 0.75, 1); });
      T(bodyG, 'translate(' + F.x + ',' + F.y + ') rotate(' + f2(Math.sin(l * 0.6) * 2 * seg(l, 0.3, 1.2)) + ')');
      O(cone, lit[0]); O(fl, 0.85 * lit[0]); O(glow, lit[0] * (0.9 + 0.1 * Math.sin(l * 3)));
      O(las, lit[1]); A(spot, 'r', 34 + 4 * Math.sin(l * 9));
      O(em, eio(seg(l, AT[2] + 0.35, AT[2] + 1)));
      var sx = F.x + 96 * Math.sin(l * 3.4), sy = 440 + 30 * Math.sin(l * 1.3);
      A(ele, 'd', 'M' + (F.x - 4) + ' ' + TOP + 'H' + (F.x + 4) + 'L' + f2(sx + 9) + ' ' + f2(sy) + 'H' + f2(sx - 9) + 'Z'); O(ele, 0.5 * lit[2]);
      show(tag, l, 0.3);
      O(sp, eo(seg(l, 1.9, 2.4))); A(cr, 'width', (X1 - X0) * smooth(seg(l, 2.1, 3.5)));
    };
  }

  function amNight(L, hud) {
    var k, B = L.back, GROUND = 850;
    D.lin('dayS', [[0, '#235479'], [0.55, '#5E91AE'], [1, '#C3D2D3']], { x2: 0, y2: 1 });
    D.lin('ngtS', [[0, '#050C17'], [0.55, '#10243A'], [1, '#2C4A66']], { x2: 0, y2: 1 });
    D.rad('sunG', [[0, '#FFFBEE', 1], [0.24, '#FFF3D0', 1], [0.27, '#FFE9B8', 0.55], [0.5, '#FFE3AC', 0.2], [1, '#FFE0A0', 0]]);
    D.rad('moonG', [[0, '#C9D9E8', 0.34], [1, '#C9D9E8', 0]]);
    D.lin('dkG', [[0, '#071320', 0], [0.3, '#071320', 1], [1, '#071320', 1]], { x2: 0, y2: 1 });
    D.lin('mixL', [[0, '#A8DCE6', 0], [0.12, '#A8DCE6', 0.34], [1, '#A8DCE6', 0.12]], { x2: 0, y2: 1 });
    rect(B, -300, -400, W + 600, H + 500, D.dayS); var ngt = rect(B, -300, -400, W + 600, H + 500, D.ngtS);
    var stars = grp(B);
    for (k = 0; k < 60; k++) O(circ(stars, rnd(k * 3 + 1) * W, rnd(k * 5 + 7) * 760 - 240, 0.7 + rnd(k * 7) * 1.4, P.text), 0.25 + rnd(k * 9) * 0.7);
    var sun = circ(B, 0, 0, 190, D.sunG), moon = grp(B);
    circ(moon, 0, 0, 170, D.moonG); circ(moon, 0, 0, 56, D.sMoon);
    [[-16, -14, 11], [14, 6, 8], [-8, 20, 9], [22, -20, 6]].forEach(function (a) { O(ell(moon, a[0], a[1], a[2], a[2] * 0.85, '#8C98A2'), 0.4); });
    city(B, 51, 850, 90, 290, '#6D93AA', '#5F859D'); fog(B, 600, 360, 'fogA');
    city(L.mid, 77, 880, 80, 240, '#41657F', '#355771');
    var lay = rect(L.mid, -200, 500, W + 400, 500, D.mixL);
    var parts = [], pg = grp(L.mid);
    for (k = 0; k < 80; k++) {
      var n = circ(pg, 0, 0, 5 + rnd(k * 3 + 2) * 6.5, D.sTeal);
      parts.push({ n: n, u: 0.05 + rnd(k * 5 + 1) * 0.92, x: rnd(k * 7 + 4) * (W + 80), v: 5 + rnd(k * 11) * 9, ph: rnd(k * 13) * 6.28, x2: k >= 50, at: 2.5 + (k - 50) * 0.035 });
    }
    var dkM = rect(L.mid, -200, 380, W + 400, 900, D.dkG);
    var win = city(L.front, 63, 960, 80, 200, '#1A3449', '#132A3E', true);
    /* 어둠 덮개는 입자보다 뒤에 둔다 */
    L.mid.insertBefore(dkM, lay);
    var n1 = big(hud, pick2(54, 46), pick2(158, 180), 118, {}), u1 = grp(hud); txt(u1, pick2(62, 54), pick2(222, 248), '공기 1㎥당 평균 개수', 38, { fill: '#E2EAF1' });
    var n2 = big(hud, pick2(54, 46), pick2(380, 428), 118, { fill: '#8BE0F0' }), u2 = grp(hud); txt(u2, pick2(62, 54), pick2(440, 494), '주간 대비 야간 농도', 38, { fill: '#E2EAF1' });
    var dn = grp(hud), dT = txt(dn, pick2(1140, 950), pick2(398, 640), '주간', 46, { anchor: 'end', w: 700 }), nT = txt(dn, pick2(1140, 950), pick2(398, 640), '야간', 46, { anchor: 'end', w: 700 });
    var ce = grp(hud), ceT = txt(ce, pick2(1140, 950), 0, '대기 혼합층', 38, { anchor: 'end', fill: '#E2EAF1' });
    return function (l, cam) {
      var nt = eio(seg(l, 1.6, 3.3)), q;
      O(ngt, nt); O(stars, nt); O(dkM, 0.5 * nt); O(win, 0.12 + 0.8 * nt);
      T(sun, 'translate(' + f2(lerp(930, 1010, nt)) + ',' + f2(lerp(230, 900, eio(seg(l, 1.2, 2.9)))) + ')'); O(sun, 1 - seg(l, 2.2, 2.9));
      T(moon, 'translate(' + f2(lerp(850, 930, eo(seg(l, 2.0, 3.8)))) + ',' + f2(lerp(760, 226, eo(seg(l, 2.0, 3.8)))) + ')'); O(moon, seg(l, 2.0, 2.8));
      var cy = lerp(500, 606, eio(seg(l, 2.1, 3.5)));
      A(lay, 'y', cy); O(lay, eo(seg(l, 0.3, 1)) * (1 - 0.45 * nt));
      for (q = 0; q < parts.length; q++) {
        var p = parts[q];
        T(p.n, 'translate(' + f2(mod(p.x + l * p.v, W + 80) - 40) + ',' + f2(GROUND - p.u * (GROUND - cy - 26) + Math.sin(l * 1.1 + p.ph) * 5) + ')');
        O(p.n, p.x2 ? eo(seg(l, p.at, p.at + 0.6)) : seg(l, 0.1 + q * 0.01, 0.6 + q * 0.01));
      }
      n1.set(seg(l, 0.4, 1), '약 ' + comma(Math.round(1300 * (0.6 + 0.4 * eo(seg(l, 0.5, 1.7))) / 10) * 10) + '개'); show(u1, l, 0.8);
      n2.set(seg(l, 2.5, 3.1), '약 +' + Math.round(60 * eo(seg(l, 2.6, 3.8))) + '%'); show(u2, l, 2.9);
      A(ceT, 'y', scr(cam, 0, cy)[1] - 14); O(ce, eo(seg(l, 0.6, 1.2)));
      O(dT, 1 - seg(nt, 0.2, 0.5)); O(nT, seg(nt, 0.5, 0.8));
    };
  }

  function amSize(L, hud, ctx) {
    /* 가로축: 2.5㎛ = 440, 10㎛ = 880. 곡선 아래 넓이의 40%가 440 왼쪽, 95%가 880 왼쪽 */
    var AX = 752, X25 = 440, X10 = 880, M = 498.7, SD = 231.8, HM = pick2(292, 430), k, mv = motes(L.back, 12, 401);
    function hgt(x) { return HM * Math.exp(-Math.pow((x - M) / SD, 2) / 2); }
    D.lin('arG', [[0, P.green, 0.62], [1, P.green, 0.14]], { x2: 0, y2: 1 });
    D.lin('arT', [[0, TEAL, 0.55], [1, TEAL, 0.1]], { x2: 0, y2: 1 });
    D.lin('arN', [[0, '#8DA0B1', 0.4], [1, '#8DA0B1', 0.08]], { x2: 0, y2: 1 });
    function area(x0, x1) { var d = 'M' + x0 + ' ' + AX; for (var x = x0; x <= x1; x += 10) d += 'L' + x + ' ' + f2(AX - hgt(x)); return d + 'L' + x1 + ' ' + AX + 'Z'; }
    var g = grp(L.mid), cid = ctx.id('z'), cr = rect(el('clipPath', { id: cid }, ctx.defs), -100, 0, 0, H, '#fff'), ag = el('g', { 'clip-path': 'url(#' + cid + ')' }, g);
    ell(g, 600, AX + 14, 640, 34, D.shade);
    var full = el('path', { d: area(-60, 1260), fill: D.arN }, ag), aT = el('path', { d: area(X25, X10), fill: D.arT }, ag), aG = el('path', { d: area(-60, X25), fill: D.arG }, ag);
    var cd = area(-60, 1260).replace(/^M[^L]+L/, 'M').replace(/L1260 752Z$/, '');
    el('path', { d: cd, fill: 'none', stroke: '#DCEBF3', 'stroke-width': 4, 'stroke-linejoin': 'round' }, ag);
    rect(g, -100, AX, W + 200, 3, '#5B7690');
    /* 입자 40개: 2.5㎛ 아래 16개, 2.5–10㎛ 22개, 그 위 2개 (40% / 95%). 곡선 아래 빈자리에 놓는다 */
    var put = [], parts = [], pg = grp(g);
    for (k = 0; k < 40; k++) {
      var z = k < 16 ? 0 : k < 38 ? 1 : 2, best = null, bs = -1e9;
      for (var q = 0; q < 60; q++) {
        var s = k * 61 + q, x = z === 0 ? 44 + rnd(s) * 372 : z === 1 ? 474 + rnd(s) * 372 : k === 38 ? 944 : 1058, r = 8 + Math.pow(clamp(x / 1100, 0, 1), 1.5) * 30, top = hgt(x) - r - 12;
        if (z < 2 && top < r + 6) continue;
        var y = z === 2 ? r + 4 : r + 6 + rnd(s + 7000) * (top - r - 6), m = 1e9;
        put.forEach(function (o) { m = Math.min(m, Math.sqrt(Math.pow(o.x - x, 2) + Math.pow(o.y - y, 2)) - o.r - r); });
        if (m > bs) { bs = m; best = { x: x, y: y, r: r }; }
      }
      put.push(best);
      var n = grp(pg), c = z === 0 ? P.green : z === 1 ? TEAL : '#93A7BA';
      if (k % 3 === 1) frag(n, best.r, rnd(k) * 6, c);
      else if (k % 7 === 3) fiber(n, best.r * 1.2, best.r * 0.5, c, 0.8);
      else circ(n, 0, 0, best.r, z === 0 ? D.sGreen : z === 1 ? D.sTeal : D.sGrey);
      parts.push({ n: n, x: best.x, y: AX - best.y, at: 0.3 + best.x / 1100 * 1.3 + rnd(k) * 0.3, ph: rnd(k * 11) * 6.28 });
    }
    var axL = grp(hud);
    txt(axL, pick2(X25, 362), pick2(814, 1066), '2.5 ㎛', 40, { anchor: 'middle', w: 700 }); txt(axL, pick2(X10, 741), pick2(814, 1066), '10 ㎛', 40, { anchor: 'middle', w: 700 });
    txt(axL, pick2(60, 50), pick2(866, 1136), '작은 입자', 34, { fill: P.sub }); txt(axL, pick2(1140, 950), pick2(866, 1136), '큰 입자', 34, { anchor: 'end', fill: P.sub });
    function mark(x, y, col, s) {
      var gg = grp(hud), ln = el('path', { stroke: col, 'stroke-width': 3, fill: 'none', opacity: 0.9 }, gg), n = big(gg, x, y - 24, pick2(118, 102), { fill: col, anchor: 'end' }), t = txt(gg, x - 4, y - 24, s, 36, { anchor: 'end', fill: SOFT });
      return { g: gg, ln: ln, n: n, t: t, x: x, y: y };
    }
    var m95 = mark(pick2(X10, 741), pick2(196, 268), '#8BE0F0', '10 ㎛ 미만'), m40 = mark(pick2(X25, 362), pick2(402, 560), P.green, '2.5 ㎛ 미만');
    A(m95.t, 'x', m95.x - pick2(262, 232)); A(m40.t, 'y', m40.y - pick2(134, 120));
    function upd(m, l, t, val, pre, cam) {
      var e = eio(seg(l, t, t + 0.9)), b = scr(cam, m.x, AX);
      A(m.ln, 'd', 'M' + f2(lerp(m.x, 40, e)) + ' ' + m.y + 'H' + m.x + 'V' + f2(lerp(m.y, b[1], e)));
      O(m.g, seg(l, t, t + 0.3));
      m.n.set(seg(l, t + 0.1, t + 0.7), pre + Math.round(val * eo(seg(l, t + 0.2, t + 1.3))) + '%');
    }
    return function (l, cam) {
      mv(l);
      A(cr, 'width', 1400 * smooth(seg(l, 0.1, 1.9)));
      for (var q = 0; q < parts.length; q++) {
        var p = parts[q], e = eo(seg(l, p.at, p.at + 0.9));
        T(p.n, 'translate(' + f2(p.x + Math.sin(l * 0.9 + p.ph) * 2) + ',' + f2(p.y - 90 * (1 - e) + Math.cos(l * 1.1 + p.ph) * 2) + ')'); O(p.n, e);
      }
      O(axL, eo(seg(l, 0.2, 0.8)));
      var a = eio(seg(l, 1.7, 2.5)), b = eio(seg(l, 2.5, 3.3));
      O(full, 1); O(aT, a); O(aG, b);
      upd(m95, l, 1.6, 95, '', cam); upd(m40, l, 2.4, 40, '약 ', cam);
    };
  }

  /* ---------- 카메라 ---------- */
  /* 기본: 한 점을 두고 천천히 밀어 들어간다 */
  function push(fx, fy, s0, s1) {
    return function (l, d) { return { fx: fx, fy: fy, sx: fx, sy: fy, s: lerp(s0, s1, smooth(seg(l, -0.6, d + 0.6))) }; };
  }
  /* 가까이에서 시작해 천천히 물러난다 */
  function pull(fx, fy, s0, dur) {
    return function (l) { var e = 1 - Math.pow(1 - seg(l, -0.6, dur), 3); return { fx: fx, fy: fy, sx: lerp(CX, fx, e), sy: lerp(CY, fy, e), s: s0 * Math.pow(1 / s0, e) + 0.012 * seg(l, 0, 6) }; };
  }
  /* 끝에서 한 점으로 확대해 들어감 (다음 장면과 이어짐) */
  function zoomOut(base, px, py, sEnd) {
    return function (l, d) {
      var c = base(l, d), e = eio(seg(l, d - ZOUT, d));
      if (e <= 0) return c;
      return { fx: lerp(c.fx, px, e), fy: lerp(c.fy, py, e), sx: lerp(c.sx, CX, e), sy: lerp(c.sy, CY, e), s: c.s * Math.pow(sEnd / c.s, e), z: e };
    };
  }
  /* 시작에서 한 점 확대 상태로부터 빠져나옴 */
  function zoomIn(base, px, py, sStart, dur) {
    return function (l, d) {
      var c = base(l, d), e = eio(seg(l, 0, dur));
      if (e >= 1) return c;
      return { fx: lerp(px, c.fx, e), fy: lerp(py, c.fy, e), sx: lerp(CX, c.sx, e), sy: lerp(CY, c.sy, e), s: sStart * Math.pow(c.s / sStart, e), z: 1 - e };
    };
  }
  var bcFocus = { x: BC2.x0 + BC2.fc * BC2.p, y: BC2.y0 + BC2.fr * BC2.p };
  var vFocus = VV.p(VHOT[1][0], VHOT[1][1], 1);

  /* ko = 한국어 요약 제목, title = 논문 원제. sfx: [장면 안 시각(초), 효과음, 인자] — 음수는 전환 소리 */
  var PAPERS = [
    {
      key: 'voc', name: '휘발성유기화합물', accent: P.green, oa: false,
      journal: 'Atmospheric Environment', year: '2026', cite: 'Atmospheric Environment 369, 121807 (2026)',
      ko: '측정 차량과 드론을 결합해 산업단지의 VOC 배출원을 구분한 연구',
      title: 'Advancing VOC management: A mobile and drone-based approach for industrial emission monitoring',
      authors: '<em>Cheonwoong Kang</em>, Hyunjun Shin, Hyunjeong Seo, <em>Hanjin Yoo</em>, <em>Ki-Joon Jeon</em>',
      auNote: '공동 제1저자 Kang, Shin · 교신저자 Jeon',
      note: '화면의 지도·막대는 이해를 돕기 위한 개념도이며, 실제 측정값은 논문 원문에 있습니다.',
      doi: 'https://doi.org/10.1016/j.atmosenv.2026.121807',
      scenes: [
        { title: '시설이 밀집한 산업단지', cap: '안산의 B 국가산업단지입니다. 15.4 km²에 중소 제조시설 약 9,000곳이 모여 있어\n휘발성유기화합물(VOC)의 배출원을 특정하기 어렵습니다.', dur: 5.2, inT: 'fade', build: vcPark, m: [0.95, -70, 232],
          cam: pull(600, 500, 1.7, 3.6), sfx: [[-0.35, 'whoosh'], [1.0, 'count', 1.5], [2.45, 'ping', 5]] },
        { title: '차량 이동 측정', cap: '선택이온유동관 질량분석기(SIFT-MS)를 실은 측정 차량이\n약 80 km를 주행하며 4초마다 공기를 분석했습니다.', dur: 5.8, inT: 'fade', build: vcDrive, m: [0.9, -40, 262],
          cam: function (l) {
            var a = K.polyAt(VSAMP, vDrive(l)), p = VV.p(a[0], a[1], 0), e = eio(seg(l, 0, 1.2)) * (1 - eio(seg(l, 3.9, 5.6)));
            return { fx: lerp(600, p[0], 0.16 * e), fy: lerp(500, p[1], 0.16 * e), sx: 600, sy: 500, s: 1.012 + 0.1 * e };
          }, sfx: [[-0.35, 'whoosh'], [0.4, 'count', 4.2], [0.8, 'ping', 0]] },
        { title: '우선 조사 지역 선정', cap: '공간 통계 분석으로 고농도 구간이 밀집한 곳을 찾아\n우선 조사 지역 세 곳을 정했습니다.', dur: 5.6, inT: 'fade', build: vcHot, m: [0.9, -40, 262],
          cam: zoomOut(push(600, 500, 1.012, 1.03), vFocus[0], vFocus[1], 2.3), sfx: [[-0.35, 'whoosh'], [1.8, 'ping', 0], [2.2, 'ping', 3], [2.6, 'ping', 7]] },
        { title: '드론 상공 측정', cap: '드론이 세 지역의 상공 20–30 m에서 총휘발성유기화합물(TVOC) 농도가 높은 지점을 찾아\n공기 시료를 채취하고, 같은 질량분석기로 분석했습니다.', dur: 5.8, inT: 'match', build: vcDrone, m: [0.92, -50, 226],
          cam: zoomIn(push(640, 500, 1.0, 1.03), 650, 480, 1.9, 1.7), sfx: [[0, 'boom'], [1.05, 'ping', 0], [2.8, 'ping', 5], [3.5, 'ping', 7]] },
        { title: '지역별 화학 조성', cap: '지상과 상공에서 같은 화학 조성이 확인되었고,\n인접한 세 지점은 서로 다른 조성으로 구분되었습니다.', dur: 5.4, inT: 'fade', build: vcProfile, m: [1, 0, 0],
          cam: push(600, 450, 1.0, 1.015), sfx: [[-0.4, 'whoosh'], [1.75, 'ping', 0], [2.05, 'ping', 3], [2.35, 'ping', 7]] }
      ]
    },
    {
      key: 'bc', name: '블랙카본', accent: P.amber, oa: true,
      journal: 'Nature Communications', year: '2025', cite: 'Nature Communications 16, 10187 (2025)',
      ko: '핵이 여러 개인 블랙카본 입자가 빛을 더 많이 흡수한다는 것을 밝힌 연구',
      title: 'Locating the missing absorption enhancement due to multi-core black carbon aerosols',
      authors: 'Xiyao Chen, Joseph Ching, Feng Wu, Hitoshi Matsui, Mark Z. Jacobson, Fan Zhang, Yuanyuan Wang, Zexuan Zhang, Dantong Liu, Shupeng Zhu, Yinon Rudich, Zongbo Shi, <em>Hanjin Yoo</em>, <em>Ki-Joon Jeon</em>, Weijun Li',
      doi: 'https://doi.org/10.1038/s41467-025-65079-2',
      scenes: [
        { title: '기존 계산 방식', cap: '지금까지 기후 모델은 블랙카본 입자 하나에\n핵이 하나만 있는 것으로 계산해 왔습니다.', dur: 5.2, inT: 'fade', build: bcModel, m: [0.98, -108, 157],
          cam: zoomOut(push(BC1.x, BC1.y, 1.0, 1.04), BC1.x, BC1.y, MATCH_R / BC1.R), sfx: [[-0.35, 'whoosh'], [1.85, 'ping', 0]] },
        { title: '핵이 여러 개인 입자', cap: '산불 연기를 관측한 결과,\n블랙카본 입자의 21%에는 핵이 여러 개 있었습니다.', dur: 5.4, inT: 'match', build: bcShare, m: [1.25, -578, -24],
          cam: zoomIn(push(860, 450, 1.0, 1.03), bcFocus.x, bcFocus.y, MATCH_R / BC2.r, 1.7), sfx: [[0, 'boom'], [1.6, 'count', 1.8], [2.1, 'ping', 5]] },
        { title: '빛 흡수 1.81배', cap: '핵이 여러 개인 큰 입자는 핵이 하나인 것으로 계산했을 때보다\n빛을 1.81배 흡수합니다.', dur: 5.8, inT: 'fade', build: bcRatio, m: [1, -100, 150],
          cam: zoomOut(push(600, 450, 1.0, 1.02), BC3.rx, BC3.y, 320 / BC3.R), sfx: [[-0.4, 'whoosh'], [2.1, 'count', 1.4], [2.6, 'ping', 5]] },
        { title: '전 지구 영향', cap: '이 효과를 전 지구 모델에 반영하면 에어로졸의 빛 흡수가 19% 늘어납니다.\n산불의 영향을 받는 지역에서 증가 폭이 특히 큽니다.', dur: 5.6, inT: 'match', build: bcGlobe, m: [1.15, -355, 12],
          cam: zoomIn(push(BC4.x, BC4.y, 1.0, 1.03), BC4.x, BC4.y, 320 / BC4.R, 1.7), sfx: [[0, 'boom'], [1.9, 'count', 1.5], [2.4, 'ping', 5]] }
      ]
    },
    {
      key: 'amp', name: '미세플라스틱', accent: TEAL, oa: true,
      journal: 'Environment International', year: '2026', cite: 'Environment International 212, 110288 (2026)',
      ko: '도시 대기 중 흡입성 미세플라스틱을 단일 입자 단위로 분석한 연구',
      title: 'Inhalable airborne microplastics in urban air: single-particle evidence of diurnal variability and physicochemical characteristics',
      authors: '<em>Hanjin Yoo</em>, Haeju Lee, <em>Jonghyeon Park</em>, <em>Yen Thi-Hoang Le</em>, <em>Cheonwoong Kang</em>, Young-Chul Song, Chul-Un Ro, Liang Xu, Weijun Li, <em>Ki-Joon Jeon</em>',
      doi: 'https://doi.org/10.1016/j.envint.2026.110288',
      scenes: [
        { title: '도시 대기 중 미세플라스틱', cap: '도시 대기 중 미세먼지(PM10)에는 미세플라스틱도 포함되어 있습니다.\n그 농도와 특성을 조사했습니다.', dur: 5.2, inT: 'fade', build: amAir, m: [1.05, -263, 116],
          cam: zoomOut(push(600, 450, 1.0, 1.04), AM1.x, AM1.y, MATCH_R / AM1.s), sfx: [[-0.35, 'whoosh'], [1.3, 'ping', 0], [2.0, 'ping', 5]] },
        { title: '단일 입자 분석', cap: '형광 현미경, 라만 분광, 전자현미경을 함께 써서\n입자를 하나씩 분석했습니다.', dur: 6.0, inT: 'match', build: amLens, m: [1, -230, 172],
          cam: zoomIn(push(AM2.x, AM2.y, 1.0, 1.02), AM2.x, AM2.y, MATCH_R / AM2.s, 1.5), sfx: [[0, 'boom'], [0.7, 'ping', 0], [1.95, 'ping', 3], [3.3, 'ping', 7]] },
        { title: '야간 농도 증가', cap: '공기 1㎥에서 평균 약 1,300개가 확인되었고,\n야간 농도는 주간보다 약 60% 높았습니다.', dur: 5.8, inT: 'fade', build: amNight, m: [1, -100, 262],
          cam: push(700, 560, 1.0, 1.03), sfx: [[-0.4, 'whoosh'], [0.5, 'count', 1.2], [2.6, 'count', 1.2]] },
        { title: '입자 크기 분포', cap: '입자의 95%는 10㎛보다 작았고, 약 40%는 2.5㎛보다 작았습니다.\n대기 중 농도는 주로 기상 조건에 따라 달라졌습니다.', dur: 5.6, inT: 'fade', build: amSize, m: [0.86, -16, 353],
          cam: push(600, 560, 1.0, 1.015), sfx: [[-0.4, 'whoosh'], [1.8, 'count', 1.1], [2.6, 'count', 1.1]] }
      ]
    }
  ];
  var XT = { fade: 0.55, match: 0.22 };
  var PARA = [['back', 0.55, 0.5], ['mid', 1, 1], ['front', 1.3, 1.8]]; /* 층, 확대 비율, 흐름 비율 */

  var AUD = window.FEETAudio || null;
  for (var pi0 = 0; pi0 < PAPERS.length; pi0++) {
    var pp0 = PAPERS[pi0], acc = 0;
    pp0.starts = [];
    for (var s0 = 0; s0 < pp0.scenes.length; s0++) { pp0.starts.push(acc); acc += pp0.scenes[s0].dur; }
    pp0.total = acc;
    pp0.cues = AUD ? AUD.flatten(pp0.scenes, pp0.starts, acc) : [];
  }

  var ICON_EXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';

  /* =========================================================
     플레이어
     ========================================================= */
  function Player(root) {
    var self = this;
    this.root = root;
    this.pi = 0; this.t = 0; this.cur = -1;
    this.playing = false; this.userPaused = false; this.inView = false; this.debug = false;
    this.raf = 0; this.last = 0; this.intro = 1;
    this.nid = 0;

    root.className += ' pm-on' + (reduced ? ' pm-still' : '') + (MOB ? ' pm-tall' : '');
    var fb = root.querySelector('.pm-fallback');
    if (fb) fb.hidden = true;

    this.tabs = root.querySelectorAll('[role="tab"]');
    this.panel = root.querySelector('[role="tabpanel"]');
    var screen = this.screen = root.querySelector('.pm-screen');
    var info = this.info = root.querySelector('.pm-info');
    screen.tabIndex = 0;
    screen.setAttribute('role', 'group');
    screen.setAttribute('aria-roledescription', '모션 그래픽');

    /* SVG */
    var svg = el('svg', { viewBox: '0 0 ' + SW + ' ' + SH, 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    screen.appendChild(svg);
    D = S.defs(svg);
    moreDefs();
    var defs = this.defs = D.node;
    rect(svg, 0, 0, SW, SH, D.bg);

    var ctx = { defs: defs, id: function (p) { self.nid++; return 'pm' + p + self.nid; } };
    var stageG = this.stageG = el('g', {}, svg);

    /* 장면 짓기 */
    for (var i = 0; i < PAPERS.length; i++) {
      var pp = PAPERS[i], pg = el('g', {}, stageG);
      pp.g = pg; pp.built = [];
      for (var j = 0; j < pp.scenes.length; j++) {
        var sd = pp.scenes[j];
        var sg = el('g', {}, pg);
        rect(sg, -10, -10, SW + 20, SH + 20, D.bg);
        var layers = {};
        for (var q = 0; q < PARA.length; q++) layers[PARA[q][0]] = grp(sg);
        var hud = el('g', {}, sg);
        pp.built.push({ g: sg, layers: layers, hud: hud, def: sd, upd: sd.build(layers, hud, ctx) });
      }
    }

    /* 정보 패널 */
    info.innerHTML =
      '<div class="pm-meta"><span class="pm-chip pm-jr"></span><span class="pm-chip pm-yr"></span><span class="pm-chip pm-oa">원문 무료 공개</span></div>' +
      '<h3 class="pm-ko"></h3>' +
      '<p class="pm-ti" lang="en"></p>' +
      '<div class="pm-aublock"><p class="pm-au" lang="en"></p><p class="pm-aunote"></p></div>' +
      '<div class="pm-now"><p class="pm-scene"><b></b><span></span></p><p class="pm-cap" aria-live="polite"></p></div>' +
      '<div class="pm-ctrl"><button type="button" class="pm-btn pm-play"></button><ol class="pm-chips" aria-label="장면 목록"></ol>' +
      '<button type="button" class="pm-btn pm-restart" aria-label="처음부터 다시 보기">' + K.ICON_RESTART + '</button>' +
      '<a class="pm-doi" target="_blank" rel="noopener"><span>원문 보기</span>' + ICON_EXT + '</a></div>' +
      '<p class="pm-note"></p>';
    this.q = function (s) { return info.querySelector(s); };
    this.nowEl = this.q('.pm-now');
    this.playBtn = this.q('.pm-play');
    this.restartBtn = this.q('.pm-restart');
    if (reduced) { this.playBtn.hidden = true; this.restartBtn.hidden = true; }
    this.chipsOl = this.q('.pm-chips');
    /* 소리(기본 꺼짐) — 스피커 버튼은 '원문 보기' 앞에 */
    this.snd = AUD ? AUD.attach({ theme: PAPERS[0].key, screen: screen, ctrl: this.q('.pm-ctrl'), before: this.q('.pm-doi'), btnClass: 'pm-btn' }) : null;

    this.playBtn.addEventListener('click', function () {
      if (self.userPaused || self.debug) { self.userPaused = false; self.debug = false; }
      else self.userPaused = true;
      self.sync();
    });
    this.restartBtn.addEventListener('click', function () { self.restart(); });

    /* 탭 */
    for (i = 0; i < this.tabs.length; i++) {
      (function (idx) {
        var tb = self.tabs[idx];
        tb.addEventListener('click', function () { self.select(idx, true); });
        tb.addEventListener('keydown', function (e) {
          var k = e.key, n = self.tabs.length, to = -1;
          if (k === 'ArrowRight' || k === 'ArrowDown') to = (idx + 1) % n;
          else if (k === 'ArrowLeft' || k === 'ArrowUp') to = (idx + n - 1) % n;
          else if (k === 'Home') to = 0;
          else if (k === 'End') to = n - 1;
          if (to < 0) return;
          e.preventDefault();
          self.select(to, true);
          self.tabs[to].focus();
        });
      })(i);
    }
    /* 탭 = 재생/일시정지, 좌우 스와이프 = 이전/다음 장면 (motion.js 의 도우미) */
    if (K.gestures) K.gestures(screen,
      function () { if (!reduced) self.playBtn.click(); },
      function (dir) { var n = PAPERS[self.pi].scenes.length; self.go((self.cur + (dir > 0 ? 1 : n - 1)) % n); });
    screen.addEventListener('keydown', function (e) {
      var k = e.key, n = PAPERS[self.pi].scenes.length;
      if (k === 'ArrowRight' || k === 'ArrowLeft') {
        e.preventDefault();
        self.go((self.cur + (k === 'ArrowRight' ? 1 : n - 1)) % n);
      } else if (k === ' ' || k === 'Spacebar' || k === 'Enter') {
        e.preventDefault();
        if (!reduced) self.playBtn.click();
      } else if (k === 'Home') {
        e.preventDefault(); self.restart();
      }
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { self.inView = en[0].isIntersecting; self.sync(); }, { threshold: 0.3 }).observe(screen);
    } else this.inView = true;
    document.addEventListener('visibilitychange', function () { self.sync(); });

    /* 시작 논문: ?paper= 또는 #paper- */
    var start = 0, mp = /[?&]paper=([a-z]+)/.exec(location.search), mh = /^#paper-([a-z]+)$/.exec(location.hash);
    var key = mp ? mp[1] : mh ? mh[1] : null;
    for (i = 0; i < PAPERS.length; i++) if (PAPERS[i].key === key) start = i;
    var mt = /[?&]t=([0-9.]+)/.exec(location.search);
    this.select(start, false);
    if (mt) { this.debug = true; this.intro = 1; this.t = mod(parseFloat(mt[1]) || 0, PAPERS[this.pi].total); this.render(); this.sync(); }

    window.addEventListener('hashchange', function () { self.fromHash(); });
    /* 같은 해시를 다시 눌러도 처음부터 */
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href*="#paper-"]') : null;
      if (!a) return;
      var m = /#paper-([a-z]+)$/.exec(a.getAttribute('href'));
      if (!m || a.pathname.replace(/^.*\//, '') !== location.pathname.replace(/^.*\//, '')) return;
      if (location.hash === '#paper-' + m[1]) {
        e.preventDefault();
        self.fromHash();
        var tb = document.getElementById('paper-' + m[1]);
        if (tb) tb.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
    });
  }

  Player.prototype.fromHash = function () {
    var m = /^#paper-([a-z]+)$/.exec(location.hash);
    if (!m) return;
    for (var i = 0; i < PAPERS.length; i++) if (PAPERS[i].key === m[1]) { this.select(i, false); this.restart(); }
  };

  Player.prototype.select = function (i, user) {
    var self = this, pp = PAPERS[i];
    this.pi = i;
    for (var k = 0; k < this.tabs.length; k++) {
      var on = k === i;
      this.tabs[k].setAttribute('aria-selected', on ? 'true' : 'false');
      this.tabs[k].tabIndex = on ? 0 : -1;
    }
    this.panel.setAttribute('aria-labelledby', this.tabs[i].id);
    this.root.style.setProperty('--pm-acc', pp.accent);
    this.root.setAttribute('data-paper', pp.key);
    for (k = 0; k < PAPERS.length; k++) vis(PAPERS[k].g, k === i);
    if (user && history.replaceState) { try { history.replaceState(null, '', '#paper-' + pp.key); } catch (e) { /* 무시 */ } }

    /* 패널 */
    this.q('.pm-jr').textContent = pp.journal;
    this.q('.pm-yr').textContent = pp.year;
    this.q('.pm-oa').hidden = !pp.oa;
    this.q('.pm-ti').textContent = pp.title;
    this.q('.pm-ko').textContent = pp.ko;
    this.q('.pm-au').innerHTML = pp.authors;
    var aun = this.q('.pm-aunote'), note = this.q('.pm-note');
    aun.textContent = pp.auNote || ''; aun.hidden = !pp.auNote;
    note.textContent = pp.note || ''; note.hidden = !pp.note;
    var doi = this.q('.pm-doi');
    doi.href = pp.doi;
    doi.setAttribute('aria-label', '원문 보기: ' + pp.cite + ' (새 창)');
    this.root.style.setProperty('--pm-n', pp.scenes.length);
    if (this.snd) this.snd.theme(pp.key);
    this.screen.setAttribute('aria-label', pp.name + ' 논문 ' + Math.round(pp.total) + '초 모션. ' + (reduced
      ? '장면 버튼이나 좌우 화살표 키로 장면을 넘겨 볼 수 있습니다.'
      : '스페이스 키나 탭으로 재생과 일시정지, 좌우 화살표 키나 옆으로 밀어 장면 이동.'));
    this.chipsOl.innerHTML = '';
    this.chips = []; this.bars = [];
    for (k = 0; k < pp.scenes.length; k++) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'pm-chip-btn';
      b.setAttribute('aria-label', '장면 ' + (k + 1) + ', ' + pp.scenes[k].title + (reduced ? ' 보기' : '부터 보기'));
      b.innerHTML = '<span class="n">0' + (k + 1) + '</span><span class="t">' + pp.scenes[k].title + '</span><span class="bar" aria-hidden="true"><i></i></span>';
      (function (idx) { b.addEventListener('click', function () { self.go(idx); }); })(k);
      li.appendChild(b); this.chipsOl.appendChild(li);
      this.chips.push(b); this.bars.push(b.querySelector('.bar i'));
    }
    this.cur = -1;
    this.debug = false;
    this.t = reduced ? this.stillTime(0) : XT.fade;
    this.intro = reduced ? 1 : 0;
    this.render();
    this.sync();
  };

  Player.prototype.restart = function () {
    this.t = reduced ? this.stillTime(0) : XT.fade;
    this.intro = reduced ? 1 : 0;
    this.userPaused = false; this.debug = false;
    this.render(); this.sync();
  };

  Player.prototype.stillTime = function (i) {
    var pp = PAPERS[this.pi];
    return pp.starts[i] + pp.scenes[i].dur - MIN_STILL;
  };

  Player.prototype.go = function (i) {
    var pp = PAPERS[this.pi];
    this.t = reduced ? this.stillTime(i) : pp.starts[i] + (i === 0 ? XT.fade : 0.1);
    this.render();
    this.sync();
    if (reduced && this.snd) this.snd.sfx('whoosh');
  };

  Player.prototype.sync = function () {
    var want = !reduced && !this.debug && !this.userPaused && this.inView && !document.hidden;
    var self = this;
    if (want && !this.playing) {
      this.playing = true; this.last = 0;
      this.raf = requestAnimationFrame(function (ts) { self.tick(ts); });
    } else if (!want && this.playing) {
      this.playing = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    var showPause = this.playing || (!this.userPaused && !this.debug && !this.inView);
    this.playBtn.innerHTML = showPause ? K.ICON_PAUSE : K.ICON_PLAY;
    this.playBtn.setAttribute('aria-label', showPause ? '일시정지' : '재생');
    this.root.className = this.root.className.replace(' pm-paused', '') + (showPause ? '' : ' pm-paused');
    this.root.classList.toggle('pm-held', this.userPaused && !this.debug);
    if (this.snd) this.snd.active(this.playing);
  };

  Player.prototype.tick = function (ts) {
    if (!this.playing) return;
    var self = this, tot = PAPERS[this.pi].total;
    var dt = this.last ? Math.min(ts - this.last, 60) / 1000 : 0;
    this.last = ts;
    var prev = this.t;
    this.t += dt;
    this.intro = Math.min(1, this.intro + dt / 0.6);
    if (this.t >= tot) this.t -= tot;
    if (this.snd && dt > 0) this.snd.cues(prev, this.t, PAPERS[this.pi].cues, tot);
    this.render();
    this.raf = requestAnimationFrame(function (t2) { self.tick(t2); });
  };

  Player.prototype.render = function () {
    var pp = PAPERS[this.pi], sc = pp.scenes, n = sc.length, tot = pp.total, t = this.t, i, q;
    O(this.stageG, eio(this.intro));
    for (i = 0; i < n; i++) {
      var b = pp.built[i], d = sc[i].dur;
      var xin = XT[sc[i].inT], nxt = sc[(i + 1) % n].inT, xout = XT[nxt];
      var l = t - pp.starts[i];
      if (l < -xin) l += tot; else if (l > d + xout) l -= tot;
      if (l < -xin || l > d + xout) { vis(b.g, false); continue; }
      /* 들어오기 */
      var o = 1;
      if (sc[i].inT === 'fade') o *= eio(seg(l, -xin, xin));
      else o *= seg(l, -xin, xin);
      /* 나가기 */
      if (nxt === 'fade') o *= 1 - eio(seg(l, d - xout, d + xout));
      else o *= 1 - seg(l, d - xout, d + xout);
      if (o <= 0.001) { vis(b.g, false); continue; }
      vis(b.g, true);
      O(b.g, o);
      /* 카메라 + 패럴랙스 */
      var cam = sc[i].cam(l, d);
      var drift = -14 * seg(l, -xin, d + xout);
      cam.dx = drift;
      var m0 = MOB ? sc[i].m : MZ, z = cam.z || 0;
      cam.m = [lerp(m0[0], MZ[0], z), lerp(m0[1], MZ[1], z), lerp(m0[2], MZ[2], z)];
      for (q = 0; q < PARA.length; q++) {
        var lay = b.layers[PARA[q][0]], k = PARA[q][1];
        var s = 1 + (cam.s - 1) * k;
        lay.setAttribute('transform', 'translate(' + f2(cam.m[1] + cam.m[0] * cam.sx + drift * PARA[q][2]) + ' ' + f2(cam.m[2] + cam.m[0] * cam.sy) + ') scale(' + (s * cam.m[0]).toFixed(4) + ') translate(' + f2(-cam.fx) + ' ' + f2(-cam.fy) + ')');
      }
      b.upd(l, cam, d);
    }
    var cur = 0;
    for (i = 0; i < n; i++) if (t >= pp.starts[i]) cur = i;
    for (i = 0; i < this.bars.length; i++) {
      var p = i < cur ? 1 : i > cur ? 0 : seg(t, pp.starts[i], pp.starts[i] + sc[i].dur);
      if (reduced) p = i === cur ? 1 : 0;
      this.bars[i].style.transform = 'scaleX(' + f2(p) + ')';
    }
    if (cur !== this.cur) this.setCap(cur);
  };

  Player.prototype.setCap = function (i) {
    var self = this, first = this.cur < 0, sd = PAPERS[this.pi].scenes[i];
    this.cur = i;
    for (var k = 0; k < this.chips.length; k++) {
      if (k === i) this.chips[k].setAttribute('aria-current', 'step');
      else this.chips[k].removeAttribute('aria-current');
    }
    if (K.chipIntoView) K.chipIntoView(this.chipsOl, this.chips[i]);
    function put() {
      self.q('.pm-scene b').textContent = '0' + (i + 1);
      self.q('.pm-scene span').textContent = sd.title;
      var cap = self.q('.pm-cap'), parts = sd.cap.split('\n');
      cap.innerHTML = '';
      for (var j = 0; j < parts.length; j++) {
        if (j) { cap.appendChild(document.createTextNode(' ')); cap.appendChild(document.createElement('br')); }
        cap.appendChild(document.createTextNode(parts[j]));
      }
      self.nowEl.className = 'pm-now';
    }
    if (first || reduced) { put(); return; }
    this.nowEl.className = 'pm-now swap';
    clearTimeout(this.capT);
    this.capT = setTimeout(put, 200);
  };

  var player;
  try { player = new Player(root); } catch (err) { if (window.console) console.error(err); }
  window.__pmotion = {
    player: player, papers: PAPERS,
    seek: function (key, t) {
      if (!player) return;
      for (var i = 0; i < PAPERS.length; i++) if (PAPERS[i].key === key && i !== player.pi) player.select(i, false);
      player.debug = true; player.intro = 1; player.t = mod(t, PAPERS[player.pi].total); player.render(); player.sync();
    }
  };
})();

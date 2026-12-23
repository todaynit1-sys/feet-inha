/* FEET Lab — 연구 흐름도 무대 v2 (research.html #flow)
   하나로 이어진 입체 세계 위의 다섯 받침(현장·측정·분석·추적·활용)을 카메라가 따라간다. 순수 SVG + JS.
   motion-audio.js(FEETAudio, 테마 'flow') → scene-kit.js(FEETScene) → motion.js(FEETMotionKit) 다음에 불러온다.
   - 받침마다 자기 좌표(가운데 0,0 / 한 변 5칸 / 1칸 = 100)로 한 번만 그리고, 가로·세로 화면에 따라
     받침의 자리(LAY)만 바꾼다. 가로는 위아래로 엇갈린 배치, 세로는 아래로 내려가는 계단 배치.
   - viewBox 는 무대의 실제 픽셀 크기와 같다. 카메라 배율 s 가 곧 화면 배율이다.
   - 이름표는 카메라 밖(화면 좌표)에 두어 배율과 상관없이 글자 크기가 일정하다.
   마크업: <div class="fstage" data-flow><ol class="fs-fallback">…</ol></div>
   디버그: ?flow=12.5 → 그 시각에서 멈춘 화면. window.__flow.seek(초), __flow.focus(단계번호 1–5), __flow.overview() */
(function () {
  'use strict';

  var K = window.FEETMotionKit, G = window.FEETScene;
  var ROOT = document.querySelector('[data-flow]');
  if (!K || !G || !ROOT) return;

  var el = K.el, clamp = K.clamp, seg = K.seg, eo = K.eo, rnd = K.rnd, f2 = K.f2, lerp = K.lerp, mod = K.mod, vis = K.vis;
  var P = G.P, box = G.box, tile = G.tile, poly = G.poly, cyl = G.cyl, mix = G.mix;
  var reduced = K.reduced, AUD = window.FEETAudio || null;
  var V = G.view(0, 0, 100);

  /* 같은 값이면 DOM 을 건드리지 않는다 */
  function S(n, k, v) {
    if (typeof v === 'number') v = f2(v);
    var key = '_' + k;
    if (n[key] === v) return;
    n[key] = v;
    n.setAttribute(k, v);
  }
  function O(n, v) { S(n, 'opacity', clamp(v, 0, 1)); }
  function T(n, x, y, s) { S(n, 'transform', 'translate(' + f2(x) + ' ' + f2(y) + ')' + (s == null ? '' : ' scale(' + f2(s) + ')')); }
  function eio(p) { return p * p * p * (p * (p * 6 - 15) + 10); }   /* 시작과 끝이 모두 부드럽다 */
  function txt(parent, s, size, fill, w, anchor) {
    var n = el('text', { 'font-size': size, fill: fill, 'font-family': G.FONT, 'font-weight': w, 'text-anchor': anchor || 'start', 'letter-spacing': '-0.02em' }, parent);
    n.textContent = s;
    return n;
  }

  /* =========================================================
     작은 도형
     ========================================================= */
  var WHITE = { top: '#EEF3F7', left: '#BCCAD7', right: '#8FA3B6' };
  var STEEL = { top: '#8EA4B8', left: '#5E788F', right: '#435B71' };
  var DESK = { top: '#4A6A87', left: '#2F4C66', right: '#223A50' };
  var DARK = { top: P.topD, left: P.leftD, right: P.rightD };

  function shadow(g, x, y, rx, o) {
    var p = V.p(x, y, 0);
    return el('ellipse', { cx: f2(p[0]), cy: f2(p[1]), rx: rx, ry: f2(rx * 0.56), fill: '#06101A', opacity: o || 0.34 }, g);
  }
  function tree(g, D, x, y, k) {
    var p = V.p(x, y, 0);
    shadow(g, x + 0.06, y + 0.02, 17 * k, 0.4);
    el('rect', { x: f2(p[0] - 2 * k), y: f2(p[1] - 14 * k), width: f2(4 * k), height: f2(14 * k), fill: '#2A3A3A' }, g);
    el('ellipse', { cx: f2(p[0]), cy: f2(p[1] - 28 * k), rx: f2(15 * k), ry: f2(19 * k), fill: D.sTree }, g);
  }
  /* 서 있는 사람 */
  function person(g, D, x, y, k, fill) {
    var p = V.p(x, y, 0), w = 11 * k, h = 42 * k;
    shadow(g, x + 0.05, y, 16 * k, 0.4);
    el('path', { d: 'M' + f2(p[0] - w * 0.72) + ' ' + f2(p[1]) + 'L' + f2(p[0] - w) + ' ' + f2(p[1] - h + w) + 'Q' + f2(p[0] - w) + ' ' + f2(p[1] - h) + ' ' + f2(p[0]) + ' ' + f2(p[1] - h) + 'Q' + f2(p[0] + w) + ' ' + f2(p[1] - h) + ' ' + f2(p[0] + w) + ' ' + f2(p[1] - h + w) + 'L' + f2(p[0] + w * 0.72) + ' ' + f2(p[1]) + 'Q' + f2(p[0]) + ' ' + f2(p[1] + w * 0.5) + ' ' + f2(p[0] - w * 0.72) + ' ' + f2(p[1]) + 'Z', fill: fill || D.body }, g);
    el('circle', { cx: f2(p[0]), cy: f2(p[1] - h - 8 * k), r: f2(8.5 * k), fill: D.sSkin }, g);
  }
  /* 창문이 있는 건물 */
  function tower(g, x, y, w, d, h, seed, c) {
    box(g, V, x, y, 0, w, d, h, c);
    tile(g, V, x + 0.08, y + 0.08, w - 0.16, d - 0.16, { fill: '#1B3146', opacity: 0.55 }, h);
    var n = Math.floor((h - 0.2) / 0.27);
    for (var i = 0; i < n; i++) {
      var z = 0.18 + i * 0.27;
      (function (row) {
        G.windows(g, V, x, y, z, w, d, 'L', 4, 0.13, function (q) { return rnd(seed * 31 + row * 7 + q) > 0.5; }, P.lit);
        G.windows(g, V, x, y, z, w, d, 'R', 4, 0.13, function (q) { return rnd(seed * 17 + row * 5 + q + 90) > 0.58; }, '#CFA765');
      })(i);
    }
  }
  /* 벽면(y 가 일정한 면)에 그리는 사각형: x0–x1, z0–z1 */
  function wallY(g, y, x0, x1, z0, z1, attrs) { return poly(g, V, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], attrs); }
  function wallX(g, x, y0, y1, z0, z1, attrs) { return poly(g, V, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], attrs); }
  /* 받침: 두께 있는 판. 윗면 가장자리를 밝게 깎아 빛을 받게 한다 */
  function plate(g, D, top) {
    var c = V.p(0, 0, -0.42);
    el('ellipse', { cx: c[0], cy: c[1] + 26, rx: 560, ry: 325, fill: D.under }, g);
    box(g, V, -2.5, -2.5, -0.42, 5, 5, 0.42, { top: '#4A6B88', left: D.plateL, right: D.plateR });
    tile(g, V, -2.46, -2.46, 4.92, 4.92, { fill: top });
  }
  function street(g, x, y, w, d) { tile(g, V, x, y, w, d, { fill: '#122638' }); }
  function dashes(g, x, y, len, along) {
    for (var a = 0.12; a < len - 0.1; a += 0.42) {
      if (along === 'x') tile(g, V, x + a, y - 0.018, 0.2, 0.036, { fill: '#7F96AB', opacity: 0.7 });
      else tile(g, V, x - 0.018, y + a, 0.036, 0.2, { fill: '#7F96AB', opacity: 0.7 });
    }
  }

  /* =========================================================
     받침별 장면. 각 함수는 upd(c) 를 돌려준다.
     c.g(a, b): 이 단계가 시작되고 a–b 초 사이에 0 → 1 (전체 보기에서는 항상 1)
     c.u: 단계 시각(초), c.m: 계속 흐르는 시계(초), c.act: 초점 정도 0–1
     ========================================================= */

  /* 01 현장: 공장과 굴뚝, 도시 건물, 연기 */
  function bSite(g, D) {
    var i;
    plate(g, D, '#1E3A53');
    street(g, -1.12, -2.46, 0.44, 4.92); dashes(g, -0.9, -2.46, 4.92, 'y');
    street(g, -0.68, -0.34, 3.14, 0.44); dashes(g, -0.6, -0.12, 3.0, 'x');
    /* 도시: 왼쪽 뒤 가장자리 */
    var city = [[-2.3, -2.3, 0.92, 0.86, 1.75], [-2.3, -1.26, 0.92, 0.94, 2.3], [-2.3, -0.12, 0.92, 0.8, 1.25], [-2.3, 0.88, 0.92, 0.7, 1.6], [-2.3, 1.74, 0.92, 0.56, 0.8]];
    for (i = 0; i < city.length; i++) tower(g, city[i][0], city[i][1], city[i][2], city[i][3], city[i][4], i + 3, i % 2 ? { top: '#46667F', left: '#2F4E69', right: '#213C54' } : null);
    /* 산업단지: 굴뚝은 공장 뒤에 세운다 */
    tile(g, V, -0.56, -2.34, 2.9, 1.9, { fill: '#172E43' });
    var s1 = cyl(g, V, D, 0.0, -2.0, 0, 0.15, 2.75, { hole: true, r2: 0.115 });
    var s2 = cyl(g, V, D, 0.75, -2.05, 0, 0.12, 2.2, { hole: true, r2: 0.09 });
    [s1, s2].forEach(function (s, k) {   /* 굴뚝 띠 */
      var y = s.top[1] + 26, r = s.rx * 1.02;
      el('path', { d: 'M' + f2(s.top[0] - r) + ' ' + f2(y) + 'q' + f2(r) + ' ' + f2(r * 0.7) + ' ' + f2(r * 2) + ' 0v14q' + f2(-r) + ' ' + f2(r * 0.7) + ' ' + f2(-r * 2) + ' 0Z', fill: k ? '#C9D5DF' : '#D9835F', opacity: 0.85 }, g);
    });
    G.plant(g, V, D, -0.4, -1.75, 2.5, 1.2, 0.82, { teeth: 4, lit: true, nL: 7, nR: 3, seed: 2 });
    /* 저장 탱크와 낮은 창고 */
    shadow(g, 0.05, 0.85, 62, 0.35); shadow(g, 1.05, 0.85, 62, 0.35);
    cyl(g, V, D, 0.0, 0.8, 0, 0.36, 0.62, { fill: D.metal, top: '#DDE6EE' });
    cyl(g, V, D, 0.98, 0.8, 0, 0.36, 0.62, { fill: D.metal, top: '#DDE6EE' });
    box(g, V, -0.3, 1.5, 0, 1.55, 0.72, 0.5, STEEL);
    G.windows(g, V, -0.3, 1.5, 0.16, 1.55, 0.72, 'L', 5, 0.18, function (q) { return q !== 2; });
    tree(g, D, 1.9, 0.6, 1); tree(g, D, 2.15, 1.15, 0.85); tree(g, D, 1.8, 1.7, 1.05); tree(g, D, 1.55, 2.2, 0.8);
    var sm = [], sg = el('g', {}, g);
    for (i = 0; i < 16; i++) sm.push({ n: G.puff(sg, D), s: i < 9 ? s1 : s2, k: i < 9 ? 1 : 0.76, ph: i < 9 ? i / 9 : (i - 9) / 7 + 0.05, w: rnd(i + 4) });
    return function (c) {
      for (i = 0; i < sm.length; i++) {
        var q = sm[i], a = mod(c.m * 0.115 + q.ph, 1), e = Math.pow(a, 0.8);
        S(q.n, 'cx', q.s.top[0] + (190 * e * a + Math.sin(a * 5 + q.w * 6) * 9 * a) * q.k);
        S(q.n, 'cy', q.s.top[1] + 4 - (175 * e) * q.k);
        S(q.n, 'r', (13 + 58 * e) * q.k);
        O(q.n, Math.min(1, a * 9) * Math.pow(1 - a, 1.15) * 0.82);
      }
    };
  }

  /* 02 측정: 도로 위 차량, 상공의 드론, 고정 측정소 */
  var VAN0 = -1.35, VAN1 = 1.05;
  function bMeasure(g, D) {
    var i;
    plate(g, D, '#1D3B4C');
    tile(g, V, -2.46, -2.46, 4.92, 2.5, { fill: '#21434F' });
    street(g, -2.46, 0.2, 4.92, 1.0); dashes(g, -2.4, 0.7, 4.8, 'x');
    tile(g, V, -2.46, 0.14, 4.92, 0.06, { fill: '#58738A' }); tile(g, V, -2.46, 1.2, 4.92, 0.06, { fill: '#58738A' });
    tree(g, D, -2.1, -2.1, 1.05); tree(g, D, -1.4, -2.2, 0.85); tree(g, D, -0.4, -2.2, 1); tree(g, D, -2.2, -1.2, 0.85); tree(g, D, 2.2, -0.5, 0.85);

    /* 고정 측정소: 시료 흡입구가 있는 상자 */
    shadow(g, 1.35, -1.1, 110, 0.3);
    tile(g, V, 0.45, -1.95, 1.65, 1.5, { fill: '#36566B' });
    box(g, V, 0.65, -1.75, 0, 1.25, 1.05, 0.98, WHITE);
    box(g, V, 0.6, -1.8, 0.98, 1.35, 1.15, 0.08, STEEL);
    wallY(g, -0.7, 0.65, 1.9, 0.14, 0.26, { fill: P.greenD });
    wallX(g, 1.9, -1.75, -0.7, 0.14, 0.26, { fill: '#4C7A28' });
    wallY(g, -0.7, 0.82, 1.42, 0.42, 0.8, { fill: '#12283B' });
    wallX(g, 1.9, -1.4, -1.0, 0.0, 0.78, { fill: '#6D8397' });
    var inA = cyl(g, V, D, 0.95, -1.4, 1.06, 0.035, 0.62, { fill: D.metal });
    cyl(g, V, D, 0.95, -1.4, 1.6, 0.13, 0.13, { fill: D.metal, r2: 0.09, top: '#EEF3F7' });
    cyl(g, V, D, 1.45, -1.35, 1.06, 0.035, 0.4, { fill: D.metal });
    cyl(g, V, D, 1.45, -1.35, 1.42, 0.12, 0.12, { fill: D.metal, r2: 0.08, top: '#EEF3F7' });
    var trace = el('polyline', { fill: 'none', stroke: P.green, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);

    /* 이동 측정 결과: 지나간 자리마다 농도 기둥 */
    var bars = [], BV = [0.2, 0.32, 0.52, 0.86, 0.7, 0.4, 0.24];
    /* 드론 그림자는 차량보다 먼저 */
    var dsh = shadow(g, -1.15, -0.95, 74, 0.34);
    var vw = el('g', {}, g), van = G.van(vw, V, 'x+');
    for (i = 0; i < BV.length; i++) {
      var bx = -2.1 + i * 0.44, h = 0.12 + BV[i] * 0.5, col = G.heat(BV[i]);
      bars.push({ b: box(g, V, bx, 1.42, 0, 0.26, 0.26, h, { top: mix(col, '#ffffff', 0.28), left: col, right: mix(col, '#0A1826', 0.38) }), x: bx, h: h, last: -1 });
    }
    tree(g, D, -1.8, 2.2, 0.85); tree(g, D, 0.1, 2.2, 0.9);

    /* 드론과 시료 채취 용기 */
    var dg = el('g', {}, g), dr = G.drone(dg, D, 0.98);
    var can = el('g', {}, dg);
    el('path', { d: 'M-13 20V34M13 20V34', stroke: '#7F96AB', 'stroke-width': 3 }, can);
    el('path', { d: 'M-22 38V66Q0 78 22 66V38Z', fill: D.metal }, can);
    el('ellipse', { cx: 0, cy: 38, rx: 22, ry: 7, fill: '#EEF3F7' }, can);
    el('path', { d: 'M-22 49Q0 60 22 49V56Q0 67 -22 56Z', fill: P.sky }, can);
    var air = [], AIR = ['sSky', 'sGreen', 'sAmber', 'sSky'];
    for (i = 0; i < 18; i++) air.push(el('circle', { r: 5, fill: D[AIR[i % 4]] }, g));
    var dp = V.p(-1.15, -0.95, 2.0);
    return function (c) {
      /* 전체 보기를 벗어날 때 살짝 사라졌다가 출발점에 다시 나타난다 */
      var x = c.reset < 0.5 && c.u < 9 ? lerp(VAN0, VAN1, eio(seg(c.u, 0.2, 4.8))) : VAN1;
      var p = V.p(x, 0.7, 0), i2, a, q;
      T(vw, p[0], p[1]);
      O(vw, c.u > 0 || c.reset === 0 || c.reset === 1 ? 1 : Math.abs(c.reset * 2 - 1));
      for (i2 = 0; i2 < bars.length; i2++) {
        var b = bars[i2], v = c.reset >= 0.5 ? c.reset * 2 - 1 : eo(clamp((x - b.x + 0.35) / 0.42, 0, 1));
        v = f2(Math.max(v, 0.06));
        if (v !== b.last) { b.b.set(b.h * v); b.last = v; }
      }
      var bob = Math.sin(c.m * 1.5) * 6, sway = Math.sin(c.m * 0.7) * 9;
      T(dg, dp[0] + sway, dp[1] + bob);
      S(dsh, 'rx', 74 - bob * 0.8);
      for (i2 = 0; i2 < 4; i2++) S(dr.props[i2], 'rx', (i2 < 2 ? 32 : 40) * (0.55 + 0.45 * Math.abs(Math.sin(c.m * 23 + i2 * 1.3))));
      /* 공기가 세 흡입구로 모인다 */
      var tg = [[p[0] + van.inlet[0], p[1] + van.inlet[1], 62], [dp[0] + sway, dp[1] + bob + 46, 120], [inA.top[0], inA.top[1] - 8, 70]];
      for (i2 = 0; i2 < air.length; i2++) {
        q = tg[i2 % 3]; a = mod(c.m * 0.32 + i2 / air.length * 3.0 + rnd(i2), 1);
        var th = i2 % 3 === 1 ? (i2 % 2 ? 0.3 : 2.84) + (rnd(i2 + 5) - 0.5) : -2.9 + rnd(i2 + 8) * 2.6, r = q[2] * (1 - eo(a) * 0.96);
        S(air[i2], 'cx', q[0] + Math.cos(th) * r * 1.15); S(air[i2], 'cy', q[1] + Math.sin(th) * r * 0.8);
        S(air[i2], 'r', 5.6 - 2.6 * a);
        O(air[i2], Math.sin(Math.PI * a) * 0.95);
      }
      var pts = [];
      for (i2 = 0; i2 <= 16; i2++) {
        var w = i2 + Math.floor(c.m * 6);
        q = V.p(0.86 + i2 * 0.0325, -0.7, 0.6 + 0.09 * Math.sin(w * 0.55) + 0.05 * Math.sin(w * 1.3));
        pts.push(f2(q[0]) + ',' + f2(q[1]));
      }
      S(trace, 'points', pts.join(' '));
    };
  }

  /* 03 분석: 실험대 위 장비, 떠 있는 성분 그래프, 확대한 입자 */
  function bLab(g, D) {
    var i;
    plate(g, D, '#2A4760');
    for (i = 0; i < 4; i++) tile(g, V, -2.46 + i * 1.23, -2.46, 0.02, 4.92, { fill: '#20394F' }), tile(g, V, -2.46, -2.46 + i * 1.23, 4.92, 0.02, { fill: '#20394F' });
    /* 뒤쪽 벽: 길이 드나드는 자리는 비워 둔다 */
    box(g, V, -0.35, -2.42, 0, 2.77, 0.1, 1.5, { top: '#6C879F', left: '#345069', right: '#243C53' });
    box(g, V, -2.42, -0.7, 0, 0.1, 3.05, 1.5, { top: '#6C879F', left: '#2B455D', right: '#2C4861' });
    /* 오른쪽 실험대 */
    box(g, V, -0.1, -2.1, 0, 2.3, 0.85, 0.5, DESK); box(g, V, -0.16, -2.14, 0.5, 2.42, 0.95, 0.07, WHITE);
    for (i = 1; i < 4; i++) wallY(g, -1.25, -0.1 + i * 0.575 - 0.01, -0.1 + i * 0.575 + 0.01, 0.04, 0.46, { fill: '#1D3449' });
    /* 가스 성분 분석 장비 */
    box(g, V, 0.0, -2.0, 0.57, 1.2, 0.7, 0.62, WHITE);
    wallY(g, -1.3, 0.0, 1.2, 0.62, 0.7, { fill: P.greenD });
    wallY(g, -1.3, 0.1, 0.62, 0.8, 1.1, { fill: '#10283A' });
    var gsc = el('polyline', { fill: 'none', stroke: P.green, 'stroke-width': 2.2, points: G.pts(V, [[0.13, -1.3, 0.85], [0.22, -1.3, 0.87], [0.27, -1.3, 1.03], [0.32, -1.3, 0.87], [0.42, -1.3, 0.86], [0.47, -1.3, 0.96], [0.52, -1.3, 0.86], [0.59, -1.3, 0.85]]) }, g);
    for (i = 0; i < 4; i++) wallY(g, -1.3, 0.74 + i * 0.1, 0.79 + i * 0.1, 0.82, 1.08, { fill: '#7C92A6' });
    cyl(g, V, D, 0.35, -1.75, 1.19, 0.05, 0.3, { fill: D.metal }); cyl(g, V, D, 0.8, -1.75, 1.19, 0.09, 0.2, { fill: D.metal });
    /* 시료 용기 */
    for (i = 0; i < 4; i++) cyl(g, V, D, 1.45 + i * 0.2, -1.45, 0.57, 0.055, 0.22, { fill: [D.vGreen, D.vSky, D.vAmber, D.vSky][i], top: '#EAF0F5' });
    box(g, V, 1.45, -2.0, 0.57, 0.65, 0.34, 0.42, STEEL);
    /* 왼쪽 실험대: 전자현미경과 모니터 */
    box(g, V, -2.2, -0.45, 0, 0.85, 2.6, 0.5, DESK); box(g, V, -2.26, -0.5, 0.5, 0.95, 2.7, 0.07, WHITE);
    for (i = 1; i < 4; i++) wallX(g, -1.35, -0.45 + i * 0.65 - 0.01, -0.45 + i * 0.65 + 0.01, 0.04, 0.46, { fill: '#16293B' });
    box(g, V, -2.1, -0.3, 0.57, 0.65, 0.75, 0.3, STEEL);
    cyl(g, V, D, -1.78, 0.06, 0.87, 0.19, 0.24, { fill: D.metal, top: '#DDE6EE' });
    cyl(g, V, D, -1.78, 0.06, 1.11, 0.125, 0.5, { fill: D.metal, top: '#DDE6EE' });
    cyl(g, V, D, -1.78, 0.06, 1.61, 0.17, 0.16, { fill: D.metal, top: '#F1F5F9' });
    box(g, V, -2.0, 0.8, 0.57, 0.1, 0.9, 0.62, DARK);
    wallX(g, -1.9, 0.85, 1.65, 0.63, 1.14, { fill: '#163650' });
    [[-1.9, 1.12, 0.92, 13, 'sSky'], [-1.9, 1.36, 0.82, 9, 'sGreen'], [-1.9, 1.45, 1.02, 7, 'sAmber']].forEach(function (a) {
      var q = V.p(a[0], a[1], a[2]); el('ellipse', { cx: f2(q[0]), cy: f2(q[1]), rx: a[3], ry: a[3], fill: D[a[4]] }, g);
    });
    box(g, V, -1.72, 0.95, 0.57, 0.22, 0.6, 0.03, DARK);

    /* 떠 있는 성분 분석 그래프 판 */
    var GX0 = -0.2, GX1 = 2.2, GY = -1.7, GZ0 = 1.72, GZ1 = 3.0;
    var pan = el('g', {}, g);
    poly(pan, V, [[GX1, GY - 0.07, GZ0], [GX1, GY, GZ0], [GX1, GY, GZ1], [GX1, GY - 0.07, GZ1]], { fill: '#0C1C2B' });
    poly(pan, V, [[GX0, GY - 0.07, GZ1], [GX1, GY - 0.07, GZ1], [GX1, GY, GZ1], [GX0, GY, GZ1]], { fill: '#7FA0BB' });
    wallY(pan, GY, GX0, GX1, GZ0, GZ1, { fill: D.glass });
    for (i = 1; i < 4; i++) wallY(pan, GY, GX0 + 0.14, GX1 - 0.14, GZ0 + 0.16 + i * 0.26, GZ0 + 0.168 + i * 0.26, { fill: '#5C7A94', opacity: 0.6 });
    wallY(pan, GY, GX0 + 0.14, GX1 - 0.14, GZ0 + 0.15, GZ0 + 0.17, { fill: P.sub });
    var PK = [[0.08, 0.36, 0.014], [0.2, 0.66, 0.012], [0.31, 0.28, 0.015], [0.43, 0.95, 0.012], [0.55, 0.42, 0.014], [0.66, 0.74, 0.012], [0.79, 0.34, 0.014], [0.9, 0.58, 0.012]];
    var area = el('polygon', { fill: D.curve }, pan), line = el('polyline', { fill: 'none', stroke: '#BFE3F5', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, pan);
    var N = 130, base = [], lastG = -1;
    for (i = 0; i <= N; i++) {
      var x = i / N, v = 0.02;
      for (var j = 0; j < PK.length; j++) v += PK[j][1] * Math.exp(-Math.pow(x - PK[j][0], 2) / (2 * PK[j][2] * PK[j][2]));
      base.push([x, Math.min(v, 1)]);
    }

    /* 받침대 위 확대 입자: 작은 구가 뭉친 응집체 */
    shadow(g, 0.62, 0.92, 120, 0.34);
    cyl(g, V, D, 0.6, 0.85, 0, 0.72, 0.12, { fill: D.stack, top: '#4A6983' });
    cyl(g, V, D, 0.6, 0.85, 0.12, 0.58, 0.1, { fill: D.metal, top: '#B9C8D5' });
    var pc = V.p(0.6, 0.85, 0.22), pool = el('ellipse', { cx: f2(pc[0]), cy: f2(pc[1]), rx: 66, ry: 38, fill: '#0F2233', opacity: 0.4 }, g);
    var cl = el('g', {}, g), balls = [];
    var BL = [[-30, 10, -20, 25], [26, 14, -26, 24], [0, -26, -24, 26], [-46, -14, 0, 19], [46, -12, -4, 20], [-18, 34, 4, 22], [22, 38, 2, 19], [-24, -46, 4, 18], [26, -40, 6, 20], [0, 4, 20, 31], [-38, 16, 26, 15], [40, 20, 24, 16], [4, -34, 28, 15], [-8, 30, 34, 14], [24, -8, 36, 12], [-26, -14, 36, 11]];
    var BC = ['sGrey', 'sBlack', 'sGrey', 'sGreen', 'sGrey', 'sGrey', 'sSky', 'sGrey', 'sBlack', 'sGrey', 'sAmber', 'sGrey', 'sSky', 'sGreen', 'sAmber', 'sSky'];
    for (i = 0; i < BL.length; i++) balls.push({ n: el('circle', { fill: D[BC[i]] }, cl), p: BL[i] });
    /* 앞쪽 바닥: 시료를 옮기는 연구자 */
    person(g, D, -0.75, 0.95, 1.5, D.coat);
    return function (c) {
      var gp = c.g(0.7, 3.0), k = Math.round(gp * N), i2;
      T(pan, 0, Math.sin(c.m * 0.9) * 5 + 26 * (1 - eo(c.g(0.1, 1.0))));
      O(pan, 0.25 + 0.75 * c.g(0.1, 0.9));
      if (k !== lastG) {
        lastG = k;
        var q = [];
        for (i2 = 0; i2 <= k; i2++) { var a = V.p(GX0 + 0.16 + base[i2][0] * (GX1 - GX0 - 0.32), GY, GZ0 + 0.17 + base[i2][1] * 0.95); q.push(f2(a[0]) + ',' + f2(a[1])); }
        var s0 = V.p(GX0 + 0.16, GY, GZ0 + 0.17), s1 = V.p(GX0 + 0.16 + base[k][0] * (GX1 - GX0 - 0.32), GY, GZ0 + 0.17);
        line.setAttribute('points', k ? q.join(' ') : '');
        area.setAttribute('points', k ? f2(s0[0]) + ',' + f2(s0[1]) + ' ' + q.join(' ') + ' ' + f2(s1[0]) + ',' + f2(s1[1]) : '');
      }
      O(gsc, 0.7 + 0.3 * Math.sin(c.m * 2.2));
      /* 앞뒤 순서가 뒤바뀌지 않을 만큼만 좌우로 흔든다 */
      var rot = Math.sin(c.m * 0.55) * 0.34, cs = Math.cos(rot), sn = Math.sin(rot), k2 = 0.72 + 0.42 * eo(c.g(0.6, 2.2));
      T(cl, pc[0], pc[1] - 92 + Math.sin(c.m * 1.1) * 5);
      for (i2 = 0; i2 < balls.length; i2++) {
        var b = balls[i2].p;
        S(balls[i2].n, 'cx', (b[0] * cs + b[2] * sn) * k2); S(balls[i2].n, 'cy', b[1] * k2); S(balls[i2].n, 'r', b[3] * k2);
      }
      S(pool, 'rx', 50 + 18 * k2);
    };
  }

  /* 04 추적: 농도 격자가 솟고, 바람을 거슬러 배출원으로 이어진다 */
  function bTrace(g, D) {
    var i, j;
    plate(g, D, '#1A3448');
    var NC = 10, CS = 0.44, X0 = -2.2, cells = [], vm = 0;
    var SX = -1.72, SY = 1.72, R2 = Math.SQRT1_2;   /* 배출원은 왼쪽 모서리, 바람은 화면 오른쪽으로 */
    for (j = 0; j < NC; j++) for (i = 0; i < NC; i++) {
      var x = X0 + (i + 0.5) * CS, y = X0 + (j + 0.5) * CS, dx = x - SX, dy = y - SY, al = (dx - dy) * R2, cr = (dx + dy) * R2, v = 0;
      if (al > 0) { var sp = 0.2 + 0.115 * al, aa = Math.pow(al / 1.75, 1.35); v = Math.exp(-cr * cr / (2 * sp * sp)) * aa * Math.exp(1 - aa); }
      if (i < 3 && j > 6) continue;   /* 배출원 자리 */
      cells.push({ x: x, y: y, v: v, al: al, n: i + j });
      if (v > vm) vm = v;
    }
    cells.sort(function (a, b) { return a.n - b.n; });
    /* 낮은 칸은 바닥 판, 높은 칸만 기둥으로 */
    cells.forEach(function (c) { c.v = c.v / vm; if (c.v < 0.09) tile(g, V, c.x - 0.2, c.y - 0.2, 0.4, 0.4, { fill: mix('#24485A', '#3B6B57', clamp(c.v * 8 + rnd(c.x * 9 + c.y * 5) * 0.3, 0, 1)) }); });
    var cols = [], hot = null;
    cells.forEach(function (c) {
      if (c.v < 0.09) return;
      var col = G.heat(c.v), h = 0.05 + Math.pow(c.v, 1.15) * 1.35;
      var o = { b: box(g, V, c.x - 0.2, c.y - 0.2, 0, 0.4, 0.4, 0.05, { top: mix(col, '#ffffff', 0.24), left: mix(col, '#0A1826', 0.12), right: mix(col, '#0A1826', 0.42) }), h: h, at: 0.5 + c.al * 0.42, last: -1 };
      if (!hot || c.v > hot.v) hot = { v: c.v, x: c.x, y: c.y, h: h };
      cols.push(o);
    });
    /* 배출원 */
    tile(g, V, -2.3, 1.0, 1.24, 1.3, { fill: '#2A485F' });
    var st = cyl(g, V, D, -1.95, 1.3, 0, 0.085, 1.4, { hole: true });
    G.plant(g, V, D, -2.15, 1.42, 1.0, 0.72, 0.42, { teeth: 3, lit: true, nL: 4, nR: 3 });
    /* 기상 관측 기둥 */
    shadow(g, 1.75, 1.75, 26, 0.4);
    cyl(g, V, D, 1.75, 1.75, 0, 0.1, 0.08, { fill: D.metal });
    var mast = cyl(g, V, D, 1.75, 1.75, 0.06, 0.026, 1.35, { fill: D.metal });
    el('path', { d: 'M' + f2(mast.top[0] - 30) + ' ' + f2(mast.top[1] + 14) + 'h60v5h-60Z', fill: '#B7C5D2' }, g);
    var cups = [], cg = el('g', {}, g);
    for (i = 0; i < 3; i++) cups.push(el('circle', { r: 7, fill: D.sWhite }, cg));
    el('path', { d: 'M' + f2(mast.top[0] + 6) + ' ' + f2(mast.top[1] + 32) + 'l46 -4v8Z', fill: P.sky }, g);
    el('path', { d: 'M' + f2(mast.top[0] - 6) + ' ' + f2(mast.top[1] + 27) + 'h-26l-10 -9v28l10 -9h26Z', fill: '#DCE6EF' }, g);
    /* 바람: 끝이 가늘어지는 흐름 */
    var wind = [];
    for (i = 0; i < 9; i++) wind.push({ n: el('path', { d: 'M-95 0Q-20 -5 60 -2.2Q66 0 60 2.2Q-20 1 -95 0Z', fill: '#CDE6F4' }, g), y: -150 + i * 32 + rnd(i) * 14, ph: rnd(i + 20), k: 0.7 + rnd(i + 40) * 0.6 });
    /* 고농도 지역 → 배출원으로 거슬러 가는 곡선 */
    var a0 = V.p(hot.x, hot.y, hot.h + 0.1), a1 = [st.top[0], st.top[1] - 8], am = [(a0[0] + a1[0]) / 2, Math.min(a0[1], a1[1]) - 120], arc = [];
    for (i = 0; i <= 60; i++) { var q = i / 60; arc.push([(1 - q) * (1 - q) * a0[0] + 2 * q * (1 - q) * am[0] + q * q * a1[0], (1 - q) * (1 - q) * a0[1] + 2 * q * (1 - q) * am[1] + q * q * a1[1]]); }
    var und = el('polyline', { fill: 'none', stroke: '#06101A', 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.35 }, g);
    var arcL = el('polyline', { fill: 'none', stroke: P.text, 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    var run = [], lastK = -1;
    for (i = 0; i < 5; i++) run.push(el('circle', { r: 8.5, fill: D.sWhite }, g));
    var end = el('circle', { cx: f2(a1[0]), cy: f2(a1[1]), fill: D.sWhite }, g), sta = el('circle', { cx: f2(a0[0]), cy: f2(a0[1]), fill: D.sWhite }, g);
    return function (c) {
      var i2, a, k;
      for (i2 = 0; i2 < cols.length; i2++) {
        var o = cols[i2], v2 = f2(eo(c.g(o.at, o.at + 1.0)));
        if (v2 !== o.last) { o.last = v2; o.b.set(0.05 + (o.h - 0.05) * v2); }
      }
      for (i2 = 0; i2 < wind.length; i2++) {
        var w = wind[i2]; a = mod(c.m * 0.13 * w.k + w.ph, 1);
        T(w.n, -330 + a * 660, w.y);
        O(w.n, Math.sin(Math.PI * a) * 0.5 * c.g(0.3, 1.2));
      }
      for (i2 = 0; i2 < 3; i2++) { a = c.m * 3 + i2 * 2.094; S(cups[i2], 'cx', mast.top[0] + Math.cos(a) * 20); S(cups[i2], 'cy', mast.top[1] - 4 + Math.sin(a) * 7); }
      k = Math.round(60 * eio(c.g(2.3, 3.7)));
      if (k !== lastK) {
        lastK = k;
        var s = arc.slice(0, k + 1).map(function (q2) { return f2(q2[0]) + ',' + f2(q2[1]); }).join(' ');
        und.setAttribute('points', k ? s : ''); arcL.setAttribute('points', k ? s : '');
      }
      S(sta, 'r', 11 * eo(c.g(2.1, 2.4))); S(end, 'r', 11 * eo(c.g(3.6, 3.9)));
      for (i2 = 0; i2 < run.length; i2++) {
        a = mod(c.m * 0.22 + i2 / run.length, 1); var qp = arc[Math.round(a * 60)];
        S(run[i2], 'cx', qp[0]); S(run[i2], 'cy', qp[1]);
        O(run[i2], a * 60 < k ? Math.min(1, Math.sin(Math.PI * a) * 3) : 0);
      }
    };
  }

  /* 05 활용: 논문과 측정 플랫폼 화면 */
  function bUse(g, D) {
    var i, j;
    plate(g, D, '#23405A');
    tile(g, V, -1.5, -1.5, 3.8, 2.3, { fill: '#2C4C68' });
    tree(g, D, -2.1, -0.4, 0.95); tree(g, D, -2.2, 0.3, 0.8);
    /* 큰 화면 */
    var SX0 = -1.35, SX1 = 2.25, SY = -1.55, Z0 = 0.5, Z1 = 2.72;
    tile(g, V, SX0, SY - 0.2, 3.7, 0.95, { fill: '#0B1825', opacity: 0.4 });
    box(g, V, -0.85, SY - 0.16, 0, 0.22, 0.3, 0.6, STEEL); box(g, V, 1.55, SY - 0.16, 0, 0.22, 0.3, 0.6, STEEL);
    box(g, V, SX0, SY - 0.16, Z0, SX1 - SX0, 0.16, Z1 - Z0, { top: '#9DB2C5', left: '#0C1B29', right: '#50697F' });
    wallY(g, SY, SX0 + 0.06, SX1 - 0.06, Z0 + 0.06, Z1 - 0.06, { fill: D.screen });
    /* 화면 왼쪽: 농도 지도 */
    var MX = SX0 + 0.18, MZ = Z0 + 0.2, map = [];
    wallY(g, SY, MX, MX + 1.86, MZ, MZ + 1.82, { fill: '#1B3A52' });
    for (i = 0; i < 9; i++) for (j = 0; j < 9; j++) {
      var dx = i - 5.4, dz = j - 5.2, v = Math.exp(-(dx * dx * 0.09 + dz * dz * 0.17 + dx * dz * -0.1)) * 1.02 + rnd(i * 11 + j) * 0.08;
      var c0 = v > 0.2 ? G.heat(v) : mix('#234A5C', '#4C7F58', v * 4);
      map.push({ n: wallY(g, SY, MX + 0.03 + i * 0.2 + 0.012, MX + 0.03 + i * 0.2 + 0.188, MZ + 0.02 + j * 0.198 + 0.01, MZ + 0.02 + j * 0.198 + 0.188, { fill: c0 }), d: (i + 8 - j) / 16 });
    }
    /* 화면 오른쪽: 시간별 농도와 지점별 막대 */
    var RX = MX + 2.02, RW = SX1 - 0.18 - RX, bars = [], BH = [0.42, 0.66, 0.5, 0.9, 0.6, 0.74], lastB = -1;
    wallY(g, SY, RX, RX + RW, MZ + 0.98, MZ + 1.82, { fill: '#1B3A52' }); wallY(g, SY, RX, RX + RW, MZ, MZ + 0.86, { fill: '#1B3A52' });
    for (i = 0; i < 6; i++) bars.push(el('polygon', { fill: i === 3 ? P.amber : P.greenD }, g));
    var ln = el('polyline', { fill: 'none', stroke: P.sky, 'stroke-width': 3.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    poly(g, V, [[SX0 + 0.06, SY, Z1 - 0.06], [SX0 + 1.5, SY, Z1 - 0.06], [SX0 + 0.5, SY, Z0 + 0.06], [SX0 + 0.06, SY, Z0 + 0.06]], { fill: '#ffffff', opacity: 0.045 });
    /* 조작대와 사람 */
    box(g, V, 0.05, -0.35, 0, 1.7, 0.5, 0.42, DESK); box(g, V, 0.0, -0.4, 0.42, 1.8, 0.6, 0.06, WHITE);
    box(g, V, 0.35, -0.25, 0.48, 0.4, 0.26, 0.03, DARK); box(g, V, 1.05, -0.25, 0.48, 0.4, 0.26, 0.03, DARK);
    person(g, D, 0.45, 0.6, 1.4, D.body); person(g, D, 1.3, 0.62, 1.45, D.coat); person(g, D, 2.0, 0.15, 1.35, D.body);
    /* 논문 더미: 한 권씩 내려와 쌓인다 */
    tile(g, V, -2.1, 0.92, 1.98, 1.5, { fill: '#0B1825', opacity: 0.34 });
    var papers = [], off = [[0, 0], [0.07, -0.05], [-0.04, 0.05], [0.05, 0.03], [-0.02, -0.03], [0.02, 0.02]];
    for (i = 0; i < off.length; i++) {
      var pg = el('g', {}, g), x0 = -2.05 + off[i][0], y0 = 0.86 + off[i][1], z = i * 0.115;
      box(pg, V, x0, y0, z, 1.75, 1.32, 0.09, { top: '#EDF2F6', left: '#C3CFDA', right: '#96A8B8' });
      box(pg, V, x0, y0 + 1.318, z + 0.03, 1.75, 0.004, 0.012, { top: '#A3B4C3', left: '#A3B4C3', right: '#A3B4C3' });
      if (i === off.length - 1) {
        var zt = z + 0.09;   /* 맨 위 표지: 제목, 본문, 그래프 */
        tile(pg, V, x0 + 0.12, y0 + 0.12, 0.13, 1.0, { fill: '#1D4E86' }, zt); tile(pg, V, x0 + 0.31, y0 + 0.12, 0.06, 0.62, { fill: '#8195A8' }, zt);
        for (j = 0; j < 9; j++) tile(pg, V, x0 + 0.5 + j * 0.125, y0 + 0.12, 0.045, j % 4 === 3 ? 0.32 : 0.48, { fill: '#A9B8C6' }, zt);
        tile(pg, V, x0 + 0.5, y0 + 0.68, 1.1, 0.52, { fill: '#D3DEE7' }, zt);
        for (j = 0; j < 5; j++) { var hh = [0.22, 0.36, 0.44, 0.3, 0.18][j], cc = G.heat([0.1, 0.45, 0.9, 0.5, 0.2][j]); box(pg, V, x0 + 0.58 + j * 0.2, y0 + 0.86, zt, 0.12, 0.14, hh * 0.8, { top: mix(cc, '#ffffff', 0.25), left: cc, right: mix(cc, '#0A1826', 0.35) }); }
      }
      papers.push(pg);
    }
    tree(g, D, 2.1, 1.7, 1); tree(g, D, 1.5, 2.15, 0.85); tree(g, D, 0.75, 2.1, 0.95);
    return function (c) {
      var i2, e;
      for (i2 = 0; i2 < papers.length; i2++) {
        e = i2 ? eo(c.g(0.2 + i2 * 0.32, 0.95 + i2 * 0.32)) : 1;
        T(papers[i2], 0, -170 * (1 - e)); O(papers[i2], e * 1.4);
      }
      for (i2 = 0; i2 < map.length; i2++) O(map[i2].n, 0.16 + 0.84 * c.g(0.5 + map[i2].d * 1.5, 1.0 + map[i2].d * 1.5));
      var bp = f2(eo(c.g(1.2, 2.4)));
      if (bp !== lastB) {
        lastB = bp;
        for (i2 = 0; i2 < 6; i2++) { var bx = RX + 0.1 + i2 * (RW - 0.2) / 6; bars[i2].setAttribute('points', G.pts(V, [[bx, SY, MZ + 0.08], [bx + 0.11, SY, MZ + 0.08], [bx + 0.11, SY, MZ + 0.09 + BH[i2] * 0.7 * bp], [bx, SY, MZ + 0.09 + BH[i2] * 0.7 * bp]])); }
      }
      var n = Math.round(20 * c.g(1.0, 2.6)), pt = [];
      for (i2 = 0; i2 <= n; i2++) {
        var q = V.p(RX + 0.1 + i2 / 20 * (RW - 0.2), SY, MZ + 1.38 + 0.17 * Math.sin(i2 * 0.62 + c.m * 0.5) + 0.1 * Math.sin(i2 * 1.31 + c.m * 0.8));
        pt.push(f2(q[0]) + ',' + f2(q[1]));
      }
      S(ln, 'points', n ? pt.join(' ') : '');
    };
  }

  /* =========================================================
     단계·배치 정의
     ========================================================= */
  var STEPS = [
    { no: '01', name: '현장', cap: '산업단지와 도시의 대기오염 현장에서 연구를 시작합니다.' },
    { no: '02', name: '측정', cap: '측정 차량, 드론, 고정 측정 장비로 대기 중 입자와 가스를 측정하고 시료를 채취합니다.' },
    { no: '03', name: '분석', cap: '채취한 시료의 성분과 물리·화학적 특성을 분석합니다.' },
    { no: '04', name: '추적', cap: '측정 자료와 기상 자료를 함께 분석해 고농도 지역을 찾고 배출원을 추적합니다.' },
    { no: '05', name: '활용', cap: '연구 결과를 논문으로 발표하고, 관리기관이 활용할 측정 플랫폼 기술로 개발합니다.' }
  ];
  var ALL = STEPS.length;   /* 전체 보기를 가리키는 번호 */
  var ALLCAP = { no: '', name: '전체 과정', cap: '현장 측정에서 성분 분석, 배출원 추적, 연구 결과의 활용까지 하나의 과정으로 이어집니다.' };
  /* 어두워진 받침이 비쳐 보이지 않게 뒤에 까는 덩어리: [x, y, z, 폭, 깊이, 높이] */
  var MASS = [
    [[-2.3, -2.3, 0, 0.92, 0.86, 1.75], [-2.3, -1.26, 0, 0.92, 0.94, 2.3], [-2.3, -0.12, 0, 0.92, 0.8, 1.25], [-2.3, 0.88, 0, 0.92, 0.7, 1.6], [-0.4, -1.75, 0, 2.5, 1.2, 0.82]],
    [[0.65, -1.75, 0, 1.25, 1.05, 1.02]],
    [[-0.35, -2.42, 0, 2.77, 0.1, 1.5], [-2.42, -0.7, 0, 0.1, 3.05, 1.5], [-0.2, -1.77, 1.72, 2.4, 0.07, 1.28], [0, -2.0, 0.57, 1.2, 0.7, 0.62], [-0.1, -2.1, 0, 2.3, 0.85, 0.57]],
    [[-2.15, 1.42, 0, 1, 0.72, 0.42]],
    [[-1.35, -1.71, 0.5, 3.6, 0.16, 2.22]]
  ];
  var BUILD = [bSite, bMeasure, bLab, bTrace, bUse];
  /* 초점일 때 보이는 이름표. q: 받침 가운데 기준 자리(px), qt: 세로 화면의 자리, a·t: 정렬, at: 나타나는 시각 */
  var TAGS = [
    { k: 0, q: [345, -70], qt: [272, -270], n: '산업단지', a: 'start', at: 0.3 },
    { k: 0, q: [-205, -235], n: '도시 대기', a: 'end', at: 0.9 },
    { k: 1, q: [-165, -318], n: '드론', s: '상공 시료 채취', a: 'end', at: 0.3 },
    { k: 1, q: [225, -240], n: '고정 측정소', s: '연속 측정', a: 'start', at: 0.9 },
    { k: 1, q: [55, 180], n: '측정 차량', s: '이동 측정', a: 'start', at: 1.5 },
    { k: 2, q: [205, -372], qt: [378, -395], n: '가스 성분 분석', a: 'start', t: 'end', at: 0.4 },
    { k: 2, q: [40, 182], qt: [4, 182], n: '단일 입자 분석', s: '형광 현미경, 라만 분광, 전자현미경', a: 'start', at: 1.4 },
    { k: 3, q: [-305, -165], n: '배출원', a: 'end', at: 3.6 },
    { k: 3, q: [70, -235], n: '고농도 지역', s: '공간 통계로 선별', a: 'start', at: 1.9 },
    { k: 3, q: [40, 130], n: '기상 자료', s: '풍향', a: 'start', at: 0.7 },
    { k: 4, q: [-345, 132], n: '논문', a: 'start', at: 0.5 },
    { k: 4, q: [130, -385], qt: [378, -350], n: '측정 플랫폼', a: 'start', t: 'end', at: 1.4 }
  ];
  /* 배치. at: 받침 자리(칸), z: 뒤에서 앞 순서, road: [축, 고정 좌표, 시작, 끝], name: 전체 보기 이름 자리(받침 가운데 기준 px) */
  var LAY = {
    wide: {
      at: [[0, 0], [-3, -8.6], [5.6, -5.6], [2.6, -14.2], [11.2, -11.2]], z: [3, 1, 4, 2, 0],
      road: [['y', -0.9, -2.5, -6.1], ['x', -7.8, -0.5, 3.1], ['y', 4.7, -8.1, -11.7], ['x', -13.4, 5.1, 8.7]],
      name: [[-425, 262, 'start'], [-240, -140, 'end'], [-425, 262, 'start'], [-318, -140, 'end'], [-425, 262, 'start']]
    },
    tall: {
      at: [[0, 0], [6.3, 0], [6.3, 6.3], [12.6, 6.3], [12.6, 12.6]], z: [0, 1, 2, 3, 4],
      road: [['x', -1.6, 2.5, 3.8], ['y', 5.4, 2.5, 3.8], ['x', 7, 8.8, 10.1], ['y', 10.8, 8.8, 10.1]],
      name: [[-425, 262, 'start'], [425, 262, 'end'], [-425, 262, 'start'], [425, 262, 'end'], [-425, 262, 'start']]
    }
  };
  /* 초점 구도: 받침 가운데 기준 상자(px) */
  var BOX = {
    wide: [[-420, -385, 840, 640], [-430, -365, 860, 640], [-430, -425, 860, 690], [-430, -330, 860, 600], [-430, -435, 860, 700]],
    tall: [[-400, -400, 800, 700], [-410, -400, 820, 740], [-410, -480, 820, 780], [-410, -350, 820, 680], [-410, -390, 820, 740]]
  };

  /* 시간표(초) */
  var OV = 1.8, STEP = 5.4, MOVE = 2.0, LEAD = 1.0, OUT = OV + STEP * 5, TOTAL = 32.4;
  var ST = [];
  for (var sk = 0; sk <= 5; sk++) ST.push(OV + STEP * sk);   /* ST[5] = OUT */

  var ICON_PAUSE = K.ICON_PAUSE, ICON_PLAY = K.ICON_PLAY, ICON_RESTART = K.ICON_RESTART;
  var ICON_ALL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg>';

  /* 탭(좌표 포함) / 좌우 스와이프 */
  function gestures(target, onTap, onSwipe) {
    var sx = 0, sy = 0, st = 0, pid = null;
    if (!window.PointerEvent) { target.addEventListener('click', function (e) { onTap(e.clientX, e.clientY); }); return; }
    target.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; st = Date.now();
    });
    target.addEventListener('pointerup', function (e) {
      if (pid === null || e.pointerId !== pid) return;
      pid = null;
      var dx = e.clientX - sx, dy = e.clientY - sy, ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax >= 40 && ax > ay * 1.6) onSwipe(dx < 0 ? 1 : -1);
      else if (ax < 12 && ay < 12 && Date.now() - st < 600) onTap(e.clientX, e.clientY);
    });
    target.addEventListener('pointercancel', function () { pid = null; });
  }

  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  /* 장면에만 쓰는 그라데이션 */
  function moreDefs(D) {
    D.sphere('sTree', '#5C8A5A'); D.sphere('sSkin', '#D9B89C');
    var dn = { x2: 0, y2: 1 };
    D.lin('body', [[0, '#2C5A8C'], [0.4, '#3C74AE'], [1, '#1B3A5C']]);
    D.lin('coat', [[0, '#AEBECC'], [0.4, '#F1F5F9'], [1, '#8297AA']]);
    D.lin('vGreen', [[0, '#4C7A2C'], [0.35, '#B9DD85'], [1, '#4C7A2C']]);
    D.lin('vSky', [[0, '#3B7391'], [0.35, '#B4DEF3'], [1, '#3B7391']]);
    D.lin('vAmber', [[0, '#93621C'], [0.35, '#F8CF8E'], [1, '#93621C']]);
    D.lin('plateL', [[0, '#2C4A65'], [1, '#132536']], dn);
    D.lin('plateR', [[0, '#1E374E'], [1, '#0D1B29']], dn);
    D.lin('glass', [[0, '#2A4C69', 0.94], [1, '#132B40', 0.94]], dn);
    D.lin('screen', [[0, '#14304A'], [1, '#0D2135']], dn);
    D.lin('curve', [[0, P.sky, 0.62], [1, P.sky, 0.06]], dn);
    D.rad('under', [[0, '#040B13', 0.85], [0.7, '#040B13', 0.5], [1, '#040B13', 0]]);
    D.rad('vig', [[0, P.bg0, 0], [0.62, P.bg0, 0.05], [1, P.bg0, 0.86]], { r: '74%' });
  }

  /* =========================================================
     무대
     ========================================================= */
  function Flow(root) {
    var self = this, i;
    this.root = root;
    this.t = 0; this.m = 20;                  /* t: 시간표, m: 연기·바람처럼 계속 흐르는 시계 */
    this.mode = reduced ? 'still' : 'tour';   /* tour | overview | still */
    this.playing = false; this.userPaused = false; this.inView = false; this.debug = false;
    this.raf = 0; this.last = 0; this.cur = -1; this.blend = null; this.lastCam = null; this.lay = null;
    this.still = ALL;                         /* still 에서 비추는 단계. ALL = 전체 보기 */

    var fb = root.querySelector('.fs-fallback');
    if (fb) fb.hidden = true;
    root.classList.add('fs-on');
    if (reduced) root.classList.add('fs-still');

    /* ---- 틀 ---- */
    var frame = document.createElement('div'); frame.className = 'fs-frame';
    var top = document.createElement('div'); top.className = 'fs-top';
    var steps = document.createElement('ol'); steps.className = 'fs-steps'; steps.setAttribute('aria-label', '연구 단계');
    this.stepBtns = []; this.bars = [];
    for (i = 0; i < STEPS.length; i++) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'fs-step';
      b.innerHTML = '<span class="n">' + STEPS[i].no + '</span> <span class="t">' + STEPS[i].name + '</span><span class="bar" aria-hidden="true"><i></i></span>';
      (function (idx) { b.addEventListener('click', function () { self.go(idx); }); })(i);
      li.appendChild(b); steps.appendChild(li);
      this.stepBtns.push(b); this.bars.push(b.querySelector('.bar i'));
    }
    top.appendChild(steps);
    var screen = document.createElement('div');
    screen.className = 'fs-screen'; screen.tabIndex = 0;
    screen.setAttribute('role', 'group');
    screen.setAttribute('aria-roledescription', '모션 그래픽');
    screen.setAttribute('aria-label', reduced
      ? '연구 흐름도. 단계 버튼이나 좌우 화살표 키로 단계를 이동합니다.'
      : '연구 흐름도 모션 그래픽. 스페이스 키로 재생하거나 일시정지하고, 좌우 화살표 키로 단계를 이동합니다.');
    frame.appendChild(top); frame.appendChild(screen);
    this.screen = screen;

    /* ---- 자막 ---- */
    var cap = document.createElement('div'); cap.className = 'fs-cap';
    cap.innerHTML = '<p class="fs-title"><b></b><span></span></p><p class="fs-sub" aria-live="polite"></p>';
    this.capEl = cap; this.capNo = cap.querySelector('b'); this.capTitle = cap.querySelector('.fs-title span'); this.capSub = cap.querySelector('.fs-sub');

    /* ---- 조작부 ---- */
    var ctrl = document.createElement('div'); ctrl.className = 'fs-ctrl';
    var play = document.createElement('button'); play.type = 'button'; play.className = 'ms-btn fs-play';
    var restart = document.createElement('button'); restart.type = 'button'; restart.className = 'ms-btn fs-restart';
    restart.setAttribute('aria-label', '처음부터 다시 보기'); restart.innerHTML = ICON_RESTART;
    var all = document.createElement('button'); all.type = 'button'; all.className = 'fs-all';
    all.innerHTML = ICON_ALL + '<span>전체 보기</span>';
    all.setAttribute('aria-pressed', 'false');
    ctrl.appendChild(play); ctrl.appendChild(restart);
    this.snd = AUD ? AUD.attach({ theme: 'flow', ctrl: ctrl, btnClass: 'ms-btn', pill: false }) : null;
    ctrl.appendChild(all);
    if (reduced) { play.hidden = true; restart.hidden = true; }
    this.playBtn = play; this.allBtn = all;

    root.insertBefore(ctrl, root.firstChild);
    root.insertBefore(cap, ctrl);
    root.insertBefore(frame, cap);

    /* ---- 세계 ---- */
    var svg = this.svg = el('svg', { 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    screen.appendChild(svg);
    var D = this.D = G.defs(svg);
    moreDefs(D);
    this.bg = el('rect', { fill: D.bg }, svg);
    this.cam = el('g', {}, svg);
    this.baseG = el('g', {}, this.cam);    /* 바닥 도시와 길: 배치가 바뀔 때 다시 그린다 */
    this.dotG = el('g', {}, this.cam);
    this.isleG = el('g', {}, this.cam);
    this.isles = [];
    for (i = 0; i < BUILD.length; i++) {
      var wrap = el('g', {}, this.isleG), hull = '';
      [[-2.5, -2.5, -0.42, 5, 5, 0.42]].concat(MASS[i]).forEach(function (b) {
        var x = b[0], y = b[1], z = b[2], X = x + b[3], Y = y + b[4], Z = z + b[5];
        hull += 'M' + G.pts(V, [[x, y, Z], [X, y, Z], [X, y, z], [X, Y, z], [x, Y, z], [x, Y, Z]]).replace(/ /g, 'L') + 'Z';
      });
      el('path', { d: hull, fill: '#0B1B2A' }, wrap);
      var g = el('g', {}, wrap);
      this.isles.push({ w: wrap, g: g, upd: BUILD[i](g, D) });
    }
    this.dots = [];
    for (i = 0; i < 24; i++) this.dots.push({ n: el('circle', { fill: D[['sGreen', 'sSky', 'sGreen'][i % 3]] }, this.dotG), r: i % 4, ph: Math.floor(i / 4) / 6 });
    this.vig = el('rect', { fill: D.vig }, svg);

    /* ---- 글자(화면 좌표) ---- */
    var over = el('g', { 'paint-order': 'stroke', stroke: '#0B1A28', 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-opacity': 0.72 }, svg);
    this.tags = TAGS.map(function (d) {
      var tg = el('g', {}, over);
      return { d: d, g: tg, n: txt(tg, d.n, 18, P.text, 700, d.a), s: d.s ? txt(tg, d.s, 15, '#C6D4E1', 500, d.a) : null };
    });
    this.names = STEPS.map(function (d) {
      var ng = el('g', {}, over), t = txt(ng, '', 26, P.text, 800);
      var a = el('tspan', { fill: P.green }, t), b2 = el('tspan', { dx: '0.32em' }, t);
      a.textContent = d.no; b2.textContent = d.name;
      return { g: ng, t: t };
    });
    this.heads = STEPS.map(function (d) {
      var hg = el('g', {}, over), t = txt(hg, '', 30, P.text, 800);
      var a = el('tspan', { fill: P.green }, t), b2 = el('tspan', { dx: '0.32em' }, t);
      a.textContent = d.no; b2.textContent = d.name;
      return { g: hg, t: t };
    });

    /* ---- 조작 ---- */
    play.addEventListener('click', function () {
      if (self.mode !== 'tour') { self.exitOverview(); self.userPaused = false; }
      else if (self.userPaused || self.debug) { self.userPaused = false; self.debug = false; }
      else self.userPaused = true;
      self.sync();
    });
    restart.addEventListener('click', function () {
      self.startBlend(); self.mode = 'tour'; self.t = 0; self.userPaused = false; self.debug = false;
      self.render(); self.sync();
    });
    all.addEventListener('click', function () {
      if (self.mode === 'overview') { self.exitOverview(); self.userPaused = false; self.sync(); }
      else self.enterOverview();
    });
    gestures(screen, function (cx, cy) { self.tap(cx, cy); }, function (dir) { self.swipe(dir); });
    root.addEventListener('keydown', function (e) {
      var key = e.key;
      if (key === 'ArrowRight' || key === 'ArrowLeft') {
        e.preventDefault();
        self.swipe(key === 'ArrowRight' ? 1 : -1);
      } else if ((key === ' ' || key === 'Spacebar' || key === 'Enter') && e.target === screen) {
        e.preventDefault();
        if (!reduced) play.click();
      }
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { self.inView = en[0].isIntersecting; self.sync(); }, { threshold: 0.3 }).observe(screen);
    } else this.inView = true;
    document.addEventListener('visibilitychange', function () { self.sync(); });

    /* 크기 */
    this.layout();
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { var w = self.W, h = self.H; self.layout(); if (w !== self.W || h !== self.H) self.render(); }).observe(screen);
    } else window.addEventListener('resize', function () { self.layout(); self.render(); });

    var m = /[?&]flow=([0-9.]+)/.exec(window.location.search);
    if (m) { this.debug = true; this.mode = 'tour'; this.t = mod(parseFloat(m[1]) || 0, TOTAL); this.m = 20 + this.t; }
    this.render();
    this.sync();
  }

  /* ---------- 배치: 바닥과 길 ---------- */
  Flow.prototype.place = function (name) {
    if (this.lay === name) return;
    this.lay = name;
    var L = LAY[name], self = this, i, j, k, D = this.D, g = this.baseG;
    this.pos = L.at.map(function (a) { return V.p(a[0], a[1], 0); });
    for (i = 0; i < 5; i++) T(this.isles[i].w, this.pos[i][0], this.pos[i][1]);
    L.z.map(function (z, n) { return [z, n]; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (q) { self.isleG.appendChild(self.isles[q[1]].w); });
    while (g.firstChild) g.removeChild(g.firstChild);

    /* 바닥 도시: 받침과 길을 피해 낮은 건물을 채운다. 겹치지 않으므로 면 방향별로 한 덩어리로 합친다 */
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    this.pos.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var mx = name === 'wide' ? 1300 : 900, my = name === 'wide' ? 900 : 700, face = ['', '', ''], Z = -0.42, CELL = 1.55;
    function add(n, q) { face[n] += 'M' + G.pts(V, q).replace(/ /g, 'L') + 'Z'; }
    for (i = -26; i < 34; i++) for (j = -26; j < 34; j++) {
      var bx = i * CELL, by = j * CELL, c = V.p(bx, by, 0), r1 = rnd(i * 13.7 + j * 3.1), r2 = rnd(i * 5.3 + j * 17.9);
      if (c[0] < x0 - mx || c[0] > x1 + mx || c[1] < y0 - my || c[1] > y1 + my || r1 < 0.16) continue;
      var ok = true;
      for (k = 0; k < 5; k++) if (Math.max(Math.abs(bx + 0.5 - L.at[k][0]), Math.abs(by + 0.5 - L.at[k][1])) < 3.75) ok = false;
      for (k = 0; k < 4; k++) {
        var R = L.road[k], al = R[0] === 'x' ? bx + 0.5 : by + 0.5, cr = R[0] === 'x' ? by + 0.5 : bx + 0.5;
        if (al > Math.min(R[2], R[3]) - 1 && al < Math.max(R[2], R[3]) + 1 && Math.abs(cr - R[1]) < 1.2) ok = false;
      }
      if (!ok) continue;
      var w = 0.7 + r2 * 0.4, d = 0.7 + r1 * 0.4, t = Z + 0.06 + Math.pow(r2, 3) * 0.42;
      add(0, [[bx, by + d, Z], [bx + w, by + d, Z], [bx + w, by + d, t], [bx, by + d, t]]);
      add(1, [[bx + w, by, Z], [bx + w, by + d, Z], [bx + w, by + d, t], [bx + w, by, t]]);
      add(2, [[bx, by, t], [bx + w, by, t], [bx + w, by + d, t], [bx, by + d, t]]);
    }
    el('path', { d: face[0], fill: '#112539' }, g); el('path', { d: face[1], fill: '#0C1C2C' }, g); el('path', { d: face[2], fill: '#162D45' }, g);

    /* 길: 두께 있는 다리와 가운데 빛 띠 */
    this.roads = L.road.map(function (R) {
      var a = Math.min(R[2], R[3]), len = Math.abs(R[3] - R[2]), c0 = R[1];
      function strip(w, attrs) { return R[0] === 'x' ? tile(g, V, a, c0 - w / 2, len, w, attrs) : tile(g, V, c0 - w / 2, a, w, len, attrs); }
      if (R[0] === 'x') box(g, V, a, c0 - 0.3, -0.16, len, 0.6, 0.16, { top: '#2B4A66', left: '#1B3349', right: '#132536' });
      else box(g, V, c0 - 0.3, a, -0.16, 0.6, len, 0.16, { top: '#2B4A66', left: '#1B3349', right: '#132536' });
      strip(0.34, { fill: P.greenD, opacity: 0.34 }); strip(0.13, { fill: '#CFE8A6' });
      return R[0] === 'x' ? [V.p(R[2], c0, 0.1), V.p(R[3], c0, 0.1)] : [V.p(c0, R[2], 0.1), V.p(c0, R[3], 0.1)];
    });
  };

  /* ---------- 카메라 ---------- */
  Flow.prototype.layout = function () {
    var W = this.screen.clientWidth, H = this.screen.clientHeight, i, k;
    if (W < 120 || H < 120) return;   /* 아직 배치 전(스타일 적용 전) */
    this.W = W; this.H = H;
    this.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    [this.bg, this.vig].forEach(function (r) { r.setAttribute('width', W); r.setAttribute('height', H); });
    var tall = this.tall = H > W * 1.05, name = tall ? 'tall' : 'wide', small = this.small = W < 620;
    this.place(name);

    /* 전체 보기 구도: 다섯 받침과 이름을 모두 담는 상자 */
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    this.pos.forEach(function (p) { x0 = Math.min(x0, p[0] - 440); x1 = Math.max(x1, p[0] + 440); y0 = Math.min(y0, p[1] - (tall ? 415 : 330)); y1 = Math.max(y1, p[1] + 300); });
    this.U = tall ? { x: 0, y: 4, w: W, h: H - 8 } : { x: 0, y: small ? 44 : 50, w: W, h: H - (small ? 48 : 58) };
    this.ov = this.fit({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, tall ? 4 : 14);
    this.shots = [];
    for (k = 0; k < STEPS.length; k++) {
      var b = BOX[name][k];
      this.shots.push(this.fit({ x: this.pos[k][0] + b[0], y: this.pos[k][1] + b[1], w: b[2], h: b[3] }, tall ? 2 : 8));
    }

    /* 글자 크기 */
    var fT = small ? 14 : clamp(W / 66, 15, 19), fS = small ? 13 : clamp(W / 80, 13, 16), fN = small ? 17 : clamp(W / 44, 19, 30), fH = small ? 21 : clamp(W / 36, 24, 36);
    for (i = 0; i < this.tags.length; i++) {
      var tg = this.tags[i];
      var an = tall && tg.d.t ? tg.d.t : tg.d.a;
      tg.n.setAttribute('font-size', f2(fT)); tg.n.setAttribute('text-anchor', an);
      if (tg.s) { tg.s.setAttribute('text-anchor', an); tg.s.setAttribute('font-size', f2(fS)); tg.s.setAttribute('y', f2(fT * 1.3)); }
    }
    this.names.forEach(function (n, q) { n.t.setAttribute('font-size', f2(fN)); n.t.setAttribute('text-anchor', LAY[name].name[q][2]); });
    this.heads.forEach(function (n) { n.t.setAttribute('font-size', f2(fH)); T(n.g, small ? 16 : 26, small ? 34 : 20 + fH); });
    this.buildTrack();
    this.buildCues();
  };
  Flow.prototype.fit = function (b, p) {
    var U = this.U, s = Math.max(0.02, Math.min((U.w - 2 * p) / b.w, (U.h - 2 * p) / b.h));
    return { x: b.x + b.w / 2, y: b.y + b.h / 2, s: s };
  };
  /* 먼 거리를 옮길 때 가운데에서 살짝 물러나는 양(로그 배율) */
  Flow.prototype.bumpOf = function (a, b) {
    var s = Math.min(a.s, b.s), d = Math.max(Math.abs(a.x - b.x) * s / this.U.w, Math.abs(a.y - b.y) * s / this.U.h);
    return clamp(d * 0.42, 0, 0.42);
  };
  function moveCam(a, b, p, bump) {
    var e = eio(clamp(p, 0, 1));
    return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), e) - bump * Math.pow(Math.sin(Math.PI * e), 2)) };
  }
  Flow.prototype.buildTrack = function () {
    var tr = [{ t0: 0, t1: ST[0], hold: this.ov, drift: 0 }], prev = this.ov, k, DR = 0.035;
    for (k = 0; k < STEPS.length; k++) {
      var sh = this.shots[k];
      tr.push({ t0: ST[k], t1: ST[k] + MOVE, a: prev, b: sh, bump: k ? this.bumpOf(prev, sh) : 0 });
      tr.push({ t0: ST[k] + MOVE, t1: ST[k + 1], hold: sh, drift: DR });
      prev = { x: sh.x, y: sh.y, s: sh.s * (1 + DR) };
    }
    tr.push({ t0: OUT, t1: OUT + 2.2, a: prev, b: this.ov, bump: 0 });
    tr.push({ t0: OUT + 2.2, t1: TOTAL + 0.01, hold: this.ov, drift: 0 });
    this.track = tr;
  };
  Flow.prototype.camAt = function (t) {
    for (var i = 0; i < this.track.length; i++) {
      var s = this.track[i];
      if (t < s.t0 || t >= s.t1) continue;
      var p = seg(t, s.t0, s.t1);
      if (!s.hold) return moveCam(s.a, s.b, p, s.bump);
      return { x: s.hold.x, y: s.hold.y, s: s.hold.s * (1 + s.drift * p * p * (3 - 2 * p)) };
    }
    return this.ov;
  };
  /* 효과음 큐(전역 시각) */
  Flow.prototype.buildCues = function () {
    var cues = [], k;
    for (k = 0; k < STEPS.length; k++) { cues.push([ST[k] + 0.2, 'whoosh']); cues.push([ST[k] + MOVE - 0.2, 'land']); }
    var note = [0, 0, 0, 0, 0], N = [0, 4, 7, 12];
    TAGS.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (d) { cues.push([ST[d.k] + LEAD + d.at, 'ping', N[note[d.k]++]]); });
    cues.push([OUT + 0.2, 'whoosh']); cues.push([OUT + 2.1, 'ping', 12]);
    cues.sort(function (a, b) { return a[0] - b[0]; });
    this.cues = cues;
  };

  /* ---------- 그리기 ---------- */
  Flow.prototype.curStep = function (t) {
    if (t < ST[0] || t >= OUT + 0.6) return ALL;
    return Math.min(4, Math.floor((t - OV) / STEP));
  };
  Flow.prototype.render = function () {
    if (!this.W) this.layout();
    if (!this.W) return;
    var t = this.t, mode = this.mode, i, k, cam, L = LAY[this.lay];
    var full = mode !== 'tour';

    /* 카메라 */
    if (mode === 'overview') cam = this.ov;
    else if (mode === 'still') cam = this.still === ALL ? this.ov : this.shots[this.still];
    else cam = this.camAt(t);
    var bp = 1;
    if (this.blend) {
      bp = (now() - this.blend.t0) / this.blend.dur;
      if (bp >= 1) { this.blend = null; bp = 1; }
      else cam = moveCam(this.blend.from, cam, bp, this.bumpOf(this.blend.from, cam) * 0.6);
    }
    this.lastCam = cam;
    var U = this.U, ox = U.x + U.w / 2 - cam.x * cam.s, oy = U.y + U.h / 2 - cam.y * cam.s;
    S(this.cam, 'transform', 'translate(' + f2(ox) + ' ' + f2(oy) + ') scale(' + cam.s.toFixed(4) + ')');

    /* 초점: 단계마다 0–1, ovw 는 전체 보기 정도 */
    var act = [], sum = 0;
    for (k = 0; k < 5; k++) {
      if (mode === 'still') act.push(k === this.still ? 1 : 0);
      else if (full) act.push(0);
      else act.push(seg(t, ST[k] + 0.2, ST[k] + 1.3) * (1 - seg(t, ST[k + 1] + 0.5, ST[k + 1] + 1.6)));
      sum += act[k];
    }
    var ovw = full ? (mode === 'still' && this.still !== ALL ? 0 : 1) : (t < ST[0] + 1 ? 1 - seg(t, ST[0], ST[0] + 0.9) : seg(t, OUT + 1.0, OUT + 2.0));
    var wide = full ? ovw : Math.max(1 - seg(t, ST[0] + 0.3, ST[0] + 1.7), seg(t, OUT, OUT + 1.5));
    if (this.blend) {   /* 직접 단계를 옮길 때 초점도 카메라와 함께 바뀐다 */
      var e = eio(bp), F = this.blend;
      for (k = 0; k < 5; k++) act[k] = lerp(F.act[k], act[k], e);
      ovw = F.ovw > ovw ? lerp(F.ovw, ovw, Math.min(1, e * 2)) : lerp(F.ovw, ovw, Math.max(0, e * 2 - 1));
      wide = lerp(F.wide, wide, e);
    }
    this.lastAct = { act: act, ovw: ovw, wide: wide };

    /* 받침: 화면 밖이면 그리지 않는다 */
    var reset = full ? 1 : 1 - seg(t, ST[0], ST[0] + 1.3), clock = this.m;
    for (k = 0; k < 5; k++) {
      var is = this.isles[k], px = ox + this.pos[k][0] * cam.s, py = oy + this.pos[k][1] * cam.s;
      var seen = px > -470 * cam.s && px < this.W + 470 * cam.s && py > -330 * cam.s && py < this.H + 420 * cam.s;
      vis(is.w, seen);
      if (!seen) continue;
      O(is.g, lerp(this.tall ? 0.36 : 0.42, 1, Math.max(act[k], wide)));
      (function (u) {
        is.upd({ u: u, m: clock, act: act[k], reset: reset, g: function (a, b) { return Math.max(reset, seg(u, a, b)); } });
      })(full ? 99 : t - ST[k] - LEAD);
    }

    /* 길 위의 자료 입자 */
    for (i = 0; i < this.dots.length; i++) {
      var d = this.dots[i], rd = this.roads[d.r], a = mod(clock * (this.tall ? 0.5 : 0.24) + d.ph, 1);
      S(d.n, 'cx', lerp(rd[0][0], rd[1][0], a)); S(d.n, 'cy', lerp(rd[0][1], rd[1][1], a));
      S(d.n, 'r', this.tall ? 13 : 11);
      O(d.n, Math.min(1, Math.sin(Math.PI * a) * 4) * (this.tall && i > 11 ? 0 : 1));
    }

    /* 글자 */
    for (i = 0; i < this.tags.length; i++) {
      var tg = this.tags[i], td = tg.d, u2 = full ? 99 : t - ST[td.k] - LEAD;
      var o = clamp(act[td.k] * 2 - 1, 0, 1) * seg(u2, td.at, td.at + 0.5) * (full ? 1 : 1 - seg(t, ST[td.k + 1] - 0.1, ST[td.k + 1] + 0.4));
      vis(tg.g, o > 0.01);
      if (o <= 0.01) continue;
      var q = this.tall && td.qt ? td.qt : td.q;
      T(tg.g, ox + (this.pos[td.k][0] + q[0]) * cam.s, oy + (this.pos[td.k][1] + q[1]) * cam.s + 8 * (1 - eo(seg(u2, td.at, td.at + 0.6))));
      O(tg.g, o);
    }
    for (k = 0; k < 5; k++) {
      var nm = this.names[k], hd = this.heads[k];
      vis(nm.g, ovw > 0.01); vis(hd.g, act[k] > 0.01);
      if (ovw > 0.01) { T(nm.g, ox + (this.pos[k][0] + L.name[k][0]) * cam.s, oy + (this.pos[k][1] + L.name[k][1]) * cam.s); O(nm.g, ovw); }
      O(hd.g, clamp(act[k] * 2 - 1, 0, 1) * (full ? 1 : 1 - seg(t, ST[k + 1], ST[k + 1] + 0.5)));
    }

    /* 단계 표시줄 */
    var cur = mode === 'still' ? this.still : mode === 'overview' ? ALL : this.curStep(t);
    for (k = 0; k < this.bars.length; k++) {
      var pg = full ? (k === cur ? 1 : 0) : t >= OUT ? 1 : seg(t, ST[k], ST[k + 1]);
      this.bars[k].style.transform = 'scaleX(' + f2(pg) + ')';
    }
    if (cur !== this.cur) this.setCap(cur);
  };

  Flow.prototype.setCap = function (i) {
    var self = this, first = this.cur < 0, c = STEPS[i] || ALLCAP;
    this.cur = i;
    for (var k = 0; k < this.stepBtns.length; k++) {
      if (k === i) this.stepBtns[k].setAttribute('aria-current', 'step');
      else this.stepBtns[k].removeAttribute('aria-current');
    }
    function put() {
      self.capNo.textContent = c.no; self.capNo.hidden = !c.no;
      self.capTitle.textContent = c.name;
      self.capSub.textContent = c.cap;
      self.capEl.className = 'fs-cap';
    }
    clearTimeout(this.capT);
    if (first || reduced) { put(); return; }
    this.capEl.className = 'fs-cap swap';
    this.capT = setTimeout(put, 200);
  };

  /* ---------- 조작 ---------- */
  Flow.prototype.startBlend = function () {
    if (reduced || !this.lastCam) { this.blend = null; return; }
    var l = this.lastAct;
    this.blend = { from: this.lastCam, act: l.act, ovw: l.ovw, wide: l.wide, t0: now(), dur: 1300 };
    this.kick();
  };
  /* 멈춘 상태에서도 카메라 전환이 끝날 때까지 그린다 */
  Flow.prototype.kick = function () {
    var self = this;
    if (this.playing || this.kraf) return;
    var loop = function () {
      self.kraf = 0;
      if (self.playing) return;
      self.render();
      if (self.blend) self.kraf = requestAnimationFrame(loop);
    };
    this.kraf = requestAnimationFrame(loop);
  };
  Flow.prototype.enterOverview = function () {
    if (reduced) { this.still = ALL; this.render(); this.syncAll(); return; }
    this.startBlend();
    this.mode = 'overview'; this.debug = false;
    this.render(); this.sync();
  };
  Flow.prototype.exitOverview = function () {
    if (this.mode === 'tour') return;
    this.startBlend();
    this.mode = 'tour';
  };
  Flow.prototype.go = function (k) {
    k = mod(k, STEPS.length);
    if (reduced) {
      this.still = k;
      this.render(); this.syncAll();
      if (this.snd) this.snd.sfx('whoosh');
      return;
    }
    this.startBlend();
    this.mode = 'tour'; this.debug = false; this.userPaused = false;
    this.t = ST[k] + MOVE - 0.6;
    this.render(); this.sync();
  };
  Flow.prototype.swipe = function (dir) {
    var cur = this.cur;
    if (cur === ALL) cur = dir > 0 ? -1 : STEPS.length;
    this.go(cur + dir);
  };
  /* 누른 자리의 받침 */
  Flow.prototype.isleAt = function (cx, cy) {
    var c = this.lastCam, r = this.screen.getBoundingClientRect(), U = this.U, best = -1, bd = 1.25;
    if (!c) return -1;
    var wx = (cx - r.left - (U.x + U.w / 2)) / c.s + c.x, wy = (cy - r.top - (U.y + U.h / 2)) / c.s + c.y;
    for (var i = 0; i < 5; i++) {
      var d = Math.abs(wx - this.pos[i][0]) / 433 + Math.abs(wy + 40 - this.pos[i][1]) / 290;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  Flow.prototype.tap = function (cx, cy) {
    if (this.mode === 'overview' || (this.mode === 'still' && this.still === ALL)) {
      var k = this.isleAt(cx, cy);
      if (k >= 0) this.go(k);
      return;
    }
    if (!reduced) this.playBtn.click();
  };
  Flow.prototype.syncAll = function () {
    var ov = this.mode === 'overview' || (this.mode === 'still' && this.still === ALL);
    this.allBtn.setAttribute('aria-pressed', ov ? 'true' : 'false');
    this.root.classList.toggle('fs-ov', ov);
  };
  /* 전체 보기에서도 연기와 바람은 계속 흐른다(시간표만 멈춘다) */
  Flow.prototype.sync = function () {
    var want = !reduced && !this.debug && !this.userPaused && this.inView && !document.hidden, tour = this.mode === 'tour';
    if (want && !this.playing) {
      var self = this;
      this.playing = true; this.last = 0;
      if (this.kraf) { cancelAnimationFrame(this.kraf); this.kraf = 0; }
      this.raf = requestAnimationFrame(function (ts) { self.tick(ts); });
    } else if (!want && this.playing) {
      this.playing = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this.blend) this.kick();
    }
    var showPause = tour && (this.playing || (!this.userPaused && !this.debug && !this.inView));
    this.playBtn.innerHTML = showPause ? ICON_PAUSE : ICON_PLAY;
    this.playBtn.setAttribute('aria-label', showPause ? '일시정지' : '재생');
    this.root.classList.toggle('fs-held', tour && this.userPaused && !this.debug);
    this.syncAll();
    if (this.snd) this.snd.active(this.playing && tour);
  };
  Flow.prototype.tick = function (ts) {
    if (!this.playing) return;
    var self = this, dt = this.last ? Math.min(ts - this.last, 60) / 1000 : 0;
    this.last = ts;
    this.m += dt;
    if (this.mode === 'tour') {
      var prev = this.t;
      this.t = mod(prev + dt, TOTAL);
      if (this.snd && dt > 0) this.snd.cues(prev, this.t, this.cues, TOTAL);
    }
    this.render();
    this.raf = requestAnimationFrame(function (t2) { self.tick(t2); });
  };

  /* ---------- 시작 ---------- */
  var flow = null;
  try { flow = new Flow(ROOT); } catch (err) { if (window.console) console.error(err); }
  window.__flow = {
    stage: flow, total: TOTAL, starts: ST,
    seek: function (t) { if (!flow) return; flow.blend = null; flow.debug = true; flow.mode = 'tour'; flow.t = mod(t, TOTAL); flow.m = 20 + flow.t; flow.render(); flow.sync(); },
    focus: function (n) {
      n = clamp(Math.round(n), 1, 5);
      if (reduced) flow.go(n - 1); else this.seek(ST[n - 1] + STEP - 0.1);
    },
    overview: function () { if (!flow) return; flow.blend = null; flow.debug = true; flow.mode = reduced ? 'still' : 'overview'; flow.still = ALL; flow.render(); flow.sync(); },
    cam: function () { return flow && flow.lastCam; }
  };
})();

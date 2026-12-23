/* FEET Lab — 본문 속 입체 그림 (멈춘 그림). <div class="fig3d" data-fig="air"></div>
   assets/scene-kit.js 를 먼저 불러올 것 */
(function () {
  'use strict';
  var S = window.FEETScene;
  if (!S) return;
  var P = S.P, el = S.el;
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function text(g, x, y, s, size, o) {
    o = o || {};
    var n = el('text', { x: x, y: y, 'font-size': size, fill: o.fill || P.text, 'font-family': S.FONT, 'font-weight': o.w || 600, 'text-anchor': o.a || 'start', 'letter-spacing': '-0.02em' }, g);
    n.textContent = s;
  }
  function smoke(g, D, x, y, n, dx, dy, r) {
    for (var k = 0; k < n; k++) { var a = k / n; el('circle', { cx: x + a * dx, cy: y + dy * Math.pow(a, 0.7) + Math.sin(k * 2) * r * 0.25, r: r * (0.35 + 1.5 * a), fill: D.puff, opacity: (0.85 * (1 - a)).toFixed(2) }, g); }
  }
  var FIG = {
    /* 대기: 굴뚝에서 나온 입자와 이동 측정 */
    air: { vb: '0 0 720 440', draw: function (g, D) {
      var V = S.view(360, 150, 25), k;
      S.box(g, V, -1, -1, -0.6, 12, 12, 0.6, { top: P.lot, left: '#0B1A29', right: '#081420' });
      S.tile(g, V, -1, 5.4, 12, 1.7, { fill: P.road });
      var c = S.cyl(g, V, D, 1.6, 1.2, 0, 0.34, 4.1, { r2: 0.25, hole: true });
      S.plant(g, V, D, 0.6, 1.9, 3.6, 2.4, 1.3, { teeth: 4, lit: true, seed: 2 });
      S.box(g, V, 5.6, 0.4, 0, 1.8, 1.8, 2.1); S.windows(g, V, 5.6, 0.4, 1.3, 1.8, 1.8, 'L', 4, 0.34, function (n) { return n !== 1; }); S.windows(g, V, 5.6, 0.4, 0.6, 1.8, 1.8, 'R', 4, 0.34, function (n) { return n % 2 === 0; });
      S.plant(g, V, D, 5.4, 2.8, 4.4, 1.8, 1, { teeth: 4, lit: true, seed: 5, nL: 7 });
      S.plant(g, V, D, 0.2, 7.8, 3.2, 2.2, 1, { lit: true, seed: 1 }); S.plant(g, V, D, 6.4, 7.8, 3.2, 2.2, 1.1, { stack: 2.3, stackR: 0.15, lit: true, seed: 7 });
      var o = V.p(5, 6.25, 0), v = el('g', { transform: 'translate(' + o[0] + ',' + o[1] + ')' }, g); S.van(v, S.view(0, 0, 31), 'x+');
      smoke(g, D, c.top[0], c.top[1], 14, 330, -46, 26);
      for (k = 0; k < 70; k++) { var a = Math.pow(rnd(k + 3), 0.8), w = 8 + a * 50, q = rnd(k * 5) + rnd(k * 9) - 1; el('circle', { cx: (c.top[0] + a * 345).toFixed(1), cy: (c.top[1] - 46 * Math.pow(a, 0.7) + q * w).toFixed(1), r: (1.6 + rnd(k * 3) * 4.6).toFixed(1), fill: Math.abs(q) < 0.22 ? D.sRed : Math.abs(q) < 0.5 ? D.sAmber : D.sGreen, opacity: (1 - a * 0.45).toFixed(2) }, g); }
      var d = S.drone(g, D, 0.52); d.g.setAttribute('transform', 'translate(596,52)');
    } },
    /* 소재: 겹친 2차원 격자(원자 모형) */
    lattice: { vb: '0 0 720 440', draw: function (g, D) {
      var V = S.view(360, 160, 40), q = Math.sqrt(3), L, i, j;
      el('ellipse', { cx: 360, cy: 372, rx: 300, ry: 70, fill: D.poolSky, opacity: 0.45 }, g);
      for (L = 0; L < 2; L++) {
        var z = L * 2.5 - 1.5, at = [], n;
        for (i = 0; i < 6; i++) for (j = 0; j < 6; j++) {
          var x = i * q * 0.72 + (j & 1) * q * 0.36, y = j * 1.08;
          at.push([x - 0.3, y - 0.2, 0], [x - 0.3, y + 0.52, 1]);
        }
        var bg = el('g', { stroke: L ? '#8FB4CC' : '#4E6F88', 'stroke-width': L ? 5 : 4, 'stroke-linecap': 'round' }, g);
        for (i = 0; i < at.length; i++) for (j = i + 1; j < at.length; j++) {
          var dd = Math.sqrt(Math.pow(at[i][0] - at[j][0], 2) + Math.pow(at[i][1] - at[j][1], 2));
          if (dd < 0.78) { var a = V.p(at[i][0], at[i][1], z), b = V.p(at[j][0], at[j][1], z); el('line', { x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1) }, bg); }
        }
        at.sort(function (m, o) { return m[0] + m[1] - o[0] - o[1]; });
        for (n = 0; n < at.length; n++) {
          var p = V.p(at[n][0], at[n][1], z), hot = L && (n === 28 || n === 45);
          el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: hot ? 16 : at[n][2] ? 9.5 : 12, fill: hot ? D.sAmber : at[n][2] ? D.sGreen : D.sSky, opacity: L ? 1 : 0.55 }, g);
        }
      }
    } },
    /* 과제 배경 1: 큰 굴뚝과 소규모 사업장 */
    whyA: { vb: '0 0 480 290', draw: function (g, D) {
      var V = S.view(216, 104, 21), i, j;
      S.box(g, V, -0.6, -0.6, -0.5, 12, 12, 0.5, { top: P.lot, left: '#0B1A29', right: '#081420' });
      var c = S.cyl(g, V, D, 1.2, 1, 0, 0.36, 4.3, { r2: 0.26, hole: true });
      el('circle', { cx: c.top[0], cy: c.top[1] + 26, r: 44, fill: D.poolGreen }, g);
      S.plant(g, V, D, 0.4, 1.4, 3, 2, 1.2, { lit: true, seed: 3 });
      smoke(g, D, c.top[0], c.top[1], 9, 120, -18, 12);
      for (var s = 0; s < 7; s++) for (i = 0; i < 4; i++) { j = s - i; if (j < 0 || j > 3 || (i < 2 && j < 2)) continue; S.plant(g, V, D, i * 2.9 + 0.2, j * 2.9 + 0.2, 1.9, 1.7, 0.75, { teeth: 2, seed: i + j, nL: 3, nR: 2 }); }
      text(g, c.top[0] - 18, c.top[1] + 24, '실시간 측정', 17, { a: 'end', fill: P.green });
      text(g, 368, 246, '사각지대', 19, { fill: P.amber });
    } },
    /* 과제 배경 2: 100개 가운데 92개 */
    whyB: { vb: '0 0 480 290', draw: function (g, D) {
      var V = S.view(300, 88, 18.5), i, j;
      for (var s = 0; s < 19; s++) for (i = 0; i < 10; i++) { j = s - i; if (j < 0 || j > 9) continue; var big = i < 4 && j < 2; S.box(g, V, i + 0.12, j + 0.12, 0, 0.76, 0.76, big ? 1.7 : 0.45, big ? { top: '#C4E495', left: '#7FAE45', right: '#5E8A2E' } : { top: '#5F7F9C', left: '#35526C', right: '#243C52' }); }
      text(g, 24, 74, '92% 이상', 42, { w: 700 });
      text(g, 26, 106, '소규모 사업장', 19, { fill: P.sub });
      void D;
    } },
    /* 과제 배경 3: 농도는 높은데 배출원을 모른다 */
    whyC: { vb: '0 0 480 290', draw: function (g, D) {
      var V = S.view(240, 72, 20.5), i, j;
      S.box(g, V, -0.4, -0.4, -0.5, 10.8, 10.8, 0.5, { top: '#122A3F', left: '#0B1A29', right: '#081420' });
      for (var s = 0; s < 19; s++) for (i = 0; i < 10; i++) { j = s - i; if (j < 0 || j > 9) continue; var v = Math.exp(-(Math.pow(i - 5.6, 2) + Math.pow(j - 3.6, 2)) / 6); if (v < 0.06) { S.tile(g, V, i + 0.06, j + 0.06, 0.88, 0.88, { fill: '#1E3D57' }); continue; } var c = S.heat(v); S.box(g, V, i + 0.06, j + 0.06, 0, 0.88, 0.88, v * 2.9, { top: S.mix(c, '#ffffff', 0.12), left: S.mix(c, P.bg0, 0.32), right: S.mix(c, P.bg0, 0.5) }); }
      text(g, 24, 54, '고농도 발생', 21, { w: 700 }); text(g, 24, 82, '배출원 확인 어려움', 17, { fill: P.sub });
      void D;
    } }
  };
  [].forEach.call(document.querySelectorAll('[data-fig]'), function (host) {
    var f = FIG[host.getAttribute('data-fig')];
    if (!f) return;
    var svg = el('svg', { viewBox: f.vb, 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid slice' });
    f.draw(el('g', {}, svg), S.defs(svg));
    host.appendChild(svg);
  });
})();

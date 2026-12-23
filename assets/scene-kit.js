/* FEET Lab — 입체 장면 도구 (모든 모션이 함께 쓴다)
   면과 빛으로 그리는 아이소메트릭 도형, 음영 구, 부드러운 연기. 외부 라이브러리 없음.
   motion.js 보다 먼저 불러올 것. window.FEETScene */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  /* 장면 공용 색 */
  var P = {
    bg0: '#0A1826', bg1: '#12293F',
    text: '#F1F5F9', sub: '#AEBFCF', dim: '#6F879E', hair: '#2C465E',
    ground: '#14293D', road: '#0E2032', lot: '#1A3249',
    top: '#3D5C79', left: '#28435C', right: '#1A3147',      /* 일반 건물 세 면 */
    topD: '#294259', leftD: '#1D344A', rightD: '#14273A',   /* 어두운 건물 */
    lit: '#F6D58A',                                         /* 창문 불빛 */
    green: '#A3CF62', greenD: '#6BA03A', sky: '#86C8EA', amber: '#F2AE45', red: '#E8604A',
    metalA: '#D5DFE8', metalB: '#7E94A8', metalC: '#40566B'
  };
  var FONT = '"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  function f2(v) { return Math.round(v * 100) / 100; }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* 두 색 섞기: mix('#112233', '#ffffff', .3) */
  function mix(a, b, p) {
    var o = '#';
    for (var i = 1; i < 7; i += 2) {
      var x = parseInt(a.substr(i, 2), 16), y = parseInt(b.substr(i, 2), 16);
      o += ('0' + Math.round(x + (y - x) * p).toString(16)).slice(-2);
    }
    return o;
  }
  /* 농도 0–1 → 색 (초록 → 노랑 → 빨강, 매끄럽게) */
  function heat(v) {
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    return v < 0.5 ? mix('#5F9A52', P.amber, v * 2) : mix(P.amber, P.red, (v - 0.5) * 2);
  }

  /* ---------- 그라데이션 정의: svg 하나마다 한 번. 돌려받은 객체의 id 를 url(#…) 로 쓴다 ---------- */
  var uid = 0;
  function defs(svg) {
    var u = 'sk' + (++uid), d = el('defs', {}, svg), out = { node: d };
    function stops(g, list) { for (var i = 0; i < list.length; i++) el('stop', { offset: list[i][0], 'stop-color': list[i][1], 'stop-opacity': list[i][2] == null ? 1 : list[i][2] }, g); }
    function rad(name, list, o) {
      var a = { id: u + name, cx: '50%', cy: '50%', r: '50%' };
      if (o) for (var k in o) a[k] = o[k];
      stops(el('radialGradient', a, d), list); out[name] = 'url(#' + u + name + ')';
    }
    function lin(name, list, o) {
      var a = { id: u + name, x1: 0, y1: 0, x2: 1, y2: 0 };
      if (o) for (var k in o) a[k] = o[k];
      stops(el('linearGradient', a, d), list); out[name] = 'url(#' + u + name + ')';
    }
    out.rad = rad; out.lin = lin;
    lin('bg', [[0, P.bg0], [1, P.bg1]], { x2: 0, y2: 1 });
    /* 금속 원통(가로 음영) */
    lin('metal', [[0, P.metalC], [0.18, P.metalB], [0.36, P.metalA], [0.6, P.metalB], [1, P.metalC]]);
    lin('stack', [[0, '#2A4056'], [0.3, '#7D94A9'], [0.55, '#5A748C'], [1, '#1D3246']]);
    /* 부드러운 연기 */
    rad('puff', [[0, '#C9D6E2', 0.75], [0.55, '#A9BBCB', 0.32], [1, '#A9BBCB', 0]]);
    rad('puffWarm', [[0, P.amber, 0.7], [0.6, P.amber, 0.24], [1, P.amber, 0]]);
    /* 음영이 있는 구: 왼쪽 위에서 빛 */
    var hl = { cx: '36%', cy: '30%', r: '72%' };
    function sph(name, c) { rad(name, [[0, mix(c, '#ffffff', 0.62)], [0.32, c], [1, mix(c, '#07121d', 0.66)]], hl); }
    sph('sSky', P.sky); sph('sGreen', P.green); sph('sAmber', P.amber); sph('sRed', P.red); sph('sGrey', '#93A7BA'); sph('sBlack', '#2B2F36'); sph('sWhite', '#E3EAF1');
    out.sphere = sph;
    /* 바닥에 고이는 빛 */
    rad('poolGreen', [[0, P.green, 0.42], [1, P.green, 0]]);
    rad('poolAmber', [[0, P.amber, 0.4], [1, P.amber, 0]]);
    rad('poolRed', [[0, P.red, 0.45], [1, P.red, 0]]);
    rad('poolSky', [[0, P.sky, 0.34], [1, P.sky, 0]]);
    return out;
  }

  /* ---------- 아이소메트릭 ---------- */
  var CX = Math.cos(Math.PI / 6);
  /* 원점(화면 좌표)과 배율로 시점을 만든다. V.p(x,y,z) → [화면x, 화면y]
     x 는 오른쪽 아래, y 는 왼쪽 아래, z 는 위 */
  function view(ox, oy, s) {
    return {
      ox: ox, oy: oy, s: s,
      p: function (x, y, z) { return [ox + (x - y) * s * CX, oy + (x + y) * s * 0.5 - (z || 0) * s]; }
    };
  }
  function pts(V, list) {
    return list.map(function (q) { var a = V.p(q[0], q[1], q[2]); return f2(a[0]) + ',' + f2(a[1]); }).join(' ');
  }
  function poly(parent, V, list, attrs) { attrs = attrs || {}; attrs.points = pts(V, list); return el('polygon', attrs, parent); }
  /* 바닥에 놓인 사각형 */
  function tile(parent, V, x, y, w, d, attrs, z) {
    z = z || 0;
    return poly(parent, V, [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], attrs);
  }
  /* 상자: 보이는 세 면. 돌려주는 set(h) 로 높이를 바꿀 수 있다 */
  function box(parent, V, x, y, z, w, d, h, c) {
    c = c || {};
    var g = el('g', {}, parent);
    var L = el('polygon', { fill: c.left || P.left }, g), R = el('polygon', { fill: c.right || P.right }, g), T = el('polygon', { fill: c.top || P.top }, g);
    function set(hh) {
      var t = z + hh;
      L.setAttribute('points', pts(V, [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]]));
      R.setAttribute('points', pts(V, [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, t], [x + w, y, t]]));
      T.setAttribute('points', pts(V, [[x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]]));
    }
    set(h);
    return { g: g, L: L, R: R, T: T, set: set };
  }
  /* 상자 옆면의 창문 줄. face 'L'(왼쪽 면) 또는 'R', n 칸, on(i) → 불 켜짐 여부 */
  function windows(parent, V, x, y, z, w, d, face, n, wh, on, color) {
    var out = [], len = face === 'L' ? w : d, step = len / n, m = step * 0.24;
    for (var i = 0; i < n; i++) {
      var a = i * step + m, b = (i + 1) * step - m, q;
      if (face === 'L') q = [[x + a, y + d, z], [x + b, y + d, z], [x + b, y + d, z + wh], [x + a, y + d, z + wh]];
      else q = [[x + w, y + a, z], [x + w, y + b, z], [x + w, y + b, z + wh], [x + w, y + a, z + wh]];
      var lit = on ? on(i) : false;
      out.push(poly(parent, V, q, { fill: lit ? (color || P.lit) : '#0F2233', opacity: lit ? 0.92 : 0.6 }));
    }
    return out;
  }
  /* 세운 원통(굴뚝·탱크). D 는 defs() 결과 */
  function cyl(parent, V, D, x, y, z, r, h, o) {
    o = o || {};
    var g = el('g', {}, parent), b = V.p(x, y, z), t = V.p(x, y, z + h), rx = r * V.s * 1.22, ry = rx * 0.58, r2 = o.r2 == null ? rx : o.r2 * V.s * 1.22, ry2 = r2 * 0.58;
    el('path', { d: 'M' + f2(b[0] - rx) + ' ' + f2(b[1]) + 'A' + f2(rx) + ' ' + f2(ry) + ' 0 0 0 ' + f2(b[0] + rx) + ' ' + f2(b[1]) + 'L' + f2(t[0] + r2) + ' ' + f2(t[1]) + 'A' + f2(r2) + ' ' + f2(ry2) + ' 0 0 1 ' + f2(t[0] - r2) + ' ' + f2(t[1]) + 'Z', fill: o.fill || D.stack }, g);
    el('ellipse', { cx: f2(t[0]), cy: f2(t[1]), rx: f2(r2), ry: f2(ry2), fill: o.top || '#8DA3B7' }, g);
    if (o.hole) el('ellipse', { cx: f2(t[0]), cy: f2(t[1]), rx: f2(r2 * 0.7), ry: f2(ry2 * 0.7), fill: '#0B1826' }, g);
    return { g: g, top: t, base: b, rx: r2, ry: ry2 };
  }
  /* 톱니 지붕 공장. (x,y) 뒤쪽 모서리, w×d 바닥, h 높이. c: {top,left,right} */
  function plant(parent, V, D, x, y, w, d, h, o) {
    o = o || {};
    var c = o.c || {}, g = el('g', {}, parent), n = o.teeth || 3, st = w / n, rh = h * 0.42;
    var stackAt = null;
    if (o.stack) stackAt = cyl(g, V, D, x + w * 0.16, y + d * 0.2, 0, o.stackR || w * 0.06, o.stack, { hole: true });
    box(g, V, x, y, 0, w, d, h, c);
    for (var i = 0; i < n; i++) {
      var a = x + i * st, b = a + st;
      poly(g, V, [[a, y, h + rh], [b, y, h], [b, y + d, h], [a, y + d, h + rh]], { fill: c.top || P.top });
      poly(g, V, [[a, y + d, h], [b, y + d, h], [a, y + d, h + rh]], { fill: c.left || P.left });
    }
    if (o.win !== false) {
      var seed = o.seed || 0;
      windows(g, V, x, y, h * 0.42, w, d, 'L', o.nL || 4, h * 0.26, function (q) { return o.lit ? (q * 7 + seed) % 3 !== 0 : false; });
      windows(g, V, x, y, h * 0.42, w, d, 'R', o.nR || 3, h * 0.26, function (q) { return o.lit ? (q * 5 + seed) % 2 === 0 : false; });
    }
    return { g: g, stack: stackAt };
  }
  /* 측정 차량. dir: 'x+','x-','y+','y-' 진행 방향. 길이 약 2.2, 폭 1. 중심이 (0,0).
     움직일 때는 바깥 <g> 를 translate 한다: 화면 이동량 = V.p(x,y,0) - V.p(0,0,0) */
  function van(parent, V, dir) {
    var g = el('g', {}, parent), alongX = dir.charAt(0) === 'x', fwd = dir.charAt(1) === '+';
    var white = { top: '#F4F7FA', left: '#C3D0DC', right: '#94A7B9' }, glass = { top: '#33506A', left: '#22394F', right: '#1A2E42' }, gr = { top: P.green, left: '#7FAE45', right: '#5E8A2E' };
    function b(a, z, len, h, c, inset) {
      inset = inset || 0;
      if (alongX) box(g, V, a, -0.5 + inset, z, len, 1 - inset * 2, h, c); else box(g, V, -0.5 + inset, a, z, 1 - inset * 2, len, h, c);
      if (inset < 0) g.lastChild.removeChild(g.lastChild.lastChild);   /* 옆띠는 윗면이 없다 */
    }
    var sh = alongX ? [-1.2, -0.6, 2.4, 1.2] : [-0.6, -1.2, 1.2, 2.4];
    tile(g, V, sh[0], sh[1], sh[2], sh[3], { fill: '#050D16', opacity: 0.4 });
    b(-1.1, 0.12, 2.2, 0.18, { top: '#1A2C3E', left: '#142435', right: '#0F1D2B' });
    var cab = function () { b(fwd ? 0.55 : -1.1, 0.3, 0.55, 0.3, white); b(fwd ? 0.55 : -1.0, 0.6, 0.45, 0.26, glass, 0.06); };
    var body = function () { b(fwd ? -1.1 : -0.55, 0.3, 1.65, 0.78, white); b(fwd ? -1.1 : -0.55, 0.56, 1.65, 0.14, gr, -0.004); };
    if (fwd) { body(); cab(); } else { cab(); body(); }
    /* 지붕 흡입구 */
    var m = V.p(alongX ? (fwd ? -0.6 : 0.3) : 0, alongX ? 0 : (fwd ? -0.6 : 0.3), 1.08), k = V.s;
    el('rect', { x: f2(m[0] - k * 0.045), y: f2(m[1] - k * 0.55), width: f2(k * 0.09), height: f2(k * 0.55), fill: P.metalA }, g);
    el('path', { d: 'M' + f2(m[0] - k * 0.17) + ' ' + f2(m[1] - k * 0.52) + 'L' + f2(m[0]) + ' ' + f2(m[1] - k * 0.72) + 'L' + f2(m[0] + k * 0.17) + ' ' + f2(m[1] - k * 0.52) + 'Z', fill: P.metalA }, g);
    return { g: g, inlet: [m[0], m[1] - k * 0.62] };
  }
  /* 드론(옆에서 비스듬히 본 모습, 폭 약 200*s). props 네 개의 rx 를 흔들면 도는 것처럼 보인다 */
  function drone(parent, D, s) {
    var g = el('g', { transform: 'scale(' + s + ')' }, el('g', {}, parent)), props = [];
    [[-78, -22, 0.8], [78, -22, 0.8], [-92, 8, 1], [92, 8, 1]].forEach(function (a) {
      el('path', { d: 'M0 0L' + a[0] + ' ' + a[1], stroke: a[2] < 1 ? '#5F7589' : '#8CA1B4', 'stroke-width': 7 * a[2], 'stroke-linecap': 'round' }, g);
      el('rect', { x: a[0] - 6, y: a[1] - 16, width: 12, height: 18, rx: 3, fill: '#B7C5D2' }, g);
      props.push(el('ellipse', { cx: a[0], cy: a[1] - 17, rx: 40 * a[2], ry: 6 * a[2], fill: '#DCE6EF', opacity: 0.42 }, g));
    });
    el('path', { d: 'M-34 -14Q0 -30 34 -14L40 8Q0 26 -40 8Z', fill: D.metal }, g);
    el('path', { d: 'M-34 -14Q0 -30 34 -14Q0 -2 -34 -14Z', fill: '#EEF3F7' }, g);
    el('circle', { cx: 0, cy: 10, r: 6, fill: P.green }, g);
    return { g: g.parentNode, props: props };
  }
  /* 연기 한 덩이: 반지름을 바꿔 가며 쓴다 */
  function puff(parent, D, warm) { return el('circle', { r: 10, fill: warm ? D.puffWarm : D.puff }, parent); }

  window.FEETScene = {
    P: P, FONT: FONT, el: el, mix: mix, heat: heat, defs: defs, view: view, pts: pts, poly: poly, tile: tile,
    box: box, windows: windows, cyl: cyl, plant: plant, van: van, drone: drone, puff: puff, f2: f2
  };
})();

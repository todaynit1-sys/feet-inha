/* FEET Lab — 모션 무대 v3: 블렌더로 렌더링한 영상(assets/video/) 위에 HTML 이름표를 얹는다.
   마크업: <section class="mstage" data-motion="platform|flow"> … </section>
   이름표 위치는 assets/tracks.js(블렌더가 내보낸 화면 좌표)를 따른다. 장면 원본은 blender/scenes.py.
   소리는 assets/motion-audio.js 가 맡는다(기본 꺼짐, 음성 없음).
   확인용: 주소 뒤 ?t=초, window.__mstage.seek(초) */
(function () {
  'use strict';
  var reduced = false, still = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
  try { still = !!(navigator.connection && navigator.connection.saveData); } catch (e2) { still = false; }
  var XF = 0.45, TAIL = 0.45, VER = 17, DIR = 'assets/video/', TR = window.FEETTracks || {};

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function eo(p) { return 1 - Math.pow(1 - p, 3); }
  function eio(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function f2(v) { return Math.round(v * 100) / 100; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function vis(n, on) { n.style.visibility = on ? '' : 'hidden'; }
  function div(cls, parent, html) { var d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; if (parent) parent.appendChild(d); return d; }

  /* ---------- 영상 화면 ----------
     defs[i] = { clip, dur, labels:[{ at, out, on(좌표 이름), al(t 위 | r 오른쪽 | l 왼쪽 | c 가운데), pos(tl tr bl br), html, n:[끝값, 시작, 걸리는 시간] }] } */
  function Clips(screen, defs) {
    var self = this;
    this.box = div('sv', screen); this.box.setAttribute('aria-hidden', 'true');
    this.w = screen.clientWidth; this.h = screen.clientHeight; this.first = true; this.cur = -1; this.held = 0;
    this.items = defs.map(function (d) {
      var it = { d: d, el: div('sv-l', self.box), v: null, labels: [], tr: TR[d.clip] || {} }, corner = {};
      if (d.strips) {
        it.el.classList.add('sv-strips');
        it.el.innerHTML = d.strips.map(function (s) { return '<div style="background-image:url(' + DIR + s[0] + '.webp?v=' + VER + ')"><b>' + s[1] + '</b></div>'; }).join('');
      } else it.poster = DIR + d.clip + (reduced || still ? '' : '-0') + '.webp?v=' + VER;
      (d.labels || []).forEach(function (L) {
        var par = it.el;
        if (L.pos) par = corner[L.pos] || (corner[L.pos] = div('sv-c at-' + L.pos, it.el));
        var n = div((L.on ? 'sv-t al-' + (L.al || 't') : 'sv-p') + (L.cls ? ' ' + L.cls : ''), par, L.html);
        it.labels.push({ L: L, n: n, num: n.querySelector('[data-n]'), s: -1 });
      });
      if (d.px != null) it.el.style.setProperty('--px', d.px * 100 + '%');
      vis(it.el, false);
      return it;
    });
    if ('ResizeObserver' in window) new ResizeObserver(function () { self.w = screen.clientWidth; self.h = screen.clientHeight; self.items.forEach(function (it) { it.labels.forEach(function (q) { q.bw = 0; }); }); if (self.last) self.render.apply(self, self.last); }).observe(screen);
  }
  Clips.prototype.load = function (it) {
    if (it.poster) { it.el.style.backgroundImage = 'url(' + it.poster + ')'; it.poster = null; }
    if (it.v || it.d.strips || reduced || still) return;
    var v = it.v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.tabIndex = -1;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('disablepictureinpicture', '');
    [['webm', 'video/webm; codecs="av01.0.05M.08"'], ['mp4', 'video/mp4']].forEach(function (q) { var s = document.createElement('source'); s.src = DIR + it.d.clip + '.' + q[0] + '?v=' + VER; s.type = q[1]; v.appendChild(s); });
    it.el.insertBefore(v, it.el.firstChild);
    var self = this; v.addEventListener('loadeddata', function () { if (self.last) self.render.apply(self, self.last); });
    v.load();
  };
  /* 영상이 준비될 때까지 시계를 잠깐 멈춘다(최대 6초) */
  Clips.prototype.ready = function (dt) {
    var it = this.items[this.cur], v = it && it.v;
    if (!v || v.readyState >= 2 && !v.seeking) { this.held = 0; return true; }
    this.held += dt;
    return this.held > 6;
  };
  Clips.prototype.sync = function (it, lt, playing) {
    var v = it.v; if (!v || !v.readyState) return;
    lt = clamp(lt, 0, (v.duration || lt + 1) - 0.04);
    if (Math.abs(v.currentTime - lt) > (playing ? 0.3 : 0.03) && !v.seeking) v.currentTime = lt;
    if (playing && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    else if (!playing && !v.paused) v.pause();
  };
  Clips.prototype.place = function (it, q, lt) {
    var a = it.tr[q.L.on], L = q.L; if (!a) return;
    var i = clamp(lt * 8, 0, a.length - 1), k = Math.floor(i), b = a[Math.min(k + 1, a.length - 1)], x = lerp(a[k][0], b[0], i - k), y = lerp(a[k][1], b[1], i - k);
    var A = it.tr.ar || 16 / 9, s = Math.max(this.w / A, this.h), W = s * A;
    x = x * W - (W - this.w) * (this.w < 700 && it.d.px != null ? it.d.px : 0.5); y = y * s - (s - this.h) / 2;
    if (!q.bw) { q.bw = q.n.offsetWidth; q.bh = q.n.offsetHeight; }
    var g = L.cls && L.cls.indexOf('bare') >= 0 ? 2 : L.cls && L.cls.indexOf('far') >= 0 ? this.h * 0.1 : 14, al = L.al || 't';
    if (al === 't') { x -= q.bw / 2; y -= q.bh + g; } else if (al === 'b') { x -= q.bw / 2; y += g; } else if (al === 'c') { x -= q.bw / 2; y -= q.bh * 0.64; } else if (al === 'r') { x += g; y -= q.bh / 2; } else { x -= q.bw + g; y -= q.bh / 2; }
    x = clamp(x, 8, Math.max(8, this.w - q.bw - 8)); y = clamp(y, 8, Math.max(8, this.h - q.bh - 8));
    q.n.style.transform = 'translate(' + f2(x) + 'px,' + f2(y) + 'px)';
  };
  Clips.prototype.render = function (cur, lt, playing) {
    this.last = [cur, lt, playing];
    if (cur !== this.cur) { this.prev = this.first || reduced ? -1 : this.cur; if (this.prev !== mod(cur - 1, this.items.length)) this.prev = -1; this.cur = cur; }
    if (lt > 0.1) this.first = false;
    var n = this.items.length, nx = mod(cur + 1, n);
    this.load(this.items[cur]);
    if (playing && lt > this.items[cur].d.dur - 3) this.load(this.items[nx]);
    for (var i = 0; i < n; i++) {
      var it = this.items[i], now = i === cur, old = i === this.prev && lt < XF, l = now ? lt : it.d.dur + lt;
      if (!now && !old) { if (it.on !== 0) { it.on = 0; vis(it.el, false); if (it.v) it.v.pause(); } continue; }
      if (it.on !== 1) { it.on = 1; vis(it.el, true); }
      it.el.style.zIndex = now ? 2 : 1;
      it.el.style.opacity = now && this.prev >= 0 ? f2(eio(seg(lt, 0, XF))) : 1;
      this.sync(it, l, playing);
      for (var k = 0; k < it.labels.length; k++) {
        var q = it.labels[k], L = q.L, p = eo(seg(l, L.at || 0.3, (L.at || 0.3) + 0.45)) * (L.out ? 1 - seg(l, L.out, L.out + 0.3) : 1);
        if (reduced || still) p = L.out ? 0 : 1;
        p = f2(p);
        if (p !== q.s) { q.s = p; q.n.style.opacity = p; if (!L.on) { q.n.style.transform = 'translateY(' + f2(8 * (1 - p)) + 'px)'; if (L.out) q.n.style.display = p ? '' : 'none'; } }
        if (L.on && p > 0) this.place(it, q, l);
        if (q.num && L.n) { var e = reduced || still ? 1 : eo(seg(l, L.n[1], L.n[1] + L.n[2])), s = L.n[0] * e; s = L.n[3] ? s.toFixed(L.n[3]) : Math.round(s).toLocaleString('ko-KR'); if (q.txt !== s) { q.txt = s; q.num.textContent = s; } }
      }
    }
  };
  Clips.prototype.hide = function (on) { this.box.style.display = on ? 'none' : ''; if (on) this.items.forEach(function (it) { if (it.v) it.v.pause(); }); };

  function num(big, sub) { return '<b class="big">' + big + '</b><span>' + sub + '</span>'; }
  function legend(name) { return '<span class="lg">' + name + '</span><i class="ramp"></i><span class="ends"><em>낮음</em><em>높음</em></span>'; }

  var W = 'whoosh', G = 'ping', CT = 'count';
  var SETS = {
    platform: { theme: 'stage', name: '대표 과제 소개', scenes: [
      { title: '감시 사각지대', clip: 'p1', dur: 5.5, cap: '대형 사업장의 굴뚝은 실시간으로 측정하지만, 전체 배출원의 92% 이상인 소규모 사업장은 감시 사각지대에 있습니다.',
        sfx: [[-0.35, W], [0.5, G, 0], [2.4, CT, 1.5], [3.4, G, 5]], labels: [
          { on: 'tms', al: 'r', at: 0.5, html: '<b>굴뚝 자동측정기기</b> 실시간 측정', cls: 'blue' }, { pos: 'bl', at: 2.4, n: [92, 2.4, 1.4], html: num('<i data-n>92</i>% 이상', '전체 배출원 가운데 소규모 사업장이 차지하는 비율') }] },
      { title: '이동 측정', clip: 'p2', dur: 6, cap: '측정 차량이 산업단지를 이동하며 대기 중 입자와 가스를 10초 간격으로 측정합니다.',
        sfx: [[-0.35, W], [0.8, G, 0], [2.2, G, 3], [3.4, G, 7]], labels: [
          { on: 'van', al: 'r', at: 0.8, html: '측정 차량', cls: 'blue' }, { pos: 'bl', at: 1.6, html: num('10초 간격', '입자 크기별 농도와 분포 측정') }, { pos: 'tl', at: 3.0, html: '가스 15종 이상 동시 측정', cls: 'one' }, { pos: 'br', at: 1.6, html: legend('오염물질 농도'), cls: 'wide pc' }] },
      { title: '굴뚝 배출가스 측정', clip: 'p3', px: 0, dur: 5.5, cap: '최고 180℃의 굴뚝 배출가스를 직접 채취하고, 입자를 크기별로 10단 이상 나누어 분석합니다.',
        sfx: [[-0.35, W], [0.5, CT, 1.8], [2.8, G, 5]], labels: [
          { pos: 'tl', at: 0.4, n: [180, 0.5, 1.8], html: num('<i data-n>180</i>℃', '고온 배출가스 직접 채취') }, { on: 'big', al: 'r', at: 2.2, html: '큰 입자' }, { on: 'small', al: 'r', at: 2.5, html: '작은 입자' }, { pos: 'bl', at: 2.8, html: num('10단 이상', '입자 크기별로 나누어 채취') }] },
      { title: '배출원 추적', clip: 'p4', dur: 6, cap: '이동 측정, 고정 측정, 센서 자료를 기상 자료와 함께 분석해 오염물질을 배출한 곳을 추적합니다.',
        sfx: [[-0.35, W], [1.0, G, 0], [2.4, W], [3.9, G, 7]], labels: [
          { pos: 'bl', at: 0.8, html: '<span>함께 분석하는 자료</span><b class="mid">이동 측정, 고정 측정, 센서, 기상 자료</b>' }, { on: 'src', al: 'b', at: 3.8, html: '<b>배출원</b> 풍향과 농도로 추적', cls: 'blue far' }] },
      { title: '관리기관 연계', clip: 'p5', dur: 5.5, cap: '측정, 분석, 시각화를 하나의 플랫폼에서 처리하고 결과를 관리기관에 실시간으로 제공합니다.',
        sfx: [[-0.35, W], [0.4, G, 0], [1.2, G, 3], [2.0, G, 7], [3.6, G, 12]], labels: [
          { on: 'l1', al: 'l', at: 0.4, html: '측정' }, { on: 'l2', al: 'l', at: 1.2, html: '분석' }, { on: 'l3', al: 'l', at: 2.0, html: '시각화' },
          { on: 'o1', al: 'r', at: 3.6, html: '국립환경과학원', cls: 'blue pc' }, { on: 'o2', al: 'r', at: 3.85, html: '지방환경청', cls: 'blue pc' }, { on: 'o3', al: 'r', at: 4.1, html: '지방자치단체', cls: 'blue pc' }, { pos: 'br', at: 3.8, html: '국립환경과학원<br>지방환경청<br>지방자치단체', cls: 'one mo' }] }
    ] },
    flow: { theme: 'flow', name: '연구 과정', scenes: [
      { title: '현장', clip: 'v1', dur: 5, cap: '산업단지와 도시의 대기오염 현장에서 연구를 시작합니다.', sfx: [[-0.35, W], [0.6, G, 0]], labels: [] },
      { title: '측정', clip: 'v4', dur: 5.5, cap: '측정 차량, 드론, 고정 측정 장비로 대기 중 입자와 가스를 측정하고 시료를 채취합니다.', sfx: [[-0.35, W], [1.6, G, 3]], labels: [
        { on: 'dr', al: 't', at: 1.6, html: '드론 측정', cls: 'blue' }, { on: 'fl', al: 'r', at: 2.4, html: '시료 채취' }] },
      { title: '분석', clip: 'a2', dur: 5.5, cap: '채취한 시료의 성분과 물리·화학적 특성을 분석합니다.', sfx: [[-0.35, W], [0.7, G, 5]], labels: [{ pos: 'bl', at: 0.6, html: '성분, 물리·화학적 특성 분석', cls: 'one' }] },
      { title: '추적', clip: 'p4', dur: 6, cap: '측정 자료와 기상 자료를 함께 분석해 고농도 지역을 찾고 배출원을 추적합니다.', sfx: [[-0.35, W], [2.4, W], [3.9, G, 7]], labels: [{ on: 'src', al: 'b', at: 3.8, html: '배출원', cls: 'blue far' }] },
      { title: '활용', clip: 'p5', dur: 5.5, cap: '연구 결과를 논문으로 발표하고, 관리기관이 활용할 측정 플랫폼 기술로 개발합니다.', sfx: [[-0.35, W], [3.0, G, 9]], labels: [
        { on: 'l1', al: 'l', at: 0.4, html: '측정' }, { on: 'l2', al: 'l', at: 1.2, html: '분석' }, { on: 'l3', al: 'l', at: 2.0, html: '시각화' }] },
      { title: '전체 과정', clip: '', dur: 5, strips: [['v1', '현장'], ['v4', '측정'], ['a2', '분석'], ['p4', '추적'], ['p5', '활용']], cap: '현장 측정에서 성분 분석, 배출원 추적, 연구 결과의 활용까지 하나의 과정으로 이어집니다.', sfx: [[-0.35, W], [0.5, G, 12]] }
    ] }
  };
  var AUD = window.FEETAudio || null;
  Object.keys(SETS).forEach(function (k) {
    var s = SETS[k], a = 0; s.start = [];
    s.scenes.forEach(function (c) { s.start.push(a); a += c.dur; });
    s.total = a; s.cues = AUD ? AUD.flatten(s.scenes, s.start, a) : [];
  });

  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var ICON_RESTART = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M4 4v5h5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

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
    var self = this, set = SETS[root.getAttribute('data-motion')] || SETS.platform, SCENES = set.scenes;
    this.set = set;
    this.root = root;
    this.t = 0;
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
      ? set.name + ' 그림. 아래 장면 버튼이나 좌우 화살표 키로 장면을 넘겨 볼 수 있습니다.'
      : set.name + ' 모션 그래픽. 스페이스 키나 탭으로 재생과 일시정지, 좌우 화살표 키나 옆으로 밀어 장면 이동.');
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
    chipsOl.style.setProperty('--n', SCENES.length);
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
    this.snd = AUD ? AUD.attach({ theme: set.theme, screen: screen, ctrl: ctrl, btnClass: 'ms-btn' }) : null;

    root.insertBefore(ctrl, root.firstChild);
    root.insertBefore(cap, ctrl);
    root.insertBefore(screen, cap);

    this.clips = new Clips(screen, SCENES);

    play.addEventListener('click', function () {
      if (self.userPaused || self.debug) { self.userPaused = false; self.debug = false; }
      else self.userPaused = true;
      self.sync();
    });
    restart.addEventListener('click', function () {
      self.t = 0; self.clips.first = true; self.userPaused = false; self.debug = false; self.render(); self.sync();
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
    if (m) { this.debug = true; this.t = mod(parseFloat(m[1]) || 0, set.total); }

    if (reduced && !this.debug) this.t = this.stillTime(0);
    this.render();
    this.sync();
  }

  Stage.prototype.stillTime = function (i) { return this.set.start[i] + this.set.scenes[i].dur - 0.5; };

  Stage.prototype.go = function (i) {
    this.t = reduced ? this.stillTime(i) : this.set.start[i] + 0.01;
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
    this.render();
  };

  Stage.prototype.tick = function (ts) {
    if (!this.playing) return;
    var self = this;
    var dt = this.last ? Math.min(ts - this.last, 60) / 1000 : 0;
    this.last = ts;
    if (!this.clips.ready(dt)) dt = 0;
    var prev = this.t, TOTAL = this.set.total;
    this.t += dt;
    if (this.t >= TOTAL) this.t -= TOTAL;
    if (this.snd && dt > 0) this.snd.cues(prev, this.t, this.set.cues, TOTAL);
    this.render();
    this.raf = requestAnimationFrame(function (t2) { self.tick(t2); });
  };

  Stage.prototype.render = function () {
    var t = this.t, i, START = this.set.start, SCENES = this.set.scenes, cur = 0;
    for (i = 0; i < START.length; i++) if (t >= START[i]) cur = i;
    this.clips.render(cur, t - START[cur], this.playing);
    for (i = 0; i < this.bars.length; i++) {
      var p = i < cur ? 1 : i > cur ? 0 : seg(t, START[i], START[i] + SCENES[i].dur);
      if (reduced) p = i === cur ? 1 : 0;
      this.bars[i].style.transform = 'scaleX(' + f2(p) + ')';
    }
    if (cur !== this.cur) this.setCap(cur);
  };

  Stage.prototype.setCap = function (i) {
    var self = this, first = this.cur < 0, SCENES = this.set.scenes;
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
    reduced: reduced, clamp: clamp, seg: seg, eo: eo, eio: eio, f2: f2, lerp: lerp, mod: mod, num: num, legend: legend, Clips: Clips,
    gestures: gestures, chipIntoView: chipIntoView, ICON_PAUSE: ICON_PAUSE, ICON_PLAY: ICON_PLAY, ICON_RESTART: ICON_RESTART
  };

  /* ---------- 시작 ---------- */
  var roots = document.querySelectorAll('[data-motion]'), list = [];
  for (var r = 0; r < roots.length; r++) {
    try { list.push(new Stage(roots[r])); } catch (err) { if (window.console) console.error(err); }
  }
  window.__mstage = {
    stages: list,
    seek: function (t) { for (var q = 0; q < list.length; q++) { list[q].debug = true; list[q].t = mod(t, list[q].set.total); list[q].render(); list[q].sync(); } }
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

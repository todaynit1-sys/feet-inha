/* FEET Lab — 논문 모션 플레이어 v3: 블렌더 렌더 영상 + HTML 이름표. assets/tracks.js, motion.js 를 먼저 불러올 것.
   수치는 논문 초록과 원문에 있는 값만 쓴다. 소리는 기본 꺼짐, 음성 없음.
   확인용: ?paper=voc&t=초, window.__pmotion.seek('voc', 초) */
(function () {
  'use strict';
  var root = document.querySelector('[data-papers-motion]'), K = window.FEETMotionKit;
  if (!root || !K) return;
  var reduced = K.reduced, seg = K.seg, f2 = K.f2, mod = K.mod, num = K.num, legend = K.legend;

  var PAPERS = [
    {
      key: 'voc', name: '휘발성유기화합물', accent: '#1F4FD8', oa: false,
      journal: 'Atmospheric Environment', year: '2026', cite: 'Atmospheric Environment 369, 121807 (2026)',
      ko: '측정 차량과 드론을 결합해 산업단지의 VOC 배출원을 구분한 연구',
      title: 'Advancing VOC management: A mobile and drone-based approach for industrial emission monitoring',
      authors: '<em>Cheonwoong Kang</em>, Hyunjun Shin, Hyunjeong Seo, <em>Hanjin Yoo</em>, <em>Ki-Joon Jeon</em>',
      auNote: '공동 제1저자 Kang, Shin · 교신저자 Jeon',
      note: '화면의 지도·막대는 이해를 돕기 위한 개념도이며, 실제 측정값은 논문 원문에 있습니다.',
      doi: 'https://doi.org/10.1016/j.atmosenv.2026.121807',
      scenes: [
        { title: '시설이 밀집한 산업단지', cap: '안산의 B 국가산업단지입니다. 15.4 km²에 중소 제조시설 약 9,000곳이 모여 있어\n휘발성유기화합물(VOC)의 배출원을 특정하기 어렵습니다.', dur: 5, clip: 'v1', sfx: [[-0.35, 'whoosh'], [1.0, 'count', 1.5], [2.45, 'ping', 5]],
          labels: [{ pos: 'tl', at: 0.5, n: [9000, 0.6, 1.5], html: num('약 <i data-n>9,000</i>곳', '중소 제조시설') }, { pos: 'bl', at: 2.2, html: num('15.4 km²', '산업단지 면적') }] },
        { title: '차량 이동 측정', cap: '선택이온유동관 질량분석기(SIFT-MS)를 실은 측정 차량이\n약 80 km를 주행하며 4초마다 공기를 분석했습니다.', dur: 5.5, clip: 'v2', sfx: [[-0.35, 'whoosh'], [0.4, 'count', 4.2], [0.8, 'ping', 0]],
          labels: [{ pos: 'tl', at: 0.4, n: [80, 0.4, 4], html: num('약 <i data-n>80</i> km', '4초마다 농도 측정') }, { pos: 'br', at: 1.2, html: legend('VOC 농도'), cls: 'wide' }] },
        { title: '우선 조사 지역 선정', cap: '공간 통계 분석으로 고농도 구간이 밀집한 곳을 찾아\n우선 조사 지역 세 곳을 정했습니다.', dur: 5, clip: 'v3', sfx: [[-0.35, 'whoosh'], [1.8, 'ping', 0], [2.2, 'ping', 3], [2.6, 'ping', 7]],
          labels: [{ on: 'h1', al: 't', at: 2.0, html: '우선 조사 지역 1', cls: 'blue' }, { on: 'h2', al: 't', at: 2.4, html: '우선 조사 지역 2', cls: 'blue' }, { on: 'h3', al: 't', at: 2.8, html: '우선 조사 지역 3', cls: 'blue' }, { pos: 'bl', at: 0.6, html: '<b class="mid">공간 통계 분석</b><span>95% 신뢰수준</span>' }] },
        { title: '드론 상공 측정', cap: '드론이 세 지역의 상공 20–30 m에서 총휘발성유기화합물(TVOC) 농도가 높은 지점을 찾아\n공기 시료를 채취하고, 같은 질량분석기로 분석했습니다.', dur: 5.5, clip: 'v4', sfx: [[0, 'boom'], [1.05, 'ping', 0], [2.8, 'ping', 5], [3.5, 'ping', 7]],
          labels: [{ on: 'dr', al: 't', at: 1.4, html: '상공 20–30 m', cls: 'blue' }, { on: 'fl', al: 'r', at: 2.6, html: '공기 시료 채취' }] },
        { title: '지역별 화학 조성', cap: '지상과 상공에서 같은 화학 조성이 확인되었고,\n인접한 세 지점은 서로 다른 조성으로 구분되었습니다.', dur: 5, clip: 'v5', sfx: [[-0.4, 'whoosh'], [1.75, 'ping', 0], [2.05, 'ping', 3], [2.35, 'ping', 7]],
          labels: [{ on: 'c1', al: 'c', at: 1.2, html: '<b>우선 조사 지역 1</b><br>톨루엔,<br>자일렌+에틸벤젠', cls: 'col' }, { on: 'n1', al: 'b', at: 2, html: '화학제품 제조시설 인근', cls: 'col sub' }, { on: 'c2', al: 'c', at: 1.5, html: '<b>우선 조사 지역 2</b><br>메틸에틸케톤(MEK),<br>톨루엔', cls: 'col' }, { on: 'n2', al: 'b', at: 2.3, html: '페인트 제조시설 인근', cls: 'col sub' }, { on: 'c3', al: 'c', at: 1.7999999999999998, html: '<b>우선 조사 지역 3</b><br>톨루엔,<br>아크롤레인', cls: 'col' }, { on: 'n3', al: 'b', at: 2.6, html: '도장시설 인근', cls: 'col sub' }, { pos: 'tl', at: 0.6, html: '<span class="key"><i class="k1"></i>지상</span><span class="key"><i class="k2"></i>드론</span>', cls: 'one' }] }
      ]
    },
    {
      key: 'bc', name: '블랙카본', accent: '#1F4FD8', oa: true,
      journal: 'Nature Communications', year: '2025', cite: 'Nature Communications 16, 10187 (2025)',
      ko: '핵이 여러 개인 블랙카본 입자가 빛을 더 많이 흡수한다는 것을 밝힌 연구',
      title: 'Locating the missing absorption enhancement due to multi-core black carbon aerosols',
      authors: 'Xiyao Chen, Joseph Ching, Feng Wu, Hitoshi Matsui, Mark Z. Jacobson, Fan Zhang, Yuanyuan Wang, Zexuan Zhang, Dantong Liu, Shupeng Zhu, Yinon Rudich, Zongbo Shi, <em>Hanjin Yoo</em>, <em>Ki-Joon Jeon</em>, Weijun Li',
      note: '입자의 모양과 배치, 지구본의 연기는 이해를 돕기 위한 개념도입니다.',
      doi: 'https://doi.org/10.1038/s41467-025-65079-2',
      scenes: [
        { title: '기존 계산 방식', cap: '지금까지 기후 모델은 블랙카본 입자 하나에\n핵이 하나만 있는 것으로 계산해 왔습니다.', dur: 5, clip: 'b1', sfx: [[-0.35, 'whoosh'], [1.85, 'ping', 0]],
          labels: [{ pos: 'tl', at: 0.4, html: '기존 기후 모델', cls: 'one' }, { on: 'core', al: 'r', at: 1.7, html: '핵 1개', cls: 'blue' }] },
        { title: '핵이 여러 개인 입자', cap: '산불 연기를 관측한 결과,\n블랙카본 입자의 21%에는 핵이 여러 개 있었습니다.', dur: 5, clip: 'b2', sfx: [[0, 'boom'], [1.6, 'count', 1.8], [2.1, 'ping', 5]],
          labels: [{ pos: 'tl', at: 0.4, html: '산불 연기 속 블랙카본', cls: 'one' }, { pos: 'bl', at: 1.6, n: [21, 1.6, 1.6], html: num('<i data-n>21</i>%', '핵이 여러 개인 입자(입자 100개 중 21개)') }] },
        { title: '빛 흡수 1.81배', cap: '핵이 여러 개인 큰 입자는 핵이 하나인 것으로 계산했을 때보다\n빛을 1.81배 흡수합니다.', dur: 5, clip: 'b3', sfx: [[-0.4, 'whoosh'], [2.1, 'count', 1.4], [2.6, 'ping', 5]],
          labels: [{ on: 'b1', al: 't', at: 2.0, html: '<b class="big">1배</b>', cls: 'bare up' }, { on: 'b2', al: 't', at: 2.0, n: [1.81, 1.2, 1.8, 2], html: '<b class="big"><i data-n>1.81</i>배</b>', cls: 'bare up' }, { on: 'n1', al: 'b', at: 0.8, html: '핵 1개로 계산' }, { on: 'n2', al: 'b', at: 1.0, html: '핵 여러 개' }, { pos: 'tl', at: 0.4, html: '<b class="mid">빛 흡수 비교</b><span>지름 400 nm 초과 입자</span>', cls: 'pc' }] },
        { title: '전 지구 영향', cap: '이 효과를 전 지구 모델에 반영하면 에어로졸의 빛 흡수가 19% 늘어납니다.\n산불의 영향을 받는 지역에서 증가 폭이 특히 큽니다.', dur: 5.5, clip: 'b4', sfx: [[0, 'boom'], [1.9, 'count', 1.5], [2.4, 'ping', 5]],
          labels: [{ pos: 'tl', at: 0.4, html: '전 지구 모델에 적용', cls: 'one' }, { pos: 'bl', at: 1.8, n: [19, 1.8, 1.5], html: num('+<i data-n>19</i>%', '에어로졸의 빛 흡수 증가') }] }
      ]
    },
    {
      key: 'amp', name: '미세플라스틱', accent: '#1F4FD8', oa: true,
      journal: 'Environment International', year: '2026', cite: 'Environment International 212, 110288 (2026)',
      ko: '도시 대기 중 흡입성 미세플라스틱을 단일 입자 단위로 분석한 연구',
      title: 'Inhalable airborne microplastics in urban air: single-particle evidence of diurnal variability and physicochemical characteristics',
      authors: '<em>Hanjin Yoo</em>, Haeju Lee, <em>Jonghyeon Park</em>, <em>Yen Thi-Hoang Le</em>, <em>Cheonwoong Kang</em>, Young-Chul Song, Chul-Un Ro, Liang Xu, Weijun Li, <em>Ki-Joon Jeon</em>',
      note: '입자의 모양과 개수, 크기 분포의 형태는 이해를 돕기 위한 개념도입니다.',
      doi: 'https://doi.org/10.1016/j.envint.2026.110288',
      scenes: [
        { title: '도시 대기 중 미세플라스틱', cap: '도시 대기 중 미세먼지(PM10)에는 미세플라스틱도 포함되어 있습니다.\n그 농도와 특성을 조사했습니다.', dur: 5, clip: 'a1', sfx: [[-0.35, 'whoosh'], [1.3, 'ping', 0], [2.0, 'ping', 5]],
          labels: [{ pos: 'tl', at: 0.4, html: '<b class="mid">PM10</b><span>도시 대기의 미세먼지</span>' }, { on: 'mp', al: 'b', at: 1.4, html: '미세플라스틱', cls: 'blue far' }] },
        { title: '단일 입자 분석', cap: '형광 현미경, 라만 분광, 전자현미경을 함께 써서\n입자를 하나씩 분석했습니다.', dur: 5.5, clip: 'a2', sfx: [[0, 'boom'], [0.7, 'ping', 0], [1.95, 'ping', 3], [3.3, 'ping', 7]],
          labels: [{ pos: 'bl', at: 0.3, html: '단일 입자 분석', cls: 'one' }, { pos: 'br', at: 0.5, out: 1.75, html: '<b class="mid">형광 현미경</b>' }, { pos: 'br', at: 2.3, out: 3.6, html: '<b class="mid">라만 분광</b>' }, { pos: 'br', at: 4.1, html: '<b class="mid">전자현미경</b>' }] },
        { title: '야간 농도 증가', cap: '공기 1㎥에서 평균 약 1,300개가 확인되었고,\n야간 농도는 주간보다 약 60% 높았습니다.', dur: 5.5, clip: 'a3', sfx: [[-0.4, 'whoosh'], [0.5, 'count', 1.2], [2.6, 'count', 1.2]],
          labels: [{ pos: 'tl', at: 0.3, out: 1.9, html: '주간', cls: 'one' }, { pos: 'tl', at: 2.5, html: '야간', cls: 'one' }, { pos: 'bl', at: 0.4, n: [1300, 0.5, 1.2], html: num('약 <i data-n>1,300</i>개', '공기 1㎥당 평균 개수') }, { pos: 'br', at: 2.8, n: [60, 2.8, 1.2], html: num('약 +<i data-n>60</i>%', '주간 대비 야간 농도') }] },
        { title: '입자 크기 분포', cap: '입자의 95%는 10㎛보다 작았고, 약 40%는 2.5㎛보다 작았습니다.\n대기 중 농도는 주로 기상 조건에 따라 달라졌습니다.', dur: 5, clip: 'a4', sfx: [[-0.4, 'whoosh'], [1.8, 'count', 1.1], [2.6, 'count', 1.1]],
          labels: [{ pos: 'tl', at: 2.4, n: [40, 2.4, 1.1], html: num('약 <i data-n>40</i>%', '2.5 ㎛ 미만') }, { pos: 'tr', at: 3.0, n: [95, 3.0, 1.1], html: num('<i data-n>95</i>%', '10 ㎛ 미만') }, { on: 'lo', al: 'b', at: 0.8, html: '작은 입자' }, { on: 'hi', al: 'b', at: 1.2, html: '큰 입자' }] }
      ]
    }
  ];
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
    this.raf = 0; this.last = 0;

    root.className += ' pm-on' + (reduced ? ' pm-still' : '') + '';
    var fb = root.querySelector('.pm-fallback');
    if (fb) fb.hidden = true;

    this.tabs = root.querySelectorAll('[role="tab"]');
    this.panel = root.querySelector('[role="tabpanel"]');
    var screen = this.screen = root.querySelector('.pm-screen');
    var info = this.info = root.querySelector('.pm-info');
    screen.tabIndex = 0;
    screen.setAttribute('role', 'group');
    screen.setAttribute('aria-roledescription', '모션 그래픽');

    var i;
    PAPERS.forEach(function (pp) { pp.clips = null; });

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
    if (mt) { this.debug = true; this.t = mod(parseFloat(mt[1]) || 0, PAPERS[this.pi].total); this.render(); this.sync(); }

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
    for (k = 0; k < PAPERS.length; k++) if (PAPERS[k].clips) PAPERS[k].clips.hide(k !== i);
    if (!pp.clips) pp.clips = new K.Clips(this.screen, pp.scenes);
    pp.clips.first = true;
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
    this.t = reduced ? this.stillTime(0) : 0;
    PAPERS[this.pi].clips.first = true;
    this.render();
    this.sync();
  };

  Player.prototype.restart = function () {
    this.t = reduced ? this.stillTime(0) : 0;
    PAPERS[this.pi].clips.first = true;
    this.userPaused = false; this.debug = false;
    this.render(); this.sync();
  };

  Player.prototype.stillTime = function (i) {
    var pp = PAPERS[this.pi];
    return pp.starts[i] + pp.scenes[i].dur - 0.5;
  };

  Player.prototype.go = function (i) {
    var pp = PAPERS[this.pi];
    this.t = reduced ? this.stillTime(i) : pp.starts[i] + 0.01;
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
    this.render();
  };

  Player.prototype.tick = function (ts) {
    if (!this.playing) return;
    var self = this, tot = PAPERS[this.pi].total;
    var dt = this.last ? Math.min(ts - this.last, 60) / 1000 : 0;
    this.last = ts;
    if (!PAPERS[this.pi].clips.ready(dt)) dt = 0;
    var prev = this.t;
    this.t += dt;
    if (this.t >= tot) this.t -= tot;
    if (this.snd && dt > 0) this.snd.cues(prev, this.t, PAPERS[this.pi].cues, tot);
    this.render();
    this.raf = requestAnimationFrame(function (t2) { self.tick(t2); });
  };

  Player.prototype.render = function () {
    var pp = PAPERS[this.pi], sc = pp.scenes, n = sc.length, t = this.t, i, cur = 0;
    for (i = 0; i < n; i++) if (t >= pp.starts[i]) cur = i;
    pp.clips.render(cur, t - pp.starts[cur], this.playing);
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
  try { player = new Player(root); } catch (err) { window.__pmerr = err; if (window.console) console.error(err); }
  window.__pmotion = {
    player: player, papers: PAPERS,
    seek: function (key, t) {
      if (!player) return;
      for (var i = 0; i < PAPERS.length; i++) if (PAPERS[i].key === key && i !== player.pi) player.select(i, false);
      player.debug = true; player.t = mod(t, PAPERS[player.pi].total); player.render(); player.sync();
    }
  };
})();

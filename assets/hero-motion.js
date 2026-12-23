/* 첫 화면 모션 v3: 블렌더로 렌더링한 영상(assets/video/hero*) 재생기
   원본 장면 코드는 blender/ 폴더. 측정 → 추적 → 합성, 15.5초 반복.
   디버그: ?hero=6.5, window.__hero.seek(초) */
(function () {
  'use strict';
  var root = document.querySelector('[data-hero-motion]'), K = window.FEETMotionKit;
  if (!root || !K) return;
  var hero = root.closest('.hero') || root;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var save = navigator.connection && navigator.connection.saveData;
  var TOTAL = 15.5, ACTS = [[0, 4.9], [4.9, 10.5], [10.5, 15.5]], STILLS = [2.6, 9.9, 14.2];
  var small = window.matchMedia && matchMedia('(max-width:767px)').matches;
  var acts = [].slice.call(hero.querySelectorAll('[data-hero-act]')), cur = -1;

  var v = document.createElement('video');
  v.muted = true; v.loop = true; v.playsInline = true; v.preload = reduced || save ? 'none' : 'auto';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
  v.disablePictureInPicture = true;
  v.poster = 'assets/video/hero-poster.webp';
  [['webm', 'video/webm; codecs="av01.0.08M.10"'], ['mp4', 'video/mp4']].forEach(function (f) {
    var s = document.createElement('source');
    s.src = 'assets/video/hero' + (small ? '-m' : '') + '.' + f[0]; s.type = f[1]; v.appendChild(s);
  });
  root.appendChild(v);
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', '산업단지 굴뚝에서 나온 오염물질을 드론과 차량으로 측정하고, 배출원을 추적하고, 새로운 소재를 합성하는 3차원 영상');

  function mark(t) {
    var a = t < ACTS[1][0] ? 0 : t < ACTS[2][0] ? 1 : 2;
    acts.forEach(function (n, i) {
      var p = i < a ? 1 : i > a ? 0 : Math.min(1, (t - ACTS[i][0]) / (ACTS[i][1] - ACTS[i][0]));
      n.style.setProperty('--p', p.toFixed(3));
    });
    if (a === cur) return;
    cur = a;
    acts.forEach(function (n, i) { if (i === a) n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current'); });
  }

  var ctrl = hero.querySelector('[data-hero-ctrl]') || root;
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'hm-btn hm-play'; if (reduced) btn.hidden = true;
  ctrl.appendChild(btn);
  var AUD = window.FEETAudio || null;
  var snd = AUD ? AUD.attach({ theme: 'hero', screen: root, ctrl: ctrl, btnClass: 'hm-btn' }) : null;
  var CUES = [[0.9, 'whoosh'], [2.9, 'ping', 3], [5.6, 'whoosh'], [8.6, 'ping', 5], [9.6, 'ping', 7], [10.3, 'whoosh'], [13.2, 'chime']];
  var st = { paused: !!(reduced || save), seen: false, raf: 0, last: 0, playing: false };

  function loop() {
    var t = v.currentTime;
    mark(t);
    if (snd && t !== st.last && Math.abs(t - st.last) < 1) snd.cues(st.last, t, CUES, TOTAL);
    st.last = t;
    if (st.playing) st.raf = requestAnimationFrame(loop);
  }
  function sync() {
    var want = !st.paused && st.seen && !document.hidden;
    if (want && !st.playing) {
      st.playing = true; st.last = v.currentTime;
      var p = v.play();
      /* 브라우저가 자동 재생을 막으면 정지 화면과 재생 버튼을 남긴다 */
      if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') { st.paused = true; sync(); } });
      cancelAnimationFrame(st.raf); st.raf = requestAnimationFrame(loop);
    } else if (!want && st.playing) { st.playing = false; v.pause(); cancelAnimationFrame(st.raf); }
    btn.innerHTML = st.paused ? K.ICON_PLAY : K.ICON_PAUSE;
    btn.setAttribute('aria-label', st.paused ? '소개 모션 재생' : '소개 모션 일시정지');
    if (snd) snd.active(st.playing);
  }
  function seek(t) {
    function go() { v.currentTime = t; st.last = t; mark(t); }
    if (v.readyState > 0) go(); else { v.addEventListener('loadedmetadata', go, { once: true }); v.preload = 'auto'; v.load(); mark(t); }
  }
  btn.addEventListener('click', function () { st.paused = !st.paused; sync(); });
  acts.forEach(function (n, i) {
    n.addEventListener('click', function () {
      if (reduced) { seek(STILLS[i]); return; }
      seek(ACTS[i][0] + 0.02); st.paused = false; sync();
    });
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { st.seen = e[e.length - 1].isIntersecting; sync(); }, { threshold: 0.15 }).observe(hero);
  else st.seen = true;
  document.addEventListener('visibilitychange', sync);

  mark(0);
  var m = /[?&]hero=([0-9.]+)/.exec(location.search);
  if (m) { st.paused = true; seek(Math.min(parseFloat(m[1]) || 0, TOTAL - 0.1)); }
  sync();
  window.__hero = { total: TOTAL, state: st, video: v, seek: function (t) { st.paused = true; sync(); seek(t); }, play: function () { st.paused = false; sync(); } };
})();

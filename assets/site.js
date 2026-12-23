/* FEET Lab — 공통 스크립트 v4 (ES5, 성능 최적화) */
(function () {
  'use strict';

  var reduced = false;
  try {
    reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { reduced = false; }

  var i, j;

  /* ---------- 모바일 메뉴 ---------- */
  var top = document.querySelector('.top');
  var burger = document.querySelector('.burger');
  if (top && burger) {
    burger.addEventListener('click', function () {
      var open = top.className.indexOf('open') > -1;
      top.className = open ? top.className.replace(' open', '') : top.className + ' open';
      burger.setAttribute('aria-expanded', open ? 'false' : 'true');
    });
  }

  /* ---------- 스크롤 진행바 + 헤더 상태 ----------
     모바일(≤767)에서는 아래로 내리면 헤더를 숨기고, 위로 올리면 다시 보인다.
     움직임 줄이기 설정이면 항상 보인다. */
  var bar = document.getElementById('bar');
  var root = document.documentElement;
  var mqMobile = null;
  try { mqMobile = window.matchMedia('(max-width: 767px)'); } catch (e) { mqMobile = null; }
  function isMobile() { return !!(mqMobile && mqMobile.matches); }
  var lastY = window.pageYOffset || root.scrollTop, hidden = false;
  function setHidden(on) {
    if (!top || on === hidden) return;
    hidden = on;
    top.classList.toggle('hide', on);
    root.classList.toggle('hdr-off', on);
  }
  function onScroll() {
    var y = window.pageYOffset || root.scrollTop;
    if (bar) {
      var h = root.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    }
    if (top) {
      top.classList.toggle('stuck', y > 12);
      if (reduced || !isMobile() || y < 80) setHidden(false);
      else if (y > lastY + 6) setHidden(true);
      else if (y < lastY - 6) setHidden(false);
    }
    lastY = y;
  }
  /* 헤더 안에 초점이 들어오면 항상 보이게 */
  if (top) top.addEventListener('focusin', function () { setHidden(false); });
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { onScroll(); ticking = false; });
  }, { passive: true });
  onScroll();

  /* ---------- 스크롤 리빌 (형제 요소는 시차를 두고) ---------- */
  var items = document.querySelectorAll('.rv');
  if (!reduced && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (!entries[k].isIntersecting) continue;
        var el = entries[k].target;
        var idx = 0, sib = el.previousElementSibling;
        while (sib) {
          if (sib.className && sib.className.indexOf('rv') > -1) idx++;
          sib = sib.previousElementSibling;
        }
        el.style.transitionDelay = Math.min(idx, 5) * 70 + 'ms';
        el.className += ' on';
        io.unobserve(el);
        /* 다 나타난 뒤에는 리빌 클래스를 떼어, 카드 자체의 빠른 전환(눌림·호버)이 쓰이게 */
        (function (t) {
          setTimeout(function () {
            t.classList.remove('rv'); t.classList.remove('on'); t.style.transitionDelay = '';
          }, 1300);
        })(el);
      }
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    for (i = 0; i < items.length; i++) io.observe(items[i]);
  } else {
    for (i = 0; i < items.length; i++) items[i].className += ' on';
  }

  /* ---------- 가로 스냅 캐러셀(.hs) 위치 점 ----------
     ≤767 에서만 보인다(CSS). 현재 카드는 IntersectionObserver(root = 캐러셀)로 고른다. */
  var hsList = document.querySelectorAll('.hs');
  for (i = 0; i < hsList.length; i++) (function (hs) {
    var cards = [], c;
    for (c = hs.firstElementChild; c; c = c.nextElementSibling) cards.push(c);
    if (cards.length < 2) return;
    var dots = document.createElement('div');
    dots.className = 'hs-dots';
    var label = (hs.getAttribute('aria-label') || '목록').split(',')[0];
    dots.setAttribute('role', 'group');
    dots.setAttribute('aria-label', label + ' 위치');
    var btns = [], ratios = [], cur = -1;
    function setCur(k) {
      if (k === cur) return;
      cur = k;
      for (var q = 0; q < btns.length; q++) {
        if (q === k) btns[q].setAttribute('aria-current', 'true');
        else btns[q].removeAttribute('aria-current');
      }
    }
    function goTo(k) {
      var pad = parseFloat(window.getComputedStyle(hs).scrollPaddingLeft) || 0;
      var left = hs.scrollLeft + cards[k].getBoundingClientRect().left - hs.getBoundingClientRect().left - pad;
      if (hs.scrollTo) hs.scrollTo({ left: left, behavior: reduced ? 'auto' : 'smooth' });
      else hs.scrollLeft = left;
      setCur(k);
    }
    for (var k = 0; k < cards.length; k++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', (k + 1) + '번째 카드로 이동 (전체 ' + cards.length + '개)');
      (function (idx) { b.addEventListener('click', function () { goTo(idx); }); })(k);
      dots.appendChild(b); btns.push(b); ratios.push(0);
    }
    hs.parentNode.insertBefore(dots, hs.nextSibling);
    setCur(0);
    if ('IntersectionObserver' in window) {
      var hio = new IntersectionObserver(function (en) {
        for (var q = 0; q < en.length; q++) ratios[cards.indexOf(en[q].target)] = en[q].intersectionRatio;
        var best = 0;
        for (q = 1; q < ratios.length; q++) if (ratios[q] > ratios[best] + 0.01) best = q;
        if (ratios[best] > 0) setCur(best);
      }, { root: hs, threshold: [0, 0.25, 0.5, 0.75, 0.9, 1] });
      for (k = 0; k < cards.length; k++) hio.observe(cards[k]);
    }
  })(hsList[i]);

  /* ---------- 교수 약력: 모바일은 접고, 데스크톱은 펼친 채 고정 ---------- */
  var profSecs = document.querySelectorAll('.prof-sec');
  function profMode() {
    var m = isMobile();
    for (var q = 0; q < profSecs.length; q++) {
      var s = profSecs[q], sum = s.querySelector('summary');
      if (m) { if (!s._touched) s.open = false; if (sum) sum.removeAttribute('tabindex'); }
      else { s.open = true; if (sum) sum.setAttribute('tabindex', '-1'); }
    }
  }
  if (profSecs.length) {
    for (i = 0; i < profSecs.length; i++) (function (s) {
      var sum = s.querySelector('summary');
      if (sum) sum.addEventListener('click', function (e) {
        if (!isMobile()) e.preventDefault(); else s._touched = true;
      });
    })(profSecs[i]);
    profMode();
    if (mqMobile) {
      if (mqMobile.addEventListener) mqMobile.addEventListener('change', profMode);
      else if (mqMobile.addListener) mqMobile.addListener(profMode);
    }
  }

  /* ---------- 논문 연도 칩 줄: 지금 보고 있는 연도 표시 ---------- */
  var yrNav = document.querySelector('.yr-nav');
  if (yrNav && 'IntersectionObserver' in window) {
    var yrLinks = yrNav.querySelectorAll('a[href^="#"]'), yrSecs = [], yrVis = {};
    for (i = 0; i < yrLinks.length; i++) {
      var sec = document.getElementById(yrLinks[i].getAttribute('href').slice(1));
      if (sec) yrSecs.push([sec, yrLinks[i]]);
    }
    var markYear = function () {
      var pick = null;
      for (var q = 0; q < yrSecs.length; q++) if (yrVis[yrSecs[q][0].id]) { pick = q; break; }
      if (pick === null) return;
      for (q = 0; q < yrSecs.length; q++) {
        if (q === pick) yrSecs[q][1].setAttribute('aria-current', 'true');
        else yrSecs[q][1].removeAttribute('aria-current');
      }
      var a = yrSecs[pick][1];
      if (yrNav.scrollWidth > yrNav.clientWidth + 1) {
        var nr = yrNav.getBoundingClientRect(), ar = a.getBoundingClientRect();
        yrNav.scrollLeft += ar.left - nr.left - (nr.width - ar.width) / 2;
      }
    };
    var yio = new IntersectionObserver(function (en) {
      for (var q = 0; q < en.length; q++) yrVis[en[q].target.id] = en[q].isIntersecting;
      markYear();
    }, { rootMargin: '-30% 0px -60% 0px' });
    for (i = 0; i < yrSecs.length; i++) yio.observe(yrSecs[i][0]);
    /* 붙었을 때 아래 선 */
    var sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    yrNav.parentNode.insertBefore(sentinel, yrNav);
    new IntersectionObserver(function (en) {
      yrNav.classList.toggle('stuck', !en[0].isIntersecting && en[0].boundingClientRect.top < 0);
    }, { rootMargin: '-120px 0px 0px 0px' }).observe(sentinel);
  }

  /* ---------- 숫자 카운트업 ---------- */
  var nums = document.querySelectorAll('[data-count]');
  if (nums.length && !reduced && 'IntersectionObserver' in window) {
    var nio = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (!entries[k].isIntersecting) continue;
        (function (el) {
          var target = parseInt(el.getAttribute('data-count'), 10);
          var suffix = el.getAttribute('data-suffix') || '';
          var t0 = null, dur = 1100;
          function step(ts) {
            if (t0 === null) t0 = ts;
            var p = Math.min((ts - t0) / dur, 1);
            var e = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(target * e) + suffix;
            if (p < 1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        })(entries[k].target);
        nio.unobserve(entries[k].target);
      }
    }, { threshold: 0.4 });
    for (i = 0; i < nums.length; i++) nio.observe(nums[i]);
  }

  /* ---------- 메일 템플릿 복사 ---------- */
  var copyBtn = document.getElementById('copy-mail');
  var tpl = document.getElementById('mail-tpl');
  if (copyBtn && tpl) {
    copyBtn.addEventListener('click', function () {
      var txt = tpl.textContent || tpl.innerText;
      function done() {
        copyBtn.textContent = '복사했습니다';
        setTimeout(function () { copyBtn.textContent = '예시 복사'; }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, done);
      } else {
        var ta = document.createElement('textarea');
        ta.value = txt; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) {}
        document.body.removeChild(ta); done();
      }
    });
  }
})();

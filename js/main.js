(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA = '66808480032', MAIL = 'speako.learn@outlook.com';
  const ROLE_PAGES = { student: 'student.html', teacher: 'teacher.html', admin: 'admin.html' };
  const SCHEDULE_BASE = '/schedule';

  /* ---------- Living Background: Grid + Colorful Particles + Scroll Gradient Blur ---------- */
  const isSubpage = !!$('.page-hero');
  const COLOR_PARTICLES = [
    { x: 4, y: 15, size: 34, c1: '#2dd4bf', c2: '#0fa6a3', glow: 'rgba(15,166,163,.30)', op: .88, pull: 1.0, heroOnly: true },
    { x: 16, y: 11, size: 18, c1: '#38bdf8', c2: '#0284c7', glow: 'rgba(56,189,248,.34)', op: .9, pull: 1.15, heroOnly: true },
    { x: 5, y: 46, size: 52, c1: 'rgba(244,124,107,.55)', c2: 'rgba(251,113,133,.14)', glow: 'rgba(244,124,107,.24)', op: .78, pull: 0.85, soft: true, heroOnly: true },
    { x: 9, y: 74, size: 26, c1: '#fbbf24', c2: '#f59e0b', glow: 'rgba(245,158,11,.30)', op: .86, pull: 1.05 },
    { x: 4, y: 88, size: 42, c1: 'rgba(99,102,241,.48)', c2: 'rgba(129,140,248,.12)', glow: 'rgba(99,102,241,.22)', op: .76, pull: 0.9, soft: true, heroOnly: true },
    { x: 82, y: 12, size: 22, c1: '#818cf8', c2: '#4f46e5', glow: 'rgba(99,102,241,.30)', op: .88, pull: 1.0, heroOnly: true },
    { x: 95, y: 18, size: 46, c1: 'rgba(15,166,163,.52)', c2: 'rgba(45,212,191,.14)', glow: 'rgba(15,166,163,.24)', op: .82, pull: 0.9, soft: true },
    { x: 93, y: 44, size: 28, c1: '#fb7185', c2: '#f47c6b', glow: 'rgba(244,124,107,.32)', op: .88, pull: 1.1 },
    { x: 96, y: 69, size: 20, c1: '#34d399', c2: '#10b981', glow: 'rgba(16,185,129,.30)', op: .88, pull: 1.15 },
    { x: 85, y: 84, size: 54, c1: 'rgba(56,189,248,.52)', c2: 'rgba(21,101,184,.12)', glow: 'rgba(56,189,248,.22)', op: .76, pull: 0.85, soft: true, heroOnly: true },
    { x: 14, y: 29, size: 14, c1: '#f47c6b', c2: '#e11d48', glow: 'rgba(244,124,107,.34)', op: .85, pull: 1.2, heroOnly: true },
    { x: 89, y: 29, size: 16, c1: '#38bdf8', c2: '#1565b8', glow: 'rgba(21,101,184,.30)', op: .86, pull: 1.2, heroOnly: true },
  ].filter(item => !(isSubpage && item.heroOnly));

  function updateScrollBackdrop() {
    const hero = $('.hero') || $('.page-hero');
    const heroH = hero ? hero.offsetHeight : 680;
    const start = Math.max(90, Math.round(heroH * 0.22));
    const span = Math.max(220, Math.round(heroH * 0.56));
    const p = Math.min(1, Math.max(0, (scrollY - start) / span));
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--scroll-blur', p.toFixed(3));
    rootStyle.setProperty('--tile-blur', `${(p * 16).toFixed(2)}px`);
    rootStyle.setProperty('--grid-blur', `${(p * 6).toFixed(2)}px`);
    rootStyle.setProperty('--wash-blur', `${(22 + p * 28).toFixed(2)}px`);
    rootStyle.setProperty('--veil-blur', `${(p * 22).toFixed(2)}px`);
  }

  function initLivingBackdrop() {
    if (document.querySelector('.bg-motion')) return;
    const bg = document.createElement('div');
    bg.className = 'bg-motion';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = `
      <div class="bg-grid"></div>
      <div class="color-particle-layer">
        ${COLOR_PARTICLES.map((item, i) => `
          <div class="color-particle${item.soft ? ' soft' : ''}" data-idx="${i}" style="left:${item.x}%;top:${item.y}%;--p-size:${item.size}px;--p-c1:${item.c1};--p-c2:${item.c2};--p-glow:${item.glow};--p-op:${item.op};"></div>
        `).join('')}
      </div>
      <div class="bg-gradient-wash"></div>
      <div class="bg-veil"></div>`;
    document.body.prepend(bg);
    updateScrollBackdrop();
    addEventListener('scroll', updateScrollBackdrop, { passive: true });
    addEventListener('resize', updateScrollBackdrop, { passive: true });

    if (reduce) return;
    const particles = $$('.color-particle', bg);
    const state = particles.map((el, i) => ({ el, cfg: COLOR_PARTICLES[i], cx: 0, cy: 0, phase: i * 0.85 }));
    let pointerActive = false, mx = innerWidth * 0.5, my = innerHeight * 0.5;
    addEventListener('pointermove', e => { pointerActive = true; mx = e.clientX; my = e.clientY; }, { passive: true });
    document.addEventListener('mouseleave', () => { pointerActive = false; });

    const tick = now => {
      const t = (now || 0) * 0.0011, vw = innerWidth || 1280, vh = innerHeight || 800;
      for (const s of state) {
        const bx = Math.sin(t + s.phase) * 6, by = Math.cos(t * 0.9 + s.phase) * 7;
        let tx = bx, ty = by;
        if (pointerActive) {
          const dx = mx - (s.cfg.x / 100) * vw, dy = my - (s.cfg.y / 100) * vh;
          const dist = Math.hypot(dx, dy) || 1;
          const prox = Math.max(0.18, 1 - Math.min(dist / 900, 0.82));
          const ratio = Math.min(0.22 * (s.cfg.pull || 1), (84 * (s.cfg.pull || 1) * prox) / dist);
          tx += dx * ratio;
          ty += dy * ratio;
        }
        s.cx += (tx - s.cx) * 0.032;
        s.cy += (ty - s.cy) * 0.032;
        s.el.style.transform = `translate3d(${s.cx.toFixed(2)}px, ${s.cy.toFixed(2)}px, 0)`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  initLivingBackdrop();

  /* ---------- Scroll-Progress Rail + Architectural Curtain + Scroll Scrub Engine ---------- */
  if (!reduce) {
    if (!document.querySelector('.page-curtain')) {
      const curtain = document.createElement('div');
      curtain.className = 'page-curtain';
      curtain.setAttribute('aria-hidden', 'true');
      curtain.innerHTML = [0, 55, 110, 165, 220]
        .map(d => `<div class="curtain-col" style="--cd:${d}ms"></div>`)
        .join('');
      document.body.prepend(curtain);
      setTimeout(() => curtain.classList.add('done'), 900);
    }
  }
  if (!document.querySelector('.scroll-rail')) {
    const rail = document.createElement('div');
    rail.className = 'scroll-rail';
    rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = '<div class="scroll-rail-fill"></div>';
    document.body.appendChild(rail);
  }

  /* Live BKK Clock (Asia/Bangkok) */
  const bkkEl = $('#bkkClock');
  if (bkkEl) {
    const updateClock = () => {
      try {
        const t = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false
        }).format(new Date());
        bkkEl.textContent = `BKK ${t}`;
      } catch (_) {}
    };
    updateClock();
    setInterval(updateClock, 30000);
  }

  /* Rolling Link Labels (moisez.com hover roll) */
  $$('#navLinks a:not(.btn)').forEach(a => {
    if (a.querySelector('.roll')) return;
    const txt = a.textContent.trim();
    if (txt) a.innerHTML = `<span class="roll" data-text="${txt}"><span>${txt}</span></span>`;
  });

  /* Split Title + Scroll Reveal + Clip-Path Curtain Wipes + Counters */
  $$('.split-title .line').forEach(l => {
    if (l.dataset.splitReady) return;
    l.dataset.splitReady = '1';
    l.innerHTML = `<span>${l.innerHTML}</span>`;
  });
  const countUp = el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1200;
    const tick = t => {
      const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e) + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    reduce ? (el.textContent = end + suf) : requestAnimationFrame(tick);
  };
  let io;
  const markRevealed = el => {
    if (!el || el.classList.contains('in')) return;
    el.classList.add('in');
    $$('[data-count]', el).forEach(countUp);
    if (el.matches('[data-count]')) countUp(el);
    if (io) io.unobserve(el);
  };
  const revealSel = '.reveal:not(.in), .reveal-left:not(.in), .clip-reveal:not(.in), .split-title:not(.in), .tag:not(.in)';
  const revealVisibleNodes = () => {
    $$(revealSel).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.96 && r.bottom > 0) markRevealed(el);
    });
  };
  io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) markRevealed(en.target); });
  }, { threshold: .01, rootMargin: '40px 0px 80px 0px' });
  $$('.reveal, .reveal-left, .clip-reveal, .split-title, .tag').forEach(el => io.observe(el));
  setTimeout(revealVisibleNodes, 250);
  setTimeout(revealVisibleNodes, 1000);

  /* Hero Clip-Path Slot Cycler */
  const heroSlot = $('#heroSlot');
  if (heroSlot) {
    const items = $$('.hero-slot-item', heroSlot);
    let idx = 0;
    if (items.length > 1 && !reduce) {
      setInterval(() => {
        const cur = items[idx];
        const nextIdx = (idx + 1) % items.length;
        const nxt = items[nextIdx];
        cur.classList.remove('active');
        cur.classList.add('exit');
        setTimeout(() => cur.classList.remove('exit'), 560);
        nxt.classList.add('active');
        idx = nextIdx;
      }, 2600);
    }
  }

  /* Scroll-Scrubbed Text Contrast + One-Line Animated SVG Learning Curve */
  const scrubEl = $('#scrubStatement');
  if (scrubEl && !scrubEl.dataset.scrubInit) {
    scrubEl.dataset.scrubInit = '1';
    const words = scrubEl.textContent.trim().split(/\s+/);
    scrubEl.innerHTML = words.map(w => `<span class="scrub-word">${w}</span>`).join(' ');
  }
  const scrubWords = $$('#scrubStatement .scrub-word');
  const whySec = $('#why');
  const journeyPath = $('#journeyDrawPath');
  const journeyDot = $('#journeyDot');
  let journeyLen = 680;
  try { if (journeyPath) journeyLen = journeyPath.getTotalLength(); } catch (_) {}

  const updateScrollMotion = () => {
    const docH = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    document.documentElement.style.setProperty('--scroll-pct', Math.min(1, Math.max(0, scrollY / docH)).toFixed(4));
    revealVisibleNodes();
    if (whySec && (scrubWords.length || journeyPath)) {
      const r = whySec.getBoundingClientRect();
      const raw = (innerHeight * 0.84 - r.top) / Math.max(240, innerHeight * 0.56);
      const p = Math.min(1, Math.max(0, raw));
      whySec.style.setProperty('--scrub-p', p.toFixed(3));
      const litCount = Math.round(p * scrubWords.length);
      scrubWords.forEach((w, i) => w.classList.toggle('lit', i < litCount));
      if (journeyPath && journeyDot) {
        try {
          const pt = journeyPath.getPointAtLength(journeyLen * p);
          journeyDot.setAttribute('cx', pt.x.toFixed(1));
          journeyDot.setAttribute('cy', pt.y.toFixed(1));
        } catch (_) {}
      }
    }
  };
  updateScrollMotion();
  addEventListener('scroll', () => requestAnimationFrame(updateScrollMotion), { passive: true });
  addEventListener('resize', () => requestAnimationFrame(updateScrollMotion), { passive: true });

  /* Interactive 5-Tone Thai Pitch Wave Shifter (#toneLab) */
  const TONE_DATA = {
    mid: { word: 'คา', title: 'Mid Tone · คา (khaa)', sub: 'Steady level pitch', d: 'M 6 19 Q 46 19 86 19', cx: 86, cy: 19 },
    low: { word: 'ข่า', title: 'Low Tone · ข่า (khàa)', sub: 'Drops low & stays grounded', d: 'M 6 14 Q 38 28 86 30', cx: 86, cy: 30 },
    falling: { word: 'ค่า', title: 'Falling Tone · ค่า (khâa)', sub: 'Rises slightly then falls', d: 'M 6 15 Q 34 4 86 31', cx: 86, cy: 31 },
    high: { word: 'ค้า', title: 'High Tone · ค้า (kháa)', sub: 'Rises high & crisp', d: 'M 6 24 Q 44 10 86 6', cx: 86, cy: 6 },
    rising: { word: 'ขา', title: 'Rising Tone · ขา (khǎa)', sub: 'Dips low then lifts up', d: 'M 6 22 Q 44 34 86 7', cx: 86, cy: 7 },
  };
  const toneLab = $('#toneLab');
  if (toneLab) {
    const tPath = $('#toneSvgPath'), tDot = $('#toneSvgDot'), tTitle = $('#toneTitle'), tSub = $('#toneSub');
    $$('[data-tone]', toneLab).forEach(btn => {
      btn.addEventListener('click', () => {
        const cfg = TONE_DATA[btn.dataset.tone];
        if (!cfg) return;
        $$('[data-tone]', toneLab).forEach(b => b.classList.toggle('active', b === btn));
        if (tPath) tPath.setAttribute('d', cfg.d);
        if (tDot) { tDot.setAttribute('cx', cfg.cx); tDot.setAttribute('cy', cfg.cy); }
        if (tTitle) tTitle.textContent = cfg.title;
        if (tSub) tSub.textContent = cfg.sub;
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(cfg.word);
          u.lang = 'th-TH'; u.rate = 0.85;
          window.speechSynthesis.speak(u);
        }
      });
    });
  }

  /* Pointer Liquid Glass Specular Sheen + Magnetic CTA Pull */
  if (!reduce && matchMedia('(pointer:fine)').matches) {
    $$('.glass-card, .course-card, .price-card').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
        card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
      }, { passive: true });
    });
    $$('.hero-actions .btn, .cta .btn').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      }, { passive: true });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
  }

  /* ---------- Header + Smooth Navigation + Scroll Spy ---------- */
  const header = $('#header'), navLinks = $('#navLinks');
  let lastY = 0, lockUntil = 0;
  if (header && navLinks) {
    addEventListener('scroll', () => {
      const y = scrollY, locked = Date.now() < lockUntil;
      header.classList.toggle('scrolled', y > 20);
      header.classList.toggle('hide', !locked && y > lastY && y > 300 && !navLinks.classList.contains('open'));
      lastY = y;
    }, { passive: true });
  }

  const OFFSET = 110;
  const norm = p => p.replace(/index\.html$/, '').replace(/\/$/, '');
  const targetY = el => {
    if (el.id === 'top') return 0;
    const pad = parseFloat(getComputedStyle(el).paddingTop) || 0;
    return Math.max(0, el.getBoundingClientRect().top + scrollY + pad - OFFSET);
  };
  const goTo = (hash, smooth = true) => {
    const el = hash.length > 1 && document.getElementById(hash.slice(1));
    if (!el || el.matches('[data-panel]')) return false;
    lockUntil = Date.now() + 2000;
    if (header) header.classList.remove('hide');
    scrollTo({ top: targetY(el), behavior: smooth && !reduce ? 'smooth' : 'auto' });
    return true;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    const u = new URL(a.href, location.href);
    if (!u.hash || u.protocol !== location.protocol || u.host !== location.host || norm(u.pathname) !== norm(location.pathname)) return;
    if (goTo(u.hash)) { e.preventDefault(); history.pushState(null, '', u.hash); }
  });
  const fixHash = () => { if (location.hash) goTo(location.hash, false); };
  addEventListener('load', () => { fixHash(); setTimeout(fixHash, 300); });

  const spy = $$('#navLinks a:not(.btn)').map(a => {
    const sel = a.dataset.spy || (new URL(a.href, location.href).hash);
    const same = a.dataset.spy || norm(new URL(a.href, location.href).pathname) === norm(location.pathname);
    const el = sel && same ? document.querySelector(sel) : null;
    return el ? { a, el } : null;
  }).filter(Boolean);
  if (spy.length) {
    const updateSpy = () => {
      let cur = null;
      spy.forEach(s => {
        const r = s.el.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(s.el).paddingTop) || 0;
        if (r.top + pad <= OFFSET + 90 && r.bottom > OFFSET) cur = s;
      });
      spy.forEach(s => { s.a.classList.toggle('current', s === cur); if (s === cur) s.a.setAttribute('aria-current', 'location'); else s.a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', updateSpy, { passive: true }); addEventListener('load', updateSpy); updateSpy();
  }

  /* ---------- Mobile Menu ---------- */
  const burger = $('#burger');
  if (burger && navLinks) {
    const toggleMenu = open => { navLinks.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
    burger.addEventListener('click', () => toggleMenu(!navLinks.classList.contains('open')));
    $$('a, button', navLinks).forEach(a => a.addEventListener('click', () => toggleMenu(false)));
  }

  /* ---------- Hero Floating Cards Mouse Parallax ---------- */
  const hero = $('.hero');
  if (hero && !reduce && matchMedia('(pointer:fine)').matches) {
    const items = $$('[data-depth]', hero);
    let tx = 0, ty = 0, cx = 0, cy = 0;
    hero.addEventListener('mousemove', e => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5;
    });
    hero.addEventListener('mouseleave', () => { tx = ty = 0; });
    const loop = () => {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      items.forEach(el => { const d = +el.dataset.depth; el.style.transform = `translate(${cx * d * 2}px, ${cy * d * 2}px)`; });
      requestAnimationFrame(loop);
    };
    loop();
  }

  /* ---------- Accordions + Sliding Tabs ---------- */
  const accordion = (itemSel, groupSel) => {
    $$(itemSel).forEach(item => {
      const btn = $('button', item);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        $$(itemSel, item.closest(groupSel)).forEach(i => i.classList.remove('open'));
        item.classList.toggle('open', willOpen);
      });
    });
  };
  accordion('.lesson', '.lessons');
  accordion('.faq-item', '.faq-list');

  const groups = $$('.tabs').map(tabsEl => {
    const section = tabsEl.closest('section');
    const btns = $$('.tab', tabsEl), glider = $('.tab-glider', tabsEl);
    const move = () => {
      const b = $('.tab.active', tabsEl);
      if (!b || !glider) return;
      glider.style.width = b.offsetWidth + 'px';
      glider.style.transform = `translateX(${b.offsetLeft - 5}px)`;
    };
    const pick = name => {
      btns.forEach(t => {
        const on = t.dataset.tab === name;
        t.classList.toggle('active', on); t.setAttribute('aria-selected', on);
      });
      $$('[data-panel]', section).forEach(p => p.classList.toggle('active', p.dataset.panel === name));
      move();
    };
    btns.forEach(t => t.addEventListener('click', () => {
      pick(t.dataset.tab);
      if (section && section.id === 'levels') history.replaceState(null, '', '#' + t.dataset.tab);
    }));
    move();
    return { pick, move, names: btns.map(b => b.dataset.tab), section };
  });
  const moveAll = () => groups.forEach(g => g.move());
  addEventListener('load', moveAll); addEventListener('resize', moveAll);
  document.fonts && document.fonts.ready.then(moveAll);

  const openFromHash = () => {
    const name = location.hash.slice(1);
    const g = groups.find(g => g.section && g.section.id === 'levels' && g.names.includes(name));
    if (g) { g.pick(name); setTimeout(() => goTo('#levels', document.readyState === 'complete'), 60); }
  };
  openFromHash(); addEventListener('hashchange', openFromHash);

  /* ---------- Reciprocity: Interactive Thai Phrase Audio Sampler ---------- */
  if ('speechSynthesis' in window) {
    $$('[data-say]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(btn.dataset.say);
        u.lang = 'th-TH';
        u.rate = parseFloat(btn.dataset.rate || '1');
        window.speechSynthesis.speak(u);
      });
    });
  } else {
    $$('.phrase-audio-btns').forEach(el => { el.style.display = 'none'; });
  }

  /* ---------- Scarcity: Honest Weekly Trial Batch Countdown (All Clocks Synced) ---------- */
  const cdDays = $$('[data-cd="days"]'), cdHours = $$('[data-cd="hours"]'), cdMins = $$('[data-cd="mins"]'), cdSecs = $$('[data-cd="secs"]');
  const inlineCountdowns = $$('.js-weekly-countdown, #weeklyTimer');
  if (cdDays.length || inlineCountdowns.length) {
    const updateWeeklyTimer = () => {
      const now = new Date();
      const end = new Date(now);
      const day = now.getDay(); // 0=Sun
      const daysUntilSun = day === 0 ? 0 : 7 - day;
      end.setDate(now.getDate() + daysUntilSun);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, end - now);
      const pad = n => String(n).padStart(2, '0');
      const d = Math.floor(diff / 86400000);
      const h = pad(Math.floor((diff % 86400000) / 3600000));
      const m = pad(Math.floor((diff % 3600000) / 60000));
      const s = pad(Math.floor((diff % 60000) / 1000));
      cdDays.forEach(el => { el.textContent = pad(d); });
      cdHours.forEach(el => { el.textContent = h; });
      cdMins.forEach(el => { el.textContent = m; });
      cdSecs.forEach(el => { el.textContent = s; });
      const text = `${d}d ${h}h ${m}m ${s}s`;
      inlineCountdowns.forEach(el => { el.textContent = text; });
    };
    updateWeeklyTimer();
    setInterval(updateWeeklyTimer, 1000);
  }

  /* ---------- Authority + Likability: Bilingual Coaching Style Preview ---------- */
  const introBtn = $('#introPreviewBtn'), introBox = $('#introPreviewBox');
  if (introBtn && introBox) {
    introBtn.addEventListener('click', () => {
      const opening = introBox.hidden;
      introBox.hidden = !opening;
      introBtn.textContent = opening ? '⏹ Hide Bilingual Style Preview' : '▶ Hear Kendrick’s Bilingual Style (EN + TH)';
      if (opening && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const uEn = new SpeechSynthesisUtterance("Hi! I'm Kendrick, native Thai coach. In our free trial I explain Thai tones clearly in English, starting with sawasdee khrap, with zero pressure afterward.");
        uEn.lang = 'en-US';
        uEn.rate = 0.98;
        window.speechSynthesis.speak(uEn);
      } else if (!opening && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    });
  }

  /* ---------- Portal Sign-In State Sync (Direct Links to /schedule/) ---------- */
  if (localStorage.getItem('speako_token')) {
    $$('[data-portal-link]').forEach(link => {
      link.textContent = 'My Portal';
      link.href = `${SCHEDULE_BASE}/`;
    });
  }

  /* ---------- Web3Forms Quick Inquiry Fallback (#bookingForm) ---------- */
  const date = $('#dateInput');
  if (date) date.min = new Date().toISOString().split('T')[0];

  const form = $('#bookingForm'), note = $('#formNote');
  if (form) {
    const body = $('#formBody'), thanks = $('#formThanks'), btn = $('#formSubmit');
    const KEY = form.dataset.accessKey, live = KEY && !/^YOUR_/.test(KEY);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const MSG = { name: 'Please enter your full name.', email: 'Please enter a valid email address.', phone: 'Please enter your WhatsApp / phone number.', country: 'Please enter your country.', date: 'Please choose a preferred date.', time: 'Please choose a preferred time.', consent: 'Please tick this box to continue.' };
    const showErr = (f, bad) => {
      const host = f.type === 'checkbox' ? f.closest('label') : f;
      host.classList.toggle('invalid', bad);
      const wrap = f.closest('label'); let m = $('.field-err', wrap);
      if (bad) { if (!m) { m = document.createElement('small'); m.className = 'field-err'; m.setAttribute('role', 'alert'); wrap.appendChild(m); } m.textContent = MSG[f.name] || 'This field is required.'; }
      else if (m) m.remove();
    };
    const isBad = f => f.type === 'checkbox' ? !f.checked
      : !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value.trim())) || (f.type === 'tel' && f.value.replace(/\D/g, '').length < 7);
    const validate = () => {
      let first = null;
      $$('[required]', form).forEach(f => { const bad = isBad(f); showErr(f, bad); if (bad && !first) first = f; });
      if (first) first.focus({ preventScroll: false });
      return !first;
    };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if ($('[name=botcheck]', form).value) return;
      const ok = validate();
      note.classList.toggle('err', !ok);
      if (!ok) { note.textContent = 'Please complete the highlighted fields.'; return; }
      const d = Object.fromEntries(new FormData(form));
      const text = `Hello Speako! I'd like to ask about lessons.\n\nLanguage: ${d.course || '-'}\nPlan: ${d.plan || 'Free trial'}\nName: ${d.name}\nEmail / Contact: ${d.email}\nWhatsApp: ${d.phone || '-'}\nGoal: ${d.msg || '-'}`;
      const mailHref = `mailto:${MAIL}?subject=` + encodeURIComponent('Speako - Lesson inquiry') + '&body=' + encodeURIComponent(text);
      btn.disabled = true; note.classList.remove('err'); note.textContent = 'Sending your message...';
      let sent = false;
      if (live) {
        try {
          const r = await fetch('https://api.web3forms.com/submit', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              access_key: KEY, subject: `Speako inquiry: ${d.course || 'General'} (${d.name})`, from_name: 'Speako Languages website',
              replyto: d.email, name: d.name, email: d.email, whatsapp: d.phone || '-',
              course: d.course || '-', plan: d.plan || 'Free trial', goal: d.msg || '-', botcheck: ''
            })
          });
          sent = (await r.json()).success === true;
        } catch (_) { sent = false; }
      }
      btn.disabled = false;
      if (live && !sent) {
        note.classList.add('err');
        note.innerHTML = 'Sorry, we could not send your message. Please try again, or message us on <a href="https://wa.me/' + WA + '?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener"><u>WhatsApp</u></a>.';
        return;
      }
      $('#thanksTitle').textContent = `Thank you, ${d.name.split(' ')[0]}!`;
      $('#thanksMail').textContent = d.email;
      $('#thanksSum').innerHTML = [['Course', d.course || '-'], ['Plan', d.plan || 'Free trial'], ['Message', d.msg || '-']]
        .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
      $('#sendWa').href = `https://wa.me/${WA}?text=` + encodeURIComponent(text);
      $('#sendMail').href = mailHref;
      body.hidden = true; thanks.hidden = false; note.textContent = '';
      thanks.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); thanks.focus({ preventScroll: true });
      if (!live) window.open(mailHref, '_self');
    });
    $('#again').addEventListener('click', () => { form.reset(); thanks.hidden = true; body.hidden = false; if (date) date.min = new Date().toISOString().split('T')[0]; });
  }

  /* ---------- Floating Contact Menu ---------- */
  const fab = $('#fab');
  if (fab) {
    const fb = $('.fab-main', fab), menu = $('.fab-menu', fab);
    const canHover = matchMedia('(hover:hover) and (pointer:fine)');
    let timer;
    const set = o => { clearTimeout(timer); fab.classList.toggle('open', o); fb.setAttribute('aria-expanded', o); };
    const later = () => { clearTimeout(timer); timer = setTimeout(() => set(false), 220); };
    fb.addEventListener('mouseenter', () => { if (canHover.matches) set(true); });
    [fb, menu].forEach(el => {
      el.addEventListener('mouseleave', () => { if (canHover.matches) later(); });
      el.addEventListener('mouseenter', () => { if (canHover.matches) clearTimeout(timer); });
    });
    fb.addEventListener('click', () => set(canHover.matches ? true : !fab.classList.contains('open')));
    fb.addEventListener('focus', () => { if (fb.matches(':focus-visible')) set(true); });
    document.addEventListener('click', e => { if (!fab.contains(e.target)) set(false); });
    document.addEventListener('touchstart', e => { if (!fab.contains(e.target)) set(false); }, { passive: true });
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    addEventListener('scroll', () => { if (!canHover.matches) set(false); }, { passive: true });
  }

  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
})();

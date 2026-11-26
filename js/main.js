(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover:hover) and (pointer:fine)');
  const WA = '66808480032', MAIL = 'speako.learn@outlook.com';
  const SCHEDULE_BASE = '/schedule';

  document.documentElement.classList.add('js');

  /* ==========================================================================
     1. PROGRESSIVE DOM ENHANCEMENTS (Run Once, Zero Layout Thrash)
     ========================================================================== */

  let bg = $('.bg-motion');
  if (!bg) {
    bg = document.createElement('div');
    bg.className = 'bg-motion';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<div class="bg-grid"></div>';
    document.body.prepend(bg);
  }

  /* 1.0 Non-Blocking Top Page-Load Preloader Bar */
  let preloader = null;
  if (!reduceMotion) {
    preloader = document.createElement('div');
    preloader.className = 'speako-preloader';
    preloader.setAttribute('aria-hidden', 'true');
    document.body.prepend(preloader);
    requestAnimationFrame(() => {
      if (preloader) preloader.style.setProperty('--preload-p', '0.68');
    });
  }

  /* 1A. 3D Rolling Navbar Link Labels */
  $$('#navLinks a:not(.btn)').forEach(a => {
    if (a.querySelector('.nav-roll')) return;
    const txt = a.textContent.trim();
    if (!txt) return;
    a.innerHTML = `<span class="nav-roll"><span>${txt}</span><span aria-hidden="true">${txt}</span></span>`;
  });

  /* 1A-2. Priority A: Animated Brand Wordmark ("Speako" Stationary + Zero-CLS Rotating Word) */
  const brandRotators = [];
  $$('.brand-rotator').forEach((rotEl, rIdx) => {
    if (rotEl.querySelector('.brand-rotator-stage')) return;
    const rawWords = (rotEl.dataset.words || 'Languages,Thai,Thailand,Language,English,World')
      .split(',')
      .map(w => w.trim())
      .filter(Boolean);
    const words = rawWords.length ? rawWords : ['Languages'];
    const longest = words.reduce((a, b) => (b.length > a.length ? b : a), words[0]);

    const renderChars = (word, stateCls = '') =>
      [...word].map((ch, i) =>
        `<span class="brand-char${stateCls ? ' ' + stateCls : ''}" style="transition-delay:${i * 22}ms">${ch === ' ' ? '&nbsp;' : ch}</span>`
      ).join('');

    rotEl.setAttribute('aria-label', words[0]);
    rotEl.innerHTML =
      `<span class="brand-rotator-sizer" aria-hidden="true">${longest}</span>` +
      `<span class="brand-rotator-stage" aria-hidden="true">` +
        `<span class="brand-word">${renderChars(words[0])}</span>` +
        `<span class="brand-caret"></span>` +
      `</span>`;

    const wordHost = $('.brand-word', rotEl);
    let wIdx = 0;
    let animTimer = 0;
    let isAnimating = false;

    const cycleNextWord = (targetIdx) => {
      if (isAnimating || reduceMotion || !wordHost) return;
      isAnimating = true;
      const nextIdx = typeof targetIdx === 'number' ? targetIdx : (wIdx + 1) % words.length;
      const nextWord = words[nextIdx];
      const curChars = $$('.brand-char', wordHost);
      curChars.forEach((c, i) => {
        c.style.transitionDelay = `${i * 18}ms`;
        c.classList.add('is-exiting');
      });
      const exitDur = Math.min(340, 160 + curChars.length * 18);
      if (animTimer) clearTimeout(animTimer);
      animTimer = setTimeout(() => {
        wIdx = nextIdx;
        wordHost.innerHTML = renderChars(nextWord, 'is-entering');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            $$('.brand-char', wordHost).forEach(c => c.classList.remove('is-entering'));
          });
        });
        setTimeout(() => { isAnimating = false; }, 460);
      }, exitDur);
    };

    if (rIdx === 0) {
      const brandLink = rotEl.closest('.brand');
      if (brandLink) {
        brandLink.addEventListener('mouseenter', () => {
          if (canHover.matches && !reduceMotion) cycleNextWord();
        });
      }
    }

    brandRotators.push({ el: rotEl, words, cycleNextWord });
  });

  /* 1A-3. Priority C: Subpage Hero Underline Auto-Injector & Blur-to-Sharp Split Words */
  $$('.hero-accent-wrap').forEach((wrap, idx) => {
    if ($('.hero-underline', wrap)) return;
    const gIdA = `heroArcGradSub${idx}`;
    const gIdB = `heroShimmerGradSub${idx}`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'hero-underline');
    svg.setAttribute('viewBox', '0 0 320 20');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <defs>
        <linearGradient id="${gIdA}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#0b2a5b" stop-opacity="0.78"/>
          <stop offset="32%" stop-color="#0fa6a3"/>
          <stop offset="72%" stop-color="#0284c7"/>
          <stop offset="100%" stop-color="#0b7f7c" stop-opacity="0.92"/>
        </linearGradient>
        <linearGradient id="${gIdB}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#5eead4" stop-opacity="0"/>
          <stop offset="50%" stop-color="#5eead4" stop-opacity="1"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path class="hu-base" style="stroke:url(#${gIdA})" d="M 3 11 C 88 4.2, 232 4.2, 317 10"/>
      <path class="hu-sub" d="M 34 16 C 118 12.2, 202 12.2, 286 15.2"/>
      <path class="hu-shimmer" style="stroke:url(#${gIdB})" d="M 3 11 C 88 4.2, 232 4.2, 317 10"/>
    `;
    wrap.appendChild(svg);
  });

  $$('[data-blur-split]').forEach(title => {
    const firstLineSpan = $('.line:first-child > span', title);
    if (!firstLineSpan || firstLineSpan.querySelector('.split-word')) return;
    const words = firstLineSpan.textContent.trim().split(/\s+/);
    firstLineSpan.innerHTML = words.map((w, i) =>
      `<span class="split-word" style="--wd:${i * 55}ms">${w}</span>`
    ).join(' ');
  });

  /* 1A-4. Staggered Grid Children Cascade ([data-stagger]) */
  $$('[data-stagger]').forEach(grid => {
    [...grid.children].forEach((child, i) => {
      if (!child.style.getPropertyValue('--d')) {
        child.style.setProperty('--d', `${(i * 0.065).toFixed(3)}s`);
      }
    });
  });

  /* 1A-5. Auto-inject Pricing Controls on Subpages (#course-pricing) */
  const coursePricingSec = $('#course-pricing');
  if (coursePricingSec && !$('#priceBreakdownToggle')) {
    const head = $('.section-head', coursePricingSec);
    if (head) {
      const toggleRow = document.createElement('div');
      toggleRow.className = 'pricing-controls-row reveal';
      toggleRow.innerHTML = `
        <div class="duration-seg" role="group" aria-label="Lesson duration">
          <button type="button" class="duration-btn active" data-duration="60">60-Min Packages</button>
          <button type="button" class="duration-btn" data-duration="30">30-Min Packages</button>
        </div>
        <div class="micro-toggle-wrap pricing-toggle-wrap" data-tooltip="Toggle between full package price and per-lesson breakdown">
          <span class="micro-toggle-lbl is-on" data-price-mode-lbl="total">Package total</span>
          <button type="button" class="micro-switch" id="priceBreakdownToggle" role="switch" aria-checked="false" aria-label="Show per-lesson price breakdown">
            <span class="micro-switch-thumb"></span>
          </button>
          <span class="micro-toggle-lbl" data-price-mode-lbl="per">Per lesson</span>
        </div>
      `;
      head.after(toggleRow);
    }
  }

  /* 1B. Course Visual Vector Soundwave & Orbital Backdrop */
  $$('.course-visual').forEach((cv, i) => {
    if (cv.querySelector('.cv-ambient-svg')) return;
    const isTeal = cv.classList.contains('teal');
    const strokeA = isTeal ? 'rgba(94,234,212,0.42)' : 'rgba(147,197,253,0.42)';
    const strokeB = isTeal ? 'rgba(255,255,255,0.22)' : 'rgba(94,234,212,0.28)';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'cv-ambient-svg');
    svg.setAttribute('viewBox', '0 0 400 200');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <circle cx="${i % 2 === 0 ? 320 : 80}" cy="100" r="70" fill="none" stroke="${strokeA}" stroke-width="1.4" stroke-dasharray="5 7"/>
      <circle cx="${i % 2 === 0 ? 320 : 80}" cy="100" r="115" fill="none" stroke="${strokeB}" stroke-width="1.2"/>
      <circle cx="${i % 2 === 0 ? 320 : 80}" cy="100" r="160" fill="none" stroke="${strokeA}" stroke-width="1" stroke-dasharray="3 9"/>
      <path d="M 20 ${i % 2 === 0 ? 155 : 45} Q 130 ${i % 2 === 0 ? 75 : 135}, 240 105 T 380 ${i % 2 === 0 ? 60 : 145}" fill="none" stroke="${strokeA}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="240" cy="105" r="3.5" fill="#f47c6b" opacity="0.8"/>
    `;
    cv.prepend(svg);
  });

  /* 1C. Phrase Card 4-Bar Acoustic Equalizer Header */
  $$('.phrase-card').forEach(card => {
    const ctx = $('.phrase-ctx', card);
    if (!ctx || ctx.parentElement.classList.contains('phrase-top')) return;
    const top = document.createElement('div');
    top.className = 'phrase-top';
    ctx.before(top);
    top.appendChild(ctx);
    const wave = document.createElement('span');
    wave.className = 'phrase-wave';
    wave.setAttribute('aria-hidden', 'true');
    wave.innerHTML = '<i></i><i></i><i></i><i></i>';
    top.appendChild(wave);
  });

  /* 1D. Smooth 60fps CSS Grid Accordion Wrappers */
  $$('.lesson .panel, .faq-item .panel').forEach(panel => {
    if ($('.panel-inner', panel)) return;
    const inner = document.createElement('div');
    inner.className = 'panel-inner';
    while (panel.firstChild) inner.appendChild(panel.firstChild);
    panel.appendChild(inner);
  });

  /* 1E. Scrub Statement Kinetic Word Splitter (#scrubStatement) */
  const scrubEl = $('#scrubStatement');
  let scrubWords = [];
  if (scrubEl && !scrubEl.querySelector('.scrub-word')) {
    const rawWords = scrubEl.textContent.trim().split(/\s+/);
    const accentSet = new Set(['thai', 'english', 'confidence', 'faster']);
    scrubEl.innerHTML = rawWords.map(w => {
      const clean = w.replace(/[^a-zA-Z]/g, '').toLowerCase();
      const cls = accentSet.has(clean) ? 'scrub-word accent-word' : 'scrub-word';
      return `<span class="${cls}">${w}</span>`;
    }).join(' ');
    scrubWords = $$('.scrub-word', scrubEl);
    if (reduceMotion) scrubWords.forEach(w => w.classList.add('lit'));
  }

  /* 1F. Count-Up Numbers */
  const countUp = el => {
    if (el.dataset.counted) return;
    el.dataset.counted = '1';
    const end = +el.dataset.count, suf = el.dataset.suffix || '';
    if (reduceMotion || !end) {
      el.textContent = end + suf;
      return;
    }
    const t0 = performance.now(), dur = 1100;
    const tick = t => {
      const p = Math.min((t - t0) / dur, 1);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e) + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const fontsReady = (document.fonts && document.fonts.ready)
    ? Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 300))])
    : Promise.resolve();

  fontsReady.then(() => {
    if (preloader) {
      preloader.classList.add('is-done');
      setTimeout(() => { if (preloader) preloader.remove(); }, 340);
    }
  });

  /* ==========================================================================
     2. VIEWPORT ENTRANCE CHOREOGRAPHY & HERO ORBIT PAUSE OBSERVER
     ========================================================================== */

  const heroRoot = $('.hero') || $('.page-hero');
  let heroVisible = true;

  const markRevealed = el => {
    if (!el || el.classList.contains('in')) return;
    el.classList.add('in');
    $$('[data-count]', el).forEach(countUp);
    if (el.matches('[data-count]')) countUp(el);
    if (el.classList.contains('sampler-card')) {
      setTimeout(() => $$('.phrase-card', el).forEach(c => c.classList.add('is-ready')), 620);
    }
    if (el.classList.contains('story-grid')) {
      setTimeout(() => $$('.story-card', el).forEach(c => c.classList.add('is-ready')), 620);
    }
  };

  const revealTargets = $$('.reveal, .reveal-left, .reveal-right, .reveal-zoom, .clip-reveal, .split-title, .steps, .story-grid, .img-scale-scroll');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealTargets.forEach(markRevealed);
  } else {
    const revealIo = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (en.isIntersecting) {
          markRevealed(en.target);
          revealIo.unobserve(en.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '20px 0px -30px 0px' });

    revealTargets.forEach(el => revealIo.observe(el));

    /* Ensure above-the-fold elements reveal promptly on initial paint */
    requestAnimationFrame(() => {
      const vh = window.innerHeight;
      for (const el of revealTargets) {
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.94 && r.bottom > 0) {
          markRevealed(el);
          revealIo.unobserve(el);
        }
      }
    });
  }

  /* ==========================================================================
     3. TIMERS & LOOPS (Paused on document.hidden + DOM Writes Only on Change)
     ========================================================================== */

  const visibilityCallbacks = new Set();
  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    visibilityCallbacks.forEach(fn => fn(hidden));
  });

  /* 3.0 Brand Wordmark Rotation Timer (Languages -> Thai -> Thailand -> Language -> English -> World) */
  if (brandRotators.length && !reduceMotion) {
    let brandWordTimer = 0;
    const stepBrandWords = () => {
      if (document.hidden) return;
      brandRotators.forEach(br => br.cycleNextWord());
    };
    const startBrandLoop = () => {
      if (brandWordTimer) clearInterval(brandWordTimer);
      brandWordTimer = setInterval(stepBrandWords, 3200);
    };
    const stopBrandLoop = () => {
      if (brandWordTimer) { clearInterval(brandWordTimer); brandWordTimer = 0; }
    };
    startBrandLoop();
    visibilityCallbacks.add(hidden => (hidden ? stopBrandLoop() : startBrandLoop()));
  }

  /* 3A. Live Bangkok Clock (#bkkClock) */
  const bkkEl = $('#bkkClock');
  if (bkkEl) {
    let clockTimer = 0;
    let lastClockText = bkkEl.textContent;
    const fmt = (() => {
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false
        });
      } catch (_) {
        return null;
      }
    })();
    const updateClock = () => {
      if (!fmt || document.hidden) return;
      const next = `Bangkok ${fmt.format(new Date())}`;
      if (next !== lastClockText) {
        lastClockText = next;
        bkkEl.textContent = next;
      }
    };
    const startClock = () => {
      if (clockTimer) clearInterval(clockTimer);
      updateClock();
      clockTimer = setInterval(updateClock, 30000);
    };
    const stopClock = () => {
      if (clockTimer) { clearInterval(clockTimer); clockTimer = 0; }
    };
    startClock();
    visibilityCallbacks.add(hidden => (hidden ? stopClock() : startClock()));
  }

  /* 3B. Hero Slot Rotator (#heroSlot) & Hero Orbit Viewport Pause */
  const heroSlot = $('#heroSlot');
  let syncSlotLoop = () => {};
  if (heroSlot && !reduceMotion) {
    const items = $$('.hero-slot-item', heroSlot);
    if (items.length > 1) {
      let idx = 0;
      let slotTimer = 0;
      let exitTimer = 0;

      const stepSlot = () => {
        if (document.hidden || !heroVisible) return;
        const cur = items[idx];
        const nextIdx = (idx + 1) % items.length;
        const nxt = items[nextIdx];
        cur.classList.remove('active');
        cur.classList.add('exit');
        if (exitTimer) clearTimeout(exitTimer);
        exitTimer = setTimeout(() => cur.classList.remove('exit'), 520);
        nxt.classList.add('active');
        idx = nextIdx;
      };
      syncSlotLoop = () => {
        if (slotTimer) { clearInterval(slotTimer); slotTimer = 0; }
        if (!document.hidden && heroVisible) {
          slotTimer = setInterval(stepSlot, 3400);
        }
      };
      syncSlotLoop();
      visibilityCallbacks.add(() => syncSlotLoop());
    }
  }

  if ('IntersectionObserver' in window && heroRoot) {
    const heroIo = new IntersectionObserver(entries => {
      heroVisible = entries[0] ? entries[0].isIntersecting : true;
      syncSlotLoop();
    }, { threshold: 0 });
    heroIo.observe(heroRoot);
  }

  /* 3C. Weekly Trial Batch Countdown (Synced + Subtle Tick Pulse) */
  const cdDays = $$('[data-cd="days"]'), cdHours = $$('[data-cd="hours"]'), cdMins = $$('[data-cd="mins"]'), cdSecs = $$('[data-cd="secs"]');
  const inlineCountdowns = $$('.js-weekly-countdown, #weeklyTimer');
  if (cdDays.length || inlineCountdowns.length) {
    let cdTimer = 0;
    let prevD = '', prevH = '', prevM = '', prevS = '', prevInline = '';
    const pad = n => String(n).padStart(2, '0');

    const pulseDigit = els => {
      if (reduceMotion) return;
      els.forEach(el => {
        el.classList.add('tick');
        setTimeout(() => el.classList.remove('tick'), 220);
      });
    };

    const updateWeeklyTimer = () => {
      if (document.hidden) return;
      const now = new Date();
      const end = new Date(now);
      const day = now.getDay();
      const daysUntilSun = day === 0 ? 0 : 7 - day;
      end.setDate(now.getDate() + daysUntilSun);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, end - now);

      const dNum = Math.floor(diff / 86400000);
      const d = pad(dNum);
      const h = pad(Math.floor((diff % 86400000) / 3600000));
      const m = pad(Math.floor((diff % 3600000) / 60000));
      const s = pad(Math.floor((diff % 60000) / 1000));

      if (d !== prevD) { prevD = d; cdDays.forEach(el => { el.textContent = d; }); }
      if (h !== prevH) { prevH = h; cdHours.forEach(el => { el.textContent = h; }); }
      if (m !== prevM) { prevM = m; cdMins.forEach(el => { el.textContent = m; }); }
      if (s !== prevS) {
        const hadPrev = prevS !== '';
        prevS = s;
        cdSecs.forEach(el => { el.textContent = s; });
        if (hadPrev) pulseDigit(cdSecs);
      }

      const text = `${dNum}d ${h}h ${m}m ${s}s`;
      if (text !== prevInline) {
        prevInline = text;
        inlineCountdowns.forEach(el => { el.textContent = text; });
      }
    };

    const startCd = () => {
      if (cdTimer) clearInterval(cdTimer);
      updateWeeklyTimer();
      cdTimer = setInterval(updateWeeklyTimer, 1000);
    };
    const stopCd = () => {
      if (cdTimer) { clearInterval(cdTimer); cdTimer = 0; }
    };
    startCd();
    visibilityCallbacks.add(hidden => (hidden ? stopCd() : startCd()));
  }

  /* ==========================================================================
     4. UNIFIED PASSIVE SCROLL COORDINATOR (Single Listener + Pre-Cached LUT)
     ========================================================================== */

  const header = $('#header');
  const navLinks = $('#navLinks');
  const navProgress = $('#navProgress');
  const scrubStage = $('.scrub-stage');
  const journeyDrawPath = $('#journeyDrawPath');
  const journeyDot = $('#journeyDot');
  const journeyNodeEls = $$('.journey-nodes span');

  /* Priority B: Navbar FLIP Sliding Active/Hover Pill Glider */
  let navPillGlider = null;
  let hoveredNavLink = null;
  const navLinkItems = $$('#navLinks a:not(.btn)');
  if (navLinks && navLinkItems.length) {
    navPillGlider = document.createElement('span');
    navPillGlider.className = 'nav-pill-glider';
    navPillGlider.setAttribute('aria-hidden', 'true');
    navLinks.prepend(navPillGlider);
    document.documentElement.classList.add('has-nav-glider');
  }
  const syncNavPillGlider = () => {
    if (!navPillGlider || window.innerWidth <= 980) return;
    const target = hoveredNavLink || $('#navLinks a.current:not(.btn)');
    if (!target) {
      navPillGlider.classList.remove('is-visible');
      return;
    }
    const w = target.offsetWidth;
    const x = target.offsetLeft;
    if (w > 0) {
      navPillGlider.style.width = `${w}px`;
      navPillGlider.style.transform = `translate3d(${x}px, -50%, 0)`;
      navPillGlider.classList.add('is-visible');
    }
  };
  navLinkItems.forEach(a => {
    a.addEventListener('mouseenter', () => {
      if (!canHover.matches) return;
      hoveredNavLink = a;
      syncNavPillGlider();
    });
  });
  if (navLinks) {
    navLinks.addEventListener('mouseleave', () => {
      hoveredNavLink = null;
      syncNavPillGlider();
    });
  }

  const OFFSET = 110;
  const norm = p => p.replace(/index\.html$/, '').replace(/\/$/, '');
  const spyItems = navLinkItems.map(a => {
    const sel = a.dataset.spy || (new URL(a.href, location.href).hash);
    const same = a.dataset.spy || norm(new URL(a.href, location.href).pathname) === norm(location.pathname);
    const el = sel && same ? document.querySelector(sel) : null;
    return el ? { a, el, top: 0, bottom: 0 } : null;
  }).filter(Boolean);

  /* Parallax Elements & Horizontal Scroll Immersion Section */
  const parallaxItems = $$('[data-parallax]').map(el => ({
    el,
    speed: parseFloat(el.dataset.parallax || '0.05'),
    centerY: 0,
    lastPy: 9999
  }));

  const hscrollSec = $('[data-hscroll-section]');
  const hscrollViewport = $('#immersionViewport');
  const hscrollTrack = $('#immersionTrack');
  const hscrollCards = hscrollTrack ? $$('.immersion-card', hscrollTrack) : [];
  const hscrollBar = $('#immersionProgressBar');
  const hscrollCounter = $('#immersionCounter');
  let hscrollTop = 0;
  let hscrollSpan = 600;
  let hscrollMaxX = 0;
  let lastHscrollP = -1;
  let currentHscrollIdx = 0;

  if (hscrollSec && hscrollTrack && hscrollCards.length && !reduceMotion) {
    hscrollSec.dataset.hscrollReady = '1';
  }

  $$('[data-hscroll-dir]').forEach(btn => {
    btn.addEventListener('click', () => {
      const dir = parseInt(btn.dataset.hscrollDir || '1', 10);
      const total = Math.max(1, hscrollCards.length);
      const nextIdx = Math.min(total - 1, Math.max(0, currentHscrollIdx + dir));
      currentHscrollIdx = nextIdx;
      const ratio = total > 1 ? nextIdx / (total - 1) : 0;
      if (window.innerWidth > 980 && hscrollSec && hscrollSec.dataset.hscrollReady === '1' && !reduceMotion) {
        const targetY = hscrollTop + ratio * hscrollSpan;
        window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
      } else if (hscrollViewport && hscrollCards[nextIdx]) {
        const card = hscrollCards[nextIdx];
        hscrollViewport.scrollTo({ left: card.offsetLeft - 20, behavior: reduceMotion ? 'auto' : 'smooth' });
        if (hscrollCounter) hscrollCounter.textContent = `0${nextIdx + 1} / 0${total}`;
        if (hscrollBar) hscrollBar.style.setProperty('--immersion-p', ((nextIdx + 1) / total).toFixed(3));
      }
    });
  });

  if (hscrollViewport && hscrollCards.length) {
    hscrollViewport.addEventListener('scroll', () => {
      if (window.innerWidth > 980 && !reduceMotion) return;
      const maxL = Math.max(1, hscrollViewport.scrollWidth - hscrollViewport.clientWidth);
      const p = Math.min(1, Math.max(0, hscrollViewport.scrollLeft / maxL));
      const idx = Math.min(hscrollCards.length - 1, Math.max(0, Math.round(p * (hscrollCards.length - 1))));
      currentHscrollIdx = idx;
      if (hscrollCounter) hscrollCounter.textContent = `0${idx + 1} / 0${hscrollCards.length}`;
      if (hscrollBar) hscrollBar.style.setProperty('--immersion-p', Math.max(0.25, (idx + 1) / hscrollCards.length).toFixed(3));
    }, { passive: true });
  }

  /* Pre-calculate SVG Journey Path Lookup Table (LUT) once outside scroll loop */
  const LUT_STEPS = 60;
  let journeyLen = 0;
  const journeyLUT = [];
  if (journeyDrawPath && typeof journeyDrawPath.getTotalLength === 'function') {
    try {
      journeyLen = journeyDrawPath.getTotalLength() || 680;
      journeyDrawPath.style.strokeDasharray = `${journeyLen.toFixed(1)}`;
      for (let i = 0; i <= LUT_STEPS; i++) {
        const pt = journeyDrawPath.getPointAtLength((i / LUT_STEPS) * journeyLen);
        journeyLUT.push({ dx: pt.x - 10, dy: pt.y - 34 });
      }
    } catch (_) {
      journeyLen = 0;
    }
  }

  let docMaxScroll = 1;
  let winH = window.innerHeight || 800;
  let scrubTop = 0;
  let scrubSpan = 420;

  /* Scroll-Pinned Steps Sequence (#how / #process) */
  const stepsPinSec = $('[data-steps-pin]');
  const stepsListEl = stepsPinSec ? $('.steps', stepsPinSec) : null;
  const pinStepEls = stepsPinSec ? $$('.step', stepsPinSec) : [];
  const pinStepTitles = pinStepEls.map(el => ($('h3', el) ? $('h3', el).textContent.trim() : ''));
  const stepsStatusText = stepsPinSec ? $('#stepsStatusText', stepsPinSec) : null;
  const stepsStatusSub = stepsPinSec ? $('#stepsStatusSub', stepsPinSec) : null;
  const stepsStatusPill = stepsPinSec ? $('.steps-status-pill', stepsPinSec) : null;
  let stepsPinTop = 0;
  let stepsPinSpan = 600;
  let lastStepsLineP = -1;
  let lastActiveStepIdx = -1;

  if (reduceMotion && pinStepEls.length) {
    pinStepEls.forEach(el => el.classList.add('is-colored'));
    if (stepsListEl) stepsListEl.style.setProperty('--steps-p', '1');
  } else if (stepsPinSec && pinStepEls.length > 1) {
    pinStepEls.forEach((el, idx) => {
      el.addEventListener('click', () => {
        const targetRatio = (idx / (pinStepEls.length - 1)) * 0.85;
        const targetScroll = stepsPinTop + targetRatio * stepsPinSpan;
        window.scrollTo({ top: Math.max(0, targetScroll), behavior: 'smooth' });
      });
    });
  }

  /* Measure layout in one read-only batch (never called inside scroll frame) */
  const measureLayout = () => {
    const y = window.scrollY;
    winH = window.innerHeight || 800;
    docMaxScroll = Math.max(1, document.documentElement.scrollHeight - winH);
    for (const s of spyItems) {
      const r = s.el.getBoundingClientRect();
      s.top = r.top + y;
      s.bottom = r.bottom + y;
    }
    if (scrubStage) {
      const r = scrubStage.getBoundingClientRect();
      scrubTop = r.top + y;
      scrubSpan = Math.max(260, r.height + winH * 0.42);
    }
    if (stepsPinSec) {
      const r = stepsPinSec.getBoundingClientRect();
      stepsPinTop = r.top + y;
      stepsPinSpan = Math.max(240, r.height - winH);
    }
    for (const item of parallaxItems) {
      const r = item.el.getBoundingClientRect();
      item.centerY = r.top + y + r.height * 0.5;
    }
    if (hscrollSec && hscrollTrack && hscrollViewport) {
      const r = hscrollSec.getBoundingClientRect();
      hscrollTop = r.top + y;
      hscrollSpan = Math.max(260, r.height - winH);
      hscrollMaxX = Math.max(0, hscrollTrack.scrollWidth - hscrollViewport.clientWidth + 48);
    }
    syncNavPillGlider();
  };

  let scrollRaf = 0;
  let headerScrolled = false;
  let activeSpy = null;
  let lastScrollP = -1;
  let lastScrubP = -1;
  let scrubCompleted = false;
  let fabCloseOnScroll = null;

  const scrollTick = () => {
    scrollRaf = 0;
    if (document.hidden) return;

    const y = window.scrollY;
    const nextHeaderScrolled = y > 20;

    /* 4A. Header Scrolled State */
    if (header && nextHeaderScrolled !== headerScrolled) {
      headerScrolled = nextHeaderScrolled;
      header.classList.toggle('scrolled', headerScrolled);
    }

    /* 4B. Navbar Scroll Progress Hairline */
    if (navProgress) {
      const sp = Math.min(1, Math.max(0, y / docMaxScroll));
      navProgress.classList.toggle('is-active', y > 8);
      if (Math.abs(sp - lastScrollP) > 0.002) {
        lastScrollP = sp;
        navProgress.style.setProperty('--scroll-p', sp.toFixed(3));
      }
    }

    /* 4C. Section Spy Navigation Highlight */
    if (spyItems.length) {
      let nextSpy = null;
      for (const s of spyItems) {
        if (s.top <= y + OFFSET + 90 && s.bottom > y + OFFSET) nextSpy = s;
      }
      if (nextSpy !== activeSpy) {
        activeSpy = nextSpy;
        spyItems.forEach(s => {
          const isCur = s === activeSpy;
          s.a.classList.toggle('current', isCur);
          if (isCur) s.a.setAttribute('aria-current', 'location');
          else s.a.removeAttribute('aria-current');
        });
        syncNavPillGlider();
      }
    }

    /* 4C-2. Subtle Viewport Parallax ([data-parallax]) */
    if (parallaxItems.length && !reduceMotion && window.innerWidth > 720) {
      const viewCenter = y + winH * 0.5;
      for (const item of parallaxItems) {
        const delta = viewCenter - item.centerY;
        if (Math.abs(delta) < winH * 1.15) {
          const py = Math.max(-24, Math.min(24, delta * item.speed));
          if (Math.abs(py - item.lastPy) > 0.4) {
            item.lastPy = py;
            item.el.style.setProperty('--py', `${py.toFixed(1)}px`);
            if (!item.el.classList.contains('img-scale-scroll') && item.el.tagName !== 'IMG') {
              item.el.style.transform = `translate3d(0, ${py.toFixed(1)}px, 0)`;
            }
          }
        }
      }
    }

    /* 4C-3. Horizontal Scroll Immersion Gallery (#immersion) */
    if (hscrollSec && hscrollTrack && hscrollCards.length && !reduceMotion && window.innerWidth > 980) {
      const rawHp = (y - hscrollTop) / hscrollSpan;
      const hp = Math.min(1, Math.max(0, rawHp));
      if (Math.abs(hp - lastHscrollP) > 0.002) {
        lastHscrollP = hp;
        const tx = -hp * hscrollMaxX;
        hscrollTrack.style.setProperty('--hscroll-x', `${tx.toFixed(1)}px`);
        if (hscrollBar) {
          hscrollBar.style.setProperty('--immersion-p', Math.max(0.25, hp).toFixed(3));
        }
        const idx = Math.min(hscrollCards.length - 1, Math.max(0, Math.round(hp * (hscrollCards.length - 1))));
        currentHscrollIdx = idx;
        if (hscrollCounter) {
          hscrollCounter.textContent = `0${idx + 1} / 0${hscrollCards.length}`;
        }
      }
    }

    /* 4D. Scroll-Choreographed Narrative Stage (#why Scrub Words + Journey SVG Curve) */
    if (scrubStage && !reduceMotion) {
      const startY = scrubTop - winH * 0.88;
      const rawP = (y - startY) / (scrubSpan * 0.72);
      let p = Math.min(1, Math.max(0, rawP));
      if (p >= 0.94) scrubCompleted = true;
      if (scrubCompleted) p = 1;
      if (Math.abs(p - lastScrubP) > 0.004) {
        lastScrubP = p;
        if (scrubWords.length) {
          const litCount = Math.round(p * scrubWords.length);
          for (let i = 0; i < scrubWords.length; i++) {
            scrubWords[i].classList.toggle('lit', i <= litCount);
          }
        }
        if (journeyDrawPath && journeyLen > 0) {
          const offset = journeyLen * (1 - p);
          journeyDrawPath.style.strokeDashoffset = `${offset.toFixed(1)}`;
        }
        if (journeyDot && journeyLUT.length) {
          const lutIdx = Math.min(LUT_STEPS, Math.max(0, Math.round(p * LUT_STEPS)));
          const pt = journeyLUT[lutIdx];
          journeyDot.style.transform = `translate3d(${pt.dx.toFixed(1)}px, ${pt.dy.toFixed(1)}px, 0)`;
        }
        if (journeyNodeEls.length === 3) {
          journeyNodeEls[0].classList.toggle('active', p >= 0.04);
          journeyNodeEls[1].classList.toggle('active', p >= 0.46);
          journeyNodeEls[2].classList.toggle('active', p >= 0.88);
        }
      }
    }

    /* 4E. Scroll-Pinned Step-by-Step Reveal & Color Sequence (#how / #process) */
    if (stepsPinSec && pinStepEls.length > 1 && !reduceMotion) {
      const n = pinStepEls.length;
      const rawPinP = (y - stepsPinTop) / stepsPinSpan;
      const pinP = Math.min(1, Math.max(0, rawPinP));
      const lineP = Math.min(1, Math.max(0, pinP / 0.85));

      if (stepsListEl && Math.abs(lineP - lastStepsLineP) > 0.002) {
        lastStepsLineP = lineP;
        stepsListEl.style.setProperty('--steps-p', lineP.toFixed(3));
      }

      const activeIdx = Math.min(n - 1, Math.max(0, Math.floor(lineP * (n - 0.06))));
      if (activeIdx !== lastActiveStepIdx) {
        lastActiveStepIdx = activeIdx;
        for (let i = 0; i < n; i++) {
          pinStepEls[i].classList.toggle('is-colored', i <= activeIdx);
          pinStepEls[i].classList.toggle('is-current', i === activeIdx);
        }
        if (stepsStatusText) {
          stepsStatusText.textContent = `Step ${activeIdx + 1} of ${n} · ${pinStepTitles[activeIdx] || ''}`;
        }
        if (stepsStatusSub) {
          stepsStatusSub.textContent = activeIdx === n - 1
            ? '✓ All steps revealed — keep scrolling'
            : `Scroll to reveal step ${activeIdx + 2} →`;
        }
        if (stepsStatusPill) {
          stepsStatusPill.classList.toggle('all-done', activeIdx === n - 1);
        }
      }
    }

    if (fabCloseOnScroll) fabCloseOnScroll();
  };

  function scheduleScrollTick() {
    if (!scrollRaf && !document.hidden) {
      scrollRaf = requestAnimationFrame(scrollTick);
    }
  }

  measureLayout();
  scheduleScrollTick();

  window.addEventListener('scroll', scheduleScrollTick, { passive: true });

  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      measureLayout();
      moveAllTabs();
      scheduleScrollTick();
    });
  }, { passive: true });

  window.addEventListener('load', () => {
    measureLayout();
    moveAllTabs();
    scheduleScrollTick();
  });

  /* ==========================================================================
     5. INTERACTIVE UI, 5-TONE PITCH LAB & AUDIO SAMPLER
     ========================================================================== */

  /* 5A. Smooth Hash Navigation */
  const targetY = el => {
    if (el.id === 'top') return 0;
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 96);
  };
  const goTo = (hash, smooth = true) => {
    const el = hash.length > 1 && document.getElementById(hash.slice(1));
    if (!el || el.matches('[data-panel]')) return false;
    window.scrollTo({ top: targetY(el), behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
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
  window.addEventListener('load', () => { fixHash(); setTimeout(fixHash, 300); });

  /* 5B. Mobile Menu */
  const burger = $('#burger');
  if (burger && navLinks) {
    const toggleMenu = open => {
      navLinks.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
    };
    burger.addEventListener('click', () => toggleMenu(!navLinks.classList.contains('open')));
    $$('a, button', navLinks).forEach(a => a.addEventListener('click', () => toggleMenu(false)));
  }

  /* 5C. Accordions (.lesson, .faq-item) */
  const accordion = (itemSel, groupSel) => {
    $$(itemSel).forEach(item => {
      const btn = $('button', item);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        const group = item.closest(groupSel);
        if (group) $$(itemSel, group).forEach(i => i.classList.remove('open'));
        item.classList.toggle('open', willOpen);
        setTimeout(measureLayout, 440);
      });
    });
  };
  accordion('.lesson', '.lessons');
  accordion('.faq-item', '.faq-list');

  /* 5D. Sliding Tabs (.tabs) */
  const groups = $$('.tabs').map(tabsEl => {
    const section = tabsEl.closest('section');
    const btns = $$('.tab', tabsEl), glider = $('.tab-glider', tabsEl);
    const move = () => {
      const b = $('.tab.active', tabsEl);
      if (!b || !glider) return;
      const w = b.offsetWidth;
      const x = b.offsetLeft - 5;
      glider.style.width = `${w}px`;
      glider.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    const pick = name => {
      btns.forEach(t => {
        const on = t.dataset.tab === name;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
      });
      $$('[data-panel]', section).forEach(p => {
        const isMatch = p.dataset.panel === name;
        p.classList.toggle('active', isMatch);
        if (isMatch) {
          $$('.reveal, .clip-reveal', p).forEach(markRevealed);
        }
      });
      move();
      setTimeout(measureLayout, 100);
    };
    btns.forEach(t => t.addEventListener('click', () => {
      pick(t.dataset.tab);
      if (section && section.id === 'levels') history.replaceState(null, '', '#' + t.dataset.tab);
    }));
    move();
    return { pick, move, names: btns.map(b => b.dataset.tab), section };
  });
  function moveAllTabs() {
    groups.forEach(g => g.move());
  }
  fontsReady.then(moveAllTabs);

  const openFromHash = () => {
    const name = location.hash.slice(1);
    const g = groups.find(grp => grp.section && grp.section.id === 'levels' && grp.names.includes(name));
    if (g) {
      g.pick(name);
      setTimeout(() => goTo('#levels', document.readyState === 'complete'), 60);
    }
  };
  openFromHash();
  window.addEventListener('hashchange', openFromHash);

  /* 5E. Physics-Interpolated 5-Tone Thai Pitch Wave Morpher (#toneLab) */
  const TONE_DATA = {
    mid:     { word: 'คา', title: 'Mid Tone · คา (khaa)',     sub: 'Steady level pitch',          pts: [6, 19, 46, 19, 86, 19] },
    low:     { word: 'ข่า', title: 'Low Tone · ข่า (khàa)',     sub: 'Drops low & stays grounded',  pts: [6, 14, 38, 28, 86, 30] },
    falling: { word: 'ค่า', title: 'Falling Tone · ค่า (khâa)', sub: 'Arcs high then drops',        pts: [6, 15, 34, 4,  86, 31] },
    high:    { word: 'ค้า', title: 'High Tone · ค้า (kháa)',    sub: 'Rises high & bright',         pts: [6, 24, 44, 10, 86, 6]  },
    rising:  { word: 'ขา', title: 'Rising Tone · ขา (khǎa)',   sub: 'Dips low then lifts crisp',   pts: [6, 22, 44, 34, 86, 7]  },
  };
  const fmtQuad = p => `M ${p[0].toFixed(1)} ${p[1].toFixed(1)} Q ${p[2].toFixed(1)} ${p[3].toFixed(1)} ${p[4].toFixed(1)} ${p[5].toFixed(1)}`;

  /* Shared Neural Audio Player (pre-generated Microsoft Neural MP3s, zero Siri/OS speechSynthesis) */
  const AUDIO_CACHE = Object.create(null);
  let activeAudio = null;
  let activeAudioStop = null;

  const stopSiteAudio = () => {
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.currentTime = 0; } catch (_) {}
      activeAudio = null;
    }
    if (activeAudioStop) {
      const fn = activeAudioStop;
      activeAudioStop = null;
      try { fn(); } catch (_) {}
    }
  };

  const getCachedAudio = url => {
    if (!AUDIO_CACHE[url]) {
      const a = new Audio(url);
      a.preload = 'auto';
      AUDIO_CACHE[url] = a;
    }
    return AUDIO_CACHE[url];
  };

  const playSiteAudio = (url, { onEnd } = {}) => {
    stopSiteAudio();
    const audio = getCachedAudio(url);
    activeAudio = audio;
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      audio.onended = null;
      audio.onerror = null;
      if (activeAudio === audio) activeAudio = null;
      if (activeAudioStop === done) activeAudioStop = null;
      if (onEnd) onEnd();
    };
    activeAudioStop = done;
    try { audio.currentTime = 0; } catch (_) {}
    audio.onended = done;
    audio.onerror = done;
    const p = audio.play();
    if (p && typeof p.catch === 'function') p.catch(done);
  };

  const toneLab = $('#toneLab');
  if (toneLab) {
    const tPath = $('#toneSvgPath'), tGhost = $('#toneSvgGhost'), tDot = $('#toneSvgDot'), tPulse = $('#toneSvgPulse');
    const tTitle = $('#toneTitle'), tSub = $('#toneSub');
    let curPts = [...TONE_DATA.mid.pts];
    let morphRaf = 0;

    const animateToneCurve = targetPts => {
      if (morphRaf) cancelAnimationFrame(morphRaf);
      if (tGhost) tGhost.setAttribute('d', fmtQuad(curPts));

      if (reduceMotion) {
        curPts = [...targetPts];
        if (tPath) tPath.setAttribute('d', fmtQuad(curPts));
        if (tDot) { tDot.setAttribute('cx', curPts[4]); tDot.setAttribute('cy', curPts[5]); }
        if (tPulse) { tPulse.setAttribute('cx', curPts[4]); tPulse.setAttribute('cy', curPts[5]); }
        return;
      }

      const startPts = [...curPts];
      const t0 = performance.now();
      const dur = 440;

      /* Under-damped spring interpolation */
      const springEase = t => 1 - Math.exp(-6.2 * t) * Math.cos(9.5 * t);

      const step = now => {
        const p = Math.min(1, (now - t0) / dur);
        const e = p === 1 ? 1 : springEase(p);
        for (let i = 0; i < 6; i++) {
          curPts[i] = startPts[i] + (targetPts[i] - startPts[i]) * e;
        }
        if (tPath) tPath.setAttribute('d', fmtQuad(curPts));
        if (tDot) {
          tDot.setAttribute('cx', curPts[4].toFixed(1));
          tDot.setAttribute('cy', curPts[5].toFixed(1));
        }
        if (tPulse) {
          tPulse.setAttribute('cx', curPts[4].toFixed(1));
          tPulse.setAttribute('cy', curPts[5].toFixed(1));
        }
        if (p < 1) {
          morphRaf = requestAnimationFrame(step);
        } else {
          morphRaf = 0;
        }
      };
      morphRaf = requestAnimationFrame(step);

      if (tPulse) {
        tPulse.classList.remove('ping');
        void tPulse.offsetWidth;
        tPulse.classList.add('ping');
      }
    };

    const TONE_AUDIO = {
      mid: 'assets/audio/tone-mid.mp3',
      low: 'assets/audio/tone-low.mp3',
      falling: 'assets/audio/tone-falling.mp3',
      high: 'assets/audio/tone-high.mp3',
      rising: 'assets/audio/tone-rising.mp3'
    };

    $$('[data-tone]', toneLab).forEach(btn => {
      const toneUrl = TONE_AUDIO[btn.dataset.tone];
      if (toneUrl) btn.addEventListener('pointerenter', () => getCachedAudio(toneUrl), { once: true });
      btn.addEventListener('click', () => {
        const cfg = TONE_DATA[btn.dataset.tone];
        if (!cfg) return;
        $$('[data-tone]', toneLab).forEach(b => b.classList.toggle('active', b === btn));
        animateToneCurve(cfg.pts);
        if (tTitle) tTitle.textContent = cfg.title;
        if (tSub) tSub.textContent = cfg.sub;
        if (toneUrl) playSiteAudio(toneUrl);
      });
    });
  }

  /* 5F. Interactive Thai Phrase Audio Sampler with Live Acoustic Equalizer */
  const PHRASE_AUDIO = {
    'สวัสดีครับ': { normal: 'assets/audio/phrase-sawasdee.mp3', slow: 'assets/audio/phrase-sawasdee-slow.mp3' },
    'ขอเมนูหน่อยครับ': { normal: 'assets/audio/phrase-menu.mp3', slow: 'assets/audio/phrase-menu-slow.mp3' },
    'เท่าไหร่ครับ': { normal: 'assets/audio/phrase-howmuch.mp3', slow: 'assets/audio/phrase-howmuch-slow.mp3' }
  };
  let speakTimer = 0;
  const clearSpeakingState = () => {
    if (speakTimer) { clearTimeout(speakTimer); speakTimer = 0; }
    $$('.phrase-card.is-speaking').forEach(c => c.classList.remove('is-speaking'));
    $$('.phrase-audio-btns .speaking-btn').forEach(b => b.classList.remove('speaking-btn'));
  };

  $$('[data-say]').forEach(btn => {
    const rate = parseFloat(btn.dataset.rate || '1');
    const entry = PHRASE_AUDIO[btn.dataset.say];
    const clipUrl = entry ? (rate < 0.85 ? entry.slow : entry.normal) : '';
    if (clipUrl) btn.addEventListener('pointerenter', () => getCachedAudio(clipUrl), { once: true });

    btn.addEventListener('click', () => {
      const card = btn.closest('.phrase-card') || btn.closest('.immersion-card');
      clearSpeakingState();
      if (card) card.classList.add('is-speaking');
      btn.classList.add('speaking-btn');
      const fallbackMs = rate < 0.85 ? 2600 : 1900;
      speakTimer = setTimeout(clearSpeakingState, fallbackMs);

      if (clipUrl) {
        playSiteAudio(clipUrl, { onEnd: clearSpeakingState });
      }
    });
  });

  /* 5F-2. Micro-Interaction Toggle Switch #1: Thai Polite Particle Switch (khráp <-> khâ) */
  const politeToggle = $('#politeToggle');
  if (politeToggle) {
    const lblMale = $('[data-polite-lbl="male"]');
    const lblFemale = $('[data-polite-lbl="female"]');
    let isFemale = false;
    const setPoliteMode = nextFemale => {
      if (nextFemale === isFemale) return;
      isFemale = nextFemale;
      politeToggle.setAttribute('aria-checked', String(isFemale));
      if (lblMale) lblMale.classList.toggle('is-on', !isFemale);
      if (lblFemale) lblFemale.classList.toggle('is-on', isFemale);
      $$('.phrase-card[data-th-m]').forEach(card => {
        const thEl = $('.phrase-th', card);
        const romEl = $('.phrase-rom', card);
        if (!thEl || !romEl) return;
        card.classList.add('is-switching');
        setTimeout(() => {
          thEl.textContent = isFemale ? card.dataset.thF : card.dataset.thM;
          romEl.textContent = isFemale ? card.dataset.romF : card.dataset.romM;
          card.classList.remove('is-switching');
        }, reduceMotion ? 0 : 160);
      });
    };
    politeToggle.addEventListener('click', () => setPoliteMode(!isFemale));
    if (lblMale) lblMale.addEventListener('click', () => setPoliteMode(false));
    if (lblFemale) lblFemale.addEventListener('click', () => setPoliteMode(true));
  }

  /* 5F-3. Micro-Interaction Toggle Switch #2: Unified Duration (60m / 30m) + Small $ + Scroll Discount Reveal */
  const priceToggle = $('#priceBreakdownToggle');
  const durationBtns = $$('[data-duration]');
  let activeDuration = '60';
  let isPerLesson = false;

  const formatPriceHtml = (str) => {
    const s = String(str || '');
    return s.startsWith('$') ? `<span class="cur">$</span>${s.slice(1)}` : s;
  };

  const syncPricingDisplay = (animate = true) => {
    const lblTotal = $('[data-price-mode-lbl="total"]');
    const lblPer = $('[data-price-mode-lbl="per"]');
    if (priceToggle) priceToggle.setAttribute('aria-checked', String(isPerLesson));
    if (lblTotal) lblTotal.classList.toggle('is-on', !isPerLesson);
    if (lblPer) lblPer.classList.toggle('is-on', isPerLesson);
    durationBtns.forEach(btn => {
      const isMatch = btn.dataset.duration === activeDuration;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });

    const bonusOn = Boolean(window.__speakoScholarActive);
    $$('.js-trial-or-single').forEach(card => {
      const lang = card.dataset.lang || 'thai';
      const tagEl = $('.js-card1-tag', card);
      const titleEl = $('.js-card1-title', card);
      const priceEl = $('.js-card1-price', card);
      const unitEl = $('.js-price-unit', card);
      const anchorEl = $('.js-card1-anchor', card);
      const pillEl = $('.js-card1-pill', card);
      const listEl = $('.js-card1-list', card);
      const ctaEl = $('.js-card1-cta', card);
      const starterPer = activeDuration === '30' ? (bonusOn ? '$9.33' : '$10.50') : (bonusOn ? '$16.56' : '$18.63');

      if (isPerLesson) {
        const singlePrice = activeDuration === '30' ? '$12' : '$20';
        const singleAnchor = activeDuration === '30' ? '$14' : '$24';
        if (tagEl) tagEl.textContent = 'Single Lesson · No Pack';
        if (titleEl) titleEl.textContent = `Pay-As-You-Go (${activeDuration}m)`;
        if (priceEl) priceEl.innerHTML = formatPriceHtml(singlePrice);
        if (unitEl) unitEl.textContent = `/ single ${activeDuration}m class`;
        if (anchorEl) { anchorEl.classList.remove('is-pending-anchor'); anchorEl.textContent = singleAnchor; }
        if (pillEl) { pillEl.textContent = `More than 8-pack (${starterPer}/ea)`; pillEl.classList.add('is-warn'); }
        if (listEl) {
          listEl.innerHTML = `
            <li>1 live 1-on-1 ${lang === 'english' ? 'English' : 'Thai'} session</li>
            <li>Costs more than 8-pack (${starterPer}/ea)</li>
            <li>Or start with $7 live trial</li>
          `;
        }
        if (ctaEl) {
          ctaEl.innerHTML = `Book Single (${singlePrice}) <i class="arr"></i>`;
          ctaEl.href = `/schedule/?mode=signup&course=${lang}&pkg=${lang}-single-${activeDuration}&tab=credits`;
        }
      } else {
        if (tagEl) tagEl.textContent = 'Test Your Fit';
        if (titleEl) titleEl.textContent = '1-on-1 Live Trial';
        if (priceEl) priceEl.innerHTML = formatPriceHtml('$7');
        if (unitEl) unitEl.textContent = '30 min · live';
        if (anchorEl) { anchorEl.classList.remove('is-pending-anchor'); anchorEl.textContent = '$10'; }
        if (pillEl) { pillEl.textContent = '100% Credited Back'; pillEl.classList.remove('is-warn'); }
        if (listEl) {
          listEl.innerHTML = `
            ${bonusOn ? '<li class="js-sp-trial-bullet"><strong style="color:#fde047;">Locks +1 Bonus Class ($20) for 7 days</strong></li>' : ''}
            <li>Live 1-on-1 on Google Meet</li>
            <li>Full $7 deducted from any package</li>
            <li>3 free AI warm-up lessons ($0)</li>
          `;
        }
        if (ctaEl) {
          ctaEl.innerHTML = `Book $7 Trial <i class="arr"></i>`;
          ctaEl.href = `/schedule/?mode=signup&course=${lang}&pkg=${lang}-trial&tab=book${bonusOn ? '&scholar_pass=1' : ''}`;
        }
      }
    });

    $$('[data-total-60], [data-price-total]').forEach(b => {
      if (b.classList.contains('js-card1-price')) return;
      const hasDur = b.hasAttribute('data-total-60');
      let nextVal = hasDur
        ? b.getAttribute(isPerLesson ? `data-per-${activeDuration}` : `data-total-${activeDuration}`)
        : b.getAttribute(isPerLesson ? 'data-price-per' : 'data-price-total');
      if (hasDur && isPerLesson && bonusOn) {
        const bonusPer = b.getAttribute(`data-bonus-per-${activeDuration}`);
        if (bonusPer) nextVal = bonusPer;
      }
      const card = b.closest('.price-card');
      const baseLessons = card && card.dataset.baseLessons ? parseInt(card.dataset.baseLessons, 10) : 0;
      const effLessons = baseLessons ? (bonusOn ? baseLessons + 1 : baseLessons) : 0;
      const unitEl = b.parentElement ? $('.js-price-unit, [data-unit-total]', b.parentElement) : null;
      let nextUnit = '';
      if (unitEl) {
        if (effLessons) {
          if (isPerLesson) {
            const tot = b.getAttribute(`data-total-${activeDuration}`) || '';
            nextUnit = `/ lesson (${tot} for ${effLessons})`;
          } else {
            nextUnit = `${effLessons}×${activeDuration} min`;
          }
        } else if (unitEl.hasAttribute('data-unit-60-total')) {
          nextUnit = unitEl.getAttribute(`data-unit-${activeDuration}-${isPerLesson ? 'per' : 'total'}`) || '';
        } else {
          nextUnit = unitEl.getAttribute(isPerLesson ? 'data-unit-per' : 'data-unit-total') || '';
        }
      }
      const anchorEl = card ? $('.js-price-anchor', card) : null;
      const saveEl = card ? $('.js-price-save', card) : null;
      const ctaEl = card ? $('a[data-href-60]', card) : null;
      const nextAnchor = anchorEl ? (anchorEl.getAttribute(`data-anchor-${activeDuration}`) || anchorEl.textContent) : '';
      const nextSave = saveEl
        ? (bonusOn ? (saveEl.getAttribute(`data-bonus-save-${activeDuration}`) || saveEl.getAttribute(`data-save-${activeDuration}`)) : saveEl.getAttribute(`data-save-${activeDuration}`)) || ''
        : '';
      const nextHref = ctaEl ? (ctaEl.getAttribute(`data-href-${activeDuration}`) || '') : '';
      if (ctaEl && nextHref) {
        ctaEl.href = bonusOn && !nextHref.includes('scholar_pass=') ? `${nextHref}&scholar_pass=1` : nextHref;
      }

      if (!animate || reduceMotion) {
        if (nextVal !== null && nextVal !== undefined) b.innerHTML = formatPriceHtml(nextVal);
        if (unitEl) unitEl.textContent = nextUnit;
        if (anchorEl && nextAnchor) anchorEl.textContent = nextAnchor;
        if (saveEl && nextSave) saveEl.textContent = nextSave;
        return;
      }
      b.classList.add('is-flipping');
      setTimeout(() => {
        if (nextVal !== null && nextVal !== undefined) b.innerHTML = formatPriceHtml(nextVal);
        if (unitEl) unitEl.textContent = nextUnit;
        if (anchorEl && nextAnchor) anchorEl.textContent = nextAnchor;
        if (saveEl && nextSave) saveEl.textContent = nextSave;
        b.classList.remove('is-flipping');
      }, 160);
    });
  };
  window.__speakoSyncPricingDisplay = syncPricingDisplay;

  if (priceToggle || durationBtns.length) {
    if (priceToggle) {
      const lblTotal = $('[data-price-mode-lbl="total"]');
      const lblPer = $('[data-price-mode-lbl="per"]');
      priceToggle.addEventListener('click', () => { isPerLesson = !isPerLesson; syncPricingDisplay(true); });
      if (lblTotal) lblTotal.addEventListener('click', () => { if (isPerLesson) { isPerLesson = false; syncPricingDisplay(true); } });
      if (lblPer) lblPer.addEventListener('click', () => { if (!isPerLesson) { isPerLesson = true; syncPricingDisplay(true); } });
    }
    durationBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const nextDur = btn.dataset.duration === '30' ? '30' : '60';
        if (nextDur !== activeDuration) {
          activeDuration = nextDur;
          syncPricingDisplay(true);
        }
      });
    });
  }

  /* Scroll-triggered Anchor-to-Discount Price Reveal */
  const pricingAnimSec = $('#pricing') || $('#course-pricing');
  if (pricingAnimSec && 'IntersectionObserver' in window && !reduceMotion) {
    let priceAnimPlayed = false;
    const priceObs = new IntersectionObserver((entries) => {
      if (priceAnimPlayed || !entries.some(e => e.isIntersecting)) return;
      priceAnimPlayed = true;
      priceObs.disconnect();

      const targets = $$('.js-anim-price', pricingAnimSec);
      targets.forEach((b) => {
        const fullVal = b.getAttribute(`data-full-${activeDuration}`) || b.getAttribute('data-full');
        if (!fullVal) return;
        b.innerHTML = formatPriceHtml(fullVal);
        const card = b.closest('.price-card');
        const anch = card ? $('.js-anim-anchor', card) : null;
        if (anch) {
          anch.classList.add('is-pending-anchor');
          anch.textContent = 'Full price';
        }
      });

      setTimeout(() => {
        targets.forEach((b) => {
          const discVal = b.getAttribute(`data-disc-${activeDuration}`) || b.getAttribute('data-disc');
          if (!discVal) return;
          b.innerHTML = formatPriceHtml(discVal);
          b.classList.remove('is-price-dropping');
          void b.offsetWidth;
          b.classList.add('is-price-dropping');
          const card = b.closest('.price-card');
          const anch = card ? $('.js-anim-anchor', card) : null;
          if (anch) {
            anch.classList.remove('is-pending-anchor');
            anch.textContent = anch.getAttribute(`data-anchor-${activeDuration}`) || anch.getAttribute('data-full-label') || '$10';
          }
        });
      }, 650);
    }, { threshold: 0.22 });
    priceObs.observe(pricingAnimSec);
  }

  /* 5G. Bilingual Coaching Style Preview */
  const introBtn = $('#introPreviewBtn'), introBox = $('#introPreviewBox');
  if (introBtn && introBox) {
    const introUrl = 'assets/audio/intro-bilingual.mp3';
    const playSvg = '<svg class="sp-ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,4 20,12 6,20" fill="currentColor" stroke="none"/></svg>';
    const stopSvg = '<svg class="sp-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none"/></svg>';
    introBtn.addEventListener('pointerenter', () => getCachedAudio(introUrl), { once: true });
    introBtn.addEventListener('click', () => {
      const opening = introBox.hidden;
      introBox.hidden = !opening;
      introBtn.innerHTML = opening ? `${stopSvg} Hide Bilingual Style` : `${playSvg} Hear Bilingual Style`;
      if (opening) {
        playSiteAudio(introUrl);
      } else {
        stopSiteAudio();
      }
    });
  }

  /* 5H. Unified Cross-Site Portal & Profile Settings Sync */
  (() => {
    const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const portalPageForRole = role => role === 'admin' ? `${SCHEDULE_BASE}/admin.html` : role === 'teacher' ? `${SCHEDULE_BASE}/teacher.html` : `${SCHEDULE_BASE}/student.html`;
    const firstName = u => ((u?.name || 'Account').split(' (')[0].split(' ')[0] || 'Account');
    const avatarSrcFor = u => {
      if (!u) return '';
      if (u.avatar_url) return u.avatar_url;
      if (u.role === 'admin' || u.role === 'teacher' || (u.name || '').toLowerCase().includes('kendrick')) {
        return `${SCHEDULE_BASE}/portrait.png`;
      }
      return '';
    };
    const avatarHtml = (u, cls = 'sp-acc-av') => {
      const src = avatarSrcFor(u);
      return src
        ? `<span class="${cls}"><img src="${esc(src)}" alt="${esc(u?.name || 'Profile')}"></span>`
        : `<span class="${cls}">${esc(u?.avatar || firstName(u).slice(0, 2).toUpperCase())}</span>`;
    };

    const showAccToast = msg => {
      document.querySelectorAll('.sp-acc-toast').forEach(el => el.remove());
      const t = document.createElement('div');
      t.className = 'sp-acc-toast';
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 3200);
    };

    let currentUser = null;
    try {
      const cached = localStorage.getItem('speako_user_cache');
      if (cached) currentUser = JSON.parse(cached);
    } catch (_) {}

    let activeMenu = null;
    const closeMenu = () => {
      if (activeMenu) {
        activeMenu.remove();
        activeMenu = null;
      }
    };
    document.addEventListener('click', e => {
      if (activeMenu && !e.target.closest('.sp-acc-menu') && !e.target.closest('.sp-acc-btn')) {
        closeMenu();
      }
    });

    const restoreSignInState = () => {
      closeMenu();
      $$('[data-sp-acc-injected]').forEach(el => {
        const a = document.createElement('a');
        a.className = el.dataset.origClass || 'btn btn-ghost btn-sm';
        a.href = el.dataset.origHref || `${SCHEDULE_BASE}/?mode=signin`;
        a.setAttribute('data-portal-link', '');
        a.textContent = 'Sign In';
        el.replaceWith(a);
      });
      $$('[data-sp-mobile-extra]').forEach(el => el.remove());
      $$('[data-portal-link]').forEach(link => {
        link.textContent = link.classList.contains('hero-signin-link') ? 'Sign in' : 'Sign In';
        link.href = `${SCHEDULE_BASE}/?mode=signin`;
      });
    };

    const doSignOut = async () => {
      closeMenu();
      const token = localStorage.getItem('speako_token');
      if (token) {
        try {
          await fetch(`${SCHEDULE_BASE}/api/logout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: '{}',
          });
        } catch (_) {}
      }
      localStorage.removeItem('speako_token');
      localStorage.removeItem('speako_user_cache');
      currentUser = null;
      restoreSignInState();
      showAccToast('Signed out.');
    };

    const cropAvatar = file => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const side = Math.min(img.width, img.height);
          const sx = Math.max(0, (img.width - side) / 2);
          const sy = Math.max(0, (img.height - side) / 2);
          const out = Math.min(256, side);
          const c = document.createElement('canvas');
          c.width = out;
          c.height = out;
          c.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, out, out);
          resolve(c.toDataURL('image/jpeg', 0.84));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    const openSettingsModal = () => {
      closeMenu();
      if (!currentUser) {
        window.location.href = `${SCHEDULE_BASE}/?mode=signin`;
        return;
      }
      document.querySelectorAll('.sp-acc-backdrop').forEach(el => el.remove());
      let stagedAvatar = undefined;

      const bd = document.createElement('div');
      bd.className = 'sp-acc-backdrop';
      bd.innerHTML = `
        <div class="sp-acc-modal" role="dialog" aria-modal="true" aria-label="Account Settings">
          <div class="sp-acc-modal-top">
            <span class="sp-acc-pill-tag">Account Settings &amp; Photo</span>
            <button type="button" class="btn btn-ghost btn-sm" id="sp-set-close">✕ Close</button>
          </div>
          <div class="sp-acc-photo-box">
            <div id="sp-set-av-prev">${avatarHtml(currentUser)}</div>
            <div style="flex:1;min-width:190px">
              <div style="font-weight:700;font-size:15.5px;color:var(--navy)">${esc(currentUser.name)}</div>
              <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">${esc(currentUser.email)} · ${esc(currentUser.role || 'student')}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <input type="file" id="sp-set-file" accept="image/png,image/jpeg,image/webp" hidden>
                <button type="button" class="btn btn-primary btn-sm" id="sp-set-pick">📷 Upload Photo</button>
                <button type="button" class="btn btn-ghost btn-sm" id="sp-set-clear">Remove</button>
              </div>
            </div>
          </div>
          <div class="sp-acc-grid">
            <div class="sp-acc-field"><label>Display Name</label><input id="sp-set-name" class="sp-acc-input" value="${esc(currentUser.name || '')}"></div>
            <div class="sp-acc-field"><label>Phone / LINE / WhatsApp</label><input id="sp-set-phone" class="sp-acc-input" value="${esc(currentUser.phone || '')}" placeholder="+66 ..."></div>
          </div>
          <div class="sp-acc-grid">
            <div class="sp-acc-field"><label>Timezone</label><input id="sp-set-tz" class="sp-acc-input" value="${esc(currentUser.timezone || 'Asia/Bangkok')}"></div>
            <div class="sp-acc-field"><label>Learning Goal</label><input id="sp-set-goal" class="sp-acc-input" value="${esc(currentUser.learning_goal || '')}" placeholder="Everyday Thai..."></div>
          </div>
          <div class="sp-acc-field" style="margin-bottom:14px">
            <label>Short Bio (shown on Speako Journal)</label>
            <textarea id="sp-set-bio" rows="2" class="sp-acc-input" placeholder="Introduce yourself to fellow Speako learners...">${esc(currentUser.bio || '')}</textarea>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
            <a href="${esc(portalPageForRole(currentUser.role))}" class="btn btn-ghost btn-sm">Open My Portal →</a>
            <button type="button" class="btn btn-primary btn-sm" id="sp-set-save">Save Changes</button>
          </div>
          <details style="padding:12px 14px;border-radius:14px;background:#f4f7fb">
            <summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--navy)">Change Password</summary>
            <div class="sp-acc-grid" style="margin-top:10px">
              <input id="sp-pw-cur" type="password" class="sp-acc-input" placeholder="Current password (blank if Google-only)">
              <input id="sp-pw-new" type="password" class="sp-acc-input" placeholder="New password (min 6 chars)">
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="sp-pw-btn">Update Password</button>
          </details>
        </div>
      `;
      document.body.appendChild(bd);

      const prevEl = $('#sp-set-av-prev', bd);
      const fileEl = $('#sp-set-file', bd);
      $('#sp-set-close', bd).onclick = () => bd.remove();
      bd.addEventListener('click', e => { if (e.target === bd) bd.remove(); });
      $('#sp-set-pick', bd).onclick = () => fileEl.click();
      fileEl.onchange = async () => {
        const f = fileEl.files?.[0];
        if (!f) return;
        try {
          stagedAvatar = await cropAvatar(f);
          prevEl.innerHTML = `<span class="sp-acc-av"><img src="${esc(stagedAvatar)}" alt="Preview"></span>`;
          showAccToast('Photo cropped & ready — click Save Changes.');
        } catch (err) {
          showAccToast(err.message || 'Could not process image.');
        }
      };
      $('#sp-set-clear', bd).onclick = () => {
        stagedAvatar = '';
        fileEl.value = '';
        prevEl.innerHTML = `<span class="sp-acc-av">${esc(currentUser.avatar || firstName(currentUser).slice(0, 2).toUpperCase())}</span>`;
      };
      $('#sp-set-save', bd).onclick = async () => {
        const name = ($('#sp-set-name', bd).value || '').trim();
        if (!name) return showAccToast('Please enter your display name.');
        const body = {
          name,
          phone: ($('#sp-set-phone', bd).value || '').trim(),
          timezone: ($('#sp-set-tz', bd).value || '').trim(),
          learning_goal: ($('#sp-set-goal', bd).value || '').trim(),
          bio: ($('#sp-set-bio', bd).value || '').trim(),
        };
        if (stagedAvatar !== undefined) body.avatar_url = stagedAvatar;
        const btn = $('#sp-set-save', bd);
        btn.disabled = true;
        try {
          const r = await fetch(`${SCHEDULE_BASE}/api/profile/update`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${localStorage.getItem('speako_token')}`,
            },
            body: JSON.stringify(body),
          });
          const data = await r.json();
          if (!r.ok) throw new Error(data.error || 'Could not save profile.');
          currentUser = data.user;
          try { localStorage.setItem('speako_user_cache', JSON.stringify(currentUser)); } catch (_) {}
          renderAccountUI(currentUser);
          bd.remove();
          showAccToast('Profile & photo synced across Speako.');
        } catch (err) {
          btn.disabled = false;
          showAccToast(err.message || 'Save failed.');
        }
      };
      $('#sp-pw-btn', bd).onclick = async () => {
        const current_password = $('#sp-pw-cur', bd).value || '';
        const new_password = $('#sp-pw-new', bd).value || '';
        if (new_password.length < 6) return showAccToast('New password must be at least 6 characters.');
        try {
          const r = await fetch(`${SCHEDULE_BASE}/api/profile/password`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${localStorage.getItem('speako_token')}`,
            },
            body: JSON.stringify({ current_password, new_password }),
          });
          const data = await r.json();
          if (!r.ok) throw new Error(data.error || 'Could not update password.');
          $('#sp-pw-cur', bd).value = '';
          $('#sp-pw-new', bd).value = '';
          showAccToast('Password updated.');
        } catch (err) {
          showAccToast(err.message || 'Could not update password.');
        }
      };
    };

    const toggleMenu = anchorBtn => {
      if (activeMenu) {
        closeMenu();
        return;
      }
      const u = currentUser || { name: 'My Account', email: '', role: 'student' };
      const menu = document.createElement('div');
      menu.className = 'sp-acc-menu';
      menu.innerHTML = `
        <div class="sp-acc-head">
          ${avatarHtml(u)}
          <div class="sp-acc-meta">
            <div class="sp-acc-name">${esc(u.name || 'Speako Account')}</div>
            <div class="sp-acc-email">${esc(u.email || '')}</div>
            <span class="sp-acc-role">${esc(u.role || 'student')}</span>
          </div>
        </div>
        <a class="sp-acc-item" href="${esc(portalPageForRole(u.role))}"><span><svg class="sp-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg> My Portal</span><span>→</span></a>
        <a class="sp-acc-item" href="/post/"><span><svg class="sp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg> Speako Journal</span><span>→</span></a>
        <button type="button" class="sp-acc-item" id="sp-acc-open-settings"><span><svg class="sp-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.09H21a2 2 0 1 1 0 4h-.09c-.65.07-1.16.49-1.51 1Z"/></svg> Account Settings &amp; Photo</span><span></span></button>
        <button type="button" class="sp-acc-item danger" id="sp-acc-logout"><span>Sign Out</span><span></span></button>
      `;
      document.body.appendChild(menu);
      const rect = anchorBtn.getBoundingClientRect();
      const left = Math.max(12, Math.min(window.innerWidth - 284, rect.right - 272));
      menu.style.left = `${left}px`;
      menu.style.top = `${Math.round(rect.bottom + 10)}px`;
      activeMenu = menu;
      $('#sp-acc-open-settings', menu).onclick = openSettingsModal;
      $('#sp-acc-logout', menu).onclick = doSignOut;
    };

    const renderAccountUI = u => {
      currentUser = u;
      $$('.nav-actions [data-portal-link], .nav-actions [data-sp-acc-injected]').forEach(el => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sp-acc-btn';
        btn.setAttribute('data-sp-acc-injected', '1');
        btn.dataset.origClass = el.dataset.origClass || el.className || 'btn btn-ghost btn-sm';
        btn.dataset.origHref = el.dataset.origHref || el.getAttribute('href') || `${SCHEDULE_BASE}/?mode=signin`;
        btn.innerHTML = `${avatarHtml(u)}<span>${esc(u ? firstName(u) : 'Account')}</span><span class="sp-acc-caret">▾</span>`;
        btn.onclick = () => toggleMenu(btn);
        el.replaceWith(btn);
      });

      $$('.nav-cta-mobile').forEach(wrap => {
        const portalLink = $('[data-portal-link]', wrap);
        if (portalLink) {
          portalLink.textContent = u ? `My Portal (${firstName(u)})` : 'My Portal';
          portalLink.href = u ? portalPageForRole(u.role) : `${SCHEDULE_BASE}/`;
        }
        $$('[data-sp-mobile-extra]', wrap).forEach(x => x.remove());
        const settingsBtn = document.createElement('button');
        settingsBtn.type = 'button';
        settingsBtn.className = 'btn btn-ghost';
        settingsBtn.setAttribute('data-sp-mobile-extra', '1');
        settingsBtn.textContent = 'Account Settings & Photo';
        settingsBtn.onclick = () => {
          const burger = $('#burger');
          if (burger?.getAttribute('aria-expanded') === 'true') burger.click();
          openSettingsModal();
        };
        const outBtn = document.createElement('button');
        outBtn.type = 'button';
        outBtn.className = 'btn btn-ghost';
        outBtn.setAttribute('data-sp-mobile-extra', '1');
        outBtn.textContent = 'Sign Out';
        outBtn.onclick = doSignOut;
        wrap.appendChild(settingsBtn);
        wrap.appendChild(outBtn);
      });

      $$('.hero-signin-link[data-portal-link]').forEach(link => {
        link.textContent = u ? `Open My Portal (${firstName(u)})` : 'My Portal';
        link.href = u ? portalPageForRole(u.role) : `${SCHEDULE_BASE}/`;
      });
    };

    const token = localStorage.getItem('speako_token');
    if (token) {
      renderAccountUI(currentUser);
      fetch(`${SCHEDULE_BASE}/api/me`, { headers: { 'Authorization': `Bearer ${token}` } })
        .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
        .then(data => {
          if (data?.user) {
            try { localStorage.setItem('speako_user_cache', JSON.stringify(data.user)); } catch (_) {}
            renderAccountUI(data.user);
          }
        })
        .catch(status => {
          if (status === 401) {
            localStorage.removeItem('speako_token');
            localStorage.removeItem('speako_user_cache');
            currentUser = null;
            restoreSignInState();
          }
        });
    }
  })();

  /* 5I. Web3Forms Quick Inquiry Fallback (#bookingForm) */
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
      const origBtnHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Sending...</span>';
      note.classList.remove('err'); note.textContent = 'Sending your message...';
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
      btn.innerHTML = origBtnHtml;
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
      thanks.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }); thanks.focus({ preventScroll: true });
      if (typeof window.speakoMascotReact === 'function') {
        window.speakoMascotReact('excited', 'เย้! ได้รับแล้วครับ! (Yêe!)', 'Got your request — Kendrick will reply soon!');
      }
      if (!live) window.open(mailHref, '_self');
    });
    $('#again').addEventListener('click', () => { form.reset(); thanks.hidden = true; body.hidden = false; if (date) date.min = new Date().toISOString().split('T')[0]; });
  }

  /* 5J. Floating Contact Menu (#fab) */
  const fab = $('#fab');
  if (fab) {
    const fb = $('.fab-main', fab), menu = $('.fab-menu', fab);
    let timer;
    let isOpen = false;
    const set = o => {
      clearTimeout(timer);
      if (o === isOpen) return;
      isOpen = o;
      fab.classList.toggle('open', o);
      fb.setAttribute('aria-expanded', String(o));
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(() => set(false), 220); };
    fb.addEventListener('mouseenter', () => { if (canHover.matches) set(true); });
    [fb, menu].forEach(el => {
      el.addEventListener('mouseleave', () => { if (canHover.matches) later(); });
      el.addEventListener('mouseenter', () => { if (canHover.matches) clearTimeout(timer); });
    });
    fb.addEventListener('click', () => set(canHover.matches ? true : !isOpen));
    fb.addEventListener('focus', () => { if (fb.matches(':focus-visible')) set(true); });
    document.addEventListener('click', e => { if (isOpen && !fab.contains(e.target)) set(false); });
    document.addEventListener('touchstart', e => { if (isOpen && !fab.contains(e.target)) set(false); }, { passive: true });
    window.addEventListener('keydown', e => { if (isOpen && e.key === 'Escape') set(false); });
    fabCloseOnScroll = () => {
      if (isOpen && !canHover.matches) set(false);
    };
  }

  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();

  /* 5J-2. Tooltip Fade, Magnetic Buttons, 3D Card Tilt & Custom Cursor Follower */
  (function initPrecisionInteractions() {
    /* A. Shared Floating Tooltip Fade ([data-tooltip]) */
    const tooltipTargets = $$('[data-tooltip]');
    if (tooltipTargets.length) {
      const tip = document.createElement('div');
      tip.className = 'speako-tooltip';
      tip.setAttribute('role', 'tooltip');
      tip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tip);
      let activeTipEl = null;

      const showTip = el => {
        const text = el.getAttribute('data-tooltip');
        if (!text) return;
        activeTipEl = el;
        tip.textContent = text;
        tip.setAttribute('aria-hidden', 'false');
        const r = el.getBoundingClientRect();
        const tw = tip.offsetWidth || 180;
        const th = tip.offsetHeight || 34;
        const tx = Math.max(10, Math.min(window.innerWidth - tw - 10, r.left + r.width * 0.5 - tw * 0.5));
        const ty = r.top > th + 18 ? r.top - th - 10 : r.bottom + 10;
        tip.style.setProperty('--tx', `${Math.round(tx)}px`);
        tip.style.setProperty('--ty', `${Math.round(ty)}px`);
        tip.classList.add('is-shown');
      };
      const hideTip = () => {
        if (!activeTipEl) return;
        activeTipEl = null;
        tip.classList.remove('is-shown');
        tip.setAttribute('aria-hidden', 'true');
      };

      tooltipTargets.forEach(el => {
        el.addEventListener('pointerenter', e => {
          if (e.pointerType === 'touch') return;
          showTip(el);
        });
        el.addEventListener('pointerleave', hideTip);
        el.addEventListener('focus', () => showTip(el));
        el.addEventListener('blur', hideTip);
      });
      window.addEventListener('scroll', hideTip, { passive: true });
    }

    if (reduceMotion || !canHover.matches) return;

    /* B. Selective Magnetic Buttons & Brand Mark ([data-magnetic]) */
    $$('[data-magnetic]').forEach(el => {
      let mRaf = 0;
      el.addEventListener('pointermove', e => {
        if (mRaf) cancelAnimationFrame(mRaf);
        mRaf = requestAnimationFrame(() => {
          const r = el.getBoundingClientRect();
          const dx = ((e.clientX - (r.left + r.width * 0.5)) / (r.width * 0.5)) * 5;
          const dy = ((e.clientY - (r.top + r.height * 0.5)) / (r.height * 0.5)) * 4;
          el.style.setProperty('--mx', `${dx.toFixed(1)}px`);
          el.style.setProperty('--my', `${dy.toFixed(1)}px`);
          if (el.classList.contains('brand')) {
            el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
          }
        });
      });
      el.addEventListener('pointerleave', () => {
        if (mRaf) cancelAnimationFrame(mRaf);
        el.style.setProperty('--mx', '0px');
        el.style.setProperty('--my', '0px');
        if (el.classList.contains('brand')) {
          el.style.transform = '';
        }
      });
    });

    /* C. 3D Card Tilt with Specular Glare ([data-tilt]) */
    $$('[data-tilt]').forEach(card => {
      if (!$('.tilt-glare', card)) {
        const glare = document.createElement('span');
        glare.className = 'tilt-glare';
        glare.setAttribute('aria-hidden', 'true');
        card.appendChild(glare);
      }
      let tRaf = 0;
      card.addEventListener('pointermove', e => {
        if (tRaf) cancelAnimationFrame(tRaf);
        tRaf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
          const py = Math.min(1, Math.max(0, (e.clientY - r.top) / Math.max(1, r.height)));
          const rx = ((0.5 - py) * 7.5).toFixed(2);
          const ry = ((px - 0.5) * 7.5).toFixed(2);
          card.classList.add('is-tilting');
          card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
          card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
          card.style.transform = `perspective(920px) translate3d(0, -5px, 0) rotateX(${rx}deg) rotateY(${ry}deg)`;
        });
      });
      card.addEventListener('pointerleave', () => {
        if (tRaf) cancelAnimationFrame(tRaf);
        card.classList.remove('is-tilting');
        card.style.transform = '';
      });
    });

  })();

  /* 5K. Floating Corner Mascot Buddy & Interactive Easter Eggs */
  (function initSiteMascot() {
    const BASE = '/schedule/mascot/cartoon/transparent/';
    const POSES = {
      happy: BASE + '01_very_happy.png',
      curious: BASE + '02_curious.png',
      excited: BASE + '03_excited.png',
      laughing: BASE + '04_laughing.png',
      surprised: BASE + '05_surprised.png',
      confused: BASE + '06_confused.png',
      thinking: BASE + '07_thinking.png',
      sad: BASE + '08_sad.png',
      angry: BASE + '10_angry.png',
      sleepy: BASE + '11_sleepy.png',
      embarrassed: BASE + '12_embarrassed.png',
      proud: BASE + '13_proud.png',
      shy: BASE + '14_shy.png',
      scared: BASE + '16_scared.png',
      bored: BASE + '17_bored.png',
      winking: BASE + '18_winking.png',
      determined: BASE + '19_determined.png',
      relaxed: BASE + '20_relaxed_calm.png',
      writing: BASE + '24_writing_pencil.png',
      picked_up: BASE + '36_picked_up.png',
    };
    const isEngPage = /english\.html$/i.test(location.pathname);
    const QUOTES = isEngPage
      ? [
          { pose: 'happy', th: 'Hi there! Ready to speak?', en: 'Tap me for a quick English tip!' },
          { pose: 'winking', th: 'Practice beats perfection!', en: 'Speak from minute one in 1-on-1 lessons.' },
          { pose: 'proud', th: 'You sound natural already!', en: 'Real conversations, zero textbook drills.' },
          { pose: 'writing', th: 'Free trial + bonus notes!', en: 'Book your 1st live session anytime.' },
          { pose: 'determined', th: 'Let’s boost your fluency!', en: 'Clear pronunciation & daily confidence.' },
        ]
      : [
          { pose: 'happy', th: 'สวัสดีครับ! (sà-wàt-dii khráp)', en: 'Tap me for a quick Thai tip!' },
          { pose: 'winking', th: 'ไม่เป็นไร (mâi bpen rai)', en: 'No worries — learn Thai at your pace!' },
          { pose: 'laughing', th: 'สนุกมาก! (sà-nùk mâak!)', en: 'Learning Thai should feel fun!' },
          { pose: 'proud', th: 'เก่งมาก! (gèng mâak!)', en: 'Your first free 1-on-1 trial is waiting!' },
          { pose: 'writing', th: 'จดไว้เลย! (jòt wái loei!)', en: 'Try the 5-tone lab right on this page!' },
          { pose: 'curious', th: 'พร้อมไหม? (phróm mǎi?)', en: 'Want to order Thai food like a local?' },
        ];
    const SECRETS = [
      { pose: 'surprised', th: 'อ๊ะ! เจอผมแล้ว! (á! joe phǒm láew!)', en: 'Whoa — you found the hidden Speako mascot!' },
      { pose: 'shy', th: 'แอบดูอยู่นะ (àep duu yùu ná)', en: 'Shh… secret study buddy cheering you on!' },
      { pose: 'confused', th: 'งงมั้ย? (ngong mái?)', en: 'Confused by Thai tones? Kendrick makes them click!' },
      { pose: 'scared', th: 'แฮ่! ตกใจไหม? (hâe! tòk-jai mǎi?)', en: 'Boo! Surprise vocab check!' },
      { pose: 'bored', th: 'เบื่อไหม? (bùea mǎi?)', en: 'Bored? Try saying "sà-baai dii mǎi?" out loud!' },
      { pose: 'laughing', th: '555 (hâa hâa hâa!)', en: 'Fun fact: "5" is "hâa" in Thai, so 555 = LOL!' },
    ];

    const escHtml = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const sparks = (x, y, n = 12) => {
      if (reduceMotion) return;
      const colors = ['#3F8A91', '#F48C3E', '#F7C948', '#0B2A5B'];
      for (let i = 0; i < n; i++) {
        const s = document.createElement('span');
        s.className = 'speako-spark';
        const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
        const d = 34 + Math.random() * 44;
        s.style.left = x + 'px';
        s.style.top = y + 'px';
        s.style.background = colors[i % colors.length];
        s.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px');
        s.style.setProperty('--dy', Math.round(Math.sin(a) * d - 16) + 'px');
        document.body.appendChild(s);
        setTimeout(() => s.remove(), 900);
      }
    };

    const buddy = document.createElement('div');
    buddy.className = 'speako-buddy';
    const hr = new Date().getHours();
    const initPose = hr >= 22 || hr < 6 ? 'sleepy' : 'happy';
    const poseKeys = Object.keys(POSES);
    buddy.innerHTML =
      '<button type="button" class="speako-buddy-btn" aria-label="Speako Mascot — tap for a tip, or hold and drag anywhere">' +
      poseKeys.map((k) => '<img src="' + POSES[k] + '" data-pose="' + k + '" class="' + (k === initPose ? 'on' : '') + '" alt="Speako mascot ' + k + '" draggable="false" loading="lazy">').join('') +
      '</button><div class="speako-buddy-bubble" aria-live="polite"><span>สวัสดีครับ!</span><small>Tap for a tip · Hold to drag</small></div>';
    document.body.appendChild(buddy);

    const btn = $('.speako-buddy-btn', buddy);
    const bubble = $('.speako-buddy-bubble', buddy);
    const imgs = $$('img', btn);
    let idx = 0, bubbleTimer = null, tapCount = 0, tapReset = null;
    let isPickedUp = false;

    const setMood = (pose, th, en) => {
      if (isPickedUp && pose !== 'picked_up') return;
      let hit = false;
      imgs.forEach((im) => {
        const on = im.dataset.pose === pose;
        if (on) hit = true;
        im.classList.toggle('on', on);
      });
      if (!hit && imgs[0]) imgs[0].classList.add('on');
      if (th || en) {
        bubble.innerHTML = '<span>' + escHtml(th) + '</span><small>' + escHtml(en) + '</small>';
        bubble.classList.add('show');
        clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(() => bubble.classList.remove('show'), 4800);
      }
    };

    window.speakoMascotReact = (pose, th, en) => {
      if (isPickedUp) return;
      const r = btn.getBoundingClientRect();
      sparks(r.left + r.width / 2, r.top + r.height / 2, 14);
      setMood(pose, th, en);
    };

    const cycle = (show) => {
      if (isPickedUp) return;
      if (show) {
        tapCount += 1;
        clearTimeout(tapReset);
        tapReset = setTimeout(() => { tapCount = 0; }, 3500);
        const r = btn.getBoundingClientRect();
        if (tapCount === 5) return setMood('embarrassed', 'เขินนะครับ! (khǒen ná khráp)', 'Hehe, stop poking me — you found my shy side!');
        if (tapCount === 8) return setMood('angry', 'พอแล้วน้า! (phɔɔ láew náa!)', 'Puffed cheeks! Okay, back to practicing!');
        if (tapCount >= 10) {
          tapCount = 0;
          sparks(r.left + r.width / 2, r.top + r.height / 2, 14);
          return setMood('laughing', '555 ยอมแล้วครับ! (yɔɔm láew!)', 'You win! Bonus Thai word: 555 = LOL!');
        }
      }
      const late = new Date().getHours() >= 22 || new Date().getHours() < 6;
      const pool = late
        ? QUOTES.concat([{ pose: 'sleepy', th: 'ดึกแล้วนะครับ (dùek láew ná khráp)', en: 'Late-night browsing? Rest up for class!' }])
        : QUOTES;
      idx = (idx + 1) % pool.length;
      const q = pool[idx];
      if (show) setMood(q.pose, q.th, q.en);
      else setMood(q.pose);
    };

    // Click-and-hold cat-like pickup + drag anywhere across the page
    const SCRUFF_X = 0.68, SCRUFF_Y = 0.16;
    let activePid = null, startX = 0, startY = 0, lastX = 0;
    let holdTimer = null, snapTimer = null, swingTimer = null, landTimer = null;
    let hasMoved = false, suppressClick = false, totalShake = 0;

    const clampPos = (left, top, w, h) => ({
      left: Math.max(6, Math.min(window.innerWidth - w - 6, left)),
      top: Math.max(6, Math.min(window.innerHeight - h - 6, top)),
    });

    const syncBubbleSide = (left, top, w) => {
      buddy.classList.toggle('bubble-left', left + w / 2 > window.innerWidth * 0.54);
      buddy.classList.toggle('bubble-below', top < 88);
    };

    const enterPickedUp = (cx, cy) => {
      if (isPickedUp) return;
      isPickedUp = true;
      hasMoved = true;
      suppressClick = true;
      totalShake = 0;
      clearTimeout(landTimer);
      btn.classList.remove('landing');

      const rect = buddy.getBoundingClientRect();
      buddy.style.bottom = 'auto';
      buddy.style.right = 'auto';
      buddy.style.left = rect.left + 'px';
      buddy.style.top = rect.top + 'px';

      buddy.classList.add('snapping', 'dragging');
      btn.classList.add('picked-up');
      btn.style.setProperty('--dangle-deg', '0deg');
      document.body.classList.add('speako-mascot-dragging');
      setMood('picked_up', 'อ๊ะ! จับผมขึ้นแล้ว!', 'Hanging like a kitten — drop me anywhere!');

      const pos = clampPos(cx - rect.width * SCRUFF_X, cy - rect.height * SCRUFF_Y, rect.width, rect.height);
      lastX = cx;
      requestAnimationFrame(() => {
        if (!isPickedUp) return;
        buddy.style.left = pos.left + 'px';
        buddy.style.top = pos.top + 'px';
        syncBubbleSide(pos.left, pos.top, rect.width);
      });
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => buddy.classList.remove('snapping'), 170);
    };

    btn.addEventListener('dragstart', (e) => e.preventDefault());

    btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      activePid = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      hasMoved = false;
      suppressClick = false;
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => enterPickedUp(startX, startY), 150);
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePid) return;
      if (!isPickedUp) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) {
          clearTimeout(holdTimer);
          enterPickedUp(e.clientX, e.clientY);
        }
        return;
      }
      buddy.classList.remove('snapping');
      const rect = buddy.getBoundingClientRect();
      const pos = clampPos(e.clientX - rect.width * SCRUFF_X, e.clientY - rect.height * SCRUFF_Y, rect.width, rect.height);
      const vx = e.clientX - lastX;
      lastX = e.clientX;
      totalShake += Math.abs(vx);

      buddy.style.left = pos.left + 'px';
      buddy.style.top = pos.top + 'px';
      syncBubbleSide(pos.left, pos.top, rect.width);

      const deg = reduceMotion ? 0 : Math.max(-20, Math.min(20, vx * 1.15));
      btn.style.setProperty('--dangle-deg', deg.toFixed(1) + 'deg');
      clearTimeout(swingTimer);
      swingTimer = setTimeout(() => {
        if (isPickedUp) btn.style.setProperty('--dangle-deg', '0deg');
      }, 95);
    });

    const releasePickup = (e) => {
      if (e.pointerId !== activePid) return;
      clearTimeout(holdTimer);
      clearTimeout(snapTimer);
      clearTimeout(swingTimer);
      const wasPicked = isPickedUp;
      isPickedUp = false;
      activePid = null;
      try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
      document.body.classList.remove('speako-mascot-dragging');
      buddy.classList.remove('dragging', 'snapping');
      btn.classList.remove('picked-up');
      btn.style.removeProperty('--dangle-deg');

      if (wasPicked) {
        const rect = buddy.getBoundingClientRect();
        const pos = clampPos(rect.left, rect.top, rect.width, rect.height);
        buddy.style.left = pos.left + 'px';
        buddy.style.top = pos.top + 'px';
        syncBubbleSide(pos.left, pos.top, rect.width);

        btn.classList.remove('landing');
        void btn.offsetWidth;
        btn.classList.add('landing');
        clearTimeout(landTimer);
        landTimer = setTimeout(() => btn.classList.remove('landing'), 450);

        if (totalShake > 280) {
          sparks(pos.left + rect.width / 2, pos.top + rect.height / 2, 12);
          setMood('surprised', 'มึนตึ้บเลย! (muen tûep loei!)', 'Whoa, gentle! That was a wild ride!');
        } else {
          setMood('happy', 'วางตรงนี้เลย! (waang trong níi loei!)', 'Cozy spot! Hold & drag me anywhere!');
        }
        setTimeout(() => { suppressClick = false; }, 160);
      } else if (!hasMoved) {
        suppressClick = true;
        cycle(true);
        setTimeout(() => { suppressClick = false; }, 160);
      }
    };

    window.addEventListener('pointerup', releasePickup);
    window.addEventListener('pointercancel', releasePickup);
    window.addEventListener('resize', () => {
      if (!buddy.style.left) return;
      const rect = buddy.getBoundingClientRect();
      const pos = clampPos(rect.left, rect.top, rect.width, rect.height);
      buddy.style.left = pos.left + 'px';
      buddy.style.top = pos.top + 'px';
      syncBubbleSide(pos.left, pos.top, rect.width);
    });

    btn.addEventListener('click', (e) => {
      if (suppressClick || isPickedUp || e.detail !== 0) return;
      cycle(true);
    });
    setTimeout(() => cycle(false), 3200);
    setInterval(() => { if (!document.hidden && !isPickedUp) cycle(false); }, 14000);

    // Right-edge Peek-a-Boo Easter Egg
    const peeker = document.createElement('button');
    peeker.type = 'button';
    peeker.className = 'speako-peeker';
    peeker.setAttribute('aria-label', 'Hidden Speako Mascot Easter Egg');
    peeker.innerHTML =
      '<span class="speako-peeker-tip"><span>อ๊ะ! เจอผมแล้ว!</span><small>You found the hidden mascot!</small></span>' +
      '<img src="' + POSES.shy + '" alt="Peeking Speako Mascot" loading="lazy">';
    document.body.appendChild(peeker);

    const pImg = $('img', peeker);
    const pTip = $('.speako-peeker-tip', peeker);
    let pIdx = 0, pHide = null, peeked = false;
    const showPeek = () => {
      if (peeker.classList.contains('found')) return;
      peeker.classList.add('peek');
      pImg.src = pIdx % 2 === 0 ? POSES.shy : POSES.curious;
    };
    window.addEventListener('scroll', () => {
      if (!peeked && window.scrollY > 360) { peeked = true; showPeek(); }
    }, { passive: true });
    setTimeout(showPeek, 16000);
    peeker.addEventListener('click', () => {
      const s = SECRETS[pIdx % SECRETS.length];
      pIdx += 1;
      pImg.src = POSES[s.pose] || POSES.surprised;
      pTip.innerHTML = '<span>' + escHtml(s.th) + '</span><small>' + escHtml(s.en) + '</small>';
      peeker.classList.add('found');
      const r = peeker.getBoundingClientRect();
      sparks(r.left + r.width - 34, r.top + r.height / 2, 12);
      clearTimeout(pHide);
      pHide = setTimeout(() => {
        peeker.classList.remove('found');
        pImg.src = POSES.shy;
      }, 4600);
    });

    // Navbar brand logo 5-click Easter egg
    const brand = $('.brand');
    if (brand) {
      let clicks = 0, t = null;
      brand.addEventListener('click', (e) => {
        clicks += 1;
        clearTimeout(t);
        t = setTimeout(() => { clicks = 0; }, 2200);
        if (clicks >= 5) {
          clicks = 0;
          const s = SECRETS[Math.floor(Math.random() * SECRETS.length)];
          sparks(e.clientX || 120, e.clientY || 44, 14);
          setMood(s.pose, s.th, s.en);
        }
      });
    }

    // Secret keyword Easter egg: type "speako" or "sawasdee" outside inputs
    let buf = '';
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      if (e.key.length !== 1) return;
      buf = (buf + e.key.toLowerCase()).slice(-12);
      if (buf.endsWith('speako') || buf.endsWith('sawasdee')) {
        buf = '';
        window.speakoMascotReact('excited', 'สวัสดีครับ! Secret Speako Club!', 'You unlocked the hidden Thai greeting Easter egg!');
      }
    });
  })();

  /* 6. Weekly Founding Learner / Scholar Pass (Lightning-Boom Gold VIP + Live D1 Quota) */
  (() => {
    const pricingSec = $('#pricing') || $('#course-pricing');
    if (!pricingSec) return;

    const SESSION_STORAGE_KEY = 'speako_launch_promo_key_v2';
    let sessionKey = '';
    try {
      sessionKey = localStorage.getItem(SESSION_STORAGE_KEY) || '';
      if (!sessionKey) {
        sessionKey = 'sp_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem(SESSION_STORAGE_KEY, sessionKey);
      }
    } catch (_) {
      sessionKey = 'sp_' + Math.random().toString(36).slice(2);
    }

    const spState = {
      status: 'waiting_scroll', // waiting_scroll | held | locked | redeemed | expired | released | sold_out
      remainingSec: 0,
      quotaRemaining: 5,
      quotaLimit: 5,
      modalOpen: false,
      claiming: false,
      hasBoomed: false,
      popupTriggeredThisVisit: false,
      bannerUnlocked: false,
    };

    function fmtTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    // Inject Banner container above price-grid-3 or price-grid-4
    let bannerHost = $('#scholarPricingBanner');
    if (!bannerHost) {
      bannerHost = document.createElement('div');
      bannerHost.id = 'scholarPricingBanner';
      const anchorTarget = $('.price-grid-3', pricingSec) || $('.price-grid-4', pricingSec);
      if (anchorTarget && anchorTarget.parentElement) {
        anchorTarget.parentElement.insertBefore(bannerHost, anchorTarget);
      }
    }

    // Inject Backdrop, Gold/Black Lightning-Boom Modal, and Top-Right Mini Pill
    const backdrop = document.createElement('div');
    backdrop.className = 'sp-backdrop';
    backdrop.id = 'spBackdrop';

    const modal = document.createElement('aside');
    modal.className = 'sp-modal';
    modal.id = 'spModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-labelledby', 'spModalTitle');
    modal.innerHTML = `
      <div class="sp-boom-flash" id="spBoomFlash"></div>

      <div class="sp-charge-stage" id="spChargeStage">
        <div class="sp-bolt-core" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>
        </div>
        <div style="font-size:15px;font-weight:800;color:#fde68a;letter-spacing:.02em;">Unlocking Launching Promotion...</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Checking live weekly spots</div>
        <div class="sp-charge-track"><div class="sp-charge-fill" id="spChargeFill"></div></div>
      </div>

      <div class="sp-ticket-stage" id="spTicketStage">
        <div class="sp-voucher-wrap">
          <div class="sp-voucher-left">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                <span class="sp-voucher-badge">🚀 <span id="spModalQuotaTxt">5 OF 5 SPOTS LEFT</span></span>
                <button type="button" id="spModalCloseBtn" aria-label="Minimize Gift Voucher" style="width:28px;height:28px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-size:13px;flex-shrink:0;">✕</button>
              </div>
              <div class="sp-voucher-kicker">Launching Gift Voucher</div>
              <h3 id="spModalTitle" style="margin:4px 0 6px;font-size:24px;font-weight:900;line-height:1.12;color:#fff;letter-spacing:-.02em;">
                FREE +1 Live Class
              </h3>
              <p style="margin:0;font-size:13px;color:#cbd5e1;line-height:1.42;">
                Lock with a <strong style="color:#fff;">$7 Trial</strong> or any 8/16-lesson pack before <strong style="color:#fbbf24;">00:00</strong>.
              </p>
            </div>
            <div>
              <button type="button" id="spApplyBtn" style="width:100%;padding:12px 18px;border-radius:999px;border:none;background:linear-gradient(135deg,#fde047 0%,#f59e0b 100%);color:#090d16;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 10px 26px -6px rgba(251,191,36,.65);">
                Redeem Gift Voucher →
              </button>
              <div style="text-align:center;margin-top:7px;">
                <button type="button" id="spReleaseBtn" style="background:none;border:none;color:#94a3b8;font-size:11.5px;text-decoration:underline;cursor:pointer;">
                  No thanks, release spot
                </button>
              </div>
            </div>
          </div>

          <div class="sp-voucher-stub">
            <span class="sp-stub-scallops" aria-hidden="true"></span>
            <div>
              <div class="sp-stub-val"><span class="cur">$</span>20</div>
              <div class="sp-stub-word">VALUE</div>
            </div>
            <div style="text-align:center;">
              <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#78350f;">Expires in</div>
              <div class="sp-stub-timer js-sp-cd">59:59</div>
              <div class="sp-stub-serial">SPEAKO-VIP-26</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const miniPill = document.createElement('button');
    miniPill.type = 'button';
    miniPill.className = 'sp-mini-pill';
    miniPill.id = 'spMiniPill';
    miniPill.innerHTML = `🚀 Launch Promo (+1 Free) · <span class="js-sp-cd" style="color:#fff;font-variant-numeric:tabular-nums;">59:59</span>`;

    document.body.appendChild(backdrop);
    document.body.appendChild(modal);
    document.body.appendChild(miniPill);

    function playBoomReveal() {
      const chargeStage = $('#spChargeStage', modal);
      const ticketStage = $('#spTicketStage', modal);
      const boomFlash = $('#spBoomFlash', modal);
      const chargeFill = $('#spChargeFill', modal);
      if (spState.hasBoomed || reduceMotion) {
        modal.classList.remove('is-charging');
        if (chargeStage) chargeStage.style.display = 'none';
        if (ticketStage) ticketStage.classList.add('revealed');
        return;
      }
      spState.hasBoomed = true;
      if (chargeStage) chargeStage.style.display = 'block';
      if (ticketStage) ticketStage.classList.remove('revealed');
      if (chargeFill) {
        chargeFill.style.animation = 'none';
        void chargeFill.offsetWidth;
        chargeFill.style.animation = '';
      }
      modal.classList.add('is-charging');

      setTimeout(() => {
        modal.classList.remove('is-charging');
        if (boomFlash) {
          boomFlash.classList.remove('boom');
          void boomFlash.offsetWidth;
          boomFlash.classList.add('boom');
        }
        if (chargeStage) chargeStage.style.display = 'none';
        if (ticketStage) ticketStage.classList.add('revealed');
      }, 650);
    }

    function renderPips() {
      let h = '<span style="display:inline-flex;gap:4px;margin-left:6px;vertical-align:middle;">';
      for (let i = 0; i < spState.quotaLimit; i++) {
        const open = i < spState.quotaRemaining;
        h += `<span style="width:8px;height:8px;border-radius:2px;background:${open ? '#fbbf24' : 'rgba(255,255,255,0.2)'};"></span>`;
      }
      return h + '</span>';
    }

    function syncPriceCards(active) {
      window.__speakoScholarActive = active;
      $$('.price-card', pricingSec).forEach((card) => {
        const isTrial = card.classList.contains('featured');
        const h3 = $('h3', card);
        const list = $('ul.check', card);
        const cta = $('a.btn', card);
        const base = card.dataset.baseLessons ? parseInt(card.dataset.baseLessons, 10) : 0;
        const lang = card.dataset.lang || 'Thai';

        if (cta && !cta.dataset.origText) cta.dataset.origText = cta.textContent;

        let pill = $('.sp-bonus-pill', card);
        if (active) {
          if (!pill && h3) {
            pill = document.createElement('div');
            pill.className = 'sp-bonus-pill';
            h3.insertAdjacentElement('afterend', pill);
          }
          if (isTrial) {
            if (pill) pill.textContent = '⚡ Locks +1 Free Class ($20 Value)';
            if (list && !$('.js-sp-trial-bullet', list)) {
              const li = document.createElement('li');
              li.className = 'js-sp-trial-bullet';
              li.innerHTML = '<strong style="color:#fde047;">Locks +1 Bonus Class ($20) for 7 days</strong>';
              list.insertBefore(li, list.firstChild);
            }
          } else if (base) {
            const countEl = $('.js-pkg-count', card);
            if (countEl) countEl.textContent = String(base + 1);
            const lessonLi = $('.js-lesson-bullet', card);
            if (lessonLi) lessonLi.innerHTML = `<strong>${base + 1} live 1-on-1 ${lang} lessons</strong> (${base} + 1 Free)`;
            if (pill) pill.textContent = `⚡ +1 Free Class (${base} → ${base + 1})`;
            if (cta && cta.dataset.origText) {
              cta.textContent = cta.dataset.origText.replace(`Choose `, `Claim `).replace(`(${base})`, `(${base}+1)`);
            }
          }
        } else {
          if (pill) pill.remove();
          const tb = $('.js-sp-trial-bullet', card);
          if (tb) tb.remove();
          if (base) {
            const countEl = $('.js-pkg-count', card);
            if (countEl) countEl.textContent = String(base);
            const lessonLi = $('.js-lesson-bullet', card);
            if (lessonLi) lessonLi.textContent = `${base} live 1-on-1 ${lang} lessons`;
          }
          if (cta && cta.dataset.origText && !isTrial) cta.textContent = cta.dataset.origText;
        }
      });
      if (typeof window.__speakoSyncPricingDisplay === 'function') {
        window.__speakoSyncPricingDisplay(false);
      }
    }

    function renderBanner(active) {
      if (!bannerHost) return;
      const urgent = active && spState.remainingSec <= 600;
      if (active) {
        bannerHost.innerHTML = `
          <div class="sp-banner ${urgent ? 'urgent' : ''}">
            <div style="max-width:640px;">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px;">
                <span style="padding:3px 10px;border-radius:999px;background:rgba(251,191,36,.18);border:1px solid rgba(251,191,36,.5);color:#fde047;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;">
                  ${urgent ? '⚡ Final 10 Mins' : '🚀 Launching Promotion Active'}
                </span>
                <span style="font-size:12.5px;font-weight:700;color:#fde68a;">
                  ${spState.quotaRemaining} of ${spState.quotaLimit} spots left ${renderPips()}
                </span>
              </div>
              <div style="font-size:17px;font-weight:800;color:#fff;">
                +1 Free 60-Min Live Class ($20 Value) Applied Below
              </div>
              <div style="font-size:13px;color:#cbd5e1;margin-top:2px;">
                Launching promotion discount — lock with the <strong>$7 Trial</strong> or any pack before <strong>00:00</strong>.
              </div>
            </div>
            <div style="padding:10px 16px;border-radius:14px;background:rgba(251,191,36,.12);border:1px solid rgba(251,191,36,.42);text-align:right;">
              <div style="font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:#fde68a;font-weight:700;">Spot Releases In</div>
              <div class="js-sp-cd" style="font-size:23px;font-weight:800;font-variant-numeric:tabular-nums;color:#fbbf24;">${fmtTime(spState.remainingSec)}</div>
            </div>
          </div>
        `;
      } else if (spState.status === 'expired' || spState.status === 'released') {
        bannerHost.innerHTML = `
          <div class="sp-banner expired">
            <div>
              <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#cbd5e1;color:#334155;font-size:11px;font-weight:800;text-transform:uppercase;margin-bottom:4px;">
                ${spState.status === 'released' ? 'Spot Released' : 'Pass Expired at 00:00'}
              </span>
              <div style="font-size:15.5px;font-weight:800;color:#1e293b;">Standard pricing shown below</div>
            </div>
            <div style="padding:8px 14px;border-radius:12px;background:#cbd5e1;text-align:right;">
              <div style="font-size:18px;font-weight:800;color:#334155;font-variant-numeric:tabular-nums;">00:00</div>
            </div>
          </div>
        `;
      } else {
        bannerHost.innerHTML = '';
      }
    }

    function syncScholarUI() {
      const active = spState.status === 'held' && spState.remainingSec > 0;
      const notifiedActive = active && spState.bannerUnlocked;
      const quotaTxt = $('#spModalQuotaTxt');
      if (quotaTxt) quotaTxt.textContent = `${spState.quotaRemaining} OF ${spState.quotaLimit} SPOTS LEFT THIS WEEK`;

      const shouldOpen = spState.modalOpen && active;
      const wasOpen = modal.classList.contains('open');
      modal.classList.toggle('open', shouldOpen);
      backdrop.classList.toggle('open', shouldOpen);
      miniPill.style.display = !spState.modalOpen && notifiedActive ? 'inline-flex' : 'none';
      if (shouldOpen && !wasOpen) playBoomReveal();

      $$('.js-sp-cd').forEach((el) => { el.textContent = fmtTime(spState.remainingSec); });
      renderBanner(notifiedActive);
      syncPriceCards(notifiedActive);
    }

    function applyServerPayload(data, openModalOnClaim = false) {
      if (!data) return;
      if (data.pool) {
        spState.quotaRemaining = Number(data.pool.remaining ?? 5);
        spState.quotaLimit = Number(data.pool.quota_limit ?? 5);
      }
      const p = data.pass;
      if (p && p.status === 'held' && p.hold_expires_at) {
        const diffSec = Math.floor((new Date(p.hold_expires_at).getTime() - Date.now()) / 1000);
        if (diffSec > 0) {
          spState.status = 'held';
          spState.remainingSec = diffSec;
          if (openModalOnClaim) spState.modalOpen = true;
        } else {
          spState.status = 'expired';
          spState.remainingSec = 0;
          spState.modalOpen = false;
        }
      } else if (p && (p.status === 'expired' || p.status === 'released')) {
        spState.status = p.status;
        spState.remainingSec = 0;
        spState.modalOpen = false;
      } else if (data.sold_out) {
        spState.status = 'sold_out';
        spState.remainingSec = 0;
        spState.modalOpen = false;
      }
      syncScholarUI();
    }

    async function fetchStatus() {
      try {
        const res = await fetch(`/api/scholar-pass/status?session_key=${encodeURIComponent(sessionKey)}`);
        if (!res.ok) return;
        const data = await res.json();
        applyServerPayload(data, false);
      } catch (_) {}
    }

    async function claimOnScroll() {
      if (spState.claiming || spState.status !== 'waiting_scroll') return;
      spState.claiming = true;
      try {
        const res = await fetch('/api/scholar-pass/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_key: sessionKey }),
        });
        if (res.ok) {
          const data = await res.json();
          applyServerPayload(data, true);
        }
      } catch (_) {
      } finally {
        spState.claiming = false;
      }
    }

    function acknowledgeVoucherModal(scrollToPricing = false) {
      spState.modalOpen = false;
      spState.bannerUnlocked = true;
      syncScholarUI();
      if (scrollToPricing) {
        pricingSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    backdrop.addEventListener('click', () => acknowledgeVoucherModal(false));
    $('#spModalCloseBtn')?.addEventListener('click', () => acknowledgeVoucherModal(false));
    miniPill.addEventListener('click', () => { spState.modalOpen = true; syncScholarUI(); });
    $('#spApplyBtn')?.addEventListener('click', () => acknowledgeVoucherModal(true));
    $('#spReleaseBtn')?.addEventListener('click', async () => {
      spState.modalOpen = false;
      spState.status = 'released';
      spState.remainingSec = 0;
      syncScholarUI();
      try {
        const res = await fetch('/api/scholar-pass/release', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_key: sessionKey }),
        });
        if (res.ok) applyServerPayload(await res.json(), false);
      } catch (_) {}
      pricingSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Pop up in the center 5 seconds after user is at the pricing section!
    let pricingStayTimer = null;
    function triggerCenterVoucherOnPricing() {
      if (spState.popupTriggeredThisVisit) return;
      spState.popupTriggeredThisVisit = true;
      if (spState.status === 'waiting_scroll') {
        claimOnScroll();
      } else if (spState.status === 'held' && spState.remainingSec > 0) {
        spState.modalOpen = true;
        syncScholarUI();
      }
    }
    if ('IntersectionObserver' in window) {
      const spObs = new IntersectionObserver((entries) => {
        if (spState.popupTriggeredThisVisit) return;
        const canTrigger = spState.status === 'waiting_scroll' || (spState.status === 'held' && spState.remainingSec > 0);
        if (!canTrigger) return;
        const visible = entries.some(e => e.isIntersecting);
        if (visible && !pricingStayTimer) {
          pricingStayTimer = setTimeout(() => {
            pricingStayTimer = null;
            triggerCenterVoucherOnPricing();
          }, 5000);
        } else if (!visible && pricingStayTimer) {
          clearTimeout(pricingStayTimer);
          pricingStayTimer = null;
        }
      }, { threshold: 0.15 });
      spObs.observe(pricingSec);
    } else {
      setTimeout(triggerCenterVoucherOnPricing, 5000);
    }

    setInterval(() => {
      if (spState.status === 'held' && spState.remainingSec > 0) {
        spState.remainingSec--;
        if (spState.remainingSec <= 0) {
          spState.status = 'expired';
          spState.modalOpen = false;
          spState.quotaRemaining = Math.min(spState.quotaLimit, spState.quotaRemaining + 1);
          syncScholarUI();
          return;
        }
        $$('.js-sp-cd').forEach((el) => { el.textContent = fmtTime(spState.remainingSec); });
      }
    }, 1000);

    fetchStatus();
  })();
})();

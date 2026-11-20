(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmallScreen = () => window.innerWidth <= 768;
  const WA = '66808480032', MAIL = 'speako.learn@outlook.com';
  const SCHEDULE_BASE = '/schedule';

  document.documentElement.classList.add('js');

  /* ==========================================================================
     1. STATIC BACKGROUND & DISPLAY (No Particles, No Canvas, No Fade-In)
     ========================================================================== */

  let bg = $('.bg-motion');
  if (!bg) {
    bg = document.createElement('div');
    bg.className = 'bg-motion';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<div class="bg-grid"></div>';
    document.body.prepend(bg);
  }
  const wakeCanvas = () => {};

  /* Static display: no scroll-reveal or block fade-in animations */
  const heroRoot = $('.hero') || $('.page-hero');
  const activateWillChange = () => {};
  $$('[data-count]').forEach(el => {
    el.textContent = (+el.dataset.count) + (el.dataset.suffix || '');
  });
  const fontsReady = (document.fonts && document.fonts.ready)
    ? Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 300))])
    : Promise.resolve();

  /* ==========================================================================
     2. TIMERS & LOOPS (Paused on document.hidden + DOM Writes Only on Change)
     ========================================================================== */

  const visibilityCallbacks = new Set();
  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    visibilityCallbacks.forEach(fn => fn(hidden));
  });

  /* 2A. Live Bangkok Clock (#bkkClock) */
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
      const next = `BKK ${fmt.format(new Date())}`;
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

  /* 2B. Hero Slot Rotator (#heroSlot) — Opacity/Transform Only, 3.5s Interval */
  const heroSlot = $('#heroSlot');
  if (heroSlot && !reduceMotion) {
    const items = $$('.hero-slot-item', heroSlot);
    if (items.length > 1) {
      let idx = 0;
      let slotTimer = 0;
      let exitTimer = 0;
      let heroVisible = true;

      const stepSlot = () => {
        if (document.hidden || !heroVisible) return;
        const cur = items[idx];
        const nextIdx = (idx + 1) % items.length;
        const nxt = items[nextIdx];
        activateWillChange(cur, 'transform, opacity', 550);
        activateWillChange(nxt, 'transform, opacity', 550);
        cur.classList.remove('active');
        cur.classList.add('exit');
        if (exitTimer) clearTimeout(exitTimer);
        exitTimer = setTimeout(() => cur.classList.remove('exit'), 520);
        nxt.classList.add('active');
        idx = nextIdx;
      };
      const syncSlotLoop = () => {
        if (slotTimer) { clearInterval(slotTimer); slotTimer = 0; }
        if (!document.hidden && heroVisible) {
          slotTimer = setInterval(stepSlot, 3500);
        }
      };

      if ('IntersectionObserver' in window && heroRoot) {
        const heroIo = new IntersectionObserver(entries => {
          heroVisible = entries[0] ? entries[0].isIntersecting : true;
          syncSlotLoop();
        }, { threshold: 0 });
        heroIo.observe(heroRoot);
      } else {
        syncSlotLoop();
      }
      visibilityCallbacks.add(() => syncSlotLoop());
    }
  }

  /* 2C. Weekly Trial Batch Countdown (Synced + Dirty-Checked DOM Updates) */
  const cdDays = $$('[data-cd="days"]'), cdHours = $$('[data-cd="hours"]'), cdMins = $$('[data-cd="mins"]'), cdSecs = $$('[data-cd="secs"]');
  const inlineCountdowns = $$('.js-weekly-countdown, #weeklyTimer');
  if (cdDays.length || inlineCountdowns.length) {
    let cdTimer = 0;
    let prevD = '', prevH = '', prevM = '', prevS = '', prevInline = '';
    const pad = n => String(n).padStart(2, '0');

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
      if (s !== prevS) { prevS = s; cdSecs.forEach(el => { el.textContent = s; }); }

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
     3. UNIFIED PASSIVE SCROLL COORDINATOR (Single Listener + rAF)
     ========================================================================== */

  const header = $('#header');
  const navLinks = $('#navLinks');

  const OFFSET = 110;
  const norm = p => p.replace(/index\.html$/, '').replace(/\/$/, '');
  const spyItems = $$('#navLinks a:not(.btn)').map(a => {
    const sel = a.dataset.spy || (new URL(a.href, location.href).hash);
    const same = a.dataset.spy || norm(new URL(a.href, location.href).pathname) === norm(location.pathname);
    const el = sel && same ? document.querySelector(sel) : null;
    return el ? { a, el, top: 0, bottom: 0 } : null;
  }).filter(Boolean);

  /* Measure layout in one read-only batch (never called inside scroll frame) */
  const measureLayout = () => {
    const y = window.scrollY;
    for (const s of spyItems) {
      const r = s.el.getBoundingClientRect();
      s.top = r.top + y;
      s.bottom = r.bottom + y;
    }
  };

  let scrollRaf = 0;
  let headerScrolled = false;
  let activeSpy = null;
  let fabCloseOnScroll = null;

  const scrollTick = () => {
    scrollRaf = 0;
    if (document.hidden) return;

    /* --- READ PHASE --- */
    const y = window.scrollY;
    const nextHeaderScrolled = y > 20;

    let nextSpy = null;
    if (spyItems.length) {
      for (const s of spyItems) {
        if (s.top <= y + OFFSET + 90 && s.bottom > y + OFFSET) nextSpy = s;
      }
    }

    /* --- WRITE PHASE --- */
    if (header && nextHeaderScrolled !== headerScrolled) {
      headerScrolled = nextHeaderScrolled;
      header.classList.toggle('scrolled', headerScrolled);
    }

    if (spyItems.length && nextSpy !== activeSpy) {
      activeSpy = nextSpy;
      spyItems.forEach(s => {
        const isCur = s === activeSpy;
        s.a.classList.toggle('current', isCur);
        if (isCur) s.a.setAttribute('aria-current', 'location');
        else s.a.removeAttribute('aria-current');
      });
    }

    if (fabCloseOnScroll) fabCloseOnScroll();
  };

  function scheduleScrollTick() {
    wakeCanvas();
    if (!scrollRaf && !document.hidden) {
      scrollRaf = requestAnimationFrame(scrollTick);
    }
  }

  measureLayout();
  scheduleScrollTick();

  /* Single passive scroll listener for the entire page */
  window.addEventListener('scroll', scheduleScrollTick, { passive: true });

  /* Debounced resize listener */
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
     4. INTERACTIVE UI & BUSINESS LOGIC
     ========================================================================== */

  /* 4A. Smooth Hash Navigation */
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

  /* 4B. Mobile Menu */
  const burger = $('#burger');
  if (burger && navLinks) {
    const toggleMenu = open => {
      navLinks.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
    };
    burger.addEventListener('click', () => toggleMenu(!navLinks.classList.contains('open')));
    $$('a, button', navLinks).forEach(a => a.addEventListener('click', () => toggleMenu(false)));
  }

  /* 4C. Accordions (.lesson, .faq-item) */
  const accordion = (itemSel, groupSel) => {
    $$(itemSel).forEach(item => {
      const btn = $('button', item);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        const group = item.closest(groupSel);
        if (group) $$(itemSel, group).forEach(i => i.classList.remove('open'));
        item.classList.toggle('open', willOpen);
      });
    });
  };
  accordion('.lesson', '.lessons');
  accordion('.faq-item', '.faq-list');

  /* 4D. Sliding Tabs (.tabs) */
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
      });
      move();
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

  /* 4E. Interactive 5-Tone Thai Pitch Wave Shifter (#toneLab) */
  const TONE_DATA = {
    mid: { word: 'คา', title: 'Mid Tone · คา (khaa)', sub: 'Steady level pitch', d: 'M 6 19 Q 46 19 86 19', cy: 19 },
    low: { word: 'ข่า', title: 'Low Tone · ข่า (khàa)', sub: 'Drops low & stays grounded', d: 'M 6 14 Q 38 28 86 30', cy: 30 },
    falling: { word: 'ค่า', title: 'Falling Tone · ค่า (khâa)', sub: 'Rises slightly then falls', d: 'M 6 15 Q 34 4 86 31', cy: 31 },
    high: { word: 'ค้า', title: 'High Tone · ค้า (kháa)', sub: 'Rises high & crisp', d: 'M 6 24 Q 44 10 86 6', cy: 6 },
    rising: { word: 'ขา', title: 'Rising Tone · ขา (khǎa)', sub: 'Dips low then lifts up', d: 'M 6 22 Q 44 34 86 7', cy: 7 },
  };
  const toneLab = $('#toneLab');
  if (toneLab) {
    const tPath = $('#toneSvgPath'), tDot = $('#toneSvgDot'), tTitle = $('#toneTitle'), tSub = $('#toneSub');
    $$('[data-tone]', toneLab).forEach(btn => {
      btn.addEventListener('click', () => {
        const cfg = TONE_DATA[btn.dataset.tone];
        if (!cfg) return;
        $$('[data-tone]', toneLab).forEach(b => b.classList.toggle('active', b === btn));
        if (tPath) {
          tPath.setAttribute('d', cfg.d);
          if (!reduceMotion) {
            tPath.style.opacity = '0.45';
            tPath.style.transform = 'scaleY(0.92)';
            requestAnimationFrame(() => {
              tPath.style.opacity = '1';
              tPath.style.transform = 'scaleY(1)';
            });
          }
        }
        /* Animate dot via CSS transform instead of SVG cy attribute */
        if (tDot) {
          const dy = cfg.cy - 19;
          tDot.style.transform = `translate3d(0, ${dy}px, 0)`;
        }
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

  /* 4F. Interactive Thai Phrase Audio Sampler */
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

  /* 4G. Bilingual Coaching Style Preview */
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

  /* 4H. Portal Sign-In State Sync */
  if (localStorage.getItem('speako_token')) {
    $$('[data-portal-link]').forEach(link => {
      link.textContent = 'My Portal';
      link.href = `${SCHEDULE_BASE}/`;
    });
  }

  /* 4I. Web3Forms Quick Inquiry Fallback (#bookingForm) */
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
      thanks.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }); thanks.focus({ preventScroll: true });
      if (!live) window.open(mailHref, '_self');
    });
    $('#again').addEventListener('click', () => { form.reset(); thanks.hidden = true; body.hidden = false; if (date) date.min = new Date().toISOString().split('T')[0]; });
  }

  /* 4J. Floating Contact Menu (#fab) */
  const fab = $('#fab');
  if (fab) {
    const fb = $('.fab-main', fab), menu = $('.fab-menu', fab);
    const canHover = matchMedia('(hover:hover) and (pointer:fine)');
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
    /* Hook into unified scroll coordinator instead of adding a separate scroll listener */
    fabCloseOnScroll = () => {
      if (isOpen && !canHover.matches) set(false);
    };
  }

  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();
})();

(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA = '66808480032', MAIL = 'speako.learn@outlook.com';

  /* Headline: wrap each line's content so it can slide up */
  $$('.split-title .line').forEach(l => { l.innerHTML = `<span>${l.innerHTML}</span>`; });

  /* Scroll reveal + counters */
  const countUp = el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1400;
    const tick = t => {
      const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e) + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    reduce ? (el.textContent = end + suf) : requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      $$('[data-count]', en.target).forEach(countUp);
      if (en.target.matches('[data-count]')) countUp(en.target);
      io.unobserve(en.target);
    });
  }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .reveal-left, .split-title, .tag').forEach(el => io.observe(el));
  setTimeout(() => $$('.reveal:not(.in), .reveal-left:not(.in)').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
  }), 1500);

  /* Header: hide on scroll down, show on scroll up (stays visible while jumping to a section) */
  const header = $('#header'), navLinks = $('#navLinks'); let lastY = 0, lockUntil = 0;
  addEventListener('scroll', () => {
    const y = scrollY, locked = Date.now() < lockUntil;
    header.classList.toggle('scrolled', y > 20);
    header.classList.toggle('hide', !locked && y > lastY && y > 300 && !navLinks.classList.contains('open'));
    lastY = y;
  }, { passive: true });

  /* Precise in-page navigation: land with the section's content 120px below the top,
     just under the floating nav, regardless of the section's own padding */
  const OFFSET = 120;
  const norm = p => p.replace(/index\.html$/, '').replace(/\/$/, '');
  const targetY = el => {
    if (el.id === 'top') return 0;
    const pad = parseFloat(getComputedStyle(el).paddingTop) || 0;
    return Math.max(0, el.getBoundingClientRect().top + scrollY + pad - OFFSET);
  };
  const goTo = (hash, smooth = true) => {
    const el = hash.length > 1 && document.getElementById(hash.slice(1));
    if (!el || el.matches('[data-panel]')) return false;
    lockUntil = Date.now() + 2200;
    header.classList.remove('hide');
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
  // Correct the browser's native jump when a page opens with #section
  const fixHash = () => { if (location.hash) goTo(location.hash, false); };
  addEventListener('load', () => { fixHash(); setTimeout(fixHash, 350); });

  /* Scroll-spy: highlight the nav link of the section being read */
  const spy = $$('#navLinks a:not(.btn)').map(a => {
    const sel = a.dataset.spy || (new URL(a.href, location.href).hash);
    const same = a.dataset.spy || norm(new URL(a.href, location.href).pathname) === norm(location.pathname);
    const el = sel && same ? document.querySelector(sel) : null;
    return el ? { a, el } : null;
  }).filter(Boolean);
  if (spy.length) {
    const update = () => {
      let cur = null;
      spy.forEach(s => {
        const r = s.el.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(s.el).paddingTop) || 0;
        if (r.top + pad <= OFFSET + 90 && r.bottom > OFFSET) cur = s;
      });
      spy.forEach(s => { s.a.classList.toggle('current', s === cur); if (s === cur) s.a.setAttribute('aria-current', 'location'); else s.a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', update, { passive: true }); addEventListener('load', update); update();
  }

  /* Mobile menu */
  const burger = $('#burger');
  const toggleMenu = open => { navLinks.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
  burger.addEventListener('click', () => toggleMenu(!navLinks.classList.contains('open')));
  $$('a', navLinks).forEach(a => a.addEventListener('click', () => toggleMenu(false)));

  /* Hero floating cards: mouse parallax */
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

  /* Accordions (lessons + FAQ): one open at a time per group */
  const accordion = (itemSel, groupSel) => {
    $$(itemSel).forEach(item => {
      $('button', item).addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        $$(itemSel, item.closest(groupSel)).forEach(i => i.classList.remove('open'));
        item.classList.toggle('open', willOpen);
      });
    });
  };
  accordion('.lesson', '.lessons');
  accordion('.faq-item', '.faq-list');

  /* Tabs with sliding glider. Works for several tab groups on a page */
  const groups = $$('.tabs').map(tabsEl => {
    const section = tabsEl.closest('section');
    const btns = $$('.tab', tabsEl), glider = $('.tab-glider', tabsEl);
    const move = () => {
      const b = $('.tab.active', tabsEl);
      if (!b || !glider) return;
      glider.style.width = b.offsetWidth + 'px';
      glider.style.transform = `translateX(${b.offsetLeft - 6}px)`;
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
      if (section.id === 'levels') history.replaceState(null, '', '#' + t.dataset.tab);
    }));
    move();
    return { pick, move, names: btns.map(b => b.dataset.tab), section };
  });
  const moveAll = () => groups.forEach(g => g.move());
  addEventListener('load', moveAll); addEventListener('resize', moveAll);
  document.fonts && document.fonts.ready.then(moveAll);

  // Open the right level tab from #beginner / #advanced
  const openFromHash = () => {
    const name = location.hash.slice(1);
    const g = groups.find(g => g.section.id === 'levels' && g.names.includes(name));
    if (g) { g.pick(name); setTimeout(() => goTo('#levels', document.readyState === 'complete'), 60); }
  };
  openFromHash(); addEventListener('hashchange', openFromHash);

  /* Booking: preselect course / plan from pricing buttons, validation, send via WhatsApp or email */
  const courseSelect = $('#courseSelect'), planSelect = $('#planSelect');
  $$('[data-pick]').forEach(a => a.addEventListener('click', () => {
    if (courseSelect) courseSelect.value = a.dataset.pick === 'thai' ? 'Thai' : 'English';
    if (planSelect && a.dataset.pkg) planSelect.selectedIndex = +a.dataset.pkg;
  }));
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
      const text = `Hello Speako! I'd like to book a lesson.\n\nLanguage: ${d.course}\nLevel: ${d.level}\nPlan: ${d.plan}\nDate: ${d.date}\nTime: ${d.time}\nTime zone: ${d.tz}\nName: ${d.name}\nEmail: ${d.email}\nWhatsApp: ${d.phone}\nCountry: ${d.country || '-'}\nGoal: ${d.msg || '-'}`;
      const mailHref = `mailto:${MAIL}?subject=` + encodeURIComponent('Speako - Lesson booking') + '&body=' + encodeURIComponent(text);
      btn.disabled = true; note.classList.remove('err'); note.textContent = 'Sending your booking...';
      let sent = false;
      if (live) {
        try {
          const r = await fetch('https://api.web3forms.com/submit', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              access_key: KEY, subject: `New booking: ${d.course} - ${d.plan} (${d.name})`, from_name: 'Speako Languages website',
              replyto: d.email, name: d.name, email: d.email, whatsapp: d.phone, country: d.country || '-',
              course: d.course, level: d.level, plan: d.plan, date: d.date, time: d.time, timezone: d.tz, goal: d.msg || '-', botcheck: ''
            })
          });
          sent = (await r.json()).success === true;
        } catch (_) { sent = false; }
      }
      btn.disabled = false;
      if (live && !sent) {
        note.classList.add('err');
        note.innerHTML = 'Sorry, we could not send your booking. Please try again, or message us on <a href="https://wa.me/' + WA + '?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener"><u>WhatsApp</u></a>.';
        return;
      }
      $('#thanksTitle').textContent = `Thank you, ${d.name.split(' ')[0]}!`;
      $('#thanksMail').textContent = d.email;
      $('#thanksSum').innerHTML = [['Course', d.course], ['Level', d.level], ['Plan', d.plan], ['Date', d.date], ['Time', `${d.time} (${d.tz})`]]
        .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
      $('#sendWa').href = `https://wa.me/${WA}?text=` + encodeURIComponent(text);
      $('#sendMail').href = mailHref;
      body.hidden = true; thanks.hidden = false; note.textContent = '';
      thanks.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); thanks.focus({ preventScroll: true });
      if (!live) window.open(mailHref, '_self');
    });
    $$('input[data-ph]', form).forEach(f => {
      const sync = () => f.classList.toggle('is-empty', !f.value && document.activeElement !== f);
      ['input', 'change', 'blur', 'focus'].forEach(ev => f.addEventListener(ev, sync));
      form.addEventListener('reset', () => setTimeout(sync));
    });
    $('#again').addEventListener('click', () => { form.reset(); thanks.hidden = true; body.hidden = false; date.min = new Date().toISOString().split('T')[0]; });
    $$('input,select,textarea', form).forEach(f => { const ev = () => { if (f.required && f.closest('label') && $('.field-err', f.closest('label'))) showErr(f, isBad(f)); }; f.addEventListener('input', ev); f.addEventListener('change', ev); f.addEventListener('blur', () => { if (f.required && f.value !== undefined && f.type !== 'checkbox' && f.value.trim()) showErr(f, isBad(f)); }); });
  }

  /* Floating contact menu: hover on desktop, tap on touch */
  const fab = $('#fab');
  if (fab) {
    const fb = $('.fab-main', fab), menu = $('.fab-menu', fab);
    const canHover = matchMedia('(hover:hover) and (pointer:fine)');
    let timer;
    const set = o => { clearTimeout(timer); fab.classList.toggle('open', o); fb.setAttribute('aria-expanded', o); };
    const later = () => { clearTimeout(timer); timer = setTimeout(() => set(false), 220); };
    // Mouse: opens only when the pointer is on the button itself; closes shortly after it leaves button + menu
    fb.addEventListener('mouseenter', () => { if (canHover.matches) set(true); });
    [fb, menu].forEach(el => {
      el.addEventListener('mouseleave', () => { if (canHover.matches) later(); });
      el.addEventListener('mouseenter', () => { if (canHover.matches) clearTimeout(timer); });
    });
    // Touch / click / keyboard
    fb.addEventListener('click', () => set(canHover.matches ? true : !fab.classList.contains('open')));
    fb.addEventListener('focus', () => { if (fb.matches(':focus-visible')) set(true); });
    document.addEventListener('click', e => { if (!fab.contains(e.target)) set(false); });
    document.addEventListener('touchstart', e => { if (!fab.contains(e.target)) set(false); }, { passive: true });
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    addEventListener('scroll', () => { if (!canHover.matches) set(false); }, { passive: true });
  }

  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
})();

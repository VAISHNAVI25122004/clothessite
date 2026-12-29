/* ==========================================================================
   Lunara | main.js
   Load order: GSAP, ScrollTrigger, AOS, Lenis, then this file.
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktopFx = window.matchMedia('(hover: hover) and (min-width: 992px)');
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

  /* Scroll speed in px per second, sampled once per frame. Used by the marquees and the hero gallery. */
  let scrollSpeed = 0;
  let lastScrollY = window.scrollY;
  function sampleScrollSpeed() {
    const y = window.scrollY;
    scrollSpeed = Math.abs(y - lastScrollY) * 60;
    lastScrollY = y;
  }
  if (hasGSAP) gsap.ticker.add(sampleScrollSpeed);

  /* ---------- Theme (dark mode) ---------- */
  const themeBtn = $('[data-action="theme"]');

  function setTheme(mode) {
    root.setAttribute('data-theme', mode);
    const icon = themeBtn && themeBtn.querySelector('i');
    if (icon) icon.className = mode === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    safeSet('lunara-theme', mode);
  }

  setTheme(root.getAttribute('data-theme') || 'light');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }

  /* ---------- Direction (RTL) ---------- */
  const dirBtn = $('[data-action="dir"]');

  function setDir(dir) {
    root.setAttribute('dir', dir);
    safeSet('lunara-dir', dir);
    // The button names the layout it switches to: "RTL" while the page is left-to-right, "LTR" once it is right-to-left
    if (dirBtn) {
      const rtl = dir === 'rtl';
      dirBtn.textContent = rtl ? 'LTR' : 'RTL';
      dirBtn.setAttribute('aria-label', rtl ? 'Switch to left-to-right layout' : 'Switch to right-to-left layout');
      dirBtn.setAttribute('aria-pressed', String(rtl));
    }
  }

  setDir(root.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr');
  if (dirBtn) {
    dirBtn.addEventListener('click', () => {
      setDir(root.getAttribute('dir') === 'rtl' ? 'ltr' : 'rtl');
      if (hasGSAP) ScrollTrigger.refresh();
    });
  }

  /* ---------- Mobile menu & dropdowns ---------- */
  const header = $('#siteHeader');
  const menuToggle = $('.menu-toggle');
  const mobileQuery = window.matchMedia('(max-width: 1100px)');

  /* The menu is a full-page panel. While it is open the page behind it is frozen: Lenis stops
     (and the html.nav-lock class covers browsers without Lenis), so the contents stay put. */
  function setMenu(open) {
    if (!header || !menuToggle) return;
    header.classList.toggle('nav-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menuToggle.querySelector('i').className = open ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
    root.classList.toggle('nav-lock', open);
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', () => setMenu(!header.classList.contains('nav-open')));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) setMenu(false);
    });
    // Going back to desktop width closes the panel, so no lock is left behind
    mobileQuery.addEventListener('change', (e) => { if (!e.matches) setMenu(false); });
  }

  $$('.has-dropdown > a').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (mobileQuery.matches) {
        e.preventDefault();
        link.parentElement.classList.toggle('open');
      }
    });
  });

  $$('.main-nav .dropdown a, .main-nav .nav-list > li > a:not(.has-dropdown > a), .nav-mobile-actions a').forEach((link) => {
    link.addEventListener('click', () => {
      if (mobileQuery.matches) setMenu(false);
    });
  });

  /* ---------- Header state, back to top (passive + rAF) ---------- */
  const hero = $('.hero');
  const backToTop = $('#backToTop');
  let ticking = false;

  function onScroll() {
    const y = window.scrollY || window.pageYOffset;
    header.classList.toggle('scrolled', y > 40);
    const heroHeight = hero ? hero.offsetHeight : 600;
    if (backToTop) backToTop.classList.toggle('is-visible', y > heroHeight);
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });

  onScroll();

  /* ---------- Lenis smooth scroll ---------- */
  const loader = $('#pageLoader');
  let lenis = null;

  if (!reduceMotion && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.15,
      prevent: (node) => node.closest('[data-lenis-prevent]'),
    });

    lenis.stop(); // held until the loader lifts

    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const loop = (t) => { lenis.raf(t); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  }

  if (backToTop) backToTop.addEventListener('click', () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.2 });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- Loader ---------- */
  function liftLoader() {
    if (loader) loader.classList.add('is-hidden');
    if (lenis) lenis.start();
    document.body.classList.add('is-loaded');
  }

  /* ---------- [data-reveal] via IntersectionObserver ---------- */
  function initReveal() {
    const els = $$('[data-reveal]');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    const io = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        requestAnimationFrame(() => entry.target.classList.add('is-revealed'));
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.2 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------- AOS ---------- */
  function initAOS() {
    if (reduceMotion || typeof window.AOS === 'undefined') return;
    AOS.init({ duration: 900, once: true, offset: 60, easing: 'ease-out-cubic' });
  }

  /* ---------- GSAP effects ---------- */
  function initScrollFX() {
    if (!hasGSAP || reduceMotion) return;

    // Top progress bar, scrubbed
    gsap.to('#scrollProgress', {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.2 },
    });

    // Desktop-only effects
    if (desktopFx.matches) {
      // Scrubbed parallax (yPercent from data-speed)
      $$('[data-speed]').forEach((img) => {
        const speed = parseFloat(img.dataset.speed) || 0.1;
        gsap.fromTo(img,
          { yPercent: -speed * 100 },
          {
            yPercent: speed * 100,
            ease: 'none',
            scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
          });
      });

      // Image zoom: scale 1.3 to 1, scrubbed
      $$('[data-zoom]').forEach((img) => {
        gsap.fromTo(img,
          { scale: 1.3 },
          {
            scale: 1,
            ease: 'none',
            scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'center center', scrub: true },
          });
      });

      // Stacked cards: scale 0.92 and opacity 0.7, scrubbed
      $$('.stack-card').forEach((card) => {
        gsap.fromTo(card,
          { scale: 0.92, opacity: 0.7 },
          {
            scale: 1,
            opacity: 1,
            ease: 'none',
            scrollTrigger: { trigger: card, start: 'top 75%', end: 'top 25%', scrub: true },
          });
      });
    }

    // Counters fire once at 'top 90%'
    $$('[data-counter]').forEach((el) => {
      const target = parseFloat(el.dataset.counter) || 0;
      const suffix = el.dataset.suffix || '';
      const decimals = parseInt(el.dataset.decimals, 10) || 0;
      const state = { val: 0 };

      const tween = gsap.to(state, {
        val: target,
        duration: 1.6,
        ease: 'power2.out',
        paused: true,
        onUpdate() { el.textContent = state.val.toFixed(decimals) + suffix; },
      });

      ScrollTrigger.create({
        trigger: el,
        start: 'top 90%',
        once: true,
        onEnter: () => tween.play(),
      });
    });

    // Bars fire once at 'top 90%' (use <span class="bar-fill" data-bar>)
    $$('[data-bar]').forEach((bar) => {
      const tween = gsap.fromTo(bar,
        { scaleX: 0 },
        { scaleX: 1, duration: 1.2, ease: 'power2.out', paused: true });

      ScrollTrigger.create({
        trigger: bar,
        start: 'top 90%',
        once: true,
        onEnter: () => tween.play(),
      });
    });

    // Marquees: scroll velocity sets timeScale, easing back 6% per tick
    $$('[data-marquee]').forEach((marquee) => {
      const track = $('.marquee-track', marquee);
      const tween = gsap.to(track, { xPercent: -50, duration: 22, ease: 'none', repeat: -1 });
      let current = 1;

      gsap.ticker.add(() => {
        const v = Math.min(scrollSpeed / 100, 25);
        const target = 1 + v * 0.35;
        current += (target - current) * 0.06;
        tween.timeScale(current);
      });
    });
  }

  /* ---------- Brands page: interactive pieces (also work without motion) ---------- */
  function initBrandsInteractive() {
    if (!$('.brands-page')) return;

    // Directory filter with a staggered entrance for the shown cards
    const pills = $$('.bp-pill');
    const cards = $$('.bp-card-wrap');
    pills.forEach((pill) => pill.addEventListener('click', () => {
      const filter = pill.dataset.filter;
      pills.forEach((p) => {
        const on = p === pill;
        p.classList.toggle('is-on', on);
        p.setAttribute('aria-pressed', String(on));
      });
      const shown = [];
      cards.forEach((card) => {
        const show = filter === 'all' || card.dataset.cat === filter;
        card.hidden = !show;
        if (show) shown.push(card);
      });
      if (hasGSAP && !reduceMotion) {
        gsap.fromTo(shown, { opacity: 0, y: 30, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out', stagger: 0.07 });
      }
    }));

    // Cards tilt toward the cursor and light up; buttons follow the cursor (desktop only)
    if (hasGSAP && !reduceMotion && desktopFx.matches) {
      $$('.bp-card').forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          gsap.to(card, {
            rotationY: (x - 0.5) * 10, rotationX: (0.5 - y) * 10, transformPerspective: 900,
            duration: 0.5, ease: 'power2.out', overwrite: 'auto',
          });
          card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        });
        card.addEventListener('pointerleave', () => {
          gsap.to(card, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'power3.out', overwrite: 'auto' });
        });
      });

      $$('.bp-magnet').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
          const r = el.getBoundingClientRect();
          gsap.to(el, {
            x: (e.clientX - r.left - r.width / 2) * 0.25,
            y: (e.clientY - r.top - r.height / 2) * 0.25,
            duration: 0.4, ease: 'power2.out',
          });
        });
        el.addEventListener('pointerleave', () => {
          gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' });
        });
      });
    }

    // Flip cards: hover flips with a mouse; click, Enter or Space flips on touch and keyboard
    $$('.bp-flip').forEach((card) => {
      const setFlipped = (on) => {
        card.classList.toggle('is-flipped', on);
        card.setAttribute('aria-pressed', String(on));
      };
      card.addEventListener('pointerdown', (e) => { card.dataset.pointer = e.pointerType; });
      card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setFlipped(true); });
      card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') setFlipped(false); });
      card.addEventListener('click', () => {
        if (card.dataset.pointer === 'mouse') return;
        setFlipped(!card.classList.contains('is-flipped'));
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setFlipped(!card.classList.contains('is-flipped'));
        }
      });
    });

    // Partner quotes: rotate on a timed bar (auto-rotation only without reduced motion)
    const quotes = $$('.bp-quote');
    const dots = $$('.bp-quote-dots button');
    const bar = $('#bpQuoteBar');
    if (quotes.length) {
      const DURATION = 6000;
      let qi = 0;
      let timer = null;

      function runBar() {
        if (!bar) return;
        bar.style.transition = 'none';
        bar.style.transform = 'scaleX(0)';
        void bar.offsetWidth;
        bar.style.transition = reduceMotion ? 'none' : `transform ${DURATION}ms linear`;
        bar.style.transform = 'scaleX(1)';
      }
      function showQuote(i) {
        qi = (i + quotes.length) % quotes.length;
        quotes.forEach((q, k) => q.classList.toggle('is-on', k === qi));
        dots.forEach((d, k) => {
          d.classList.toggle('is-on', k === qi);
          d.setAttribute('aria-selected', String(k === qi));
        });
        runBar();
      }
      function autoplay() {
        if (reduceMotion) return;
        clearTimeout(timer);
        timer = setTimeout(() => { showQuote(qi + 1); autoplay(); }, DURATION);
      }
      dots.forEach((d) => d.addEventListener('click', () => {
        showQuote(parseInt(d.dataset.q, 10) || 0);
        autoplay();
      }));
      showQuote(0);
      autoplay();
    }

    // Partner form: custom validation (no native browser messages)
    const pForm = $('#partnerForm');
    if (pForm) {
      const pBrand = $('#pBrand', pForm);
      const pEmail = $('#pEmail', pForm);
      const pSuccess = $('#pSuccess', pForm);
      const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

      const setError = (input, message) => {
        const field = input.parentElement;
        field.classList.toggle('is-invalid', Boolean(message));
        input.setAttribute('aria-invalid', String(Boolean(message)));
        $('.form-error', field).textContent = message;
        return !message;
      };
      const checkBrand = () => setError(pBrand,
        pBrand.value.trim().length < 2 ? 'Please enter the house name.' : '');
      const checkEmail = () => {
        const value = pEmail.value.trim();
        let message = '';
        if (!value) message = 'Please enter your work email.';
        else if (!EMAIL_PATTERN.test(value)) message = 'Enter a valid email address, like name@brand.com.';
        return setError(pEmail, message);
      };

      pBrand.addEventListener('blur', checkBrand);
      pEmail.addEventListener('blur', checkEmail);
      pBrand.addEventListener('input', () => { if (pBrand.parentElement.classList.contains('is-invalid')) checkBrand(); });
      pEmail.addEventListener('input', () => { if (pEmail.parentElement.classList.contains('is-invalid')) checkEmail(); });

      pForm.addEventListener('submit', (e) => {
        e.preventDefault();
        pSuccess.textContent = '';
        const brandOk = checkBrand();
        const emailOk = checkEmail();
        if (!brandOk) { pBrand.focus(); return; }
        if (!emailOk) { pEmail.focus(); return; }
        pSuccess.textContent = 'Thanks! We will be in touch within a week.';
        pForm.reset();
      });
    }
  }

  /* ---------- Brands page: motion (GSAP + ScrollTrigger, transform and opacity only) ---------- */
  function initBrandsMotion() {
    const page = $('.brands-page');
    if (!page || !hasGSAP || reduceMotion) return;

    // Hero: title lines rise from a mask, then the collage pieces pop in
    gsap.from('.hc-title .bp-line', { yPercent: 115, duration: 1.1, ease: 'power4.out', stagger: 0.12, delay: 0.5 });
    // Hero collage (video reference): the pieces follow the cursor at different depths
    // and the whole group tilts in 3D. Desktop only; eases back when the cursor leaves.
    const hcCollage = $('.hc-collage');
    const hcCard = $('.bp-hero-card');
    if (hcCollage && hcCard && desktopFx.matches) {
      gsap.set(hcCollage, { transformPerspective: 1000 });
      const depths = { '.hc-a': 18, '.hc-b': 10, '.hc-c': 26, '.hc-d': 14, '.hc-e': 22, '.hc-badge': 30 };
      const movers = Object.entries(depths).map(([sel, depth]) => {
        const el = $(sel, hcCollage);
        if (!el) return null;
        return {
          depth,
          x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' }),
          y: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' }),
        };
      }).filter(Boolean);
      const tiltX = gsap.quickTo(hcCollage, 'rotationX', { duration: 1, ease: 'power3.out' });
      const tiltY = gsap.quickTo(hcCollage, 'rotationY', { duration: 1, ease: 'power3.out' });
      hcCard.addEventListener('pointermove', (e) => {
        const r = hcCard.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        movers.forEach((m) => { m.x(nx * m.depth * 2); m.y(ny * m.depth * 2); });
        tiltY(nx * 8);
        tiltX(-ny * 6);
      });
      hcCard.addEventListener('pointerleave', () => {
        movers.forEach((m) => { m.x(0); m.y(0); });
        tiltX(0);
        tiltY(0);
      });
    }

    // Section headings rise from a mask once in view
    $$('.bp-h2 .bp-mask > span', page).forEach((el) => {
      gsap.from(el, {
        yPercent: 115, duration: 1, ease: 'power4.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });

    // Spotlight: each step swaps the featured house with a scale-in photo and a rising name
    if (desktopFx.matches) {
      const steps = $$('.bp-step', page);
      const img = $('#spotImg');
      const nameEl = $('#spotName');
      const catEl = $('#spotCat');
      const noteEl = $('#spotNote');
      const bar = $('#spotBar');
      let active = -1;

      const setFeature = (i) => {
        if (i === active) return;
        active = i;
        const s = steps[i];
        steps.forEach((st, k) => st.classList.toggle('is-on', k === i));
        img.src = s.dataset.img;
        img.alt = s.dataset.alt;
        catEl.textContent = s.dataset.cat;
        noteEl.textContent = s.dataset.note;
        nameEl.textContent = s.dataset.name;
        gsap.fromTo(img, { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1, duration: 1, ease: 'power3.out' });
        gsap.fromTo(nameEl, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'power3.out' });
        gsap.to(bar, { scaleX: (i + 1) / steps.length, duration: 0.8, ease: 'power2.out' });
      };

      steps.forEach((step, i) => {
        ScrollTrigger.create({
          trigger: step, start: 'top 55%', end: 'bottom 55%',
          onToggle: (self) => { if (self.isActive) setFeature(i); },
        });
      });
    }

    // Heritage: horizontal timeline pinned on desktop, with a scrubbed progress bar
    const hWrap = $('.bp-heritage-wrap');
    const hPin = $('.bp-heritage-pin', page);
    const hTrack = $('.bp-heritage-track', page);
    if (hWrap && hPin && hTrack && desktopFx.matches) {
      const distance = () => Math.max(0, hTrack.scrollWidth - hPin.clientWidth);
      gsap.to(hTrack, {
        x: () => -distance(), ease: 'none',
        scrollTrigger: {
          trigger: hWrap, start: 'top top', end: () => '+=' + distance(),
          pin: hPin, scrub: 0.6, invalidateOnRefresh: true,
        },
      });
      gsap.to('.bp-heritage-bar', {
        scaleX: 1, ease: 'none',
        scrollTrigger: {
          trigger: hWrap, start: 'top top', end: () => '+=' + distance(),
          scrub: true, invalidateOnRefresh: true,
        },
      });
    }

    // Build the look: the base photo settles and four pieces fly in from the corners, scrubbed to scroll (desktop)
    const buildStage = $('.bp-build-stage', page);
    if (buildStage && desktopFx.matches) {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: buildStage, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
      });
      tl.from('.bp-build-base img', { scale: 1.25, duration: 1.4, ease: 'power2.out' }, 0)
        .from('.bp-piece-1', { x: -340, y: -260, rotation: -24, scale: 0.4, opacity: 0, duration: 1.2, ease: 'power3.out' }, 0.2)
        .from('.bp-piece-2', { x: 340, y: -260, rotation: 22, scale: 0.4, opacity: 0, duration: 1.2, ease: 'power3.out' }, 0.45)
        .from('.bp-piece-3', { x: -340, y: 260, rotation: 18, scale: 0.4, opacity: 0, duration: 1.2, ease: 'power3.out' }, 0.7)
        .from('.bp-piece-4', { x: 340, y: 260, rotation: -18, scale: 0.4, opacity: 0, duration: 1.2, ease: 'power3.out' }, 0.95)
        .from('.bp-build-done', { scale: 0, opacity: 0, duration: 0.7, ease: 'back.out(2)' }, 1.9);
    }

    // Brand story: every word lights up in turn as you scroll, and the gold rule draws across
    const story = $('#storyText');
    if (story) {
      const words = story.textContent.trim().split(/\s+/);
      story.textContent = '';
      words.forEach((word, i) => {
        const span = document.createElement('span');
        span.className = 'bp-sw';
        span.textContent = word;
        story.appendChild(span);
        if (i < words.length - 1) story.appendChild(document.createTextNode(' '));
      });
      const sws = $$('.bp-sw', story);
      gsap.set(sws, { opacity: 0.16 });
      gsap.to(sws, {
        opacity: 1, ease: 'none', duration: 1, stagger: 0.05,
        scrollTrigger: { trigger: story, start: 'top 80%', end: 'bottom 45%', scrub: true },
      });
      gsap.from('.bp-story-line', {
        scaleX: 0, duration: 1.4, ease: 'power3.out',
        scrollTrigger: { trigger: '.bp-story-line', start: 'top 90%', once: true },
      });
    }

    // Flip gallery: cards unfold from the top edge, one after another
    gsap.from('.bp-flip-wrap', {
      rotationX: -75, y: 80, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: 0.14,
      transformOrigin: '50% 0%',
      scrollTrigger: { trigger: '.bp-flip-grid', start: 'top 80%', once: true },
    });

    // Mosaic tiles rise into place
    $$('.bp-tile', page).forEach((tile, i) => {
      gsap.from(tile, {
        y: 80, opacity: 0, duration: 1.1, ease: 'power3.out', delay: (i % 2) * 0.12,
        scrollTrigger: { trigger: tile, start: 'top 88%', once: true },
      });
    });
  }

  /* ---------- Newsletter form: custom validation ---------- */
  const form = $('#subscribeForm');

  if (form) {
    const input = $('#subEmail', form);
    const field = $('.field', form);
    const errorEl = $('#subError', form);
    const successEl = $('#subSuccess', form);
    const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function getEmailError(value) {
      if (!value) return 'Please enter your email address.';
      if (!EMAIL_PATTERN.test(value)) return 'Please enter a valid email, for example name@example.com.';
      return '';
    }

    function showError(message) {
      field.classList.toggle('has-error', Boolean(message));
      input.setAttribute('aria-invalid', String(Boolean(message)));
      errorEl.textContent = message;
    }

    input.addEventListener('input', () => {
      successEl.textContent = '';
      if (field.classList.contains('has-error')) {
        showError(getEmailError(input.value.trim()));
      }
    });

    input.addEventListener('blur', () => {
      if (input.value.trim()) showError(getEmailError(input.value.trim()));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const message = getEmailError(input.value.trim());
      showError(message);
      if (message) {
        successEl.textContent = '';
        input.focus();
        return;
      }
      successEl.textContent = 'Thank you! You are now subscribed.';
      form.reset();
    });
  }

  /* ---------- Footer year ---------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();


  /* ==========================================================================
     Home page: motion sections
     ========================================================================== */

  /* Counters: show final values when motion is off or GSAP did not load */
  function showFinalState() {
    $$('[data-counter]').forEach((el) => {
      const target = parseFloat(el.dataset.counter) || 0;
      const decimals = parseInt(el.dataset.decimals, 10) || 0;
      el.textContent = target.toFixed(decimals) + (el.dataset.suffix || '');
    });
  }

  /* 1. Lookbook: horizontal showcase pinned to scroll (desktop only) */
  function initLookbook() {
    const section = $('.lookbook');
    const stick = section && $('.lookbook-stick', section);
    const track = section && $('.lookbook-track', section);
    if (!section || !stick || !track || !hasGSAP || reduceMotion) return;

    const bar = $('.lookbook-progress span', section);
    const travel = () => Math.max(0, track.scrollWidth - stick.clientWidth);

    // ScrollTrigger.matchMedia pins the stage only while the desktop query matches, and reverts the pin
    // when the viewport crosses the breakpoint (resize, device emulation, rotation).
    ScrollTrigger.matchMedia({
      '(hover: hover) and (min-width: 992px)': () => {
        section.classList.add('is-pinned');

        // The section is one screen plus the sideways travel. The CSS sticky stage stays in view for that
        // distance and releases at the section's bottom, so the next section can never slide under it.
        // The height is set before every refresh, so the trigger always measures the current travel.
        const sizeSection = () => { section.style.height = (window.innerHeight + travel()) + 'px'; };
        sizeSection();
        ScrollTrigger.addEventListener('refreshInit', sizeSection);

        // invalidateOnRefresh makes GSAP re-read the function-based distance on every refresh, so the track
        // cannot be stuck with a stale value (that stale value is what started the track from the third card).
        const tween = gsap.to(track, { x: () => -travel(), ease: 'none' });
        ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          invalidateOnRefresh: true,
          animation: tween,
          onUpdate: (self) => { if (bar) gsap.set(bar, { scaleX: self.progress }); },
        });

        // Each photo drifts sideways as its panel crosses the viewport
        $$('.look-panel img', track).forEach((img) => {
          gsap.fromTo(img, { xPercent: -6 }, {
            xPercent: 6,
            ease: 'none',
            scrollTrigger: {
              containerAnimation: tween,
              trigger: img.closest('.look-panel'),
              start: 'left right',
              end: 'right left',
              scrub: true,
            },
          });
        });

        return () => {
          ScrollTrigger.removeEventListener('refreshInit', sizeSection);
          section.style.height = '';
          section.classList.remove('is-pinned');
        };
      },
    });
  }

  /* 2. Frame finder: crossfade with a circular reveal */
  function initFrameFinder() {
    const wrap = $('.frame-finder');
    if (!wrap) return;
    const buttons = $$('.frame-btn', wrap);
    const images = $$('.frame-stage img', wrap);
    const caption = $('.frame-caption', wrap);
    const capTitle = caption && $('h3', caption);
    const capNote = caption && $('p', caption);
    let current = 0;

    function show(index) {
      if (index === current) return;
      const from = images[current];
      const to = images[index];
      const btn = buttons[index];

      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === index)));
      if (capTitle) capTitle.textContent = btn.dataset.title;
      if (capNote) capNote.textContent = btn.dataset.note;

      if (hasGSAP && !reduceMotion) {
        gsap.killTweensOf(to);
        to.classList.add('is-active');
        gsap.set(from, { zIndex: 1 });
        gsap.set(to, { zIndex: 2, clipPath: 'circle(0% at 50% 60%)' });
        gsap.to(to, {
          clipPath: 'circle(150% at 50% 60%)',
          duration: 1.1,
          ease: 'power3.inOut',
          onComplete() {
            from.classList.remove('is-active');
            gsap.set(to, { clearProps: 'clipPath,zIndex' });
          },
        });
        if (caption) gsap.fromTo(caption, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' });
      } else {
        from.classList.remove('is-active');
        to.classList.add('is-active');
      }
      current = index;
    }

    buttons.forEach((btn, i) => {
      btn.addEventListener('click', () => show(i));
      if (desktopFx.matches) btn.addEventListener('mouseenter', () => show(i));
    });
  }

  /* 3. Limited drop: live countdown and notify toggle; pointer spotlight and tilt on desktop */
  function initDrop() {
    const drop = $('.drop');
    if (!drop) return;

    const end = new Date(drop.dataset.end).getTime();
    const units = {};
    ['d', 'h', 'm', 's'].forEach((k) => { units[k] = $('[data-unit="' + k + '"]', drop); });
    const last = {};

    function tick() {
      const diff = Math.max(0, end - Date.now());
      const parts = {
        d: Math.floor(diff / 864e5),
        h: Math.floor((diff % 864e5) / 36e5),
        m: Math.floor((diff % 36e5) / 6e4),
        s: Math.floor((diff % 6e4) / 1e3),
      };
      Object.keys(parts).forEach((k) => {
        const value = String(parts[k]).padStart(2, '0');
        if (value === last[k] || !units[k]) return;
        last[k] = value;
        units[k].textContent = value;
        units[k].classList.remove('tick');
        void units[k].offsetWidth; // restart the flip animation
        units[k].classList.add('tick');
      });
    }
    tick();
    setInterval(tick, 1000);

    const notify = $('.notify-btn', drop);
    if (notify) {
      notify.addEventListener('click', () => {
        const on = notify.getAttribute('aria-pressed') !== 'true';
        notify.setAttribute('aria-pressed', String(on));
        notify.innerHTML = on
          ? '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Reminder set'
          : '<i class="fa-regular fa-bell" aria-hidden="true"></i> Notify me';
      });
    }

    if (!desktopFx.matches || reduceMotion) return;

    // Spotlight follows the pointer
    let frame = null;
    drop.addEventListener('pointermove', (e) => {
      const x = e.clientX;
      const y = e.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const r = drop.getBoundingClientRect();
        drop.style.setProperty('--mx', (x - r.left) + 'px');
        drop.style.setProperty('--my', (y - r.top) + 'px');
        frame = null;
      });
    }, { passive: true });

    // Watch tilts toward the pointer
    const media = $('.drop-media', drop);
    if (media) {
      media.addEventListener('pointermove', (e) => {
        const r = media.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        media.style.transform = 'perspective(900px) rotateX(' + (-y * 8).toFixed(2) + 'deg) rotateY(' + (x * 10).toFixed(2) + 'deg)';
      });
      media.addEventListener('pointerleave', () => { media.style.transform = ''; });
    }
  }

  /* 4. Craft orbit: the dashed ring turns with scroll */
  function initOrbit() {
    if (!hasGSAP || reduceMotion) return;
    const spin = $('.orbit-spin');
    if (!spin) return;
    gsap.to(spin, {
      rotate: 270,
      ease: 'none',
      scrollTrigger: { trigger: '.craft', start: 'top bottom', end: 'bottom top', scrub: true },
    });
  }

  /* ==========================================================================
     Hero: entrance, endless horizontal photo row, scroll-driven speed
     ========================================================================== */
  function initHero() {
    const hero = $('.hero');
    if (!hero || !hasGSAP || reduceMotion) return;

    const card = $('.hero-card', hero);
    if (card) {
      gsap.from(card, {
        y: 40, scale: 0.97, opacity: 0, duration: 1.2, delay: 0.45,
        ease: 'power4.out', clearProps: 'transform,opacity',
      });
    }

    const row = $('.hero-row', hero);
    if (!row) return;

    // The row holds two identical sets of photos, so moving -50% loops with no visible jump
    const loop = gsap.to(row, { xPercent: -50, duration: 30, ease: 'none', repeat: -1 });

    // Scrolling speeds the row up, hovering the gallery slows it down; both ease smoothly
    let hovering = false;
    let current = 1;
    gsap.ticker.add(() => {
      const v = Math.min(scrollSpeed / 100, 25);
      const target = (hovering ? 0.25 : 1) + v * 0.35;
      current += (target - current) * 0.06;
      loop.timeScale(current);
    });

    const gallery = $('.hero-gallery', hero);
    if (gallery) {
      gallery.addEventListener('pointerenter', () => { hovering = true; });
      gallery.addEventListener('pointerleave', () => { hovering = false; });
    }

    // Pause while the hero is off screen
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) loop.play();
        else loop.pause();
      });
      io.observe(hero);
    }
  }

  /* ==========================================================================
     Home page: creative motion sections (story, deck, index, tint)
     ========================================================================== */

  /* 6. Deck: cards pin with CSS sticky; each card scales to 0.92 and fades to 0.7
        as the next card slides over it (scrubbed, top 75% to top 25%). Text reveals use AOS. */
  // Scroll triggers that must be re-measured after the global refresh, because a global refresh
  // can leave them with positions measured before the page had settled (see refreshScroll)
  let settleTriggers = [];
  function initDeck() {
    // Stacking effect is desktop-only and skipped under reduced motion (cards still stack via CSS sticky)
    if (!hasGSAP || reduceMotion || !desktopFx.matches) return;
    const cards = $$('.deck-card');
    cards.forEach((card, i) => {
      const next = cards[i + 1];
      if (!next) return;
      // A paused tween is driven by its own ScrollTrigger, scrubbed by scroll position
      const stack = gsap.to(card, { scale: 0.92, opacity: 0.7, ease: 'none', paused: true });
      settleTriggers.push(ScrollTrigger.create({
        trigger: next,
        start: 'top 75%',
        end: 'top 25%',
        scrub: true,
        animation: stack,
      }));
    });
  }

  /* 7. Index: a preview image follows the cursor and changes with each name */
  function initIndex() {
    const list = $('.index-list');
    const preview = $('.index-preview');
    if (!list || !preview || !desktopFx.matches) return;

    // Move the preview to <body> so no section's transform or overflow can trap it
    document.body.appendChild(preview);
    const imgs = $$('img', preview);

    // The pointer position is eased every frame, so the preview glides behind the cursor
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let running = false;
    const EASE = reduceMotion ? 1 : 0.16;

    function frame() {
      cx += (tx - cx) * EASE;
      cy += (ty - cy) * EASE;
      preview.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) translate(-50%, -50%)`;
      if (Math.abs(tx - cx) > 0.1 || Math.abs(ty - cy) > 0.1) {
        requestAnimationFrame(frame);
      } else {
        running = false;
      }
    }
    window.addEventListener('pointermove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!running) { running = true; requestAnimationFrame(frame); }
    }, { passive: true });

    function show(item) {
      const key = item.dataset.key;
      imgs.forEach((img) => img.classList.toggle('is-on', img.dataset.key === key));
      if (!preview.classList.contains('is-visible')) {
        // Start the reveal from wherever the pointer already is, not from the last position
        cx = tx;
        cy = ty;
      }
      preview.classList.add('is-visible');
    }
    function hide() {
      preview.classList.remove('is-visible');
    }

    $$('.index-item', list).forEach((item) => {
      item.addEventListener('pointerenter', () => show(item));
      item.addEventListener('pointerleave', hide);
      item.addEventListener('focus', () => show(item));
      item.addEventListener('blur', hide);
    });
    // Hide when the page scrolls, so the preview never lingers over other sections
    window.addEventListener('scroll', hide, { passive: true });
  }

  /* 8. Tint: a lens follows the cursor and reveals the tinted photo; swatches change the tint */
  function initTint() {
    const root = $('.tint');
    const stage = root && $('.tint-stage', root);
    if (!root || !stage) return;
    const swatches = $$('.swatch', root);
    const note = $('.tint-name', root);

    function setTint(btn) {
      swatches.forEach((s) => {
        const on = s === btn;
        s.classList.toggle('is-on', on);
        s.setAttribute('aria-checked', String(on));
      });
      stage.style.setProperty('--tint', btn.dataset.tint);
      if (note) note.textContent = btn.textContent.trim() ? btn.dataset.note.replace(/&middot;/g, '\u00B7') : '';
    }
    swatches.forEach((btn) => btn.addEventListener('click', () => setTint(btn)));
    setTint(swatches[0]);

    if (!hasGSAP || reduceMotion) {
      stage.classList.add('is-static');
      stage.style.setProperty('--r', '1000');
      return;
    }

    gsap.set(stage, { '--r': 0, '--x': 0, '--y': 0 });
    const xTo = gsap.quickTo(stage, '--x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(stage, '--y', { duration: 0.6, ease: 'power3' });
    const local = (e) => {
      const r = stage.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    stage.addEventListener('pointerenter', (e) => {
      const [x, y] = local(e);
      gsap.set(stage, { '--x': x, '--y': y });
      gsap.to(stage, { '--r': 150, duration: 0.9, ease: 'power3.out' });
    });
    stage.addEventListener('pointermove', (e) => {
      const [x, y] = local(e);
      xTo(x);
      yTo(y);
    });
    stage.addEventListener('pointerleave', () => {
      gsap.to(stage, { '--r': 0, duration: 0.6, ease: 'power3.in' });
    });
  }

  /* ==========================================================================
     Home page: social grid panel
     ========================================================================== */
  function initGridPanel() {
    const root = $('.grid-panel');
    if (!root || !hasGSAP || reduceMotion) return;

    gsap.from($$('.gp-tile', root), {
      y: 60, opacity: 0, scale: 0.94, duration: 1.1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: root, start: 'top 78%', once: true },
    });

    gsap.from($('.gp-kicker', root), {
      opacity: 0, duration: 1.2, ease: 'power3.out',
      scrollTrigger: { trigger: root, start: 'top 80%', once: true },
    });

    gsap.fromTo($('.gp-word', root), { yPercent: 30 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom 60%', scrub: true },
    });
  }

  /* ==========================================================================
     Home page: scroll morph. Four photo tiles and one text card keep their
     identity while they glide between five layouts. Each tile holds two image
     layers: the photo it is leaving and the photo it is moving into. The
     incoming photo fades in during the move and settles from a slight zoom,
     so every picture travels with its tile instead of jumping.
     ========================================================================== */
  function initMorph() {
    const section = $('.morph');
    const stage = section && $('.morph-stage', section);
    if (!section || !stage) return;

    // [left, top, width, height] in % of the stage for tiles 0-3 (photos) and 4 (text)
    const HIDDEN = [50, 50, 0, 0];
    const LAYOUTS = [
      [[2, 4, 30, 92], [35, 4, 30, 44], [35, 52, 30, 44], [68, 4, 30, 44], [68, 52, 30, 44]],
      [[2, 4, 44, 44], [49, 4, 49, 44], [2, 52, 30, 44], [35, 52, 30, 44], [68, 52, 30, 44]],
      [[2, 4, 47, 92], HIDDEN, HIDDEN, [52, 4, 46, 44], [52, 52, 46, 44]],
      [[2, 4, 44, 92], [49, 4, 49, 44], [49, 52, 22, 44], [74, 52, 24, 44], HIDDEN],
    ];
    // Photo numbers per layout and tile
    const PHOTOS = [
      [24, 7, 18, 13],
      [16, 21, 12, 19],
      [13, 19, 32, 7],
      [31, 12, 26, 23],
    ];
    const ALT = [
      ['Woman in black sunglasses with a chain bag', 'Gold-tone watch on a wrist', 'Tan leather belt with gold buckle', 'Man in a black cap'],
      ['Woman in sunglasses on a city street', 'Watch on a wrist against red fabric', 'Watch and sunglasses on display', 'Woman in a black cap'],
      ['Man in a black cap', 'Woman in a black cap', 'Woman in a white cap and blue suit', 'Gold watch'],
      ['Woman in round sunglasses and a brown jacket', 'Watch and sunglasses on display', 'Woman in a white suit', 'Woman in a fur coat'],
    ];
    const TEXT = [
      { label: 'Sunglasses', title: 'Frames with a point of view', href: 'services.html#sunglasses' },
      { label: 'Watches', title: 'Time, in gold and steel', href: 'services.html#watches' },
      { label: 'Caps', title: 'Made for every day', href: 'services.html#caps' },
      { label: 'Limited Edition', title: 'Numbered, and few', href: 'services.html' },
    ];

    const N = LAYOUTS.length;
    const tiles = $$('[data-slot]', stage);
    const photos = tiles.filter((t) => t.tagName === 'FIGURE');
    const textTile = $('.mt-text', stage);
    const dots = $$('.morph-dots button', section);
    const copies = $$('.mt-copy', textTile);      // [outgoing, incoming]
    const labels = copies.map((c) => $('.mt-label', c));
    const titles = copies.map((c) => $('.mt-title', c));
    const links = copies.map((c) => $('.mt-link', c));
    const imgA = photos.map((f) => $('.mt-a', f));
    const imgB = photos.map((f) => $('.mt-b', f));
    const srcOf = (n) => `../assets/images/lunara-${String(n).padStart(2, '0')}.webp`;

    // Load every photo up front so no move waits on the network
    Object.values(PHOTOS).flat().forEach((n) => { const im = new Image(); im.src = srcOf(n); });

    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    const smooth = (t) => t * t * (3 - 2 * t);

    let seg = -1;          // segment whose outgoing layer is loaded (layout seg -> seg + 1)
    let dominant = -1;     // layout that reads as "current" (for dots, link and labels)

    // Point each layer at its photo and copy for segment i (layout i -> layout i + 1)
    function loadSegment(i) {
      if (i === seg) return;
      seg = i;
      photos.forEach((fig, k) => {
        imgA[k].src = srcOf(PHOTOS[i][k]);
        imgB[k].src = srcOf(PHOTOS[i + 1][k]);
      });
      copies[0] && setCopy(0, i);
      copies[1] && setCopy(1, i + 1);
    }

    function setCopy(slot, layout) {
      labels[slot].textContent = TEXT[layout].label;
      titles[slot].textContent = TEXT[layout].title;
      links[slot].href = TEXT[layout].href;
    }

    function setDominant(layout) {
      if (layout === dominant) return;
      dominant = layout;
      photos.forEach((fig, k) => { fig.setAttribute('aria-label', ALT[layout][k]); });
      dots.forEach((d, k) => d.classList.toggle('is-on', k === layout));
    }

    // Place every tile for progress f (0 .. N-1). Each segment holds at both ends and
    // travels in the middle. The incoming photo rises up from the bottom edge of its tile
    // and the outgoing photo is pushed up and out of frame, as in the reference.
    function place(f) {
      const i = Math.min(N - 2, Math.floor(f));
      const t = clamp01(f - i);
      loadSegment(i);

      const e = smooth(clamp01((t - 0.2) / 0.6));   // 0 = resting on layout i, 1 = resting on i + 1

      // Each tile fades out where it is, jumps to its new place while it is invisible, then fades
      // back in. A tile never moves while it is on screen, so no photo can pass over another.
      const half = e < 0.5;
      const vis = half ? 1 - clamp01(e / 0.5) : clamp01((e - 0.5) / 0.5);
      tiles.forEach((tile, k) => {
        const g = half ? LAYOUTS[i][k] : LAYOUTS[i + 1][k];
        tile.style.left = g[0] + '%';
        tile.style.top = g[1] + '%';
        tile.style.width = g[2] + '%';
        tile.style.height = g[3] + '%';
      });
      photos.forEach((fig, k) => {
        fig.style.opacity = vis.toFixed(3);
        imgA[k].style.opacity = half ? '1' : '0';
        imgB[k].style.opacity = half ? '0' : '1';
      });

      // Text card, also in sequence: the outgoing copy fades and lifts out, then the new copy settles in
      const leave = smooth(clamp01((e - 0.1) / 0.35));
      const enter = smooth(clamp01((e - 0.55) / 0.35));
      copies[0].style.transform = `translate3d(0, ${(-6 * leave).toFixed(2)}%, 0)`;
      copies[0].style.opacity = (1 - leave).toFixed(3);
      copies[1].style.transform = `translate3d(0, ${(6 * (1 - enter)).toFixed(2)}%, 0)`;
      copies[1].style.opacity = enter.toFixed(3);
      links[1].setAttribute('tabindex', '-1');

      setDominant(e < 0.5 ? i : i + 1);
    }

    // Initial state
    function progress() {
      const total = section.offsetHeight - window.innerHeight;
      if (total <= 0) return 0;
      return Math.min(1, Math.max(0, -section.getBoundingClientRect().top / total));
    }

    if (reduceMotion) {
      loadSegment(0);
      place(0);
      section.classList.add('is-static');
      return;
    }

    // The position eases toward the scroll position each frame. The easing is
    // frame-rate independent, so the motion flows smoothly with wheel or trackpad steps.
    let target = progress();
    let current = target;
    let last = 0;
    let frameId = 0;
    function frame(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      current += (target - current) * (1 - Math.exp(-dt * 7));
      if (Math.abs(target - current) < 0.0004) current = target;
      place(current * (N - 1));
      frameId = current === target ? 0 : requestAnimationFrame(frame);
      if (!frameId) last = 0;
    }
    function kick() {
      if (!frameId) frameId = requestAnimationFrame(frame);
    }

    window.addEventListener('scroll', () => { target = progress(); kick(); }, { passive: true });
    window.addEventListener('resize', () => { target = progress(); current = target; place(current * (N - 1)); });
    place(current * (N - 1));

    // Dots jump to a layout by scrolling to its place in the section
    dots.forEach((d, k) => d.addEventListener('click', () => {
      const total = section.offsetHeight - window.innerHeight;
      const top = section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + (k / (N - 1)) * total, behavior: 'smooth' });
    }));
  }

  /* ==========================================================================
     Home page: Ambassador watch collections. The section pins while the watches
     swing in and out on a 3D turn. The timeline is scrubbed by scroll, so the
     year, copy, specs, tab bars and light sweep all stay in step with the watch.
     ========================================================================== */
  function initWatchCollection() {
    const section = $('.watch-collection');
    if (!section) return;

    // Without GSAP or with reduced motion, show every watch and its details in a row
    if (!hasGSAP || reduceMotion) {
      section.classList.add('is-static');
      return;
    }

    const pin = $('.wc-pin', section);
    const stage = $('.wc-stage', section);
    const wrap = $('.wc-items', section);
    const items = $$('.wc-item', section);
    const panels = $$('.wc-panel', section);
    const years = $$('.wc-year', section);
    const tabs = $$('.wc-tab', section);
    const bars = tabs.map((t) => $('.wc-tab-bar i', t));
    const beam = $('.wc-beam', section);
    const shadow = $('.wc-shadow', section);
    const ring = $('.wc-ring', section);

    // Starting state: the first watch, year, panel and bar are in view; the rest wait off-stage
    items.slice(1).forEach((el) => gsap.set(el, { rotateY: 38, xPercent: 14, scale: 0.84, opacity: 0 }));
    years.slice(1).forEach((el) => gsap.set(el, { opacity: 0, yPercent: 18 }));
    panels.slice(1).forEach((el) => gsap.set(el, { opacity: 0, y: 28 }));
    bars.slice(1).forEach((el) => gsap.set(el, { scaleX: 0 }));
    gsap.set(beam, { xPercent: -110 });

    // Timeline (3 units). Each turn lasts one unit and starts at 0.25 and 1.25,
    // with holds at both ends. Units are scrubbed by scroll.
    const tl = gsap.timeline({ paused: true });
    [[0, 1, 0.25], [1, 2, 1.25]].forEach(([out, next, at]) => {
      tl.to(items[out], { rotateY: -38, xPercent: -14, scale: 0.84, opacity: 0, duration: 1, ease: 'power3.inOut' }, at)
        .fromTo(items[next], { rotateY: 38, xPercent: 14, scale: 0.84, opacity: 0 },
          { rotateY: 0, xPercent: 0, scale: 1, opacity: 1, duration: 1, ease: 'power3.inOut' }, at)
        .to(years[out], { opacity: 0, yPercent: -18, scale: 0.94, duration: 0.5, ease: 'power2.in' }, at)
        .fromTo(years[next], { opacity: 0, yPercent: 18, scale: 1.08 },
          { opacity: 1, yPercent: 0, scale: 1, duration: 0.9, ease: 'power3.out' }, at + 0.15)
        .to(panels[out], { opacity: 0, y: -18, duration: 0.3, ease: 'power2.in' }, at)
        .fromTo(panels[next], { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, at + 0.36)
        .fromTo($$('.wc-specs > div', panels[next]), { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.06 }, at + 0.56)
        .to(bars[out], { scaleX: 0, duration: 0.5, ease: 'power2.inOut' }, at)
        .fromTo(bars[next], { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, at)
        .fromTo(beam, { xPercent: -110 }, { xPercent: 110, duration: 0.9, ease: 'power2.inOut' }, at)
        .to(shadow, { scaleX: 0.8, opacity: 0.6, duration: 0.5, yoyo: true, repeat: 1, ease: 'power2.inOut' }, at);
    });
    tl.to({}, { duration: 0.75 }, 2.25); // hold on the last watch

    // Which collection reads as "current" at each point of the timeline
    let current = -1;
    function syncState(t) {
      const idx = t < 0.75 ? 0 : t < 1.75 ? 1 : 2;
      if (idx === current) return;
      current = idx;
      panels.forEach((p, k) => {
        p.inert = k !== idx;
        p.setAttribute('aria-hidden', String(k !== idx));
      });
      tabs.forEach((b, k) => {
        b.classList.toggle('is-on', k === idx);
        b.setAttribute('aria-selected', String(k === idx));
      });
    }
    tl.eventCallback('onUpdate', () => syncState(tl.time()));
    syncState(0);

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => '+=' + Math.round(window.innerHeight * 2.6),
      pin,
      pinSpacing: true,
      scrub: 0.8,
      animation: tl,
      invalidateOnRefresh: true,
    });

    // Tabs scroll to their collection, landing on the hold after each turn
    const TARGET = [0, 1.25, 2.5];
    tabs.forEach((b, k) => b.addEventListener('click', () => {
      const y = st.start + (st.end - st.start) * (TARGET[k] / 3);
      window.scrollTo({ top: y, behavior: 'smooth' });
    }));

    // Slow idle rotation for the ring text
    gsap.to(ring, { rotation: 360, duration: 40, ease: 'none', repeat: -1, transformOrigin: '50% 50%' });

    // Desktop only: the watch leans toward the pointer
    if (desktopFx.matches && stage && wrap) {
      const tiltX = gsap.quickTo(wrap, 'rotationX', { duration: 0.9, ease: 'power3.out' });
      const tiltY = gsap.quickTo(wrap, 'rotationY', { duration: 0.9, ease: 'power3.out' });
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        tiltY(px * 14);
        tiltX(-py * 10);
      }, { passive: true });
      stage.addEventListener('pointerleave', () => { tiltX(0); tiltY(0); });
    }
  }

  /* ==========================================================================
     Home 2: advanced motion. Kinetic type, a cursor-reactive hero, scroll-velocity
     tickers, a pinned horizontal reel, a lens comparison, spotlight tiles, scroll-lit
     text, flip cards, animated rings, an iris lookbook and a carousel.
     ========================================================================== */
  const h2Motion = hasGSAP && !reduceMotion;
  const h2Fine = desktopFx.matches;
  const isRtl = () => root.getAttribute('dir') === 'rtl';

  // Split text into characters (hero) or words (manifesto). Runs before first paint.
  function splitChars(el) {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(' ').forEach((word, wi, arr) => {
      const w = document.createElement('span');
      w.className = 'h2-w';
      w.setAttribute('aria-hidden', 'true');
      [...word].forEach((ch) => {
        const c = document.createElement('span');
        c.className = 'h2-ch';
        c.textContent = ch;
        w.appendChild(c);
      });
      el.appendChild(w);
      if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
    });
  }

  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach((word, i) => {
      const s = document.createElement('span');
      s.className = 'h2-mword';
      s.textContent = word;
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
    return $$('.h2-mword', el);
  }

  function initH2Text() {
    const page = $('.h2-page');
    if (!page) return;
    if (!h2Motion) { page.classList.add('h2-static'); return; }
    page.classList.add('h2-pre');
    $$('[data-chars]', page).forEach(splitChars);
  }

  function initH2() {
    const page = $('.h2-page');
    if (!page) return;
    const motion = h2Motion;
    const fine = h2Fine;
    if (!motion) page.classList.add('h2-static');

    /* ---- 03 Reel: pinned horizontal track, cards turn as they pass the centre ---- */
    const reel = $('.h2-reel');
    const reelPin = $('.h2-reel-pin');
    const reelTrack = $('.h2-reel-track');
    if (motion && reel && reelTrack) {
      const cards = $$('.h2-card', reelTrack);
      const bar = $('.h2-reel-bar span', reelPin);
      const now = $('#reelNow');
      const travel = () => Math.max(0, reelTrack.scrollWidth - root.clientWidth);
      const tween = gsap.fromTo(reelTrack, { x: 0 }, { x: () => (isRtl() ? 1 : -1) * travel(), ease: 'none' });
      tween.eventCallback('onUpdate', () => {
        const vw = window.innerWidth;
        cards.forEach((card) => {
          const r = card.getBoundingClientRect();
          const d = ((r.left + r.width / 2) - vw / 2) / vw;          // about -0.5 .. 0.5 across the screen
          const a = Math.min(Math.abs(d), 1);
          gsap.set(card, { rotateY: gsap.utils.clamp(-24, 24, d * -48), scale: 1 - a * 0.08 });
        });
      });
      ScrollTrigger.create({
        trigger: reel, start: 'top top', end: () => '+=' + travel(), pin: reelPin, pinSpacing: true,
        animation: tween, scrub: 0.6, invalidateOnRefresh: true,
        onUpdate: (self) => {
          gsap.set(bar, { scaleX: self.progress });
          if (now) now.textContent = String(Math.min(cards.length, Math.floor(self.progress * cards.length * 0.999) + 1)).padStart(2, '0');
        },
      });
    }

    /* ---- 04 Lens study: drag, keyboard or click to compare; tint swatches ---- */
    const cmp = $('#h2Compare');
    if (cmp) {
      const setPos = (p) => {
        const v = Math.max(0, Math.min(100, p));
        cmp.style.setProperty('--pos', v.toFixed(1) + '%');
        cmp.setAttribute('aria-valuenow', String(Math.round(v)));
      };
      const fromEvent = (e) => {
        const r = cmp.getBoundingClientRect();
        return ((e.clientX - r.left) / r.width) * 100;
      };
      let dragging = false;
      cmp.addEventListener('pointerdown', (e) => { dragging = true; cmp.setPointerCapture(e.pointerId); setPos(fromEvent(e)); });
      cmp.addEventListener('pointermove', (e) => { if (dragging) setPos(fromEvent(e)); });
      const stop = () => { dragging = false; };
      cmp.addEventListener('pointerup', stop);
      cmp.addEventListener('pointercancel', stop);
      cmp.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const cur = parseFloat(cmp.getAttribute('aria-valuenow')) || 50;
        setPos(cur + (e.key === 'ArrowRight' ? 4 : -4));
      });
      $$('.h2-swatch', page).forEach((btn) => btn.addEventListener('click', () => {
        $$('.h2-swatch', page).forEach((b) => {
          b.classList.toggle('is-on', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
        cmp.style.setProperty('--tint', btn.dataset.tint);
      }));
      if (motion) {
        gsap.fromTo(cmp, { clipPath: 'circle(0% at 50% 50%)' }, {
          clipPath: 'circle(75% at 50% 50%)', duration: 1.8, ease: 'expo.inOut',
          scrollTrigger: { trigger: cmp, start: 'top 82%', once: true },
          onComplete: () => gsap.set(cmp, { clearProps: 'clipPath' }),
        });
      }
    }

    /* ---- 05 Bento: spotlight that follows the pointer, tilt on desktop ---- */
    $$('.h2-tile', page).forEach((tile) => {
      tile.addEventListener('pointermove', (e) => {
        const r = tile.getBoundingClientRect();
        tile.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        tile.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }, { passive: true });
      if (motion && fine) {
        gsap.set(tile, { transformPerspective: 900 });
        const rx = gsap.quickTo(tile, 'rotationX', { duration: 0.6, ease: 'power3.out' });
        const ry = gsap.quickTo(tile, 'rotationY', { duration: 0.6, ease: 'power3.out' });
        tile.addEventListener('pointermove', (e) => {
          const r = tile.getBoundingClientRect();
          rx(-((e.clientY - r.top) / r.height - 0.5) * 10);
          ry(((e.clientX - r.left) / r.width - 0.5) * 12);
        });
        tile.addEventListener('pointerleave', () => { rx(0); ry(0); });
      }
    });

    /* ---- 06 Manifesto: words light up as you scroll; photo drifts ---- */
    const manifesto = $('.h2-manifesto-text');
    if (motion && manifesto) {
      const words = splitWords(manifesto);
      gsap.fromTo(words, { opacity: 0.16 }, {
        opacity: 1, ease: 'none', stagger: 0.12,
        scrollTrigger: { trigger: manifesto, start: 'top 82%', end: 'bottom 48%', scrub: 0.6 },
      });
      gsap.fromTo('.h2-manifesto-img img', { scale: 1.26, yPercent: -7 }, {
        scale: 1.12, yPercent: 7, ease: 'none',
        scrollTrigger: { trigger: '.h2-manifesto', start: 'top bottom', end: 'bottom top', scrub: true },
      });
    }

    /* ---- 07 Timepieces: flip on hover (mouse) or tap / keyboard ---- */
    const setFlip = (card, on) => {
      card.classList.toggle('is-flipped', on);
      card.setAttribute('aria-pressed', String(on));
    };
    $$('.h2-flip', page).forEach((card) => {
      let pointer = 'mouse';
      card.addEventListener('pointerdown', (e) => { pointer = e.pointerType; });
      card.addEventListener('pointerenter', (e) => { if (fine && e.pointerType === 'mouse') setFlip(card, true); });
      card.addEventListener('pointerleave', (e) => { if (fine && e.pointerType === 'mouse') setFlip(card, false); });
      card.addEventListener('click', () => {
        if (!fine || pointer !== 'mouse') setFlip(card, !card.classList.contains('is-flipped'));
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlip(card, !card.classList.contains('is-flipped')); }
      });
    });

    /* ---- 08 Numbers: rings fill and counters climb once in view ---- */
    const ARC = 339.29;   // 2 * PI * 54
    $$('.h2-ring', page).forEach((ring, i) => {
      const arc = $('.h2-arc', ring);
      const num = $('.h2-ring-num strong', ring);
      const pct = parseFloat(ring.dataset.value) / 100;
      const target = parseFloat(ring.dataset.count);
      const dec = parseInt(ring.dataset.decimals || '0', 10);
      const suffix = ring.dataset.suffix || '';
      const show = (x) => { num.textContent = x.toFixed(dec) + suffix; };
      if (!motion) {
        arc.style.strokeDashoffset = String(ARC * (1 - pct));
        show(target);
        return;
      }
      const obj = { x: 0 };
      ScrollTrigger.create({
        trigger: ring, start: 'top 86%', once: true,
        onEnter: () => {
          gsap.to(arc, { strokeDashoffset: ARC * (1 - pct), duration: 2.2, ease: 'power3.out', delay: i * 0.12 });
          gsap.to(obj, { x: target, duration: 2.2, ease: 'power3.out', delay: i * 0.12, onUpdate: () => show(obj.x) });
        },
      });
    });

    /* ---- 09 Iris lookbook: pinned, each look opens from the centre like a lens ---- */
    const iris = $('#h2-iris');
    if (motion && iris) {
      const panels = $$('.h2-panel', iris);
      const looks = $$('.h2-looks li', iris);
      const bar = $('.h2-iris-progress span', iris);
      const tl = gsap.timeline({ paused: true });
      panels.slice(1).forEach((p, i) => {
        tl.to(p, { clipPath: 'circle(150% at 50% 50%)', duration: 1, ease: 'power2.inOut' }, i);
        tl.fromTo($('img', p), { scale: 1.3 }, { scale: 1, duration: 1.4, ease: 'power2.out' }, i);
      });
      tl.to({}, { duration: 0.6 });
      let look = -1;
      tl.eventCallback('onUpdate', () => {
        const k = Math.min(3, Math.round(tl.time()));
        if (k !== look) {
          look = k;
          looks.forEach((l, j) => l.classList.toggle('is-on', j === k));
        }
        if (bar) gsap.set(bar, { scaleX: tl.progress() });
      });
      ScrollTrigger.create({
        trigger: iris, start: 'top top', end: '+=320%', pin: $('.h2-iris-pin', iris), pinSpacing: true,
        animation: tl, scrub: 0.8, invalidateOnRefresh: true,
      });
    }

    /* ---- 10 Voices: carousel with buttons, dots, hover pause ---- */
    const quotes = $$('.h2-quote', page);
    const qDots = $$('.h2-q-dots button', page);
    const qWrap = $('.h2-quotes', page);
    if (quotes.length) {
      let qi = 0;
      let qTimer = 0;
      const showQuote = (k) => {
        qi = (k + quotes.length) % quotes.length;
        quotes.forEach((q, j) => { q.classList.toggle('is-on', j === qi); q.setAttribute('aria-hidden', String(j !== qi)); });
        qDots.forEach((d, j) => { d.classList.toggle('is-on', j === qi); d.setAttribute('aria-selected', String(j === qi)); });
      };
      const autoplay = () => {
        clearInterval(qTimer);
        if (motion) qTimer = setInterval(() => showQuote(qi + 1), 6500);
      };
      $$('.h2-q-btn', page).forEach((b) => b.addEventListener('click', () => {
        showQuote(qi + parseInt(b.dataset.dir, 10));
        autoplay();
      }));
      qDots.forEach((d, j) => d.addEventListener('click', () => { showQuote(j); autoplay(); }));
      if (qWrap) {
        qWrap.addEventListener('pointerenter', () => clearInterval(qTimer));
        qWrap.addEventListener('pointerleave', autoplay);
      }
      showQuote(0);
      autoplay();
    }
  }

  /* ==========================================================================
     Contact page (pages/contact.html)
     ========================================================================== */

  /* Interactive pieces: form validation, live hours, showroom tabs, FAQ, spotlight */
  function initContactPage() {
    if (!$('.contact-page')) return;

    /* --- Form: floating labels, custom validation, live progress --- */
    const ctForm = $('#ctForm');
    if (ctForm) {
      const fields = {
        name: {
          input: $('#ctName'), wrap: $('#ctNameWrap'), err: $('#ctNameErr'),
          check: (v) => (!v ? 'Please enter your name.' : v.length < 2 ? 'Your name needs at least 2 characters.' : ''),
        },
        email: {
          input: $('#ctEmail'), wrap: $('#ctEmailWrap'), err: $('#ctEmailErr'),
          check: (v) => (!v ? 'Please enter your email address.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Please enter a valid email, for example name@example.com.' : ''),
        },
        topic: {
          input: $('#ctTopic'), wrap: $('#ctTopicWrap'), err: $('#ctTopicErr'),
          check: (v) => (!v ? 'Please choose a topic.' : ''),
        },
        message: {
          input: $('#ctMessage'), wrap: $('#ctMsgWrap'), err: $('#ctMsgErr'),
          check: (v) => (!v ? 'Please write your message.' : v.length < 10 ? 'Your message needs at least 10 characters.' : ''),
        },
      };
      const progress = $('#ctProgress');
      const doneEl = $('#ctDone');
      const countEl = $('#ctCount');
      const successEl = $('#ctSuccess');

      function paint(key, message) {
        const f = fields[key];
        f.wrap.classList.toggle('has-error', Boolean(message));
        f.wrap.classList.toggle('is-valid', !message && Boolean(f.input.value.trim()));
        f.input.setAttribute('aria-invalid', String(Boolean(message)));
        f.err.textContent = message;
      }

      function updateProgress() {
        const valid = Object.keys(fields).filter((k) => !fields[k].check(fields[k].input.value.trim())).length;
        progress.style.width = (valid / 4) * 100 + '%';
        doneEl.textContent = valid;
      }

      Object.keys(fields).forEach((key) => {
        const f = fields[key];
        const evt = key === 'topic' ? 'change' : 'input';
        f.input.addEventListener(evt, () => {
          if (key === 'topic') f.wrap.classList.toggle('is-filled', Boolean(f.input.value));
          if (f.wrap.classList.contains('has-error')) paint(key, f.check(f.input.value.trim()));
          if (key === 'message') countEl.textContent = f.input.value.length + ' / 400';
          updateProgress();
        });
        f.input.addEventListener('blur', () => {
          if (f.input.value.trim() || key === 'topic') paint(key, f.check(f.input.value.trim()));
        });
      });

      ctForm.addEventListener('submit', (e) => {
        e.preventDefault();
        let firstBad = null;
        Object.keys(fields).forEach((key) => {
          const message = fields[key].check(fields[key].input.value.trim());
          paint(key, message);
          if (message && !firstBad) firstBad = fields[key].input;
        });
        updateProgress();
        if (firstBad) { firstBad.focus(); return; }
        ctForm.hidden = true;
        successEl.hidden = false;
        ctForm.closest('.ct-form-card').querySelector('.ct-progress').hidden = true;
        ctForm.closest('.ct-form-card').querySelector('.ct-progress-text').hidden = true;
      });

      $('#ctAgain').addEventListener('click', () => {
        ctForm.reset();
        ctForm.hidden = false;
        successEl.hidden = true;
        Object.keys(fields).forEach((k) => { fields[k].wrap.classList.remove('has-error', 'is-valid', 'is-filled'); fields[k].err.textContent = ''; });
        countEl.textContent = '0 / 400';
        ctForm.closest('.ct-form-card').querySelector('.ct-progress').hidden = false;
        ctForm.closest('.ct-form-card').querySelector('.ct-progress-text').hidden = false;
        updateProgress();
      });
    }

    /* --- Chat button: send the visitor to the form --- */
    const chatBtn = $('[data-chat]');
    if (chatBtn) {
      chatBtn.addEventListener('click', () => {
        const name = $('#ctName');
        if (name) { name.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => name.focus({ preventScroll: true }), 500); }
      });
    }

    /* --- Live store hours: open/closed status, today highlight, day-progress ring --- */
    const statusEl = $('#ctStatus');
    const nowEl = $('#ctNow');
    const nextEl = $('#ctNext');
    const ring = $('#ctRing');
    const HOURS = {
      0: [11 * 60, 18 * 60], 1: [10 * 60, 21 * 60], 2: [10 * 60, 21 * 60], 3: [10 * 60, 21 * 60],
      4: [10 * 60, 21 * 60], 5: [10 * 60, 22 * 60], 6: [10 * 60, 22 * 60],
    };
    const fmt = (m) => {
      const h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      return h12 + ':' + String(mm).padStart(2, '0') + ' ' + ap;
    };
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // The store is in New York, so status is worked out in its time zone, not the visitor's
    const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const storeClock = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
    });

    function updateHours() {
      const now = new Date();
      const parts = {};
      storeClock.formatToParts(now).forEach((p) => { parts[p.type] = p.value; });
      const day = WEEKDAYS[parts.weekday];
      const mins = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
      const [open, close] = HOURS[day];

      $$('.ct-hours li').forEach((li) => li.classList.toggle('is-today', Number(li.dataset.day) === day));
      if (nowEl) nowEl.textContent = fmt(mins);

      let pct = 0;
      if (mins >= open && mins < close) {
        pct = ((mins - open) / (close - open)) * 100;
        statusEl.className = 'ct-status-pill is-open';
        statusEl.innerHTML = '<i class="fa-solid fa-circle"></i> Open now';
        nextEl.textContent = 'Closes today at ' + fmt(close);
      } else {
        statusEl.className = 'ct-status-pill is-closed';
        statusEl.innerHTML = '<i class="fa-solid fa-circle"></i> Closed';
        if (mins < open) {
          nextEl.textContent = 'Opens today at ' + fmt(open);
        } else {
          const tomorrow = HOURS[(day + 1) % 7];
          nextEl.textContent = 'Opens ' + (dayNames[(day + 1) % 7]) + ' at ' + fmt(tomorrow[0]);
        }
      }
      if (ring) ring.style.strokeDashoffset = String(100 - pct);
    }
    updateHours();
    setInterval(updateHours, 30000);

    /* --- Showroom tabs: keyboard support and a sliding indicator --- */
    const tabs = $$('.ct-tab');
    const ind = $('#ctInd');
    const panel = $('#panel-rooms');
    const rooms = [
      { img: '../assets/images/lunara-04.webp', alt: 'Shopper with a tan handbag in a bright store', name: 'Flagship, Fashion Avenue', addr: '123 Fashion Avenue, New York, NY 10001', phone: '+1 555 123 4567', note: 'Walk-in styling, daily', park: 'Public garage, 2 min walk' },
      { img: '../assets/images/lunara-17.webp', alt: 'Woman with a handbag walking along a city street', name: 'Sunset Boulevard Studio', addr: '880 Sunset Boulevard, Los Angeles, CA 90028', phone: '+1 555 987 6543', note: 'Appointments on weekends', park: 'Valet at the front entrance' },
      { img: '../assets/images/lunara-12.webp', alt: 'Flat lay of a watch, leather shoes and sunglasses', name: 'Lunara London, Regent Lane', addr: '14 Regent Lane, London W1B 4EH', phone: '+44 20 7946 0123', note: 'Watch servicing on site', park: 'Underground parking, Regent Street' },
    ];
    const roomEls = {
      img: $('#ctRoomImg'), name: $('#ctRoomName'), addr: $('#ctRoomAddr'),
      phone: $('#ctRoomPhone'), note: $('#ctRoomNote'), park: $('#ctRoomPark'),
    };

    function placeIndicator(tab) {
      if (!ind || !tab) return;
      ind.style.left = tab.offsetLeft + 'px';
      ind.style.width = tab.offsetWidth + 'px';
    }

    function showRoom(i, animate) {
      const r = rooms[i];
      tabs.forEach((t, idx) => {
        t.setAttribute('aria-selected', String(idx === i));
        t.tabIndex = idx === i ? 0 : -1;
      });
      placeIndicator(tabs[i]);
      panel.setAttribute('aria-labelledby', tabs[i].id);
      roomEls.img.src = r.img;
      roomEls.img.alt = r.alt;
      roomEls.name.textContent = r.name;
      roomEls.addr.textContent = r.addr;
      roomEls.phone.textContent = r.phone;
      roomEls.note.textContent = r.note;
      roomEls.park.textContent = r.park;
      if (animate && hasGSAP && !reduceMotion) {
        gsap.fromTo(panel.querySelector('.ct-room-info'), { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: .6, ease: 'power3.out' });
        gsap.fromTo(panel.querySelector('.ct-room-photo'), { scale: .94, opacity: .4 }, { scale: 1, opacity: 1, duration: .8, ease: 'power3.out' });
      }
    }

    if (tabs.length && ind && panel) {
      if (!reduceMotion) ind.style.transition = 'left .55s cubic-bezier(.22,.61,.36,1), width .55s cubic-bezier(.22,.61,.36,1)';
      tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => showRoom(i, true));
        tab.addEventListener('keydown', (e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          e.preventDefault();
          const next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
          tabs[next].focus();
          showRoom(next, true);
        });
      });
      showRoom(0, false);
      window.addEventListener('resize', () => placeIndicator(tabs[Number($('[aria-selected="true"]', $('.ct-tabs')).dataset.room)]));
    }

    /* --- FAQ: only one answer open at a time --- */
    const faqItems = $$('.ct-faq details');
    faqItems.forEach((d) => {
      d.addEventListener('toggle', () => {
        if (d.open) faqItems.forEach((o) => { if (o !== d) o.open = false; });
      });
    });

    /* --- Channel cards: cursor spotlight (all) and gentle tilt (desktop) --- */
    $$('.ct-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
        card.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
        if (hasGSAP && !reduceMotion && desktopFx.matches) {
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          gsap.to(card, { rotationY: px * 8, rotationX: -py * 8, duration: .5, ease: 'power2.out', transformPerspective: 900 });
        }
      });
      card.addEventListener('pointerleave', () => {
        if (hasGSAP && !reduceMotion) gsap.to(card, { rotationX: 0, rotationY: 0, duration: .8, ease: 'elastic.out(1, .6)' });
      });
    });
  }

  /* Home 1 hero: the model drifts slower than the page and the wordmark drifts faster, for depth */
  function initFashHero() {
    if (!$('.hero-fash') || !hasGSAP || reduceMotion) return;
    const range = { trigger: '.hero-fash', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to('.fash-model-wrap', { yPercent: -7, ease: 'none', scrollTrigger: range });
    gsap.to('.fash-title', { yPercent: 16, ease: 'none', scrollTrigger: range });
    gsap.to('.fash-copy', { yPercent: -10, opacity: 0.35, ease: 'none', scrollTrigger: range });
  }

  /* Hero product tiles drift gently toward the cursor (desktop with a fine pointer only) */
  function initFashTiles() {
    const card = $('.fash-card');
    if (!card || reduceMotion || !window.matchMedia('(hover: hover) and (min-width: 992px)').matches) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const loop = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      card.style.setProperty('--mx', cx.toFixed(3));
      card.style.setProperty('--my', cy.toFixed(3));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(loop) : 0;
    };
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    card.addEventListener('pointerleave', () => {
      tx = 0; ty = 0;
      if (!raf) raf = requestAnimationFrame(loop);
    });
  }

  /* Motion for the contact page (GSAP + ScrollTrigger). Runs after load. */
  function initContactMotion() {
    if (!$('.contact-page') || !hasGSAP || reduceMotion) {
      const route = $('#ctRoute');
      if (route) route.style.strokeDashoffset = '0';
      return;
    }

    // Hero: headline lines rise out of their masks
    gsap.from('.ct-hero-title .bp-line', { yPercent: 110, duration: 1.1, stagger: 0.14, ease: 'power4.out', delay: 0.2 });

    // Channels: cards rise and tip into place
    gsap.from('.ct-channel-grid .ct-card', {
      y: 70, rotationX: -10, opacity: 0, transformPerspective: 900, transformOrigin: '50% 100%',
      duration: 1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: '.ct-channel-grid', start: 'top 80%', once: true },
    });

    // Form card: slides in and the perks list fades in
    gsap.from('.ct-perks li', {
      x: -30, opacity: 0, duration: .8, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.ct-perks', start: 'top 85%', once: true },
    });

    // Hours: rows slide in one after another
    gsap.from('.ct-hours li', {
      x: -36, opacity: 0, duration: .7, ease: 'power3.out', stagger: 0.07,
      scrollTrigger: { trigger: '.ct-hours', start: 'top 82%', once: true },
    });

    // FAQ: questions rise in order
    gsap.from('.ct-faq details', {
      y: 24, opacity: 0, duration: .7, ease: 'power3.out', stagger: 0.09,
      scrollTrigger: { trigger: '.ct-faq', start: 'top 85%', once: true },
    });

    // Showroom panel: rises as it enters
    gsap.from('.ct-room-panel', {
      y: 60, opacity: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.ct-room-panel', start: 'top 85%', once: true },
    });
  }

  /* ==========================================================================
     About page (pages/about.html): word split, GSAP motion, voices, tilt cards.
     Transforms and opacity only; pointer work is rAF-wrapped; desktop-only tilt
     and cursor light are gated by desktopFx; reduced motion shows the final state.
     ========================================================================== */

  /* Split the statement into words before first paint (only when motion will run) */
  function initAboutSplit() {
    if (!$('.about-page') || !hasGSAP || reduceMotion) return;
    $$('.ab-words').forEach((el) => {
      const words = el.textContent.trim().split(/\s+/);
      el.setAttribute('aria-label', words.join(' '));
      el.textContent = '';
      words.forEach((word, i) => {
        const span = document.createElement('span');
        span.className = 'ab-word';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = word;
        el.appendChild(span);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
    });
  }

  /* GSAP motion for the About page. Runs after load, with the loader already lifted. */
  function initAboutMotion() {
    if (!$('.about-page') || !hasGSAP || reduceMotion) return;

    const wide = window.matchMedia('(min-width: 768px)').matches;

    // 01 Hero: headline lines rise from their masks, the arch and tiles float in, the badge turns in
    gsap.from('.ab-hero-title .ab-line', { yPercent: 110, duration: 1.1, stagger: 0.14, ease: 'power4.out', delay: 0.2 });
    gsap.from('.ab-arch', { y: 80, opacity: 0, scale: 0.94, duration: 1.4, ease: 'power3.out', delay: 0.3 });
    gsap.from('.ab-tile', { y: 60, rotation: -6, opacity: 0, duration: 1.1, ease: 'back.out(1.4)', stagger: 0.18, delay: 0.7 });
    gsap.from('.ab-badge', { scale: 0, rotation: -90, duration: 1, ease: 'back.out(1.7)', delay: 1.1 });

    // Hero tiles drift against the pointer (desktop only)
    const visual = $('.ab-hero-visual');
    if (visual && desktopFx.matches) {
      const moveArch = gsap.quickTo('.ab-arch', 'x', { duration: 0.9, ease: 'power3.out' });
      const moveArchY = gsap.quickTo('.ab-arch', 'y', { duration: 0.9, ease: 'power3.out' });
      const moveA = gsap.quickTo('.ab-tile-a', 'x', { duration: 0.7, ease: 'power3.out' });
      const moveAY = gsap.quickTo('.ab-tile-a', 'y', { duration: 0.7, ease: 'power3.out' });
      const moveB = gsap.quickTo('.ab-tile-b', 'x', { duration: 0.7, ease: 'power3.out' });
      const moveBY = gsap.quickTo('.ab-tile-b', 'y', { duration: 0.7, ease: 'power3.out' });
      visual.addEventListener('pointermove', (e) => {
        const r = visual.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        moveArch(px * -14); moveArchY(py * -10);
        moveA(px * 34); moveAY(py * 26);
        moveB(px * -26); moveBY(py * -18);
      });
      visual.addEventListener('pointerleave', () => {
        moveArch(0); moveArchY(0); moveA(0); moveAY(0); moveB(0); moveBY(0);
      });
    }

    // 03 Story: each word lights up as you scroll, and the gold rule draws across
    gsap.set('.ab-word', { opacity: 0.16 });
    gsap.to('.ab-word', {
      opacity: 1, ease: 'none', stagger: 0.12,
      scrollTrigger: { trigger: '.ab-statement', start: 'top 82%', end: 'bottom 48%', scrub: true },
    });
    gsap.fromTo('.ab-rule', { scaleX: 0 }, {
      scaleX: 1, duration: 1.4, ease: 'power3.out',
      scrollTrigger: { trigger: '.ab-story', start: 'top 60%', once: true },
    });

    // 04 Timeline: the gold line draws down as you scroll; milestones slide in from their side
    gsap.fromTo('.ab-tl-fill', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: '.ab-tl', start: 'top 70%', end: 'bottom 60%', scrub: 0.4 },
    });
    $$('.ab-tl-item').forEach((item) => {
      const dx = wide ? (item.classList.contains('is-left') ? -60 : 60) : 0;
      const dy = wide ? 0 : 40;
      gsap.from(item, {
        x: dx, y: dy, opacity: 0, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: item, start: 'top 82%', once: true },
      });
      gsap.from(item.querySelector('.ab-tl-node'), {
        scale: 0, duration: 0.6, ease: 'back.out(2)',
        scrollTrigger: { trigger: item, start: 'top 80%', once: true },
      });
    });

    // 06 Craft: title lines rise, the list fills in, the dark panel's close-up rises
    gsap.from('.ab-craft-title .ab-line', {
      yPercent: 110, duration: 1.1, stagger: 0.14, ease: 'power4.out',
      scrollTrigger: { trigger: '.ab-craft', start: 'top 75%', once: true },
    });
    gsap.from('.ab-craft-list li', {
      x: -30, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.ab-craft-list', start: 'top 85%', once: true },
    });
    gsap.from('.ab-craft-b', {
      y: 90, opacity: 0, duration: 1.2, ease: 'power3.out',
      scrollTrigger: { trigger: '.ab-craft-media', start: 'top 80%', once: true },
    });

    // 07 Mix: the donut segments draw in one after another; the legend slides in
    gsap.fromTo('.ab-ring-seg', { strokeDasharray: '0 100' }, {
      strokeDasharray: (i, el) => el.dataset.dash,
      duration: 1.6, ease: 'power3.out', stagger: 0.18,
      scrollTrigger: { trigger: '.ab-mix', start: 'top 75%', once: true },
    });
    gsap.from('.ab-legend li', {
      x: 30, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.ab-legend', start: 'top 85%', once: true },
    });

    // 08 Process: the sticky photo swaps and the active step lights up as each step reaches the middle
    const proc = $('.ab-process');
    const procSteps = $$('.ab-step');
    const procImgs = $$('.ab-proc-frame img');
    const procTag = $('.ab-proc-tag');
    if (proc && procSteps.length && desktopFx.matches) {
      proc.classList.add('has-js');
      const setActive = (i) => {
        procSteps.forEach((st, n) => st.classList.toggle('is-on', n === i));
        procImgs.forEach((im, n) => im.classList.toggle('is-on', n === i));
        if (procTag) procTag.textContent = procSteps[i].dataset.name || '';
      };
      procSteps.forEach((step, i) => {
        ScrollTrigger.create({
          trigger: step, start: 'top 55%', end: 'bottom 55%',
          onToggle: (self) => { if (self.isActive) setActive(i); },
        });
      });
    }

    // 09 Team: cards rise and tip into place, one after another
    gsap.from('.ab-person', {
      y: 80, opacity: 0, rotationX: -12, transformPerspective: 900, transformOrigin: '50% 100%',
      duration: 1, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: { trigger: '.ab-team-grid', start: 'top 80%', once: true },
    });

    // 10 Lookbook: tiles rise in a staggered wave, each photo keeps its own parallax
    gsap.from('.ab-look-tile', {
      y: 80, opacity: 0, scale: 0.96, duration: 1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: '.ab-look-grid', start: 'top 80%', once: true },
    });

    // 11 Promise: pledge cards rise and tip into place
    gsap.from('.ab-pledge', {
      y: 70, opacity: 0, rotationX: -10, transformPerspective: 900, transformOrigin: '50% 100%',
      duration: 1, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: { trigger: '.ab-pledges', start: 'top 80%', once: true },
    });

    // 12 FAQ: questions rise in order
    gsap.from('.ab-faq-item', {
      y: 30, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.ab-faq-list', start: 'top 85%', once: true },
    });

    // 13 Closing: the voice card and sign-up card rise as they enter
    gsap.from('.ab-voice-card', {
      y: 60, opacity: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.ab-close-grid', start: 'top 80%', once: true },
    });
    gsap.from('.ab-cta-card', {
      y: 60, opacity: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.ab-closing', start: 'top 70%', once: true },
    });
  }

  /* Pointer work for the About page: voices carousel (all modes), tilt and cursor light (desktop) */
  function initAboutInteractive() {
    if (!$('.about-page')) return;

    // FAQ: opening one question closes the others
    const abFaq = $$('.ab-faq-list details');
    abFaq.forEach((d) => {
      d.addEventListener('toggle', () => {
        if (d.open) abFaq.forEach((o) => { if (o !== d) o.open = false; });
      });
    });

    // Voices: rotate every 6 seconds (not under reduced motion), pause on hover, dots jump
    const quotes = $$('.ab-quote');
    const dots = $$('.ab-q-dot');
    const section = $('.ab-closing');
    if (quotes.length) {
      let index = 0;
      let timer = null;
      let paused = false;

      function schedule() {
        clearTimeout(timer);
        if (reduceMotion || paused) return;
        timer = setTimeout(() => show(index + 1), 6000);
      }

      function show(i) {
        index = (i + quotes.length) % quotes.length;
        quotes.forEach((q, n) => {
          const on = n === index;
          q.classList.toggle('is-on', on);
          q.setAttribute('aria-hidden', String(!on));
        });
        dots.forEach((d, n) => {
          const on = n === index;
          d.classList.toggle('is-on', on);
          d.setAttribute('aria-pressed', String(on));
        });
        schedule();
      }

      dots.forEach((dot, n) => dot.addEventListener('click', () => show(n)));

      if (section) {
        section.addEventListener('pointerenter', () => { paused = true; clearTimeout(timer); });
        section.addEventListener('pointerleave', () => { paused = false; schedule(); });
      }
      schedule();
    }

    // Team cards: tilt toward the cursor and light up (desktop with a mouse only)
    if (hasGSAP && desktopFx.matches) {
      $$('.ab-person-in').forEach((card) => {
        gsap.set(card, { transformPerspective: 900, transformOrigin: '50% 50%' });
        const tiltX = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
        const tiltY = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          tiltX((0.5 - py) * 10);
          tiltY((px - 0.5) * 12);
          requestAnimationFrame(() => {
            card.style.setProperty('--mx', `${px * 100}%`);
            card.style.setProperty('--my', `${py * 100}%`);
          });
        });
        card.addEventListener('pointerleave', () => { tiltX(0); tiltY(0); });
      });
    }
  }

  /* ==========================================================================
     Products page (pages/services.html): catalogue, details dialog, cart drawer,
     wish list, fit finder, materials tabs and bundles. Shopping state is kept in
     localStorage for this viewer only (wrapped in try/catch).
     ========================================================================== */
  const PRODUCTS = [
    { id: 's1', cat: 'sunglasses', catLabel: 'Sunglasses', name: 'Aurora Round', price: 129, was: 160, rating: 4.8, reviews: 214, tag: 'Bestseller', img: 'lunara-33', material: 'Acetate', desc: 'A soft round silhouette cut from layered acetate. Light on the nose, with lenses that cut glare on bright days.', colors: [{ n: 'Tortoise', c: '#7A4A2B' }, { n: 'Black', c: '#1A1412' }, { n: 'Gold', c: '#C9A46A' }], specs: [['Frame', 'Acetate'], ['Lens', 'UV400 polarised'], ['Width', '142 mm']] },
    { id: 's2', cat: 'sunglasses', catLabel: 'Sunglasses', name: 'Noir Oversized', price: 149, rating: 4.7, reviews: 168, tag: 'New', img: 'lunara-06', material: 'Acetate', desc: 'Wide, confident lenses with a slim temple. Built for the days you want to be seen without trying too hard.', colors: [{ n: 'Black', c: '#1A1412' }, { n: 'Caramel', c: '#8A5A34' }], specs: [['Frame', 'Acetate'], ['Lens', 'UV400'], ['Width', '146 mm']] },
    { id: 's3', cat: 'sunglasses', catLabel: 'Sunglasses', name: 'Lumen Cat-Eye', price: 139, rating: 4.9, reviews: 97, img: 'lunara-15', material: 'Acetate', desc: 'A lifted outer corner and a sculpted rim. A polished look that works with tailoring and denim alike.', colors: [{ n: 'Black', c: '#1A1412' }, { n: 'Rose', c: '#B98376' }], specs: [['Frame', 'Acetate'], ['Lens', 'UV400'], ['Width', '138 mm']] },
    { id: 's4', cat: 'sunglasses', catLabel: 'Sunglasses', name: 'Dune Square', price: 119, rating: 4.6, reviews: 131, tag: 'Limited', img: 'lunara-24', material: 'Acetate', desc: 'Crisp square lines in a warm matte finish. A structured frame that keeps its shape through long days.', colors: [{ n: 'Sand', c: '#C8B08A' }, { n: 'Espresso', c: '#2A1D15' }], specs: [['Frame', 'Acetate'], ['Lens', 'UV400'], ['Width', '144 mm']] },
    { id: 'b1', cat: 'belts', catLabel: 'Belts', name: 'Cognac Classic Belt', price: 89, rating: 4.8, reviews: 302, tag: 'Bestseller', img: 'lunara-web (10)', material: 'Full-grain leather', desc: 'Full-grain leather with a brushed gold buckle. Stitched edges and a clean keeper for everyday trousers.', colors: [{ n: 'Cognac', c: '#8B4A24' }, { n: 'Black', c: '#1A1412' }], sizes: ['S', 'M', 'L', 'XL'], specs: [['Material', 'Full-grain leather'], ['Width', '35 mm'], ['Buckle', 'Brushed gold tone']] },
    { id: 'b2', cat: 'belts', catLabel: 'Belts', name: 'Espresso Braided Belt', price: 84, rating: 4.5, reviews: 88, img: 'lunara-04', material: 'Woven leather', desc: 'A woven leather strap that softens a tailored look, finished with a brushed steel buckle.', colors: [{ n: 'Espresso', c: '#2A1D15' }, { n: 'Tan', c: '#B08D5B' }], sizes: ['S', 'M', 'L', 'XL'], specs: [['Material', 'Woven leather'], ['Width', '32 mm'], ['Buckle', 'Brushed steel']] },
    { id: 'b3', cat: 'belts', catLabel: 'Belts', name: 'Gold Buckle Belt', price: 110, rating: 4.7, reviews: 150, tag: 'New', img: 'lunara-02', material: 'Calfskin', desc: 'An oversized gold-tone buckle on smooth calfskin. A statement piece with a quiet edge.', colors: [{ n: 'Tan', c: '#B08D5B' }, { n: 'Black', c: '#1A1412' }], sizes: ['S', 'M', 'L', 'XL'], specs: [['Material', 'Calfskin'], ['Width', '38 mm'], ['Buckle', 'Gold tone']] },
    { id: 'b4', cat: 'belts', catLabel: 'Belts', name: 'Woven Everyday Belt', price: 72, was: 80, rating: 4.4, reviews: 64, img: 'lunara-14', material: 'Woven cotton and leather', desc: 'A lightweight woven belt with leather tips. Easy to wear from the office to the weekend.', colors: [{ n: 'Sand', c: '#C8B08A' }, { n: 'Black', c: '#1A1412' }], sizes: ['S', 'M', 'L', 'XL'], specs: [['Material', 'Woven cotton, leather tips'], ['Width', '30 mm'], ['Buckle', 'Matte black']] },
    { id: 'c1', cat: 'caps', catLabel: 'Caps', name: 'Halden Structured Cap', price: 49, rating: 4.8, reviews: 241, tag: 'Bestseller', img: 'lunara-19', material: 'Cotton twill', desc: 'A structured crown with a curved brim that holds its shape. Adjustable strap for an easy fit.', colors: [{ n: 'Black', c: '#1A1412' }, { n: 'Sand', c: '#D8C6B0' }, { n: 'Navy', c: '#1F2A3A' }], specs: [['Material', 'Cotton twill'], ['Fit', 'Adjustable strap'], ['Crown', 'Structured']] },
    { id: 'c2', cat: 'caps', catLabel: 'Caps', name: 'Noir Six-Panel', price: 45, rating: 4.6, reviews: 112, img: 'lunara-20', material: 'Cotton twill', desc: 'A classic six-panel cap with a soft finish and a low profile. Works with everything in the wardrobe.', colors: [{ n: 'Black', c: '#1A1412' }, { n: 'Charcoal', c: '#3A3A3A' }], specs: [['Material', 'Cotton twill'], ['Fit', 'Adjustable strap'], ['Crown', 'Six-panel']] },
    { id: 'c3', cat: 'caps', catLabel: 'Caps', name: 'Relax Fit Cap', price: 42, was: 48, rating: 4.5, reviews: 70, img: 'lunara-13', material: 'Brushed cotton', desc: 'A relaxed, unstructured crown for a casual look. Soft to the touch and easy to pack.', colors: [{ n: 'Black', c: '#1A1412' }, { n: 'Olive', c: '#5B6446' }], specs: [['Material', 'Brushed cotton'], ['Fit', 'Adjustable strap'], ['Crown', 'Unstructured']] },
    { id: 'c4', cat: 'caps', catLabel: 'Caps', name: 'Sky Linen Cap', price: 39, rating: 4.3, reviews: 40, tag: 'New', img: 'lunara-32', material: 'Linen', desc: 'A breathable linen cap for sun and summer days. Light colours that look fresh all season.', colors: [{ n: 'Sky', c: '#A9C3D9' }, { n: 'White', c: '#F4F0E8' }], specs: [['Material', 'Linen'], ['Fit', 'Adjustable strap'], ['Crown', 'Unstructured']] },
    { id: 'w1', cat: 'watches', catLabel: 'Watches', name: 'Ambassador 1959', price: 289, rating: 4.9, reviews: 188, tag: 'Bestseller', img: 'about-gold-watch', material: 'Steel and leather', desc: 'A slim 40 mm case with a textured dial and a date window at three. Sapphire-coated crystal and a leather strap.', colors: [{ n: 'Rose gold', c: '#B8895A' }, { n: 'Steel', c: '#C9CCD1' }], specs: [['Movement', 'Quartz'], ['Case', '40 mm'], ['Warranty', 'Two years']] },
    { id: 'w2', cat: 'watches', catLabel: 'Watches', name: 'Ambassador 1921', price: 265, rating: 4.8, reviews: 112, img: 'about-suit-watch', material: 'Steel and leather', desc: 'A clean white dial with fine guilloché texture, a steel case and a tan leather strap for everyday wear.', colors: [{ n: 'Silver', c: '#C9CCD1' }, { n: 'Rose', c: '#B8895A' }], specs: [['Movement', 'Quartz'], ['Case', '39 mm'], ['Warranty', 'Two years']] },
    { id: 'w3', cat: 'watches', catLabel: 'Watches', name: 'Ambassador 1863', price: 310, rating: 4.7, reviews: 76, tag: 'Limited', img: 'lunara-web (2)', material: 'Steel and leather', desc: 'A black dial with Roman numerals in rose gold and a slim case that sits easily under a cuff.', colors: [{ n: 'Black', c: '#1A1412' }, { n: 'Gold', c: '#C9A46A' }], specs: [['Movement', 'Quartz'], ['Case', '40 mm'], ['Warranty', 'Two years']] },
    { id: 'w4', cat: 'watches', catLabel: 'Watches', name: 'Gold Dial Edition', price: 349, rating: 4.9, reviews: 33, tag: 'Limited', img: 'lunara-21', material: 'Gold PVD steel', desc: 'Our limited gold-dial edition with a red leather strap. Numbered and sealed in a presentation box.', colors: [{ n: 'Gold', c: '#C9A46A' }, { n: 'Steel', c: '#C9CCD1' }], specs: [['Movement', 'Quartz'], ['Case', '40 mm gold PVD'], ['Warranty', 'Two years']] }
  ];
  const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
  const CARD_STYLE = { sunglasses: 'arch', belts: 'arch', caps: 'arch', watches: 'arch' };
  const FIT = {
    round: { id: 's2', why: 'Angular lines balance a round face and add definition.' },
    square: { id: 's1', why: 'Soft round frames ease the edges of a strong jaw.' },
    oval: { id: 's4', why: 'Oval faces suit most shapes, so a structured square keeps the look sharp.' },
    heart: { id: 's3', why: 'A lifted outer corner balances a narrow chin.' }
  };
  const CART_KEY = 'lunara-cart';
  const WISH_KEY = 'lunara-wish';

  const storeGet = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : fallback; } catch (e) { return fallback; } };
  const storeSet = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} };
  const getCart = () => storeGet(CART_KEY, []);
  const setCart = (cart) => storeSet(CART_KEY, cart);
  const getWish = () => storeGet(WISH_KEY, []);
  const isWished = (id) => getWish().includes(id);
  const money = (n) => '$' + n;

  function starsHTML(rating) {
    let out = '';
    for (let i = 1; i <= 5; i++) {
      const cls = rating >= i ? 'fa-solid fa-star' : (rating >= i - 0.5 ? 'fa-solid fa-star-half-stroke' : 'fa-regular fa-star');
      out += `<i class="${cls}" aria-hidden="true"></i>`;
    }
    return out;
  }

  function toast(msg) {
    const t = $('#prToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  function updateBadges() {
    const count = getCart().reduce((sum, line) => sum + line.qty, 0);
    const saved = getWish().length;
    $$('[data-cart-count]').forEach((el) => { el.textContent = String(count); });
    $$('[data-wish-count]').forEach((el) => { el.textContent = String(saved); });
  }

  const HEART_PATH = 'M12 20.6s-7.6-4.5-9.4-9.2C1.4 8.5 3.3 4.9 7 4.9c2.2 0 3.6 1.2 5 3.1 1.4-1.9 2.8-3.1 5-3.1 3.7 0 5.6 3.6 4.4 6.5-1.8 4.7-9.4 9.2-9.4 9.2z';
  function heartSVG(on) {
    return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="${HEART_PATH}" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  }

  function syncWish(id) {
    const on = isWished(id);
    $$(`[data-wish="${id}"]`).forEach((el) => {
      el.setAttribute('aria-pressed', String(on));
      const icon = el.querySelector('.hi');
      if (icon) icon.innerHTML = heartSVG(on);
    });
  }

  function toggleWish(id) {
    const p = PRODUCT_BY_ID[id];
    let wish = getWish();
    const on = !wish.includes(id);
    wish = on ? [...wish, id] : wish.filter((x) => x !== id);
    storeSet(WISH_KEY, wish);
    syncWish(id);
    updateBadges();
    renderWishPage();
    toast(on ? `${p.name} saved to your wish list` : `${p.name} removed from your wish list`);
  }

  function addToCart(id, color, size, qty = 1, quiet = false) {
    const p = PRODUCT_BY_ID[id];
    if (!p) return;
    const opt = { color: color || p.colors[0].n, size: size || (p.sizes ? p.sizes[1] : '') };
    const key = `${id}|${opt.color}|${opt.size}`;
    const cart = getCart();
    const line = cart.find((l) => l.key === key);
    if (line) line.qty = Math.min(line.qty + qty, 10);
    else cart.push({ key, id, color: opt.color, size: opt.size, qty: Math.min(qty, 10) });
    setCart(cart);
    renderCart();
    updateBadges();
    if (!quiet) toast(`${p.name} added to your cart`);
  }

  function changeLine(key, delta) {
    const cart = getCart().map((l) => (l.key === key ? { ...l, qty: Math.min(10, l.qty + delta) } : l)).filter((l) => l.qty > 0);
    setCart(cart);
    renderCart();
    updateBadges();
  }

  function removeLine(key) {
    setCart(getCart().filter((l) => l.key !== key));
    renderCart();
    updateBadges();
  }

  function renderCart() {
    renderCartPage();
    const list = $('#cartItems');
    if (!list) return;
    const cart = getCart();
    let total = 0;
    if (!cart.length) {
      list.innerHTML = '<li class="cart-empty">Your cart is empty. Add a piece you love.</li>';
    } else {
      list.innerHTML = cart.map((l) => {
        const p = PRODUCT_BY_ID[l.id];
        total += p.price * l.qty;
        const opts = [l.color, l.size].filter(Boolean).join(' · ');
        return `<li class="cart-item">
          <img src="../assets/images/${p.img}.webp" alt="">
          <div>
            <p class="ci-name">${p.name}</p>
            <p class="ci-opts">${opts}</p>
            <div class="ci-qty">
              <button type="button" data-cart-qty="${l.key}" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
              <output>${l.qty}</output>
              <button type="button" data-cart-qty="${l.key}" data-delta="1" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="ci-remove" data-cart-remove="${l.key}">Remove</button>
          </div>
          <span class="ci-price">${money(p.price * l.qty)}</span>
        </li>`;
      }).join('');
    }
    const totalEl = $('#cartTotal');
    if (totalEl) totalEl.textContent = money(total);
  }

  function openCart() {
    const drawer = $('#cartDrawer');
    if (!drawer) return;
    renderCart();
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    $('#cartOverlay').classList.add('is-open');
    setTimeout(() => { const btn = $('[data-close-cart]', drawer); if (btn) btn.focus(); }, 350);
  }

  function closeCart() {
    const drawer = $('#cartDrawer');
    if (!drawer || !drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    $('#cartOverlay').classList.remove('is-open');
  }

  function cardHTML(p) {
    const style = CARD_STYLE[p.cat];
    const wished = isWished(p.id);
    const img = `<img src="../assets/images/${p.img}.webp" alt="${p.name}" loading="lazy">`;
    const tag = p.tag ? `<span class="pc-tag">${p.tag}</span>` : '';
    const heart = `<button type="button" class="pc-heart" data-wish="${p.id}" aria-pressed="${wished}" aria-label="Save ${p.name} to your wish list"><span class="hi">${heartSVG(wished)}</span></button>`;
    const quick = `<div class="pc-quick">
        <button type="button" class="pc-btn pc-btn-cart" data-add="${p.id}"><i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Add to cart</button>
        <button type="button" class="pc-btn pc-btn-view" data-view="${p.id}"><i class="fa-solid fa-eye" aria-hidden="true"></i> View details</button>
      </div>`;
    const swatches = p.colors.map((c) => `<span class="pc-swatch" style="--c: ${c.c}" title="${c.n}"></span>`).join('');
    const body = `<div class="pc-body">
        <p class="pc-cat">${p.catLabel}</p>
        <h3 class="pc-name">${p.name}</h3>
        <div class="pc-rating" role="img" aria-label="Rated ${p.rating} out of 5">${starsHTML(p.rating)}<span>${p.rating} &middot; ${p.reviews} reviews</span></div>
        <div class="pc-foot"><span class="pc-price">${money(p.price)}${p.was ? `<s>${money(p.was)}</s>` : ''}</span><span class="pc-swatches">${swatches}</span></div>
      </div>`;
    const inner = style === 'strip' || style === 'round'
      ? `<div class="pc-media">${img}${tag}${heart}</div><div class="pc-strip-copy">${body}${quick}</div>`
      : `<div class="pc-media">${img}${tag}${heart}${quick}</div>${body}`;
    return `<article class="pc pc-${style}" data-id="${p.id}">${inner}</article>`;
  }

  /* ---------- Shop: filters, sort, load more ---------- */
  const SHOP_PAGE = 8;
  const SHOP = { cat: 'all', price: 'all', rating: 0, colors: new Set(), sort: 'featured', shown: SHOP_PAGE };
  const CAT_LABEL = { sunglasses: 'Sunglasses', belts: 'Belts', caps: 'Caps', watches: 'Watches' };
  const PRICE_LABEL = { all: 'Any price', '0-50': 'Under $50', '50-150': '$50 to $150', '150-300': '$150 to $300', '300-999': '$300 and up' };
  const PRICE_BANDS = { '0-50': [0, 50], '50-150': [50, 150], '150-300': [150, 300], '300-999': [300, Infinity] };
  const COLOR_FAMILY = {
    Black: 'Black', Charcoal: 'Black',
    Tortoise: 'Brown', Caramel: 'Brown', Espresso: 'Brown', Cognac: 'Brown', Tan: 'Brown',
    Gold: 'Metal', 'Rose gold': 'Metal', Silver: 'Metal', Steel: 'Metal',
    Sand: 'Neutral', White: 'Neutral', Olive: 'Neutral', Rose: 'Neutral',
    Navy: 'Blue', Sky: 'Blue',
  };
  const FAMILY_HEX = { Black: '#1A1412', Brown: '#8B4A24', Neutral: '#D8C6B0', Metal: '#C9A46A', Blue: '#1F2A3A' };
  const HASH_CAT = { shop: 'all', sunglasses: 'sunglasses', belts: 'belts', caps: 'caps', watches: 'watches' };

  function shopList() {
    const sorters = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
      reviews: (a, b) => b.reviews - a.reviews,
    };
    const list = PRODUCTS.filter((p) => {
      if (SHOP.cat !== 'all' && p.cat !== SHOP.cat) return false;
      if (SHOP.price !== 'all') {
        const [lo, hi] = PRICE_BANDS[SHOP.price];
        if (p.price < lo || p.price > hi) return false;
      }
      if (p.rating < SHOP.rating) return false;
      if (SHOP.colors.size && !p.colors.some((c) => SHOP.colors.has(COLOR_FAMILY[c.n] || 'Neutral'))) return false;
      return true;
    });
    return sorters[SHOP.sort] ? list.sort(sorters[SHOP.sort]) : list;
  }

  function syncShopControls() {
    $$('.pr-bar-links a[data-cat]').forEach((a) => {
      const on = a.dataset.cat === SHOP.cat;
      a.classList.toggle('is-on', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    $$('.shop-color').forEach((b) => b.setAttribute('aria-pressed', String(SHOP.colors.has(b.dataset.color))));
    const sort = $('#shopSort');
    if (sort) sort.value = SHOP.sort;
  }

  function renderShopChips() {
    const chips = [];
    if (SHOP.cat !== 'all') chips.push({ key: 'cat', label: CAT_LABEL[SHOP.cat] });
    if (SHOP.price !== 'all') chips.push({ key: 'price', label: PRICE_LABEL[SHOP.price] });
    if (SHOP.rating) chips.push({ key: 'rating', label: `${SHOP.rating}+ stars` });
    SHOP.colors.forEach((c) => chips.push({ key: `color:${c}`, label: c }));
    $('#shopActive').innerHTML = chips.map((c) =>
      `<button type="button" class="shop-chip" data-chip="${c.key}">${c.label}<i class="fa-solid fa-xmark" aria-hidden="true"></i><span class="sr-only">Remove filter</span></button>`
    ).join('');
    const count = $('#shopFilterCount');
    if (count) count.textContent = chips.length ? `(${chips.length})` : '';
  }

  // fromIndex: cards from this position on are animated in (Infinity = no animation)
  function renderShop(fromIndex = 0) {
    const grid = $('#shopGrid');
    if (!grid) return;
    const list = shopList();
    const shown = list.slice(0, SHOP.shown);
    grid.innerHTML = shown.map(cardHTML).join('');
    $('#shopCount').textContent = `${list.length} ${list.length === 1 ? 'product' : 'products'}`;
    $('#shopTitle').textContent = SHOP.cat === 'all' ? 'Shop all' : CAT_LABEL[SHOP.cat];
    $('#shopMeta').textContent = list.length ? `Showing ${shown.length} of ${list.length}` : '';
    $('#shopMore').hidden = shown.length >= list.length;
    $('#shopEmpty').hidden = list.length > 0;
    grid.hidden = list.length === 0;
    renderShopChips();
    syncShopControls();

    if (hasGSAP && !reduceMotion) {
      const fresh = Array.from(grid.children).slice(fromIndex);
      if (fresh.length) gsap.from(fresh, { opacity: 0, y: 36, duration: 0.7, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
  }

  function setShopCat(cat) {
    SHOP.cat = cat;
    SHOP.shown = SHOP_PAGE;
    renderShop(0);
  }

  function shopFromHash() {
    const h = location.hash.slice(1);
    if (!(h in HASH_CAT)) return false;
    SHOP.cat = HASH_CAT[h];
    SHOP.shown = SHOP_PAGE;
    return true;
  }

  function initShop() {
    const grid = $('#shopGrid');
    if (!grid) return;

    const colors = $('#shopColors');
    colors.innerHTML = Object.keys(FAMILY_HEX).map((f) =>
      `<button type="button" class="shop-color" data-color="${f}" aria-pressed="false"><span style="--c: ${FAMILY_HEX[f]}"></span>${f}</button>`
    ).join('');

    const hadHash = shopFromHash();
    renderShop(Infinity);
    if (hadHash) $('#shop').scrollIntoView({ block: 'start' });

    $$('.pr-bar-links a[data-cat]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      setShopCat(a.dataset.cat);
    }));

    colors.addEventListener('click', (e) => {
      const b = e.target.closest('.shop-color');
      if (!b) return;
      const c = b.dataset.color;
      if (SHOP.colors.has(c)) SHOP.colors.delete(c);
      else SHOP.colors.add(c);
      SHOP.shown = SHOP_PAGE;
      renderShop(0);
    });

    $$('input[name="price"]').forEach((r) => r.addEventListener('change', () => {
      SHOP.price = r.value; SHOP.shown = SHOP_PAGE; renderShop(0);
    }));
    $$('input[name="rating"]').forEach((r) => r.addEventListener('change', () => {
      SHOP.rating = parseFloat(r.value); SHOP.shown = SHOP_PAGE; renderShop(0);
    }));

    const sort = $('#shopSort');
    sort.addEventListener('change', () => { SHOP.sort = sort.value; SHOP.shown = SHOP_PAGE; renderShop(0); });

    $('#shopActive').addEventListener('click', (e) => {
      const b = e.target.closest('[data-chip]');
      if (!b) return;
      const k = b.dataset.chip;
      if (k === 'cat') SHOP.cat = 'all';
      else if (k === 'price') SHOP.price = 'all';
      else if (k === 'rating') SHOP.rating = 0;
      else SHOP.colors.delete(k.slice(6));
      SHOP.shown = SHOP_PAGE;
      renderShop(0);
    });

    const resetAll = () => {
      SHOP.cat = 'all'; SHOP.price = 'all'; SHOP.rating = 0; SHOP.colors.clear(); SHOP.shown = SHOP_PAGE;
      $('input[name="price"][value="all"]').checked = true;
      $('input[name="rating"][value="0"]').checked = true;
      renderShop(0);
    };
    $('#shopClear').addEventListener('click', resetAll);
    $('[data-shop-reset]').addEventListener('click', resetAll);

    $('#shopMore').addEventListener('click', () => {
      const from = SHOP.shown;
      SHOP.shown += SHOP_PAGE;
      renderShop(from);
    });

    const side = $('#shopSide');
    const filterBtn = $('#shopFilterBtn');
    filterBtn.addEventListener('click', () => {
      const open = side.classList.toggle('is-open');
      filterBtn.setAttribute('aria-expanded', String(open));
    });

    // Header menu and hero links use #sunglasses, #belts, #caps, #watches, #shop
    window.addEventListener('hashchange', () => {
      if (!shopFromHash()) return;
      renderShop(0);
      $('#shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function renderFit(shape) {
    const target = $('#fitResult');
    if (!target) return;
    const f = FIT[shape];
    const p = PRODUCT_BY_ID[f.id];
    const wished = isWished(p.id);
    target.innerHTML = `<article class="fit-card">
        <div class="fit-media"><img src="../assets/images/${p.img}.webp" alt="${p.name}"></div>
        <div class="fit-body">
          <p class="fit-label">Recommended for ${shape.charAt(0).toUpperCase() + shape.slice(1)} faces</p>
          <h3>${p.name}</h3>
          <p class="fit-price">${money(p.price)}</p>
          <p class="fit-why">${f.why}</p>
          <div class="fit-actions">
            <button type="button" class="pr-btn pr-btn-dark" data-add="${p.id}"><i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Add to cart</button>
            <button type="button" class="pr-btn pr-btn-outline" data-wish="${p.id}" aria-pressed="${wished}"><span class="hi">${heartSVG(wished)}</span> Wish list</button>
          </div>
        </div>
      </article>`;
  }

  function openDetails(id) {
    const p = PRODUCT_BY_ID[id];
    const dlg = $('#pdDialog');
    const body = $('#pdBody');
    if (!p || !dlg || !body) return;
    const wished = isWished(p.id);
    const colors = p.colors.map((c, i) => `<label class="pd-color" title="${c.n}">
        <input type="radio" name="pdColor" value="${c.n}"${i === 0 ? ' checked' : ''}>
        <span class="pd-swatch" style="--c: ${c.c}"></span>
        <span class="sr-only">${c.n}</span>
      </label>`).join('');
    const sizes = p.sizes
      ? `<div class="pd-opt"><label class="pd-opt-label" for="pdSize">Size</label>
          <select id="pdSize" class="pd-select">${p.sizes.map((s, i) => `<option${i === 1 ? ' selected' : ''}>${s}</option>`).join('')}</select>
        </div>`
      : '';
    const specs = p.specs.map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join('');
    body.innerHTML = `
      <div class="pd-media"><img src="../assets/images/${p.img}.webp" alt="${p.name}"></div>
      <div class="pd-info">
        <p class="pd-cat">${p.catLabel}</p>
        <h2 class="pd-name" id="pdName">${p.name}</h2>
        <div class="pc-rating" role="img" aria-label="Rated ${p.rating} out of 5">${starsHTML(p.rating)}<span>${p.rating} &middot; ${p.reviews} reviews</span></div>
        <p class="pd-price">${money(p.price)}${p.was ? `<s>${money(p.was)}</s>` : ''}</p>
        <p class="pd-desc">${p.desc}</p>
        <ul class="pd-specs">${specs}<li><span>Material</span><span>${p.material}</span></li></ul>
        <fieldset class="pd-opt">
          <legend class="pd-opt-label">Colour</legend>
          <div class="pd-colors">${colors}</div>
        </fieldset>
        ${sizes}
        <div class="pd-row">
          <div class="pd-qty" role="group" aria-label="Quantity">
            <button type="button" data-pd-qty="-1" aria-label="Decrease quantity">&minus;</button>
            <output id="pdQty" aria-live="polite">1</output>
            <button type="button" data-pd-qty="1" aria-label="Increase quantity">+</button>
          </div>
          <button type="button" class="pr-btn pr-btn-dark" data-pd-add="${p.id}"><i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Add to cart</button>
          <button type="button" class="pr-btn pr-btn-outline" data-wish="${p.id}" aria-pressed="${wished}"><span class="hi">${heartSVG(wished)}</span> Wish list</button>
        </div>
        <p class="pd-note">Free returns within 30 days. Two-year warranty on watches.</p>
      </div>`;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute('open', '');
    const first = $('.pd-close', dlg);
    if (first) first.focus();
  }

  /* ---------- Cart page and wish list page (cart.html, wishlist.html) ---------- */
  const SHIP_FREE_OVER = 150;
  const SHIP_FEE = 12;

  function renderCartPage() {
    const list = $('#cpItems');
    if (!list) return;
    const cart = getCart();
    let total = 0;
    let count = 0;
    if (!cart.length) {
      list.innerHTML = `<li class="cp-empty">
        <i class="fa-solid fa-bag-shopping" aria-hidden="true"></i>
        <h2>Your bag is empty.</h2>
        <p>Add a piece you love and it will wait for you here.</p>
        <a href="services.html" class="btn btn-dark">Shop the edit</a>
      </li>`;
    } else {
      list.innerHTML = cart.map((l) => {
        const p = PRODUCT_BY_ID[l.id];
        total += p.price * l.qty;
        count += l.qty;
        const opts = [l.color, l.size].filter(Boolean).join(' · ');
        return `<li class="cp-item">
          <a href="services.html?view=${p.id}" class="cp-img"><img src="../assets/images/${p.img}.webp" alt="${p.name}" loading="lazy"></a>
          <div class="cp-info">
            <p class="cp-cat">${p.catLabel}</p>
            <h2 class="cp-name">${p.name}</h2>
            <p class="cp-meta">${opts}</p>
            <div class="cp-row">
              <div class="cp-qty">
                <button type="button" data-cart-qty="${l.key}" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
                <output aria-live="polite">${l.qty}</output>
                <button type="button" data-cart-qty="${l.key}" data-delta="1" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="cp-remove" data-cart-remove="${l.key}"><i class="fa-regular fa-trash-can" aria-hidden="true"></i> Remove</button>
            </div>
          </div>
          <span class="cp-price">${money(p.price * l.qty)}</span>
        </li>`;
      }).join('');
    }
    const ship = !cart.length || total >= SHIP_FREE_OVER ? 0 : SHIP_FEE;
    const setText = (sel, val) => { const el = $(sel); if (el) el.textContent = val; };
    setText('#cpCount', String(count));
    setText('#cpHeroTotal', money(total));
    setText('#cpHeroShip', ship ? money(ship) : 'Free');
    setText('#cpTotal', money(total));
    setText('#cpShip', ship ? money(ship) : 'Free');
    setText('#cpGrand', money(total + ship));
    const checkout = $('#cpCheckout');
    if (checkout) checkout.disabled = !cart.length;
  }

  function renderWishPage() {
    const grid = $('#wlGrid');
    if (!grid) return;
    const cart = getCart();
    const ids = getWish().filter((id) => PRODUCT_BY_ID[id]);
    let value = 0;
    ids.forEach((id) => { value += PRODUCT_BY_ID[id].price; });
    const setText = (sel, val) => { const el = $(sel); if (el) el.textContent = val; };
    setText('#wlCount', String(ids.length));
    setText('#wlValue', money(value));
    setText('#wlInBag', String(ids.filter((id) => cart.some((l) => l.id === id)).length));
    if (!ids.length) {
      grid.innerHTML = `<li class="wl-empty">
        <span class="hi">${heartSVG(false)}</span>
        <h2>Nothing saved yet.</h2>
        <p>Tap the heart on any piece to keep it here.</p>
        <a href="services.html" class="btn btn-dark">Browse products</a>
      </li>`;
      return;
    }
    grid.innerHTML = ids.map((id) => {
      const p = PRODUCT_BY_ID[id];
      return `<li class="wl-card">
        <a href="services.html?view=${p.id}" class="wl-img"><img src="../assets/images/${p.img}.webp" alt="${p.name}" loading="lazy"></a>
        <div class="wl-body">
          <p class="wl-cat">${p.catLabel}</p>
          <h2 class="wl-name">${p.name}</h2>
          <p class="wl-price">${money(p.price)}</p>
          <div class="wl-actions">
            <button type="button" class="wl-move" data-wish-move="${p.id}"><i class="fa-solid fa-bag-shopping" aria-hidden="true"></i> Move to bag</button>
            <button type="button" class="wl-remove" data-wish="${p.id}" aria-pressed="true" aria-label="Remove ${p.name} from wish list"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
          </div>
        </div>
      </li>`;
    }).join('');
  }

  function syncAllWish() {
    PRODUCTS.forEach((p) => syncWish(p.id));
  }

  window.addEventListener('storage', (e) => {
    if (e.key !== WISH_KEY && e.key !== CART_KEY) return;
    syncAllWish();
    updateBadges();
    renderCartPage();
    renderWishPage();
    renderCart();
  });

  function initCartWish() {
    if (!$('.cart-page') && !$('.wish-page')) return;
    updateBadges();
    renderCartPage();
    renderWishPage();
    if (hasGSAP && !reduceMotion) {
      gsap.from('.pg-hero .pg-line', { yPercent: 115, duration: 1, ease: 'power4.out', stagger: 0.12, delay: 0.3 });
      gsap.from('.pg-stat', { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, delay: 0.7 });
    }
  }

  function bindStoreEvents() {
    // One delegated click handler for every shop control
    document.addEventListener('click', (e) => {
      const t = e.target;
      const hit = (sel) => t.closest(sel);

      const open = hit('[data-open-cart]');
      if (open && $('#cartDrawer')) { e.preventDefault(); openCart(); return; }
      if (hit('[data-close-cart]') || (hit('#cartOverlay'))) { closeCart(); return; }

      const add = hit('[data-add]');
      if (add) { e.preventDefault(); addToCart(add.dataset.add); return; }

      const wish = hit('[data-wish]');
      if (wish) { e.preventDefault(); toggleWish(wish.dataset.wish); return; }

      const move = hit('[data-wish-move]');
      if (move) { addToCart(move.dataset.wishMove, null, null, 1, true); toggleWish(move.dataset.wishMove); return; }

      if (hit('#cpCheckout')) { toast('Checkout is not connected yet.'); return; }

      const view = hit('[data-view]');
      if (view) { e.preventDefault(); openDetails(view.dataset.view); return; }

      const bundle = hit('[data-bundle]');
      if (bundle) {
        const ids = bundle.closest('[data-items]').dataset.items.split(',');
        ids.forEach((id) => addToCart(id, null, null, 1, true));
        toast('Set added to your cart. Bundle savings apply at checkout.');
        return;
      }

      const qty = hit('[data-cart-qty]');
      if (qty) { changeLine(qty.dataset.cartQty, Number(qty.dataset.delta)); return; }

      const remove = hit('[data-cart-remove]');
      if (remove) { removeLine(remove.dataset.cartRemove); return; }

      const pdQty = hit('[data-pd-qty]');
      if (pdQty) {
        const out = $('#pdQty');
        const n = Math.max(1, Math.min(10, Number(out.textContent) + Number(pdQty.dataset.pdQty)));
        out.textContent = String(n);
        return;
      }

      const pdAdd = hit('[data-pd-add]');
      if (pdAdd) {
        const color = (document.querySelector('input[name="pdColor"]:checked') || {}).value;
        const sizeEl = $('#pdSize');
        const qtyNow = Number($('#pdQty').textContent) || 1;
        addToCart(pdAdd.dataset.pdAdd, color, sizeEl ? sizeEl.value : null, qtyNow);
        return;
      }

      const close = hit('#pdDialog [data-close]');
      if (close) { $('#pdDialog').close(); return; }
    });

    // Open the drawer from the bag icon on any page: services.html#cart
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeCart();
    });
    if (location.hash === '#cart') location.replace('cart.html');
  }

  function initProducts() {
    updateBadges();
    if (!$('.products-page')) return;
    const viewId = new URLSearchParams(location.search).get('view');
    if (viewId && PRODUCT_BY_ID[viewId]) setTimeout(() => openDetails(viewId), 300);

    initShop();
    renderFit('round');
    renderCart();

    // Fit finder: choose a face shape
    $$('.pr-shape').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.pr-shape').forEach((b) => { b.classList.toggle('is-on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
        renderFit(btn.dataset.shape);
      });
    });

    // Materials tabs: arrow keys, Home and End, and a sliding indicator
    const tabs = $$('.pr-tabs [role="tab"]');
    const ind = $('.pr-tab-ind');
    const place = (btn) => {
      if (!ind || !btn) return;
      ind.style.left = `${btn.offsetLeft}px`;
      ind.style.width = `${btn.offsetWidth}px`;
    };
    const selectTab = (i, focus) => {
      tabs.forEach((t, n) => {
        const on = n === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle('is-on', on);
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      place(tabs[i]);
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => selectTab(i));
      t.addEventListener('keydown', (e) => {
        const rtl = document.documentElement.dir === 'rtl';
        const next = rtl ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowRight: 1, ArrowLeft: -1 };
        let n = null;
        if (e.key in next) n = (i + next[e.key] + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = tabs.length - 1;
        if (n === null) return;
        e.preventDefault();
        selectTab(n, true);
      });
    });
    if (tabs.length) {
      selectTab(0);
      window.addEventListener('resize', () => place(tabs.find((t) => t.getAttribute('aria-selected') === 'true')));
    }

    // Details dialog: close on backdrop click
    const dlg = $('#pdDialog');
    if (dlg) dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

    // Product card light and tilt follow the pointer, rAF-wrapped and desktop only
    if (desktopFx.matches && hasGSAP) {
      $$('.pc').forEach((card) => {
        const light = (e) => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          requestAnimationFrame(() => {
            card.style.setProperty('--mx', `${px * 100}%`);
            card.style.setProperty('--my', `${py * 100}%`);
          });
          return { px, py };
        };
        if (card.classList.contains('pc-strip')) return;
        gsap.set(card, { transformPerspective: 900 });
        const tiltX = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
        const tiltY = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
        card.addEventListener('pointermove', (e) => {
          const { px, py } = light(e);
          // Keep the card flat while the pointer is on the wish heart or a card button,
          // so the heart stays still under the cursor and clicks land reliably
          if (e.target.closest && e.target.closest('.pc-heart, .pc-quick, button, a')) {
            tiltX(0);
            tiltY(0);
            return;
          }
          tiltX((0.5 - py) * 8);
          tiltY((px - 0.5) * 10);
        });
        card.addEventListener('pointerleave', () => { tiltX(0); tiltY(0); });
      });
    }

  }

  function initProductsMotion() {
    if (!$('.products-page') || !hasGSAP || reduceMotion) return;

    // Hero: headline lines rise, the stage pieces float in
    gsap.from('.pr-hero-title .pr-line', { yPercent: 110, duration: 1.1, stagger: 0.14, ease: 'power4.out', delay: 0.2 });
    gsap.from('.pr-stage-arch', { y: 80, opacity: 0, scale: 0.94, duration: 1.4, ease: 'power3.out', delay: 0.3 });
    gsap.from('.pr-stage-round, .pr-stage-strip', { y: 60, opacity: 0, rotation: -6, duration: 1.1, ease: 'back.out(1.4)', stagger: 0.18, delay: 0.7 });

    // Product cards rise in batches as they enter, each tipping into place
    const cards = $$('.pc');
    gsap.set(cards, { opacity: 0, y: 70, rotationX: -8, transformPerspective: 900, transformOrigin: '50% 100%' });
    ScrollTrigger.batch('.pc', {
      start: 'top 88%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, rotationX: 0, duration: 1, ease: 'power3.out', stagger: 0.12 }),
    });

    // Bundles and the fit card rise as they enter
    gsap.from('.pr-bundle', {
      y: 60, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: { trigger: '.pr-bundle-grid', start: 'top 80%', once: true },
    });
  }

  /* ---------- 404 page ---------- */
  function initNotFound() {
    const form = $('#nfSearch');
    if (!form) return;
    const input = $('#nfQuery');
    const field = input.closest('.field');
    const err = $('#nfError');
    const note = $('#nfNote');
    const ROUTES = [
      { words: ['sunglass', 'glasses', 'shade', 'eyewear', 'frame'], href: 'services.html#sunglasses', label: 'Sunglasses' },
      { words: ['belt', 'leather'], href: 'services.html#belts', label: 'Belts' },
      { words: ['cap', 'hat'], href: 'services.html#caps', label: 'Caps' },
      { words: ['watch', 'clock', 'timepiece'], href: 'services.html#watches', label: 'Watches' },
      { words: ['brand', 'ambassador'], href: 'brands.html', label: 'Brands' },
      { words: ['about', 'story', 'craft'], href: 'about.html', label: 'About' },
      { words: ['home', 'start'], href: 'index.html', label: 'Home' },
      { words: ['product', 'shop', 'buy', 'price', 'cart'], href: 'services.html', label: 'Products' }
    ];

    const clearError = () => {
      if (!err.textContent) return;
      err.textContent = '';
      field.classList.remove('is-invalid');
      input.setAttribute('aria-invalid', 'false');
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim().replace(/\s+/g, ' ');
      const lower = q.toLowerCase();
      let msg = '';
      if (!q) msg = 'Type something to search for, like belts or watches.';
      else if (q.length < 2) msg = 'Use at least 2 characters so we can find a match.';
      else if (q.length > 60) msg = 'That search is a little long. Keep it under 60 characters.';
      else if (!/^[\p{L}\p{N}\s'&-]+$/u.test(q)) msg = 'Use letters and numbers only. Symbols are not needed here.';

      field.classList.toggle('is-invalid', Boolean(msg));
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      err.textContent = msg;
      note.textContent = '';
      if (msg) { input.focus(); return; }

      const hit = ROUTES.find((r) => r.words.some((w) => lower.includes(w)));
      if (hit) {
        note.textContent = `Found it. Taking you to ${hit.label}...`;
        setTimeout(() => { window.location.href = hit.href; }, 700);
      } else {
        note.textContent = `No match for "${q}". Try one of the shortcuts below.`;
      }
    });
    input.addEventListener('input', clearError);

    // Desktop pointer parallax on the product stage (smoothed with rAF)
    const visual = $('.nf-visual');
    if (visual && desktopFx.matches && !reduceMotion) {
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      const tick = () => {
        cx += (tx - cx) * 0.12;
        cy += (ty - cy) * 0.12;
        visual.style.setProperty('--px', cx.toFixed(3));
        visual.style.setProperty('--py', cy.toFixed(3));
        const settled = Math.abs(tx - cx) + Math.abs(ty - cy) < 0.001;
        raf = settled ? 0 : requestAnimationFrame(tick);
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
      visual.addEventListener('pointermove', (e) => {
        const r = visual.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width - 0.5;
        ty = (e.clientY - r.top) / r.height - 0.5;
        kick();
      });
      visual.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
    }
  }

  function initNotFoundMotion() {
    if (!hasGSAP || reduceMotion || !$('.nf')) return;
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
    tl.from('.nf-eyebrow', { y: 16, opacity: 0, duration: 0.6 })
      .from('.nf-line', { yPercent: 110, duration: 1.1, stagger: 0.12 }, '-=0.3')
      .from('.nf-text, .nf-search, .nf-chips li, .nf-actions > *', { y: 24, opacity: 0, duration: 0.8, stagger: 0.05 }, '-=0.7')
      .from('.nf-digits', { yPercent: 18, opacity: 0, duration: 1.4, ease: 'expo.out' }, 0.2)
      .from('.nf-visual figure', { scale: 0.86, opacity: 0, duration: 1.2, stagger: 0.14, ease: 'expo.out' }, 0.4)
      .from('.nf-badge', { scale: 0, rotate: -120, duration: 1.2, ease: 'back.out(1.6)' }, 0.9)
      .from('.nf-marquee', { opacity: 0, duration: 0.8 }, 0.6);
  }

  /* ---------- Home 1: add-to-bag. The bag sits in the centre; each piece flies along a curved
     trail into it, one at a time. Plays once when the section comes into view. ---------- */
  function initTumble() {
    const stage = $('[data-tumble]');
    if (!stage) return;
    const bag = $('.tm-bag', stage);
    const items = $$('.tm-item', stage);
    const svg = $('.tm-trails', stage);
    const chips = $$('[data-chip]');
    const status = $('#tumbleStatus');
    const replay = $('#tumbleReplay');
    const total = items.length;
    const SVGNS = 'http://www.w3.org/2000/svg';
    const bill = $('.tm-bill', stage);
    const billLines = $$('[data-bill-line]', stage);
    const billTotal = $('[data-bill-total]', stage);
    const billStamp = $('[data-bill-stamp]', stage);
    const billCta = $('[data-bill-cta]', stage);
    const BILL_TOTAL = 396;   // 89 + 28 + 159 + 120
    const mobileQ = window.matchMedia('(max-width: 767px)');

    const setStatus = (n) => {
      status.textContent = n === 0
        ? 'Your bag is empty. Drop a piece in.'
        : n < total ? `${n} of ${total} pieces in your bag` : `All ${total} pieces are in your bag.`;
    };
    const markChips = (n) => chips.forEach((c, i) => c.classList.toggle('is-added', i < n));
    const slotOf = (el) => (mobileQ.matches
      ? { x: parseFloat(el.dataset.mx), y: parseFloat(el.dataset.my) }
      : { x: parseFloat(el.dataset.x), y: parseFloat(el.dataset.y) });

    // Static fallback: no GSAP or reduced motion shows the pieces at rest around the bag
    if (!hasGSAP || reduceMotion) {
      stage.classList.add('no-motion');
      items.forEach((el) => {
        const s = slotOf(el);
        el.style.left = s.x + '%';
        el.style.top = s.y + '%';
        el.style.transform = 'translate(-50%, -50%)';
      });
      markChips(total);
      setStatus(total);
      if (billTotal) billTotal.textContent = '$' + BILL_TOTAL;
      replay.hidden = true;
      return;
    }

    let tl = null;

    // Put every piece at its starting circle (hidden) and the bag in the centre
    const layout = () => {
      items.forEach((el) => {
        const s = slotOf(el);
        el.style.left = s.x + '%';
        el.style.top = s.y + '%';
        gsap.set(el, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 0, rotation: 0, opacity: 0 });
      });
      gsap.set(bag, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 1 });
      if (bill) {
        gsap.set(bill, { yPercent: mobileQ.matches ? 0 : -50, clipPath: 'inset(0% 0% 100% 0%)' });
        gsap.set(billLines, { opacity: 1, x: 0 });
        gsap.set(billStamp, { opacity: 0 });
        gsap.set(billCta, { opacity: 0, y: 10 });
        if (billTotal) billTotal.textContent = '$0';
      }
    };

    const build = () => {
      if (tl) tl.kill();
      layout();
      markChips(0);
      setStatus(0);
      replay.hidden = true;

      // The trail overlay uses the stage's pixel size, so it is redrawn on every build
      svg.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
      svg.innerHTML = '';

      // With the -50% offsets, offsetLeft/offsetTop give each element's visual centre in px
      const bx = bag.offsetLeft;
      const by = bag.offsetTop;

      tl = gsap.timeline({ paused: true, onComplete: () => { replay.hidden = false; } });

      items.forEach((el, i) => {
        const x0 = el.offsetLeft;
        const y0 = el.offsetTop;
        const dx = bx - x0;
        const dy = by - y0;
        const dist = Math.hypot(dx, dy) || 1;
        // Control point sits off the straight line, so each trail curves like the sketch
        const bend = parseFloat(el.dataset.bend) * 0.32;
        const cx = (x0 + bx) / 2 + (-dy / dist) * dist * bend;
        const cy = (y0 + by) / 2 + (dx / dist) * dist * bend;
        const spin = (i % 2 ? 1 : -1) * 140;
        const t0 = 0.35 + i * 1.35;   // one piece after another

        // The trail for this piece
        const path = document.createElementNS(SVGNS, 'path');
        path.setAttribute('d', `M${x0} ${y0} Q${cx} ${cy} ${bx} ${by}`);
        svg.appendChild(path);
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });

        // 1. the piece appears in its circle
        tl.to(el, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.7)' }, t0);
        // 2. the trail is drawn from the piece toward the bag
        tl.to(path, { strokeDashoffset: 0, duration: 0.7, ease: 'power1.inOut' }, t0 + 0.45);
        // 3. the piece travels along the curve into the bag, shrinking and turning
        const f = { t: 0 };
        tl.to(f, {
          t: 1, duration: 1.0, ease: 'power2.inOut',
          onUpdate: () => {
            const t = f.t;
            const u = 1 - t;
            const px = u * u * x0 + 2 * u * t * cx + t * t * bx;
            const py = u * u * y0 + 2 * u * t * cy + t * t * by;
            gsap.set(el, { x: px - x0, y: py - y0, scale: 1 - 0.7 * t, rotation: spin * t });
          },
        }, t0 + 0.95);
        // 4. the piece is gone into the bag, the trail fades, the bag bumps and the chip lights up
        tl.to(el, { opacity: 0, duration: 0.25, ease: 'none' }, t0 + 1.7);
        tl.to(path, { opacity: 0, duration: 0.3, ease: 'none' }, t0 + 1.95);
        tl.add(() => { markChips(i + 1); setStatus(i + 1); }, t0 + 1.95);
        tl.fromTo(bag, { scale: 1 }, { scale: 1.04, duration: 0.12, repeat: 1, yoyo: true, ease: 'power1.out' }, t0 + 1.95);
      });

      // Finale: the bag moves aside, the receipt prints out, and its lines, total and stamp follow
      const end = 6.7;
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const isMobile = mobileQ.matches;
      const targetX = isMobile ? W * 0.5 : W * 0.26;   // desktop: left of the receipt; mobile: centre
      const targetY = isMobile ? H * 0.2 : by;         // mobile: up top, above the receipt
      if (bill) {
        tl.to(bag, { x: targetX - bx, y: targetY - by, duration: 1.0, ease: 'power2.inOut' }, end);
        tl.to(bill, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power2.out' }, end + 0.3);
        tl.fromTo(billLines, { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.4, ease: 'power2.out', stagger: 0.12 }, end + 1.1);
        const sum = { v: 0 };
        tl.to(sum, {
          v: BILL_TOTAL, duration: 1.0, ease: 'power1.out',
          onUpdate: () => { billTotal.textContent = '$' + Math.round(sum.v); },
        }, end + 1.9);
        tl.fromTo(billStamp, { opacity: 0, scale: 2.2, rotation: -14 }, { opacity: 1, scale: 1, rotation: -4, duration: 0.45, ease: 'back.out(2)' }, end + 2.8);
        tl.fromTo(billCta, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, end + 3.2);
      }
    };

    build();
    ScrollTrigger.create({ trigger: stage, start: 'top 75%', once: true, onEnter: () => tl.play(0) });

    replay.addEventListener('click', () => { build(); tl.play(0); });

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const p = tl ? tl.progress() : 0;
        build();
        if (p > 0) tl.progress(p);
      }, 200);
    }, { passive: true });
  }

  /* ---------- Boot ---------- */
  initReveal();
  initFrameFinder();
  initDrop();
  initH2Text();
  initBrandsInteractive();
  /* Brands newsletter: the email field matches the width of the heading text */
  function initBrandsNewsletter() {
    const h2 = $('.brands-page .newsletter-copy h2');
    const form = $('.brands-page .newsletter-form');
    if (!h2 || !form) return;
    const fit = () => {
      const range = document.createRange();
      range.selectNodeContents(h2);
      const w = Math.round(Math.max(0, ...Array.from(range.getClientRects()).map((r) => r.width)));
      form.style.setProperty('--nl-field-w', w ? w + 'px' : '100%');
    };
    fit();
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }

  initContactPage();
  initAboutSplit();
  initAboutInteractive();
  initCartWish();
  bindStoreEvents();
  initBrandsNewsletter();
  initProducts();
  initNotFound();
  if (!hasGSAP || reduceMotion) showFinalState();

  window.addEventListener('load', () => {
    initAOS();
    initScrollFX();
    initLookbook();
    initOrbit();
    initDeck();
    initIndex();
    initTint();
    initGridPanel();
    initMorph();
    initWatchCollection();
    initH2();
    initHero();
    initBrandsMotion();
    initContactMotion();
    initFashHero();
    initFashTiles();
    initAboutMotion();
    initProductsMotion();
    initNotFoundMotion();
    initTumble();

    // Re-measure every scroll trigger. A global refresh can leave the deck's scrubbed triggers with
    // positions measured too early, so the deck's triggers are re-measured last, one at a time.
    const refreshScroll = () => {
      if (!hasGSAP) return;
      ScrollTrigger.refresh();
      settleTriggers.forEach((t) => t.refresh());
    };
    refreshScroll();
    if (typeof window.AOS !== 'undefined' && !reduceMotion) AOS.refresh();

    // Lazy images above a section load later and push it down. Re-measure scroll triggers
    // whenever the page height changes so pinned and scrubbed effects stay in sync.
    if (hasGSAP && 'ResizeObserver' in window) {
      let refreshTimer = null;
      const debouncedRefresh = () => {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(refreshScroll, 120);
      };
      new ResizeObserver(debouncedRefresh).observe(document.body);
      window.addEventListener('resize', debouncedRefresh, { passive: true });
    }

    setTimeout(liftLoader, reduceMotion ? 0 : 400);
  });
})();

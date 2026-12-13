// FR Operations, version 7. One clock (GSAP's ticker) drives smooth scroll, the hero route and every reveal.
(function () {
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const lang = () => (html.lang === 'en' ? 'en' : 'nl');
  const t = (k) => (translations[lang()] || translations.nl)[k] || k;
  const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  if (reduce || !hasGsap) html.classList.add('no-anim');
  const anim = !html.classList.contains('no-anim');
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);
  const hdrH = () => $('[data-hdr]').offsetHeight;

  // ---------- smooth scroll on the shared ticker ----------
  let lenis = null;
  if (anim && typeof Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.11, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToEl = (el) => {
    if (lenis) lenis.scrollTo(el, { offset: -hdrH() - 12, duration: 1.2 });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  // ---------- header: steps aside on the way down, comes back on the way up ----------
  const hdr = $('[data-hdr]');
  const menu = $('[data-menu]');
  const menuBtn = $('[data-menu-btn]');
  if (hasGsap) {
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => {
        const down = self.direction === 1 && self.scroll() > 160;
        hdr.classList.toggle('is-hidden', down && menu.hidden && !hdr.contains(document.activeElement));
      },
    });
  }

  // ---------- menu ----------
  const setMenu = (open) => {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    const label = menuBtn.querySelector('span');
    label.dataset.i18n = open ? 'v7.close' : 'v7.menu';
    label.textContent = t(label.dataset.i18n);
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open) menu.querySelector('a').focus();
  };
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  matchMedia('(min-width: 1101px)').addEventListener('change', (e) => { if (e.matches && !menu.hidden) setMenu(false); });

  // ---------- links: in-page anchors scroll, other pages get the curtain ----------
  const page = (u) => u.pathname.replace(/index\.html$/, '');
  const curtain = $('.curtain');
  const leave = (href) => {
    if (!anim) { location.href = href; return; }
    const line = $('.curtain__line', curtain), panel = $('.curtain__panel', curtain);
    gsap.set(curtain, { pointerEvents: 'auto' });
    gsap.timeline({ onComplete: () => { try { sessionStorage.setItem('v7-curtain', '1'); } catch (e) {} location.href = href; } })
      .fromTo(line, { scaleX: 0, transformOrigin: 'left' }, { scaleX: 1, duration: 0.38, ease: 'power3.in' })
      .fromTo(panel, { scaleX: 0, transformOrigin: 'left' }, { scaleX: 1, duration: 0.55, ease: 'expo.inOut' }, '-=0.1');
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.protocol === 'mailto:') return;
    if (page(u) === page(location)) {
      if (!u.hash) return;
      const el = document.getElementById(decodeURIComponent(u.hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      history.pushState(null, '', u.hash);
      scrollToEl(el);
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      return;
    }
    e.preventDefault();
    leave(u.href);
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted && hasGsap) gsap.set([$('.curtain__line'), $('.curtain__panel')], { scaleX: 0 }), gsap.set(curtain, { pointerEvents: 'none' });
  });

  // ---------- tabs ----------
  $$('[role="tablist"]').forEach((list) => {
    const tabs = $$('[role="tab"]', list);
    const panels = tabs.map((b) => document.getElementById(b.getAttribute('aria-controls')));
    const select = (i, focus) => {
      tabs.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; panels[j].hidden = j !== i; });
      if (focus) tabs[i].focus();
      if (anim) {
        gsap.fromTo(panels[i].children, { autoAlpha: 0, x: -18 }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'expo.out', stagger: 0.04 });
        const g = $('.g-auto', panels[i]);
        if (g) { const L = g.getTotalLength(); gsap.fromTo(g, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 0.9, ease: 'expo.out', delay: 0.15 }); }
      }
    };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => select(i));
      b.addEventListener('keydown', (e) => {
        const last = tabs.length - 1;
        const next = { ArrowDown: i === last ? 0 : i + 1, ArrowRight: i === last ? 0 : i + 1, ArrowUp: i === 0 ? last : i - 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
        if (next !== undefined) { e.preventDefault(); select(next, true); }
      });
    });
  });

  // ---------- calculator ----------
  const calc = $('[data-calc]');
  if (calc) {
    const upd = () => {
      const loc = lang() === 'nl' ? 'nl-NL' : 'en-GB';
      const v = (n) => Number(calc.querySelector('[name=' + n + ']').value);
      $$('input[type=range]', calc).forEach((i) => {
        calc.querySelector('output[for=' + i.id + ']').textContent = Number(i.value).toLocaleString(loc);
        i.style.setProperty('--fill', ((i.value - i.min) / (i.max - i.min)) * 100 + '%');
      });
      const hours = ((v('n') * v('m')) / 60) * 21;
      $('[data-calc-hours]', calc).textContent = Math.round(hours).toLocaleString(loc);
      $('[data-calc-year]', calc).textContent = '€ ' + (Math.round((hours * 12 * v('r')) / 100) * 100).toLocaleString(loc);
    };
    calc.addEventListener('input', upd);
    document.addEventListener('frops:lang', upd);
    upd();
  }

  // ---------- contact form ----------
  const form = document.getElementById('contactForm');
  if (form) {
    const ok = document.getElementById('formSuccess'), fail = document.getElementById('formError');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const btn = document.getElementById('formSubmitBtn');
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        ok.classList.remove('hidden'); fail.classList.add('hidden'); form.reset();
      } catch (err) {
        fail.classList.remove('hidden'); ok.classList.add('hidden');
      } finally {
        btn.disabled = false; btn.removeAttribute('aria-busy');
      }
    });
  }

  // ---------- the hero route: one progress value drives every node, line, label and the counter ----------
  const route = $('[data-route]');
  let routeTick = null;
  if (route) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = $('[data-route-svg]', route);
    const map = $('.route__map', route);
    const steps = $$('.rs', route);
    const count = $('[data-route-count]', route);
    const hint = $('[data-route-hint]', route);
    // [lane, position along the route]; lanes top to bottom: customer, planner, software, TMS
    const MAN = [[0, 0.02], [1, 0.215], [3, 0.41], [0, 0.605], [3, 0.8], [0, 0.985]];
    const AUT = [[0, 0.02], [2, 0.185], [2, 0.35], [3, 0.515], [1, 0.68], [0, 0.845]];
    const MT = ['start', 'hand', 'hand', 'hand', 'hand', 'hand'];
    const AT = ['start', 'auto', 'auto', 'auto', 'hand', 'auto'];
    const segs = [], nodes = [];
    for (let i = 0; i < 5; i++) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', 'seg'); svg.appendChild(p); segs.push(p); }
    for (let i = 0; i < 6; i++) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'node'); svg.appendChild(c); nodes.push(c); }
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const clamp = (x) => Math.max(0, Math.min(1, x));
    let G = null;
    const measure = () => {
      const r = map.getBoundingClientRect();
      const vertical = innerWidth <= 900;
      const labw = vertical ? 0 : 104;
      const x0 = labw + 10, x1 = r.width - 14;
      const rsw = Math.min(170, (x1 - x0) * 0.165 - 14);
      if (!vertical) steps.forEach((s) => s.style.setProperty('--rsw', rsw + 'px'));
      G = { w: r.width, h: r.height, vertical, x0, x1, rsw, laneH: r.height / 4, colW: r.width / 4, top: 34, bottom: 16, r: vertical ? 6 : 7 };
      svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    };
    const pos = (lane, x) => (G.vertical
      ? [(lane + 0.5) * G.colW, G.top + x * (G.h - G.top - G.bottom)]
      : [G.x0 + x * (G.x1 - G.x0), (lane + 0.36) * G.laneH]);
    let progress = 0, target = 0, dash = 0, lastHand = -1;
    const atEdge = (x) => !G.vertical && x - 6 + G.rsw > G.w;
    const draw = () => {
      if (!G) return;
      const pts = [], kinds = [];
      for (let i = 0; i < 6; i++) {
        const k = i === 0 ? 0 : ease(clamp((progress - (i - 1) * 0.16) / 0.36));
        const lane = MAN[i][0] + (AUT[i][0] - MAN[i][0]) * k;
        const x = MAN[i][1] + (AUT[i][1] - MAN[i][1]) * k;
        pts.push(pos(lane, x));
        kinds.push(k < 0.5 ? MT[i] : AT[i]);
        steps[i].classList.toggle('is-flip', k >= 0.5);
        steps[i].classList.toggle('is-hand', kinds[i] === 'hand');
        steps[i].classList.toggle('is-auto', kinds[i] === 'auto');
      }
      for (let i = 0; i < 5; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const d = G.vertical
          ? `M${ax} ${ay}V${(ay + by) / 2}H${bx}V${by}`
          : atEdge(bx) ? `M${ax} ${ay}H${bx}V${by}` : `M${ax} ${ay}H${Math.max(ax, bx - 18)}V${by}H${bx}`;
        segs[i].setAttribute('d', d);
        segs[i].setAttribute('class', 'seg is-' + kinds[i + 1]);
        segs[i].style.strokeDashoffset = dash;
      }
      nodes.forEach((n, i) => {
        n.setAttribute('cx', pts[i][0]); n.setAttribute('cy', pts[i][1]); n.setAttribute('r', G.r);
        n.setAttribute('class', 'node is-' + kinds[i]);
        if (!G.vertical) {
          const right = atEdge(pts[i][0]);
          steps[i].classList.toggle('is-right', right);
          const lx = right ? pts[i][0] - G.rsw - 12 : pts[i][0] - 6;
          steps[i].style.transform = `translate(${lx}px, ${pts[i][1] + 13}px)`;
        }
      });
      const hand = kinds.filter((k) => k === 'hand').length;
      if (hand !== lastHand) { count.textContent = hand; const lbl = count.nextElementSibling; lbl.dataset.i18n = hand === 1 ? 'v7.count1' : 'v7.count'; lbl.textContent = t(lbl.dataset.i18n); count.parentElement.classList.toggle('is-low', hand <= 2); lastHand = hand; }
      if (hint) hint.style.opacity = progress > 0.04 ? 0 : 1;
    };
    const layout = () => { measure(); draw(); html.classList.add('route-ready'); };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(layout);
    layout();
    addEventListener('resize', () => { layout(); });
    document.addEventListener('frops:lang', () => requestAnimationFrame(layout));

    if (anim) {
      // the pinned stage: desktop pins the whole first screen, phones pin just the figure
      const mm = gsap.matchMedia();
      const pinWith = (trigger, start) => ScrollTrigger.create({
        trigger, start, end: '+=150%', pin: true, invalidateOnRefresh: true,
        onUpdate: (self) => { target = self.progress; },
      });
      mm.add('(min-width: 901px)', () => { pinWith($('[data-hero-pin]'), 'top top'); });
      mm.add('(max-width: 900px)', () => { pinWith(route, () => 'top ' + (hdrH() + 8)); });
      // idle: work keeps moving along the route, faster as the route gets shorter; stops off screen
      let visible = true;
      ScrollTrigger.create({ trigger: $('[data-hero]'), start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
      routeTick = (time, dt) => {
        if (!visible) return;
        progress += (target - progress) * Math.min(1, dt / 120);
        dash -= (dt / 1000) * (22 + 40 * progress);
        draw();
      };
      gsap.ticker.add(routeTick);
    } else {
      // reduced motion: a switch between the two versions instead of a scrubbed redraw
      const seg = $('[data-route-seg]', route);
      seg.hidden = false;
      if (hint) hint.hidden = true;
      $$('button', seg).forEach((b) => b.addEventListener('click', () => {
        $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        progress = Number(b.dataset.routeShow);
        draw();
      }));
    }
  }

  // ---------- method: the phase word follows the chapter you are reading ----------
  const howSteps = $$('[data-how-step]');
  if (howSteps.length && hasGsap) {
    const word = $('[data-how-word]'), num = $('[data-how-num]'), stage = $('.how__stage');
    const set = (i) => {
      howSteps.forEach((s, j) => s.classList.toggle('is-on', j === i));
      const title = howSteps[i].querySelector('h3').textContent;
      num.textContent = i + 1;
      stage.style.setProperty('--how', (i + 1) / howSteps.length);
      if (word.textContent === title) return;
      if (anim) gsap.fromTo(word, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.7, ease: 'expo.out', onStart: () => { word.textContent = title; } });
      else word.textContent = title;
    };
    howSteps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 62%', end: 'bottom 62%', onToggle: (self) => self.isActive && set(i) }));
    set(0);
    document.addEventListener('frops:lang', () => { const i = howSteps.findIndex((s) => s.classList.contains('is-on')); word.textContent = howSteps[Math.max(0, i)].querySelector('h3').textContent; });
  }

  // ---------- nav: mark the section in view ----------
  if (hasGsap) {
    $$('[data-section]').forEach((sec) => {
      const link = $(`.hdr__nav a[data-nav="${sec.id}"]`);
      if (!link) return;
      ScrollTrigger.create({
        trigger: sec, start: 'top 45%', end: 'bottom 45%',
        onToggle: (self) => { if (self.isActive) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); },
      });
    });
    // legal pages: contents list follows the reading position
    const toc = $$('.legal__toc a');
    toc.forEach((a) => {
      const h = document.getElementById(a.getAttribute('href').slice(1));
      if (h) ScrollTrigger.create({ trigger: h, start: 'top 40%', endTrigger: h.nextElementSibling, end: 'bottom 40%', onToggle: (s) => a.classList.toggle('is-on', s.isActive) });
    });
  }

  // ---------- entrances and reveals ----------
  const intro = () => {
    if (!anim) return;
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    const h = innerWidth > 900 ? $$('[data-intro-h]') : [];
    tl.to(h, { clipPath: 'inset(0 0% 0 0)', duration: 0.8 }, 0)
      .fromTo($$('[data-intro]'), { y: 18 }, { y: 0, duration: 0.9, stagger: 0.08, clearProps: 'transform' }, 0.15);
    const board = route && $('.route__board', route);
    if (board) tl.fromTo(board, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' }, 0.1);
    const lost = $('.lost__route');
    if (lost) tl.fromTo(lost, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.6, ease: 'expo.inOut' }, 0.1);
  };
  if (anim) {
    $$('[data-reveal]').forEach((el) => gsap.fromTo(el, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));
    $$('[data-reveal-list]').forEach((list) => gsap.fromTo(list.children, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: list, start: 'top 85%', once: true } }));
    const scope = $('[data-scope]');
    if (scope) {
      gsap.fromTo(scope, { '--draw': 0 }, { '--draw': 1, ease: 'none', scrollTrigger: { trigger: scope, start: 'top 85%', end: 'bottom 55%', scrub: true } });
      gsap.fromTo(scope.children, { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: 0.8, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: scope, start: 'top 80%', once: true } });
    }
  }

  // ---------- arrival: curtain leaves to the right, then the intro ----------
  const arrive = () => {
    try { sessionStorage.removeItem('v7-curtain'); } catch (e) {}
    if (html.classList.contains('curtain-in') && anim) {
      const panel = $('.curtain__panel');
      gsap.set(panel, { scaleX: 1 });
      html.classList.remove('curtain-in');
      gsap.to(panel, { scaleX: 0, transformOrigin: 'right', duration: 0.7, ease: 'expo.inOut', onComplete: () => gsap.set(panel, { transformOrigin: 'left' }) });
      gsap.delayedCall(0.25, intro);
    } else {
      html.classList.remove('curtain-in');
      intro();
    }
    // arriving on index.html#section: jump there once the pinned hero has its final height
    if (location.hash && hasGsap) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) { ScrollTrigger.refresh(); lenis ? lenis.scrollTo(el, { offset: -hdrH() - 12, immediate: true }) : el.scrollIntoView(); }
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrive); else arrive();
})();

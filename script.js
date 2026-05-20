/* ═══════════════════════════════════════════════════════════
   APEX AUTO STUDIO — script.js
   Cinematic scroll, parallax, animations, interactions
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ── UTILITIES ───────────────────────────────────────────── */
const $ = (s, ctx = document) => ctx.querySelector(s);
const $$ = (s, ctx = document) => [...ctx.querySelectorAll(s)];
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const lerp = (a, b, t) => a + (b - a) * t;
const isMobile = () => window.innerWidth <= 768;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── STATE ───────────────────────────────────────────────── */
let scrollY = 0;
let lastScrollY = 0;
let ticking = false;
let heroCarY = 0;
let heroBgY = 0;
let targetCarY = 0;
let targetBgY = 0;
let rafId = null;

/* ══════════════════════════════════════════════════════════
   1. SCROLL PROGRESS BAR
══════════════════════════════════════════════════════════ */
function initScrollProgress() {
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  document.body.prepend(bar);

  function update() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    bar.style.width = pct + '%';
  }
  window.addEventListener('scroll', update, { passive: true });
}

/* ══════════════════════════════════════════════════════════
   2. NAV — SCROLL STATE & HAMBURGER
══════════════════════════════════════════════════════════ */
function initNav() {
  const nav = $('#nav');
  const hamburger = $('#hamburger');
  const navLinks = $('#navLinks');

  // Scroll state
  function onScroll() {
    if (window.scrollY > 60) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Hamburger
  hamburger.addEventListener('click', () => {
    const open = hamburger.classList.toggle('open');
    navLinks.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });

  // Close on link click
  $$('a', navLinks).forEach(link => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('open');
      navLinks.classList.remove('open');
      document.body.style.overflow = '';
    });
  });

  // Close on outside click
  document.addEventListener('click', (e) => {
    if (navLinks.classList.contains('open') && !nav.contains(e.target)) {
      hamburger.classList.remove('open');
      navLinks.classList.remove('open');
      document.body.style.overflow = '';
    }
  });
}

/* ══════════════════════════════════════════════════════════
   3. HERO PARALLAX — rAF loop for smoothness
══════════════════════════════════════════════════════════ */
function initHeroParallax() {
  if (prefersReducedMotion) return;

  const heroBg  = $('#heroBg');
  const heroCar = $('#heroCar');

  if (!heroBg || !heroCar) return;

  function tick() {
    // Smooth interpolation
    heroBgY  = lerp(heroBgY,  targetBgY,  0.06);
    heroCarY = lerp(heroCarY, targetCarY, 0.08);

    heroBg.style.transform  = `translateY(${heroBgY}px) scale(1.08)`;
    heroCar.style.transform = `translateY(${heroCarY}px)`;

    rafId = requestAnimationFrame(tick);
  }

  function onScroll() {
    const sy = window.scrollY;
    const heroH = window.innerHeight;

    if (sy < heroH * 1.2) {
      // BG moves slower than scroll (parallax depth)
      targetBgY  = sy * 0.3;
      // Car moves slightly upward as user scrolls (floating feel)
      targetCarY = sy * 0.15;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  // Start loop
  rafId = requestAnimationFrame(tick);
}

/* ══════════════════════════════════════════════════════════
   4. HERO ENTRANCE ANIMATIONS
══════════════════════════════════════════════════════════ */
function initHeroEntrance() {
  // Trigger hero reveal-up elements immediately on load
  const heroReveal = $$('#heroContent .reveal-up');

  // Stagger them in
  heroReveal.forEach((el, i) => {
    setTimeout(() => {
      el.classList.add('visible');
    }, 200 + i * 160);
  });
}

/* ══════════════════════════════════════════════════════════
   5. INTERSECTION OBSERVER — Section Reveals
══════════════════════════════════════════════════════════ */
function initScrollReveal() {
  const opts = {
    threshold: 0.12,
    rootMargin: '0px 0px -60px 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      const el = entry.target;
      const delay = parseInt(el.dataset.delay || 0, 10);

      setTimeout(() => {
        el.classList.add('visible');
      }, delay);

      observer.unobserve(el);
    });
  }, opts);

  // Observe all reveal elements (except hero — those are manual)
  const selectors = [
    '.reveal-up',
    '.reveal-left',
    '.reveal-right',
    '.reveal-card',
    '.reveal-gallery'
  ];

  selectors.forEach(sel => {
    $$(sel).forEach(el => {
      // Skip hero content — handled by entrance animation
      if (el.closest('#heroContent')) return;
      observer.observe(el);
    });
  });
}

/* ══════════════════════════════════════════════════════════
   6. COUNTING NUMBERS ANIMATION
══════════════════════════════════════════════════════════ */
function initCounters() {
  const counters = $$('[data-count]');
  if (!counters.length) return;

  const ease = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

  function animateCounter(el) {
    const target = parseInt(el.dataset.count, 10);
    const duration = 1800;
    const start = performance.now();

    function step(now) {
      const elapsed = now - start;
      const progress = clamp(elapsed / duration, 0, 1);
      const val = Math.round(ease(progress) * target);
      el.textContent = val.toLocaleString('en-IN');
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(el => observer.observe(el));
}

/* ══════════════════════════════════════════════════════════
   7. HERO PARTICLES
══════════════════════════════════════════════════════════ */
function initParticles() {
  if (prefersReducedMotion || isMobile()) return;

  const container = $('#heroParticles');
  if (!container) return;

  const count = 18;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';

    const size = Math.random() * 3 + 1;
    const x    = Math.random() * 100;
    const y    = Math.random() * 100;
    const dur  = (Math.random() * 4 + 3).toFixed(1);
    const del  = (Math.random() * 5).toFixed(1);

    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${x}%;
      top: ${y}%;
      --duration: ${dur}s;
      --delay: ${del}s;
      opacity: 0;
    `;

    container.appendChild(p);
  }
}

/* ══════════════════════════════════════════════════════════
   8. SMOOTH ANCHOR SCROLLING
══════════════════════════════════════════════════════════ */
function initSmoothScroll() {
  $$('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const target = $(anchor.getAttribute('href'));
      if (!target) return;
      e.preventDefault();

      const navH = $('#nav')?.offsetHeight || 80;
      const top  = target.getBoundingClientRect().top + window.scrollY - navH;

      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
}

/* ══════════════════════════════════════════════════════════
   9. CONTACT FORM
══════════════════════════════════════════════════════════ */
function initContactForm() {
  const form    = $('#contactForm');
  const success = $('#formSuccess');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const btn = form.querySelector('button[type="submit"]');
    btn.classList.add('loading');
    btn.disabled = true;

    // Simulate async submission (replace with real endpoint)
    await new Promise(r => setTimeout(r, 1400));

    btn.classList.remove('loading');
    btn.disabled = false;

    success.classList.add('visible');
    form.reset();

    setTimeout(() => success.classList.remove('visible'), 6000);
  });
}

/* ══════════════════════════════════════════════════════════
   10. GALLERY LIGHTBOX (minimal, cinematic)
══════════════════════════════════════════════════════════ */
function initGalleryLightbox() {
  const items = $$('.gallery-item');
  if (!items.length) return;

  // Build lightbox
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = `
    <div class="lightbox__backdrop"></div>
    <div class="lightbox__inner">
      <button class="lightbox__close" aria-label="Close">✕</button>
      <button class="lightbox__nav lightbox__nav--prev" aria-label="Previous">‹</button>
      <div class="lightbox__img-wrap">
        <img class="lightbox__img" src="" alt="" />
        <div class="lightbox__caption">
          <span class="lightbox__tag"></span>
          <h4 class="lightbox__title"></h4>
          <p class="lightbox__desc"></p>
        </div>
      </div>
      <button class="lightbox__nav lightbox__nav--next" aria-label="Next">›</button>
    </div>
  `;
  document.body.appendChild(lb);

  // Inject lightbox CSS
  const style = document.createElement('style');
  style.textContent = `
    .lightbox {
      position: fixed; inset: 0; z-index: 1000;
      display: flex; align-items: center; justify-content: center;
      opacity: 0; pointer-events: none;
      transition: opacity 0.4s ease;
    }
    .lightbox.open { opacity: 1; pointer-events: all; }
    .lightbox__backdrop {
      position: absolute; inset: 0;
      background: rgba(5, 8, 14, 0.94);
      backdrop-filter: blur(12px);
    }
    .lightbox__inner {
      position: relative; z-index: 1;
      display: flex; align-items: center; gap: 24px;
      max-width: 90vw; max-height: 90vh;
      padding: 0 16px;
    }
    .lightbox__img-wrap {
      position: relative;
      border-radius: 16px; overflow: hidden;
      max-height: 80vh;
      transform: scale(0.95);
      transition: transform 0.4s cubic-bezier(0.16,1,0.3,1);
    }
    .lightbox.open .lightbox__img-wrap { transform: scale(1); }
    .lightbox__img {
      max-width: 80vw; max-height: 76vh;
      object-fit: contain; display: block;
      border-radius: 16px;
    }
    .lightbox__caption {
      position: absolute; bottom: 0; left: 0; right: 0;
      padding: 32px 24px 24px;
      background: linear-gradient(to top, rgba(11,15,23,0.9) 0%, transparent 100%);
    }
    .lightbox__tag {
      font-size: 0.65rem; font-weight: 600; letter-spacing: 0.14em;
      text-transform: uppercase; color: #3b82f6;
      background: rgba(37,99,235,0.18); border: 1px solid rgba(37,99,235,0.3);
      padding: 3px 10px; border-radius: 4px; display: inline-block; margin-bottom: 8px;
    }
    .lightbox__title { font-family: 'Sora', sans-serif; font-size: 1.1rem; font-weight: 600; color: #f3f4f6; margin-bottom: 4px; }
    .lightbox__desc  { font-size: 0.8rem; color: #9ca3af; }
    .lightbox__close {
      position: fixed; top: 24px; right: 24px;
      width: 44px; height: 44px; border-radius: 50%;
      background: rgba(22,31,46,0.8); border: 1px solid rgba(255,255,255,0.1);
      color: #f3f4f6; font-size: 1.1rem; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: background 0.2s, transform 0.2s;
      z-index: 2;
    }
    .lightbox__close:hover { background: rgba(37,99,235,0.3); transform: scale(1.1); }
    .lightbox__nav {
      width: 48px; height: 48px; border-radius: 50%;
      background: rgba(22,31,46,0.7); border: 1px solid rgba(255,255,255,0.08);
      color: #f3f4f6; font-size: 1.8rem; cursor: pointer; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      transition: background 0.2s, transform 0.2s;
    }
    .lightbox__nav:hover { background: rgba(37,99,235,0.3); transform: scale(1.1); }
    @media (max-width: 600px) {
      .lightbox__nav { display: none; }
      .lightbox__img { max-width: 95vw; }
    }
  `;
  document.head.appendChild(style);

  let current = 0;

  // Collect gallery data
  const data = items.map(item => ({
    src:   item.querySelector('img')?.src || '',
    alt:   item.querySelector('img')?.alt || '',
    tag:   item.querySelector('.gallery-item__tag')?.textContent || '',
    title: item.querySelector('h4')?.textContent || '',
    desc:  item.querySelector('p')?.textContent || '',
  }));

  const lbImg   = lb.querySelector('.lightbox__img');
  const lbTag   = lb.querySelector('.lightbox__tag');
  const lbTitle = lb.querySelector('.lightbox__title');
  const lbDesc  = lb.querySelector('.lightbox__desc');

  function open(i) {
    current = ((i % data.length) + data.length) % data.length;
    const d = data[current];
    lbImg.src      = d.src;
    lbImg.alt      = d.alt;
    lbTag.textContent   = d.tag;
    lbTitle.textContent = d.title;
    lbDesc.textContent  = d.desc;
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
  }

  items.forEach((item, i) => item.addEventListener('click', () => open(i)));
  lb.querySelector('.lightbox__close').addEventListener('click', close);
  lb.querySelector('.lightbox__backdrop').addEventListener('click', close);
  lb.querySelector('.lightbox__nav--prev').addEventListener('click', () => open(current - 1));
  lb.querySelector('.lightbox__nav--next').addEventListener('click', () => open(current + 1));

  document.addEventListener('keydown', (e) => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape')     close();
    if (e.key === 'ArrowLeft')  open(current - 1);
    if (e.key === 'ArrowRight') open(current + 1);
  });
}


/* ══════════════════════════════════════════════════════════
   11. CARD TILT EFFECT (subtle, premium)
══════════════════════════════════════════════════════════ */
function initCardTilt() {
  if (prefersReducedMotion || isMobile()) return;

  $$('.service-card').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect  = card.getBoundingClientRect();
      const x     = e.clientX - rect.left;
      const y     = e.clientY - rect.top;
      const cx    = rect.width  / 2;
      const cy    = rect.height / 2;
      const rotX  = clamp((cy - y) / cy * 5, -5, 5);
      const rotY  = clamp((x - cx) / cx * 5, -5, 5);

      card.style.transform = `perspective(800px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateY(-6px)`;

      // Move glow to cursor
      const glow = card.querySelector('.service-card__glow');
      if (glow) {
        glow.style.top  = (y - 70) + 'px';
        glow.style.left = (x - 70) + 'px';
      }
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      const glow = card.querySelector('.service-card__glow');
      if (glow) {
        glow.style.top  = '';
        glow.style.left = '';
      }
    });
  });
}

/* ══════════════════════════════════════════════════════════
   12. AMBIENT CURSOR GLOW (desktop only, subtle)
══════════════════════════════════════════════════════════ */
function initCursorGlow() {
  if (prefersReducedMotion || isMobile()) return;

  const cursor = document.createElement('div');
  cursor.style.cssText = `
    position: fixed; pointer-events: none; z-index: 9999;
    width: 320px; height: 320px; border-radius: 50%;
    background: radial-gradient(circle, rgba(37,99,235,0.06) 0%, transparent 70%);
    transform: translate(-50%, -50%);
    transition: opacity 0.4s ease;
    opacity: 0;
  `;
  document.body.appendChild(cursor);

  let cx = 0, cy = 0, tx = 0, ty = 0;

  document.addEventListener('mousemove', (e) => {
    tx = e.clientX;
    ty = e.clientY;
    cursor.style.opacity = '1';
  });

  document.addEventListener('mouseleave', () => {
    cursor.style.opacity = '0';
  });

  function animateCursor() {
    cx = lerp(cx, tx, 0.1);
    cy = lerp(cy, ty, 0.1);
    cursor.style.left = cx + 'px';
    cursor.style.top  = cy + 'px';
    requestAnimationFrame(animateCursor);
  }
  animateCursor();
}

/* ══════════════════════════════════════════════════════════
   13. SECTION PARALLAX (subtle depth on scroll)
══════════════════════════════════════════════════════════ */
function initSectionParallax() {
  if (prefersReducedMotion || isMobile()) return;

  const targets = [
    { el: $('.about__bg-orb'),           speed: 0.08 },
    { el: $('.testimonials__bg-orb'),    speed: 0.06 },
    { el: $('.cta-mid__bg-orb--1'),      speed: 0.1  },
    { el: $('.cta-mid__bg-orb--2'),      speed: -0.07 },
    { el: $('.contact__bg-orb--1'),      speed: 0.09 },
    { el: $('.contact__bg-orb--2'),      speed: -0.06 },
  ].filter(t => t.el);

  function update() {
    const sy = window.scrollY;
    targets.forEach(({ el, speed }) => {
      const rect   = el.parentElement?.getBoundingClientRect() || { top: 0, height: 1 };
      const center = rect.top + rect.height / 2;
      const offset = (window.innerHeight / 2 - center) * speed;
      el.style.transform = `translateY(${offset}px)`;
    });
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => { update(); ticking = false; });
      ticking = true;
    }
  }, { passive: true });
}

/* ══════════════════════════════════════════════════════════
   14. HERO CAR DEPTH ON MOUSE MOVE
══════════════════════════════════════════════════════════ */
function initHeroMouseDepth() {
  if (prefersReducedMotion || isMobile()) return;

  const heroCar     = $('#heroCar');
  const heroContent = $('#heroContent');
  if (!heroCar || !heroContent) return;

  const hero = $('.hero');
  let mouseX = 0, mouseY = 0;
  let carMX = 0, carMY = 0;
  let conMX = 0, conMY = 0;

  hero.addEventListener('mousemove', (e) => {
    const rect = hero.getBoundingClientRect();
    mouseX = (e.clientX - rect.width  / 2) / rect.width;
    mouseY = (e.clientY - rect.height / 2) / rect.height;
  });

  function animate() {
    carMX = lerp(carMX, mouseX * -14, 0.06);
    carMY = lerp(carMY, mouseY * -8,  0.06);
    conMX = lerp(conMX, mouseX * 6,   0.04);
    conMY = lerp(conMY, mouseY * 4,   0.04);

    // Blend with parallax scroll offset (already applied via targetCarY)
    heroCar.style.transform = `translateY(${targetCarY}px) translateX(${carMX}px)`;
    heroContent.style.transform = `translateX(${conMX}px)`;

    requestAnimationFrame(animate);
  }
  animate();
}

/* ══════════════════════════════════════════════════════════
   15. ACTIVE NAV HIGHLIGHT ON SCROLL
══════════════════════════════════════════════════════════ */
function initActiveNav() {
  const sections = $$('section[id]');
  const navLinks = $$('.nav__links a[href^="#"]');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach(link => {
          link.classList.toggle(
            'active',
            link.getAttribute('href') === `#${id}`
          );
        });
      }
    });
  }, { threshold: 0.35, rootMargin: '-80px 0px -40% 0px' });

  sections.forEach(s => observer.observe(s));

  // CSS for active state
  const style = document.createElement('style');
  style.textContent = `.nav__links a.active { color: var(--text-primary) !important; }
  .nav__links a.active::after { width: 100% !important; }`;
  document.head.appendChild(style);
}

/* ══════════════════════════════════════════════════════════
   16. MARQUEE — PAUSE ON HOVER
══════════════════════════════════════════════════════════ */
function initMarquee() {
  const track = $('.marquee-track');
  if (!track) return;

  const strip = $('.marquee-strip');
  strip?.addEventListener('mouseenter', () => {
    track.style.animationPlayState = 'paused';
  });
  strip?.addEventListener('mouseleave', () => {
    track.style.animationPlayState = 'running';
  });
}

/* ══════════════════════════════════════════════════════════
   17. IMAGE LAZY LOAD — Fade in when loaded
══════════════════════════════════════════════════════════ */
function initImageFade() {
  const style = document.createElement('style');
  style.textContent = `
    img { opacity: 0; transition: opacity 0.6s ease; }
    img.loaded { opacity: 1; }
    img[loading="eager"] { opacity: 1; }
  `;
  document.head.appendChild(style);

  $$('img[loading="lazy"]').forEach(img => {
    if (img.complete) {
      img.classList.add('loaded');
    } else {
      img.addEventListener('load',  () => img.classList.add('loaded'));
      img.addEventListener('error', () => img.classList.add('loaded'));
    }
  });
}

/* ══════════════════════════════════════════════════════════
   18. SCROLL-TRIGGERED SECTION GLOW
══════════════════════════════════════════════════════════ */
function initSectionGlow() {
  if (prefersReducedMotion) return;

  const style = document.createElement('style');
  style.textContent = `
    .section-in-view .section-eyebrow { animation: eyebrowPulse 0.6s ease forwards; }
    @keyframes eyebrowPulse {
      0%   { text-shadow: 0 0 0 transparent; }
      50%  { text-shadow: 0 0 12px rgba(59,130,246,0.5); }
      100% { text-shadow: 0 0 0 transparent; }
    }
  `;
  document.head.appendChild(style);

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      entry.target.classList.toggle('section-in-view', entry.isIntersecting);
    });
  }, { threshold: 0.2 });

  $$('section').forEach(s => observer.observe(s));
}

/* ══════════════════════════════════════════════════════════
   19. HERO HEADLINE WORD SPLIT ANIMATION
══════════════════════════════════════════════════════════ */
function initHeadlineSplit() {
  if (prefersReducedMotion) return;

  const headline = $('.hero__headline');
  if (!headline) return;

  // Split into words and wrap each
  const lines = headline.innerHTML.split(/<br\s*\/?>/i);
  headline.innerHTML = lines.map(line => {
    const words = line.split(' ').filter(Boolean);
    return words.map(word => {
      // Preserve <em> tags
      if (word.includes('<em>') || word.includes('</em>')) return word;
      return `<span class="word-wrap"><span class="word-inner">${word}</span></span>`;
    }).join(' ');
  }).join('<br/>');

  const style = document.createElement('style');
  style.textContent = `
    .word-wrap { display: inline-block; overflow: hidden; vertical-align: bottom; }
    .word-inner {
      display: inline-block;
      transform: translateY(110%);
      opacity: 0;
      transition: transform 0.8s cubic-bezier(0.16,1,0.3,1), opacity 0.5s ease;
    }
    .hero__headline.words-visible .word-inner {
      transform: translateY(0);
      opacity: 1;
    }
  `;
  document.head.appendChild(style);

  // Stagger each word
  const words = $$('.word-inner', headline);
  words.forEach((w, i) => {
    w.style.transitionDelay = `${0.3 + i * 0.07}s`;
  });

  // Trigger after short delay
  setTimeout(() => {
    headline.classList.add('words-visible');
  }, 150);
}

/* ══════════════════════════════════════════════════════════
   20. RESIZE HANDLER
══════════════════════════════════════════════════════════ */
function initResizeHandler() {
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // Recalculate any position-dependent values
      scrollY = window.scrollY;
    }, 150);
  });
}

/* ══════════════════════════════════════════════════════════
   INIT — Boot everything when DOM is ready
══════════════════════════════════════════════════════════ */
function init() {
  initScrollProgress();
  initNav();
  initHeroEntrance();
  initHeadlineSplit();
  initParticles();
  initScrollReveal();
  initCounters();
  initSmoothScroll();
  initContactForm();
  initGalleryLightbox();
  initCardTilt();
  initCursorGlow();
  initSectionParallax();
  initHeroParallax();
  initHeroMouseDepth();
  initActiveNav();
  initMarquee();
  initImageFade();
  initSectionGlow();
  initResizeHandler();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

/* ═══════════════════════════════════════════════════════
   APEX AUTO STUDIO — Cinematic Scroll Engine v2
   Single unified rAF loop. CSS custom properties drive
   every scroll-reactive element from one source of truth.
═══════════════════════════════════════════════════════ */
'use strict';

/* ── UTILITIES ─────────────────────────────────────── */
const qs  = (s, r = document) => r.querySelector(s);
const qsa = (s, r = document) => [...r.querySelectorAll(s)];
const clamp  = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const lerp   = (a, b, t)    => a + (b - a) * t;
const norm   = (v, lo, hi)  => clamp((v - lo) / (hi - lo), 0, 1);
const isMob  = () => window.innerWidth <= 768;
const noMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── SHARED STATE (single read per frame) ──────────── */
const S = {
  sy: 0,          // current scroll Y (raw)
  vh: 0,          // viewport height
  dh: 0,          // document height
  /* smoothed values */
  smooth: 0,      // lerped scroll position
  /* hero layer targets */
  bgY:  0, bgYt:  0,
  carY: 0, carYt: 0,
  carX: 0, carXt: 0,
  conX: 0, conXt: 0,
  mx: 0, my: 0,   // normalised mouse -0.5…0.5
};

const root = document.documentElement;

/* ══════════════════════════════════════════════════
   1. MASTER RAF LOOP
   All transforms written as CSS vars → GPU composite
══════════════════════════════════════════════════ */
function masterLoop() {
  /* ── read DOM once ── */
  S.sy = window.scrollY;
  S.vh = window.innerHeight;
  S.dh = document.documentElement.scrollHeight;

  /* ── smooth scroll progress 0→1 ── */
  const rawP = norm(S.sy, 0, S.dh - S.vh);
  S.smooth   = lerp(S.smooth, rawP, 0.04);

  /* publish global scroll vars */
  root.style.setProperty('--scroll-y',  S.sy.toFixed(1));
  root.style.setProperty('--scroll-p',  rawP.toFixed(4));

  /* ── hero parallax ── */
  if (!noMotion) {
    const heroH  = S.vh;
    const heroP  = norm(S.sy, 0, heroH * 1.4);   // 0→1 while hero is visible

    /* background: slow drift down */
    S.bgYt  = S.sy * 0.28;
    S.bgY   = lerp(S.bgY,  S.bgYt,  0.055);

    /* car: slower than scroll + mouse X */
    S.carYt = S.sy * 0.13;
    S.carY  = lerp(S.carY, S.carYt, 0.07);

    /* mouse depth only when hero is visible */
    if (!isMob() && heroP < 1) {
      S.carXt = S.mx * -18;
      S.conXt = S.mx * 7;
    } else {
      S.carXt = 0;
      S.conXt = 0;
    }
    S.carX = lerp(S.carX, S.carXt, 0.06);
    S.conX = lerp(S.conX, S.conXt, 0.05);

    /* hero content: fade + lift as user scrolls */
    const heroFade  = clamp(1 - heroP * 1.6, 0, 1);
    const heroLift  = S.sy * 0.08;

    root.style.setProperty('--hero-bg-y',    `${S.bgY.toFixed(1)}px`);
    root.style.setProperty('--hero-car-y',   `${S.carY.toFixed(1)}px`);
    root.style.setProperty('--hero-car-x',   `${S.carX.toFixed(1)}px`);
    root.style.setProperty('--hero-con-x',   `${S.conX.toFixed(1)}px`);
    root.style.setProperty('--hero-con-lift',`${heroLift.toFixed(1)}px`);
    root.style.setProperty('--hero-fade',    heroFade.toFixed(3));
    root.style.setProperty('--hero-p',       heroP.toFixed(3));
  }

  /* ── per-section depth ── */
  updateSectionDepth();

  /* ── gallery image drift ── */
  updateGalleryDepth();

  requestAnimationFrame(masterLoop);
}


/* ══════════════════════════════════════════════════
   2. SECTION DEPTH ENGINE
   Each section gets a --depth-p (0→1) when entering
   viewport and an ambient orb that drifts on scroll
══════════════════════════════════════════════════ */
const depthSections = [];

function registerDepthSections() {
  qsa('[data-depth]').forEach(el => {
    depthSections.push({
      el,
      orb:   el.querySelector('.section-depth-orb'),
      speed: parseFloat(el.dataset.depth) || 0.06,
    });
  });
}

function updateSectionDepth() {
  if (noMotion || isMob()) return;
  depthSections.forEach(({ el, orb, speed }) => {
    const rect = el.getBoundingClientRect();
    /* section progress: -1 (above) → 0 (center) → 1 (below) */
    const p = (S.vh / 2 - (rect.top + rect.height / 2)) / S.vh;
    el.style.setProperty('--depth-p', p.toFixed(3));
    if (orb) {
      orb.style.transform = `translateY(${(p * speed * S.vh * 0.4).toFixed(1)}px)`;
    }
  });
}

/* ══════════════════════════════════════════════════
   3. GALLERY IMAGE DRIFT
   Each gallery image moves at a slightly different
   rate to create layered depth
══════════════════════════════════════════════════ */
const galleryItems = [];

function registerGalleryItems() {
  qsa('.gallery-item').forEach((item, i) => {
    const speeds = [0.06, 0.04, 0.08, 0.05, 0.07, 0.04];
    galleryItems.push({ item, img: item.querySelector('img'), speed: speeds[i % speeds.length] });
  });
}

function updateGalleryDepth() {
  if (noMotion || isMob()) return;
  galleryItems.forEach(({ item, img, speed }) => {
    if (!img) return;
    const rect = item.getBoundingClientRect();
    if (rect.bottom < -200 || rect.top > S.vh + 200) return;
    const p = (S.vh / 2 - (rect.top + rect.height / 2)) / S.vh;
    img.style.transform = `scale(1.08) translateY(${(p * speed * S.vh * 0.35).toFixed(1)}px)`;
  });
}

/* ══════════════════════════════════════════════════
   4. MOUSE TRACKER (hero depth)
══════════════════════════════════════════════════ */
function initMouseTracker() {
  if (noMotion || isMob()) return;
  document.addEventListener('mousemove', e => {
    S.mx = (e.clientX / window.innerWidth)  - 0.5;
    S.my = (e.clientY / window.innerHeight) - 0.5;
  }, { passive: true });
}

/* ══════════════════════════════════════════════════
   5. SCROLL PROGRESS BAR
══════════════════════════════════════════════════ */
function initScrollProgress() {
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  document.body.prepend(bar);
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
  }, { passive: true });
}

/* ══════════════════════════════════════════════════
   6. NAV
══════════════════════════════════════════════════ */
function initNav() {
  const nav  = qs('#nav');
  const ham  = qs('#hamburger');
  const links = qs('#navLinks');

  const tick = () => nav.classList.toggle('scrolled', window.scrollY > 60);
  window.addEventListener('scroll', tick, { passive: true });
  tick();

  ham.addEventListener('click', () => {
    const open = ham.classList.toggle('open');
    links.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });

  qsa('a', links).forEach(a => a.addEventListener('click', () => {
    ham.classList.remove('open');
    links.classList.remove('open');
    document.body.style.overflow = '';
  }));

  document.addEventListener('click', e => {
    if (links.classList.contains('open') && !nav.contains(e.target)) {
      ham.classList.remove('open');
      links.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  /* active link highlight */
  const sections = qsa('section[id]');
  const navAs    = qsa('.nav__links a[href^="#"]');
  const obs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        navAs.forEach(a => a.classList.toggle('nav-active', a.getAttribute('href') === `#${en.target.id}`));
      }
    });
  }, { threshold: 0.35, rootMargin: '-80px 0px -40% 0px' });
  sections.forEach(s => obs.observe(s));
}


/* ══════════════════════════════════════════════════
   7. CINEMATIC SCROLL REVEALS
   Elements reveal with cinematic timing + stagger.
   Each element type has a unique choreography.
══════════════════════════════════════════════════ */
function initScrollReveals() {
  const baseOpts = { threshold: 0.08, rootMargin: '0px 0px -48px 0px' };

  const observer = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el    = en.target;
      const delay = parseInt(el.dataset.delay || 0, 10);
      setTimeout(() => el.classList.add('visible'), delay);
      observer.unobserve(el);
    });
  }, baseOpts);

  /* Cards get cascading stagger within each row */
  const cardObserver = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const grid = en.target;
      qsa('.reveal-card, .testi-card', grid).forEach((card, i) => {
        setTimeout(() => card.classList.add('visible'), i * 90);
      });
      cardObserver.unobserve(grid);
    });
  }, { threshold: 0.06 });

  /* Gallery items: scale+fade cascade */
  const galleryObs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const grid = en.target;
      qsa('.reveal-gallery', grid).forEach((item, i) => {
        setTimeout(() => item.classList.add('visible'), i * 110);
      });
      galleryObs.unobserve(grid);
    });
  }, { threshold: 0.04 });

  /* Register everything */
  qsa('.reveal-up, .reveal-left, .reveal-right').forEach(el => {
    if (el.closest('#heroContent')) return; // hero handled separately
    observer.observe(el);
  });

  const serviceGrid = qs('.services__grid');
  if (serviceGrid) cardObserver.observe(serviceGrid);
  const testiGrid = qs('.testimonials__grid');
  if (testiGrid) cardObserver.observe(testiGrid);

  const galleryGrid = qs('.gallery__grid');
  if (galleryGrid) galleryObs.observe(galleryGrid);

  /* Numbers strip individual items */
  qsa('.numbers-item').forEach((el, i) => {
    const num = new IntersectionObserver(ens => {
      ens.forEach(en => {
        if (!en.isIntersecting) return;
        setTimeout(() => en.target.classList.add('visible'), i * 100);
        num.unobserve(en.target);
      });
    }, baseOpts);
    num.observe(el);
  });
}

/* ══════════════════════════════════════════════════
   8. HERO ENTRANCE
══════════════════════════════════════════════════ */
function initHeroEntrance() {
  const els = qsa('#heroContent .reveal-up');
  els.forEach((el, i) => {
    setTimeout(() => el.classList.add('visible'), 300 + i * 150);
  });

  /* Word-split headline */
  if (noMotion) return;
  const hl = qs('.hero__headline');
  if (!hl) return;

  const lines = hl.innerHTML.split(/<br\s*\/?>/i);
  hl.innerHTML = lines.map(line => {
    return line.replace(/(<em>.*?<\/em>|[^\s<]+)/g, match => {
      if (match.startsWith('<em>')) return match;
      return `<span class="ww"><span class="wi">${match}</span></span>`;
    });
  }).join('<br/>');

  qsa('.wi', hl).forEach((w, i) => {
    w.style.transitionDelay = `${0.35 + i * 0.06}s`;
  });
  setTimeout(() => hl.classList.add('hl-visible'), 120);
}

/* ══════════════════════════════════════════════════
   9. COUNTER ANIMATION
══════════════════════════════════════════════════ */
function initCounters() {
  const ease = t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t;
  qsa('[data-count]').forEach(el => {
    const obs = new IntersectionObserver(ens => {
      ens.forEach(en => {
        if (!en.isIntersecting) return;
        const target = +en.target.dataset.count;
        const dur    = 1800;
        const t0     = performance.now();
        const step   = now => {
          const p = clamp((now - t0) / dur, 0, 1);
          en.target.textContent = Math.round(ease(p) * target).toLocaleString('en-IN');
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        obs.unobserve(en.target);
      });
    }, { threshold: 0.5 });
    obs.observe(el);
  });
}

/* ══════════════════════════════════════════════════
   10. HERO PARTICLES
══════════════════════════════════════════════════ */
function initParticles() {
  if (noMotion || isMob()) return;
  const c = qs('#heroParticles');
  if (!c) return;
  for (let i = 0; i < 20; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 2.5 + 1;
    p.style.cssText = `width:${size}px;height:${size}px;left:${Math.random()*100}%;top:${Math.random()*100}%;
      --dur:${(Math.random()*4+3).toFixed(1)}s;--del:${(Math.random()*6).toFixed(1)}s;`;
    c.appendChild(p);
  }
}

/* ══════════════════════════════════════════════════
   11. SMOOTH ANCHOR SCROLL
══════════════════════════════════════════════════ */
function initSmoothScroll() {
  qsa('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const t = qs(a.getAttribute('href'));
      if (!t) return;
      e.preventDefault();
      const navH = qs('#nav')?.offsetHeight || 72;
      window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - navH, behavior: 'smooth' });
    });
  });
}

/* ══════════════════════════════════════════════════
   12. CARD TILT (service + testi cards)
══════════════════════════════════════════════════ */
function initCardTilt() {
  if (noMotion || isMob()) return;
  qsa('.service-card, .testi-card').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r  = card.getBoundingClientRect();
      const x  = e.clientX - r.left, y = e.clientY - r.top;
      const rx = clamp((r.height/2 - y) / r.height * 6, -6, 6);
      const ry = clamp((x - r.width/2)  / r.width  * 6, -6, 6);
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-5px)`;
      const glow = card.querySelector('.service-card__glow');
      if (glow) { glow.style.left = (x-70)+'px'; glow.style.top = (y-70)+'px'; }
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      const glow = card.querySelector('.service-card__glow');
      if (glow) { glow.style.left = ''; glow.style.top = ''; }
    });
  });
}

/* ══════════════════════════════════════════════════
   13. AMBIENT CURSOR GLOW
══════════════════════════════════════════════════ */
function initCursorGlow() {
  if (noMotion || isMob()) return;
  const g = Object.assign(document.createElement('div'), {
    style: `position:fixed;pointer-events:none;z-index:9998;
      width:380px;height:380px;border-radius:50%;opacity:0;
      background:radial-gradient(circle,rgba(37,99,235,0.055) 0%,transparent 70%);
      transform:translate(-50%,-50%);transition:opacity .5s;`
  });
  document.body.appendChild(g);
  let cx=0,cy=0,tx=0,ty=0;
  document.addEventListener('mousemove', e => { tx=e.clientX; ty=e.clientY; g.style.opacity='1'; }, {passive:true});
  document.addEventListener('mouseleave', () => g.style.opacity='0');
  const loop = () => {
    cx=lerp(cx,tx,0.09); cy=lerp(cy,ty,0.09);
    g.style.left=cx+'px'; g.style.top=cy+'px';
    requestAnimationFrame(loop);
  };
  loop();
}

/* ══════════════════════════════════════════════════
   14. CONTACT FORM
══════════════════════════════════════════════════ */
function initContactForm() {
  const form = qs('#contactForm'), ok = qs('#formSuccess');
  if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.classList.add('loading'); btn.disabled = true;
    await new Promise(r => setTimeout(r, 1400));
    btn.classList.remove('loading'); btn.disabled = false;
    ok.classList.add('visible'); form.reset();
    setTimeout(() => ok.classList.remove('visible'), 6000);
  });
}

/* ══════════════════════════════════════════════════
   15. GALLERY LIGHTBOX
══════════════════════════════════════════════════ */
function initGalleryLightbox() {
  const items = qsa('.gallery-item');
  if (!items.length) return;

  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = `<div class="lb-back"></div><div class="lb-body">
    <button class="lb-close">✕</button>
    <button class="lb-nav lb-prev">‹</button>
    <div class="lb-wrap"><img class="lb-img" src="" alt=""/>
      <div class="lb-cap"><span class="lb-tag"></span><h4 class="lb-title"></h4><p class="lb-sub"></p></div>
    </div>
    <button class="lb-nav lb-next">›</button></div>`;
  document.body.appendChild(lb);

  const style = document.createElement('style');
  style.textContent = `.lightbox{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;opacity:0;pointer-events:none;transition:opacity .4s ease}
.lightbox.open{opacity:1;pointer-events:all}.lb-back{position:absolute;inset:0;background:rgba(5,8,14,.93);backdrop-filter:blur(14px)}
.lb-body{position:relative;z-index:1;display:flex;align-items:center;gap:20px;padding:0 12px;max-width:92vw}
.lb-wrap{position:relative;border-radius:14px;overflow:hidden;max-height:82vh;transform:scale(.94);transition:transform .45s cubic-bezier(.16,1,.3,1)}
.lightbox.open .lb-wrap{transform:scale(1)}.lb-img{max-width:78vw;max-height:78vh;object-fit:contain;border-radius:14px;display:block}
.lb-cap{position:absolute;bottom:0;left:0;right:0;padding:28px 22px 20px;background:linear-gradient(to top,rgba(11,15,23,.9),transparent)}
.lb-tag{font-size:.64rem;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#3b82f6;background:rgba(37,99,235,.18);border:1px solid rgba(37,99,235,.3);padding:3px 10px;border-radius:4px;display:inline-block;margin-bottom:7px}
.lb-title{font-family:'Sora',sans-serif;font-size:1.05rem;font-weight:600;color:#f3f4f6;margin-bottom:3px}.lb-sub{font-size:.77rem;color:#9ca3af}
.lb-close{position:fixed;top:22px;right:22px;width:42px;height:42px;border-radius:50%;background:rgba(22,31,46,.85);border:1px solid rgba(255,255,255,.1);color:#f3f4f6;font-size:1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .2s,transform .2s;z-index:2}
.lb-close:hover{background:rgba(37,99,235,.3);transform:scale(1.1)}
.lb-nav{width:46px;height:46px;border-radius:50%;background:rgba(22,31,46,.75);border:1px solid rgba(255,255,255,.08);color:#f3f4f6;font-size:1.7rem;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;transition:background .2s,transform .2s}
.lb-nav:hover{background:rgba(37,99,235,.3);transform:scale(1.1)}
@media(max-width:600px){.lb-nav{display:none}.lb-img{max-width:95vw}}`;
  document.head.appendChild(style);

  let cur = 0;
  const data = items.map(it => ({
    src: it.querySelector('img')?.src||'', alt: it.querySelector('img')?.alt||'',
    tag: it.querySelector('.gallery-item__tag')?.textContent||'',
    title: it.querySelector('h4')?.textContent||'', sub: it.querySelector('p')?.textContent||''
  }));
  const [img,tag,title,sub] = ['.lb-img','.lb-tag','.lb-title','.lb-sub'].map(s=>lb.querySelector(s));

  function open(i) {
    cur = ((i%data.length)+data.length)%data.length;
    const d = data[cur];
    img.src = d.src; img.alt = d.alt;
    tag.textContent=d.tag; title.textContent=d.title; sub.textContent=d.sub;
    lb.classList.add('open'); document.body.style.overflow='hidden';
  }
  function close() { lb.classList.remove('open'); document.body.style.overflow=''; }

  items.forEach((it,i) => it.addEventListener('click', ()=>open(i)));
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-back').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', ()=>open(cur-1));
  lb.querySelector('.lb-next').addEventListener('click', ()=>open(cur+1));
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key==='Escape') close();
    if (e.key==='ArrowLeft')  open(cur-1);
    if (e.key==='ArrowRight') open(cur+1);
  });
}

/* ══════════════════════════════════════════════════
   16. MARQUEE PAUSE ON HOVER
══════════════════════════════════════════════════ */
function initMarquee() {
  const strip = qs('.marquee-strip');
  const track = qs('.marquee-track');
  if (!strip||!track) return;
  strip.addEventListener('mouseenter', ()=>track.style.animationPlayState='paused');
  strip.addEventListener('mouseleave', ()=>track.style.animationPlayState='running');
}

/* ══════════════════════════════════════════════════
   17. IMAGE FADE-IN ON LOAD
══════════════════════════════════════════════════ */
function initImageFade() {
  const s = document.createElement('style');
  s.textContent = `img{opacity:0;transition:opacity .65s ease}img.loaded,img[loading="eager"]{opacity:1}`;
  document.head.appendChild(s);
  qsa('img[loading="lazy"]').forEach(img => {
    if (img.complete) img.classList.add('loaded');
    else { img.addEventListener('load',  ()=>img.classList.add('loaded'));
           img.addEventListener('error', ()=>img.classList.add('loaded')); }
  });
}

/* ══════════════════════════════════════════════════
   18. SECTION ATMOSPHERE SHIFT
   As each section enters the viewport, the body
   receives a class that shifts the global ambient
   glow colour via CSS vars.
══════════════════════════════════════════════════ */
function initAtmosphereShift() {
  if (noMotion) return;
  const atmospheres = {
    'hero':         { '--atm-hue': '220', '--atm-sat': '70%', '--atm-lit': '40%' },
    'services':     { '--atm-hue': '215', '--atm-sat': '65%', '--atm-lit': '35%' },
    'about':        { '--atm-hue': '210', '--atm-sat': '60%', '--atm-lit': '32%' },
    'gallery':      { '--atm-hue': '225', '--atm-sat': '68%', '--atm-lit': '38%' },
    'testimonials': { '--atm-hue': '218', '--atm-sat': '62%', '--atm-lit': '36%' },
    'contact':      { '--atm-hue': '220', '--atm-sat': '65%', '--atm-lit': '34%' },
  };
  const obs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const atm = atmospheres[en.target.id];
      if (atm) Object.entries(atm).forEach(([k,v]) => root.style.setProperty(k,v));
    });
  }, { threshold: 0.25 });
  Object.keys(atmospheres).forEach(id => {
    const el = qs(`#${id}`);
    if (el) obs.observe(el);
  });
}

/* ══════════════════════════════════════════════════
   19. CINEMATIC SECTION TRANSITIONS
   Inject inter-section fade/blur overlays in JS
   so they sit above content but below nav.
══════════════════════════════════════════════════ */
function initSectionTransitions() {
  if (noMotion) return;

  /* Each connector fades its top edge into the bottom
     of the previous section, creating soft scene blending */
  const connectors = qsa('.scene-connector');
  const obs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const ratio = en.intersectionRatio;
      en.target.style.opacity = (ratio * 1.4).toFixed(3);
    });
  }, { threshold: Array.from({length:20},(_,i)=>i/20) });

  connectors.forEach(c => obs.observe(c));
}

/* ══════════════════════════════════════════════════
   20. RESIZE HANDLER
══════════════════════════════════════════════════ */
function initResize() {
  let t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => { S.vh = window.innerHeight; }, 160);
  });
}

/* ══════════════════════════════════════════════════
   BOOT
══════════════════════════════════════════════════ */
/* ══════════════════════════════════════════════════
   19b. SECTION ENTRANCE — adds s-visible class so
   sections slide up and fade in as they enter view
══════════════════════════════════════════════════ */
function initSectionEntrance() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('s-visible');
        obs.unobserve(en.target);
      }
    });
  }, { threshold: 0.06 });

  qsa('section, .numbers-strip, .marquee-strip').forEach(el => obs.observe(el));
}

function init() {
  S.vh = window.innerHeight;
  S.dh = document.documentElement.scrollHeight;

  registerDepthSections();
  registerGalleryItems();
  initSectionEntrance();

  initScrollProgress();
  initNav();
  initMouseTracker();
  initHeroEntrance();
  initParticles();
  initScrollReveals();
  initCounters();
  initSmoothScroll();
  initContactForm();
  initGalleryLightbox();
  initCardTilt();
  initCursorGlow();
  initMarquee();
  initImageFade();
  initAtmosphereShift();
  initSectionTransitions();
  initResize();

  /* kick off master loop */
  requestAnimationFrame(masterLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

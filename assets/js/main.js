/* Shisha-Lounge – Skripte
   - Video im Einstieg erst zeigen, wenn es läuft (kein Blitzen)
   - Farbflächen stapeln sich beim Scrollen (CSS sticky, hier nur die Höhe)
   - Lenis für weiches Scrollen, GSAP für Abdunkeln und leichte Foto-Bewegung
   - Menü auf dem Handy, Reservierungsformular (Formspree) */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- Video ---------- */
  const video = document.querySelector('.hero__video');
  if (video) {
    if (reduce) {
      video.pause();
      video.removeAttribute('autoplay');
    } else {
      const zeigen = () => video.classList.add('is-bereit');
      if (video.readyState >= 3 && !video.paused) zeigen();
      else video.addEventListener('playing', zeigen, { once: true });
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    }
  }

  /* ---------- Stapel ---------- */
  const stapel = document.querySelector('.stapel');
  const panels = [...document.querySelectorAll('.panel')];

  // Natürliche Position einer Fläche im Dokument (sticky ändert die Lage im Fluss nicht)
  const naturTop = (panel) => {
    let y = stapel.getBoundingClientRect().top + window.scrollY;
    for (const p of panels) {
      if (p === panel) break;
      y += p.offsetHeight;
    }
    return y;
  };

  // Hohe Flächen kleben erst, wenn ihr unteres Ende unten ankommt
  const setzeTops = () => {
    const vh = window.innerHeight;
    panels.forEach((p) => { p.style.top = Math.min(0, vh - p.offsetHeight) + 'px'; });
  };

  let rafId = 0;
  const neuBerechnen = () => {
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      setzeTops();
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  };
  setzeTops();
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(neuBerechnen);
    panels.forEach((p) => ro.observe(p));
  }
  window.addEventListener('resize', neuBerechnen);

  /* ---------- Weiches Scrollen ---------- */
  let lenis = null;
  const hatGsap = window.gsap && window.ScrollTrigger;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.11 });
    if (hatGsap) {
      lenis.on('scroll', window.ScrollTrigger.update);
      window.gsap.ticker.add((t) => lenis.raf(t * 1000));
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  // Während des Intros steht die Seite still (intro.js gibt sie frei)
  if (lenis && root.classList.contains('intro-sperre')) lenis.stop();

  const scrolleZu = (y) => {
    if (lenis) lenis.scrollTo(y, { duration: 1.2 });
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ---------- Abdunkeln und Foto-Bewegung ---------- */
  if (!reduce && hatGsap) {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);

    panels.forEach((p, i) => {
      const next = panels[i + 1];
      const schatten = p.querySelector('.panel__schatten');
      if (!next || !schatten) return;
      gsap.fromTo(schatten, { opacity: 0 }, {
        opacity: 0.6,
        ease: 'none',
        scrollTrigger: {
          start: () => naturTop(next) - window.innerHeight,
          end: () => naturTop(next),
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    });

    document.querySelectorAll('.bogen img').forEach((img) => {
      const bogen = img.parentElement;
      const panel = bogen.closest('.panel');
      const bogenTop = () => naturTop(panel) + (bogen.getBoundingClientRect().top - panel.getBoundingClientRect().top);
      gsap.fromTo(img, { yPercent: -5 }, {
        yPercent: 5,
        ease: 'none',
        scrollTrigger: {
          start: () => bogenTop() - window.innerHeight,
          end: () => bogenTop() + bogen.offsetHeight,
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    });
  }

  /* ---------- Kopfzeile ---------- */
  const kopf = document.querySelector('[data-kopf]');
  const kopfPruefen = () => {
    kopf.classList.toggle('is-fest', window.scrollY > window.innerHeight * 0.55);
  };
  kopfPruefen();
  window.addEventListener('scroll', kopfPruefen, { passive: true });

  /* ---------- Menü (Handy) ---------- */
  const menuBtn = document.querySelector('[data-menu]');
  const menuText = menuBtn && menuBtn.querySelector('.kopf__menu-text');
  const menuSetzen = (offen) => {
    root.classList.toggle('nav-offen', offen);
    menuBtn.setAttribute('aria-expanded', String(offen));
    menuText.textContent = offen ? menuText.dataset.zu : menuText.dataset.auf;
    if (lenis) (offen ? lenis.stop() : lenis.start());
    document.body.style.overflow = offen ? 'hidden' : '';
  };
  if (menuBtn) {
    menuBtn.addEventListener('click', () => menuSetzen(!root.classList.contains('nav-offen')));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && root.classList.contains('nav-offen')) { menuSetzen(false); menuBtn.focus(); }
    });
  }

  /* ---------- Sprungmarken ---------- */
  const zielY = (ziel) => {
    const panel = ziel.closest('.panel');
    if (panel && panel === ziel) return naturTop(panel);
    if (panel) return naturTop(panel) + (ziel.getBoundingClientRect().top - panel.getBoundingClientRect().top) - 80;
    return ziel.getBoundingClientRect().top + window.scrollY;
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id === '#') return;
    const ziel = document.querySelector(id);
    if (!ziel) return;
    e.preventDefault();
    if (root.classList.contains('nav-offen')) menuSetzen(false);
    scrolleZu(Math.max(0, zielY(ziel)));
    history.replaceState(null, '', id === '#top' ? location.pathname : id);
  });

  /* ---------- Nach dem Intro ---------- */
  document.addEventListener('intro:ende', () => {
    if (lenis) lenis.start();
    const id = location.hash;
    let ziel = null;
    try { ziel = id && id !== '#top' ? document.querySelector(id) : null; } catch (err) { ziel = null; }
    if (ziel) scrolleZu(Math.max(0, zielY(ziel)));
    else if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
  });

  /* ---------- Formular ---------- */
  const heute = document.querySelector('[data-heute]');
  if (heute) {
    const d = new Date();
    heute.min = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  const form = document.querySelector('.form');
  if (form) {
    const status = form.querySelector('.form__status');
    const knopf = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.classList.add('ist-geprueft');
      if (!form.checkValidity()) {
        status.textContent = form.dataset.msgPflicht;
        const erstes = form.querySelector(':invalid');
        if (erstes) erstes.focus();
        return;
      }
      if (form.action.includes('DEINE_FORMSPREE_ID')) {
        status.textContent = form.dataset.msgOffline;
        return;
      }
      status.textContent = form.dataset.msgSenden;
      knopf.disabled = true;
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        form.classList.remove('ist-geprueft');
        status.textContent = form.dataset.msgOk;
      } catch {
        status.textContent = form.dataset.msgFehler;
      } finally {
        knopf.disabled = false;
      }
    });
  }
})();

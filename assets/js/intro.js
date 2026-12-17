/* Skylounge – Intro
   Läuft direkt nach dem Intro-Markup (nicht verzögert), damit das Video sofort startet.
   Ablauf: Video (Rauch, Name) → der Name steht kurz → die Seite öffnet sich von selbst:
   Kamera taucht ein, Bild wird dunkel, die Seite blendet ein. „Überspringen“ oder Esc geht jederzeit.
   Ohne Autoplay (z. B. Stromsparmodus) oder bei „Weniger Bewegung“: gleich das Schlussbild. */
(() => {
  const root = document.documentElement;
  const intro = document.querySelector('[data-intro]');
  if (!intro) return;

  // Sprachwechsel: Link zur anderen Sprache merkt sich, dass das Intro schon lief
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[hreflang][lang]');
    if (a) { try { sessionStorage.setItem('sky-intro-weg', '1'); } catch (err) { /* privat */ } }
    if (e.target.closest('[data-intro-nochmal]')) location.assign(location.pathname);
  });

  if (!root.classList.contains('intro-an')) { intro.hidden = true; return; }

  // Nach dem Neuladen nicht mitten in der Seite landen, wenn das Intro aufgeht
  try { history.scrollRestoration = 'manual'; } catch (err) { /* egal */ }

  const video = intro.querySelector('[data-intro-video]');
  const weiter = intro.querySelector('[data-intro-weiter]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoch = window.matchMedia('(orientation: portrait)').matches;
  const pfad = intro.dataset.pfad || 'assets/video/intro/';
  // Sekunde im Video, ab der Name und Zeile stehen (quer: Kling 4.0, hoch: Blender)
  const ZEIT_NAME = hoch ? 4.5 : 3.3;
  // So lange bleibt der Name stehen, bevor sich die Seite öffnet (Millisekunden)
  const HALTEN = 1200;
  const HALTEN_STANDBILD = 1800;

  let fertig = false;
  let aus = false;

  // Alles außer dem Intro ist während des Intros nicht erreichbar (Tastatur, Vorleser)
  const aussen = () => [...document.body.children].filter((el) => el !== intro && el.tagName !== 'SCRIPT');
  const sperren = (an) => aussen().forEach((el) => { el.inert = an; });
  document.addEventListener('DOMContentLoaded', () => { if (!aus) sperren(true); });

  const videoStoppen = () => {
    try { video.pause(); } catch (err) { /* egal */ }
    video.removeAttribute('src');
    try { video.load(); } catch (err) { /* egal */ }
  };

  // Name steht: kurz halten, dann von selbst öffnen
  const nameSteht = (halten = HALTEN) => {
    if (fertig) return;
    fertig = true;
    setTimeout(() => beenden(), halten);
  };

  const standbild = () => {
    if (aus || intro.classList.contains('ist-standbild')) return;
    intro.classList.add('ist-standbild');
    videoStoppen();
    nameSteht(HALTEN_STANDBILD);
  };

  const beenden = () => {
    if (aus) return;
    aus = true;
    intro.classList.add('ist-aus');
    sperren(false);
    // Seite freigeben, während das Intro ausblendet
    setTimeout(() => {
      root.classList.remove('intro-sperre');
      document.dispatchEvent(new CustomEvent('intro:ende'));
    }, reduce ? 0 : 850);
    setTimeout(() => {
      intro.hidden = true;
      root.classList.remove('intro-an');
      videoStoppen();
    }, reduce ? 450 : 1500);
  };

  weiter.addEventListener('click', beenden);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') beenden(); });

  if (reduce) {
    standbild();
    return;
  }

  video.addEventListener('playing', () => video.classList.add('is-bereit'), { once: true });
  video.addEventListener('timeupdate', () => { if (video.currentTime >= ZEIT_NAME) nameSteht(); });
  video.addEventListener('ended', () => nameSteht());
  video.addEventListener('error', () => { if (video.getAttribute('src')) standbild(); });

  video.src = pfad + (hoch ? 'intro-hoch.mp4' : 'intro-quer.mp4');
  const p = video.play();
  if (p && p.catch) p.catch(standbild);
  // Startet nichts (langsames Netz, Autoplay gesperrt), dann das Schlussbild zeigen
  setTimeout(() => { if (!video.classList.contains('is-bereit')) standbild(); }, 4000);
  // Stockt das Video unterwegs, öffnet sich die Seite trotzdem
  setTimeout(beenden, 12000);
})();

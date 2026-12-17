/* Skylounge – Shishakarte
   Sorten stehen in assets/data/shisha.json, die ausverkauften kommen von api/shisha.
   Ist eine Sorte aus, schlägt die Seite die erste ähnliche vor, die noch da ist.
   Ohne Verbindung zu api/shisha gelten alle Sorten als da. */
window.Shisha = (() => {
  const daten = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });

  // Liste der ausverkauften ids; null, wenn es (noch) keinen Speicher gibt
  const ausverkauft = async (api) => {
    try {
      const r = await fetch(api, { cache: 'no-store' });
      if (!r.ok) return null;
      const d = await r.json();
      return Array.isArray(d.ausverkauft) ? d.ausverkauft : null;
    } catch (err) { return null; }
  };

  // Erst die eingetragenen ähnlichen Sorten, dann die gleiche Gruppe
  const empfehlung = (sorte, sorten, aus) => {
    const da = (s) => s && s.id !== sorte.id && !aus.has(s.id);
    return sorte.aehnlich.map((id) => sorten.find((s) => s.id === id)).find(da)
      || sorten.find((s) => s.gruppe === sorte.gruppe && da(s))
      || null;
  };

  return { daten, ausverkauft, empfehlung };
})();

(() => {
  const feld = document.querySelector('[data-shisha]');
  if (!feld) return;
  const sprache = document.documentElement.lang === 'en' ? 'en' : 'de';
  const text = feld.dataset;
  const el = (tag, klasse, inhalt) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (inhalt) e.textContent = inhalt;
    return e;
  };
  let sorten = [];

  const aufbauen = (d) => {
    sorten = d.sorten;
    d.gruppen.forEach((g) => {
      const gruppe = el('div', 'sorten__gruppe');
      const liste = el('ul');
      sorten.filter((s) => s.gruppe === g.id).forEach((s) => {
        const li = el('li', 'sorte');
        li.id = 'sorte-' + s.id;
        li.append(el('p', 'sorte__name', s[sprache][0]), el('p', 'sorte__info', s[sprache][1]));
        liste.append(li);
      });
      gruppe.append(el('h3', '', g[sprache]), liste);
      feld.append(gruppe);
    });
  };

  const zeigen = (liste) => {
    const aus = new Set(liste);
    sorten.forEach((s) => {
      const li = document.getElementById('sorte-' + s.id);
      const info = li.querySelector('.sorte__info');
      li.classList.toggle('ist-aus', aus.has(s.id));
      if (!aus.has(s.id)) { info.textContent = s[sprache][1]; return; }
      const tipp = window.Shisha.empfehlung(s, sorten, aus);
      info.textContent = text.aus + ' ';
      if (!tipp) { info.append(text.keine); return; }
      const link = el('a', 'sorte__tipp', tipp[sprache][0]);
      link.href = '#sorte-' + tipp.id;
      info.append(text.tipp + ' ', link);
    });
  };

  const aktualisieren = async () => zeigen(await window.Shisha.ausverkauft(text.api) || []);

  // Empfehlung antippen: hinscrollen (macht main.js), falls sie nicht schon zu sehen ist, und kurz hervorheben
  feld.addEventListener('click', (e) => {
    const a = e.target.closest('.sorte__tipp');
    if (!a) return;
    const ziel = document.querySelector(a.getAttribute('href'));
    const r = ziel.getBoundingClientRect();
    if (r.top > 90 && r.bottom < window.innerHeight - 20) { e.preventDefault(); e.stopPropagation(); }
    ziel.classList.remove('ist-gemeint');
    void ziel.offsetWidth;
    ziel.classList.add('ist-gemeint');
  });

  window.Shisha.daten(text.daten).then((d) => {
    aufbauen(d);
    aktualisieren();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) aktualisieren(); });
  }).catch(() => {
    const n = feld.querySelector('noscript');
    if (n) feld.insertAdjacentHTML('beforeend', n.textContent);
  });
})();

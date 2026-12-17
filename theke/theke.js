/* Seite für den Besitzer: Sorten als „da“ oder „ausverkauft“ schalten.
   Jeder Schalter speichert sofort und nur seine eigene Sorte, damit zwei Handys sich nicht überschreiben. */
(() => {
  const API = '../api/shisha';
  const MERKEN = 'sky-theke-code';
  const $ = (name) => document.querySelector(`[data-${name}]`);
  const form = $('anmelden');
  const feld = form.querySelector('input');
  const liste = $('liste');
  const meldung = $('meldung');
  const schalter = new Map();
  let sorten = [];
  let aus = new Set();
  let code = '';

  const merken = (wert) => {
    try { wert ? localStorage.setItem(MERKEN, wert) : localStorage.removeItem(MERKEN); } catch (err) { /* privat */ }
  };
  const gemerkt = () => { try { return localStorage.getItem(MERKEN) || ''; } catch (err) { return ''; } };
  const senden = (method, body) => fetch(API, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + encodeURIComponent(code) },
    body: body ? JSON.stringify(body) : undefined,
  });

  const zeigen = () => {
    sorten.forEach((s) => {
      const { knopf, info } = schalter.get(s.id);
      const weg = aus.has(s.id);
      const tipp = weg && window.Shisha.empfehlung(s, sorten, aus);
      knopf.setAttribute('aria-checked', String(!weg));
      info.textContent = !weg ? 'Da' : tipp ? `Ausverkauft, Gäste sehen: ${tipp.de[0]}` : 'Ausverkauft, nichts Ähnliches da';
    });
    const da = sorten.filter((s) => !aus.has(s.id)).length;
    $('stand').textContent = `${da} von ${sorten.length} Sorten sind da.`;
  };

  const anmeldungZeigen = (text = '') => {
    liste.hidden = true;
    form.hidden = false;
    meldung.textContent = text;
  };

  const abmelden = (text) => { code = ''; merken(''); feld.value = ''; anmeldungZeigen(text); };

  const umschalten = async (id) => {
    const { knopf } = schalter.get(id);
    if (knopf.getAttribute('aria-busy') === 'true') return;
    const weg = !aus.has(id);
    const setzen = (w) => { w ? aus.add(id) : aus.delete(id); zeigen(); };
    meldung.textContent = '';
    knopf.setAttribute('aria-busy', 'true');
    setzen(weg);
    try {
      const r = await senden('PUT', { id, ausverkauft: weg });
      if (r.status === 401) { setzen(!weg); abmelden('Der Code gilt nicht mehr. Bitte neu anmelden.'); }
      else if (!r.ok) throw new Error(String(r.status));
    } catch (err) {
      setzen(!weg);
      meldung.textContent = 'Nicht gespeichert. Prüfe die Verbindung und tippe noch einmal.';
    }
    knopf.removeAttribute('aria-busy');
  };

  const aufbauen = (d) => {
    sorten = d.sorten;
    d.gruppen.forEach((g) => {
      const h2 = document.createElement('h2');
      const ul = document.createElement('ul');
      h2.textContent = g.de;
      sorten.filter((s) => s.gruppe === g.id).forEach((s) => {
        const li = document.createElement('li');
        const knopf = document.createElement('button');
        const [name, info, bahn] = ['name', 'info', 'bahn'].map((k) => {
          const e = document.createElement('span');
          e.className = 'schalter__' + k;
          return e;
        });
        knopf.type = 'button';
        knopf.className = 'schalter';
        knopf.setAttribute('role', 'switch');
        name.textContent = s.de[0];
        knopf.append(name, info, bahn);
        knopf.addEventListener('click', () => umschalten(s.id));
        li.append(knopf);
        ul.append(li);
        schalter.set(s.id, { knopf, info });
      });
      $('gruppen').append(h2, ul);
    });
  };

  const laden = async () => {
    const neu = await window.Shisha.ausverkauft(API);
    if (!neu) { meldung.textContent = 'Der Stand lässt sich gerade nicht laden. Bitte die Seite neu laden.'; return false; }
    aus = new Set(neu);
    zeigen();
    return true;
  };

  const anmelden = async (versuch) => {
    code = versuch;
    meldung.textContent = '';
    try {
      const r = await senden('POST');
      if (r.status === 401) return abmelden('Der Code stimmt nicht.');
      if (!r.ok) return anmeldungZeigen('Der Speicher ist noch nicht angeschlossen.');
    } catch (err) {
      return anmeldungZeigen('Keine Verbindung. Bitte noch einmal versuchen.');
    }
    merken(code);
    if (!sorten.length) aufbauen(await window.Shisha.daten('../assets/data/shisha.json'));
    form.hidden = true;
    liste.hidden = !(await laden());
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); anmelden(feld.value.trim()); });
  $('abmelden').addEventListener('click', () => abmelden(''));
  // Anderes Handy hat inzwischen etwas geändert: beim Zurückkommen neu laden
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !liste.hidden) laden(); });

  if (gemerkt()) anmelden(gemerkt());
  else anmeldungZeigen();
})();

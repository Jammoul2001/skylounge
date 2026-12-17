/* Speicher für ausverkaufte Sorten (Cloudflare Pages Function)
   GET  /api/shisha  → { "ausverkauft": ["minze", …] }   öffentlich
   POST /api/shisha  → prüft nur den Code                mit Code
   PUT  /api/shisha  ← { "id": "minze", "ausverkauft": true }   mit Code
   Braucht in Cloudflare: D1-Datenbank als „DB“ und das Geheimnis „THEKE_CODE“ (mindestens 12 Zeichen).
   Der Code steht nie im Repo. Lokal übernimmt serve.py dieselben Aufgaben. */
const antwort = (daten, status = 200) => new Response(JSON.stringify(daten), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

const abdruck = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

// null = Code stimmt, sonst die fertige Fehlerantwort
const pruefen = async ({ request, env }) => {
  if (!env.DB || !env.THEKE_CODE || env.THEKE_CODE.length < 12) return antwort({ fehler: 'nicht eingerichtet' }, 503);
  let code = '';
  try { code = decodeURIComponent((request.headers.get('Authorization') || '').replace(/^Bearer /, '')); } catch (err) { /* ungültig */ }
  const [a, b] = await Promise.all([abdruck(code), abdruck(env.THEKE_CODE)]);
  let anders = 0;
  for (let i = 0; i < a.length; i += 1) anders |= a[i] ^ b[i];
  return anders ? antwort({ fehler: 'Code falsch' }, 401) : null;
};

const tabelle = (db) => db.prepare('CREATE TABLE IF NOT EXISTS ausverkauft (id TEXT PRIMARY KEY)');

const lesen = async (db) => {
  const [, r] = await db.batch([tabelle(db), db.prepare('SELECT id FROM ausverkauft ORDER BY id')]);
  return { ausverkauft: r.results.map((z) => z.id) };
};

export const onRequestGet = async ({ env }) => (env.DB ? antwort(await lesen(env.DB)) : antwort({ fehler: 'nicht eingerichtet' }, 503));

export const onRequestPost = async (ctx) => (await pruefen(ctx)) || antwort({ ok: true });

export const onRequestPut = async (ctx) => {
  const fehler = await pruefen(ctx);
  if (fehler) return fehler;
  const d = await ctx.request.json().catch(() => null);
  if (!d || typeof d.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(d.id) || typeof d.ausverkauft !== 'boolean') {
    return antwort({ fehler: 'ungültig' }, 400);
  }
  const db = ctx.env.DB;
  await db.batch([
    tabelle(db),
    db.prepare(d.ausverkauft ? 'INSERT OR IGNORE INTO ausverkauft (id) VALUES (?)' : 'DELETE FROM ausverkauft WHERE id = ?').bind(d.id),
  ]);
  return antwort(await lesen(db));
};

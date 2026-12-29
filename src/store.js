// Salvataggio sul dispositivo: IndexedDB, con localStorage come riserva.
import { blank, validate } from './lib.js';
const DB = 'moneypos', KEY = 'stato';
let db = null, mode = 'none';
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
});
export async function load() {
  let raw = null;
  try {
    db = await Promise.race([open(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
    raw = await new Promise((ok, no) => { const r = db.transaction('kv').objectStore('kv').get(KEY); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    mode = 'idb'; navigator.storage?.persist?.().catch(() => {});
  } catch {
    db = null;
    try { raw = localStorage.getItem(DB); localStorage.setItem(DB + '-t', '1'); mode = 'ls'; } catch { mode = 'none'; }
  }
  if (!raw) return blank();
  const o = JSON.parse(raw), st = validate(o);
  if (mode === 'idb' && !(o.v >= 2)) try { db.transaction('kv', 'readwrite').objectStore('kv').put(raw, KEY + '-v1'); } catch { /* copia di sicurezza facoltativa */ }
  if (!st) throw new Error('stato illeggibile');
  return st;
}
let chain = Promise.resolve();
export function save(st) {
  const s = JSON.stringify(st);
  chain = chain.catch(() => {}).then(() => new Promise((ok, no) => {
    if (mode === 'idb') { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(s, KEY); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }
    else if (mode === 'ls') { localStorage.setItem(DB, s); ok(); }
    else no(new Error('nessuna memoria'));
  }));
  return chain;
}

// Logica pura di Mon€yPo$: importi, date, ricorrenze, lettura estratti conto.
// Gli importi sono sempre in centesimi interi; le date stringhe AAAA-MM-GG.

export const CATS = [
  { id: 'alimentari', name: 'Spesa alimentare', icon: 'shopping-cart', kind: 'out' },
  { id: 'ristoranti', name: 'Ristoranti e bar', icon: 'utensils', kind: 'out' },
  { id: 'casa', name: 'Casa', icon: 'house', kind: 'out' },
  { id: 'bollette', name: 'Bollette', icon: 'zap', kind: 'out' },
  { id: 'trasporti', name: 'Trasporti', icon: 'car', kind: 'out' },
  { id: 'salute', name: 'Salute', icon: 'heart-pulse', kind: 'out' },
  { id: 'shopping', name: 'Shopping', icon: 'shopping-bag', kind: 'out' },
  { id: 'svago', name: 'Svago', icon: 'ticket', kind: 'out' },
  { id: 'viaggi', name: 'Viaggi', icon: 'plane', kind: 'out' },
  { id: 'abbonamenti', name: 'Abbonamenti', icon: 'repeat', kind: 'out' },
  { id: 'regali', name: 'Regali', icon: 'gift', kind: 'out' },
  { id: 'banca', name: 'Tasse e banca', icon: 'landmark', kind: 'out' },
  { id: 'prelievi', name: 'Prelievi', icon: 'banknote', kind: 'out' },
  { id: 'altro', name: 'Altro', icon: 'circle-ellipsis', kind: 'out' },
  { id: 'carta', name: 'Carta da dettagliare', icon: 'credit-card', kind: 'out', sys: true },
  { id: 'stipendio', name: 'Stipendio e compensi', icon: 'briefcase', kind: 'in' },
  { id: 'rimborsi', name: 'Rimborsi', icon: 'undo-2', kind: 'in' },
  { id: 'altre-entrate', name: 'Altre entrate', icon: 'coins', kind: 'in' },
  { id: 'giroconti', name: 'Giroconti', icon: 'arrow-left-right', kind: 'both', neutral: true },
  { id: 'da-associare', name: 'Da associare', icon: 'tags', kind: 'both', sys: true },
];
export const TODO = 'da-associare';
const FIXED = ['altro', 'altre-entrate', 'giroconti', 'carta', TODO];
export const isFixed = id => FIXED.includes(id);

// ---------- date ----------
const pad = n => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const today = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
export const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const num = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
export const dayDiff = (a, b) => num(a) - num(b);
const fromNum = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (s, n) => fromNum(num(s) + n);
export const addMonths = (s, n) => {
  const t = +s.slice(0, 4) * 12 + (+s.slice(5, 7) - 1) + n, y = Math.floor(t / 12), m = t % 12 + 1;
  return iso(y, m, Math.min(+s.slice(8, 10), daysIn(y, m)));
};

const MESI = { gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12, jan: 1, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, dec: 12 };
export function parseDate(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v > 20000 && v < 80000 ? fromNum(Math.floor(v) - 25569) : null; // seriale Excel
  const s = String(v).trim();
  let y, m, d, r;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))) [, y, m, d] = r;
  else if ((r = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?!\d)/))) [, d, m, y] = r;
  else if ((r = s.match(/^(\d{1,2})[-/. ]([a-z]{3})[a-z]*\.?[-/. ](\d{4}|\d{2})(?!\d)/i))) { d = r[1]; m = MESI[r[2].toLowerCase()]; y = r[3]; }
  else return null;
  y = +y; m = +m; d = +d;
  if (y < 100) y += 2000;
  if (!(m >= 1 && m <= 12) || y < 1990 || y > 2100 || d < 1 || d > daysIn(y, m)) return null;
  return iso(y, m, d);
}

// ---------- importi ----------
export function parseAmount(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  let s = String(v).replace(/[\s\u00a0\u202f€']/g, '').replace(/EUR|euro/gi, '').replace(/[−–]/g, '-');
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
  if (/^-/.test(s)) { neg = true; s = s.slice(1); }
  s = s.replace(/^\+|\+$/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (c >= 0 && p >= 0) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = (s.match(/,/g).length > 1) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (p >= 0 && (s.match(/\./g).length > 1 || /^\d{1,3}\.\d{3}$/.test(s))) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) * (neg ? -1 : 1) : null;
}

const nf = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const nf0 = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
export const eur = (c, sign) => (c < 0 ? '−' : sign && c > 0 ? '+' : '') + nf.format(Math.abs(c) / 100) + ' €';
export const eur0 = c => (c < 0 ? '−' : '') + nf0.format(Math.abs(c) / 100) + ' €';

// ---------- ricorrenti ----------
export const FREQ = { w1: 'Ogni settimana', m1: 'Ogni mese', m2: 'Ogni 2 mesi', m3: 'Ogni 3 mesi', m6: 'Ogni 6 mesi', m12: 'Ogni anno' };
export const occurrence = (r, k) => r.freq === 'w1' ? addDays(r.start, 7 * k) : addMonths(r.start, k * +r.freq.slice(1));
export function occurrences(r, after, upto) {
  const out = [];
  for (let k = 0; k < 3000; k++) {
    const d = occurrence(r, k);
    if (d > upto || (r.end && d > r.end)) break;
    if (!after || d > after) out.push(d);
  }
  return out;
}
export function nextDue(r, from) {
  for (let k = 0; k < 3000; k++) {
    const d = occurrence(r, k);
    if (r.end && d > r.end) return null;
    if (d > from) return d;
  }
  return null;
}
// Registra le scadenze arrivate. Se la spesa c'è già (es. da estratto conto) la collega invece di duplicarla.
export function postRecurring(st, now) {
  let n = 0;
  for (const r of st.rec) {
    if (r.paused) continue;
    for (const d of occurrences(r, r.last, now)) {
      const same = st.mv.find(m => !m.rec && !m.card && m.amt === r.amt && Math.abs(dayDiff(m.date, d)) <= 4);
      if (same) same.rec = r.id;
      else { st.mv.push({ id: uid(), date: d, amt: r.amt, desc: r.desc, cat: r.cat, src: 'rec', rec: r.id }); n++; }
    }
    if (!r.last || now > r.last) r.last = now;
  }
  return n;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- calcoli ----------
export const neutralSet = st => new Set(st.cats.filter(c => c.neutral).map(c => c.id));
// Importo che conta davvero. L'addebito mensile della carta vale solo per la parte non dettagliata:
// addebito meno somma delle spese del suo estratto. Così non si conta nulla due volte e non si perde nulla.
export function effective(st) {
  const sum = {};
  for (const m of st.mv) if (m.stm) sum[m.stm] = (sum[m.stm] || 0) + m.amt;
  return m => m.card ? m.amt - (sum[m.card] || 0) : m.amt;
}
// Un movimento conta tra le uscite o le entrate in base alla categoria: un rimborso messo in Shopping riduce Shopping.
export function sideOf(st) {
  const k = {}; for (const c of st.cats) k[c.id] = c.kind;
  return (cat, a) => k[cat] === 'out' ? 'out' : k[cat] === 'in' ? 'in' : a < 0 ? 'out' : 'in';
}
const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
export function totals(st, prefix, filter) {
  const skip = neutralSet(st), eff = effective(st), side = sideOf(st), r = { in: 0, out: 0, by: {}, inBy: {}, tag: {}, tagIn: {}, untagged: 0, untaggedIn: 0, n: 0 };
  for (const m of st.mv) {
    if (!m.date.startsWith(prefix) || skip.has(m.cat) || (filter && !filter(m))) continue;
    const a = eff(m); if (!a) continue;
    r.n++;
    const o = side(m.cat, a) === 'out', v = o ? -a : a;
    if (o) r.out += v; else r.in += v;
    add(o ? r.by : r.inBy, m.cat, v);
    if (m.tags?.length) for (const t of m.tags) add(o ? r.tag : r.tagIn, t, v); else if (o) r.untagged += v; else r.untaggedIn += v;
  }
  return r;
}
// Saldo in banca: solo ciò che è passato sul conto. Le spese della carta contano quando arriva l'addebito.
export const balance = st => st.mv.reduce((s, m) => m.src === 'card' || m.stm ? s : s + m.amt, st.opening || 0);
export const lastBank = st => st.mv.reduce((d, m) => m.src === 'imp' && m.date > d ? m.date : d, '');
// Estratti della carta già caricati il cui addebito deve ancora arrivare in banca.
export function pendingCard(st) {
  const lb = lastBank(st), linked = new Set(st.mv.map(m => m.card).filter(Boolean));
  return st.stm.filter(s => !linked.has(s.id) && (s.due || addDays(s.last, 15)) > (lb ? addDays(lb, -5) : '')).reduce((t, s) => t + s.total, 0);
}
export function cumulative(st, ym, which = 'out', filter) {
  const n = daysIn(+ym.slice(0, 4), +ym.slice(5, 7)), day = Array(n).fill(0), skip = neutralSet(st), eff = effective(st), side = sideOf(st);
  for (const m of st.mv) if (m.date.startsWith(ym) && !skip.has(m.cat) && (!filter || filter(m))) { const a = eff(m); if (a && side(m.cat, a) === which) day[+m.date.slice(8) - 1] += which === 'out' ? -a : a; }
  let s = 0; return day.map(v => (s += v));
}

// ---------- "di solito": media dei 12 mesi completi precedenti ----------
// Restano fuori i mesi senza movimenti e quelli caricati solo in parte (il primo e l'ultimo dell'archivio).
export function fullMonths(st) {
  const set = new Set(); let first = '9', last = '';
  for (const m of st.mv) { if (m.src === 'card') continue; set.add(m.date.slice(0, 7)); if (m.date < first) first = m.date; if (m.date > last) last = m.date; }
  return [...set].sort().filter(y => (y !== first.slice(0, 7) || +first.slice(8) <= 5) && (y !== last.slice(0, 7) || +last.slice(8) >= 25));
}
export const MIN_MONTHS = 3;
export function refMonths(st, ym) { const from = addMonths(ym + '-01', -12).slice(0, 7), l = fullMonths(st).filter(y => y >= from && y < ym); return l.length < MIN_MONTHS ? [] : l; }
// day: confronta solo i primi giorni del mese, per un mese ancora in corso.
export function usual(st, ym, day, filter) {
  const ms = refMonths(st, ym); if (!ms.length) return null;
  const set = new Set(ms), t = totals(st, '', m => set.has(m.date.slice(0, 7)) && (!day || +m.date.slice(8) <= day) && (!filter || filter(m))), q = v => typeof v === 'number' ? v / ms.length : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round(x / ms.length)]));
  const o = {}; for (const k in t) o[k] = k === 'n' ? q(t[k]) : typeof t[k] === 'number' ? Math.round(q(t[k])) : q(t[k]);
  o.months = ms.length; return o;
}
export function usualCurve(st, ym, which) {
  const ms = refMonths(st, ym), n = daysIn(+ym.slice(0, 4), +ym.slice(5, 7)); if (!ms.length) return null;
  const c = ms.map(m => cumulative(st, m, which));
  return Array.from({ length: n }, (_, i) => Math.round(c.reduce((s, x) => s + (i === n - 1 ? x[x.length - 1] : x[Math.min(i, x.length - 1)]), 0) / ms.length));
}
// Anno precedente, fino allo stesso giorno se l'anno è in corso. null se mancano mesi.
export function lastYear(st, y, now, filter) {
  const p = String(+y - 1), part = y === now.slice(0, 4), to = part ? +now.slice(5, 7) : 12, full = new Set(fullMonths(st));
  for (let m = 1; m <= to; m++) if (!full.has(`${p}-${pad(m)}`)) return null;
  return totals(st, p, m => (!part || m.date.slice(5) <= now.slice(5)) && (!filter || filter(m)));
}
// Valore e numero di movimenti mese per mese, dal primo all'ultimo mese dell'archivio.
export function series(st, filter, which) {
  const skip = neutralSet(st), eff = effective(st), side = sideOf(st), o = new Map(); let a = '9', b = '';
  for (const m of st.mv) { const y = m.date.slice(0, 7); if (y < a) a = y; if (y > b) b = y; if (skip.has(m.cat) || !filter(m)) continue; const e = eff(m); if (!e || side(m.cat, e) !== which) continue; const x = o.get(y) || { v: 0, n: 0 }; x.v += which === 'out' ? -e : e; x.n += (e < 0) === (which === 'out') ? 1 : 0; o.set(y, x); }
  const l = []; if (b) for (let y = a; y <= b; y = addMonths(y + '-01', 1).slice(0, 7)) l.push({ ym: y, v: 0, n: 0, ...o.get(y) });
  return l;
}
export function shops(st, filter, which) {
  const skip = neutralSet(st), eff = effective(st), side = sideOf(st), o = new Map();
  for (const m of st.mv) { if (skip.has(m.cat) || !filter(m)) continue; const e = eff(m); if (!e || side(m.cat, e) !== which) continue; const k = (which === 'out' ? '-' : '+') + groupKey(m).slice(1); let x = o.get(k); if (!x) o.set(k, x = { k, v: 0, n: 0, last: '', name: '' }); x.v += which === 'out' ? -e : e; x.n++; if (m.date >= x.last) { x.last = m.date; x.name = m.desc || 'Senza descrizione'; } }
  return [...o.values()].sort((p, q) => q.v - p.v);
}
// Ultimo giorno coperto dagli estratti della carta: dopo quella data mancano ancora spese.
export const cardUntil = st => st.stm.reduce((d, s) => (s.last || '') > d ? s.last : d, '');

// ---------- categorie automatiche ----------
const RULES = [
  ['giroconti', /giroconto|trasferimento tra (i )?(propri )?conti|ricarica (carta )?prepagata|top-?up/],
  ['prelievi', /prelievo|prelevamento|\batm\b|bancomat contanti|cash withdrawal/],
  ['banca', /commission|canone (mensile )?(conto|carta)|imposta|bollo|f24|agenzia (delle )?entrate|\binps\b|\btari\b|\bimu\b|pagopa|interessi passivi|spese (tenuta|conto)|competenze|quota annua/],
  ['abbonamenti', /netflix|spotify|disney ?(plus|\+)|prime video|amazon prime|dazn|now ?tv|\bsky\b|youtube premium|apple\.com|icloud|google (one|storage)|audible|playstation plus|xbox game|chatgpt|openai|anthropic|claude|adobe|canva|patreon/],
  ['bollette', /\benel\b|servizio elettrico|\beni\b.*(plenitude|gas|luce)|plenitude|\ba2a\b|\bacea\b|\biren\b|\bhera\b|edison|sorgenia|illumia|\bengie\b|octopus energy|italgas|telecom|\btim\b|vodafone|wind ?tre|fastweb|iliad|ho\.? ?mobile|kena|tiscali|bolletta|luce e gas|acquedotto/],
  ['casa', /affitto|locazione|mutuo|condominio|ikea|leroy merlin|\bobi\b|brico|castorama|maisons du monde|mondo convenienza/],
  ['alimentari', /esselunga|\bcoop\b|ipercoop|conad|carrefour|lidl|aldi|eurospin|penny|\bmd\b|\bpam\b|panorama|despar|interspar|eurospar|\bcrai\b|\bsigma\b|famila|tigros|bennet|iper\b|\btodis\b|\btigre\b|\bdoc\b supermercati|naturasi|supermercat|alimentar|macelleria|panificio|fruttivendolo|ortofrutta|pescheria/],
  ['ristoranti', /ristorante|trattoria|osteria|pizzeria|pizza|\bbar\b|caff[eè]|gelateria|pasticceria|\bpub\b|birreria|mcdonald|burger|\bkfc\b|autogrill|starbucks|old wild west|roadhouse|glovo|just ?eat|deliveroo|uber ?eats|sushi|bistrot|tavola calda|rosticceria/],
  ['trasporti', /carburant|benzina|distributore|\bq8\b|\bip\b|\besso\b|tamoil|\beni\b|agip|\bapi\b|shell|autostrad|telepass|parcheggi|parking|easypark|\batac\b|\batm milano|\banm\b|\bgtt\b|cotral|\btaxi\b|\buber\b|free ?now|\bbolt\b|\blime\b|enjoy|officina|gommist|revisione auto|bollo auto|assicurazione auto/],
  ['viaggi', /trenitalia|\bitalo\b|ryanair|easyjet|wizz|ita airways|lufthansa|vueling|booking|airbnb|expedia|hotel|albergo|b&b|flixbus|edreams|trainline/],
  ['salute', /farmacia|parafarmacia|dentist|medic|ospedale|\basl\b|ambulatorio|clinica|ottica|laboratorio analisi|fisioterap|ticket sanitario/],
  ['svago', /cinema|\buci\b|the space|teatro|museo|ticketone|ticketmast|vivaticket|steam|nintendo|playstation|xbox|epic games|palestra|fitness|golf|piscina|libreria|feltrinelli|mondadori|concerto/],
  ['regali', /regalo|fiorist|fiori\b|gioielleria|donazione/],
  ['shopping', /amazon|zalando|\bebay\b|shein|temu|vinted|\bzara\b|\bh ?& ?m\b|uniqlo|ovs|decathlon|mediaworld|unieuro|euronics|trony|apple store|primark|sephora|tigota|acqua ?& ?sapone|\bkiko\b|aliexpress|tabacc/],
];
const RULES_IN = [
  ['giroconti', /giroconto|trasferimento tra|top-?up/],
  ['stipendio', /stipendio|emolument|salary|pensione|compenso|fattura|payroll|tredicesima/],
  ['rimborsi', /rimborso|storno|refund|riaccredito|cashback|\breso\b/],
];
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Addebito mensile della carta di credito sul conto
const CARD = /\bnexi\b|carta ?si\b|american express|\bamex\b|carta (di )?credito|saldo carta|estratto conto carta/;
// Proposte: si mostrano, ma decide sempre l'utente.
const HINTS = [
  ['ristoranti', /mensa|ristoraz|catering|buffet|food|grill|gelat|\bcafe/],
  ['svago', /sisal|lottomatica|snai|goldbet|bet365|eurobet|scommess|lotter|giochi|games?\b|sport/],
  ['alimentari', /nespresso|market|mercato|\bfrutt|forno|salumeria|enoteca/],
  ['abbonamenti', /itunes|render\.com|github|hosting|aruba|cloud|register\.it|subscription|premium|vpn/],
  ['trasporti', /\bcar\b|autolavaggio|metro\b|garage|mobilit|stazione di servizio|petrol|fuel|assicuraz/],
  ['salute', /studio medico|sanit|parafarm|poliambul|odontoi|veterinari/],
  ['casa', /ferramenta|arredament|casalinghi|idraulic|elettricist/],
  ['shopping', /store|shop|boutique|calzatur|abbigliament|outlet/],
  ['viaggi', /\bair|aeroport|autonolegg|rent|ferry|traghett|resort|b ?& ?b/],
];
const WALLET = /^(paypal|satispay|sumup|zettle|izettle|klarna|scalapay|stripe|mooney|postepay)$/;
const COMMON = /^(bar|ristorante|pizzeria|trattoria|osteria|caffe|supermercato|supermercati|farmacia|hotel|albergo|tabacchi|tabaccheria|panificio|macelleria|autofficina|officina|studio|centro|negozio|market|stazione|servizio|distributore|gelateria|pasticceria|parrucchiere|edicola|libreria|parcheggio|san|santa|roma|milano|napoli|torino|il|la|lo|le|gli|dei|delle|the)$/;
const NOISE = /\b(pagamento|pagamenti|pos|carta|carte|n|nr|num|del|di|da|a|in|al|alle|ore|presso|c\/o|su|con|per|eur|euro|valuta|paese|paesi|ue|extra|operazione|acquisto|acquisti|contactless|nfc|debito|credito|visa|mastercard|maestro|bancomat|pagobancomat|circuito|internazionale|nazionale|addebito|diretto|sdd|rid|sepa|core|disposizione|bonifico|bonifici|istantaneo|favore|vostro|beneficiario|ordinante|entrata|uscita|ricevuto|ita|it|italia|srl|spa|s\.r\.l|s\.p\.a|sas|snc|date|data|cod|rif|mandato|creditore|id)\b/g;

// Chi c'è dall'altra parte? { name, how }: 'pos' = nome del negozio, 'bon' = bonifico, '' = testo generico
export function payee(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim(); let m;
  // "… C/O F01289 NOME NEGOZIO CARTA N. 4163… - CIRCUITO VISA"
  if ((m = s.match(/(?:^|\s)C\/O\s+(.+?)(?=\s+-?\s*(?:CARTA|CIRCUITO)\b|$)/i))) {
    const name = m[1].replace(/^(?:[A-Z]{1,2}\d{3,}|\d{5,})\s+(?=\S)/i, '').trim();
    if (/[a-z]{2}/i.test(name)) return { name, how: 'pos' };
  }
  if (/\bbonif/i.test(s)) {
    m = s.match(/(?:a favore di|a vostro favore (?:di|da)|a favore|a fav\.? di|v\/fav(?:ore)?\.?(?: di| da)?|beneficiario|ordinante|benef\.?|ord\.|nominativo|disposto da|ricevuto da)\s*:?\s+(.+?)(?=\s+(?:causale|iban|c\.?r\.?o\.?|trn|rif\.?|note|valuta|importo|cod\.?|bic|data|per)\b|$)/i);
    return { name: m ? m[1] : s, how: 'bon', known: !!m };
  }
  return { name: s, how: '' };
}
const keys = new Map();
export function merchantKey(raw) {
  const s = String(raw || ''); let k = keys.get(s); if (k != null) return k;
  const p = payee(s), w = norm(p.name).replace(/commissione di conversione.*/, ' ').replace(/[*x]{2,}\d*/g, ' ').replace(NOISE, ' ')
    .split(/[^a-z0-9&]+/).filter(t => t.length > 1 && !/^\d+$/.test(t) && !/\d{3}/.test(t) && !/^(it|com|www)$/.test(t));
  const u = [];
  // Bastano due parole distintive; quelle comuni ("ristorante pizzeria…") non contano, per non unire negozi diversi.
  // Un bonifico senza beneficiario riconoscibile usa quasi tutto il testo: meglio due gruppi in più che spese diverse insieme.
  const max = p.how === 'bon' ? (p.known ? 4 : 8) : 2; let n = 0; for (const x of new Set(w)) { u.push(x); if (!COMMON.test(x) && !WALLET.test(x) && ++n === max) break; }
  k = u.join(' ');
  if (keys.size > 20000) keys.clear(); keys.set(s, k); return k;
}
// Descrizioni che possono nascondere spese diverse: niente regole automatiche.
export function isVague(raw) {
  const k = merchantKey(raw);
  return !k || WALLET.test(k) || payee(raw).how === 'bon' || /\bassegn|\bversament|prelev|prelievo/.test(norm(raw));
}
const sign = amt => amt < 0 ? '-' : '+';
export const ruleKey = (raw, amt) => { const k = merchantKey(raw); return k && sign(amt) + k; };
export function guessCat(st, raw, amt, isCard) {
  const learned = st.learned[ruleKey(raw, amt)];
  if (learned && st.cats.some(c => c.id === learned)) return learned;
  const p = payee(raw), t = norm(p.how === 'pos' ? p.name : raw).replace(/commissione di conversione.*/, '');
  if (amt < 0 && !isCard && p.how !== 'pos' && CARD.test(t)) return 'carta';
  for (const [cat, re] of amt < 0 ? RULES : RULES_IN) if (re.test(t) && st.cats.some(c => c.id === cat)) return cat === 'rimborsi' && refundOf(st, raw, isCard) ? TODO : cat;
  return TODO;
}
// Accredito da un negozio che ha già una categoria di spesa: probabile rimborso di quella spesa.
function refundOf(st, raw, isCard) {
  if (!isCard && payee(raw).how !== 'pos' && !/rimbors|storno|\breso\b|refund|riaccredito/.test(norm(raw))) return null;
  const k = merchantKey(raw), c = st.learned['-' + k] || guessCat(st, raw, -1, true);
  return c !== TODO && st.cats.some(x => x.id === c && x.kind === 'out' && !x.sys) ? c : null;
}
export function hint(st, raw, amt) {
  const k = merchantKey(raw), sg = sign(amt); if (!k) return null;
  if (amt >= 0) return refundOf(st, raw, !isVague(raw) && !RULES_IN.some(([, re]) => re.test(norm(raw))));
  const first = k.split(' ').find(w => !WALLET.test(w)) || '';
  if (first.length >= 5) for (const [r, c] of Object.entries(st.learned)) {
    const f = r.slice(1).split(' ').find(w => !WALLET.test(w)) || '';
    if (r[0] === sg && (f === first || (f.length >= 8 && first.length >= 8 && (f.startsWith(first) || first.startsWith(f)))) && st.cats.some(x => x.id === c)) return c;
  }
  const t = norm(payee(raw).name); for (const [c, re] of HINTS) if (re.test(t) && st.cats.some(x => x.id === c)) return c;
  return null;
}
// Toglie i preamboli bancari dalla descrizione; l'originale resta salvato in "raw".
export function cleanDesc(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim(), p = payee(s);
  let t = (p.how === 'pos' ? p.name : s)
    .replace(/\s*commissione di conversione applicata.*$/i, '')
    .replace(/^(pagamento|acquisto|operazione|transazione)\s+(tramite\s+)?(pos|carta|con carta|contactless|e-?commerce|internet)?\s*/i, '')
    .replace(/\b(carta|card)\s*(n\.?|nr\.?|num\.?)?\s*[*x\d]{4,}\S*/gi, '')
    .replace(/\b(del|in data|data operazione|data)\s+\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?/gi, '')
    .replace(/\b(alle )?ore\s+\d{1,2}[:.]\d{2}/gi, '')
    .replace(/^\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?\s+(\d{1,2}[:.]\d{2}\s+)?/, '')
    .replace(/^(presso|c\/o|a favore di|-|:)\s*/i, '')
    .replace(/^(paypal .*?)\d{9,}$/i, '$1')
    .replace(/\s+/g, ' ').replace(/^[\s\-:,]+|[\s\-:,]+$/g, '');
  if (t.replace(/[^a-z]/gi, '').length < 3) t = s;
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s'./-])([a-zà-ù])/g, (_, a, b) => a + b.toUpperCase());
  return t.slice(0, 80);
}

// ---------- gruppi: tutti i movimenti con la stessa controparte ----------
export const groupKey = m => sign(m.amt) + (merchantKey(m.raw || m.desc) || '~' + norm(m.desc).trim().slice(0, 40));
export function groups(st, keep = m => m.cat === TODO) {
  const g = new Map(), eff = effective(st);
  for (const m of st.mv) {
    if (!keep(m)) continue;
    const k = groupKey(m); let x = g.get(k);
    if (!x) g.set(k, x = { k, ids: [], sum: 0, last: '', name: '', vague: false, src: '' });
    x.ids.push(m.id); x.sum += eff(m);
    if (m.date >= x.last) { x.last = m.date; x.name = m.desc || 'Senza descrizione'; x.src = m.raw || m.desc; }
  }
  for (const x of g.values()) { x.n = x.ids.length; x.vague = isVague(x.src); x.hint = x.vague ? null : hint(st, x.src, x.k[0] === '-' ? -1 : 1); }
  return [...g.values()];
}
// Quanta spesa ha già una categoria scelta (0..1)
export function coverage(st) {
  const skip = neutralSet(st), eff = effective(st); let all = 0, todo = 0;
  for (const m of st.mv) { const a = eff(m); if (a >= 0 || skip.has(m.cat)) continue; all -= a; if (m.cat === TODO) todo -= a; }
  return all ? 1 - todo / all : 1;
}
export function assign(st, ids, { cat, tags = [], remember, key }) {
  const s = new Set(ids);
  for (const m of st.mv) if (s.has(m.id)) { if (cat) m.cat = cat; if (tags.length) m.tags = addTags(m.tags, tags); }
  if (remember && key && key[1] !== '~') { if (cat) st.learned[key] = cat; if (tags.length) st.autotag[key] = addTags(st.autotag[key], tags); }
}

// ---------- tag ----------
export const cleanTag = s => String(s || '').replace(/^[#\s]+/, '').replace(/\s+/g, ' ').trim().slice(0, 30);
export const addTags = (a = [], b = []) => { const o = [...a]; for (const t of b) if (t && !o.some(x => norm(x) === norm(t))) o.push(t); return o; };
export function tagList(st) {
  const r = new Map(); for (const m of st.mv) for (const t of m.tags || []) { const x = r.get(t) || { t, n: 0, last: '' }; x.n++; if (m.date > x.last) x.last = m.date; r.set(t, x); }
  for (const l of Object.values(st.autotag)) for (const t of l) if (!r.has(t)) r.set(t, { t, n: 0, last: '' });
  for (const t of st.tags) if (!r.has(t)) r.set(t, { t, n: 0, last: '' });
  return [...r.values()].sort((a, b) => a.last < b.last ? 1 : a.last > b.last ? -1 : a.t.localeCompare(b.t));
}
export function renameTag(st, from, to) { // to = '' elimina
  const f = l => addTags([], l.map(t => t === from ? to : t));
  st.tags = f(st.tags);
  for (const m of st.mv) if (m.tags?.includes(from)) { m.tags = f(m.tags); if (!m.tags.length) delete m.tags; }
  for (const k in st.autotag) { st.autotag[k] = f(st.autotag[k]); if (!st.autotag[k].length) delete st.autotag[k]; }
}

// ---------- carta di credito ----------
// Riconosce l'estratto Nexi/CartaSi. Nel PDF le spese sono positive e gli accrediti negativi.
export function cardStatement(lines) {
  const tx = lines.map(l => l.items.map(i => i.s.trim()).join(' ')), all = norm(tx.join('\n'));
  if (!/nexi|cartasi/.test(all) || !/carta numero|estratto conto/.test(all) || !/dettaglio dei suoi movimenti|saranno addebitat|totale addebito/.test(all)) return null;
  const amount = re => { for (const t of tx) if (re.test(norm(t))) { const m = t.match(/(-?\d{1,3}(?:\.\d{3})*,\d{2}-?)\s*$/); if (m) return parseAmount(m[1]); } return null; };
  const total = amount(/totale addebito sul suo/) ?? amount(/saranno addebitat/);
  let due = null; const i = tx.findIndex(t => /saranno addebitat/i.test(t));
  if (i >= 0) for (const t of tx.slice(i, i + 4)) { const m = t.match(/in data\s+(\d{1,2}[ /.-]\S+[ /.-]\d{2,4})/i); if (m) { due = parseDate(m[1]); break; } }
  const card = (tx.join('\n').match(/carta numero[ *x]*(\d{4})\b/i) || [])[1] || '';
  const closes = [...tx.join('\n').matchAll(/debito residuo al\s+(\d{2}\/\d{2}\/\d{4})/gi)].map(m => parseDate(m[1])).filter(Boolean).pop() || null;
  const moves = pdfToMoves(lines, true).filter(m => !/^(debito residuo|totale)/i.test(m.raw));
  const last = moves.reduce((d, m) => m.date > d ? m.date : d, ''), stamp = amount(/^imposta di bollo/);
  if (stamp) moves.push({ date: closes || last || due, amt: -stamp, raw: 'Imposta di bollo estratto carta' });
  if (!moves.length) return null;
  const sum = -moves.reduce((s, m) => s + m.amt, 0);
  return { card, due, total: total ?? sum, sum, last: closes || last, moves };
}
export const stmId = s => `c-${s.card || 'x'}-${s.due || s.last}`;
export const debitOf = (st, id) => st.mv.find(m => m.card === id);
// Cerca sul conto l'addebito di ogni estratto non ancora abbinato.
export function linkStatements(st) {
  let n = 0;
  for (const s of st.stm) {
    if (debitOf(st, s.id)) continue;
    const c = st.mv.filter(m => !m.card && !m.stm && m.src !== 'card' && m.amt === -s.total && (s.due ? Math.abs(dayDiff(m.date, s.due)) <= 10 : dayDiff(m.date, s.last) >= 0 && dayDiff(m.date, s.last) <= 60));
    const near = m => (m.cat === 'carta' ? 0 : 100) + Math.abs(dayDiff(m.date, s.due || s.last)), d = c.sort((a, b) => near(a) - near(b))[0];
    if (d) { d.card = s.id; d.cat = 'carta'; n++; }
  }
  return n;
}
export function addStatement(st, s, rows) {
  const id = stmId(s); let n = 0;
  if (!st.stm.some(x => x.id === id)) st.stm.push({ id, card: s.card || '', due: s.due || null, last: s.last, total: s.total });
  for (const r of rows) {
    if (r.on) { st.mv.push(newMove(r, 'card', id)); n++; }
    else if (r.dupId) { const m = st.mv.find(m => m.id === r.dupId); if (m && !m.stm && !m.card) m.stm = id; } // già scritta a mano: fa parte dell'estratto
  }
  linkStatements(st); return n;
}
export function removeStatement(st, id) {
  st.mv = st.mv.filter(m => !(m.stm === id && m.src === 'card'));
  for (const m of st.mv) { if (m.stm === id) delete m.stm; if (m.card === id) delete m.card; }
  st.stm = st.stm.filter(s => s.id !== id);
}
export const newMove = (r, src, stm) => ({ id: uid(), date: r.date, amt: r.amt, desc: r.desc, raw: r.raw, cat: r.cat, src, ...(r.tags?.length ? { tags: r.tags } : {}), ...(stm ? { stm } : {}) });
export function prepareRows(st, moves, isCard) {
  const rows = markDuplicates(st.mv.filter(m => isCard ? m.src !== 'imp' && !m.card : m.src !== 'card' && !m.stm), moves.map((m, i) => ({ i, date: m.date, amt: m.amt, raw: m.raw, desc: cleanDesc(m.raw), cat: guessCat(st, m.raw, m.amt, isCard), tags: [...(st.autotag[ruleKey(m.raw, m.amt)] || [])] })));
  for (const r of rows) r.on = !r.dup;
  return rows.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.i - b.i);
}

// ---------- estratto conto: tabelle (CSV, Excel) ----------
export function decode(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b).replace(/^\ufeff/, '');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\ufeff/, ''); }
  catch { return new TextDecoder('windows-1252').decode(b); }
}
export function parseCSV(text) {
  const head = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 40);
  let sep = ';', best = -1;
  for (const s of [';', '\t', ',', '|']) {
    const counts = head.map(l => l.replace(/"[^"]*"/g, '').split(s).length - 1);
    const freq = {}; counts.forEach(c => { if (c) freq[c] = (freq[c] || 0) + 1; });
    const score = Math.max(0, ...Object.entries(freq).map(([c, f]) => f * Math.min(+c, 6)));
    if (score > best) { best = score; sep = s; }
  }
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"' && !cell.trim()) { q = true; cell = ''; }
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim()));
}

const H = {
  date: [/^data( di)? (operazione|contabile|registrazione|movimento|transazione)|^data contab|^data oper|completed date|booking date|transaction date|^date$/, /^data$|^data(?! valuta)/, /started date|value date|data valuta|^valuta$/],
  desc: [/descrizione (estesa|completa|operazione|movimento)|^descrizione|^description|^dettagli/, /beneficiar|esercente|merchant|payee|^nome|^name|controparte|partner name/, /causale|operazione|movimento|payment reference|riferimento|^note/],
  out: [/^uscit|^addebit|^dare\b|debit|importo (in )?(dare|addebito)|paid out/],
  in: [/^entrat|^accredit|^avere\b|credit(?! card)|importo (in )?(avere|accredito)|paid in/],
  amt: [/^importo|^amount|^ammontare|^valore|^netto|^totale$/],
  state: [/^stato|^state$|^status$/],
};
export function detectColumns(rows) {
  let bestRow = -1, bestMap = null, bestScore = 0;
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const cells = rows[i].map(c => norm(c).trim().replace(/\s+/g, ' ')), map = {}, used = new Set();
    if (cells.filter(Boolean).length < 2) continue;
    for (const f of ['out', 'in', 'amt', 'date', 'state', 'desc']) for (const re of H[f]) {
      const j = cells.findIndex((c, x) => !used.has(x) && c && c.length < 45 && re.test(c));
      if (j >= 0) { map[f] = j; used.add(j); break; }
    }
    const score = (map.date != null) * 2 + (map.amt != null || map.out != null || map.in != null) * 2 + (map.desc != null);
    if (score > bestScore) { bestScore = score; bestRow = i; bestMap = map; }
  }
  if (bestScore >= 4) return { header: bestRow, map: bestMap, sure: bestScore === 5 };
  // Nessuna intestazione: si deduce dal contenuto delle colonne.
  const w = Math.max(0, ...rows.map(r => r.length)), stat = [];
  for (let j = 0; j < w; j++) {
    const v = rows.map(r => r[j]).filter(c => c != null && c !== '');
    stat.push({ j, d: v.filter(c => parseDate(c)).length, a: v.filter(c => !parseDate(c) && parseAmount(c) != null).length, t: v.reduce((s, c) => s + (parseDate(c) || parseAmount(c) != null ? 0 : String(c).length), 0) });
  }
  const top = k => stat.slice().sort((a, b) => b[k] - a[k] || a.j - b.j)[0], map = {};
  if (w && top('d').d) map.date = top('d').j;
  if (w && top('a').a) map.amt = top('a').j;
  if (w && top('t').t) map.desc = top('t').j;
  return { header: -1, map, sure: false };
}
export function rowsToMoves(rows, header, map) {
  const out = [];
  for (const r of rows.slice(header + 1)) {
    const date = parseDate(r[map.date]);
    if (!date) continue;
    if (map.state != null && /revert|declin|annull|rifiut|fail|cancel|storn/i.test(r[map.state] || '')) continue;
    let amt = null;
    if (map.amt != null) amt = parseAmount(r[map.amt]);
    if (!amt && (map.out != null || map.in != null)) {
      const o = map.out != null ? parseAmount(r[map.out]) : null, i = map.in != null ? parseAmount(r[map.in]) : null;
      if (o || i) amt = Math.abs(i || 0) - Math.abs(o || 0);
    }
    if (!amt) continue;
    const raw = String(r[map.desc] ?? '').replace(/\s+/g, ' ').trim();
    if (/^saldo (iniziale|finale|contabile|disponibile)/i.test(raw)) continue;
    out.push({ date, amt, raw });
  }
  return out;
}

// ---------- estratto conto: PDF ----------
// lines: [{items:[{x, r, s}]}] in ordine di lettura (x = inizio, r = fine, s = testo)
const AMT = /^[+\-−–]?\s?€?\s?\d{1,3}(?:\.\d{3})*,\d{2}\s?€?[+\-−–]?$|^[+\-−–]?\d+,\d{2}[+\-−–]?$/;
const DATE = /^\d{1,2}[/.-]\d{1,2}[/.-](\d{4}|\d{2})$/;
export function pdfToMoves(lines, isCard) {
  let cols = null; const out = []; let cur = null;
  for (const ln of lines) {
    // spezza "01/12/2026 03/12/2026 testo" in pezzi separati
    const it = [];
    for (const x of ln.items) {
      let s = x.s.trim(); if (!s) continue;
      const w = (x.r - x.x) / Math.max(1, x.s.length); let pos = x.x, m;
      while ((m = s.match(/^(\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2}))\s+(.+)$/))) { it.push({ x: pos, r: pos + w * m[1].length, s: m[1] }); pos += w * (m[1].length + 1); s = m[2]; }
      if ((m = s.match(/^(.*\S)\s+([+\-−–]?\s?€?\s?\d{1,3}(?:\.\d{3})*,\d{2}\s?€?[+\-−–]?)$/)) && !AMT.test(s)) { it.push({ x: pos, r: x.r - w * m[2].length, s: m[1] }); it.push({ x: x.r - w * m[2].length, r: x.r, s: m[2] }); }
      else it.push({ x: pos, r: x.r, s });
    }
    if (!it.length) continue;
    const low = it.map(i => norm(i.s));
    const find = re => { const k = low.findIndex(s => s.length < 30 && re.test(s)); return k < 0 ? null : it[k]; };
    const o = find(/^(uscite|addebiti|dare|importo dare|movimenti dare)\b/), i = find(/^(entrate|accrediti|avere|importo avere|movimenti avere)\b/), a = find(/^importo\b/), b = find(/^saldo\b/);
    if (!DATE.test(it[0].s) && ((o && i) || a) && low.some(s => /data|valuta|descrizione|causale/.test(s))) { cols = { o, i, a, b }; cur = null; continue; }

    if (DATE.test(it[0].s) && parseDate(it[0].s)) {
      const date = parseDate(it[0].s);
      let k = 1; while (k < it.length && DATE.test(it[k].s)) k++;
      const amts = it.slice(k).filter(x => AMT.test(x.s)), text = it.slice(k).filter(x => !AMT.test(x.s) && !(isCard && amts[0] && x.x > amts[0].x)).map(x => x.s).join(' ');
      cur = null;
      if (!amts.length) continue;
      const near = x => {
        const c = (x.x + x.r) / 2, opts = Object.entries(cols || {}).filter(([, v]) => v);
        return opts.length ? opts.map(([n, v]) => [n, Math.min(Math.abs(v.r - x.r), Math.abs((v.x + v.r) / 2 - c))]).sort((p, q) => p[1] - q[1])[0][0] : null;
      };
      let pick = null, kind = null;
      for (const x of amts) { const n = near(x); if (n === 'b' && amts.length > 1) continue; pick = x; kind = n; break; }
      if (!pick) { pick = amts[0]; }
      let amt = parseAmount(pick.s), signed = /[+\-−–]/.test(pick.s);
      if (!amt || /^saldo|totale/i.test(text)) continue;
      if (isCard) { amt = -amt; signed = true; kind = null; }
      if (!signed && kind === 'o') { amt = -Math.abs(amt); signed = true; }
      if (!signed && kind === 'i') { amt = Math.abs(amt); signed = true; }
      cur = { date, amt, raw: text, unsigned: !signed, x: it[k] ? it[k].x : 0, n: 0 };
      out.push(cur);
    } else if (cur && cur.n < 3 && !it.some(x => AMT.test(x.s)) && it[0].x >= cur.x - 12 && !/^(saldo|totale|pagina|pag\.|iban|estratto)/i.test(it[0].s)) {
      cur.raw = (cur.raw + ' ' + it.map(x => x.s).join(' ')).trim(); cur.n++;
    } else cur = null;
  }
  // Senza segno né colonna: entrata solo se la descrizione lo dice.
  return out.map(({ date, amt, raw, unsigned }) => ({ date, raw, amt: unsigned ? (/stipendio|accredito|bonifico (a vostro favore|in entrata|ricevuto)|rimborso|versamento|interessi attivi|emolument/i.test(raw) ? amt : -amt) : amt }));
}

// ---------- doppioni ----------
// Ogni movimento già salvato può "spiegare" una sola riga del file: due caffè uguali restano due.
export function markDuplicates(existing, rows) {
  const used = new Set(), key = s => norm(s).replace(/\s+/g, '');
  const pass = (test, label) => {
    for (const r of rows) {
      if (r.dup) continue;
      const m = existing.find(m => !used.has(m.id) && m.amt === r.amt && test(m, r));
      if (m) { used.add(m.id); r.dup = label; r.dupId = m.id; }
    }
  };
  pass((m, r) => m.date === r.date && m.raw && key(m.raw) === key(r.raw), 'sure');
  pass((m, r) => m.src === 'imp' || m.src === 'card' ? m.date === r.date && m.src === 'imp' : Math.abs(dayDiff(m.date, r.date)) <= 4, 'maybe');
  return rows;
}

// ---------- backup ----------
export function blank() { return { v: 2, mv: [], rec: [], stm: [], autotag: {}, tags: [], theme: 'auto', cats: CATS.map(c => ({ ...c })), budgets: {}, learned: {}, opening: 0, lastBackup: null }; }
export function validate(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.mv) || !Array.isArray(o.cats)) return null;
  const st = blank(), okD = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d), S = v => String(v ?? '');
  st.cats = o.cats.filter(c => c && c.id && c.name).map(c => ({ id: S(c.id), name: S(c.name), icon: S(c.icon), kind: ['in', 'out', 'both'].includes(c.kind) ? c.kind : 'out', ...(c.neutral ? { neutral: true } : {}), ...(c.sys ? { sys: true } : {}) }));
  for (const c of CATS) if (isFixed(c.id) && !st.cats.some(x => x.id === c.id)) st.cats.push({ ...c });
  const ids = new Set(st.cats.map(c => c.id)), cat = (c, a) => ids.has(c) ? c : a < 0 ? 'altro' : 'altre-entrate';
  st.mv = o.mv.filter(m => m && okD(m.date) && Number.isInteger(m.amt)).map(m => ({ id: S(m.id) || uid(), date: m.date, amt: m.amt, desc: S(m.desc), cat: cat(m.cat, m.amt), src: S(m.src) || 'man', ...(m.raw ? { raw: S(m.raw) } : {}), ...(m.rec ? { rec: S(m.rec) } : {}), ...(m.stm ? { stm: S(m.stm) } : {}), ...(m.card ? { card: S(m.card) } : {}), ...(Array.isArray(m.tags) && m.tags.length ? { tags: addTags([], m.tags.map(cleanTag)) } : {}) }));
  st.stm = (Array.isArray(o.stm) ? o.stm : []).filter(s => s && s.id && Number.isInteger(s.total)).map(s => ({ id: S(s.id), card: S(s.card), due: okD(s.due) ? s.due : null, last: okD(s.last) ? s.last : null, total: s.total }));
  for (const [k, v] of Object.entries(o.autotag || {})) if (Array.isArray(v) && v.length) st.autotag[k] = addTags([], v.map(cleanTag));
  st.rec = (Array.isArray(o.rec) ? o.rec : []).filter(r => r && okD(r.start) && Number.isInteger(r.amt) && FREQ[r.freq]).map(r => ({ id: S(r.id) || uid(), desc: S(r.desc), amt: r.amt, cat: cat(r.cat, r.amt), freq: r.freq, start: r.start, end: okD(r.end) ? r.end : null, last: okD(r.last) ? r.last : null, paused: !!r.paused }));
  for (const [k, v] of Object.entries(o.budgets || {})) if (ids.has(k) && Number.isInteger(v) && v > 0) st.budgets[k] = v;
  for (const [k, v] of Object.entries(o.learned || {})) if (ids.has(v)) st.learned[k] = v;
  st.tags = addTags([], (Array.isArray(o.tags) ? o.tags : []).map(cleanTag));
  if (['auto', 'light', 'dark'].includes(o.theme)) st.theme = o.theme;
  st.opening = Number.isInteger(o.opening) ? o.opening : 0;
  st.lastBackup = okD(o.lastBackup) ? o.lastBackup : null;
  if (o.demo === true) st.demo = true;
  if (!(o.v >= 2)) migrate(st);
  return st;
}
// Dalla versione 1: descrizioni più leggibili e "Altro" automatico spostato in "Da associare".
function migrate(st) {
  const NOISE1 = /\b(pagamento|pagamenti|pos|carta|carte|n|nr|num|del|di|da|a|in|al|alle|ore|presso|c\/o|su|con|per|eur|euro|operazione|acquisto|acquisti|contactless|nfc|debito|credito|visa|mastercard|maestro|bancomat|pagobancomat|circuito|internazionale|nazionale|addebito|diretto|sdd|sepa|core|disposizione|bonifico|ita|it|italia|srl|spa|s\.r\.l|s\.p\.a|sas|snc|date|data|valuta|cod|rif|mandato|creditore|id)\b/g;
  const key1 = d => norm(d).replace(/[*x]{2,}\d*/g, ' ').replace(/\S*\d\S*/g, ' ').replace(NOISE1, ' ').replace(/[^a-z& ]/g, ' ').split(/\s+/).filter(w => w.length > 1).slice(0, 2).join(' ');
  // Una vecchia regola resta solo se indicava un solo esercente.
  const old = st.learned, seen = {}; st.learned = {};
  for (const m of st.mv) { const t = m.raw || m.desc, k = sign(m.amt) + key1(t); if (old[k]) (seen[k] ||= new Set()).add(isVague(t) ? '' : ruleKey(t, m.amt)); }
  for (const k in seen) if (seen[k].size === 1) { const [n] = seen[k]; if (n) st.learned[n] = old[k]; }
  for (const m of st.mv) {
    if (m.src !== 'imp' || !m.raw) continue;
    if (['altro', 'altre-entrate'].includes(m.cat)) m.cat = guessCat(st, m.raw, m.amt);
    else if (m.cat === 'giroconti' && m.amt < 0 && guessCat(st, m.raw, m.amt) === 'carta') m.cat = 'carta';
    if (norm(m.raw).replace(/\s+/g, ' ').includes(' c/o ') && payee(m.raw).how === 'pos' && /pagament|c\/o/i.test(m.desc)) m.desc = cleanDesc(m.raw);
  }
}
export function toCSV(st) {
  const q = s => { s = String(s); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const eff = effective(st), name = Object.fromEntries(st.cats.map(c => [c.id, c.name]));
  return '\ufeff' + ['Data;Descrizione;Categoria;Tag;Importo', ...st.mv.slice().sort((a, b) => a.date < b.date ? -1 : 1).map(m => [m.date.split('-').reverse().join('/'), q(m.desc), q(name[m.cat] || ''), q((m.tags || []).join(', ')), (eff(m) / 100).toFixed(2).replace('.', ',')].join(';'))].join('\r\n');
}

// ---------- dati di esempio ----------
export function demo(now) {
  const st = blank(); st.demo = true; st.opening = 240000;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const shop = [['Esselunga', 'alimentari', 28, 95, 6], ['Mercato rionale', 'alimentari', 9, 24, 2], ['Bar Centrale', 'ristoranti', 2, 7, 6], ['Pizzeria Da Gino', 'ristoranti', 18, 46, 2], ['Distributore Q8', 'trasporti', 35, 60, 2], ['Farmacia', 'salute', 7, 32, 1], ['Amazon', 'shopping', 12, 85, 2], ['Cinema', 'svago', 9, 22, 1], ['Bolletta luce', 'bollette', 48, 92, 1]];
  const ym = now.slice(0, 7);
  for (let b = 7; b >= 0; b--) {
    const p = addMonths(ym + '-01', -b).slice(0, 7), n = daysIn(+p.slice(0, 4), +p.slice(5));
    for (const [desc, cat, lo, hi, times] of shop) for (let i = 0; i < times; i++) {
      const date = `${p}-${pad(1 + Math.floor(rnd() * n))}`, amt = -Math.round((lo + rnd() * (hi - lo)) * 100);
      if (date <= now) st.mv.push({ id: uid(), date, amt, desc, cat, src: 'man' });
    }
    if (pick([0, 0, 1])) { const date = `${p}-18`; if (date <= now) st.mv.push({ id: uid(), date, amt: -Math.round((90 + rnd() * 160) * 100), desc: 'Trenitalia e hotel', cat: 'viaggi', src: 'man' }); }
  }
  const s = addMonths(ym + '-01', -7);
  st.rec = [
    { id: uid(), desc: 'Stipendio', amt: 185000, cat: 'stipendio', freq: 'm1', start: s.slice(0, 8) + '10', end: null, last: null },
    { id: uid(), desc: 'Affitto', amt: -65000, cat: 'casa', freq: 'm1', start: s.slice(0, 8) + '05', end: null, last: null },
    { id: uid(), desc: 'Netflix', amt: -1399, cat: 'abbonamenti', freq: 'm1', start: s.slice(0, 8) + '14', end: null, last: null },
    { id: uid(), desc: 'Palestra', amt: -3900, cat: 'svago', freq: 'm1', start: s.slice(0, 8) + '03', end: null, last: null },
  ];
  const imp = (date, amt, raw, x = {}) => { if (date <= now) st.mv.push({ id: uid(), date, amt, desc: cleanDesc(raw), raw, cat: guessCat(st, raw, amt), src: 'imp', ...x }); };
  for (let b = 5; b >= 0; b--) {
    const p = addMonths(ym + '-01', -b).slice(0, 7);
    for (const d of ['04', '09', '15', '22']) imp(`${p}-${d}`, -640, 'Pagamenti paesi UE IN ITALIA A ROMA Valuta EUR Paese Italia C/O F01111 MENSA UFFICI CARTA N. 400000******0000 - CIRCUITO VISA');
    imp(`${p}-12`, -1850, 'Pagamenti paesi UE IN ITALIA A ROMA Valuta EUR Paese Italia C/O F02222 LA BOTTEGA CARTA N. 400000******0000 - CIRCUITO VISA');
    imp(`${p}-19`, -3000, 'BONIFICO A FAVORE DI LUCA BIANCHI CAUSALE CENA');
    if (b > 1) imp(`${p}-15`, -21400 - b * 1130, 'ADDEBITO DIRETTO SDD NEXI PAYMENTS SPA');
  }
  imp(`${ym}-08`, 2490, 'Pagamenti paesi UE IN ITALIA A ROMA Valuta EUR Paese Italia C/O F03333 AMAZON STORNO CARTA N. 400000******0000 - CIRCUITO VISA');
  const pm = addMonths(ym + '-01', -1).slice(0, 7), sm = { card: '0000', due: ym + '-15', last: pm + '-28', total: 21389 };
  if (sm.due <= now) {
    imp(sm.due, -21389, 'ADDEBITO DIRETTO SDD NEXI PAYMENTS SPA');
    addStatement(st, sm, prepareRows(st, [['03', 8999, 'Paypal Steam Games'], ['11', 2431, 'Paypal Justeat'], ['17', 3699, 'Paypal Dazn'], ['20', 5990, 'Sky Italia'], ['28', 270, 'Paypal Easypark']].map(([d, a, raw]) => ({ date: `${pm}-${d}`, amt: -a, raw })), true));
  }
  for (const m of st.mv) { if (/Q8|Easypark/.test(m.desc)) m.tags = ['Auto']; if (m.cat === 'viaggi') m.tags = ['Weekend']; if (m.cat === 'viaggi' && m.date.slice(0, 7) === ym) m.tags = ['Weekend', 'Sicilia']; }
  st.budgets = { alimentari: 55000, ristoranti: 12000, trasporti: 16000, shopping: 12000, svago: 7000, bollette: 10000 };
  postRecurring(st, now);
  return st;
}

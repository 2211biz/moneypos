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
  ['casa', /verisure|ver isure|antifurt|condomin|\bcond\b|cond\.|riscaldament|amministrazione|ferramenta|arredament|casalinghi|idraulic|elettricist/],
  ['shopping', /store|shop|boutique|calzatur|abbigliament|outlet/],
  ['viaggi', /\bair|aeroport|autonolegg|rent|ferry|traghett|resort|b ?& ?b/],
];
const WALLET = /^(paypal|satispay|sumup|zettle|izettle|klarna|scalapay|stripe|mooney|postepay)$/;
const COMMON = /^(bar|ristorante|pizzeria|trattoria|osteria|caffe|supermercato|supermercati|farmacia|hotel|albergo|tabacchi|tabaccheria|panificio|macelleria|autofficina|officina|studio|centro|negozio|market|stazione|servizio|distributore|gelateria|pasticceria|parrucchiere|edicola|libreria|parcheggio|san|santa|roma|milano|napoli|torino|il|la|lo|le|gli|dei|delle|the)$/;
const NOISE = /\b(pagamento|pagamenti|pos|carta|carte|n|nr|num|del|di|da|a|in|al|alle|ore|presso|c\/o|su|con|per|eur|euro|valuta|paese|paesi|ue|extra|operazione|acquisto|acquisti|contactless|nfc|debito|credito|visa|mastercard|maestro|bancomat|pagobancomat|circuito|internazionale|nazionale|addebito|diretto|sdd|rid|sepa|core|disposizione|bonifico|bonifici|istantaneo|favore|vostro|beneficiario|ordinante|entrata|uscita|ricevuto|ita|it|italia|srl|spa|s\.r\.l|s\.p\.a|sas|snc|date|data|cod|rif|mandato|creditore|id)\b/g;

// Chi c'è dall'altra parte? { name, how }: 'pos' = negozio, 'sdd' = addebito diretto, 'bon' = bonifico, '' = testo generico.
// Le banche cambiano formato: non si cerca una posizione fissa. Si scartano codici, etichette e parole di servizio,
// e tra ciò che resta si preferisce il pezzo che finisce con una forma societaria (Srl, S.p.A.…).
const LEGAL = /^(s\.?p\.?a|s\.?r\.?l|s\.?r\.?l\.?s|s\.?a\.?s|s\.?n\.?c|s\.?c\.?a\.?r\.?l|scrl|soc|coop|societa|ltd|limited|gmbh|inc|plc|b\.?v|a\.?g|sarl|onlus|ets)\.?,?$/;
const SERVICE = /^(addebit\w*|accredit\w*|dirett\w*|core|b2b|rcur|frst|ooff|fnal|sdd|sepa|rid|prg|car|bonific\w*|bonif|disposizion\w*|dispost\w*|da|di|del|della|dal|a|ad|al|in|su|con|per|e|il|la|n|nr|num|home|banking|internet|online|mobile|app|filiale|sportello|banca|bank|destinatari\w*|ordinante|ordine|ordinari\w*|beneficiari\w*|benef|coor\w*|coordinate|regolamento|esecuzione|valuta|data|cro|trn|iban|bic|swift|rif|riferimento|causale|note|importo|eur|euro|istantaneo|urgente|estero|sepa|vostro|vs|favore|fav|mandato|creditore|debitore|identificativo|id|cod|codice|fattura|bolletta|rata|numero|commissioni|spese)$/;
const BIC = /^([A-Z]{4}(IT|SM|VA|DE|FR|ES|GB|IE|LU|NL|BE|AT|CH|LT|MT|PT)[A-Z0-9]{5}|[A-Z]{4}IT[A-Z0-9]{2})$/;
let OWN = new Set(); // parole che si ripetono con controparti diverse: di solito il nome dell'intestatario
export function setOwn(st) { OWN = new Set(st.own || []); keys.clear(); }
const bare = t => norm(t).replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
const isCode = t => /\d{3,}/.test(t) || /^[A-Z]{1,2}\d{2,}/.test(t) || BIC.test(t.replace(/[^A-Za-z0-9]/g, '')) || !/[a-zà-ù]/i.test(t);
// Divide il testo in pezzi di parole consecutive "vere"; ogni pezzo sa se finisce con una forma societaria.
function pieces(text, own = OWN) {
  const out = []; let cur = null;
  // Il nome dell'intestatario si toglie solo se è intero (due parole vicine): un parente con lo stesso cognome resta leggibile.
  const strip = w => { const o = w.map(t => own.has(bare(t))); let a = 0, b = w.length; while (a < b && o[a]) a++; if (a === w.length) return w.length > 1 ? [] : w; if (a < 2) a = 0; let c = b; while (c > a && o[c - 1]) c--; if (b - c < 2) c = b; return w.slice(a, c); };
  const end = legal => { if (cur) cur.w = strip(cur.w); if (cur && cur.w.some(t => bare(t).replace(/[^a-z]/g, '').length >= 3)) out.push({ w: cur.w, legal: !!legal }); cur = null; };
  for (const t of text.split(' ')) {
    const b = bare(t), parts = b.split(/[^a-z0-9]+/).filter(Boolean);
    if (LEGAL.test(norm(t)) && cur) { end(true); continue; }
    if (/:$/.test(t) || isCode(t) || !b || parts.every(x => SERVICE.test(x))) { end(); continue; }
    (cur ||= { w: [] }).w.push(t); if (cur.w.length > 7) cur.w.shift();
    if (/[,;]$/.test(t)) end();
  }
  end(); return out;
}
const tidy = w => w.join(' ').replace(/[\s,;.\-–]+$/, '');
export function payee(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim(); let m;
  // "… C/O F01289 NOME NEGOZIO CARTA N. 4163… - CIRCUITO VISA"
  if ((m = s.match(/(?:^|\s)C\/O\s+(.+?)(?=\s+-?\s*(?:CARTA|CIRCUITO)\b|$)/i))) {
    const name = m[1].replace(/^(?:[A-Z]{1,2}\d{3,}|\d{5,})\s+(?=\S)/i, '').trim();
    if (/[a-z]{2}/i.test(name)) return { name, how: 'pos' };
  }
  const how = /\bbonif/i.test(s) ? 'bon' : /addebito diretto|\bsdd\b|\brid\b|addebito sepa/i.test(s) ? 'sdd' : '';
  if (!how) return { name: s, how };
  // Se il testo dichiara il beneficiario, vale quello, purché sia un nome e non un IBAN.
  if (how === 'bon' && (m = s.match(/(?:a favore di|a vostro favore (?:di|da)|a favore|a fav\.? di|v\/fav(?:ore)?\.?(?: di| da)?|beneficiario|ordinante|\bbenef\.?|\bord\.|nominativo|disposto da|ricevuto da)\s*:?\s+(.+?)(?=\s+(?:causale|iban|c\.?r\.?o\.?|trn|rif\.?|note|valuta|importo|cod\.?|bic|data|per)\b|$)/i))) {
    const w = m[1].split(' '); if (!isCode(w[0]) && !SERVICE.test(bare(w[0]))) { const p = pieces(m[1])[0]; if (p) return { name: tidy(p.w), how, known: true }; }
  }
  const p = pieces(s), best = p.find(x => x.legal) || p[0];
  return best ? { name: tidy(best.w), how, known: true } : { name: s, how };
}
// Impara dall'archivio le parole che accompagnano società diverse (nome dell'intestatario, sigle della banca).
export function learnOwn(st) {
  const seen = new Map(), none = new Set();
  for (const raw of new Set(st.mv.filter(m => m.raw && m.src === 'imp').map(m => m.raw))) {
    const h = payee(raw).how; if (h !== 'sdd' && h !== 'bon') continue;
    const p = pieces(raw.replace(/\s+/g, ' ').trim(), none), c = p.find(x => x.legal); if (!c) continue;
    const cw = c.w.map(bare);
    for (const t of new Set(p.flatMap(x => x.w.map(bare)))) if (/^[a-zà-ù']{3,}$/.test(t)) { const x = seen.get(t) || { n: 0, c: new Set() }; x.n++; x.c.add(cw.filter(y => y !== t).join(' ')); seen.set(t, x); }
  }
  const own = [...seen].filter(([t, x]) => x.c.size >= 3 && !/^italia$/.test(t)).map(([t]) => t).sort();
  const more = [...new Set([...(st.own || []), ...own])].sort(), changed = more.length !== (st.own || []).length;
  st.own = more; return changed;
}
const keys = new Map();
export function words(raw) {
  const p = payee(raw), w = norm(p.name).replace(/commissione di conversione.*/, ' ').replace(/[*x]{2,}\d*/g, ' ').replace(NOISE, ' ')
    .split(/[^a-z0-9&]+/).filter(t => t.length > 1 && !/^\d+$/.test(t) && !/\d{3}/.test(t) && !/^(it|com|www)$/.test(t));
  const u = [], max = p.how === 'bon' || p.how === 'sdd' ? (p.known ? 4 : 8) : 2;
  // Bastano due parole distintive; quelle comuni ("ristorante pizzeria…") non contano, per non unire negozi diversi.
  let n = 0; for (const x of new Set(w)) { u.push(x); if (!COMMON.test(x) && !WALLET.test(x) && ++n === max) break; }
  return u;
}
// Chiave senza spazi: "VER ISURE" e "Verisure" sono la stessa controparte.
export function merchantKey(raw) {
  const s = String(raw || ''); let k = keys.get(s); if (k != null) return k;
  k = words(s).join(''); if (keys.size > 20000) keys.clear(); keys.set(s, k); return k;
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
  for (const [cat, re] of amt < 0 ? RULES : RULES_IN) if (re.test(t) && st.cats.some(c => c.id === cat)) return (cat === 'rimborsi' && refundOf(st, raw, isCard)) || (amt < 0 && p.how === 'bon' && cat !== 'giroconti') ? TODO : cat; // la causale di un bonifico può ingannare: è solo una proposta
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
  if (k.length >= 8 && !words(raw).some(w => WALLET.test(w))) for (const [r, c] of Object.entries(st.learned)) {
    const f = r.slice(1); if (r[0] === sg && f.length >= 8 && (f.startsWith(k) || k.startsWith(f)) && st.cats.some(x => x.id === c)) return c;
  }
  const pn = payee(raw), t = norm(pn.name); if (pn.how === 'bon') for (const [c, re] of RULES) if (re.test(norm(raw)) && c !== 'giroconti' && st.cats.some(x => x.id === c)) return c;
  for (const [c, re] of HINTS) if (re.test(t) && st.cats.some(x => x.id === c)) return c;
  return null;
}
// Toglie i preamboli bancari dalla descrizione; l'originale resta salvato in "raw".
export function cleanDesc(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim(), p = payee(s);
  let t = (p.how === 'pos' || p.known ? p.name : s)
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
  for (const x of g.values()) { x.n = x.ids.length; x.vague = isVague(x.src); x.hint = x.vague && payee(x.src).how !== 'bon' ? null : hint(st, x.src, x.k[0] === '-' ? -1 : 1); }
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

// ---------- ricorrenti: rilevate dallo storico, solo informative ----------
const PER = [[1, 24, 37], [2, 53, 69], [3, 82, 101], [6, 168, 198], [12, 345, 385]];
export const PERIODS = { 1: 'Ogni mese', 2: 'Ogni 2 mesi', 3: 'Ogni 3 mesi', 6: 'Ogni 6 mesi', 12: 'Ogni anno' };
const median = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
// l: movimenti in ordine di data. Restituisce il periodo in mesi se la cadenza è regolare.
function cadence(l) {
  const gap = l.slice(1).map((m, i) => dayDiff(m.date, l[i].date)).slice(-10);
  for (const [p, a, b] of PER) { const ok = gap.filter(g => g >= a && g <= b).length; if (gap.length >= (p === 12 ? 1 : 2) && ok / gap.length >= .7 && ok >= (p === 12 ? 1 : 2)) return p; }
  return 0;
}
export function recurring(st) {
  const skip = neutralSet(st), kind = Object.fromEntries(st.cats.map(c => [c.id, c.kind])), g = new Map(), lb = lastBank(st), lc = cardUntil(st), hide = new Set(st.fix.hide);
  for (const m of st.mv) { if (m.card || skip.has(m.cat) || m.cat === 'prelievi' || m.cat === 'carta' || (m.amt > 0 && kind[m.cat] === 'out')) continue; const k = groupKey(m); (g.get(k) || g.set(k, []).get(k)).push(m); }
  const out = [];
  for (const [k, all] of g) {
    const forced = st.fix.add[k]; if (all.length < 2 && !forced) continue;
    all.sort((a, b) => a.date < b.date ? -1 : 1);
    const how = payee(all[0].raw || all[0].desc).how, steady = how === 'sdd' || ['bollette', 'casa', 'abbonamenti', 'stipendio', 'banca'].includes(all.at(-1).cat);
    const push = (l, p, id, sum) => {
      const last = l.at(-1), end = last.src === 'card' ? lc : lb, v = l.slice(-Math.max(3, Math.round(12 / p))).map(m => Math.abs(m.amt)), three = v.slice(-3), same = three.every(x => Math.abs(x - v.at(-1)) <= Math.max(30, v.at(-1) * .02));
      const live = dayDiff(end || last.date, last.date) <= p * 30.5 + 12, amt = Math.round(same ? v.at(-1) : mean(v)), day = median(l.slice(-6).map(m => +m.date.slice(8)));
      // aumento: l'importo stabile di oggi contro quello stabile di prima
      let up = null; if (same) for (let i = l.length - 1; i > 0; i--) { const a = Math.abs(l[i].amt), b = Math.abs(l[i - 1].amt); if (Math.abs(a - b) > Math.max(30, b * .02)) { if (i > 1 && Math.abs(Math.abs(l[i - 2].amt) - b) <= Math.max(30, b * .02)) up = { from: b, to: a, date: l[i].date }; break; } }
      out.push({ id, k, name: last.desc || 'Senza descrizione', cat: last.cat, p, day, last: last.date, src: last.src, amt: last.amt < 0 ? -amt : amt, sure: same && !sum, min: Math.min(...v), max: Math.max(...v), n: l.length, live, forced: !!forced, hidden: hide.has(id), up, ids: l.map(m => m.id) });
    };
    if (forced) { push(all, forced, k); continue; }
    const cv = l => { const v = l.slice(-8).map(m => Math.abs(m.amt)), a = mean(v); return Math.sqrt(mean(v.map(x => (x - a) ** 2))) / a; };
    const p = cadence(all), min = q => q === 1 ? 4 : q === 12 && steady ? 2 : 3;
    if (p && all.length >= min(p) && cv(all) <= (steady ? .9 : p === 12 ? .01 : .3)) { push(all, p, k); continue; }
    // Più abbonamenti con lo stesso nome: si separano per importo.
    let rest = [...all], found = 0;
    for (const m of [...all].reverse()) {
      if (!rest.includes(m)) continue;
      const c = rest.filter(x => Math.abs(x.amt - m.amt) <= Math.max(50, Math.abs(m.amt) * .06)), q = c.length >= 4 ? cadence(c) : 0;
      if (q && c.length >= Math.max(4, min(q))) { push(c, q, k + '#' + Math.round(Math.abs(m.amt) / 100)); rest = rest.filter(x => !c.includes(x)); if (++found > 5) break; }
      else rest = rest.filter(x => x !== m);
    }
    if (found || !steady) continue;
    // Luce e gas dallo stesso fornitore: importi diversi ma presenti ogni mese. Si stima il totale del mese.
    const by = {}; for (const m of all) (by[m.date.slice(0, 7)] ||= []).push(m);
    const e = all.at(-1).src === 'card' ? lc : lb, six = Array.from({ length: 6 }, (_, i) => addMonths(e.slice(0, 7) + '-01', -1 - i).slice(0, 7)), hit = six.filter(y => by[y]);
    if (hit.length >= 5 && hit.every(y => by[y].length <= 3)) push(Object.keys(by).sort().map(y => ({ ...by[y].at(-1), amt: by[y].reduce((t, m) => t + m.amt, 0), id: by[y][0].id })), 1, k, true), out.at(-1).ids = all.map(m => m.id);
  }
  return out.sort((a, b) => Math.abs(b.amt) / b.p - Math.abs(a.amt) / a.p);
}
// Scadenze attese: resto del mese in corso e tutto il mese successivo. Mai nei calcoli.
export function expected(list, now) {
  const a = now.slice(0, 7), b = addMonths(a + '-01', 1).slice(0, 7), out = [];
  for (const r of list) {
    if (!r.live || r.hidden) continue;
    for (let i = 1; i < 40; i++) {
      const y = addMonths(r.last.slice(0, 7) + '-01', i * r.p).slice(0, 7); if (y > b) break; if (y < a) continue;
      const d = `${y}-${pad(Math.min(r.day, daysIn(+y.slice(0, 4), +y.slice(5))))}`;
      out.push({ r, date: d, ym: y, late: d < now });
    }
  }
  return out.sort((x, y) => x.date < y.date ? -1 : 1);
}
// Data dell'acquisto scritta dalla banca nella descrizione, se c'è: la contabile arriva giorni dopo.
export function buyDate(m) {
  const x = m.raw && m.raw.match(/\bDEL\s+(\d{2}\/\d{2}\/\d{2,4})/i), d = x && parseDate(x[1]); if (!d) return m.date;
  const g = dayDiff(m.date, d); return g >= 0 && g <= 12 ? d : m.date;
}
// Saldo in banca a fine di ogni mese
export function balances(st) {
  const by = {}; let a = '9', b = ''; for (const m of st.mv) { if (m.src === 'card' || m.stm) continue; const y = m.date.slice(0, 7); by[y] = (by[y] || 0) + m.amt; if (y < a) a = y; if (y > b) b = y; }
  const l = []; let t = st.opening || 0; if (b) for (let y = a; y <= b; y = addMonths(y + '-01', 1).slice(0, 7)) l.push({ ym: y, v: (t += by[y] || 0) }); return l;
}
// Negozi comparsi negli ultimi 2 mesi e abitudini sparite da 3
export function novelty(st, ym) {
  const skip = neutralSet(st), g = new Map(), from = addMonths(ym + '-01', -1).slice(0, 7), first = st.mv.reduce((d, m) => m.date < d ? m.date : d, '9').slice(0, 7);
  if (first > addMonths(ym + '-01', -6).slice(0, 7)) return { fresh: [], gone: [] };
  for (const m of st.mv) { const y = m.date.slice(0, 7); if (m.card || m.amt >= 0 || skip.has(m.cat) || m.cat === 'prelievi' || m.cat === 'carta' || y > ym) continue; const k = groupKey(m); let x = g.get(k); if (!x) g.set(k, x = { k, first: y, last: '', v: 0, n: 0, name: '', cat: '', ms: new Set() }); if (y < x.first) x.first = y; if (m.date >= x.last) { x.last = m.date; x.name = m.desc; x.cat = m.cat; } x.v -= m.amt; x.n++; if (m.src !== 'card') x.bank = 1; if (y >= addMonths(ym + '-01', -15).slice(0, 7)) x.ms.add(y); }
  // Un negozio della carta è "nuovo" solo se c'erano già estratti dettagliati da qualche mese.
  const card0 = st.mv.reduce((d, m) => m.src === 'card' && m.date < d ? m.date : d, '9').slice(0, 7), seen = x => x.bank || card0 <= addMonths(x.first + '-01', -2).slice(0, 7);
  const l = [...g.values()]; return { fresh: l.filter(x => x.first >= from && seen(x)).sort((a, b) => b.v - a.v), gone: l.filter(x => x.ms.size >= 5 && x.last.slice(0, 7) < addMonths(ym + '-01', -2).slice(0, 7)).sort((a, b) => b.n - a.n) };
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
export function blank() { return { v: 3, mv: [], stm: [], autotag: {}, tags: [], own: [], fix: { hide: [], add: {} }, theme: 'auto', cats: CATS.map(c => ({ ...c })), budgets: {}, learned: {}, opening: 0, lastBackup: null }; }
export function validate(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.mv) || !Array.isArray(o.cats)) return null;
  const st = blank(), okD = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d), S = v => String(v ?? '');
  st.cats = o.cats.filter(c => c && c.id && c.name).map(c => ({ id: S(c.id), name: S(c.name), icon: S(c.icon), kind: ['in', 'out', 'both'].includes(c.kind) ? c.kind : 'out', ...(c.neutral ? { neutral: true } : {}), ...(c.sys ? { sys: true } : {}) }));
  for (const c of CATS) if (isFixed(c.id) && !st.cats.some(x => x.id === c.id)) st.cats.push({ ...c });
  const ids = new Set(st.cats.map(c => c.id)), cat = (c, a) => ids.has(c) ? c : a < 0 ? 'altro' : 'altre-entrate';
  st.mv = o.mv.filter(m => m && okD(m.date) && Number.isInteger(m.amt)).map(m => ({ id: S(m.id) || uid(), date: m.date, amt: m.amt, desc: S(m.desc), cat: cat(m.cat, m.amt), src: S(m.src) || 'man', ...(m.raw ? { raw: S(m.raw) } : {}), ...(m.rec ? { rec: S(m.rec) } : {}), ...(m.stm ? { stm: S(m.stm) } : {}), ...(m.card ? { card: S(m.card) } : {}), ...(Array.isArray(m.tags) && m.tags.length ? { tags: addTags([], m.tags.map(cleanTag)) } : {}) }));
  st.stm = (Array.isArray(o.stm) ? o.stm : []).filter(s => s && s.id && Number.isInteger(s.total)).map(s => ({ id: S(s.id), card: S(s.card), due: okD(s.due) ? s.due : null, last: okD(s.last) ? s.last : null, total: s.total }));
  for (const [k, v] of Object.entries(o.autotag || {})) if (Array.isArray(v) && v.length) st.autotag[k] = addTags([], v.map(cleanTag));
  st.own = (Array.isArray(o.own) ? o.own : []).map(S).filter(Boolean);
  if (o.fix && typeof o.fix === 'object') { st.fix.hide = (Array.isArray(o.fix.hide) ? o.fix.hide : []).map(S); for (const [k, v] of Object.entries(o.fix.add || {})) if ([1, 2, 3, 6, 12].includes(v)) st.fix.add[k] = v; }
  for (const [k, v] of Object.entries(o.budgets || {})) if (ids.has(k) && Number.isInteger(v) && v > 0) st.budgets[k] = v;
  for (const [k, v] of Object.entries(o.learned || {})) if (ids.has(v)) st.learned[k] = v;
  st.tags = addTags([], (Array.isArray(o.tags) ? o.tags : []).map(cleanTag));
  if (['auto', 'light', 'dark'].includes(o.theme)) st.theme = o.theme;
  st.opening = Number.isInteger(o.opening) ? o.opening : 0;
  st.lastBackup = okD(o.lastBackup) ? o.lastBackup : null;
  if (o.demo === true) st.demo = true;
  setOwn(st);
  if (!(o.v >= 2)) { migrate(st); if (learnOwn(st)) setOwn(st); refresh(st, cleanDesc0); }
  else if (!(o.v >= 3)) { learnOwn(st); setOwn(st); rekey(st, key12); refresh(st, cleanDesc0); }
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
// Quando cambia il modo di riconoscere le controparti, regole e scelte passano alle nuove chiavi.
export function rekey(st, before) {
  const to = {}, cats = {};
  for (const m of st.mv) { const t = m.raw || m.desc, n = ruleKey(t, m.amt), o = sign(m.amt) + before(t); if (!n) continue; (to[o] ||= new Set()).add(n); ((cats[n] ||= {})[m.cat] ||= { n: 0 }).n++; }
  const main = n => Object.entries(cats[n]).sort((a, b) => b[1].n - a[1].n)[0][0];
  const L0 = st.learned, T0 = st.autotag; st.learned = {}; st.autotag = {};
  // Una regola che copriva più controparti resta solo dove i movimenti le danno ragione.
  for (const k in L0) for (const n of to[k] || [k]) if ((to[k]?.size || 1) === 1 || main(n) === L0[k]) st.learned[n] = L0[k];
  for (const k in T0) if ((to[k]?.size || 1) === 1) st.autotag[[...(to[k] || [k])][0]] = T0[k];
}
// Aggiorna le descrizioni mai toccate dall'utente.
function refresh(st, before) { for (const m of st.mv) if (m.raw && m.desc === before(m.raw)) m.desc = cleanDesc(m.raw); }
// Dopo un import: se l'archivio ha insegnato qualcosa di nuovo, riallinea chiavi e descrizioni.
export function relearn(st) {
  const old = new Map(st.mv.map(m => [m.raw || m.desc, merchantKey(m.raw || m.desc)])), od = new Map(st.mv.filter(m => m.raw).map(m => [m.raw, cleanDesc(m.raw)]));
  if (!learnOwn(st)) return false;
  setOwn(st); rekey(st, t => old.get(t) ?? merchantKey(t)); refresh(st, t => od.get(t)); return true;
}
// Riconoscimento usato fino alla 1.2.1: serve solo per la conversione.
function payee12(raw) {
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
function key12(raw) {
  const s = String(raw || ''); let k;
  const p = payee12(s), w = norm(p.name).replace(/commissione di conversione.*/, ' ').replace(/[*x]{2,}\d*/g, ' ').replace(NOISE, ' ')
    .split(/[^a-z0-9&]+/).filter(t => t.length > 1 && !/^\d+$/.test(t) && !/\d{3}/.test(t) && !/^(it|com|www)$/.test(t));
  const u = [];
  // Bastano due parole distintive; quelle comuni ("ristorante pizzeria…") non contano, per non unire negozi diversi.
  // Un bonifico senza beneficiario riconoscibile usa quasi tutto il testo: meglio due gruppi in più che spese diverse insieme.
  const max = p.how === 'bon' ? (p.known ? 4 : 8) : 2; let n = 0; for (const x of new Set(w)) { u.push(x); if (!COMMON.test(x) && !WALLET.test(x) && ++n === max) break; }
  k = u.join(' ');
  return k;
}
function cleanDesc0(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim(), p = payee12(s);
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
  const imp = (date, amt, raw, x = {}) => { if (date <= now) st.mv.push({ id: uid(), date, amt, desc: cleanDesc(raw), raw, cat: guessCat(st, raw, amt), src: 'imp', ...x }); };
  for (let b = 7; b >= 0; b--) {
    const p = addMonths(ym + '-01', -b).slice(0, 7);
    for (const [d, a, raw, c] of [['10', 185000, 'BONIFICO STIPENDIO', 'stipendio'], ['05', -65000, 'BONIFICO A FAVORE DI IMMOBILIARE CENTRO CAUSALE AFFITTO', 'casa'], ['14', b > 2 ? -1299 : -1399, 'Netflix', 'abbonamenti'], ['03', -3900, 'Palestra', 'svago']]) imp(`${p}-${d}`, a, raw, { cat: c });
    for (const d of ['04', '09', '15', '22']) imp(`${p}-${d}`, -640, 'Pagamenti paesi UE IN ITALIA A ROMA Valuta EUR Paese Italia C/O F01111 MENSA UFFICI CARTA N. 400000******0000 - CIRCUITO VISA');
    imp(`${p}-12`, -1850, 'Pagamenti paesi UE IN ITALIA A ROMA Valuta EUR Paese Italia C/O F02222 LA BOTTEGA CARTA N. 400000******0000 - CIRCUITO VISA');
    imp(`${p}-19`, -3000, 'BONIFICO A FAVORE DI LUCA BIANCHI CAUSALE CENA');
    imp(`${p}-24`, -(6100 + b * 310), 'ADDEBITO DIRETTO CORE RCUR Prg.Car.: 26000 NERI MARIO IT00000 Engie Italia S.p.A. - Bolletta n. 1/2026');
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
  return st;
}

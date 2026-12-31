import * as L from './lib.js';
import * as Store from './store.js';
import ICONS from './icons.js';

const { eur, eur0 } = L;
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS['circle-ellipsis']}</svg>`;
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const cap = s => s[0].toUpperCase() + s.slice(1);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

const VERSION = '1.3';
let st, now = L.today(), undo = null, toastT;
const ui = { tab: 'home', year: false, ym: now.slice(0, 7), q: '', cat: '', kind: '', limit: 80, by: 'cat', flow: 'out', d: null, span: 'm', hist: 12, an: 'p', map: 'm', sal: 0, day: '', tag: '', from: '', to: '', dates: false, sel: null, sort: 'n', todoLimit: 40 };
const cat = id => st.cats.find(c => c.id === id) || { id, name: 'Altro', icon: 'circle-ellipsis', kind: 'out' };
// Categorie da proporre. Per un accredito ci sono anche quelle di spesa: è un rimborso che le riduce.
const catGrid = (neg, { cur, sug, off } = {}) => {
  const b = c => `<button data-c="${esc(c.id)}" ${off ? 'disabled' : ''} ${cur === c.id ? 'aria-pressed="true"' : ''} class="${sug === c.id ? 'sug' : ''}">${ic(c.icon)}<span>${esc(c.name)}</span></button>`, ok = c => !c.sys;
  return neg ? `<div class="cgrid">${catsFor(true).filter(ok).map(b).join('')}</div>` : `<div class="cgrid">${catsFor(false).filter(ok).map(b).join('')}</div><h3>È un rimborso? Riduce la spesa in</h3><div class="cgrid">${st.cats.filter(c => c.kind === 'out' && ok(c)).map(b).join('')}</div>`;
};
const catOptions = (neg, cur) => { const o = c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>${esc(c.name)}</option>`; return catsFor(neg, L.TODO).map(o).join('') + (neg ? '' : `<optgroup label="Rimborso, riduce">${st.cats.filter(c => c.kind === 'out' && !c.sys).map(o).join('')}</optgroup>`); };
const catsFor = (amtNeg, cur) => st.cats.filter(c => (c.kind === 'both' || c.kind === (amtNeg ? 'out' : 'in')) && (c.id !== L.TODO || cur === c.id));
const period = () => ui.year ? ui.ym.slice(0, 4) : ui.ym;
const monthName = ym => MESI[+ym.slice(5) - 1];
const periodName = () => ui.year ? ui.ym.slice(0, 4) : `${cap(monthName(ui.ym))} ${ui.ym.slice(0, 4)}`;
const shiftYm = (ym, n) => L.addMonths(ym + '-01', n).slice(0, 7);
const dayName = d => {
  const k = L.dayDiff(now, d); if (k === 0) return 'Oggi'; if (k === 1) return 'Ieri';
  return cap(new Date(d + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) !== now.slice(0, 4) ? { year: 'numeric' } : {}) }));
};
const shortDate = d => `${+d.slice(8)} ${MESI[+d.slice(5, 7) - 1].slice(0, 3)}`;

// ---------- salvataggio, annulla, avvisi ----------
function commit(msg, canUndo) {
  Store.save(st).catch(() => toast('Salvataggio non riuscito: memoria del telefono piena o bloccata.'));
  render(); if (msg) toast(msg, canUndo);
}
const snap = () => { undo = JSON.stringify(st); };
function toast(msg, canUndo, more) {
  const t = $('#toast'); clearTimeout(toastT);
  t.innerHTML = `<span>${esc(msg)}</span>${more ? `<button id="tm">${esc(more[0])}</button>` : canUndo ? '<button data-act="undo">Annulla</button>' : ''}`;
  if (more) $('#tm', t).onclick = () => { t.hidden = true; more[1](); };
  t.hidden = false; const open = $$('dialog[open]').pop(); (open || document.body).append(t);
  toastT = setTimeout(() => { t.hidden = true; }, more ? 12000 : canUndo ? 7000 : 3500);
}

// ---------- navigazione: ogni schermata è una voce di cronologia, così funzionano indietro e gesti ----------
const KEEP = ['tab', 'd', 'ym', 'year', 'flow', 'by', 'span', 'hist', 'q', 'cat', 'kind', 'tag', 'from', 'to', 'dates', 'sort', 'limit', 'todoLimit', 'an', 'map', 'sal', 'day'];
const view = () => JSON.parse(JSON.stringify(Object.fromEntries(KEEP.map(k => [k, ui[k]]))));
let HX = { get s() { return history.state; }, push: s => history.pushState(s, ''), set: s => history.replaceState(s, ''), back: () => history.back() };
const memory = () => { const m = [{ i: 0 }]; return { get s() { return m.at(-1); }, push: s => m.push(s), set: s => { m[m.length - 1] = s; }, back: () => { if (m.length > 1) { m.pop(); setTimeout(() => popped(m.at(-1))); } } }; };
const nDlg = () => $$('dialog[open]').length;
const stale = s => (s?.dlg || 0) > nDlg() || (s?.sel && !ui.sel);
let settleT; const settle = () => { clearTimeout(settleT); settleT = setTimeout(() => { if (stale(HX.s)) HX.back(); }, 30); };
// Allinea la voce corrente a ciò che si vede (periodo, filtri…)
function keep() {
  const s = HX.s || { i: 0 }, v = view();
  if (stale(s)) { if (JSON.stringify(v) !== JSON.stringify(s.ui)) HX.set({ i: s.i, ui: v, ...(nDlg() ? { dlg: nDlg() } : {}) }); else settle(); } else HX.set({ ...s, ui: v });
}
function popped(s) {
  if (!s) return;
  while (nDlg() > (s.dlg || 0)) $$('dialog[open]').pop().close();
  if (stale(s)) return HX.back();
  if (!s.ui) return;
  const same = JSON.stringify(view()) === JSON.stringify(s.ui) && !ui.sel === !s.sel; Object.assign(ui, s.ui); if (!s.sel) ui.sel = null;
  if (ui.tab === 'detail' && !what(ui.d)) return s.i > 0 ? HX.back() : go('home');
  if (!same) { render(); scrollTo(0, s.y || 0); }
}
function go(tab, set = {}) {
  const s = HX.s || { i: 0 }, was = JSON.stringify(view()), old = stale(s);
  if (!old) HX.set({ ...s, y: scrollY });
  Object.assign(ui, { tab, limit: 80, sel: null }, set);
  if (JSON.stringify(view()) !== was) { if (old) HX.set({ i: s.i, ui: view() }); else HX.push({ i: s.i + 1, ui: view() }); }
  render(); scrollTo(0, 0);
}

// ---------- schermate ----------
const TABS = [['home', 'Riepilogo', 'layout-dashboard'], ['list', 'Movimenti', 'list'], ['add', 'Carica', 'file-up'], ['an', 'Analisi', 'chart-column'], ['more', 'Altro', 'ellipsis']];
function render() {
  const y = scrollY; keep();
  $('#nav').innerHTML = TABS.map(([id, n, i]) => id === 'add'
    ? `<button class="plus" data-act="import" aria-label="Carica estratto conto">${ic(i)}<span>${n}</span></button>`
    : `<button data-act="tab" data-id="${id}" ${ui.tab === id || (id === 'home' && ['todo', 'detail'].includes(ui.tab)) || (id === 'an' && ['budget', 'fixed'].includes(ui.tab)) ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('');
  CH = {}; RC = null; $('#app').innerHTML = { home, list, budget, more, todo, detail, an, fixed }[ui.tab]();
  $('#nav').hidden = !!ui.sel;
  charts(); for (const h of $$('[data-end]')) h.scrollLeft = 1e4; scrollTo(0, y);
}
const top = (title, right) => `<header class="top"><div class="bar">${(HX.s?.i || 0) > 0 ? `<button class="sq" data-act="back" aria-label="Indietro">${ic('arrow-left')}</button>` : '<span class="sq"></span>'}<h1>${title}</h1>${right || '<span class="sq"></span>'}</div></header>`;
const when = (extra = '') => `<div class="when"><div class="pill"><button data-act="prev" aria-label="Periodo precedente">${ic('chevron-left')}</button><button data-act="pickym" aria-label="Scegli il periodo">${periodName()}</button><button data-act="next" aria-label="Periodo successivo">${ic('chevron-right')}</button></div>${extra}</div>`;
const seg = (name, opts, val) => `<div class="seg" role="group">${opts.map(([v, n]) => `<button type="button" data-act="${name}" data-id="${v}" aria-pressed="${String(v) === String(val)}">${n}</button>`).join('')}</div>`;
const spanSeg = () => seg('mode', [['m', 'Mese'], ['y', 'Anno']], ui.year ? 'y' : 'm');

// ---------- confronto con "di solito" ----------
const IN = () => ui.flow === 'in';
const dayCut = ym => ym === now.slice(0, 7) && +now.slice(8) < L.daysIn(+ym.slice(0, 4), +ym.slice(5)) ? +now.slice(8) : null;
// Riferimento del periodo: mese → media dei 12 mesi prima, anno → anno prima. txt è l'etichetta da mostrare.
function refOf(filter) {
  if (ui.year) { const y = ui.ym.slice(0, 4), t = L.lastYear(st, y, now, filter); return t && { ...t, txt: `nel ${y - 1}${y === now.slice(0, 4) ? ', stesso periodo,' : ''}`, tail: `del ${y - 1}`, row: `nel ${y - 1}:`, none: `nel ${y - 1} niente`, key: `La tacca segna il ${y - 1}${y === now.slice(0, 4) ? ', stesso periodo' : ''}` }; }
  const d = dayCut(ui.ym), u = L.usual(st, ui.ym, d, filter); return u && { ...u, txt: d ? 'di solito a oggi' : 'di solito', tail: 'del solito', row: 'di solito', none: 'di solito niente', key: `La tacca segna la tua ${avgName(u.months)}${d ? ', fino a oggi' : ''}` };
}
const avgName = n => `media dei ${n} mesi prima`;
const near = (v, r) => Math.abs(v - r) < Math.max(100, r * .03);
const delta = (v, r, inc) => near(v, r) ? '' : `<em class="dl ${(v > r) === !!inc ? 'good' : 'bad'}">${ic(v > r ? 'arrow-up' : 'arrow-down')}${eur0(Math.abs(v - r))}</em>`;
const vs = (v, r, txt, inc) => r == null ? '' : `<p class="vs"><i class="rk"></i>${cap(txt)} ${eur(r)}${near(v, r) ? ', in linea' : ''} ${delta(v, r, inc)}</p>`;
const says = (v, r, tail) => near(v, r) ? (tail === 'del solito' ? 'In linea con il solito' : `Come ${tail.replace('del ', 'nel ')}`) : `${eur0(Math.abs(v - r))} in ${v > r ? 'più' : 'meno'} ${tail}`;
const cardGap = () => { const u = L.cardUntil(st), p = ui.year ? now.slice(0, 7) : ui.ym; return u && (!ui.year || ui.ym.slice(0, 4) === now.slice(0, 4)) && p > u.slice(0, 7) && p <= now.slice(0, 7) ? `<p class="inf">${ic('credit-card')}<span>Le spese con carta di ${monthName(p)} arrivano con il prossimo estratto: per ora il ${ui.year ? 'totale' : 'mese'} sembra più basso.</span></p>` : ''; };

function home() {
  if (!st.mv.length) return `${top('Mon€yPo$')}<section class="display empty"><h1>Vediamo dove vanno i soldi</h1><p>Carica l’estratto conto della tua banca: l’app riconosce i movimenti, li ordina e li confronta nel tempo.</p></section>
    <section class="body stackb"><button class="btn main" data-act="import">${ic('file-up')}Carica estratto conto</button>
    <button class="btn" data-act="demo">Prova con dati di esempio</button>
    <p class="hint">CSV, Excel o PDF. Il file viene letto qui sul telefono e non viene inviato a nessuno.</p></section>`;
  const t = L.totals(st, period()), u = refOf(), f = ui.flow, v = t[f], pend = L.pendingCard(st), avg = L.usual(st, ui.year ? ui.ym.slice(0, 4) + '-01' : ui.ym);
  const tile = (k, n) => `<button data-act="flow" data-id="${k}" aria-pressed="${f === k}"><span>${n}</span><strong>${eur(t[k])}</strong></button>`;
  return `${top('Mon€yPo$')}<section class="display">${when(spanSeg())}
    <div class="duo" role="group">${tile('out', 'Uscite')}${tile('in', 'Entrate')}</div>${u ? vs(v, u[f], u.txt, IN()) : ''}
    <dl class="two2"><div><dt>Differenza</dt><dd>${eur(t.in - t.out, 1)}</dd></div><div><dt>Saldo in banca</dt><dd>${eur(L.balance(st))}</dd></div></dl>
    ${pend ? `<p class="pend">${eur(pend)} di spese con carta non ancora addebitate: entreranno nel saldo con l’addebito.</p>` : ''}</section>
  <section class="body">
    ${st.demo ? `<div class="note">${ic('triangle-alert')}<p>Stai vedendo dati di esempio.</p><button class="lnk" data-act="wipe-demo">Svuota e inizia</button></div>` : ''}
    ${todoCard()}${cardGap()}${fixedCard()}
    ${ui.year || IN() ? '' : `<article><h2>${paceTitle(v, u)}</h2>${chart('pace', pace, 220)}</article>`}
    <article><h2>${IN() ? 'Da dove vengono i soldi' : 'Dove vanno i soldi'}</h2><div class="lseg">${seg('by', [['cat', 'Categorie'], ['tag', 'Tag']], ui.by)}</div>${ui.by === 'tag' ? tagRows(t, u) : catRows(t, u)}</article>
    <article><h2>${IN() ? 'Entrate' : 'Uscite'}, ${ui.year ? `mesi del ${ui.ym.slice(0, 4)}` : 'ultimi 12 mesi'}</h2>${chart('m12', el => { const s = new Map(L.series(st, () => true, f).map(x => [x.ym, x.v])); bars(el, { data: span12().map(ym => ({ ym, v: s.get(ym) || 0 })), ref: avg?.[f], months: avg?.months, inc: IN(), sel: ui.year ? '' : ui.ym }); }, 200)}</article>
    <article><h2>Entrate e uscite a confronto</h2><p class="keys"><span class="k in"></span>Entrate <span class="k out"></span>Uscite ${avg ? `<span class="rk"></span>${cap(avgName(avg.months))}` : ''}</p>${chart('flow', el => flow(el, avg), 190)}${flowTable()}</article>
  </section>`;
}
const span12 = () => ui.year ? Array.from({ length: 12 }, (_, i) => `${ui.ym.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`) : Array.from({ length: 12 }, (_, i) => shiftYm(ui.ym, i - 11));
const paceTitle = (v, u) => !u ? 'Spesa giorno per giorno' : says(v, u.out, 'del solito') + (dayCut(ui.ym) && !near(v, u.out) ? ' a questo punto' : '');
function todoCard() {
  const g = L.groups(st); if (!g.length) return '';
  return `<button class="todo" data-act="todo">${ic('tags')}<span><b>${plural(g.reduce((s, x) => s + x.n, 0), 'movimento da associare', 'movimenti da associare')}</b><small>${plural(g.length, 'descrizione', 'descrizioni')}, le più frequenti per prime</small></span>${ic('chevron-right')}</button>`;
}
// Righe a barre con la tacca di "di solito". items: [{id,name,icon,v,ref,act}]
function rowBars(items, total, u, inc) { // u.quiet: solo la tacca, senza testo
  if (!items.length) return `<p class="hint">Niente in questo periodo.</p>`;
  const max = Math.max(1, ...items.map(x => Math.max(x.v, x.ref || 0))), has = items.some(x => x.ref != null);
  return `<ul class="bars ${inc ? 'inc' : ''}">${items.map(x => `<li><${x.act ? `button data-act="${x.act}" data-id="${esc(x.id)}"` : 'div'}><span class="ci">${x.icon ? ic(x.icon) : ''}</span><span class="n">${esc(x.name)}</span><span class="v">${eur(x.v)}</span><span class="pc">${total > 0 ? Math.max(0, Math.round(x.v / total * 100)) + '%' : ''}</span>
    <span class="tr ${x.grey ? 'no' : ''}"><i style="width:${x.v > 0 ? Math.max(1, x.v / max * 100) : 0}%"></i>${x.ref > 0 ? `<em style="left:${x.ref / max * 100}%"></em>` : ''}</span>${x.ref != null && !u.quiet ? `<span class="us">${x.ref > 0 ? `${u.row} ${eur0(x.ref)}` : u.none} ${delta(x.v, x.ref, inc)}</span>` : ''}</${x.act ? 'button' : 'div'}></li>`).join('')}</ul>${has ? `<p class="hint keyl"><i class="rk"></i>${u.key}.</p>` : ''}`;
}
const merge = (a, b, min = 500) => [...new Set([...Object.keys(a), ...Object.keys(b || {}).filter(k => b[k] >= min)])].map(k => ({ k, v: a[k] || 0, ref: b ? b[k] || 0 : null })).sort((x, y) => y.v - x.v || y.ref - x.ref);
const catRows = (t, u, f = ui.flow) => { const k = f === 'in' ? 'inBy' : 'by'; return rowBars(merge(t[k], u?.[k]).map(x => ({ ...x, id: x.k, name: cat(x.k).name, icon: cat(x.k).icon, act: x.k === L.TODO ? 'todo' : 'cat' })), t[f], u, f === 'in'); };
function tagRows(t, u) {
  const k = IN() ? 'tagIn' : 'tag', no = IN() ? t.untaggedIn : t.untagged, l = merge(t[k], u?.[k]).map(x => ({ ...x, id: x.k, name: x.k, icon: 'tag', act: 'tag' }));
  if (!l.length) return '<p class="hint">Nessun movimento con tag in questo periodo.</p>';
  if (no > 0) l.push({ name: 'Senza tag', icon: 'circle-ellipsis', v: no, ref: null, grey: 1 });
  return rowBars(l, t[ui.flow], u, IN()) + '<p class="hint">Un movimento può avere più tag, quindi la somma può non coincidere con il totale.</p>';
}
const flowMonths = () => ui.year ? span12() : span12().slice(-6);
const flowTable = () => `<details><summary>${ic('table')}Vedi i numeri</summary><table><thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Differenza</th></tr></thead><tbody>${span12().map(m => { const t = L.totals(st, m); return `<tr><td>${cap(monthName(m).slice(0, 3))} ${m.slice(2, 4)}</td><td>${eur0(t.in)}</td><td>${eur0(t.out)}</td><td>${eur0(t.in - t.out)}</td></tr>`; }).join('')}</tbody></table></details>`;

// ---------- dettaglio: categoria, tag o negozio, con storico e movimenti ----------
function what(d) {
  if (!d) return null;
  if (d.type === 'cat') { const c = st.cats.find(c => c.id === d.id); if (!c) return null; const side = c.kind === 'both' ? ui.flow : c.kind; return { name: c.name, icon: c.icon, side, f: m => m.cat === d.id && (c.kind !== 'both' || (side === 'out') === (m.amt < 0)), edit: L.isFixed(c.id) ? '' : 'catedit' }; }
  if (d.type === 'tag') { if (!L.tagList(st).some(x => x.t === d.id)) return null; const f = m => !!m.tags?.includes(d.id), t = L.totals(st, '', f); return { name: d.id, icon: 'tag', side: t.out >= t.in ? 'out' : 'in', f, edit: 'tagedit' }; }
  const k = d.id.slice(1), side = d.id[0] === '-' ? 'out' : 'in', base = m => !m.card && L.groupKey(m).slice(1) === k && (side === 'out' || m.amt > 0), up = d.in ? what(d.in) : null, f = up ? m => base(m) && up.f(m) : base, l = st.mv.filter(f).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  return l ? { name: l.desc || 'Senza descrizione', icon: cat(l.cat).icon, side, f, edit: 'shopedit', up, more: up ? st.mv.filter(m => base(m) && !up.f(m)).length : 0 } : null;
}
function detail() {
  const w = what(ui.d); if (!w) return `${top('Dettaglio')}<section class="body"><p class="hint">Questa voce non c’è più.</p></section>`;
  const all = ui.span === 'a', inc = w.side === 'in', p = all ? '' : period(), t = L.totals(st, p, w.f), v = t[w.side], u = all ? null : refOf(w.f), s = L.series(st, w.f, w.side), S = new Map(s.map(x => [x.ym, x])), end = all || ui.year ? (s.at(-1)?.ym || now.slice(0, 7)) : ui.ym;
  const inP = m => m.date.startsWith(p) && w.f(m), mv = st.mv.filter(inP).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0), avg = L.usual(st, all ? end : ui.year ? ui.ym.slice(0, 4) + '-01' : ui.ym, null, w.f);
  const H = !ui.hist ? s : Array.from({ length: +ui.hist }, (_, i) => { const ym = shiftYm(end, i + 1 - ui.hist); return S.get(ym) || { ym, v: 0, n: 0 }; });
  const sh = ui.d.type === 'shop' ? [] : L.shops(st, inP, w.side), ref = !all && !ui.year ? L.refMonths(st, ui.ym) : [], rs = new Set(ref), d = dayCut(ui.ym), shR = ref.length ? new Map(L.shops(st, m => rs.has(m.date.slice(0, 7)) && (!d || +m.date.slice(8) <= d) && w.f(m), w.side).map(x => [x.k, x.v / ref.length])) : null;
  const L12 = Array.from({ length: 12 }, (_, i) => S.get(shiftYm(end, i - 11)) || { ym: shiftYm(end, i - 11), v: 0, n: 0 }), nAvg = avg?.n, tick = avg?.n ? avg[w.side] / avg.n : null, cntP = all || ui.year ? mv.length : (S.get(ui.ym)?.n || 0);
  const span = seg('span', ui.d.type === 'tag' ? [['m', 'Mese'], ['y', 'Anno'], ['a', 'Sempre']] : [['m', 'Mese'], ['y', 'Anno'], ['a', 'Tutto']], all ? 'a' : ui.year ? 'y' : 'm');
  const fd = x => `${shortDate(x)} ${x.slice(0, 4)}`;
  return `${top(esc(w.name), w.edit ? `<button class="sq" data-act="${w.edit}" aria-label="Modifica">${ic('pencil')}</button>` : '')}
  <section class="display">${span}${all ? '' : when()}${w.up ? `<p class="scope">${ic(w.up.icon)}<span>Solo in <b>${esc(w.up.name)}</b></span>${w.more ? `<button class="lnk" data-act="unscope">Vedi ovunque (+${w.more})</button>` : ''}</p>` : ''}<div class="big"><span>${inc ? 'Incassato' : v < 0 ? 'Rimborsi, al netto della spesa' : 'Speso'}${all ? ' in tutto' : ''}</span><strong>${eur(v < 0 ? -v : v)}</strong></div>${u ? vs(v, u[w.side], u.txt, inc) : ''}
    ${all && mv.length ? `<p class="vs">${mv[0].date === mv.at(-1).date ? fd(mv[0].date) : `Dal ${fd(mv.at(-1).date)} al ${fd(mv[0].date)}`}</p>` : ''}${mv.length ? `<button class="lnk jump" data-act="jump">Vai ai movimenti (${mv.length})</button>` : ''}</section>
  <section class="body">
    <article><h2>Mese per mese</h2><div class="lseg">${seg('hist', [[12, '12 mesi'], [24, '24 mesi'], [0, 'Tutti']], ui.hist)}</div>${chart('hist', el => bars(el, { data: H, inc, sel: all || ui.year ? '' : ui.ym, ...(+ui.hist === 12 ? { ref: avg?.[w.side], months: avg?.months } : { curve: H.map(x => L.usual(st, x.ym, null, w.f)?.[w.side] ?? null) }) }), 210)}</article>
    ${yearsArt(s, inc, end)}
    ${ui.d.type === 'tag' ? `<article><h2>In quali categorie</h2>${catRows(t, null, w.side)}</article>` : ''}
    ${sh.length > 1 ? `<article><h2>${inc ? 'Da chi' : 'Negozi e servizi'}</h2>${rowBars(sh.slice(0, ui.more ? 60 : 8).map(x => ({ id: x.k, name: x.name, icon: ui.d.type === 'cat' ? w.icon : 'shopping-bag', v: x.v, ref: shR ? shR.get(x.k) || 0 : null, act: 'shop' })), v, u, inc)}${sh.length > 8 && !ui.more ? `<button class="btn" data-act="moreshops">Mostra tutti (${Math.min(60, sh.length)})</button>` : ''}</article>` : ''}
    ${s.some(x => x.n) ? `<article><h2>${inc ? 'Più volte o più soldi?' : 'Più spesso o più caro?'}</h2><div class="mini2"><div><p><b>${all || ui.year ? cntP : plural(cntP, 'volta', 'volte')}</b>${u?.n && !all && !ui.year ? ` <small>${u.txt} ${u.n.toLocaleString('it-IT', { maximumFractionDigits: 1 })}</small>` : ' <small>movimenti</small>'}</p>${chart('cnt', el => bars(el, { data: L12.map(x => ({ ym: x.ym, v: x.n })), ref: nAvg, inc, count: 1, sel: all || ui.year ? '' : ui.ym }), 120)}</div><div><p><b>${cntP ? eur(Math.round((all || ui.year ? v : S.get(ui.ym)?.v || 0) / cntP)) : '0 €'}</b> <small>in media${tick && !all && !ui.year ? `, di solito ${eur(Math.round(tick))}` : ''}</small></p>${chart('tick', el => bars(el, { data: L12.map(x => ({ ym: x.ym, v: x.n ? Math.round(x.v / x.n) : 0 })), ref: tick, inc, mini: 1, sel: all || ui.year ? '' : ui.ym }), 120)}</div></div></article>` : ''}
    <article id="mvs"><h2>Movimenti</h2>${mv.length ? `<ul class="rows">${mv.slice(0, ui.limit).map(m => mvRow(m)).join('')}</ul>${mv.length > ui.limit ? `<button class="btn" data-act="moretag">Mostra altri ${Math.min(80, mv.length - ui.limit)}</button>` : ''}` : `<p class="hint">Nessun movimento in questo periodo.</p>`}</article></section>`;
}
// Quest'anno contro l'anno scorso e la media degli anni prima, cumulati mese per mese
function yearsArt(s, inc, end) {
  const y = end.slice(0, 4), by = {}; for (const x of s) (by[x.ym.slice(0, 4)] ||= Array(12).fill(0))[+x.ym.slice(5) - 1] = x.v;
  const full = new Set(L.fullMonths(st)), whole = z => Array.from({ length: 12 }, (_, i) => `${z}-${String(i + 1).padStart(2, '0')}`).every(m => full.has(m)), cum = a => { let t = 0; return a.map(v => (t += v)); };
  const last = y === now.slice(0, 4) ? +now.slice(5, 7) : 12, prev = String(y - 1), old = Object.keys(by).filter(z => z < y && whole(z)); if (!by[y] || !by[prev] || !by[prev].some(v => v > 0)) return '';
  const a = cum(by[y]).slice(0, last), b = cum(by[prev]), avg = old.length > 1 ? cum(Array.from({ length: 12 }, (_, i) => Math.round(old.reduce((t, z) => t + by[z][i], 0) / old.length))) : null;
  const D = a[last - 1] - b[last - 1];
  return `<article><h2>${whole(prev) ? (near(a[last - 1], b[last - 1]) ? `${y} in linea con il ${prev}` : `${y}: ${eur0(Math.abs(D))} in ${D > 0 ? 'più' : 'meno'} del ${prev}`) : `${y} e ${prev}`}</h2>${chart('years', el => lines(el, { n: 12, inc, keys: [['cur', y], ['old', prev], ...(avg ? [['ref', `Media ${old.length} anni`]] : [])], cur: a, old: b, ref: avg, tick: [0, 3, 6, 9, 11], lab: i => MESI[i].slice(0, 3), head: i => cap(MESI[i]) }), 230)}</article>`;
}
const mvRow = (m, eff = L.effective(st)) => {
  const c = cat(m.cat), a = eff(m), on = ui.sel?.has(m.id), dim = c.neutral || (m.card && !a), day = ui.tab === 'list' ? '' : `${shortDate(m.date)} ${m.date.slice(0, 4)}, `;
  const info = m.card ? (a ? `Carta, restano ${eur(-a)} da dettagliare` : 'Addebito carta, già dettagliato') : `${esc(c.name)}${c.neutral ? ', non conteggiato' : ''}${m.amt > 0 && c.kind === 'out' ? ', rimborso' : ''}`;
  return `<li><button class="row" data-act="${ui.sel ? 'pick' : 'edit'}" data-id="${esc(m.id)}" ${ui.sel ? `aria-pressed="${!!on}"` : ''}><span class="ci ${on ? 'on' : ''}">${ic(on ? 'check' : m.card ? 'credit-card' : c.icon)}</span><span class="t"><b>${esc(m.desc || c.name)}</b><small>${day}${info}</small>${m.tags ? `<span class="tg">${m.tags.map(t => `<i>${esc(t)}</i>`).join('')}</span>` : ''}</span><span class="a ${dim ? 'dim' : m.amt > 0 ? 'pos' : ''}">${eur(m.amt, 1)}</span></button></li>`;
};

function filtered() {
  const q = L.norm(ui.q.trim()), p = period(), range = ui.from || ui.to;
  return st.mv.filter(m => (!q || L.norm(m.desc + ' ' + (m.raw || '') + ' ' + cat(m.cat).name + ' ' + (m.tags || []).join(' ')).includes(q) || eur(Math.abs(m.amt)).includes(q))
    && (range ? (!ui.from || m.date >= ui.from) && (!ui.to || m.date <= ui.to) : q || m.date.startsWith(p))
    && (!ui.tag || (ui.tag === '-' ? !m.tags : m.tags?.includes(ui.tag)))
    && (!ui.cat || m.cat === ui.cat) && (!ui.kind || (ui.kind === 'out' ? m.amt < 0 : m.amt >= 0)))
    .sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1);
}
function listBody() {
  const f = filtered(), skip = L.neutralSet(st), eff = L.effective(st), sum = f.reduce((s, m) => skip.has(m.cat) ? s : s + eff(m), 0);
  if (!f.length) return `<p class="hint pad">${ui.q || ui.cat || ui.kind || ui.tag || ui.from || ui.to ? 'Nessun movimento corrisponde ai filtri.' : 'Nessun movimento in questo periodo. Carica un estratto conto per aggiungerli.'}</p>`;
  let h = `<p class="sum"><span>${plural(f.length, 'movimento', 'movimenti')}${ui.q && !ui.from && !ui.to ? ' in tutto l’archivio' : ''}</span><b>${eur(sum, 1)}</b></p>`, day = '';
  for (const m of f.slice(0, ui.limit)) {
    if (m.date !== day) { h += `${day ? '</ul>' : ''}${ui.sel ? `<button class="h3" data-act="selday" data-id="${m.date}">${dayName(m.date)}<span>Seleziona giorno</span></button>` : `<h3>${dayName(m.date)}</h3>`}<ul class="rows">`; day = m.date; }
    h += mvRow(m, eff);
  }
  return h + '</ul>' + (f.length > ui.limit ? `<button class="btn" data-act="morelist">Mostra altri ${Math.min(80, f.length - ui.limit)}</button>` : '');
}
const list = () => { const tags = L.tagList(st); return `${ui.sel ? `<header class="top"><div class="bar"><button class="sq" data-act="selend" aria-label="Annulla selezione">${ic('x')}</button><h1 id="sn">${ui.sel.size ? plural(ui.sel.size, 'selezionato', 'selezionati') : 'Seleziona movimenti'}</h1><button class="lnk" data-act="selall">Tutti</button></div></header>` : `${top('Movimenti')}<section class="display slim">${when(spanSeg())}</section>`}<section class="body">
  <div class="tools"><label class="search">${ic('search')}<input id="q" type="search" placeholder="Cerca in tutti i movimenti" value="${esc(ui.q)}" autocomplete="off" aria-label="Cerca"></label></div>
  <div class="tools"><select id="fk" aria-label="Tipo"><option value="">Tutto</option><option value="out" ${ui.kind === 'out' ? 'selected' : ''}>Uscite</option><option value="in" ${ui.kind === 'in' ? 'selected' : ''}>Entrate</option></select>
  <select id="fc" aria-label="Categoria"><option value="">Categorie</option>${st.cats.map(c => `<option value="${esc(c.id)}" ${ui.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
  ${tags.length ? `<select id="ft" aria-label="Tag"><option value="">Tag</option><option value="-" ${ui.tag === '-' ? 'selected' : ''}>Senza tag</option>${tags.map(x => `<option ${ui.tag === x.t ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</select>` : ''}</div>
  ${ui.dates ? `<div class="two f dt"><label>Dal<input type="date" id="fa" value="${ui.from}"></label><label>Al<input type="date" id="fb" value="${ui.to}"></label></div>` : ''}
  <div class="links">${ui.sel ? '' : `<button class="lnk" data-act="selstart">Seleziona più movimenti</button>`}<button class="lnk" data-act="dates">${ui.dates ? 'Togli le date' : 'Filtra per date'}</button></div>
  <div id="lb">${listBody()}</div></section>${ui.sel ? `<div class="selbar"><button class="btn" data-act="selcat">${ic('tags')}Categoria</button><button class="btn main" data-act="seltag">${ic('tag')}Tag</button></div>` : ''}`; };

// ---------- da associare ----------
function todo() {
  const g = L.groups(st).sort((a, b) => ui.sort === 'n' ? b.n - a.n || a.sum - b.sum : Math.abs(b.sum) - Math.abs(a.sum)), cov = L.coverage(st), back = top('Da associare');
  if (!g.length) return `${back}<section class="body stackb"><h2>Tutto associato</h2><p class="hint">I prossimi movimenti che l’app non riconosce compariranno qui.</p><button class="btn main" data-act="tab" data-id="home">Vai al riepilogo</button></section>`;
  return `${back}<section class="display"><div class="cov"><p><b>${Math.floor(cov * 100)}%</b> della spesa ha già una categoria</p><span><i style="width:${cov * 100}%"></i></span></div>${seg('sort', [['n', 'Più frequenti'], ['v', 'Più pesanti']], ui.sort)}</section>
  <section class="body"><p class="hint">Tocca una voce e scegli la categoria: vale per tutti i suoi movimenti. Se la proposta è giusta, basta toccarla.</p>
  <ul class="grp">${g.slice(0, ui.todoLimit).map(x => `<li><button class="row" data-act="group" data-id="${esc(x.k)}"><span class="t"><b>${esc(x.name)}</b><small>${plural(x.n, 'movimento', 'movimenti')}${x.vague ? ', possono essere spese diverse' : `, ultimo ${shortDate(x.last)} ${x.last.slice(0, 4)}`}</small></span><span class="a ${x.sum > 0 ? 'pos' : ''}">${eur(x.sum, 1)}</span></button>${x.hint ? `<button class="hintb" data-act="accept" data-id="${esc(x.k)}">${ic(cat(x.hint).icon)}<span>${x.k[0] === '+' && cat(x.hint).kind === 'out' ? 'Rimborso di ' : ''}${esc(cat(x.hint).name)}?</span>${ic('check')}</button>` : ''}</li>`).join('')}</ul>
  ${g.length > ui.todoLimit ? `<button class="btn" data-act="moretodo">Mostra altre ${Math.min(40, g.length - ui.todoLimit)} di ${g.length - ui.todoLimit}</button>` : ''}</section>`;
}
function acceptHint(k) {
  const x = L.groups(st).find(g => g.k === k); if (!x?.hint) return;
  snap(); L.assign(st, x.ids, { cat: x.hint, remember: true, key: k }); commit(`${plural(x.n, 'movimento', 'movimenti')} in ${cat(x.hint).name}`, true);
}
// Scheda di un gruppo. all = tutti i movimenti della stessa controparte, anche già associati.
function groupSheet(k, all, only, from) {
  const x = L.groups(st, m => L.groupKey(m) === k && !m.card && (all || m.cat === L.TODO) && (!only || only(m)))[0]; if (!x) return;
  const mv = st.mv.filter(m => x.ids.includes(m.id)).sort((a, b) => a.date < b.date ? 1 : -1), off = new Set(from ? mv.filter(m => m.cat !== from && m.cat !== L.TODO).map(m => m.id) : []), others = off.size, eff = L.effective(st), many = mv.length > 1; let tags = [], open = x.vague && many, shown = 60, rem = !x.vague;
  const d = sheet(x.name, '<div id="g" class="stackb"></div>', 'full'), box = $('#g', d);
  const paint = () => {
    const on = mv.filter(m => !off.has(m.id)), sc = $('.in', d).scrollTop;
    box.innerHTML = `<p class="lead"><b>${plural(on.length, 'movimento', 'movimenti')}, ${eur(on.reduce((s, m) => s + eff(m), 0), 1)}</b></p>
      ${x.vague && many ? `<div class="note">${ic('triangle-alert')}<p>Questa descrizione può coprire spese diverse. Togli la spunta a quelle che non c’entrano.</p></div>` : ''}
      ${others ? `<p class="hint">${plural(others, 'movimento simile è già in un’altra categoria e resta escluso', 'movimenti simili sono già in altre categorie e restano esclusi')}. Se serve, puoi spuntarli qui sotto.</p>` : ''}
      <details ${open ? 'open' : ''}><summary>${ic('list')}Controlla i movimenti</summary><ul class="imp chk">${mv.slice(0, shown).map(m => `<li class="${off.has(m.id) ? 'off' : ''}"><input type="checkbox" data-m="${esc(m.id)}" ${off.has(m.id) ? '' : 'checked'} aria-label="Includi"><div><b>${shortDate(m.date)} ${m.date.slice(0, 4)}${all ? `, ${esc(cat(m.cat).name)}` : ''}</b><small class="full">${esc(m.raw || m.desc)}</small></div><span class="a ${m.amt > 0 ? 'pos' : ''}">${eur(m.amt, 1)}</span></li>`).join('')}</ul>${mv.length > shown ? '<button class="btn" id="mm">Mostra tutti</button>' : ''}</details>
      <button class="btn tagb" id="tb">${ic('tag')}${tags.length ? esc(tags.join(', ')) : 'Aggiungi tag (facoltativo)'}</button>
      ${k[1] === '~' ? '' : `<label class="sw"><input type="checkbox" id="rem" ${rem ? 'checked' : ''}><span>Fai lo stesso con i prossimi estratti conto</span></label>`}
      <h3>Scegli la categoria</h3>${catGrid(x.k[0] === '-', { cur: all && on.length && on.every(m => m.cat === on[0].cat) ? on[0].cat : '', sug: all ? '' : x.hint, off: !on.length })}
      ${tags.length ? `<button class="btn main stick" id="ot" ${on.length ? '' : 'disabled'}>Applica solo i tag</button>` : ''}`;
    $('.in', d).scrollTop = sc;
  };
  const apply = c => { const ids = mv.filter(m => !off.has(m.id)).map(m => m.id); snap(); L.assign(st, ids, { cat: c, tags, remember: rem, key: k }); d.close(); commit(c ? `${plural(ids.length, 'movimento', 'movimenti')} in ${cat(c).name}` : `Tag aggiunti a ${plural(ids.length, 'movimento', 'movimenti')}`, true); };
  paint();
  box.addEventListener('toggle', e => { open = e.target.open; }, true);
  box.addEventListener('change', e => { if (e.target.dataset.m) { off[e.target.checked ? 'delete' : 'add'](e.target.dataset.m); paint(); } if (e.target.id === 'rem') rem = e.target.checked; });
  box.addEventListener('click', e => {
    const c = e.target.closest('[data-c]'); if (c) return apply(c.dataset.c);
    if (e.target.closest('#ot')) apply(null); if (e.target.closest('#mm')) { shown = 1e9; paint(); }
    if (e.target.closest('#tb')) tagPicker(tags, t => { tags = t; paint(); });
  });
}

// ---------- tag ----------
function tagPicker(cur, done) {
  let sel = [...cur]; const d = sheet('Tag', '<div id="tp" class="stackb"></div>'), box = $('#tp', d);
  const add = v => { const t = L.cleanTag(v); if (t) sel = L.addTags(sel, [L.tagList(st).find(x => L.norm(x.t) === L.norm(t))?.t || t]); };
  const paint = () => { const l = L.addTags(sel, L.tagList(st).map(x => x.t));
    box.innerHTML = `<div class="tools"><input id="nt" placeholder="Nuovo tag, es. Sicilia 2026" maxlength="30" autocomplete="off" enterkeyhint="done" aria-label="Nuovo tag"><button class="btn tight" id="na">Aggiungi</button></div>${l.length ? `<div class="wrap">${l.map(t => `<button data-t="${esc(t)}" aria-pressed="${sel.includes(t)}">${ic(sel.includes(t) ? 'check' : 'tag')}<span>${esc(t)}</span></button>`).join('')}</div>` : '<p class="hint">Un tag raccoglie spese di categorie diverse: un viaggio, l’auto, una festa.</p>'}<button class="btn main stick" id="td">Fatto</button>`; };
  paint();
  const take = () => { add($('#nt', d).value); paint(); };
  box.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) { const v = t.dataset.t, w = $('#nt', d).value; sel = sel.includes(v) ? sel.filter(x => x !== v) : [...sel, v]; paint(); $('#nt', d).value = w; } if (e.target.closest('#na')) take(); if (e.target.closest('#td')) { add($('#nt', d).value); d.close(); done(sel); } });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nt') { e.preventDefault(); take(); $('#nt', d).focus(); } });
}
function tagEdit(t) {
  const d = sheet('Modifica tag', `<label class="lab">Nome<input id="tn" value="${esc(t)}" maxlength="30" autocomplete="off"></label><div class="two"><button class="btn danger" id="del">Elimina</button><button class="btn main" id="ok">Salva</button></div>`, 'small');
  $('#ok', d).onclick = () => { const n = L.cleanTag($('#tn', d).value); if (!n) return toast('Scrivi un nome per il tag.'); snap(); L.renameTag(st, t, n); if (ui.d?.id === t) ui.d = { type: 'tag', id: L.tagList(st).find(x => L.norm(x.t) === L.norm(n))?.t || n }; if (ui.tag === t) ui.tag = ''; d.close(); commit('Tag salvato', true); };
  $('#del', d).onclick = () => { snap(); L.renameTag(st, t, ''); if (ui.tag === t) ui.tag = ''; if (ui.tab === 'detail') Object.assign(ui, { tab: 'home', d: null }); d.close(); commit('Tag eliminato, i movimenti restano', true); };
}
function tagsSheet() {
  const d = sheet('Tag', '<div id="ts" class="stackb"></div>'), box = $('#ts', d);
  const paint = () => { const l = L.tagList(st); box.innerHTML = `<div class="tools"><input id="nt2" placeholder="Nuovo tag, es. Sicilia 2026" maxlength="30" autocomplete="off" enterkeyhint="done" aria-label="Nuovo tag"><button class="btn tight" id="na2">Aggiungi</button></div>${l.length ? `<ul class="rows">${l.map(x => `<li><button class="row" data-g="${esc(x.t)}"><span class="ci">${ic('tag')}</span><span class="t"><b>${esc(x.t)}</b><small>${x.n ? plural(x.n, 'movimento', 'movimenti') : 'Ancora nessun movimento'}</small></span>${ic('chevron-right')}</button></li>`).join('')}</ul>` : '<p class="hint">Un tag raccoglie spese di categorie diverse: un viaggio, l’auto, una festa.</p>'}`; };
  const take = () => { const t = L.cleanTag($('#nt2', d).value); if (!t) return toast('Scrivi un nome per il tag.'); if (L.tagList(st).some(x => L.norm(x.t) === L.norm(t))) return toast('Questo tag c’è già.'); snap(); st.tags = L.addTags(st.tags, [t]); commit('Tag creato', true); paint(); };
  paint();
  d.addEventListener('click', e => { const g = e.target.closest('[data-g]'); if (e.target.closest('#na2')) take(); if (g) { d.close(); openDetail('tag', g.dataset.g); } });
  d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nt2') { e.preventDefault(); take(); } });
}
function catPick(ids) {
  const neg = st.mv.filter(m => ids.has(m.id)).every(m => m.amt > 0) ? false : true, d = sheet(`Categoria per ${plural(ids.size, 'movimento', 'movimenti')}`, catGrid(neg));
  d.addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (c) { snap(); L.assign(st, [...ids], { cat: c.dataset.c }); endSel(); d.close(); commit(`${plural(ids.size, 'movimento', 'movimenti')} in ${cat(c.dataset.c).name}`, true); } });
}
// ---------- estratti della carta ----------
function cardsSheet() {
  const d = sheet('Carta di credito', '<div id="cs" class="stackb"></div>'), box = $('#cs', d), long = x => `${shortDate(x)} ${x.slice(0, 4)}`;
  const paint = () => { const l = st.stm.slice().sort((a, b) => (a.due || a.last) < (b.due || b.last) ? 1 : -1), eff = L.effective(st);
    box.innerHTML = `<p class="hint">Le spese della carta si vedono subito nelle analisi, ma entrano nel saldo in banca solo con l’addebito mensile. Nulla conta due volte.</p><button class="btn main" data-act="import">${ic('file-up')}Carica estratti</button><ul class="rows">${l.map(s => { const deb = L.debitOf(st, s.id), left = deb ? -eff(deb) : 0; return `<li class="row"><span class="ci">${ic('credit-card')}</span><span class="t"><b>${s.due ? 'Addebito del ' + long(s.due) : 'Fino al ' + long(s.last)}</b><small>${deb ? (left ? `Abbinato, ${eur(left)} non dettagliati` : 'Abbinato all’addebito in banca') : 'Addebito in banca non ancora caricato'}</small></span><span class="a">${eur(s.total)}</span><button class="sq" data-x="${esc(s.id)}" aria-label="Rimuovi estratto">${ic('trash-2')}</button></li>`; }).join('')}</ul>`; };
  paint(); box.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) confirmBox('Rimuovere questo estratto?', 'Le sue spese vengono tolte e l’addebito in banca torna a contare per intero.', 'Rimuovi', () => { snap(); L.removeStatement(st, x.dataset.x); commit('Estratto rimosso', true); paint(); }); });
}

function budget() {
  const ym = ui.ym, t = L.totals(st, ym), ids = Object.keys(st.budgets), cur = ym === now.slice(0, 7), n = L.daysIn(+ym.slice(0, 4), +ym.slice(5)), pace = cur ? +now.slice(8) / n : null;
  const tot = ids.reduce((s, k) => s + st.budgets[k], 0), sp = ids.reduce((s, k) => s + (t.by[k] || 0), 0), left = tot - sp;
  const y = ui.year; ui.year = false; const bar = when(), us = L.usual(st, ym); ui.year = y;
  if (!ids.length) return `${top('Budget')}<section class="display slim">${bar}</section><section class="body stackb"><h2>Nessun budget impostato</h2><p class="hint">Scegli quanto vuoi spendere al massimo ogni mese in una o più categorie: qui vedrai quanto ti resta.</p><button class="btn main" data-act="budgets">Imposta i budget</button></section>`;
  const row = k => {
    const b = st.budgets[k], v = t.by[k] || 0, r = v / b, over = v > b, warn = !over && (r >= .9 || (pace && r > pace + .15));
    return `<li><button data-act="cat" data-id="${esc(k)}"><span class="ci">${ic(cat(k).icon)}</span><span class="n">${esc(cat(k).name)}</span><span class="v">${eur0(v)} <small>di ${eur0(b)}</small></span>
      <span class="tr ${over ? 'over' : warn ? 'warn' : ''}"><i style="width:${Math.min(100, r * 100)}%"></i>${pace ? `<em style="left:${pace * 100}%"></em>` : ''}</span>
      <span class="s ${over ? 'over' : warn ? 'warn' : ''}">${over ? ic('triangle-alert') + `Superato di ${eur(v - b)}` : (warn ? ic('triangle-alert') : '') + `Restano ${eur(b - v)}${warn && r < .9 ? ', ma stai andando veloce' : ''}`}</span>${us ? `<span class="us"><i class="rk"></i>di solito spendi ${eur0(us.by[k] || 0)} al mese</span>` : ''}</button></li>`;
  };
  return `${top('Budget')}<section class="display">${bar}<div class="fig"><div class="big"><span>${left >= 0 ? (cur ? 'Puoi ancora spendere' : 'Rimasti nel budget') : 'Budget superato di'}</span><strong>${eur(Math.abs(left))}</strong></div>
    <dl><div><dt>Speso</dt><dd>${eur(sp)}</dd></div><div><dt>Budget</dt><dd>${eur(tot)}</dd></div>${cur && left > 0 ? `<div><dt>Al giorno</dt><dd>${eur(Math.floor(left / (n - +now.slice(8) + 1)))}</dd></div>` : ''}</dl></div></section>
    <section class="body"><ul class="bars bud">${ids.sort((a, b) => (t.by[b] || 0) / st.budgets[b] - (t.by[a] || 0) / st.budgets[a]).map(row).join('')}</ul>
    ${pace ? '<p class="hint">La tacca sulla barra segna a che punto del mese siamo.</p>' : ''}<button class="btn" data-act="budgets">Modifica i budget</button></section>`;
}

function more() {
  const it = (act, icon, t, s, x = '') => `<li><button class="row" data-act="${act}"><span class="ci">${ic(icon)}</span><span class="t"><b>${t}</b><small>${s}</small></span>${x}</button></li>`;
  return `${top('Altro')}<section class="body">
  <article><h2>Organizza</h2><ul class="rows">
  ${it('todo', 'tags', 'Da associare', (n => n ? plural(n, 'movimento senza categoria', 'movimenti senza categoria') : 'Tutto associato')(st.mv.filter(m => m.cat === L.TODO).length))}
  ${it('fixed', 'calendar-clock', 'Ricorrenti', 'Ricavate dal tuo storico, solo informative')}
  ${it('tagsheet', 'tag', 'Tag', plural(L.tagList(st).length, 'tag', 'tag'))}
  ${it('cards', 'credit-card', 'Carta di credito', st.stm.length ? plural(st.stm.length, 'estratto caricato', 'estratti caricati') : 'Dettaglia l’addebito mensile')}
  ${it('cats', 'tags', 'Categorie', `${st.cats.length} categorie`)}</ul></article>
  <article><h2>Dati</h2><ul class="rows">
  ${it('import', 'file-up', 'Carica estratto conto', 'CSV, Excel o PDF, anche più file insieme')}
  ${it('backup', 'download', 'Salva un backup', st.lastBackup ? `Ultimo: ${shortDate(st.lastBackup)} ${st.lastBackup.slice(0, 4)}` : 'Mai fatto: i dati sono solo su questo telefono')}
  ${it('restore', 'upload', 'Ripristina un backup', 'Sostituisce i dati attuali')}
  ${it('csv', 'table', 'Esporta per Excel', 'Tutti i movimenti in un file CSV')}</ul></article>
  <article><h2>Aspetto</h2><div class="lseg">${seg('theme', [['light', 'Chiaro'], ['dark', 'Scuro'], ['auto', 'Come il telefono']], st.theme)}</div></article>
  <article><h2>Impostazioni</h2><ul class="rows">
  ${it('opening', 'wallet', 'Saldo di partenza', 'Quanto avevi in banca prima del primo movimento', `<span class="a">${eur(st.opening)}</span>`)}
  ${it('wipe', 'trash-2', 'Cancella tutto', 'Riporta l’app a zero')}</ul></article>
  <p class="hint">Nessun account e nessun collegamento alla banca: tutto resta su questo telefono. Se cancelli l’app perdi i dati, quindi salva un backup ogni tanto.</p><p class="hint">Versione ${VERSION}</p></section>`;
}

// ---------- ricorrenti: previsione ricavata dallo storico, mai nei calcoli ----------
let RC = null; const rc = () => (RC ||= L.recurring(st));
const about = r => (r.sure ? '' : 'circa ') + eur(Math.abs(r.amt));
const expSum = (ex, ym, sg) => ex.filter(x => x.ym === ym && (sg < 0 ? x.r.amt < 0 : x.r.amt > 0)).reduce((t, x) => t + Math.abs(x.r.amt), 0);
function fixedCard() {
  const ex = L.expected(rc(), now), a = now.slice(0, 7), b = shiftYm(a, 1), v = expSum(ex, a, -1), w = expSum(ex, b, -1); if (!v && !w) return '';
  return `<button class="todo plain" data-act="fixed">${ic('calendar-clock')}<span><b>Spese fisse in arrivo</b><small>${v ? `${eur0(v)} entro fine ${monthName(a)}, ` : ''}${eur0(w)} a ${monthName(b)}</small></span>${ic('chevron-right')}</button>`;
}
function fixed() {
  const all = rc(), ex = L.expected(all, now), a = now.slice(0, 7), b = shiftYm(a, 1), live = all.filter(x => x.live && !x.hidden), hid = all.filter(x => x.hidden), out = live.filter(x => x.amt < 0), per = Math.round(out.reduce((t, x) => t - x.amt / x.p, 0)), u = L.usual(st, a), ups = live.filter(x => x.up && x.up.date > L.addMonths(now, -12));
  const row = x => `<li><button class="row" data-act="rec" data-id="${esc(x.r.id)}"><span class="ci">${ic(cat(x.r.cat).icon)}</span><span class="t"><b>${esc(x.r.name)}</b><small>${x.late ? `Attesa dal ${shortDate(x.date)}` : `Intorno al ${shortDate(x.date)}`}</small></span><span class="a ${x.r.amt > 0 ? 'pos' : ''}">${x.r.sure ? '' : '<small>circa </small>'}${eur(x.r.amt, 1)}</span></button></li>`;
  const month = ym => { const l = ex.filter(x => x.ym === ym); return `<article><h2>${ym === a ? `Resto di ${monthName(ym)}` : cap(monthName(ym))}</h2>${l.length ? `<ul class="rows">${l.map(row).join('')}</ul>` : `<p class="hint">Nessuna scadenza attesa.</p>`}</article>`; };
  return `${top('Ricorrenti')}<section class="display"><div class="duo still"><div><span>Resto di ${monthName(a)}</span><strong>${eur(expSum(ex, a, -1))}</strong></div><div><span>${cap(monthName(b))}</span><strong>${eur(expSum(ex, b, -1))}</strong></div></div>
    ${expSum(ex, b, 1) ? `<p class="vs">Entrate attese a ${monthName(b)}: <b>${eur(expSum(ex, b, 1))}</b></p>` : ''}<p class="pend">Previsione ricavata dal tuo storico. Non entra nel saldo né nelle analisi.</p></section>
  <section class="body">${live.length ? `${month(a)}${month(b)}
    ${per ? `<article><h2>Il fisso pesa ${eur0(per)} al mese</h2>${u ? `<div class="share"><i style="width:${Math.min(100, per / Math.max(1, u.out) * 100)}%"></i></div><p class="hint">È il ${Math.round(per / Math.max(1, u.out) * 100)}% di quanto spendi di solito in un mese (${eur0(u.out)}). In un anno fanno ${eur0(per * 12)}.</p>` : `<p class="hint">In un anno fanno ${eur0(per * 12)}.</p>`}</article>` : ''}
    ${ups.length ? `<article><h2>Prezzi cambiati nell’ultimo anno</h2>${upList(ups)}</article>` : ''}
    <article><h2>Tutte le ricorrenti</h2><ul class="rows">${live.map(x => `<li><button class="row" data-act="rec" data-id="${esc(x.id)}"><span class="ci">${ic(cat(x.cat).icon)}</span><span class="t"><b>${esc(x.name)}</b><small>${L.PERIODS[x.p]}, ${eur0(Math.abs(x.amt) * 12 / x.p)} l’anno</small></span><span class="a ${x.amt > 0 ? 'pos' : ''}">${x.sure ? '' : '<small>circa </small>'}${eur(x.amt, 1)}</span></button></li>`).join('')}</ul></article>` : '<p class="hint">Non ho ancora trovato spese che si ripetono con regolarità. Servono alcuni mesi di movimenti.</p>'}
    <button class="btn" data-act="addrec">${ic('plus')}Aggiungi una voce</button>
    ${hid.length ? `<details><summary>${ic('list')}Nascoste (${hid.length})</summary><ul class="rows">${hid.map(x => `<li><button class="row" data-act="rec" data-id="${esc(x.id)}"><span class="t"><b>${esc(x.name)}</b><small>${L.PERIODS[x.p]}</small></span><span class="a dim">${eur(x.amt, 1)}</span></button></li>`).join('')}</ul></details>` : ''}</section>`;
}
const upList = l => `<ul class="rows">${l.map(x => `<li><button class="row" data-act="rec" data-id="${esc(x.id)}"><span class="ci">${ic(cat(x.cat).icon)}</span><span class="t"><b>${esc(x.name)}</b><small>Da ${eur(x.up.from)} a ${eur(x.up.to)}, dal ${shortDate(x.up.date)} ${x.up.date.slice(0, 4)}</small></span>${delta(x.up.to, x.up.from, x.amt > 0) || ''}</button></li>`).join('')}</ul>`;
function recSheet(id) {
  const x = rc().find(q => q.id === id); if (!x) return;
  const set = new Set(x.ids), l = st.mv.filter(m => set.has(m.id)).sort((a, b) => a.date < b.date ? 1 : -1);
  const d = sheet(x.name, `<div class="mhead"><strong class="${x.amt > 0 ? 'pos' : ''}">${about(x)}</strong><span>${L.PERIODS[x.p]}, di solito intorno al giorno ${x.day}</span></div>
    ${x.sure ? '' : `<p class="hint">Importo variabile: ultimamente tra ${eur(x.min)} e ${eur(x.max)}.</p>`}<h3>Ultimi pagamenti</h3><ul class="rows">${l.slice(0, 6).map(m => `<li class="row"><span class="t"><b>${shortDate(m.date)} ${m.date.slice(0, 4)}</b></span><span class="a">${eur(m.amt, 1)}</span></li>`).join('')}</ul>
    ${x.forced ? `<h3>Quanto spesso</h3><div class="wrap">${Object.entries(L.PERIODS).map(([p, n]) => `<button data-p="${p}" aria-pressed="${+p === x.p}">${n}</button>`).join('')}</div>` : ''}
    <button class="btn" id="go">${ic('chart-column')}Andamento di questa voce</button><button class="btn delb" id="hide">${x.hidden ? 'Mostra di nuovo tra le ricorrenti' : x.forced ? 'Togli dalle ricorrenti' : 'Non è una spesa ricorrente'}</button>`);
  d.addEventListener('click', e => {
    const p = e.target.closest('[data-p]'); if (p) { snap(); st.fix.add[x.k] = +p.dataset.p; d.close(); commit('Frequenza aggiornata', true); }
    if (e.target.closest('#go')) { d.close(); ui.year = false; openDetail('shop', x.k); }
    if (e.target.closest('#hide')) { snap(); if (x.hidden) st.fix.hide = st.fix.hide.filter(h => h !== x.id); else if (x.forced) delete st.fix.add[x.k]; else st.fix.hide.push(x.id); d.close(); commit(x.hidden ? 'Di nuovo tra le ricorrenti' : 'Tolta dalle ricorrenti. I movimenti restano.', true); }
  });
}
function addRec() {
  const have = new Set(rc().filter(x => x.live && !x.hidden).map(x => x.k)), g = L.groups(st, m => !m.card && m.cat !== 'prelievi').filter(x => !have.has(x.k) && x.k[1] !== '~').sort((a, b) => a.last < b.last ? 1 : -1);
  const d = sheet('Aggiungi una voce', `<div class="stackb"><p class="hint">Scegli una voce già presente nei tuoi movimenti.</p><label class="search">${ic('search')}<input id="rq" type="search" placeholder="Cerca" autocomplete="off" aria-label="Cerca"></label><ul class="rows" id="rl"></ul></div>`, 'full');
  const paint = q => { $('#rl', d).innerHTML = g.filter(x => !q || L.norm(x.name).includes(L.norm(q))).slice(0, 40).map(x => `<li><button class="row" data-k="${esc(x.k)}"><span class="t"><b>${esc(x.name)}</b><small>${plural(x.n, 'movimento', 'movimenti')}, ultimo ${shortDate(x.last)} ${x.last.slice(0, 4)}</small></span></button></li>`).join('') || '<li class="hint">Nessuna voce con questo nome.</li>'; };
  paint(''); $('#rq', d).oninput = e => paint(e.target.value);
  d.addEventListener('click', e => { const b = e.target.closest('[data-k]'), p = e.target.closest('[data-p]');
    if (b) $('.in', d).innerHTML = `<h3>${esc(g.find(x => x.k === b.dataset.k).name)}: quanto spesso?</h3><div class="wrap">${Object.entries(L.PERIODS).map(([p, n]) => `<button data-p="${p}" data-q="${esc(b.dataset.k)}">${n}</button>`).join('')}</div>`;
    if (p) { snap(); st.fix.add[p.dataset.q] = +p.dataset.p; st.fix.hide = st.fix.hide.filter(h => h !== p.dataset.q); d.close(); commit('Aggiunta alle ricorrenti', true); } });
}

// ---------- analisi ----------
const need = '<p class="hint">Servono almeno 3 mesi completi di movimenti per calcolare il confronto.</p>';
function an() {
  if (!st.mv.length) return `${top('Analisi')}<section class="body stackb"><h2>Ancora niente da analizzare</h2><p class="hint">Carica un estratto conto per iniziare.</p><button class="btn main" data-act="import">${ic('file-up')}Carica estratto conto</button></section>`;
  const ex = L.expected(rc(), now), nx = shiftYm(now.slice(0, 7), 1), ids = Object.keys(st.budgets), bt = ids.length ? L.totals(st, now.slice(0, 7)) : null, left = bt ? ids.reduce((s, k) => s + st.budgets[k] - (bt.by[k] || 0), 0) : 0;
  return `${top('Analisi')}<section class="display">${seg('an', [['p', 'Periodo'], ['t', 'Nel tempo'], ['h', 'Abitudini']], ui.an)}${ui.an === 'p' ? `<div class="gapt">${when(spanSeg())}</div>` : ''}</section><section class="body">
    ${ui.an === 'p' ? `<div class="two lk"><button data-act="fixed">${ic('calendar-clock')}<b>Ricorrenti</b><small>${eur0(expSum(ex, nx, -1))} a ${monthName(nx)}</small></button><button data-act="budget">${ic('target')}<b>Budget</b><small>${bt ? (left >= 0 ? `Restano ${eur0(left)}` : `Superato di ${eur0(-left)}`) : 'Da impostare'}</small></button></div>${cardGap()}` : ''}
    ${{ p: anPeriod, t: anTime, h: anHabits }[ui.an]()}</section>`;
}
function anPeriod() {
  const t = L.totals(st, period()), u = refOf(), cur = !ui.year && ui.ym === now.slice(0, 7), skip = L.neutralSet(st), eff = L.effective(st), side = L.sideOf(st);
  const top10 = st.mv.filter(m => m.date.startsWith(period()) && !skip.has(m.cat) && eff(m) < 0 && side(m.cat, eff(m)) === 'out').sort((a, b) => eff(a) - eff(b)).slice(0, 10);
  return `<article><h2>${u ? `Cosa è cambiato: ${says(t.out, u.out, u.tail).replace(/^In/, 'in').replace(/^Come/, 'come')}` : 'Cosa è cambiato'}</h2>${u ? cascade(t, u) : need}</article>
    ${cur ? forecast(t) : ''}
    <article><h2>Il percorso dei soldi</h2>${t.in + t.out > 0 ? chart('sank', el => sankey(el, t), 320) : '<p class="hint">Niente in questo periodo.</p>'}</article>
    ${fixVar()}
    <article><h2>Le spese più grandi</h2>${top10.length ? `<ul class="rows">${top10.map(m => mvRow(m, eff)).join('')}</ul>` : '<p class="hint">Niente in questo periodo.</p>'}</article>`;
}
// Dalla spesa abituale a quella attuale, un gradino per categoria
function cascade(t, u) {
  const l = merge(t.by, u.by, 1).map(x => ({ n: cat(x.k).name, icon: cat(x.k).icon, id: x.k, d: x.v - x.ref })).filter(x => Math.abs(x.d) >= 100).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), big = l.slice(0, 7), rest = l.slice(7).reduce((s, x) => s + x.d, 0) + (t.out - u.out - l.reduce((s, x) => s + x.d, 0));
  big.sort((a, b) => b.d - a.d); if (Math.abs(rest) >= 100) big.push({ n: 'Tutto il resto', icon: 'circle-ellipsis', d: rest });
  let c = u.out; const pts = [c, ...big.map(x => (c += x.d))], lo = Math.min(...pts, t.out), hi = Math.max(...pts, t.out), pad = Math.max(1, (hi - lo) * .06), X = v => (v - lo + pad) / (hi - lo + 2 * pad) * 100;
  c = u.out; const end = (n, v, cls) => `<li class="cs"><div><span class="n"><b>${n}</b></span><span class="v">${eur(v)}</span><span class="tr"><em class="${cls}" style="left:${X(v)}%"></em></span></div></li>`;
  return `<ul class="bars casc">${end(cap(u.txt.replace(/,$/, '')), u.out, 'r')}${big.map(x => { const a = c; c += x.d; return `<li><${x.id ? `button data-act="${x.id === L.TODO ? 'todo' : 'cat'}" data-id="${esc(x.id)}"` : 'div'}><span class="ci">${ic(x.icon)}</span><span class="n">${esc(x.n)}</span><span class="v">${eur0(x.d).replace(/^(?!−)/, '+')}</span><span class="tr"><i class="${x.d > 0 ? 'up' : 'dn'}" style="left:${X(Math.min(a, c))}%;width:${Math.max(.8, Math.abs(X(c) - X(a)))}%"></i></span></${x.id ? 'button' : 'div'}></li>`; }).join('')}${end(ui.year ? ui.ym.slice(0, 4) : cap(monthName(ui.ym)), t.out, 'n')}</ul><p class="hint">Ogni gradino parte da dove finisce il precedente: in arancio ciò che è salito, in verde ciò che è sceso.</p>`;
}
function forecast(t) {
  const lb = L.lastBank(st), D = lb.startsWith(ui.ym) ? +lb.slice(8) : 0, full = L.usual(st, ui.ym), n = L.daysIn(+ui.ym.slice(0, 4), +ui.ym.slice(5)); if (!D || !full || D >= n) return '';
  const part = L.usual(st, ui.ym, D), fx = expSum(L.expected(rc(), now), ui.ym, -1), rest = Math.max(fx, full.out - part.out), tot = t.out + rest, max = Math.max(tot, full.out), w = v => v / max * 100;
  return `<article><h2>Fine ${monthName(ui.ym)}: circa ${eur0(tot)}</h2><div class="stackbar"><i style="width:${w(t.out)}%"></i><i class="b" style="width:${w(fx)}%"></i><i class="c" style="width:${w(rest - fx)}%"></i><em style="left:${w(full.out)}%"></em></div><p class="keys"><span class="ky"><span class="k out"></span>Speso ${eur0(t.out)}</span>${fx ? `<span class="ky"><span class="k f2"></span>Fisse attese ${eur0(fx)}</span>` : ''}${rest - fx > 0 ? `<span class="ky"><span class="k f3"></span>Altre spese abituali ${eur0(rest - fx)}</span>` : ''}<span class="ky"><span class="rk"></span>Di solito ${eur0(full.out)}</span></p><p class="hint">È una stima sui movimenti caricati fino al ${shortDate(lb)}.</p></article>`;
}
function fixVar() {
  const F = new Set(rc().filter(x => !x.hidden && x.amt < 0).flatMap(x => x.ids)), a = new Map(L.series(st, m => F.has(m.id), 'out').map(x => [x.ym, x.v])), b = new Map(L.series(st, () => true, 'out').map(x => [x.ym, x.v])), l = span12().map(ym => ({ ym, a: a.get(ym) || 0, b: b.get(ym) || 0 })), P = l.filter(x => x.ym.startsWith(period())), fa = P.reduce((s, x) => s + x.a, 0), fb = P.reduce((s, x) => s + x.b, 0); if (!F.size) return '';
  const ms = L.refMonths(st, ui.year ? ui.ym.slice(0, 4) + '-01' : ui.ym), ref = ms.length ? Math.round(ms.reduce((s, y) => s + (a.get(y) || 0), 0) / ms.length) : null;
  return `<article><h2>${fb > 0 ? `Il ${Math.round(fa / fb * 100)}% della spesa è fisso` : 'Fisso e variabile'}</h2><p class="keys"><span class="ky"><span class="k fx"></span>Fisso ${eur0(fa)}</span><span class="ky"><span class="k out"></span>Variabile ${eur0(fb - fa)}</span>${ref ? `<span class="ky"><span class="rk"></span>Fisso medio ${eur0(ref)}</span>` : ''}</p>${chart('fv', el => stacked(el, l, ref), 190)}</article>`;
}
function anTime() {
  const s12 = Array.from({ length: 12 }, (_, i) => shiftYm(now.slice(0, 7), i - 11)), ys = [...new Set(st.mv.map(m => m.date.slice(0, 4)))].sort(), bal = L.balances(st), u = L.usual(st, now.slice(0, 7)), save = u ? u.in - u.out : null;
  const cols = ui.map === 'm' ? s12 : ys.slice(-7), T = cols.map(c => L.totals(st, c)), kc = st.cats.filter(c => c.kind === 'out' && T.some(t => (t.by[c.id] || 0) > 0)).concat(T.some(t => t.by[L.TODO] > 0) ? [cat(L.TODO)] : []).map(c => ({ c, v: T.map(t => t.by[c.id] || 0) })).sort((a, b) => b.v.reduce((x, y) => x + y) - a.v.reduce((x, y) => x + y));
  const full = new Set(L.fullMonths(st)), avY = ys.filter(y => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).every(m => full.has(m))), avg = id => ui.map === 'm' ? u && (id ? u.by[id] || 0 : u.out) : avY.length ? avY.reduce((s, y) => s + (id ? L_y(y).by[id] || 0 : L_y(y).out), 0) / avY.length : null;
  const memo = {}, L_y = y => (memo[y] ||= T[cols.indexOf(y)] || L.totals(st, y)), num = v => v > 0 ? Math.round(v / 100).toLocaleString('it-IT') : '·';
  const row = (name, vals, id) => { const mx = Math.max(1, ...vals), a = avg(id); return `<tr><th scope="row">${name}</th>${vals.map((v, i) => `<td>${id && id !== L.TODO ? `<button data-act="cell" data-id="${esc(id)}|${cols[i]}" style="--p:${v > 0 ? Math.round(12 + v / mx * 88) : 0}%">${num(v)}</button>` : `<b>${num(v)}</b>`}</td>`).join('')}<td class="av">${a == null ? '' : num(a)}</td></tr>`; };
  return `<article><h2>${save == null ? 'Quanto resta ogni mese' : save >= 0 ? `Di solito restano ${eur0(save)} al mese` : `Di solito mancano ${eur0(-save)} al mese`}</h2>${save > 0 && u.in ? `<p class="hint">È il ${Math.round(save / u.in * 100)}% delle entrate.</p>` : ''}${chart('sav', el => diverge(el, s12.map(ym => { const t = L.totals(st, ym); return { ym, v: t.in - t.out }; }), save), 210)}</article>
    <article><h2>Saldo in banca</h2><div class="lseg">${seg('sal', [[12, '12 mesi'], [24, '24 mesi'], [0, 'Tutto']], ui.sal)}</div>${chart('sal', el => area(el, ui.sal ? bal.slice(-ui.sal) : bal), 220)}</article>
    <article><h2>Categorie nel tempo</h2><div class="lseg">${seg('map', [['m', 'Ultimi 12 mesi'], ['y', 'Anno su anno']], ui.map)}</div><div class="heat" data-end><table><thead><tr><th></th>${cols.map(c => `<th>${ui.map === 'm' ? monthName(c).slice(0, 3) : c}</th>`).join('')}<th class="av">media</th></tr></thead><tbody>${row('Totale', T.map(t => t.out))}${kc.map(x => row(esc(x.c.name), x.v, x.c.id)).join('')}</tbody></table></div><p class="hint">Importi in euro. In ogni riga il colore è più intenso dove hai speso di più. Tocca una cella per aprirla.${ui.map === 'y' && ys.at(-1) === now.slice(0, 4) ? ` La media conta solo gli anni completi.` : ''}</p></article>`;
}
function anHabits() {
  const ym = ui.ym, F = new Set(rc().filter(x => !x.hidden).flatMap(x => x.ids)), skip = L.neutralSet(st), side = L.sideOf(st), ok = m => !m.card && m.amt < 0 && !skip.has(m.cat) && side(m.cat, m.amt) === 'out' && !F.has(m.id) && m.cat !== 'carta', n = L.daysIn(+ym.slice(0, 4), +ym.slice(5)), day = Array(n).fill(0);
  const ms = L.refMonths(st, shiftYm(now.slice(0, 7), 1)), S = new Set(ms), wd = Array(7).fill(0), wc = Array(7).fill(0), W = d => (new Date(d + 'T12:00').getDay() + 6) % 7, N = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
  for (const m of st.mv) { if (!ok(m)) continue; const d = L.buyDate(m); if (d.startsWith(ym)) day[+d.slice(8) - 1] -= m.amt; if (S.has(d.slice(0, 7))) wd[W(d)] -= m.amt; }
  for (const y of ms) for (let i = 1; i <= L.daysIn(+y.slice(0, 4), +y.slice(5)); i++) wc[W(`${y}-${String(i).padStart(2, '0')}`)]++;
  const wa = wd.map((v, i) => wc[i] ? Math.round(v / wc[i]) : 0), wm = Math.round(wd.reduce((a, b) => a + b, 0) / Math.max(1, wc.reduce((a, b) => a + b, 0))), best = wa.indexOf(Math.max(...wa)), mx = Math.max(1, ...day), bi = day.indexOf(mx), sel = ui.day.startsWith(ym) ? ui.day : '', nov = L.novelty(st, ym), ups = rc().filter(x => x.live && !x.hidden && x.up && x.up.date > L.addMonths(now, -12));
  const shop = (x, t) => `<li><button class="row" data-act="shop" data-id="${esc(x.k)}"><span class="ci">${ic(cat(x.cat).icon)}</span><span class="t"><b>${esc(x.name || 'Senza descrizione')}</b><small>${t}</small></span><span class="a">${eur(x.v)}</span></button></li>`;
  return `<div class="gapb">${(y => { ui.year = false; const h = when(); ui.year = y; return h; })(ui.year)}</div>
    <article><h2>${mx > 1 ? `Il giorno più caro: ${bi + 1} ${monthName(ym)}` : 'Giorno per giorno'}</h2><div class="cal">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(W(ym + '-01'))}${day.map((v, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`; return `<button data-act="day" data-id="${d}" ${v ? '' : 'disabled'} aria-pressed="${sel === d}" style="--p:${v ? Math.round(12 + Math.sqrt(v / mx) * 88) : 0}%"><b>${i + 1}</b>${v ? `<small>${Math.round(v / 100).toLocaleString('it-IT')}</small>` : ''}</button>`; }).join('')}</div>${sel ? `<h3 class="dsel">${dayName(sel)}</h3><ul class="rows">${st.mv.filter(m => ok(m) && L.buyDate(m) === sel).map(m => mvRow(m)).join('')}</ul>` : '<p class="hint">Tocca un giorno per vedere cosa hai comprato. Le spese ricorrenti non ci sono; dove la banca la scrive, conta la data dell’acquisto.</p>'}</article>
    ${ms.length ? `<article><h2>${N[best]} è il giorno in cui spendi di più</h2>${rowBars(wa.map((v, i) => ({ name: N[i], icon: '', v, ref: wm })), 0, { quiet: 1, key: `La tacca segna la media di un giorno qualsiasi, ${eur(wm)}` })}<p class="hint">Media dei ${ms.length} mesi più recenti, senza le ricorrenti.</p></article>` : ''}
    <article><h2>Novità</h2>${nov.fresh.length ? `<h3>Comparsi da poco</h3><ul class="rows">${nov.fresh.slice(0, 6).map(x => shop(x, `Da ${monthName(x.first)}, ${plural(x.n, 'volta', 'volte')}`)).join('')}</ul>` : '<p class="hint">Nessun negozio nuovo negli ultimi due mesi.</p>'}${nov.gone.length ? `<h3>Spariti da almeno due mesi</h3><ul class="rows">${nov.gone.slice(0, 6).map(x => shop(x, `Ultima volta ${shortDate(x.last)} ${x.last.slice(0, 4)}`)).join('')}</ul>` : ''}</article>
    ${ups.length ? `<article><h2>Prezzi cambiati nell’ultimo anno</h2>${upList(ups)}</article>` : ''}`;
}

// ---------- grafici ----------
const niceMax = v => { if (v <= 0) return 10000; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k >= v); };
const short = c => c >= 100000 ? (c / 100000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' mila' : Math.round(c / 100).toString();
let CH = {};
const chart = (id, fn, h) => { CH[id] = fn; return `<div class="chart" data-chart="${id}" style="min-height:${h}px"></div>`; };
const ro = new ResizeObserver(es => { for (const { target: el } of es) if (el.clientWidth > 60 && el.dataset.w !== String(el.clientWidth)) { el.dataset.w = el.clientWidth; CH[el.dataset.chart]?.(el); } });
function charts() { ro.disconnect(); for (const el of $$('[data-chart]')) ro.observe(el); }
const tipAt = (tip, x, W, html) => { tip.hidden = false; tip.innerHTML = html; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x - tip.offsetWidth / 2)) + 'px'; };
// Linea di riferimento evidenziata, con etichetta
const refLine = (x1, x2, y) => `<line class="ref" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>`;
function lines(el, o) {
  const W = el.clientWidth, H = 200, l = 4, r = 8, t = 24, b = 24, N = o.n, all = [...o.cur, ...(o.old || []), ...(o.ref || [])], max = niceMax(Math.max(...all)), X = i => l + i / (N - 1) * (W - l - r), Y = v => H - b - Math.max(0, v) / max * (H - t - b), P = s => s.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), e = o.cur.length - 1;
  el.innerHTML = `<p class="keys">${o.keys.map(([k, n]) => `<span class="ky"><span class="${k === 'ref' ? 'rk' : `k ${k === 'cur' ? (o.inc ? 'in' : 'out') : 'old'}`}"></span>${n}</span>`).join('')}</p><svg class="${o.inc ? 'inc' : ''}" width="${W}" height="${H}" role="img" aria-label="${esc(o.keys.map(k => k[1]).join(', '))}">
  ${[.5, 1].map(f => `<line class="grid" x1="${l}" x2="${W - r}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="${l}" y="${Y(max * f) - 5}">${short(max * f)} €</text>`).join('')}<line class="base" x1="${l}" x2="${W - r}" y1="${H - b}" y2="${H - b}"/>
  ${o.tick.map((d, i) => `<text x="${X(d)}" y="${H - 7}" text-anchor="${i === 0 ? 'start' : i === o.tick.length - 1 ? 'end' : 'middle'}">${o.lab(d)}</text>`).join('')}
  ${o.old ? `<path class="ln old" d="${P(o.old)}"/>` : ''}<path class="ar" d="${P(o.cur)}L${X(e)} ${H - b}L${X(0)} ${H - b}Z"/>${o.ref ? `<path class="ref" d="${P(o.ref)}"/>` : ''}<path class="ln out" d="${P(o.cur)}"/><circle class="dot" cx="${X(e)}" cy="${Y(o.cur[e])}" r="4.5"/><line class="cross" y1="${t - 8}" y2="${H - b}" hidden/></svg><div class="tip" hidden></div>`;
  const svg = $('svg', el), tip = $('.tip', el), cr = $('.cross', el);
  svg.onpointermove = svg.onpointerdown = ev => { const i = Math.max(0, Math.min(N - 1, Math.round((ev.clientX - svg.getBoundingClientRect().left - l) / (W - l - r) * (N - 1)))), x = X(i); cr.removeAttribute('hidden'); cr.setAttribute('x1', x); cr.setAttribute('x2', x);
    tipAt(tip, x, W, `<b>${o.head(i)}</b>${o.cur[i] != null ? `<span><i class="k ${o.inc ? 'in' : 'out'}"></i>${eur(o.cur[i])}</span>` : ''}${o.old?.[i] != null ? `<span><i class="k old"></i>${eur(o.old[i])}</span>` : ''}${o.ref ? `<span><i class="rk"></i>${eur(o.ref[i])}</span>` : ''}`); };
  svg.onpointerleave = () => { tip.hidden = true; cr.setAttribute('hidden', ''); };
}
function pace(el) {
  let a = L.cumulative(st, ui.ym); const n = a.length, prev = shiftYm(ui.ym, -1), p = L.cumulative(st, prev), ref = L.usualCurve(st, ui.ym, 'out'); if (ui.ym >= now.slice(0, 7)) a = a.slice(0, ui.ym === now.slice(0, 7) ? +now.slice(8) : 1);
  const old = p.at(-1) > 0 ? Array.from({ length: n }, (_, i) => p[Math.min(i, p.length - 1)]) : null;
  lines(el, { n, cur: a, old, ref, keys: [['cur', cap(monthName(ui.ym))], ...(old ? [['old', cap(monthName(prev))]] : []), ...(ref ? [['ref', `Media ${L.refMonths(st, ui.ym).length} mesi`]] : [])], tick: [0, 9, 19, n - 1], lab: d => d + 1, head: i => `Giorno ${i + 1}` });
}
// Barre mensili con la media evidenziata. ref = linea piatta, curve = media mobile mese per mese.
function bars(el, o) {
  const d = o.data, n = d.length, W = el.clientWidth, H = o.count || o.mini ? 120 : 190, L0 = o.count || o.mini ? 0 : 46, t = o.count || o.mini ? 12 : 22, b = 22, g = (W - L0) / n, w = Math.max(1.5, Math.min(24, g < 8 ? g - 1 : g * .66)), fmt = v => o.count ? v.toLocaleString('it-IT', { maximumFractionDigits: 1 }) : eur(Math.round(v)), max = (o.count ? v => Math.max(1, v) * 1.15 : o.mini ? v => Math.max(100, v) * 1.15 : niceMax)(Math.max(0, ...d.map(x => x.v), o.ref || 0, ...(o.curve || []).map(v => v || 0))), Y = v => H - b - Math.max(0, v) / max * (H - t - b), X = i => L0 + g * i + g / 2;
  const bar = (x, v) => { const y = Y(v), h = H - b - y; if (h < .5) return ''; const r = Math.min(4, h, w / 2); return `<path class="${o.inc ? 'bi' : 'bo'}" d="M${x} ${H - b}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${H - b}Z"/>`; };
  const s2 = (o.curve || []).filter(v => v > 0).length > 2; // un evento isolato non ha una media
  const lab = (x, i) => n <= 12 ? MESI[+x.ym.slice(5) - 1].slice(0, g > 27 ? 3 : 1) : n <= 24 ? (i % 3 === 1 ? MESI[+x.ym.slice(5) - 1].slice(0, 3) : '') : x.ym.endsWith('-01') && (n < 90 || +x.ym.slice(0, 4) % 2 === 0) ? x.ym.slice(0, 4) : '';
  let cv = '', pen = false; (s2 ? o.curve : []).forEach((v, i) => { if (v == null) { pen = false; return; } cv += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; });
  el.innerHTML = `${cv ? '<p class="keys"><span class="rk"></span>Media dei 12 mesi prima</p>' : o.ref > 0 && L0 ? `<p class="keys"><span class="rk"></span>${cap(avgName(o.months || 12))}: <b>${eur0(o.ref)}</b></p>` : ''}<svg width="${W}" height="${H}" role="img" aria-label="Andamento mensile">${L0 ? [.5, 1].map(f => `<line class="grid" x1="${L0}" x2="${W}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="0" y="${Y(max * f) + 4}">${short(max * f)}</text>`).join('') : ''}
  ${d.map((x, i) => `<g class="fm ${o.sel === x.ym ? 'sel' : ''} ${o.sel && o.sel !== x.ym ? 'dimb' : ''}" data-act="gom" data-id="${x.ym}"><rect class="hit" x="${L0 + g * i}" y="0" width="${g}" height="${H}"/>${bar(X(i) - w / 2, x.v)}<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${lab(x, i)}</text></g>`).join('')}<line class="base" x1="${L0}" x2="${W}" y1="${H - b}" y2="${H - b}"/>
  ${o.ref > 0 ? refLine(L0, W, Y(o.ref)) : ''}${cv ? `<path class="ref" d="${cv}"/>` : ''}</svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el); $$('.fm', el).forEach((q, i) => { q.onpointerenter = () => tipAt(tip, X(i), W, `<b>${cap(monthName(d[i].ym))} ${d[i].ym.slice(0, 4)}</b><span><i class="k ${o.inc ? 'in' : 'out'}"></i>${fmt(d[i].v)}</span>${(o.curve?.[i] ?? o.ref) ? `<span><i class="rk"></i>${fmt(o.curve?.[i] ?? o.ref)}</span>` : ''}`); });
  $('svg', el).onpointerleave = () => { tip.hidden = true; };
}
function axis(lo, hi, W, Y) { const st0 = niceMax((hi - lo) / 3), o = []; for (let v = Math.ceil(lo / st0) * st0; v <= hi; v += st0) o.push(`<line class="grid" x1="54" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="0" y="${Y(v) + 4}">${v < 0 ? '−' : ''}${short(Math.abs(v))}</text>`); return o.join(''); }
const xLab = (d, i, g) => d.length <= 12 ? MESI[+d[i].ym.slice(5) - 1].slice(0, g > 27 ? 3 : 1) : d.length <= 24 ? (i % 3 === 1 ? MESI[+d[i].ym.slice(5) - 1].slice(0, 3) : '') : d[i].ym.endsWith('-01') ? d[i].ym.slice(0, 4) : '';
function diverge(el, d, ref) {
  const W = el.clientWidth, H = 200, t = 8, b = 22, L0 = 54, hi = Math.max(100, ...d.map(x => x.v), ref || 0), lo = Math.min(0, ...d.map(x => x.v), ref || 0), Y = v => t + (hi - v) / (hi - lo) * (H - t - b), g = (W - L0) / d.length, w = Math.min(22, g * .66), X = i => L0 + g * i + g / 2;
  el.innerHTML = `${ref != null ? `<p class="keys"><span class="rk"></span>Media: <b>${eur0(ref)}</b></p>` : ''}<svg width="${W}" height="${H}" role="img" aria-label="Quanto resta ogni mese">${axis(lo, hi, W, Y)}${d.map((x, i) => `<g class="fm" data-act="gom2" data-id="${x.ym}"><rect class="hit" x="${L0 + g * i}" y="0" width="${g}" height="${H}"/><rect class="${x.v < 0 ? 'bo' : 'bi'}" x="${X(i) - w / 2}" y="${Math.min(Y(0), Y(x.v))}" width="${w}" height="${Math.max(1, Math.abs(Y(x.v) - Y(0)))}" rx="3"/><text x="${X(i)}" y="${H - 6}" text-anchor="middle">${xLab(d, i, g)}</text></g>`).join('')}<line class="base" x1="${L0}" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/>${ref != null ? refLine(L0, W, Y(ref)) : ''}</svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el); $$('.fm', el).forEach((n, i) => { n.onpointerenter = () => tipAt(tip, X(i), W, `<b>${cap(monthName(d[i].ym))} ${d[i].ym.slice(0, 4)}</b><span>${eur(d[i].v, 1)}</span>`); }); $('svg', el).onpointerleave = () => { tip.hidden = true; };
}
function area(el, d) {
  if (d.length < 2) { el.innerHTML = '<p class="hint">Servono almeno due mesi.</p>'; return; }
  const W = el.clientWidth, H = 210, t = 10, b = 22, L0 = 54, hi0 = Math.max(...d.map(x => x.v)), lo0 = Math.min(...d.map(x => x.v)), pad = Math.max(1000, (hi0 - lo0) * .08), hi = hi0 + pad, lo = lo0 >= 0 ? Math.max(0, lo0 - pad) : lo0 - pad, Y = v => t + (hi - v) / (hi - lo) * (H - t - b), X = i => L0 + 4 + i / (d.length - 1) * (W - L0 - 10), P = d.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x.v).toFixed(1)}`).join(''), avg = d.reduce((s, x) => s + x.v, 0) / d.length, e = d.length - 1, g = (W - L0) / d.length;
  el.innerHTML = `<p class="keys"><span class="rk"></span>Media del periodo: <b>${eur0(avg)}</b></p><svg class="inc" width="${W}" height="${H}" role="img" aria-label="Saldo a fine mese">${axis(lo, hi, W, Y)}<path class="ar" d="${P}L${X(e)} ${H - b}L${X(0)} ${H - b}Z"/>${refLine(L0, W, Y(avg))}<path class="ln out" d="${P}"/><circle class="dot" cx="${X(e)}" cy="${Y(d[e].v)}" r="4.5"/>${d.map((x, i) => { const l = xLab(d, i, g); return l ? `<text x="${X(i)}" y="${H - 6}" text-anchor="${i === e ? 'end' : 'middle'}">${l}</text>` : ''; }).join('')}<line class="cross" y1="${t}" y2="${H - b}" hidden/></svg><div class="tip" hidden></div>`;
  const svg = $('svg', el), tip = $('.tip', el), cr = $('.cross', el);
  svg.onpointermove = svg.onpointerdown = ev => { const i = Math.max(0, Math.min(e, Math.round((ev.clientX - svg.getBoundingClientRect().left - L0 - 4) / (W - L0 - 10) * e))); cr.removeAttribute('hidden'); cr.setAttribute('x1', X(i)); cr.setAttribute('x2', X(i)); tipAt(tip, X(i), W, `<b>Fine ${monthName(d[i].ym)} ${d[i].ym.slice(0, 4)}</b><span>${eur(d[i].v)}</span>`); };
  svg.onpointerleave = () => { tip.hidden = true; cr.setAttribute('hidden', ''); };
}
function stacked(el, d, ref) {
  const W = el.clientWidth, H = 180, t = 14, b = 22, L0 = 46, max = niceMax(Math.max(...d.map(x => x.b), ref || 0)), Y = v => H - b - Math.max(0, v) / max * (H - t - b), g = (W - L0) / 12, w = Math.min(22, g * .66), X = i => L0 + g * i + g / 2;
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Spesa fissa e variabile per mese">${[.5, 1].map(f => `<line class="grid" x1="${L0}" x2="${W}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="0" y="${Y(max * f) + 4}">${short(max * f)}</text>`).join('')}${d.map((x, i) => `<g class="fm ${!ui.year && x.ym === ui.ym ? 'sel' : ''}" data-act="gom2" data-id="${x.ym}"><rect class="hit" x="${L0 + g * i}" y="0" width="${g}" height="${H}"/>${x.a > 0 ? `<rect class="bf" x="${X(i) - w / 2}" y="${Y(x.a)}" width="${w}" height="${H - b - Y(x.a)}"/>` : ''}${x.b - x.a > 0 ? `<rect class="bo" x="${X(i) - w / 2}" y="${Y(x.b)}" width="${w}" height="${Math.max(0, Y(x.a) - Y(x.b) - (x.a > 0 ? 2 : 0))}" rx="2"/>` : ''}<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${xLab(d, i, g)}</text></g>`).join('')}<line class="base" x1="${L0}" x2="${W}" y1="${H - b}" y2="${H - b}"/>${ref ? refLine(L0, W, Y(ref)) : ''}</svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el); $$('.fm', el).forEach((n, i) => { n.onpointerenter = () => tipAt(tip, X(i), W, `<b>${cap(monthName(d[i].ym))}</b><span><i class="k fx"></i>${eur(d[i].a)}</span><span><i class="k out"></i>${eur(d[i].b - d[i].a)}</span>`); }); $('svg', el).onpointerleave = () => { tip.hidden = true; };
}
// Flusso: entrate a sinistra, uscite e risparmio a destra
function sankey(el, t) {
  const pick = (o, n) => { const l = Object.entries(o).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ id: k, n: cat(k).name, v })), r = l.slice(n); return r.length > 1 ? [...l.slice(0, n), { n: 'Altre', v: r.reduce((s, x) => s + x.v, 0) }] : l; };
  const A = pick(t.inBy, 4), B = pick(t.by, 8), a = A.reduce((s, x) => s + x.v, 0), b = B.reduce((s, x) => s + x.v, 0); if (a >= b) { if (a - b > 0) B.push({ n: 'Resta', v: a - b, c: 'sv' }); } else A.push({ n: 'Dal saldo', v: b - a, c: 'sl' });
  const T = Math.max(a, b), W = el.clientWidth, S = 230 / T, G = 34, hgt = l => l.reduce((s, x) => s + Math.max(G, x.v * S + 6), 0), H = Math.max(240, hgt(A), hgt(B)) + 8, mx = W * .47, mw = 10, my = (H - 230) / 2;
  const place = l => { let y = (H - hgt(l)) / 2; return l.map(x => { const h = Math.max(2, x.v * S), box = Math.max(G, x.v * S + 6), q = { ...x, h, y: y + (box - h) / 2, m: y + box / 2 }; y += box; return q; }); };
  const rib = (x1, y1, x2, y2, h, c) => { const m = (x1 + x2) / 2; return `<path class="rb ${c}" d="M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}V${y2 + h}C${m} ${y2 + h} ${m} ${y1 + h} ${x1} ${y1 + h}Z"/>`; };
  let ya = my, yb = my; const la = place(A), lb = place(B), hit = x => x.id ? `data-act="${x.id === L.TODO ? 'todo' : 'cat'}" data-id="${esc(x.id)}" class="tapn"` : '', txt = (x, X0, an) => `<text class="sk" x="${X0}" y="${x.m - 2}" text-anchor="${an}">${esc(x.n.length > 19 ? x.n.slice(0, 18) + '…' : x.n)}</text><text class="sk v" x="${X0}" y="${x.m + 13}" text-anchor="${an}">${eur0(x.v)}</text>`;
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Dalle entrate alle uscite">${la.map(x => { const s = rib(8, x.y, mx, ya, x.h, x.c || 'in'); ya += x.v * S; return s; }).join('')}${lb.map(x => { const s = rib(mx + mw, yb, W - 8, x.y, x.h, x.c || 'ou'); yb += x.v * S; return s; }).join('')}<rect class="nd" x="${mx}" y="${my}" width="${mw}" height="230" rx="2"/>
    ${la.map(x => `<g ${hit(x)}><rect class="hit" x="0" y="${x.m - 17}" width="${mx}" height="34"/><rect class="n${x.c || 'in'}" x="0" y="${x.y}" width="8" height="${x.h}"/>${txt(x, 14, 'start')}</g>`).join('')}${lb.map(x => `<g ${hit(x)}><rect class="hit" x="${mx + mw}" y="${x.m - 17}" width="${W - mx - mw}" height="34"/><rect class="n${x.c || 'ou'}" x="${W - 8}" y="${x.y}" width="8" height="${x.h}"/>${txt(x, W - 14, 'end')}</g>`).join('')}</svg>`;
}
function flow(el, avg) {
  const ms = flowMonths(), d = ms.map(m => L.totals(st, m)), W = el.clientWidth, H = 180, t = 20, b = 24, max = niceMax(Math.max(...d.map(x => Math.max(x.in, x.out)), avg?.in || 0, avg?.out || 0)), L0 = 46, g = (W - L0) / ms.length, w = Math.min(18, (g - 6) / 2), Y = v => H - b - Math.max(0, v) / max * (H - t - b);
  const bar = (x, v, c) => { const y = Y(v), h = H - b - y; if (h < .5) return ''; const r = Math.min(4, h); return `<path class="${c}" d="M${x} ${H - b}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${H - b}Z"/>`; };
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Entrate e uscite per mese">${[.5, 1].map(f => `<line class="grid" x1="${L0}" x2="${W}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="0" y="${Y(max * f) + 4}">${short(max * f)}</text>`).join('')}
  ${d.map((x, i) => { const c = L0 + g * i + g / 2, seg = (v, x0) => v > 0 ? `<line class="ref" x1="${x0 - 2}" x2="${x0 + w + 2}" y1="${Y(v)}" y2="${Y(v)}"/>` : ''; return `<g class="fm ${!ui.year && ms[i] === ui.ym ? 'sel' : ''}" data-act="gom" data-id="${ms[i]}"><rect class="hit" x="${L0 + g * i}" y="0" width="${g}" height="${H}"/>${bar(c - w - 1, x.in, 'bi')}${bar(c + 1, x.out, 'bo')}${avg ? seg(avg.in, c - w - 1) + seg(avg.out, c + 1) : ''}<text x="${c}" y="${H - 7}" text-anchor="middle">${monthName(ms[i]).slice(0, ui.year && W < 420 ? 1 : 3)}</text></g>`; }).join('')}
  <line class="base" x1="${L0}" x2="${W}" y1="${H - b}" y2="${H - b}"/></svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el); $$('.fm', el).forEach((n, i) => { n.onpointerenter = () => tipAt(tip, L0 + g * i + g / 2, W, `<b>${cap(monthName(ms[i]))}</b><span><i class="k in"></i>${eur(d[i].in)}${avg ? ` (media ${eur0(avg.in)})` : ''}</span><span><i class="k out"></i>${eur(d[i].out)}${avg ? ` (media ${eur0(avg.out)})` : ''}</span>`); });
  $('svg', el).onpointerleave = () => { tip.hidden = true; };
}

// ---------- finestre ----------
function sheet(title, html, cls = '') {
  const d = document.createElement('dialog'); d.className = 'sheet ' + cls;
  d.innerHTML = `<header><h2>${esc(title)}</h2><button class="sq" data-act="close" aria-label="Chiudi">${ic('x')}</button></header><div class="in">${html}</div>`;
  d.addEventListener('close', () => { settle(); const t = $('#toast'); if (d.contains(t)) document.body.append(t); d.remove(); });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.body.append(d); const s = HX.s || { i: 0 }, was = stale(s); d.showModal(); d.focus();
  if (was) HX.set({ i: s.i, ui: s.ui, dlg: nDlg() }); else { HX.set({ ...s, y: scrollY }); HX.push({ i: s.i + 1, ui: view(), dlg: nDlg(), ...(ui.sel ? { sel: 1 } : {}) }); }
  return d;
}
const closeTop = () => { const d = $$('dialog[open]').pop(); if (d) d.close(); return !!d; };
function confirmBox(title, text, yes, fn) {
  const d = sheet(title, `<p>${esc(text)}</p><div class="two"><button class="btn" data-act="close">Annulla</button><button class="btn danger" id="yes">${esc(yes)}</button></div>`, 'small');
  $('#yes', d).onclick = () => { d.close(); fn(); };
}
const toTyped = c => { const s = (Math.abs(c) / 100).toFixed(2).replace('.', ','); return s.replace(/,00$/, ''); };

// Scheda di un movimento: importo e data vengono dalla banca e non si toccano.
function moveSheet(m) {
  if (!m) return;
  const c = cat(m.cat), kin = m.card ? 0 : st.mv.filter(x => !x.card && L.groupKey(x) === L.groupKey(m)).length, items = m.card ? st.mv.filter(x => x.stm === m.card).length : 0, neg = m.amt < 0, k = L.groupKey(m);
  const d = sheet('Movimento', `<div class="mhead"><strong class="${neg ? '' : 'pos'}">${eur(m.amt, 1)}</strong><span>${cap(new Date(m.date + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}, ${m.src === 'card' ? 'carta di credito' : m.src === 'imp' ? 'conto' : 'inserito a mano'}</span></div>
    <label class="lab">Descrizione<input id="desc" value="${esc(m.desc)}" maxlength="80" autocomplete="off" enterkeyhint="done"></label>
    ${m.raw && m.raw !== m.desc ? `<p class="hint raw">${esc(m.raw)}</p>` : ''}
    <div class="two"><button class="btn tagb" id="tb">${ic('tag')}${m.tags ? esc(m.tags.join(', ')) : 'Tag'}</button>${kin > 1 ? `<button class="btn tagb" id="kb">${ic('layers')}Simili (${kin})</button>` : ''}</div>
    ${m.card ? `<p class="hint">Addebito della carta, dettagliato in ${plural(items, 'spesa', 'spese')}: nelle analisi conta solo la parte che manca.</p>` : `${kin > 1 ? `<button class="btn" id="ab">${ic('chart-column')}Andamento di questa voce</button>` : ''}<h3>Categoria${m.cat === L.TODO ? ', da scegliere' : ''}</h3>${catGrid(neg, { cur: m.cat, sug: m.cat === L.TODO && !L.isVague(m.raw || m.desc) ? L.hint(st, m.raw || m.desc, m.amt) : '' })}`}
    <button class="btn delb" id="del">${ic('trash-2')}Elimina movimento</button>`, 'full');
  const live = () => st.mv.find(x => x.id === m.id);
  const saveDesc = () => { const v = $('#desc', d).value.trim(), x = live(); if (x && v && v !== x.desc) { snap(); x.desc = v; commit('Descrizione aggiornata', true); } };
  $('#desc', d).onchange = saveDesc; $('#desc', d).onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  d.addEventListener('click', e => {
    const g = e.target.closest('[data-c]');
    if (g) { saveDesc(); const x = live(), id = g.dataset.c, t = x.raw || x.desc; if (x.cat === id) return d.close(); snap(); x.cat = id; learn(t, x.amt, id); d.close(); commit();
      const ids = L.isVague(t) ? [] : st.mv.filter(y => y.cat === L.TODO && !y.card && L.groupKey(y) === k).map(y => y.id);
      return ids.length ? toast(`Ora in ${cat(id).name}`, false, [`Anche gli altri ${ids.length}`, () => { snap(); L.assign(st, ids, { cat: id }); commit(`${plural(ids.length, 'movimento', 'movimenti')} in ${cat(id).name}`, true); }]) : toast(`Ora in ${cat(id).name}`, true); }
    if (e.target.closest('#tb')) tagPicker(live().tags || [], t => { snap(); const x = live(); if (t.length) x.tags = t; else delete x.tags; $('#tb', d).innerHTML = ic('tag') + (t.length ? esc(t.join(', ')) : 'Tag'); commit('Tag aggiornati', true); });
    if (e.target.closest('#kb')) { d.close(); groupSheet(k, true, null, m.cat); }
    if (e.target.closest('#ab')) { d.close(); openDetail('shop', k, m.cat === L.TODO ? null : { type: 'cat', id: m.cat }); }
    if (e.target.closest('#del')) confirmBox('Eliminare il movimento?', m.src === 'imp' ? 'È un movimento della banca: il saldo cambierà e non coinciderà più con quello reale.' : 'Verrà tolto dall’app.', 'Elimina', () => { d.close(); delMv(m); });
  });
}
function learn(desc, amt, c) { if (!L.isVague(desc)) st.learned[L.ruleKey(desc, amt)] = c; }
function delMv(m) { snap(); st.mv = st.mv.filter(x => x.id !== m.id); commit('Movimento eliminato', true); }

function budgetsSheet() {
  const US = L.usual(st, now.slice(0, 7));
  const d = sheet('Budget mensili', `<p class="hint">Lascia vuoto dove non vuoi un limite. In grigio vedi quanto spendi di solito.</p><div class="blist">${st.cats.filter(c => c.kind === 'out' && !c.sys).map(c => `<label>${ic(c.icon)}<span>${esc(c.name)}</span><input inputmode="decimal" data-b="${esc(c.id)}" value="${st.budgets[c.id] ? toTyped(st.budgets[c.id]) : ''}" placeholder="${(u => u ? Math.round(u / 100) : '–')(US?.by[c.id])}" aria-label="Budget ${esc(c.name)}"><span>€</span></label>`).join('')}</div><button class="btn main stick" id="ok">Salva i budget</button>`);
  $('#ok', d).onclick = () => {
    const b = {}; for (const i of $$('[data-b]', d)) { if (!i.value.trim()) continue; const v = L.parseAmount(i.value); if (v == null || v < 0) { i.focus(); return toast('Importo non valido: usa solo cifre e virgola.'); } if (v) b[i.dataset.b] = v; }
    snap(); st.budgets = b; d.close(); commit('Budget salvati', true);
  };
}
function openingSheet() {
  const d = sheet('Saldo di partenza', `<p class="hint">Il saldo in banca è questa cifra più tutti i movimenti del conto.</p><label class="lab">Importo in euro<input id="op" inputmode="text" value="${(st.opening < 0 ? '-' : '') + toTyped(st.opening)}"></label><button class="btn main" id="ok">Salva</button>`, 'small');
  $('#ok', d).onclick = () => { const v = L.parseAmount($('#op', d).value || '0'); if (v == null) return toast('Importo non valido: usa solo cifre e virgola.'); snap(); st.opening = v; d.close(); commit('Saldo di partenza salvato', true); };
}
const PICK = ['shopping-cart', 'utensils', 'coffee', 'house', 'zap', 'car', 'fuel', 'heart-pulse', 'shopping-bag', 'shirt', 'ticket', 'gamepad-2', 'dumbbell', 'plane', 'repeat', 'gift', 'baby', 'paw-print', 'graduation-cap', 'book', 'wrench', 'landmark', 'banknote', 'briefcase', 'coins', 'circle-ellipsis'];
function catsSheet() {
  const d = sheet('Categorie', `<ul class="rows">${st.cats.filter(c => !c.sys).map(c => `<li><button class="row" ${L.isFixed(c.id) ? 'disabled' : ''} data-e="${esc(c.id)}"><span class="ci">${ic(c.icon)}</span><span class="t"><b>${esc(c.name)}</b><small>${c.neutral ? 'Spostamenti tra conti tuoi, non conteggiati' : c.kind === 'in' ? 'Entrata' : 'Uscita'}</small></span></button></li>`).join('')}</ul><button class="btn main stick" data-e="">${ic('plus')}Nuova categoria</button>`);
  d.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (b) { d.close(); catEdit(b.dataset.e); } });
}
function catEdit(id) {
  const c = id ? cat(id) : { name: '', icon: 'shopping-bag', kind: 'out' }; let icon = c.icon, kind = c.kind;
  const d = sheet(id ? 'Modifica categoria' : 'Nuova categoria', `<label class="lab">Nome<input id="cn" value="${esc(c.name)}" maxlength="30" autocomplete="off"></label>${id ? '' : '<div id="ck"></div>'}<div class="icons" id="ci"></div><div class="two">${id ? '<button class="btn danger" id="del">Elimina</button>' : ''}<button class="btn main" id="ok">Salva</button></div>`);
  const draw = () => { if (!id) $('#ck', d).innerHTML = seg('kind', [['out', 'Uscita'], ['in', 'Entrata']], kind); $('#ci', d).innerHTML = PICK.map(i => `<button data-i="${i}" aria-pressed="${i === icon}" aria-label="${i}">${ic(i)}</button>`).join(''); }; draw();
  d.addEventListener('click', e => { const i = e.target.closest('[data-i]'), k = e.target.closest('[data-act=kind]'); if (i) { icon = i.dataset.i; draw(); } if (k) { kind = k.dataset.id; draw(); } });
  $('#ok', d).onclick = () => { const name = $('#cn', d).value.trim(); if (!name) return toast('Dai un nome alla categoria.'); snap(); if (id) Object.assign(st.cats.find(x => x.id === id), { name, icon }); else st.cats.splice(st.cats.findIndex(x => x.id === 'altro'), 0, { id: 'c' + L.uid(), name, icon, kind }); d.close(); commit('Categoria salvata', true); };
  if (id) $('#del', d).onclick = () => {
    snap(); const to = c.kind === 'in' ? 'altre-entrate' : 'altro'; st.cats = st.cats.filter(x => x.id !== id);
    for (const x of st.mv) if (x.cat === id) x.cat = to; delete st.budgets[id]; for (const k in st.learned) if (st.learned[k] === id) delete st.learned[k];
    if (ui.cat === id) ui.cat = ''; d.close(); commit(`Categoria eliminata, i suoi movimenti sono in ${cat(to).name}`, true);
  };
}

// ---------- estratto conto ----------
function pickFile(accept, fn, multi) {
  const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.hidden = true; i.multiple = !!multi;
  i.onchange = () => { const f = [...i.files]; i.remove(); if (f.length) fn(multi ? f : f[0]); }; document.body.append(i); i.click();
}
const cardInfo = s => {
  const long = x => `${shortDate(x)} ${x.slice(0, 4)}`, diff = s.total - s.sum, id = L.stmId(s), done = L.debitOf(st, id), t = { ...st, mv: st.mv.map(m => ({ ...m })), stm: [{ ...s, id }] }, found = done || L.linkStatements(t);
  return `<div class="cinfo">${ic('credit-card')}<div><b>Carta${s.card ? ` che finisce con ${esc(s.card)}` : ''}, ${eur(s.total)}</b>${s.due ? `<small>Addebito del ${long(s.due)}</small>` : ''}<small>${diff ? `Le voci lette fanno ${eur(s.sum)}: mancano ${eur(diff)}, che resteranno in Carta da dettagliare.` : 'Le voci lette coincidono con il totale.'}</small><small>${found ? 'Ho trovato l’addebito in banca: non conterà due volte.' : 'L’addebito in banca non è ancora nell’app: lo abbino quando carichi il conto.'}</small></div></div>`;
};
// Più file insieme: solo estratti della carta riconosciuti e con i conti che tornano.
async function importFiles(files) {
  if (files.length === 1) return importFile(files[0]);
  const d = sheet('Estratti della carta', '<p class="wait" role="status"></p>', 'full'), box = $('.in', d), ok = [], no = [], seen = new Set();
  for (const [i, f] of files.entries()) {
    if (!d.isConnected) return; $('.wait', box).textContent = `Leggo ${i + 1} di ${files.length}…`;
    try {
      const buf = await f.arrayBuffer(); if (String.fromCharCode(...new Uint8Array(buf.slice(0, 4))) !== '%PDF') { no.push([f.name, 'caricalo da solo']); continue; }
      const { pdfLines } = await import('./files.js'), s = L.cardStatement(await pdfLines(buf));
      if (!s) no.push([f.name, 'non è un estratto carta riconosciuto']); else if (s.sum !== s.total) no.push([f.name, 'la somma non torna, caricalo da solo per controllare']); else if (!seen.has(L.stmId(s))) { seen.add(L.stmId(s)); ok.push(s); }
    } catch { no.push([f.name, 'file non leggibile']); }
  }
  ok.sort((a, b) => a.last < b.last ? 1 : -1);
  box.innerHTML = `<p class="lead"><b>${plural(ok.length, 'estratto pronto', 'estratti pronti')}</b> con ${plural(ok.reduce((n, s) => n + s.moves.length, 0), 'voce', 'voci')}, ${eur(ok.reduce((n, s) => n + s.total, 0))} in tutto. In ognuno la somma coincide con il totale.</p>
    ${no.length ? `<div class="note">${ic('triangle-alert')}<p>${no.map(([n, w]) => `${esc(n)}: ${w}`).join('<br>')}</p></div>` : ''}
    <ul class="rows">${ok.map(s => `<li class="row"><span class="ci">${ic('credit-card')}</span><span class="t"><b>${s.due ? `Addebito del ${shortDate(s.due)} ${s.due.slice(0, 4)}` : `Fino al ${shortDate(s.last)} ${s.last.slice(0, 4)}`}</b><small>${plural(s.moves.length, 'voce', 'voci')}${st.stm.some(x => x.id === L.stmId(s)) ? ', già caricato' : ''}</small></span><span class="a">${eur(s.total)}</span></li>`).join('')}</ul>
    <button class="btn main stick" id="go" ${ok.length ? '' : 'disabled'}>Importa ${plural(ok.length, 'estratto', 'estratti')}</button>`;
  $('#go', d).onclick = () => {
    snap(); if (st.demo) st = L.blank(); let n = 0; for (const s of ok) n += L.addStatement(st, s, L.prepareRows(st, s.moves, true));
    const miss = ok.filter(s => !L.debitOf(st, L.stmId(s))).length; d.close(); go('home', { year: false, ...(ok[0] ? { ym: ok[0].last.slice(0, 7) } : {}) });
    commit(`${plural(n, 'spesa importata', 'spese importate')}${miss ? `. ${plural(miss, 'addebito non trovato', 'addebiti non trovati')} in banca` : ''}`, true);
  };
}
async function importFile(file) {
  const d = sheet('Estratto conto', `<p class="wait" role="status">Leggo ${esc(file.name)}…</p>`, 'full'), box = $('.in', d);
  const fail = (t, s) => { box.innerHTML = `<div class="fail">${ic('triangle-alert')}<h3>${esc(t)}</h3><p>${esc(s)}</p><button class="btn main" id="again">Scegli un altro file</button></div>`; $('#again', d).onclick = () => { d.close(); pickFile('', importFiles, true); }; };
  let src;
  try {
    const buf = await file.arrayBuffer(), b = new Uint8Array(buf.slice(0, 8)), sig = String.fromCharCode(...b);
    if (!buf.byteLength) return fail('Il file è vuoto', 'Scaricalo di nuovo dal sito della banca.');
    if (sig.startsWith('%PDF')) { const { pdfLines } = await import('./files.js'); const lines = await pdfLines(buf); if (!lines.length) return fail('PDF senza testo', 'È una scansione o un’immagine. Scarica dalla banca il file in formato CSV o Excel.'); const stm = L.cardStatement(lines); src = { pdf: true, stm, moves: stm ? stm.moves : L.pdfToMoves(lines) }; }
    else if (sig.startsWith('PK') || (b[0] === 0xd0 && b[1] === 0xcf)) { const { sheetRows } = await import('./files.js'); src = { rows: sheetRows(buf) }; }
    else { const t = L.decode(buf); if (/<table|<html/i.test(t.slice(0, 3000))) { const { sheetRows } = await import('./files.js'); src = { rows: sheetRows(buf) }; } else src = { rows: L.parseCSV(t) }; }
  } catch (e) {
    return /password/i.test(e?.name + e?.message) ? fail('Il file è protetto da password', 'Salvane una copia senza password, oppure scarica il CSV o l’Excel.') : fail('Non riesco a leggere questo file', 'Servono un CSV, un Excel o un PDF scaricati dalla banca. Se hai provato con il PDF, prova con CSV o Excel.');
  }
  let det = src.rows ? L.detectColumns(src.rows) : null, flip = false, rows = [], shown = 100;
  let isCard = !!src.stm;
  const build = () => { rows = L.prepareRows(st, (src.pdf ? src.moves : L.rowsToMoves(src.rows, det.header, det.map)).map(m => ({ ...m, amt: flip ? -m.amt : m.amt })), isCard); };
  build();
  // Carte di credito: spesso le spese sono scritte senza il meno.
  if (rows.length > 2 && !src.pdf && det.map.amt != null && rows.every(r => r.amt > 0)) { flip = true; isCard = true; build(); }
  const stm = () => { const n = -rows.reduce((s, r) => s + r.amt, 0); return src.stm || { card: '', due: null, total: n, sum: n, last: rows[0]?.date }; };
  const paint = () => {
    const on = rows.filter(r => r.on), sure = rows.filter(r => r.dup === 'sure').length, may = rows.filter(r => r.dup === 'maybe').length, y = box.scrollTop, cols = src.rows ? Math.max(0, ...src.rows.slice(0, 200).map(r => r.length)) : 0;
    const opt = (k, n) => `<label>${n}<select data-col="${k}"><option value="">Nessuna</option>${Array.from({ length: cols }, (_, j) => `<option value="${j}" ${det.map[k] === j ? 'selected' : ''}>${esc(String((det.header >= 0 && src.rows[det.header][j]) || `Colonna ${j + 1}`).slice(0, 30))}</option>`).join('')}</select></label>`;
    const open = $('details', box)?.open ?? (!rows.length || (det && !det.sure));
    box.innerHTML = `${rows.length ? `<p class="lead"><b>${plural(rows.length, 'movimento trovato', 'movimenti trovati')}.</b>${sure ? ` ${plural(sure, 'è già nell’app', 'sono già nell’app')}.` : ''}${may ? ` ${may === 1 ? '1 sembra un doppione' : may + ' sembrano doppioni'}: spunta solo quelli da aggiungere davvero.` : ''}</p>
      <dl class="mini"><div><dt>Entrate</dt><dd>${eur(on.reduce((s, r) => s + Math.max(0, r.amt), 0))}</dd></div><div><dt>Uscite</dt><dd>${eur(on.reduce((s, r) => s - Math.min(0, r.amt), 0))}</dd></div></dl>`
      : `<div class="fail">${ic('triangle-alert')}<h3>Nessun movimento riconosciuto</h3><p>${src.pdf ? 'L’impaginazione di questo PDF non è tra quelle che so leggere. Scarica dalla banca il CSV o l’Excel dei movimenti.' : 'Indica qui sotto quali colonne contengono data, descrizione e importo.'}</p></div>`}
      ${rows.length && !src.stm ? seg('src', [['b', 'Conto'], ['c', 'Carta di credito']], isCard ? 'c' : 'b') : ''}
      ${rows.length && isCard ? cardInfo(stm()) : ''}
      ${src.stm ? '' : src.pdf ? (rows.length ? '<p class="hint">I PDF non sono tutti uguali: controlla che i segni e i totali tornino. Con CSV o Excel la lettura è più sicura.</p>' : '') : `<details ${open ? 'open' : ''}><summary>Colonne del file</summary><div class="cols">${opt('date', 'Data')}${opt('desc', 'Descrizione')}${opt('amt', 'Importo unico')}${opt('out', 'Solo uscite')}${opt('in', 'Solo entrate')}</div></details>`}
      ${rows.length ? `${src.stm ? '' : `<label class="sw"><input type="checkbox" id="flip" ${flip ? 'checked' : ''}><span>Inverti entrate e uscite</span></label>`}
      <ul class="imp">${rows.slice(0, shown).map((r, k) => `<li class="${r.on ? '' : 'off'}"><input type="checkbox" data-r="${k}" ${r.on ? 'checked' : ''} aria-label="Importa ${esc(r.desc)}"><div><b>${esc(r.desc || 'Senza descrizione')}</b><small>${shortDate(r.date)} ${r.date.slice(0, 4)}${r.dup === 'sure' ? ', già presente' : r.dup === 'maybe' ? ', forse già presente' : ''}</small><select data-rc="${k}" aria-label="Categoria">${catOptions(r.amt < 0, r.cat)}</select></div><span class="a ${r.amt > 0 ? 'pos' : ''}">${eur(r.amt, 1)}</span></li>`).join('')}</ul>
      ${rows.length > shown ? `<button class="btn" id="mr">Mostra gli altri ${rows.length - shown}</button>` : ''}
      <button class="btn main stick" id="go" ${on.length ? '' : 'disabled'}>${on.length ? `Importa ${plural(on.length, 'movimento', 'movimenti')}` : 'Niente da importare'}</button>` : ''}`;
    box.scrollTop = y;
  };
  paint();
  box.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.col) { det.map[t.dataset.col] = t.value === '' ? null : +t.value; det.sure = true; build(); paint(); }
    else if (t.id === 'flip') { flip = t.checked; build(); paint(); }
    else if (t.dataset.r) { rows[+t.dataset.r].on = t.checked; paint(); }
    else if (t.dataset.rc) { // la scelta vale per tutte le righe dello stesso esercente
      const r = rows[+t.dataset.rc], k = L.isVague(r.raw) ? '' : L.merchantKey(r.raw); r.cat = t.value; r.taught = true; let n = 0;
      if (k) for (const x of rows) if (x !== r && (x.amt < 0) === (r.amt < 0) && L.merchantKey(x.raw) === k && x.cat !== r.cat) { x.cat = r.cat; n++; }
      if (n) { paint(); toast(`Categoria applicata anche a ${plural(n, 'movimento uguale', 'movimenti uguali')}`); }
    }
  });
  box.addEventListener('click', e => {
    const sg = e.target.closest('[data-act=src]'); if (sg) { isCard = sg.dataset.id === 'c'; build(); paint(); }
    if (e.target.closest('#mr')) { shown = 1e9; paint(); }
    if (e.target.closest('#go')) {
      const on = rows.filter(r => r.on); snap();
      if (st.demo) { st = L.blank(); for (const r of rows) r.dupId = null; }
      if (isCard) L.addStatement(st, stm(), rows); else { for (const r of on) st.mv.push(L.newMove(r, 'imp')); L.linkStatements(st); }
      const again = isCard ? [] : on.filter(r => r.cat === L.TODO).map(r => r.raw);
      if (!isCard && L.relearn(st)) for (const m of st.mv) if (m.cat === L.TODO && again.includes(m.raw)) m.cat = L.guessCat(st, m.raw, m.amt);
      for (const r of rows) if (r.taught && r.cat !== L.TODO) learn(r.raw, r.amt, r.cat);
      const last = on.reduce((m, r) => r.date > m ? r.date : m, ''); d.close(); go('home', { ym: last.slice(0, 7), year: false }); commit(`${plural(on.length, 'movimento importato', 'movimenti importati')}`, true);
    }
  });
}

// ---------- file in uscita ----------
async function giveFile(name, mime, text) {
  if (!PWA) { toast('In questa anteprima non si possono salvare file: funziona nell’app installata.'); return false; }
  if (window.Android?.saveFile) return new Promise(ok => { window.androidSaved = ok; window.Android.saveFile(name, mime, text); });
  const file = new File([text], name, { type: mime });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
async function backup() { const s = { ...st, lastBackup: now }; if (await giveFile(`moneypos-backup-${now}.json`, 'application/json', JSON.stringify(s))) { st.lastBackup = now; commit('Backup creato'); } }
async function restore(f) {
  let n = null; try { n = L.validate(JSON.parse(await f.text())); } catch { /* sotto */ }
  if (!n) return toast('Questo file non è un backup di Mon€yPo$.');
  confirmBox('Ripristinare il backup?', `Contiene ${plural(n.mv.length, 'movimento', 'movimenti')} e sostituisce tutto quello che c’è ora nell’app.`, 'Ripristina', () => { snap(); st = n; theme(st.theme); commit('Backup ripristinato', true); });
}

// ---------- comandi ----------
const CLEAR = { cat: '', kind: '', q: '', tag: '', from: '', to: '', dates: false };
const openDetail = (type, id, within) => { closeTop(); ui.more = false; go('detail', { d: { type, id, ...(within ? { in: within } : {}) }, span: within ? ui.span :  type === 'tag' ? 'a' : ui.year ? 'y' : 'm', hist: type === 'tag' ? 0 : 12 }); };
const endSel = () => { ui.sel = null; settle(); };
function theme(t) { const r = document.documentElement; if (t === 'auto') delete r.dataset.theme; else r.dataset.theme = t; try { localStorage.setItem('mp-theme', t); } catch { /* resta quello del telefono */ } for (const [i, m] of $$('meta[name=theme-color]').entries()) m.content = (t === 'auto' ? i : t === 'dark') ? '#0a3a3c' : '#0b4647'; }
function pickMonth() {
  const y0 = Math.min(+now.slice(0, 4), +st.mv.reduce((d, m) => m.date < d ? m.date : d, now).slice(0, 4)), y1 = Math.max(+now.slice(0, 4), +ui.ym.slice(0, 4)), noYear = ui.tab === 'budget';
  const d = sheet('Scegli il periodo', `<div class="stackb">${Array.from({ length: y1 - y0 + 1 }, (_, i) => y1 - i).map(y => `<div class="yr">${noYear ? `<b>${y}</b>` : `<button data-y="${y}" aria-pressed="${ui.year && ui.ym.startsWith(String(y))}"><b>${y}</b> tutto l’anno</button>`}<div>${MESI.map((m, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}`; return `<button data-m="${k}" aria-pressed="${!ui.year && ui.ym === k}" ${k > now.slice(0, 7) ? 'disabled' : ''}>${m.slice(0, 3)}</button>`; }).join('')}</div></div>`).join('')}</div>`);
  d.addEventListener('click', e => { const m = e.target.closest('[data-m]'), y = e.target.closest('[data-y]'); if (!m && !y) return; Object.assign(ui, m ? { ym: m.dataset.m, year: false } : { ym: `${y.dataset.y}-${y.dataset.y === now.slice(0, 4) ? now.slice(5, 7) : '12'}`, year: true }); if (ui.span !== 'a') ui.span = ui.year ? 'y' : 'm'; d.close(); render(); });
}
const ACT = {
  tab: id => { if (ui.tab === id) return scrollTo({ top: 0, behavior: 'smooth' }); go(id, id === 'list' ? CLEAR : {}); }, back: () => HX.back(),
  todo: () => { closeTop(); go('todo', { todoLimit: 40 }); }, sort: id => { ui.sort = id; render(); }, moretodo: () => { ui.todoLimit += 40; render(); }, group: id => groupSheet(id), accept: acceptHint,
  flow: id => { ui.flow = id; render(); }, by: id => { ui.by = id; render(); }, cat: id => openDetail('cat', id), tag: id => openDetail('tag', id), shop: id => openDetail('shop', id, ui.tab === 'detail' && ui.d.type !== 'shop' ? { type: ui.d.type, id: ui.d.id } : null),
  unscope: () => go('detail', { d: { type: 'shop', id: ui.d.id } }),
  tagedit: () => tagEdit(ui.d.id), catedit: () => catEdit(ui.d.id), shopedit: () => { const w = what(ui.d); groupSheet(ui.d.id, true, w.up ? w.f : null); }, tagsheet: tagsSheet, moretag: () => { ui.limit += 80; render(); }, moreshops: () => { ui.more = true; render(); }, cards: cardsSheet,
  span: id => { ui.span = id; if (id !== 'a') ui.year = id === 'y'; render(); }, hist: id => { ui.hist = +id; render(); }, jump: () => $('#mvs').scrollIntoView({ behavior: 'smooth' }), theme: id => { snap(); st.theme = id; theme(id); commit(); }, pickym: pickMonth,
  dates: () => { ui.dates = !ui.dates; if (!ui.dates) ui.from = ui.to = ''; render(); },
  selstart: () => { const s = HX.s || { i: 0 }; HX.set({ ...s, y: scrollY }); ui.sel = new Set(); HX.push({ i: s.i + 1, ui: view(), sel: 1 }); render(); }, selend: () => { endSel(); render(); }, pick: id => { ui.sel[ui.sel.has(id) ? 'delete' : 'add'](id); render(); },
  selall: () => { const f = filtered(), all = f.every(m => ui.sel.has(m.id)); ui.sel = new Set(all ? [] : f.map(m => m.id)); render(); },
  selday: id => { const f = filtered().filter(m => m.date === id), all = f.every(m => ui.sel.has(m.id)); for (const m of f) ui.sel[all ? 'delete' : 'add'](m.id); render(); },
  selcat: () => ui.sel.size ? catPick(ui.sel) : toast('Seleziona almeno un movimento.'),
  seltag: () => ui.sel.size ? tagPicker([], t => { if (!t.length) return; const n = ui.sel.size; snap(); L.assign(st, [...ui.sel], { tags: t }); endSel(); commit(`Tag aggiunti a ${plural(n, 'movimento', 'movimenti')}`, true); }) : toast('Seleziona almeno un movimento.'),
  edit: id => moveSheet(st.mv.find(m => m.id === id)), rec: id => recSheet(id), addrec: addRec, fixed: () => { closeTop(); go('fixed'); }, budget: () => go('budget'), an: id => { ui.an = id; render(); }, map: id => { ui.map = id; render(); }, sal: id => { ui.sal = +id; render(); }, day: id => { ui.day = ui.day === id ? '' : id; render(); },
  cell: id => { const [c, y] = id.split('|'); ui.ym = y.length === 7 ? y : `${y}-${y === now.slice(0, 4) ? now.slice(5, 7) : '12'}`; ui.year = y.length === 4; openDetail('cat', c); },
  close: closeTop, undo: () => { if (undo) { st = L.validate(JSON.parse(undo)); undo = null; theme(st.theme); $('#toast').hidden = true; commit('Annullato'); } },
  prev: () => step(-1), next: () => step(1), mode: id => { ui.year = id === 'y'; if (ui.span !== 'a') ui.span = ui.year ? 'y' : 'm'; render(); }, gom2: id => { ui.ym = id; ui.year = false; ui.an = 'p'; render(); }, gom: id => { ui.ym = id; ui.year = false; ui.span = 'm'; render(); },
  morelist: () => { ui.limit += 80; $('#lb').innerHTML = listBody(); keep(); },
  import: () => { closeTop(); pickFile('', importFiles, true); }, budgets: budgetsSheet, opening: openingSheet, cats: catsSheet, backup, csv: () => giveFile(`moneypos-movimenti-${now}.csv`, 'text/csv', L.toCSV(st)),
  restore: () => pickFile('', restore), demo: () => { snap(); st = L.demo(now); $('#toast').hidden = true; commit(); },
  'wipe-demo': () => { st = L.blank(); undo = null; commit('Dati di esempio rimossi'); },
  wipe: () => confirmBox('Cancellare tutto?', 'Movimenti, budget e categorie verranno eliminati da questo telefono. Se non hai un backup non potrai recuperarli.', 'Cancella tutto', () => { st = L.blank(); undo = null; theme('auto'); go('home'); commit('Tutto cancellato'); }),
};
const step = n => { ui.ym = shiftYm(ui.ym, ui.year && ui.tab !== 'budget' ? 12 * n : n); ui.limit = 80; render(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset.id); });
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; ui.limit = 80; $('#lb').innerHTML = listBody(); keep(); } });
document.addEventListener('change', e => { if (e.target.id === 'fk') ui.kind = e.target.value; else if (e.target.id === 'fc') ui.cat = e.target.value; else if (e.target.id === 'ft') ui.tag = e.target.value; else if (e.target.id === 'fa') ui.from = e.target.value; else if (e.target.id === 'fb') ui.to = e.target.value; else return; ui.limit = 80; $('#lb').innerHTML = listBody(); keep(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && st && L.today() !== now) { const wasCur = ui.ym === now.slice(0, 7); now = L.today(); if (wasCur) ui.ym = now.slice(0, 7); render(); } });
// Tasto indietro di Android: chiude la finestra o torna al riepilogo.
window.appBack = () => { if (closeTop()) return true; if (ui.sel) { ACT.selend(); return true; } if ((HX.s?.i || 0) > 0) { HX.back(); return true; } return false; };
window.addEventListener('popstate', e => popped(e.state));
try { history.scrollRestoration = 'manual'; const s = history.state; history.replaceState({ i: s?.i || 0, ui: s?.ui || view() }, ''); if (history.state?.i == null) throw 0; } catch { HX = memory(); }

(async () => {
  try { st = await Store.load(); }
  catch { $('#app').innerHTML = `<header class="top"><div class="bar"><span class="sq"></span><h1>Mon€yPo$</h1><span class="sq"></span></div></header><section class="body stackb"><h2>Non riesco ad aprire i dati salvati</h2><p class="hint">Chiudi e riapri l’app. Se succede ancora, ripristina l’ultimo backup.</p><button class="btn main" id="rb">Ripristina un backup</button></section>`; st = L.blank(); $('#rb').onclick = () => pickFile('', restore); return; }
  theme(st.theme); L.setOwn(st);
  if (HX.s?.ui) { Object.assign(ui, HX.s.ui); if (ui.tab === 'detail' && !what(ui.d)) ui.tab = 'home'; }
  render();
  if (PWA && 'serviceWorker' in navigator && !window.Android) {
    const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('È pronta una nuova versione', false, ['Aggiorna', () => location.reload()]); });
  }
})();

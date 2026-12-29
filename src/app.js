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

const VERSION = '1.1';
let st, now = L.today(), undo = null, toastT;
const ui = { tab: 'home', year: false, ym: now.slice(0, 7), q: '', cat: '', kind: '', limit: 80, by: 'cat', tag: '', from: '', to: '', dates: false, sel: null, sort: 'n', todoLimit: 40 };
const cat = id => st.cats.find(c => c.id === id) || { id, name: 'Altro', icon: 'circle-ellipsis', kind: 'out' };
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

// ---------- schermate ----------
const TABS = [['home', 'Riepilogo', 'layout-dashboard'], ['list', 'Movimenti', 'list'], ['add', 'Aggiungi', 'plus'], ['budget', 'Budget', 'target'], ['more', 'Altro', 'ellipsis']];
function render() {
  const y = scrollY;
  $('#nav').innerHTML = TABS.map(([id, n, i]) => id === 'add'
    ? `<button class="plus" data-act="new" aria-label="Aggiungi movimento">${ic(i)}</button>`
    : `<button data-act="tab" data-id="${id}" ${ui.tab === id || (id === 'home' && ['todo', 'tag'].includes(ui.tab)) ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('');
  $('#app').innerHTML = { home, list, budget, more, todo, tag: tagView }[ui.tab]();
  $('#nav').hidden = !!ui.sel;
  charts(); scrollTo(0, y);
}
const periodBar = () => `<div class="period">
  <button class="sq" data-act="prev" aria-label="Periodo precedente">${ic('chevron-left')}</button>
  <h1>${periodName()}</h1>
  <button class="sq" data-act="next" aria-label="Periodo successivo">${ic('chevron-right')}</button></div>`;
const seg = (name, opts, val) => `<div class="seg" role="group">${opts.map(([v, n]) => `<button type="button" data-act="${name}" data-id="${v}" aria-pressed="${v === val}">${n}</button>`).join('')}</div>`;

function home() {
  if (!st.mv.length && !st.rec.length) return `<section class="display empty"><p class="brand">Mon€yPo$</p>
    <h1>Pronto a registrare</h1><p>Aggiungi la prima spesa con il tasto + oppure carica l’estratto conto della tua banca.</p></section>
    <section class="body stackb"><button class="btn main" data-act="import">${ic('file-up')}Carica estratto conto</button>
    <button class="btn" data-act="demo">Prova con dati di esempio</button>
    <p class="hint">CSV, Excel o PDF. Il file viene letto qui sul telefono e non viene inviato a nessuno.</p></section>`;
  const p = period(), t = L.totals(st, p), net = t.in - t.out;
  const prevP = ui.year ? String(+p - 1) : shiftYm(ui.ym, -1);
  const up = upcoming();
  return `<section class="display">${periodBar()}
    ${seg('mode', [['m', 'Mese'], ['y', 'Anno']], ui.year ? 'y' : 'm')}
    <div class="fig"><div class="big"><span>Hai speso</span><strong>${eur(t.out)}</strong></div>
    <dl><div><dt>Entrate</dt><dd>${eur(t.in)}</dd></div><div><dt>Differenza</dt><dd>${eur(net, 1)}</dd></div><div><dt>Saldo totale</dt><dd>${eur(L.balance(st))}</dd></div></dl></div></section>
  <section class="body">
    ${st.demo ? `<div class="note">${ic('triangle-alert')}<p>Stai vedendo dati di esempio.</p><button class="lnk" data-act="wipe-demo">Svuota e inizia</button></div>` : ''}
    ${todoCard()}
    ${ui.year ? '' : `<article><h2>${paceTitle(t.out, prevP)}</h2><div class="chart" data-chart="pace"></div></article>`}
    <article><h2>Dove vanno i soldi</h2>${st.mv.some(m => m.tags) || ui.by === 'tag' ? `<div class="lseg">${seg('by', [['cat', 'Categorie'], ['tag', 'Tag']], ui.by)}</div>` : ''}${ui.by === 'tag' ? tagBars(t) : catBars(t.by, t.out)}</article>
    <article><h2>Entrate e uscite, ${ui.year ? 'mese per mese' : 'ultimi 6 mesi'}</h2>
      <p class="keys"><span class="k in"></span>Entrate <span class="k out"></span>Uscite</p>
      <div class="chart" data-chart="flow"></div>${flowTable()}</article>
    ${up.length ? `<article><h2>In arrivo nei prossimi 30 giorni</h2><ul class="rows">${up.map(u => `<li class="row"><span class="ci">${ic(cat(u.r.cat).icon)}</span><span class="t"><b>${esc(u.r.desc)}</b><small>${shortDate(u.d)}</small></span><span class="a ${u.r.amt > 0 ? 'pos' : ''}">${eur(u.r.amt, 1)}</span></li>`).join('')}</ul></article>` : ''}
  </section>`;
}
function upcoming() {
  const lim = L.addDays(now, 30), out = [];
  for (const r of st.rec) if (!r.paused) for (const d of L.occurrences(r, now, lim)) out.push({ r, d });
  return out.sort((a, b) => a.d < b.d ? -1 : 1);
}
function paceTitle(out, prev) {
  const cur = ui.ym === now.slice(0, 7), pc = L.cumulative(st, prev), n = cur ? Math.min(+now.slice(8), pc.length) : pc.length, ref = pc[n - 1];
  if (!ref) return 'Spesa giorno per giorno';
  const d = out - ref, when = cur ? `di ${monthName(prev)} a questo punto` : `di ${monthName(prev)}`;
  return Math.abs(d) < 100 ? `Stessa spesa ${when}` : `${eur0(Math.abs(d))} ${d > 0 ? 'in più' : 'in meno'} ${when}`;
}
function todoCard() {
  const g = L.groups(st); if (!g.length) return '';
  return `<button class="todo" data-act="todo">${ic('tags')}<span><b>${plural(g.reduce((s, x) => s + x.n, 0), 'movimento da associare', 'movimenti da associare')}</b><small>${plural(g.length, 'descrizione', 'descrizioni')}, le più frequenti per prime</small></span>${ic('chevron-right')}</button>`;
}
function tagBars(t) {
  const e = Object.entries(t.tag).sort((a, b) => b[1] - a[1]), max = Math.max(...e.map(x => x[1]), t.untagged, 1);
  const row = (n, v, act) => `<li><${act ? `button data-act="tag" data-id="${esc(n)}"` : 'div'}><span class="ci">${ic(act ? 'tag' : 'circle-ellipsis')}</span><span class="n">${act ? esc(n) : 'Senza tag'}</span><span class="v">${eur(v)}</span><span class="pc">${Math.round(v / t.out * 100)}%</span><span class="tr ${act ? '' : 'no'}"><i style="width:${Math.max(1, v / max * 100)}%"></i></span></${act ? 'button' : 'div'}></li>`;
  return `${e.length ? `<ul class="bars">${e.map(([n, v]) => row(n, v, 1)).join('')}${t.untagged ? row('', t.untagged) : ''}</ul>` : '<p class="hint">Nessuna spesa con tag in questo periodo.</p>'}
    <p class="hint">Una spesa può avere più tag, quindi la somma può non coincidere con il totale speso.</p>`;
}
function catBars(by, out) {
  const e = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (!e.length) return `<p class="hint">Nessuna spesa in questo periodo.</p>`;
  const max = e[0][1];
  return `<ul class="bars">${e.map(([id, v]) => `<li><button data-act="drill" data-id="${esc(id)}"><span class="ci">${ic(cat(id).icon)}</span><span class="n">${esc(cat(id).name)}</span><span class="v">${eur(v)}</span><span class="pc">${Math.round(v / out * 100)}%</span><span class="tr"><i style="width:${Math.max(1, v / max * 100)}%"></i></span></button></li>`).join('')}</ul>`;
}
const flowMonths = () => ui.year ? Array.from({ length: 12 }, (_, i) => `${ui.ym.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`) : Array.from({ length: 6 }, (_, i) => shiftYm(ui.ym, i - 5));
const flowTable = () => `<details><summary>${ic('table')}Vedi i numeri</summary><table><thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Differenza</th></tr></thead><tbody>${flowMonths().map(m => { const t = L.totals(st, m); return `<tr><td>${cap(monthName(m).slice(0, 3))} ${m.slice(2, 4)}</td><td>${eur0(t.in)}</td><td>${eur0(t.out)}</td><td>${eur0(t.in - t.out)}</td></tr>`; }).join('')}</tbody></table></details>`;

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
  if (!f.length) return `<p class="hint pad">${ui.q || ui.cat || ui.kind || ui.tag || ui.from || ui.to ? 'Nessun movimento corrisponde ai filtri.' : 'Nessun movimento in questo periodo. Usa il tasto + o carica un estratto conto.'}</p>`;
  let h = `<p class="sum"><span>${plural(f.length, 'movimento', 'movimenti')}${ui.q && !ui.from && !ui.to ? ' in tutto l’archivio' : ''}</span><b>${eur(sum, 1)}</b></p>`, day = '';
  for (const m of f.slice(0, ui.limit)) {
    if (m.date !== day) { h += `${day ? '</ul>' : ''}${ui.sel ? `<button class="h3" data-act="selday" data-id="${m.date}">${dayName(m.date)}<span>Seleziona giorno</span></button>` : `<h3>${dayName(m.date)}</h3>`}<ul class="rows">`; day = m.date; }
    const c = cat(m.cat), a = eff(m), on = ui.sel?.has(m.id), dim = c.neutral || (m.card && !a);
    const info = m.card ? (a ? `Carta, restano ${eur(-a)} da dettagliare` : 'Addebito carta, già dettagliato') : `${esc(c.name)}${c.neutral ? ', non conteggiato' : ''}${m.rec ? ', ricorrente' : ''}`;
    h += `<li><button class="row" data-act="${ui.sel ? 'pick' : 'edit'}" data-id="${esc(m.id)}" ${ui.sel ? `aria-pressed="${!!on}"` : ''}><span class="ci ${on ? 'on' : ''}">${ic(on ? 'check' : m.card ? 'credit-card' : c.icon)}</span><span class="t"><b>${esc(m.desc || c.name)}</b><small>${info}</small>${m.tags ? `<span class="tg">${m.tags.map(t => `<i>${esc(t)}</i>`).join('')}</span>` : ''}</span><span class="a ${dim ? 'dim' : m.amt > 0 ? 'pos' : ''}">${eur(m.amt, 1)}</span></button></li>`;
  }
  return h + '</ul>' + (f.length > ui.limit ? `<button class="btn" data-act="morelist">Mostra altri ${Math.min(80, f.length - ui.limit)}</button>` : '');
}
const list = () => { const tags = L.tagList(st); return `<section class="display slim">${ui.sel ? `<div class="period"><button class="sq" data-act="selend" aria-label="Annulla selezione">${ic('x')}</button><h1 id="sn">${ui.sel.size ? plural(ui.sel.size, 'selezionato', 'selezionati') : 'Seleziona movimenti'}</h1><button class="lnk" data-act="selall">Tutti</button></div>` : periodBar()}</section><section class="body">
  <div class="tools"><label class="search">${ic('search')}<input id="q" type="search" placeholder="Cerca in tutti i movimenti" value="${esc(ui.q)}" autocomplete="off" aria-label="Cerca"></label>
  ${ui.sel ? '' : `<button class="sq line" data-act="import" aria-label="Carica estratto conto">${ic('file-up')}</button>`}</div>
  <div class="tools"><select id="fk" aria-label="Tipo"><option value="">Tutto</option><option value="out" ${ui.kind === 'out' ? 'selected' : ''}>Uscite</option><option value="in" ${ui.kind === 'in' ? 'selected' : ''}>Entrate</option></select>
  <select id="fc" aria-label="Categoria"><option value="">Categorie</option>${st.cats.map(c => `<option value="${esc(c.id)}" ${ui.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
  ${tags.length ? `<select id="ft" aria-label="Tag"><option value="">Tag</option><option value="-" ${ui.tag === '-' ? 'selected' : ''}>Senza tag</option>${tags.map(x => `<option ${ui.tag === x.t ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</select>` : ''}</div>
  ${ui.dates ? `<div class="two f dt"><label>Dal<input type="date" id="fa" value="${ui.from}"></label><label>Al<input type="date" id="fb" value="${ui.to}"></label></div>` : ''}
  <div class="links">${ui.sel ? '' : `<button class="lnk" data-act="selstart">Seleziona più movimenti</button>`}<button class="lnk" data-act="dates">${ui.dates ? 'Togli le date' : 'Filtra per date'}</button></div>
  <div id="lb">${listBody()}</div></section>${ui.sel ? `<div class="selbar"><button class="btn" data-act="selcat">${ic('tags')}Categoria</button><button class="btn main" data-act="seltag">${ic('tag')}Tag</button></div>` : ''}`; };

// ---------- da associare ----------
function todo() {
  const g = L.groups(st).sort((a, b) => ui.sort === 'n' ? b.n - a.n || a.sum - b.sum : Math.abs(b.sum) - Math.abs(a.sum)), cov = L.coverage(st), back = `<div class="period"><button class="sq" data-act="tab" data-id="home" aria-label="Indietro">${ic('chevron-left')}</button><h1>Da associare</h1><span class="sq"></span></div>`;
  if (!g.length) return `<section class="display slim">${back}</section><section class="body stackb"><h2>Tutto associato</h2><p class="hint">I prossimi movimenti che l’app non riconosce compariranno qui.</p><button class="btn main" data-act="tab" data-id="home">Vai al riepilogo</button></section>`;
  return `<section class="display">${back}<div class="cov"><p><b>${Math.floor(cov * 100)}%</b> della spesa ha già una categoria</p><span><i style="width:${cov * 100}%"></i></span></div>${seg('sort', [['n', 'Più frequenti'], ['v', 'Più pesanti']], ui.sort)}</section>
  <section class="body"><p class="hint">Tocca una voce e scegli la categoria: vale per tutti i suoi movimenti. Se la proposta è giusta, basta toccarla.</p>
  <ul class="grp">${g.slice(0, ui.todoLimit).map(x => `<li><button class="row" data-act="group" data-id="${esc(x.k)}"><span class="t"><b>${esc(x.name)}</b><small>${plural(x.n, 'movimento', 'movimenti')}${x.vague ? ', possono essere spese diverse' : `, ultimo ${shortDate(x.last)} ${x.last.slice(0, 4)}`}</small></span><span class="a ${x.sum > 0 ? 'pos' : ''}">${eur(x.sum, 1)}</span></button>${x.hint ? `<button class="hintb" data-act="accept" data-id="${esc(x.k)}">${ic(cat(x.hint).icon)}<span>${esc(cat(x.hint).name)}?</span>${ic('check')}</button>` : ''}</li>`).join('')}</ul>
  ${g.length > ui.todoLimit ? `<button class="btn" data-act="moretodo">Mostra altre ${Math.min(40, g.length - ui.todoLimit)} di ${g.length - ui.todoLimit}</button>` : ''}</section>`;
}
function acceptHint(k) {
  const x = L.groups(st).find(g => g.k === k); if (!x?.hint) return;
  snap(); L.assign(st, x.ids, { cat: x.hint, remember: true, key: k }); commit(`${plural(x.n, 'movimento', 'movimenti')} in ${cat(x.hint).name}`, true);
}
// Scheda di un gruppo. all = tutti i movimenti della stessa controparte, anche già associati.
function groupSheet(k, all) {
  const x = L.groups(st, m => L.groupKey(m) === k && !m.card && (all || m.cat === L.TODO))[0]; if (!x) return;
  const mv = st.mv.filter(m => x.ids.includes(m.id)).sort((a, b) => a.date < b.date ? 1 : -1), off = new Set(), eff = L.effective(st), many = mv.length > 1; let tags = [], open = x.vague && many, shown = 60, rem = !x.vague;
  const d = sheet(x.name, '<div id="g" class="stackb"></div>', 'full'), box = $('#g', d);
  const paint = () => {
    const on = mv.filter(m => !off.has(m.id)), sc = $('.in', d).scrollTop;
    box.innerHTML = `<p class="lead"><b>${plural(on.length, 'movimento', 'movimenti')}, ${eur(on.reduce((s, m) => s + eff(m), 0), 1)}</b></p>
      ${x.vague && many ? `<div class="note">${ic('triangle-alert')}<p>Questa descrizione può coprire spese diverse. Togli la spunta a quelle che non c’entrano.</p></div>` : ''}
      <details ${open ? 'open' : ''}><summary>${ic('list')}Controlla i movimenti</summary><ul class="imp chk">${mv.slice(0, shown).map(m => `<li class="${off.has(m.id) ? 'off' : ''}"><input type="checkbox" data-m="${esc(m.id)}" ${off.has(m.id) ? '' : 'checked'} aria-label="Includi"><div><b>${shortDate(m.date)} ${m.date.slice(0, 4)}</b><small class="full">${esc(m.raw || m.desc)}</small></div><span class="a ${m.amt > 0 ? 'pos' : ''}">${eur(m.amt, 1)}</span></li>`).join('')}</ul>${mv.length > shown ? '<button class="btn" id="mm">Mostra tutti</button>' : ''}</details>
      <button class="btn tagb" id="tb">${ic('tag')}${tags.length ? esc(tags.join(', ')) : 'Aggiungi tag (facoltativo)'}</button>
      ${k[1] === '~' ? '' : `<label class="sw"><input type="checkbox" id="rem" ${rem ? 'checked' : ''}><span>Fai lo stesso con i prossimi estratti conto</span></label>`}
      <h3>Scegli la categoria</h3><div class="cgrid">${catsFor(x.k[0] === '-').filter(c => c.id !== 'carta').map(c => `<button data-c="${esc(c.id)}" ${on.length ? '' : 'disabled'} ${all && on.length && on.every(m => m.cat === c.id) ? 'aria-pressed="true"' : ''} class="${x.hint === c.id && !all ? 'sug' : ''}">${ic(c.icon)}<span>${esc(c.name)}</span></button>`).join('')}</div>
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
function tagView() {
  const t = ui.tagv, r = L.totals(st, '', m => m.tags?.includes(t)), mv = st.mv.filter(m => m.tags?.includes(t)).sort((a, b) => a.date < b.date ? 1 : -1), fd = d => `${shortDate(d)} ${d.slice(0, 4)}`;
  return `<section class="display"><div class="period"><button class="sq" data-act="tab" data-id="home" aria-label="Indietro">${ic('chevron-left')}</button><h1>${esc(t)}</h1><button class="sq" data-act="tagedit" aria-label="Modifica tag">${ic('pencil')}</button></div>
    <div class="fig"><div class="big"><span>Speso in tutto</span><strong>${eur(r.out)}</strong></div><dl><div><dt>Movimenti</dt><dd>${mv.length}</dd></div>${r.in ? `<div><dt>Entrate</dt><dd>${eur(r.in)}</dd></div>` : ''}${mv.length ? `<div><dt>Periodo</dt><dd>${mv[0].date === mv.at(-1).date ? fd(mv[0].date) : `${fd(mv.at(-1).date)} – ${fd(mv[0].date)}`}</dd></div>` : ''}</dl></div></section>
    <section class="body"><article><h2>In quali categorie</h2>${catBars(r.by, r.out)}</article><article><h2>Movimenti</h2><ul class="rows">${mv.slice(0, ui.limit).map(m => `<li><button class="row" data-act="edit" data-id="${esc(m.id)}"><span class="ci">${ic(cat(m.cat).icon)}</span><span class="t"><b>${esc(m.desc || cat(m.cat).name)}</b><small>${fd(m.date)}, ${esc(cat(m.cat).name)}</small></span><span class="a ${m.amt > 0 ? 'pos' : ''}">${eur(m.amt, 1)}</span></button></li>`).join('')}</ul>${mv.length > ui.limit ? '<button class="btn" data-act="moretag">Mostra altri</button>' : ''}</article></section>`;
}
function tagEdit(t) {
  const d = sheet('Modifica tag', `<label class="lab">Nome<input id="tn" value="${esc(t)}" maxlength="30" autocomplete="off"></label><div class="two"><button class="btn danger" id="del">Elimina</button><button class="btn main" id="ok">Salva</button></div>`, 'small');
  $('#ok', d).onclick = () => { const n = L.cleanTag($('#tn', d).value); if (!n) return toast('Scrivi un nome per il tag.'); snap(); L.renameTag(st, t, n); if (ui.tagv === t) ui.tagv = st.mv.find(m => m.tags?.some(x => L.norm(x) === L.norm(n)))?.tags.find(x => L.norm(x) === L.norm(n)) || n; if (ui.tag === t) ui.tag = ''; d.close(); commit('Tag salvato', true); };
  $('#del', d).onclick = () => { snap(); L.renameTag(st, t, ''); if (ui.tag === t) ui.tag = ''; ui.tab = ui.tab === 'tag' ? 'home' : ui.tab; d.close(); commit('Tag eliminato, i movimenti restano', true); };
}
function tagsSheet() {
  const l = L.tagList(st), d = sheet('Tag', l.length ? `<ul class="rows">${l.map(x => `<li><button class="row" data-g="${esc(x.t)}"><span class="ci">${ic('tag')}</span><span class="t"><b>${esc(x.t)}</b><small>${plural(x.n, 'movimento', 'movimenti')}</small></span>${ic('chevron-right')}</button></li>`).join('')}</ul>` : '<p class="hint">Non hai ancora tag. Aprendo un movimento, o selezionandone più di uno in Movimenti, puoi aggiungerne quanti vuoi.</p>');
  d.addEventListener('click', e => { const g = e.target.closest('[data-g]'); if (g) { d.close(); ui.tagv = g.dataset.g; go('tag'); } });
}
function catPick(ids) {
  const neg = st.mv.filter(m => ids.has(m.id)).some(m => m.amt < 0), d = sheet(`Categoria per ${plural(ids.size, 'movimento', 'movimenti')}`, `<div class="cgrid">${catsFor(neg).map(c => `<button data-c="${esc(c.id)}">${ic(c.icon)}<span>${esc(c.name)}</span></button>`).join('')}</div>`);
  d.addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (c) { snap(); L.assign(st, [...ids], { cat: c.dataset.c }); ui.sel = null; d.close(); commit(`${plural(ids.size, 'movimento', 'movimenti')} in ${cat(c.dataset.c).name}`, true); } });
}
// ---------- estratti della carta ----------
function cardsSheet() {
  const d = sheet('Carta di credito', '<div id="cs" class="stackb"></div>'), box = $('#cs', d), long = x => `${shortDate(x)} ${x.slice(0, 4)}`;
  const paint = () => { const l = st.stm.slice().sort((a, b) => (a.due || a.last) < (b.due || b.last) ? 1 : -1), eff = L.effective(st);
    box.innerHTML = `<p class="hint">Quando carichi l’estratto della carta, l’addebito mensile viene sostituito dalle singole spese e non conta due volte.</p><button class="btn main" data-act="import">${ic('file-up')}Carica estratti</button><ul class="rows">${l.map(s => { const deb = L.debitOf(st, s.id), left = deb ? -eff(deb) : 0; return `<li class="row"><span class="ci">${ic('credit-card')}</span><span class="t"><b>${s.due ? 'Addebito del ' + long(s.due) : 'Fino al ' + long(s.last)}</b><small>${deb ? (left ? `Abbinato, ${eur(left)} non dettagliati` : 'Abbinato all’addebito in banca') : 'Addebito in banca non ancora caricato'}</small></span><span class="a">${eur(s.total)}</span><button class="sq" data-x="${esc(s.id)}" aria-label="Rimuovi estratto">${ic('trash-2')}</button></li>`; }).join('')}</ul>`; };
  paint(); box.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) confirmBox('Rimuovere questo estratto?', 'Le sue spese vengono tolte e l’addebito in banca torna a contare per intero.', 'Rimuovi', () => { snap(); L.removeStatement(st, x.dataset.x); commit('Estratto rimosso', true); paint(); }); });
}

function budget() {
  const ym = ui.ym, t = L.totals(st, ym), ids = Object.keys(st.budgets), cur = ym === now.slice(0, 7), n = L.daysIn(+ym.slice(0, 4), +ym.slice(5)), pace = cur ? +now.slice(8) / n : null;
  const tot = ids.reduce((s, k) => s + st.budgets[k], 0), sp = ids.reduce((s, k) => s + (t.by[k] || 0), 0), left = tot - sp;
  const y = ui.year; ui.year = false; const bar = periodBar(); ui.year = y;
  if (!ids.length) return `<section class="display slim">${bar}</section><section class="body stackb"><h2>Nessun budget impostato</h2><p class="hint">Scegli quanto vuoi spendere al massimo ogni mese in una o più categorie: qui vedrai quanto ti resta.</p><button class="btn main" data-act="budgets">Imposta i budget</button></section>`;
  const row = k => {
    const b = st.budgets[k], v = t.by[k] || 0, r = v / b, over = v > b, warn = !over && (r >= .9 || (pace && r > pace + .15));
    return `<li><button data-act="drill" data-id="${esc(k)}"><span class="ci">${ic(cat(k).icon)}</span><span class="n">${esc(cat(k).name)}</span><span class="v">${eur0(v)} <small>di ${eur0(b)}</small></span>
      <span class="tr ${over ? 'over' : warn ? 'warn' : ''}"><i style="width:${Math.min(100, r * 100)}%"></i>${pace ? `<em style="left:${pace * 100}%"></em>` : ''}</span>
      <span class="s ${over ? 'over' : warn ? 'warn' : ''}">${over ? ic('triangle-alert') + `Superato di ${eur(v - b)}` : (warn ? ic('triangle-alert') : '') + `Restano ${eur(b - v)}${warn && r < .9 ? ', ma stai andando veloce' : ''}`}</span></button></li>`;
  };
  return `<section class="display">${bar}<div class="fig"><div class="big"><span>${left >= 0 ? (cur ? 'Puoi ancora spendere' : 'Rimasti nel budget') : 'Budget superato di'}</span><strong>${eur(Math.abs(left))}</strong></div>
    <dl><div><dt>Speso</dt><dd>${eur(sp)}</dd></div><div><dt>Budget</dt><dd>${eur(tot)}</dd></div>${cur && left > 0 ? `<div><dt>Al giorno</dt><dd>${eur(Math.floor(left / (n - +now.slice(8) + 1)))}</dd></div>` : ''}</dl></div></section>
    <section class="body"><ul class="bars bud">${ids.sort((a, b) => (t.by[b] || 0) / st.budgets[b] - (t.by[a] || 0) / st.budgets[a]).map(row).join('')}</ul>
    ${pace ? '<p class="hint">La tacca sulla barra segna a che punto del mese siamo.</p>' : ''}<button class="btn" data-act="budgets">Modifica i budget</button></section>`;
}

function more() {
  const recs = st.rec.slice().sort((a, b) => (L.nextDue(a, now) || '9') < (L.nextDue(b, now) || '9') ? -1 : 1);
  const it = (act, icon, t, s, x = '') => `<li><button class="row" data-act="${act}"><span class="ci">${ic(icon)}</span><span class="t"><b>${t}</b><small>${s}</small></span>${x}</button></li>`;
  return `<section class="display slim"><p class="brand">Mon€yPo$</p></section><section class="body">
  <article><h2>Spese ed entrate ricorrenti</h2>${recs.length ? `<ul class="rows">${recs.map(r => { const d = L.nextDue(r, now); return `<li><button class="row" data-act="rec" data-id="${esc(r.id)}"><span class="ci">${ic(cat(r.cat).icon)}</span><span class="t"><b>${esc(r.desc)}</b><small>${L.FREQ[r.freq]}${r.paused ? ', in pausa' : d ? `, prossima ${shortDate(d)}` : ', terminata'}</small></span><span class="a ${r.amt > 0 ? 'pos' : ''}">${eur(r.amt, 1)}</span></button></li>`; }).join('')}</ul>` : '<p class="hint">Affitto, abbonamenti, stipendio: si registrano da soli alla scadenza.</p>'}
  <button class="btn" data-act="rec">${ic('plus')}Aggiungi ricorrente</button></article>
  <article><h2>Organizza</h2><ul class="rows">
  ${it('todo', 'tags', 'Da associare', (n => n ? plural(n, 'movimento senza categoria', 'movimenti senza categoria') : 'Tutto associato')(st.mv.filter(m => m.cat === L.TODO).length))}
  ${it('tagsheet', 'tag', 'Tag', plural(L.tagList(st).length, 'tag', 'tag'))}
  ${it('cards', 'credit-card', 'Carta di credito', st.stm.length ? plural(st.stm.length, 'estratto caricato', 'estratti caricati') : 'Dettaglia l’addebito mensile')}
  ${it('cats', 'tags', 'Categorie', `${st.cats.length} categorie`)}</ul></article>
  <article><h2>Dati</h2><ul class="rows">
  ${it('import', 'file-up', 'Carica estratto conto', 'CSV, Excel o PDF, anche più file insieme')}
  ${it('backup', 'download', 'Salva un backup', st.lastBackup ? `Ultimo: ${shortDate(st.lastBackup)} ${st.lastBackup.slice(0, 4)}` : 'Mai fatto: i dati sono solo su questo telefono')}
  ${it('restore', 'upload', 'Ripristina un backup', 'Sostituisce i dati attuali')}
  ${it('csv', 'table', 'Esporta per Excel', 'Tutti i movimenti in un file CSV')}</ul></article>
  <article><h2>Impostazioni</h2><ul class="rows">
  ${it('opening', 'wallet', 'Saldo di partenza', 'Quanto avevi prima del primo movimento', `<span class="a">${eur(st.opening)}</span>`)}
  ${it('wipe', 'trash-2', 'Cancella tutto', 'Riporta l’app a zero')}</ul></article>
  <p class="hint">Nessun account e nessun collegamento alla banca: tutto resta su questo telefono. Se cancelli l’app perdi i dati, quindi salva un backup ogni tanto.</p><p class="hint">Versione ${VERSION}</p></section>`;
}

// ---------- grafici ----------
const niceMax = v => { if (v <= 0) return 10000; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(k => k * p).find(k => k >= v); };
const short = c => c >= 100000 ? (c / 100000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' mila' : Math.round(c / 100).toString();
const ro = new ResizeObserver(es => { for (const { target: el } of es) if (el.clientWidth > 60 && el.dataset.w !== String(el.clientWidth)) { el.dataset.w = el.clientWidth; (el.dataset.chart === 'pace' ? pace : flow)(el); } });
function charts() { ro.disconnect(); for (const el of $$('[data-chart]')) ro.observe(el); }
function pace(el) {
  const W = el.clientWidth, H = 190, l = 4, r = 8, top = 22, b = 24, cur = ui.ym === now.slice(0, 7), prev = shiftYm(ui.ym, -1);
  let a = L.cumulative(st, ui.ym); const n = a.length, p = L.cumulative(st, prev); if (cur) a = a.slice(0, +now.slice(8)); else if (ui.ym > now.slice(0, 7)) a = a.slice(0, 1);
  const hasPrev = p[p.length - 1] > 0, max = niceMax(Math.max(a[a.length - 1], hasPrev ? p[p.length - 1] : 0)), N = Math.max(n, p.length);
  const X = i => l + i / (N - 1) * (W - l - r), Y = v => H - b - v / max * (H - top - b), path = s => s.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const e = a.length - 1;
  el.innerHTML = `<p class="keys"><span class="k out"></span>${cap(monthName(ui.ym))} ${hasPrev ? `<span class="k old"></span>${cap(monthName(prev))}` : ''}</p>
  <svg width="${W}" height="${H}" role="img" aria-label="Spesa cumulata giorno per giorno">
  ${[.5, 1].map(f => `<line class="grid" x1="${l}" x2="${W - r}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="${l}" y="${Y(max * f) - 5}">${short(max * f)} €</text>`).join('')}
  <line class="base" x1="${l}" x2="${W - r}" y1="${H - b}" y2="${H - b}"/>
  ${[0, 9, 19, N - 1].map((d, i) => `<text x="${X(d)}" y="${H - 7}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${d + 1}</text>`).join('')}
  ${hasPrev ? `<path class="ln old" d="${path(p)}"/>` : ''}<path class="ar" d="${path(a)}L${X(e)} ${H - b}L${X(0)} ${H - b}Z"/><path class="ln out" d="${path(a)}"/><circle class="dot" cx="${X(e)}" cy="${Y(a[e])}" r="4.5"/>
  <line class="cross" y1="${top - 8}" y2="${H - b}" hidden/></svg><div class="tip" hidden></div>`;
  const svg = $('svg', el), tip = $('.tip', el), cr = $('.cross', el);
  const mv = ev => {
    const i = Math.max(0, Math.min(N - 1, Math.round((ev.clientX - svg.getBoundingClientRect().left - l) / (W - l - r) * (N - 1)))), x = X(i);
    cr.removeAttribute('hidden'); cr.setAttribute('x1', x); cr.setAttribute('x2', x); tip.hidden = false;
    tip.innerHTML = `<b>Giorno ${i + 1}</b>${a[i] != null ? `<span><i class="k out"></i>${eur(a[i])}</span>` : ''}${hasPrev && p[i] != null ? `<span><i class="k old"></i>${eur(p[i])}</span>` : ''}`;
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x - tip.offsetWidth / 2)) + 'px';
  };
  svg.onpointermove = svg.onpointerdown = mv; svg.onpointerleave = () => { tip.hidden = true; cr.setAttribute('hidden', ''); };
}
function flow(el) {
  const ms = flowMonths(), d = ms.map(m => L.totals(st, m)), W = el.clientWidth, H = 180, top = 20, b = 24, max = niceMax(Math.max(...d.map(t => Math.max(t.in, t.out)))), L0 = 46, g = (W - L0) / ms.length, w = Math.min(18, (g - 6) / 2), Y = v => H - b - v / max * (H - top - b);
  const bar = (x, v, c) => { const y = Y(v), h = H - b - y; if (h < .5) return ''; const r = Math.min(4, h); return `<path class="${c}" d="M${x} ${H - b}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${H - b}Z"/>`; };
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Entrate e uscite per mese">${[.5, 1].map(f => `<line class="grid" x1="${L0}" x2="${W}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="0" y="${Y(max * f) + 4}">${short(max * f)}</text>`).join('')}
  ${d.map((t, i) => { const c = L0 + g * i + g / 2; return `<g class="fm ${!ui.year && ms[i] === ui.ym ? 'sel' : ''}" data-act="gom" data-id="${ms[i]}"><rect class="hit" x="${L0 + g * i}" y="0" width="${g}" height="${H}"/>${bar(c - w - 1, t.in, 'bi')}${bar(c + 1, t.out, 'bo')}<text x="${c}" y="${H - 7}" text-anchor="middle">${monthName(ms[i]).slice(0, ui.year && W < 420 ? 1 : 3)}</text></g>`; }).join('')}
  <line class="base" x1="${L0}" x2="${W}" y1="${H - b}" y2="${H - b}"/></svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el);
  $$('.fm', el).forEach((n, i) => { n.onpointerenter = () => { tip.hidden = false; tip.innerHTML = `<b>${cap(monthName(ms[i]))}</b><span><i class="k in"></i>${eur(d[i].in)}</span><span><i class="k out"></i>${eur(d[i].out)}</span>`; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, L0 + g * i + g / 2 - tip.offsetWidth / 2)) + 'px'; }; });
  $('svg', el).onpointerleave = () => { tip.hidden = true; };
}

// ---------- finestre ----------
function sheet(title, html, cls = '') {
  const d = document.createElement('dialog'); d.className = 'sheet ' + cls;
  d.innerHTML = `<header><h2>${esc(title)}</h2><button class="sq" data-act="close" aria-label="Chiudi">${ic('x')}</button></header><div class="in">${html}</div>`;
  d.addEventListener('close', () => { const t = $('#toast'); if (d.contains(t)) document.body.append(t); d.remove(); });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); d.focus(); return d;
}
const closeTop = () => { const d = $$('dialog[open]').pop(); if (d) d.close(); return !!d; };
function confirmBox(title, text, yes, fn) {
  const d = sheet(title, `<p>${esc(text)}</p><div class="two"><button class="btn" data-act="close">Annulla</button><button class="btn danger" id="yes">${esc(yes)}</button></div>`, 'small');
  $('#yes', d).onclick = () => { d.close(); fn(); };
}
const fmtTyped = s => { if (!s) return '0'; const [a, b] = s.split(','); return Number(a || 0).toLocaleString('it-IT', { useGrouping: 'always' }) + (b != null ? ',' + b : ''); };
const toTyped = c => { const s = (Math.abs(c) / 100).toFixed(2).replace('.', ','); return s.replace(/,00$/, ''); };

// Inserimento: tastiera da POS. rec = true per una ricorrente.
function entry({ mv, rec }) {
  const o = mv || rec || {}, isRec = rec !== undefined, exists = !!o.id;
  const f = { typed: o.amt ? toTyped(o.amt) : '', neg: o.amt ? o.amt < 0 : true, cat: o.cat || L.TODO, tags: [...(o.tags || [])], touched: exists && o.cat !== L.TODO, fresh: exists };
  const kin = exists && !isRec && !o.card ? st.mv.filter(m => !m.card && L.groupKey(m) === L.groupKey(o)).length : 0, items = o.card ? st.mv.filter(m => m.stm === o.card).length : 0;
  const d = sheet(exists ? (isRec ? 'Modifica ricorrente' : 'Modifica movimento') : (isRec ? 'Nuova ricorrente' : 'Nuovo movimento'), `
    <div class="lcd"><div id="seg"></div><output id="amt"></output></div>
    <div class="two f"><label>Descrizione<input id="desc" value="${esc(o.desc || '')}" placeholder="Es. Bar, benzina" autocomplete="off" maxlength="80" enterkeyhint="done"></label>
    <label>${isRec ? 'Prima scadenza' : 'Data'}<input id="date" type="date" value="${o.start || o.date || (!ui.year && ui.ym < now.slice(0, 7) && !isRec ? now : now)}"></label></div>
    ${isRec ? `<div class="two f"><label>Frequenza<select id="freq">${Object.entries(L.FREQ).map(([k, v]) => `<option value="${k}" ${(o.freq || 'm1') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Ultima scadenza (facoltativa)<input id="end" type="date" value="${o.end || ''}"></label></div>` : ''}
    <div class="chips" id="chips"></div>
    ${isRec ? '' : '<div class="two" id="ex"></div>'}
    ${items ? `<p class="hint">Addebito della carta, dettagliato in ${plural(items, 'spesa', 'spese')}: conta solo la parte che manca.</p>` : ''}
    ${o.raw && o.raw !== o.desc ? `<p class="hint raw">Dalla banca: ${esc(o.raw)}</p>` : ''}
    <div class="pad"><button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button class="kx" data-k="x" aria-label="${exists ? 'Elimina' : 'Chiudi'}">${ic(exists ? 'trash-2' : 'x')}</button>
    <button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button class="kc" data-k="c" aria-label="Cancella ultima cifra">${ic('delete')}</button>
    <button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button class="kv" data-k="v">${ic('check')}Salva</button>
    <button data-k="00">00</button><button data-k="0">0</button><button data-k=",">,</button></div>
    ${isRec && exists ? `<button class="btn" id="pause">${o.paused ? 'Riattiva' : 'Metti in pausa'}</button>` : ''}`, 'entry');
  const draw = () => {
    $('#seg', d).innerHTML = seg('kind', [['out', 'Spesa'], ['in', 'Entrata']], f.neg ? 'out' : 'in');
    $('#amt', d).textContent = (!f.typed ? '' : f.neg ? '−' : '+') + fmtTyped(f.typed) + ' €';
    const cs = catsFor(f.neg, L.TODO).sort((a, b) => (b.id === L.TODO) - (a.id === L.TODO)); if (!cs.some(c => c.id === f.cat)) f.cat = L.TODO;
    const x = $('#chips', d).scrollLeft;
    $('#chips', d).innerHTML = cs.map(c => `<button type="button" data-c="${esc(c.id)}" aria-pressed="${c.id === f.cat}">${ic(c.icon)}<span>${esc(c.name)}</span></button>`).join('');
    $('#chips', d).scrollLeft = x;
    if (!isRec) $('#ex', d).innerHTML = `<button class="btn tagb" id="tb">${ic('tag')}${f.tags.length ? esc(f.tags.join(', ')) : 'Tag'}</button>${kin > 1 ? `<button class="btn tagb" id="kb">${ic('layers')}Tutti e ${kin}</button>` : ''}`;
  };
  draw(); $('#chips [aria-pressed=true]', d)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  const key = k => {
    if (k === 'x') { if (!exists) return d.close(); d.close(); return isRec ? delRec(o) : delMv(o); }
    if (k === 'v') return ok();
    if (f.fresh && k !== 'c') f.typed = ''; f.fresh = false;
    if (k === 'c') f.typed = f.typed.slice(0, -1);
    else if (k === ',') { if (!f.typed.includes(',')) f.typed = (f.typed || '0') + ','; }
    else for (const ch of k) { const [a, b] = f.typed.split(','); if (b != null ? b.length < 2 : a.length < 7) f.typed = f.typed === '0' ? ch : (f.typed || ch !== '0' ? f.typed + ch : '0'); }
    draw();
  };
  const ok = () => {
    const c = L.parseAmount(f.typed.replace(/,$/, '') || '0'), date = $('#date', d).value, desc = $('#desc', d).value.trim();
    if (!c) return toast('Scrivi un importo prima di salvare.');
    if (!date) return toast('Scegli una data.');
    const amt = f.neg ? -c : c; snap();
    if (isRec) {
      const freq = $('#freq', d).value, end = $('#end', d).value || null;
      if (end && end < date) return toast('L’ultima scadenza viene prima della prima.');
      if (exists) { const r = st.rec.find(r => r.id === o.id); if (r.start !== date || r.freq !== freq) r.last = r.last && now; Object.assign(r, { amt, desc: desc || cat(f.cat).name, cat: f.cat, start: date, freq, end }); }
      else st.rec.push({ id: L.uid(), desc: desc || cat(f.cat).name, amt, cat: f.cat, freq, start: date, end, last: null });
      const n = L.postRecurring(st, now); d.close(); return commit(n ? `Ricorrente salvata, ${plural(n, 'movimento registrato', 'movimenti registrati')}` : 'Ricorrente salvata', true);
    }
    let same = null;
    if (exists) {
      const m = st.mv.find(m => m.id === o.id), t = m.raw || desc, ch = m.cat !== f.cat;
      if (ch && f.cat !== L.TODO) learn(t, amt, f.cat);
      Object.assign(m, { amt, date, desc, cat: f.cat }); if (f.tags.length) m.tags = f.tags; else delete m.tags;
      if (ch && f.cat !== L.TODO && !L.isVague(t)) { const k = L.groupKey(m), ids = st.mv.filter(x => x.cat === L.TODO && !x.card && L.groupKey(x) === k).map(x => x.id); if (ids.length) same = { ids, cat: f.cat }; }
    } else { const m = { id: L.uid(), date, amt, desc, cat: f.cat, src: 'man' }; if (f.tags.length) m.tags = f.tags; st.mv.push(m); if (f.picked && desc) learn(desc, amt, f.cat); }
    if (same) { d.close(); commit(); return toast('Movimento aggiornato', false, [`Anche gli altri ${same.ids.length}`, () => { snap(); L.assign(st, same.ids, { cat: same.cat }); commit(`${plural(same.ids.length, 'movimento', 'movimenti')} in ${cat(same.cat).name}`, true); }]); }
    d.close(); commit(exists ? 'Movimento aggiornato' : `${f.neg ? 'Spesa' : 'Entrata'} salvata: ${eur(c)}`, true);
  };
  d.addEventListener('click', e => {
    const k = e.target.closest('[data-k]'), c = e.target.closest('[data-c]'), s = e.target.closest('[data-act=kind]');
    if (k) key(k.dataset.k);
    if (e.target.closest('#tb')) tagPicker(f.tags, t => { f.tags = t; draw(); });
    if (e.target.closest('#kb')) { d.close(); groupSheet(L.groupKey(o), true); }
    if (c) { f.cat = c.dataset.c; f.touched = f.picked = true; draw(); }
    if (s) { f.neg = s.dataset.id === 'out'; draw(); }
  });
  d.addEventListener('keydown', e => {
    if (e.target.matches('input,select')) { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } return; }
    if (/^\d$/.test(e.key)) key(e.key); else if (e.key === ',' || e.key === '.') key(','); else if (e.key === 'Backspace') key('c'); else if (e.key === 'Enter' && !e.target.matches('button')) key('v');
  });
  $('#desc', d).oninput = e => { if (!f.touched) { f.cat = L.guessCat(st, e.target.value, f.neg ? -1 : 1); draw(); $('#chips [aria-pressed=true]', d)?.scrollIntoView({ inline: 'center', block: 'nearest' }); } };
  if (isRec && exists) $('#pause', d).onclick = () => { snap(); const r = st.rec.find(r => r.id === o.id); r.paused = !r.paused; if (!r.paused) r.last = now; d.close(); commit(r.paused ? 'Ricorrente in pausa' : 'Ricorrente riattivata', true); };
}
function learn(desc, amt, c) { if (!L.isVague(desc)) st.learned[L.ruleKey(desc, amt)] = c; }
function delMv(m) { snap(); st.mv = st.mv.filter(x => x.id !== m.id); commit('Movimento eliminato', true); }
function delRec(r) { snap(); st.rec = st.rec.filter(x => x.id !== r.id); commit('Ricorrente eliminata. I movimenti già registrati restano.', true); }

function budgetsSheet() {
  const d = sheet('Budget mensili', `<p class="hint">Lascia vuoto dove non vuoi un limite.</p><div class="blist">${st.cats.filter(c => c.kind === 'out' && !c.sys).map(c => `<label>${ic(c.icon)}<span>${esc(c.name)}</span><input inputmode="decimal" data-b="${esc(c.id)}" value="${st.budgets[c.id] ? toTyped(st.budgets[c.id]) : ''}" placeholder="–" aria-label="Budget ${esc(c.name)}"><span>€</span></label>`).join('')}</div><button class="btn main stick" id="ok">Salva i budget</button>`);
  $('#ok', d).onclick = () => {
    const b = {}; for (const i of $$('[data-b]', d)) { if (!i.value.trim()) continue; const v = L.parseAmount(i.value); if (v == null || v < 0) { i.focus(); return toast('Importo non valido: usa solo cifre e virgola.'); } if (v) b[i.dataset.b] = v; }
    snap(); st.budgets = b; d.close(); commit('Budget salvati', true);
  };
}
function openingSheet() {
  const d = sheet('Saldo di partenza', `<p class="hint">Il saldo totale è questa cifra più tutte le entrate, meno tutte le uscite.</p><label class="lab">Importo in euro<input id="op" inputmode="text" value="${(st.opening < 0 ? '-' : '') + toTyped(st.opening)}"></label><button class="btn main" id="ok">Salva</button>`, 'small');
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
    for (const x of [...st.mv, ...st.rec]) if (x.cat === id) x.cat = to; delete st.budgets[id]; for (const k in st.learned) if (st.learned[k] === id) delete st.learned[k];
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
    const miss = ok.filter(s => !L.debitOf(st, L.stmId(s))).length; ui.year = false; if (ok[0]) ui.ym = ok[0].last.slice(0, 7); d.close(); go('home');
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
      <ul class="imp">${rows.slice(0, shown).map((r, k) => `<li class="${r.on ? '' : 'off'}"><input type="checkbox" data-r="${k}" ${r.on ? 'checked' : ''} aria-label="Importa ${esc(r.desc)}"><div><b>${esc(r.desc || 'Senza descrizione')}</b><small>${shortDate(r.date)} ${r.date.slice(0, 4)}${r.dup === 'sure' ? ', già presente' : r.dup === 'maybe' ? ', forse già presente' : ''}</small><select data-rc="${k}" aria-label="Categoria">${catsFor(r.amt < 0, L.TODO).map(c => `<option value="${esc(c.id)}" ${c.id === r.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div><span class="a ${r.amt > 0 ? 'pos' : ''}">${eur(r.amt, 1)}</span></li>`).join('')}</ul>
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
      for (const r of rows) if (r.taught && r.cat !== L.TODO) learn(r.raw, r.amt, r.cat);
      const last = on.reduce((m, r) => r.date > m ? r.date : m, ''); ui.ym = last.slice(0, 7); ui.year = false; ui.tab = 'home';
      d.close(); scrollTo(0, 0); commit(`${plural(on.length, 'movimento importato', 'movimenti importati')}`, true);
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
  confirmBox('Ripristinare il backup?', `Contiene ${plural(n.mv.length, 'movimento', 'movimenti')} e sostituisce tutto quello che c’è ora nell’app.`, 'Ripristina', () => { snap(); st = n; L.postRecurring(st, now); commit('Backup ripristinato', true); });
}

// ---------- comandi ----------
const clearF = () => Object.assign(ui, { cat: '', kind: '', q: '', tag: '', from: '', to: '', dates: false });
const go = (tab) => { ui.tab = tab; ui.limit = 80; scrollTo(0, 0); render(); scrollTo(0, 0); };
const ACT = {
  tab: id => { if (id === 'list' && ui.tab !== 'list') clearF(); ui.sel = null; go(id); },
  todo: () => { closeTop(); ui.todoLimit = 40; go('todo'); }, sort: id => { ui.sort = id; render(); }, moretodo: () => { ui.todoLimit += 40; render(); }, group: id => groupSheet(id), accept: acceptHint,
  by: id => { ui.by = id; render(); }, tag: id => { ui.tagv = id; go('tag'); }, tagedit: () => tagEdit(ui.tagv), tagsheet: tagsSheet, moretag: () => { ui.limit += 80; render(); }, cards: cardsSheet,
  dates: () => { ui.dates = !ui.dates; if (!ui.dates) ui.from = ui.to = ''; render(); },
  selstart: () => { ui.sel = new Set(); render(); }, selend: () => { ui.sel = null; render(); }, pick: id => { ui.sel[ui.sel.has(id) ? 'delete' : 'add'](id); render(); },
  selall: () => { const f = filtered(), all = f.every(m => ui.sel.has(m.id)); ui.sel = new Set(all ? [] : f.map(m => m.id)); render(); },
  selday: id => { const f = filtered().filter(m => m.date === id), all = f.every(m => ui.sel.has(m.id)); for (const m of f) ui.sel[all ? 'delete' : 'add'](m.id); render(); },
  selcat: () => ui.sel.size ? catPick(ui.sel) : toast('Seleziona almeno un movimento.'),
  seltag: () => ui.sel.size ? tagPicker([], t => { if (!t.length) return; const n = ui.sel.size; snap(); L.assign(st, [...ui.sel], { tags: t }); ui.sel = null; commit(`Tag aggiunti a ${plural(n, 'movimento', 'movimenti')}`, true); }) : toast('Seleziona almeno un movimento.'),
  new: () => entry({}), edit: id => entry({ mv: st.mv.find(m => m.id === id) }), rec: id => entry({ rec: id ? st.rec.find(r => r.id === id) : null }),
  close: closeTop, undo: () => { if (undo) { st = L.validate(JSON.parse(undo)); undo = null; $('#toast').hidden = true; commit('Annullato'); } },
  prev: () => step(-1), next: () => step(1), mode: id => { ui.year = id === 'y'; render(); }, gom: id => { ui.ym = id; ui.year = false; render(); },
  drill: id => { if (id === L.TODO && ui.tab === 'home') return ACT.todo(); const t = ui.tab === 'tag' ? ui.tagv : ''; clearF(); ui.cat = id; if (t) { ui.tag = t; ui.dates = true; ui.from = st.mv.reduce((d, m) => m.tags?.includes(t) && m.date < d ? m.date : d, now); } if (ui.tab === 'budget') ui.year = false; go('list'); }, morelist: () => { ui.limit += 80; $('#lb').innerHTML = listBody(); },
  import: () => { closeTop(); pickFile('', importFiles, true); }, budgets: budgetsSheet, opening: openingSheet, cats: catsSheet, backup, csv: () => giveFile(`moneypos-movimenti-${now}.csv`, 'text/csv', L.toCSV(st)),
  restore: () => pickFile('', restore), demo: () => { snap(); st = L.demo(now); $('#toast').hidden = true; commit(); },
  'wipe-demo': () => { st = L.blank(); undo = null; commit('Dati di esempio rimossi'); },
  wipe: () => confirmBox('Cancellare tutto?', 'Movimenti, budget, ricorrenti e categorie verranno eliminati da questo telefono. Se non hai un backup non potrai recuperarli.', 'Cancella tutto', () => { st = L.blank(); undo = null; ui.tab = 'home'; commit('Tutto cancellato'); }),
};
const step = n => { ui.ym = shiftYm(ui.ym, ui.year && ui.tab !== 'budget' ? 12 * n : n); ui.limit = 80; render(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset.id); });
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; ui.limit = 80; $('#lb').innerHTML = listBody(); } });
document.addEventListener('change', e => { if (e.target.id === 'fk') ui.kind = e.target.value; else if (e.target.id === 'fc') ui.cat = e.target.value; else if (e.target.id === 'ft') ui.tag = e.target.value; else if (e.target.id === 'fa') ui.from = e.target.value; else if (e.target.id === 'fb') ui.to = e.target.value; else return; ui.limit = 80; $('#lb').innerHTML = listBody(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && st && L.today() !== now) { const wasCur = ui.ym === now.slice(0, 7); now = L.today(); if (wasCur) ui.ym = now.slice(0, 7); if (L.postRecurring(st, now)) commit(); else render(); } });
// Tasto indietro di Android: chiude la finestra o torna al riepilogo.
window.appBack = () => { if (closeTop()) return true; if (ui.sel) { ACT.selend(); return true; } if (ui.tab !== 'home') { go('home'); return true; } return false; };

(async () => {
  try { st = await Store.load(); }
  catch { $('#app').innerHTML = `<section class="display slim"><p class="brand">Mon€yPo$</p></section><section class="body stackb"><h2>Non riesco ad aprire i dati salvati</h2><p class="hint">Chiudi e riapri l’app. Se succede ancora, ripristina l’ultimo backup.</p><button class="btn main" id="rb">Ripristina un backup</button></section>`; st = L.blank(); $('#rb').onclick = () => pickFile('', restore); return; }
  if (L.postRecurring(st, now)) Store.save(st).catch(() => {});
  render();
  if (PWA && 'serviceWorker' in navigator && !window.Android) {
    const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('È pronta una nuova versione', false, ['Aggiorna', () => location.reload()]); });
  }
})();

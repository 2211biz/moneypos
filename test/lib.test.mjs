import * as L from '../src/lib.js'; import assert from 'node:assert/strict'; import test from 'node:test';
test('importi', () => { for (const [a, b] of [['1.234,56', 123456], ['-1.234,56', -123456], ['1,234.56', 123456], ['12,00-', -1200], ['(45,10)', -4510], ['+ 1.500,00 €', 150000], ['1.500', 150000], ['12.5', 1250], ['−3,20', -320], ['abc', null], ['', null], [-12.3, -1230], ['EUR 9,99', 999]]) assert.equal(L.parseAmount(a), b, String(a)); });
test('date', () => { for (const [a, b] of [['05/12/2026', '2026-12-05'], ['5.1.26', '2026-01-05'], ['2026-12-05 10:22:01', '2026-12-05'], ['12 dic 2026', '2026-12-12'], ['31/02/2026', null], [46361, '2026-12-05'], ['1.234,56', null]]) assert.equal(L.parseDate(a), b, String(a)); assert.equal(L.addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(L.addMonths('2026-12-15', -12), '2025-12-15'); });
test('ricorrenti: rilevate, stimate, mai nei calcoli', () => {
  const st = L.blank(), add = (d, amt, raw, cat = 'bollette', src = 'imp') => st.mv.push({ id: L.uid(), date: d, amt, raw, desc: L.cleanDesc(raw), cat, src }), D = n => 'ADDEBITO DIRETTO CORE RCUR Prg.Car.: 26334 NERI MARIO IT670010 ' + n + ' - 26C018 - BNLIITRRXXX';
  for (let i = 0; i < 12; i++) { const y = L.addMonths('2026-01-01', i).slice(0, 7); add(y + '-05', i < 9 ? -4990 : -5490, D('VER ISURE ITALIA SRL')); add(y + '-15', -6000 - i * 300, D('Engie Italia S.p.A.')); add(y + '-10', 200000, 'BONIFICO STIPENDIO ACME SRL', 'stipendio'); for (const d of ['02', '09', '16', '23']) add(`${y}-${d}`, -640, 'Pagamenti C/O F01289 MENSA CARTA N. 4', 'ristoranti'); if (i < 6) add(y + '-20', -1299, D('Vecchia Rivista SRL')); if (i % 2) add(y + '-18', -8000, D('Acqua Roma SpA')); }
  add('2026-12-28', -100, 'x');
  const before = L.balance(st), R = L.recurring(st), f = n => R.find(x => x.name.toLowerCase().includes(n));
  assert.deepEqual([f('isure').p, f('isure').amt, f('isure').sure, f('isure').up.from], [1, -5490, true, 4990]); assert.equal(f('engie').sure, false); assert.equal(f('acqua').p, 2); assert.equal(f('mensa'), undefined); assert.equal(f('rivista').live, false); assert.ok(R.some(x => x.amt === 200000));
  const E = L.expected(R, '2026-12-28'); assert.ok(E.every(x => x.ym === '2026-12' || x.ym === '2027-01')); assert.equal(E.filter(x => x.r === f('isure')).map(x => x.date).join(), '2027-01-05'); assert.equal(E.some(x => x.r === f('acqua')), false); assert.equal(L.balance(st), before);
  st.fix.hide.push(f('isure').id); assert.equal(L.expected(L.recurring(st), '2026-12-28').some(x => /isure/i.test(x.r.name)), false);
});
test('csv dare/avere con preambolo', () => {
  const rows = L.parseCSV('Conto corrente;IT00X\nPeriodo;01/12/2026 - 28/12/2026\n\nData contabile;Data valuta;Dare;Avere;Descrizione\n02/12/2026;01/12/2026;-45,90;;"PAGAMENTO POS 01/12/2026 ORE 18:32 ESSELUNGA MILANO; CARTA *1234"\n10/12/2026;10/12/2026;;1.850,00;BONIFICO STIPENDIO DICEMBRE\n;;;;Saldo finale\n');
  const d = L.detectColumns(rows), m = L.rowsToMoves(rows, d.header, d.map); assert.equal(d.sure, true); assert.deepEqual(m.map(x => [x.date, x.amt]), [['2026-12-02', -4590], ['2026-12-10', 185000]]);
  const st = L.blank(); assert.equal(L.guessCat(st, m[0].raw, -1), 'alimentari'); assert.equal(L.guessCat(st, m[1].raw, 1), 'stipendio'); assert.match(L.cleanDesc(m[0].raw), /^Esselunga Milano/);
});
test('csv app estera, annullati esclusi', () => {
  const rows = L.parseCSV('Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-12-01 10:00:00,2026-12-02 11:00:00,"Bar, Roma",-3.50,0.00,EUR,COMPLETED,100.00\nCARD_PAYMENT,Current,2026-12-03 10:00:00,,Netflix,-13.99,0.00,EUR,REVERTED,86\n');
  const d = L.detectColumns(rows), m = L.rowsToMoves(rows, d.header, d.map); assert.deepEqual(m, [{ date: '2026-12-02', amt: -350, raw: 'Bar, Roma' }]);
});
test('senza intestazione', () => { const rows = L.parseCSV('01/12/2026;Farmacia Comunale;-12,40\n02/12/2026;Conad City;-33,10\n'); const d = L.detectColumns(rows); assert.deepEqual(L.rowsToMoves(rows, d.header, d.map).map(x => x.amt), [-1240, -3310]); });
test('doppioni uno a uno', () => {
  const ex = [{ id: 'a', date: '2026-12-01', amt: -120, raw: 'Bar X', src: 'imp' }, { id: 'b', date: '2026-12-05', amt: -4590, desc: 'spesa', src: 'man' }];
  const r = L.markDuplicates(ex, [{ date: '2026-12-01', amt: -120, raw: 'BAR X' }, { date: '2026-12-01', amt: -120, raw: 'BAR X' }, { date: '2026-12-07', amt: -4590, raw: 'ESSELUNGA' }, { date: '2026-12-20', amt: -4590, raw: 'ESSELUNGA' }]);
  assert.deepEqual(r.map(x => x.dup), ['sure', undefined, 'maybe', undefined]);
});
test('totali, giroconti esclusi, backup', () => {
  const st = L.blank(); st.opening = 1000; st.mv = [{ id: '1', date: '2026-12-01', amt: -500, cat: 'casa', desc: 'a' }, { id: '2', date: '2026-12-01', amt: -9000, cat: 'giroconti', desc: 'b' }, { id: '3', date: '2026-12-02', amt: 700, cat: 'stipendio', desc: '=c' }];
  const t = L.totals(st, '2026-12'); assert.equal(t.out, 500); assert.equal(t.in, 700); assert.equal(L.balance(st), -7800); assert.equal(L.cumulative(st, '2026-12').at(-1), 500);
  assert.deepEqual(L.totals(L.validate(JSON.parse(JSON.stringify(st))), '2026-12'), t); assert.equal(L.validate({ a: 1 }), null); assert.match(L.toCSV(st), /'=c/);
});
const POS = n => `Pagamenti paesi UE DEL 15/12/26 IN ITALIA A ROMA Valuta EUR Paese Italia C/O F01289 ${n} CARTA N. 400000******0000 - CIRCUITO VISA`;
test('esercenti: nome dopo C/O, negozi diversi restano diversi', () => {
  assert.equal(L.cleanDesc(POS('MENSA UFFICI')), 'Mensa Uffici'); assert.notEqual(L.merchantKey(POS('MENSA UFFICI')), L.merchantKey(POS('LA BOTTEGA')));
  assert.notEqual(L.merchantKey('RISTORANTE PIZZERIA DA GINO'), L.merchantKey('RISTORANTE PIZZERIA IL GOLFO')); assert.equal(L.merchantKey('Paypal Steam 35314369001'), L.merchantKey('Paypal Steam 40293577330'));
  assert.equal(L.merchantKey('BONIFICO A FAVORE DI MARIO ROSSI CAUSALE CENA'), 'mariorossi'); assert.ok(L.isVague('BONIFICO A FAVORE DI MARIO ROSSI') && L.isVague('PAYPAL') && !L.isVague(POS('LA BOTTEGA')));
});
test('da associare: gruppi, regola futura, proposta', () => {
  const st = L.blank(); st.mv = L.prepareRows(st, [1, 2, 3].map(d => ({ date: `2026-12-0${d}`, amt: -600, raw: POS('MENSA UFFICI') })).concat({ date: '2026-12-04', amt: -900, raw: POS('XYZ') }), false).map(r => L.newMove(r, 'imp'));
  const g = L.groups(st).find(x => x.n === 3); assert.equal(g.hint, 'ristoranti'); assert.equal(g.sum, -1800);
  L.assign(st, g.ids, { cat: 'alimentari', tags: ['Lavoro'], remember: true, key: g.k }); assert.equal(L.groups(st).length, 1);
  const r = L.prepareRows(st, [{ date: '2026-12-20', amt: -600, raw: POS('MENSA UFFICI') }], false)[0]; assert.equal(r.cat, 'alimentari'); assert.deepEqual(r.tags, ['Lavoro']);
});
test('tag: più tag per spesa, categorie = totale', () => {
  const st = L.blank(); st.mv = [{ id: '1', date: '2026-12-01', amt: -500, cat: 'casa', desc: 'a', tags: ['A', 'B'] }, { id: '2', date: '2026-12-01', amt: -300, cat: 'svago', desc: 'b' }];
  const t = L.totals(st, '2026-12'); assert.equal(Object.values(t.by).reduce((a, b) => a + b), t.out); assert.deepEqual(t.tag, { A: 500, B: 500 }); assert.equal(t.untagged, 300);
  L.renameTag(st, 'A', 'b'); assert.deepEqual(st.mv[0].tags, ['b']); L.renameTag(st, 'b', ''); assert.equal(st.mv[0].tags, undefined);
});
const ln = (...a) => ({ items: a.map(([x, s]) => ({ x, r: x + s.length * 4, s })) });
const PDF = [ln([28, 'Gentile Cliente, di seguito il suo estratto conto Nexi']), ln([150, 'QUESTO MESE LE SARANNO ADDEBITATI'], [390, 'Euro 112,00']), ln([150, 'In data'], [375, '15 Dicembre 2026']), ln([34, 'CARTA NUMERO **** **** **** 1234']),
  ln([34, '31/10/26'], [77, 'Debito residuo al mese precedente'], [383, '0,00']), ln([77, 'Imposta di bollo'], [384, '2,00']), ln([76, 'TOTALE ADDEBITO SUL SUO C/C'], [377, '112,00']), ln([76, 'Debito residuo al 30/11/2026'], [383, '0,00']), ln([34, 'DETTAGLIO DEI SUOI MOVIMENTI']),
  ln([34, 'Data'], [75, 'Descrizione'], [339, 'Importo in Euro'], [417, 'Importo in altre valute']), ln([34, '03/11/26'], [75, 'Paypal Steam 35314369001'], [370, '90,00']), ln([34, '05/11/26'], [75, 'Negozio Estero'], [370, '30,00'], [457, '33,00 USD'], [521, '0,89']), ln([34, '20/11/26'], [75, 'Rimborso Negozio'], [370, '-10,00']), ln([75, 'TOTALE SPESE'], [366, '110,00'])];
test('carta: estratto letto, addebito non contato due volte', () => {
  const s = L.cardStatement(PDF); assert.deepEqual([s.card, s.due, s.total, s.sum, s.moves.length], ['1234', '2026-12-15', 11200, 11200, 4]); assert.equal(s.moves[1].raw, 'Negozio Estero');
  for (const first of ['banca', 'carta']) {
    const st = L.blank(), bank = () => { st.mv.push(...L.prepareRows(st, [{ date: '2026-12-16', amt: -11200, raw: 'ADDEBITO DIRETTO SDD NEXI PAYMENTS' }], false).filter(r => r.on).map(r => L.newMove(r, 'imp'))); L.linkStatements(st); }, card = () => L.addStatement(st, s, L.prepareRows(st, s.moves, true));
    if (first === 'banca') { bank(); assert.equal(st.mv[0].cat, 'carta'); assert.equal(L.totals(st, '2026-12').by.carta, 11200); card(); } else { card(); bank(); }
    assert.equal(L.balance(st), -11200); assert.equal(L.totals(st, '2026-12').out, 0); assert.equal(L.totals(st, '2026-11').out - L.totals(st, '2026-11').in, 11200);
    assert.equal(card(), 0); assert.equal(st.mv.length, 5); // ricaricato: nessun doppione
    st.mv = st.mv.filter(m => m.raw !== 'Negozio Estero'); assert.equal(L.balance(st), -11200); assert.equal(L.totals(st, '2026-12').by.carta, 3000); // manca una voce: resta da dettagliare
    const back = L.validate(JSON.parse(JSON.stringify(st))); assert.equal(L.balance(back), -11200); L.removeStatement(back, L.stmId(s)); assert.equal(back.mv.length, 1); assert.equal(L.balance(back), -11200);
  }
});
test('carta: spesa già scritta a mano non raddoppia', () => {
  const st = L.blank(), s = L.cardStatement(PDF); st.mv = [{ id: 'a', date: '2026-11-03', amt: -9000, desc: 'Steam', cat: 'svago', src: 'man' }, { id: 'b', date: '2026-12-15', amt: -11200, desc: 'nexi', raw: 'NEXI', cat: 'carta', src: 'imp' }];
  assert.equal(L.addStatement(st, s, L.prepareRows(st, s.moves, true)), 3); assert.equal(L.balance(st), -11200); assert.equal(L.totals(st, '2026-12').out, 0);
});

test('saldo: le spese della carta contano solo con l’addebito', () => {
  const st = L.blank(), s = L.cardStatement(PDF); st.opening = 100000; st.mv = [{ id: 'a', date: '2026-12-01', amt: -1000, desc: 'x', raw: 'X', cat: 'casa', src: 'imp' }];
  L.addStatement(st, s, L.prepareRows(st, s.moves, true)); assert.equal(L.balance(st), 99000); assert.equal(L.pendingCard(st), 11200); assert.ok(L.totals(st, '2026-11').out > 0);
  st.mv.push({ id: 'b', date: '2026-12-15', amt: -11200, desc: 'nexi', raw: 'NEXI', cat: 'carta', src: 'imp' }); L.linkStatements(st); assert.equal(L.balance(st), 87800); assert.equal(L.pendingCard(st), 0);
  const old = L.blank(); L.addStatement(old, s, L.prepareRows(old, s.moves, true)); old.mv.push({ id: 'c', date: '2027-03-01', amt: -5, desc: '', cat: 'casa', src: 'imp' }); assert.equal(L.pendingCard(old), 0); // vecchio estratto senza addebito: non è "in arrivo"
});
test('rimborsi: seguono la categoria scelta', () => {
  const st = L.blank(); st.mv = [{ id: '1', date: '2026-12-01', amt: -8000, cat: 'shopping', desc: 's', src: 'imp' }, { id: '2', date: '2026-12-09', amt: 8000, cat: 'shopping', desc: 's', src: 'imp' }];
  let t = L.totals(st, '2026-12'); assert.deepEqual([t.out, t.in, t.by.shopping, L.balance(st)], [0, 0, 0, 0]);
  st.mv[1].cat = 'rimborsi'; t = L.totals(st, '2026-12'); assert.deepEqual([t.out, t.in, L.balance(st)], [8000, 8000, 0]);
  const raw = POS('AMAZON'); assert.equal(L.guessCat(st, raw, 500), L.TODO); assert.equal(L.hint(st, raw, 500), 'shopping'); assert.equal(L.guessCat(st, 'BONIFICO STIPENDIO', 500), 'stipendio'); assert.equal(L.hint(st, 'BONIFICO DA MARIO ROSSI', 500), null);
});
test('di solito: media dei 12 mesi completi', () => {
  const st = L.blank(), mk = (date, amt, cat = 'casa') => st.mv.push({ id: L.uid(), date, amt, cat, desc: '', src: 'imp' });
  mk('2025-10-20', -99900); // primo mese, parziale: escluso
  for (let i = 0; i < 14; i++) { const y = L.addMonths('2025-11-01', i); if (y.startsWith('2026-05')) continue; mk(y, -1000); mk(y.slice(0, 8) + '20', -(i + 1) * 100, 'svago'); mk(y.slice(0, 8) + '10', 5000, 'stipendio'); }
  const ms = L.refMonths(st, '2026-12'); assert.equal(ms.length, 11); assert.ok(!ms.includes('2026-05') && !ms.includes('2025-10') && ms.includes('2025-12'));
  const u = L.usual(st, '2026-12'); assert.equal(u.by.casa, 1000); assert.equal(u.in, 5000); assert.equal(u.out, u.by.casa + u.by.svago); assert.equal(L.usual(st, '2026-12', 15).out, 1000);
  assert.equal(L.usualCurve(st, '2026-12', 'out').at(-1), u.out); assert.equal(L.usual(st, '2026-01'), null); // meno di 3 mesi
  assert.equal(L.series(st, m => m.cat === 'casa', 'out').find(x => x.ym === '2026-05').v, 0);
});
test('tag creati senza movimenti', () => { const st = L.blank(); st.tags = ['Casa nuova']; assert.equal(L.tagList(L.validate(JSON.parse(JSON.stringify(st))))[0].t, 'Casa nuova'); L.renameTag(st, 'Casa nuova', ''); assert.equal(L.tagList(st).length, 0); });

test('bonifici: persone o causali diverse non si uniscono', () => {
  const k = L.merchantKey, B = 'DISPOSIZIONE BONIFICO SEPA ORDINARIO FILIALE CENTRALE ';
  assert.notEqual(k(B + 'ROSSI MARIO AFFITTO'), k(B + 'VERDI ANNA REGALO')); assert.equal(k('BONIFICO A FAVORE DI ROSSI MARIO CAUSALE AFFITTO GENNAIO'), k('BONIFICO A FAVORE DI ROSSI MARIO CAUSALE AFFITTO MARZO'));
  assert.equal(k('BONIFICO BENEF. ROSSI MARIO CAUSALE X'), 'rossimario'); assert.ok(L.isVague(B + 'ROSSI MARIO'));
});

test('addebiti diretti: ogni società per conto suo, senza formato fisso', () => {
  const D = n => 'ADDEBITO DIRETTO CORE RCUR Prg.Car.: 26334 071-255 Mario Neri IT670010 ' + n + ' - BNLIITRRXXX', k = L.merchantKey, st = L.blank();
  st.mv = ['VER ISURE ITALIA SRL', 'Engie Italia S.p.A.', 'Fastweb SpA', 'Sky Italia srl'].map((n, i) => ({ id: 'a' + i, date: '2026-12-01', amt: -100, raw: D(n), desc: '', cat: 'casa', src: 'imp' }));
  L.learnOwn(st); assert.deepEqual(st.own, ['mario', 'neri']); L.setOwn(st);
  assert.equal(k(D('VER ISURE ITALIA SRL')), k('Sdd VERISURE ITALIA S.R.L. mandato 77')); assert.notEqual(k(D('Engie Italia S.p.A.')), k(D('Fastweb SpA')));
  assert.equal(L.cleanDesc('ADDEBITO DIRETTO SEPA creditore 123 NERI MARIO Palestra Sole rif 88123'), 'Palestra Sole'); assert.equal(L.cleanDesc('BONIFICO A FAVORE DI NERI ANNA CAUSALE X'), 'Neri Anna');
  assert.equal(L.cleanDesc('ADDEBITO BONIFICO DA HOME BANKING COND.V.VERDI 26/30 Bonifico Disposto in: Internet Coor.Benef.: IT74 W076 0103 Banca Destinataria: 07601/032-BPPIITRRXXX Cro: 0000028 RISCALDAMENTO'), 'Cond.V.Verdi'); L.setOwn(L.blank());
});

test('dalla 1.2.1: gruppi mescolati separati, regole e categorie al sicuro', () => {
  const D = n => 'ADDEBITO DIRETTO CORE RCUR Prg.Car.: 26334 Mario Neri IT670010 ' + n + ' - BNLIITRRXXX', mk = (id, n, cat, desc) => ({ id, date: '2026-12-01', amt: -100, raw: D(n), desc: desc || D(n).slice(0, 80), cat, src: 'imp' });
  const old = { ...L.blank(), v: 2, rec: [], learned: { '-rcur prg': 'bollette' }, mv: [mk('1', 'Engie Italia S.p.A.', 'bollette'), mk('2', 'Engie Italia S.p.A.', 'bollette'), mk('3', 'VER ISURE ITALIA SRL', 'casa', 'Allarme'), mk('4', 'Fastweb SpA', 'bollette')] }; old.opening = 500;
  const st = L.validate(JSON.parse(JSON.stringify(old)));
  assert.equal(st.v, 3); assert.deepEqual(st.mv.map(m => m.cat), ['bollette', 'bollette', 'casa', 'bollette']); assert.deepEqual(st.mv.map(m => m.desc), ['Engie Italia', 'Engie Italia', 'Allarme', 'Fastweb']); assert.equal(L.balance(st), 100);
  assert.equal(L.guessCat(st, D('Engie Italia S.p.A.'), -1), 'bollette'); assert.equal(L.guessCat(st, D('VER ISURE ITALIA SRL'), -1), L.TODO); assert.equal(L.guessCat(st, D('Sconosciuta SRL'), -1), L.TODO); L.setOwn(L.blank());
});

test('novità: i negozi del primo estratto carta non sono "nuovi"', () => {
  const st = L.blank(), add = (d, raw, src) => st.mv.push({ id: L.uid(), date: d, amt: -500, raw, desc: raw, cat: 'svago', src });
  for (let i = 0; i < 12; i++) add(L.addMonths('2026-01-03', i), 'Libreria Sole', 'imp'); add('2026-12-04', 'Gelateria Luna', 'imp'); add('2026-11-20', 'Negozio Carta', 'card');
  assert.deepEqual(L.novelty(st, '2026-12').fresh.map(x => x.name), ['Gelateria Luna']); add('2026-05-01', 'Altro Carta', 'card'); assert.equal(L.novelty(st, '2026-12').fresh.length, 2);
});

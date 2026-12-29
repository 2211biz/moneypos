import * as L from '../src/lib.js'; import assert from 'node:assert/strict'; import test from 'node:test';
test('importi', () => { for (const [a, b] of [['1.234,56', 123456], ['-1.234,56', -123456], ['1,234.56', 123456], ['12,00-', -1200], ['(45,10)', -4510], ['+ 1.500,00 €', 150000], ['1.500', 150000], ['12.5', 1250], ['−3,20', -320], ['abc', null], ['', null], [-12.3, -1230], ['EUR 9,99', 999]]) assert.equal(L.parseAmount(a), b, String(a)); });
test('date', () => { for (const [a, b] of [['05/12/2026', '2026-12-05'], ['5.1.26', '2026-01-05'], ['2026-12-05 10:22:01', '2026-12-05'], ['12 dic 2026', '2026-12-12'], ['31/02/2026', null], [46361, '2026-12-05'], ['1.234,56', null]]) assert.equal(L.parseDate(a), b, String(a)); assert.equal(L.addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(L.addMonths('2026-12-15', -12), '2025-12-15'); });
test('ricorrenti', () => {
  const st = L.blank(); st.rec = [{ id: 'r', desc: 'Affitto', amt: -65000, cat: 'casa', freq: 'm1', start: '2026-10-31', end: null, last: null }];
  st.mv = [{ id: 'x', date: '2026-12-02', amt: -65000, desc: 'bonifico', cat: 'casa', src: 'imp' }];
  assert.equal(L.postRecurring(st, '2026-12-29'), 1); assert.deepEqual(st.mv.map(m => m.date).sort(), ['2026-10-31', '2026-12-02']); // nov 30 collegata a dic 2
  assert.equal(L.postRecurring(st, '2026-12-29'), 0); assert.equal(L.postRecurring(st, '2026-12-31'), 1); assert.equal(L.nextDue(st.rec[0], '2026-12-31'), '2027-01-31');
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
  const t = L.totals(st, '2026-12'); assert.equal(t.out, 500); assert.equal(t.in, 700); assert.equal(L.balance(st), 1200); assert.equal(L.cumulative(st, '2026-12').at(-1), 500);
  assert.deepEqual(L.totals(L.validate(JSON.parse(JSON.stringify(st))), '2026-12'), t); assert.equal(L.validate({ a: 1 }), null); assert.match(L.toCSV(st), /'=c/);
});

// Lettura di Excel e PDF: caricato solo quando si importa un file.
import { read, utils } from '@e965/xlsx';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
globalThis.pdfjsWorker = worker;

export function sheetRows(buf) {
  const wb = read(new Uint8Array(buf), { type: 'array', cellFormula: false, cellHTML: false });
  let best = [];
  for (const n of wb.SheetNames) {
    const rows = utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '', blankrows: false });
    if (rows.length > best.length) best = rows;
  }
  return best;
}

export async function pdfLines(buf) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent();
    const its = items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], r: i.transform[4] + i.width, h: Math.abs(i.transform[3]) || 8 }));
    its.sort((a, b) => b.y - a.y || a.x - b.x);
    let row = null;
    for (const i of its) {
      if (!row || Math.abs(row.y - i.y) > i.h * 0.45) lines.push(row = { y: i.y, items: [] });
      row.items.push(i);
    }
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    // unisce i frammenti attaccati della stessa parola o frase
    const out = [];
    for (const i of l.items) {
      const q = out[out.length - 1], gap = q ? i.x - q.r : 99;
      if (q && gap < i.h * 0.7) { q.s += (gap > i.h * 0.12 && !/\s$/.test(q.s) ? ' ' : '') + i.s; q.r = i.r; } else out.push({ ...i });
    }
    l.items = out;
  }
  return lines;
}

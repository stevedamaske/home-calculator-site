// Checks the quote reader in public/app.js (the block between "quote parser" markers) against samples.json:
// text pdf.js pulled from two sample Loan Estimates, lender emails and texts, and OCR-style slips. No dependencies.
//   node scripts/quotes/test.mjs
// With PDFs (needs `npm i pdfjs-dist`), prints what the page would read from each one:
//   node scripts/quotes/test.mjs path/to/LoanEstimate.pdf …
import { readFileSync } from 'node:fs';
const here = p => new URL(p, import.meta.url);
const app = readFileSync(here('../../public/app.js'), 'utf8');
const a = app.indexOf('  const QP = (() => {'), b = app.indexOf('  // ===== end quote parser =====');
if (a < 0 || b < 0) throw new Error('quote parser markers not found in app.js');
const QP = new Function(app.slice(a, b) + '\nreturn QP;')();

let fails = 0;
for (const c of JSON.parse(readFileSync(here('samples.json'), 'utf8'))){
  const got = QP.parse(c.text, { ocr: !!c.ocr }), bad = [];
  if (got.length !== c.expect.length) bad.push(`expected ${c.expect.length} quote(s), got ${got.length}`);
  c.expect.forEach((e, i) => Object.entries(e).forEach(([k, v]) => { const g = got[i] ? (got[i][k] === undefined ? null : got[i][k]) : undefined; if (g !== v) bad.push(`#${i + 1} ${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(g)}`); }));
  if (c.preapproval){ const pa = QP.preapproval(c.text) || {}; Object.entries(c.preapproval).forEach(([k, v]) => { if (pa[k] !== v) bad.push(`pre-approval ${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(pa[k])}`); }); }
  console.log((bad.length ? 'FAIL ' : 'ok   ') + c.name + (bad.length ? '\n       ' + bad.join('\n       ') : ''));
  fails += bad.length ? 1 : 0;
}

const pdfs = process.argv.slice(2).filter(f => /\.pdf$/i.test(f));
if (pdfs.length){
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const f of pdfs){
    const doc = await lib.getDocument({ data: new Uint8Array(readFileSync(f)), isEvalSupported: false, disableFontFace: true }).promise;
    const pages = [];
    for (let i = 1; i <= Math.min(doc.numPages, 6); i++) pages.push(QP.linesFromItems((await (await doc.getPage(i)).getTextContent()).items));
    const text = pages.join('\n\f\n');
    if (process.env.SHOW_TEXT) console.log(text);
    console.log(f, JSON.stringify(QP.parse(text), null, 1));
  }
}
process.exit(fails ? 1 : 0);

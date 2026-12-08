// גרסה 170 — חשבונית זיכוי בקליטה, בלחיצות אמיתיות: Chromium, רוחב טלפון (390px), הדף עצמו.
// קליטה מצילום של שלושה ניירות (שירות הסריקה מוחלף: שתי תעודות משלוח סינתטיות, ו"חש. זיכוי" על ארגזים שהכותרת שלו לא נקראה
// והסיכום שלו במינוס — כמו ב-8.12) → הכרטיס בקליטה: בלי "הפרש" ובלי "הקלד עם הסיכום המחושב", כפתור ירוק אחד → לחיצה →
// "תעודת חזרות מצילום" עם ההסבר שהיא תצא מהקליטה → "שמור תעודת חזרות" → חזרה לקליטה עם שתי התעודות, מאותה קריאה, בלי הכפתור,
// ובדיקת המחירים רצה. Firebase מוחלף; כל רשת חיצונית חסומה.
// מה שנבדק בכל מסך: בלי שגיאות דף, בלי גלילה לצדדים, הכפתורים בתוך רוחב המסך ויעד מגע של 44px לפחות.
// הרצה: node tools/credit-receiving-browser.mjs (Playwright + Chromium; TNUVA_CHROMIUM — נתיב לדפדפן; TNUVA_CSS — עיצוב מלא
// שנבנה מקומית (Tailwind) במקום העיצוב המינימלי שכאן; TNUVA_SHOTS — תיקייה לצילומי מסך; TNUVA_TEST_ROOT — אפליקציה אחרת)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = process.env.TNUVA_TEST_ROOT || fileURLToPath(new URL('../', import.meta.url));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const moduleSource = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import[\s\S]*?from "https:\/\/www\.gstatic\.com\/firebasejs\/[^"\n]+";\n/gm, '');
const products = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', barcode: '7290004131074', price: 5.36 },
  { id: 'oat', name: 'משקה שיבולת שועל 1 ליטר', barcode: '7290110325619', price: 8.82 },
  { id: 'top', name: 'יופלה און טופ פצפוצים 157 גרם', barcode: '7290110326210', price: 3.69 },
  { id: 'cream', name: 'שמנת חמוצה 15% 200 מ"ל', barcode: '72963746', price: 2.1 },
  { id: 'cheese', name: 'גבינה לבנה 5% 250 גרם', barcode: '7290004127329', price: 4.5 },
  { id: 'crate-a', name: 'ארגז תנובה א', barcode: '59259', price: 15.1 },
  { id: 'crate-b', name: 'ארגז תנובה ב', barcode: '59549', price: 22 },
  { id: 'crate-c', name: 'ארגז תנובה ג', barcode: '59631', price: 13.5 }
];
const promos = [{ id: 'drinks', name: 'משקה 15%', pct: 15, start: '2026-12-01', end: '2026-12-31', minQty: 1, minUnit: 'unit', type: 'receipt', productIds: ['oat'] }];
const r2 = n => Math.round(n * 100) / 100;
// כמו ב-credit-in-receiving.test.mjs
function goods(spec) {
  const rows = spec.map(([id, q]) => { const p = products.find(x => x.id === id);
    return { section: 'items', sourcePage: 1, lineNumber: null, code: p.barcode.length > 8 ? p.barcode.slice(-8).replace(/^0+/, '') : p.barcode,
      description: p.name, quantity: q, unitPriceExVat: p.price, lineTotalExVat: r2(q * p.price), promoStar: id === 'oat', confidence: .9 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0));
  const oat = spec.find(s => s[0] === 'oat'), promo = oat ? r2(8.82 * .15 * oat[1]) : 0;
  return { noteIndex: 0, docType: 'invoice', docDate: '08/12/2026', pageCount: 1, vatPct: 18, rows, confidence: .9,
    itemsSectionTotalExVat: gross, itemsPrintedLines: spec.length, returnsSectionTotalExVat: null, returnsPrintedLines: null,
    promoDiscountExVat: promo, subtotalExVat: r2(gross - promo), warnings: [] };
}
const crate = (lineNumber, code, description, quantity, unit) => ({ section: 'items', sourcePage: 1, lineNumber, code, description, quantity,
  unitPriceExVat: unit, lineTotalExVat: r2(quantity * unit), promoStar: false, confidence: .9 });
const PAPERS = [goods([['milk', 96], ['oat', 4], ['cream', 10], ['top', 6]]), goods([['cheese', 12], ['milk', 10]]),
  { noteIndex: 0, docType: 'invoice', docDate: '08/12/2026', pageCount: 1, vatPct: 18,
    rows: [crate(1, '59259', 'ארגז תנובה א', 10, 15.1), crate(2, '59549', 'ארגז תנובה ב', 6, 22), crate(3, '59631', 'ארגז תנובה ג', 4, 13.5)],
    itemsSectionTotalExVat: -337, itemsPrintedLines: 3, returnsSectionTotalExVat: null, returnsPrintedLines: null, promoDiscountExVat: null,
    subtotalExVat: -337, vatAmount: -60.66, totalInclVat: -397.66, roundingDiff: 0, confidence: .86, warnings: [] }];

const setup = `
const initializeApp = () => ({}), getAuth = () => ({ currentUser: { getIdToken: async () => 'test' } }), signInAnonymously = async () => ({}), onAuthStateChanged = () => {};
const initializeFirestore = () => ({}), getFirestore = () => ({}), persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({});
const collection = () => ({}), onSnapshot = () => () => {}, doc = (_db, ...p) => p.join('/'), getDoc = async () => ({ exists: () => false, data: () => null }), getDocFromServer = getDoc;
window.cloudWrites = [];
const deleteDoc = async () => {}, addDoc = async () => ({ id: 'x' }), updateDoc = async (ref, data) => { window.cloudWrites.push(['update', ref, data]); }, setDoc = async (ref, data) => { window.cloudWrites.push(['set', ref, data]); };
const writeBatch = () => ({ set(ref, data) { window.cloudWrites.push(['set', ref, data]); }, update(ref, data) { window.cloudWrites.push(['update', ref, data]); }, delete() {}, commit: async () => {} });
const query = () => ({}), orderBy = () => ({}), limit = () => ({}), getDocs = async () => ({ docs: [] }), getDocsFromServer = getDocs, where = () => ({}), deleteField = () => ({});
const runTransaction = async (_db, body) => body({ get: async () => ({ exists: () => false, data: () => null }), set: (ref, data) => window.cloudWrites.push(['set', ref, data]), update: (ref, data) => window.cloudWrites.push(['update', ref, data]), delete: () => {} });
`;
const replay = `
products = ${JSON.stringify(products)}; promos = ${JSON.stringify(promos)}; receipts = []; returns = [];
todayStr = () => '2026-12-08';
openReceivingScanner = () => {};
window.scanRequests = 0;
window.fetch = async (url, options) => {
  if (String(url).endsWith('/health')) return new Response(JSON.stringify({ ok: true, keyConfigured: true, serviceVersion: 20, photoFirst: true }), { status: 200 });
  if (!String(url).endsWith('/scan')) throw new Error('External network is forbidden in the browser check: ' + url);
  window.scanRequests++;
  const sent = String(options && options.body || ''), papers = ${JSON.stringify(PAPERS)};
  const index = papers.findIndex((p, i) => sent.includes('UEFQRVI' + i));
  return new Response(JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'credit-receiving-browser-' + index,
    scan: { warnings: [], documents: index >= 0 ? [papers[index]] : [] } }), { status: 200 });
};
setView('receiving');
aiScanDocuments = [0, 1, 2].map(i => ({ noteIndex: i, amount: null, units: null, lines: null,
  pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVI' + i, orientationConfirmed: true }] }));
// (המשתנים של המודול אינם גלובליים — הבדיקה ניגשת אליהם רק דרך t)
window.t = { view: () => currentView, docs: () => aiScanDocuments.length, state: () => receiptPaperScanState, step: () => retPaper && retPaper.step,
  saved: () => returns.filter(r => r.fromPaper).map(r => [r.creditStatus, r.creditNoteTotal, r.fromPaper.source]),
  audit: () => { const a = receiptPriceAudit(); return { complete: a.complete, docs: a.documents.map(d => d.index) }; },
  scan: () => tnuvaStartPaperScan() };
window.t.loaded = true;
`;
const css = `.hidden{display:none!important}.min-h-\\[44px\\]{min-height:44px}.flex{display:flex}.block{display:block}.fixed{position:fixed}.absolute{position:absolute}.relative{position:relative}
.inset-x-0{left:0;right:0}.bottom-0{bottom:0}.top-1{top:.25rem}.left-1{left:.25rem}.z-20{z-index:20}.z-40{z-index:40}.flex-1{flex:1}.flex-\\[2\\]{flex:2}.items-center{align-items:center}.justify-center{justify-content:center}.justify-between{justify-content:space-between}
.gap-1\\.5{gap:.375rem}.gap-2{gap:.5rem}.w-full{width:100%}.w-9{width:2.25rem}.h-9{height:2.25rem}.w-14{width:3.5rem}.h-28{height:7rem}.w-7{width:1.75rem}.h-7{height:1.75rem}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.overflow-x-auto{overflow-x:auto}
.p-3{padding:.75rem}.p-4{padding:1rem}.p-6{padding:1.5rem}.py-3{padding-top:.75rem;padding-bottom:.75rem}.py-3\\.5{padding-top:.875rem;padding-bottom:.875rem}.py-2\\.5{padding-top:.625rem;padding-bottom:.625rem}.px-3{padding-left:.75rem;padding-right:.75rem}.mb-2{margin-bottom:.5rem}.mb-3{margin-bottom:.75rem}.mb-24{margin-bottom:6rem}.mt-2{margin-top:.5rem}
.space-y-2>*+*{margin-top:.5rem}.rounded-xl{border-radius:.75rem}.rounded-2xl{border-radius:1rem}.rounded-lg{border-radius:.5rem}.border{border:1px solid #cbd5e1}.border-2{border:2px solid #cbd5e1}.border-t{border-top:1px solid #cbd5e1}
.bg-white{background:#fff}.bg-emerald-600{background:#059669;color:#fff}.bg-blue-600{background:#2563eb;color:#fff}.bg-amber-500{background:#f59e0b;color:#fff}.bg-slate-100{background:#f1f5f9}.bg-slate-200{background:#e2e8f0}.bg-amber-50{background:#fffbeb}.bg-rose-50{background:#fff1f2}
.text-xs{font-size:.75rem}.text-sm{font-size:.875rem}.text-base{font-size:1rem}.text-2xl{font-size:1.5rem}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}.font-bold{font-weight:700}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body{margin:0;font:16px Arial}button,input{font:inherit;box-sizing:border-box;max-width:100%}img{max-width:100%}details>summary{list-style:none;cursor:pointer}main{padding:10px}`;
const page0 = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="(?:manifest|preconnect)")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + (process.env.TNUVA_CSS ? fs.readFileSync(process.env.TNUVA_CSS, 'utf8') : css) + '</style></head>');
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const file = req.url === '/' ? null : path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page0); return; }
  if (/\.js$/.test(file) && fs.existsSync(file) && !/sw\.js$/.test(file)) { res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.end(fs.readFileSync(file)); return; }
  res.statusCode = 404; res.end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.TNUVA_CHROMIUM, args: ['--no-sandbox'] });
const shots = process.env.TNUVA_SHOTS;
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const inWidth = box => !!box && box.x >= 0 && box.x + box.width <= 390 + 1;
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.TNUVA_SCALE || 1), locale: 'he-IL' });
  await context.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort());
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e && e.stack || e)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|net::|Failed to load resource|favicon|bad HTTP response code .* fetching the script/.test(m.text())) errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.t && window.t.loaded, null, { timeout: 15000 }).catch(e => { throw new Error('הדף לא עלה: ' + errors.join(' | ') + ' — ' + e.message); });
  const snap = async (name, fullPage) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png'), fullPage: !!fullPage }); };
  const noSideScroll = async where => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, where + ': אין גלילה לצדדים');
  const tappable = async (locator, where) => { await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox(); assert.ok(box && box.height >= 44 && box.width >= 44, where + ': יעד מגע של 44px — ' + JSON.stringify(box)); assert.ok(inWidth(box), where + ': בתוך רוחב המסך — ' + JSON.stringify(box)); return box; };

  // 1. הקליטה: שלושה ניירות נקראים, הזיכוי עוצר אותה — עם כפתור ירוק אחד, בלי "הפרש" ובלי "הקלד עם הסיכום המחושב"
  await page.evaluate(() => t.scan());
  await page.waitForFunction(() => t.state() === 'failed' || t.state() === 'ok', null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.scanRequests), 3, 'קריאה אחת לכל נייר');
  assert.equal(await page.evaluate(() => t.state()), 'failed', 'הזיכוי עוצר את הקליטה עד שהוא יוצא ממנה');
  const green = page.locator('#app [data-role="rc-credit-to-returns"][data-doc="2"]');
  assert.equal(await green.count(), 1, 'הכפתור הירוק בקליטה');
  assert.equal(flat(await green.innerText()), 'שמור את תעודה 3 כתעודת חזרות · ₪337.00');
  await tappable(green, 'הכפתור הירוק');
  const screen = flat(await page.locator('#app').innerText());
  assert.ok(!/הפרש ₪674|אחד משני המספרים נקרא שגוי|הקלד עם הסיכום המחושב/.test(screen), 'בלי כרטיס החשבון על הזיכוי: ' + screen.slice(0, 400));
  assert.equal(await page.locator('#app [data-role="rc-anchor-entry"]').count(), 0);
  assert.ok(!/צריך לבחור מוצר/.test(screen), 'הארגזים שבזיכוי אינם מבקשים לבחור מוצר');
  assert.ok(screen.includes('שמור אותה כתעודת חזרות (הכפתור הירוק למעלה): היא תצא מהקליטה, והבדיקה כאן תרוץ לבד.'), 'בדיקת המחירים אומרת מה לעשות');
  assert.ok(!screen.includes('אין כאן מה לעשות'), 'ולא "אין כאן מה לעשות"');
  await noSideScroll('הקליטה עם הזיכוי');
  await snap('1-receiving-credit', true);

  // 2. לחיצה על הכפתור הירוק → "תעודת חזרות מצילום", מאותה קריאה, עם ההסבר שהיא תצא מהקליטה
  await green.click();
  await page.waitForFunction(() => t.view() === 'returnsPaper', null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => t.step()), 'review');
  assert.equal(await page.evaluate(() => window.scanRequests), 3, 'בלי קריאה נוספת לשירות');
  const note = page.locator('#app [data-rp-from-receiving]');
  assert.equal(flat(await note.innerText()), 'נפתח מהקליטה: בשמירה חשבונית הזיכוי יוצאת מהקליטה, וחוזרים לקליטה להמשיך עם שאר התעודות — בלי לצלם שוב.');
  assert.ok(inWidth(await note.boundingBox()), 'ההסבר בתוך רוחב המסך');
  await noSideScroll('תעודת החזרות מהקליטה');
  await snap('2-returns-paper', true);

  // 3. "שמור תעודת חזרות" → חזרה לקליטה, עם שתי התעודות, בלי הכפתור, ובדיקת המחירים רצה
  const save = page.locator('#app [data-role="ret-paper-save"]');
  await tappable(save, '"שמור תעודת חזרות"');
  await save.click();
  await page.waitForFunction(() => t.view() === 'receiving', null, { timeout: 15000 });
  const sets = (await page.evaluate(() => window.cloudWrites)).filter(w => w[0] === 'set' && /\/returns\//.test(w[1]));
  assert.equal(sets.length, 1, 'נכתבה תעודת חזרות אחת');
  assert.equal(sets[0][2].creditStatus, 'ok'); assert.equal(sets[0][2].creditNoteTotal, 337); assert.equal(sets[0][2].fromPaper.source, 'receiving');
  assert.deepEqual(await page.evaluate(() => t.saved()), [['ok', 337, 'receiving']]);
  assert.equal(await page.evaluate(() => t.docs()), 2, 'חשבונית הזיכוי יצאה מהקליטה');
  assert.equal(await page.evaluate(() => t.state()), 'ok', 'הקליטה ממשיכה');
  assert.equal(await page.evaluate(() => window.scanRequests), 3, 'שתי התעודות האחרות מאותה קריאה');
  assert.equal(await page.locator('#app [data-role="rc-credit-to-returns"], #app [data-role="rc-credit-drop"]').count(), 0, 'הכפתור לא נשאר');
  assert.deepEqual(await page.evaluate(() => t.audit()), { complete: true, docs: [0, 1] });
  assert.ok(flat(await page.locator('#app').innerText()).includes('המחירים שנבדקו תואמים'), 'בדיקת המחירים רצה לבד');
  await noSideScroll('הקליטה אחרי השמירה');
  await snap('3-receiving-after', true);
  assert.deepEqual(errors, [], 'שגיאות דף');
  await context.close();
  console.log('תנובה: Chromium 390px, לחיצות אמיתיות — קליטה של שלושה ניירות שאחד מהם "חש. זיכוי" שנקרא כחשבונית במינוס: כפתור ירוק אחד (בלי "הפרש" ובלי "הקלד עם הסיכום המחושב"), "תעודת חזרות מצילום" עם ההסבר, "שמור תעודת חזרות" — תעודה אחת, "אומתה", חזרה לקליטה עם שתי התעודות מאותה קריאה, והמחירים נבדקו; בלי שגיאות דף ובלי גלילה לצדדים');
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

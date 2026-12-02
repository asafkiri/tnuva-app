// v168 — האחוז שחושב מהתעודה לכמה מוצרים בכוכבית, בדפדפן אמיתי (Chromium, רוחב טלפון 390px), בלי רשת חיצונית ובלי Firebase — כמו
// paper-promo-browser.mjs. הקליטה נבנית קודם בקוד של האפליקציה עצמה (receipt-scan-harness: תעודה של 5 שורות מ-1.12, בשתיים מהן
// כוכבית על מוצרים שאין להם מבצע במערכת — 8 ו-4 יח׳ ב-₪8.82, ₪15.87 מהנחת הסיכום, 15% על שתיהן) ונכנסת לדפדפן דרך הטיוטה שבזיכרון
// הטלפון; התעודה השמורה — מהכתיבה של אותה קליטה, כשנשמרה פתוחה. מה שנבדק בדום אמיתי:
// 1. הרשימה שורה-שורה: על שתי השורות ההודעה עם האחוז ואיך חושב, והכפתור "פתח מבצע ל-2 המוצרים" (יעד מגע של 44px, בתוך הכרטיס).
//    לחיצה אמיתית פותחת את החלון מעל חלון הבדיקה, עם 15%, החודש של התעודה, השם והחשבון מוצר-מוצר; החלון כולו בתוך המסך והכפתור
//    שלו נראה בלי גלילה; הפוקוס על הכפתור. "פתח מבצע" — מבצע אחד לשני המוצרים, ושתי השורות מאשרות.
// 2. מסך הקליטה (המסך שבצילום של בעל העסק): בכרטיס "למה הבדיקה עדיין לא הושלמה?" האחוז כתוב, והכפתור "פתח מבצע 15% ל-2 המוצרים"
//    (44px) פותח את אותו חלון; "פתח מבצע חדש למוצר" פותח את העורך עם 15%.
// 3. בלי לפתוח: "סיום" → מסך ההשוואה; הכרטיס "חסר מבצע במאגר" על שני המוצרים, והכפתור שלו פותח את אותו חלון; אחרי השמירה —
//    "הכול תואם — המשך".
// 4. התעודה שנשמרה פתוחה: "מה לעשות עכשיו" — מבצע אחד על 2 מוצרים; "פתח מבצע" → שתי השורות במחיר המבצע, "אומתה".
// בכל הדפים: בלי שגיאות דף ובלי גלילה לצדדים.
// הרצה: node tools/promo-percent-browser.mjs (Playwright + Chromium; TNUVA_CHROMIUM — נתיב לדפדפן, TNUVA_SHOTS — תיקייה לצילומי מסך,
// TNUVA_CSS — קובץ עיצוב מלא שנבנה מקומית (Tailwind), במקום העיצוב המינימלי שכאן; שלושתם אופציונליים)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('../', import.meta.url));
const products = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', code: '8', barcode: '7290000000008', price: 5.36, posPrice: 6.9 },
  { id: 'oat', name: 'משקה שיבולת שועל 1 ליטר', code: '15', barcode: '7290000000015', price: 8.82, posPrice: 14.9 },
  { id: 'hazel', name: 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', code: '22', barcode: '7290000000022', price: 8.82, posPrice: 14.9 },
  { id: 'cottage', name: 'קוטג׳ 5% 250 גרם', code: '39', barcode: '7290000000039', price: 4.6, posPrice: 6.5 },
  { id: 'soy', name: 'משקה סויה מועשר 1 ליטר', code: '46', barcode: '7290000000046', price: 7.32, posPrice: 11.9 }
];
// מה שיש במערכת ב-1.12: רק מבצעי נובמבר (הסתיימו ב-30.11)
const NOV = { start: '2026-11-01', end: '2026-11-30', minQty: 1, minUnit: 'unit', cartonSize: null, type: 'receipt' };
const promos = [{ id: 'p-soy-nov', name: 'משקה 15% · ₪7.67', pct: 15, productIds: ['soy'], ...NOV }, { id: 'p-cottage-nov', name: 'קוטג׳ 12% · ₪4.6', pct: 12, productIds: ['cottage'], ...NOV }];
const r2 = n => Math.round(n * 100) / 100;
// כמו ב-promo-percent.test.mjs: כל שורה במחיר מלא, כוכבית ליד שורת מבצע, וכל ההנחות בשורת הסיכום
function paper(spec, discount) {
  const rows = spec.map(([id, q, star = false], i) => { const p = products.find(x => x.id === id);
    return { section: 'items', sourcePage: 1, lineNumber: i + 1, code: p.code, description: p.name, quantity: q, unitPriceExVat: p.price, lineTotalExVat: r2(q * p.price), promoStar: !!star, confidence: .95 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0));
  return { noteIndex: 0, docType: 'invoice', docNumber: '561011706', docDate: '2026-12-01', pageCount: 1, vatPct: 18, rows, confidence: .95,
    itemsSectionTotalExVat: gross, itemsPrintedLines: spec.length, promoDiscountExVat: discount, documentDiscountExVat: discount, subtotalExVat: r2(gross - discount), netToChargeExVat: r2(gross - discount), warnings: [] };
}
const NOTE = paper([['milk', 112], ['oat', 8, true], ['hazel', 4, true], ['cottage', 18], ['soy', 8]], 15.87); // 8 × 8.82 × 15% = 10.58, ועוד 4 × 8.82 × 15% = 5.29
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(res => setImmediate(res)); };

// 1. הקליטה נבנית בקוד של האפליקציה (node): הטיוטה שלה — מה שהטלפון שומר — עוברת לדפדפן; וקליטה שנשמרה פתוחה בלי לפתוח את המבצע נותנת את התעודה השמורה
async function build(finish) {
  const storage = new Map(), cloud = fakeCloud();
  const c = runtime('tnuva', { storage, cloud, data: { products, promos: structuredClone(promos), items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } } });
  await cloud.tick();
  const original = c.context.fetch;
  c.context.fetch = async (url, options) => {
    if (!String(url).endsWith('/scan')) return original(url, options);
    const body = JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'p0', scan: { warnings: [], documents: [structuredClone(NOTE)] } });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  c.run(`todayStr = () => '2026-12-01'; currentView = 'receiving'; mainMode = 'receiving'; receiptDupConfirmed = true; showConfirm = (t, m, l, cb) => cb();
    aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVIw', orientationConfirmed: true }] }];`);
  await c.run('tnuvaStartPaperScan({ manualQuantities: true })');
  assert.equal(c.run('receiptPaperScanState'), 'ok', JSON.stringify(c.run('receiptPaperScanProblems')));
  c.run('startReceiptLineCheck()');
  assert.equal(c.run('receiptQuantityReview.mode'), 'lines');
  let saved = null;
  if (finish) {
    for (let k = 0; k < 5; k++) c.run(`receiptLineCheckClick({ target: { closest: () => ({ dataset: { lineMark: '0:${k}:ok' } }) } })`);
    c.events.get('receiptQuantityConfirm:click')({}); await settle();
    c.click('rc-recon-save'); await settle();
    await c.run('confirmReceipt()'); await settle();
    const w = c.writes.find(x => x.op === 'set' && x.path.includes('receipts'));
    assert.ok(w, 'התעודה נשמרה'); assert.equal(w.data.status, 'open'); assert.equal(w.data.unresolvedAmountGap, -15.87);
    saved = { id: w.path[w.path.length - 1], ...structuredClone(w.data) };
  }
  c.run('Object.values(draftHandoffs).forEach(h => h.stop())');
  return { storage, saved };
}

// 2. הדף: index.html בלי הסקריפטים החיצוניים (Tailwind, גופנים, Firebase), עם תחליפים ל-Firebase ו-CSS מינימלי (כולל שכבות ה-z של החלונות)
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const moduleSource = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import[\s\S]*?from "https:\/\/www\.gstatic\.com\/firebasejs\/[^"\n]+";\n/gm, '');
const setup = `
const initializeApp = () => ({}), getAuth = () => ({}), signInAnonymously = async () => ({}), onAuthStateChanged = () => {};
const initializeFirestore = () => ({}), getFirestore = () => ({}), persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({});
const collection = () => ({}), onSnapshot = () => () => {}, doc = () => ({}), getDoc = async () => ({ exists: () => false, data: () => null }), getDocFromServer = getDoc;
window.cloudWrites = [];
const deleteDoc = async () => {}, addDoc = async () => ({ id: 'x' }), updateDoc = async (ref, data) => { window.cloudWrites.push(['update', data]); }, setDoc = async (ref, data) => { window.cloudWrites.push(['set', data]); };
const writeBatch = () => ({ set() {}, update(ref, data) { window.cloudWrites.push(['update', data]); }, delete() {}, commit: async () => {} });
const query = () => ({}), orderBy = () => ({}), limit = () => ({}), getDocs = async () => ({ docs: [] }), getDocsFromServer = getDocs, where = () => ({}), runTransaction = async () => {}, deleteField = () => ({});
`;
const css = `.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.block{display:block}.fixed{position:fixed}.absolute{position:absolute}.relative{position:relative}.sticky{position:sticky}
.inset-0{inset:0}.inset-x-0{left:0;right:0}.bottom-0{bottom:0}.top-0{top:0}.flex-col{flex-direction:column}.flex-1{flex:1}.flex-\\[1\\.4\\]{flex:1.4}.items-center{align-items:center}.items-start{align-items:flex-start}.items-stretch{align-items:stretch}.justify-center{justify-content:center}.justify-between{justify-content:space-between}
.overflow-y-auto{overflow-y:auto}.overflow-hidden{overflow:hidden}.min-h-0{min-height:0}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.w-full{width:100%}.h-full{height:100%}.max-w-lg{max-width:32rem}.max-w-sm{max-width:24rem}.max-w-3xl{max-width:48rem}.mx-auto{margin-left:auto;margin-right:auto}
.max-h-\\[92vh\\]{max-height:92vh}.max-h-\\[88vh\\]{max-height:88vh}.max-h-56{max-height:14rem}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.whitespace-nowrap{white-space:nowrap}
.gap-1{gap:.25rem}.gap-1\\.5{gap:.375rem}.gap-2{gap:.5rem}.gap-3{gap:.75rem}.p-2\\.5{padding:.625rem}.p-3{padding:.75rem}.p-4{padding:1rem}.p-5{padding:1.25rem}.px-2\\.5{padding-left:.625rem;padding-right:.625rem}.px-3{padding-left:.75rem;padding-right:.75rem}.px-4{padding-left:1rem;padding-right:1rem}.px-5{padding-left:1.25rem;padding-right:1.25rem}.py-1\\.5{padding-top:.375rem;padding-bottom:.375rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.py-3{padding-top:.75rem;padding-bottom:.75rem}.pt-4{padding-top:1rem}.pb-4{padding-bottom:1rem}
.mt-1\\.5{margin-top:.375rem}.mt-2{margin-top:.5rem}.mt-3{margin-top:.75rem}.mb-2\\.5{margin-bottom:.625rem}.mb-24{margin-bottom:6rem}
.grid-cols-\\[1\\.15fr_1fr\\]{grid-template-columns:1.15fr 1fr}.grid-cols-\\[1fr_auto_auto\\]{grid-template-columns:1fr auto auto}
.bg-white{background:#fff}.bg-black{background:#000}.bg-slate-50{background:#f8fafc}.bg-slate-100{background:#f1f5f9}.bg-indigo-600{background:#4f46e5;color:#fff}.bg-emerald-600{background:#059669;color:#fff}.bg-amber-500{background:#f59e0b;color:#fff}.bg-slate-400{background:#94a3b8}.bg-blue-600{background:#2563eb}.bg-rose-600{background:#e11d48}.bg-rose-50{background:#fff1f2}.bg-violet-600{background:#7c3aed}.bg-green-600{background:#16a34a}.bg-slate-900\\/60{background:rgba(15,23,42,.6)}
.rounded-2xl{border-radius:1rem}.rounded-3xl{border-radius:1.5rem}.rounded-xl{border-radius:.75rem}.rounded-lg{border-radius:.5rem}.border-2{border:2px solid #cbd5e1}.border{border:1px solid #cbd5e1}.border-emerald-300{border-color:#6ee7b7}.bg-emerald-50{background:#ecfdf5}.border-amber-300{border-color:#fcd34d}.bg-amber-50{background:#fffbeb}.border-rose-300{border-color:#fda4af}
.text-3xl{font-size:1.875rem}.text-lg{font-size:1.125rem}.text-xs{font-size:.75rem}.text-sm{font-size:.875rem}.text-\\[11px\\]{font-size:11px}.text-\\[13px\\]{font-size:13px}.font-black{font-weight:900}.font-bold{font-weight:700}.text-white{color:#fff}.text-center{text-align:center}.text-right{text-align:right}.text-rose-700{color:#be123c}
.min-h-\\[44px\\]{min-height:44px}.min-h-\\[48px\\]{min-height:48px}.min-h-\\[52px\\]{min-height:52px}.w-24{width:6rem}.w-10{width:2.5rem}.h-10{height:2.5rem}.top-2{top:.5rem}.left-2{left:.5rem}.ring-4{box-shadow:0 0 0 4px #93c5fd}
.z-20{z-index:20}.z-30{z-index:30}.z-40{z-index:40}.z-50{z-index:50}.z-\\[55\\]{z-index:55}.z-\\[60\\]{z-index:60}.z-\\[65\\]{z-index:65}.z-\\[70\\]{z-index:70}.z-\\[90\\]{z-index:90}.z-\\[100\\]{z-index:100}
body{margin:0;font:16px Arial}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}details>summary{list-style:none;cursor:pointer}`;
function pageFor(view, receipts) {
  const replay = `
products = ${JSON.stringify(products)}; promos = ${JSON.stringify(promos)}; receipts = ${JSON.stringify(receipts || [])}; returns = [];
todayStr = () => '2026-12-01';
window.fetch = async url => { throw new Error('External network is forbidden in the browser check: ' + url); };
setView(${JSON.stringify(view)});
// (המשתנים של המודול אינם גלובליים — הבדיקה ניגשת אליהם רק דרך t)
window.t = { start: () => startReceiptLineCheck(), mode: () => receiptQuantityReview && receiptQuantityReview.mode, marks: () => receiptQuantityReview.docs.map(d => d.lines.map(l => l.mark).join(',')),
  sheet: () => paperPromoSheet && { pct: paperPromoSheet.pct, start: paperPromoSheet.start, end: paperPromoSheet.end, name: paperPromoSheet.name, receiptId: paperPromoSheet.receiptId, ids: paperPromoSheet.productIds.join('+') },
  promos: () => promos.filter(p => p.productIds.includes('hazel')).map(p => [p.name, p.pct, p.start, p.end, p.minQty, p.productIds.join('+')]), edit: () => promoEdit && [promoEdit.pct, promoEdit.productIds.join('+')], paper: () => receiptPaperPromos().length, view: () => currentView, step: () => rcStep, valid: () => !!(aiScanEvaluation && aiScanEvaluation.valid),
  pending: () => pendingReceipt && { status: pendingReceipt.status, pct: ['oat', 'hazel'].map(id => pendingReceipt.lines.find(l => l.productId === id).promoPct).join('+') },
  receipts: () => receipts.map(r => [r.status, r.unresolvedAmountGap, ['oat', 'hazel'].map(id => r.items.find(l => l.productId === id).promoPct).join('+')]) };
window.t.loaded = true;
`;
  return html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
    .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
    .replace('</head>', '<style>' + (process.env.TNUVA_CSS ? fs.readFileSync(process.env.TNUVA_CSS, 'utf8') : css) + '</style></head>');
}
let pageHtml = '';
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const file = req.url === '/' ? null : path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pageHtml); return; }
  if (/\.js$/.test(file) && fs.existsSync(file) && !/sw\.js$/.test(file)) { res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.end(fs.readFileSync(file)); return; }
  res.statusCode = 404; res.end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.TNUVA_CHROMIUM, args: ['--no-sandbox'] });
const shots = process.env.TNUVA_SHOTS;
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
async function open(view, { storage = new Map(), receipts = [] } = {}) {
  pageHtml = pageFor(view, receipts);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'he-IL' });
  await context.addInitScript(entries => { for (const [k, v] of entries) localStorage.setItem(k, v); }, [...storage.entries()]);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e && e.stack || e)));
  // (sw.js אינו מוגש כאן בכוונה — הודעת ה-404 של רישום ה-service worker אינה שגיאה של הבדיקה)
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|net::|Failed to load resource|favicon|bad HTTP response code .* fetching the script/.test(m.text())) errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.t && window.t.loaded, null, { timeout: 15000 }).catch(e => { throw new Error('הדף לא עלה: ' + errors.join(' | ') + ' — ' + e.message); });
  const snap = async name => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
  // בסוף כל דף: בלי שגיאות ובלי גלילה לצדדים
  const done = async () => {
    assert.deepEqual(errors, [], 'שגיאות דף');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, 'אין גלילה לצדדים');
    await context.close();
  };
  return { page, snap, done };
}
// החלון של המבצע נמצא מעל מה שמאחוריו: מה שמתחת לאצבע במרכז הכפתור הוא הכפתור עצמו
const onTop = (page, selector) => page.evaluate(sel => { const el = document.querySelector(sel), b = el.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!hit && (hit === el || el.contains(hit)); }, selector);
const sheetClosed = page => page.waitForFunction(() => document.getElementById('paperPromoModal').classList.contains('hidden'));

const inScreen = box => !!box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844;
const OAT = 'משקה שיבולת שועל 1 ליטר', HAZEL = 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר';

try {
  // ----- 1. הרשימה שורה-שורה: האחוז על שתי השורות, והחלון שפותח מבצע אחד לשתיהן -----
  {
    const { storage } = await build(false);
    const { page, snap, done } = await open('receiving', { storage });
    assert.equal(await page.evaluate(() => t.mode()), 'lines', 'הבדיקה חזרה מהטיוטה');
    await page.evaluate(() => t.start());
    await page.waitForSelector('#receiptQuantityModal:not(.hidden)');
    await page.locator('[data-line-mark="0:0:ok"]').click();
    assert.equal(await page.locator('#receiptQuantityRows [data-role="paper-promo-open"]').count(), 2, 'על שתי שורות המבצע');
    for (const [li, name] of [[1, OAT], [2, HAZEL]]) {
      const row = page.locator('#lineCheck_0_' + li);
      await row.scrollIntoViewIfNeeded();
      assert.ok(flat(await row.innerText()).includes(name), name);
      assert.match(flat(await row.innerText()), /בתעודה קיים מבצע: 15% הנחה ₪7\.50 ליח׳ במקום ₪8\.82 · המבצע לא קיים במערכת חושב מהתעודה — 15% על 2 מוצרים בכוכבית שאין להם מבצע: ₪15\.87 בדיוק פתח מבצע ל-2 המוצרים הגיע \d+ אחרת לא הגיע$/);
      const box = await row.locator('[data-role="paper-promo-open"]').boundingBox(), rowBox = await row.boundingBox();
      assert.ok(box.height >= 44, 'יעד מגע של 44px: ' + box.height);
      assert.ok(box.x >= rowBox.x && box.x + box.width <= rowBox.x + rowBox.width + 1, 'הכפתור בתוך הכרטיס');
    }
    await page.locator('#lineCheck_0_1').scrollIntoViewIfNeeded();
    await snap('1-rows');
    // מהשורה של המוצר השני — אותו חלון, מעל חלון הבדיקה
    await page.locator('#lineCheck_0_2 [data-role="paper-promo-open"]').click();
    await page.waitForSelector('#paperPromoModal:not(.hidden)');
    assert.equal(await onTop(page, '#paperPromoSave'), true, 'החלון מעל חלון הבדיקה, והכפתור שלו נראה בלי גלילה');
    assert.deepEqual(await page.evaluate(() => ['paperPromoPct', 'paperPromoStart', 'paperPromoEnd', 'paperPromoName'].map(id => document.getElementById(id).value)), ['15', '2026-12-01', '2026-12-31', 'משקה 15% · ₪8.82']);
    assert.deepEqual(await page.evaluate(() => t.sheet()), { pct: '15', start: '2026-12-01', end: '2026-12-31', name: 'משקה 15% · ₪8.82', receiptId: null, ids: 'oat+hazel' });
    assert.equal(flat(await page.locator('[data-paper-promo-evidence]').innerText()), 'בתעודה: 2 מוצרים בכוכבית (מבצע) שאין להם מבצע במערכת, והנחת מבצעים של ₪15.87 שאינה מוסברת. 15% על כל אחד מהם נותן בדיוק את הסכום הזה: ' +
      OAT + ' — 8 יח׳ × ₪8.82, הנחה ₪10.58 ' + HAZEL + ' — 4 יח׳ × ₪8.82, הנחה ₪5.29 האחוז חושב מהתעודה, בהנחה שלמוצרים האלה אותו אחוז הנחה. יש דף מבצעים? כדאי לבדוק מולו.');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'paperPromoSave', 'הפוקוס על הכפתור — לא על שדה (המקלדת לא קופצת)');
    const sheetBox = await page.locator('#paperPromoModal > div').boundingBox();
    assert.ok(inScreen(sheetBox), 'החלון כולו בתוך המסך: ' + JSON.stringify(sheetBox));
    assert.ok(inScreen(await page.locator('#paperPromoSave').boundingBox()) && inScreen(await page.locator('#paperPromoCancel').boundingBox()), 'שני הכפתורים בתוך המסך');
    await snap('1-sheet');
    await page.locator('#paperPromoSave').click();
    await sheetClosed(page);
    assert.deepEqual(await page.evaluate(() => t.promos()), [['משקה 15% · ₪8.82', 15, '2026-12-01', '2026-12-31', 1, 'oat+hazel']]);
    assert.deepEqual((await page.evaluate(() => window.cloudWrites)).filter(w => w[1].pct).map(w => [w[0], w[1].name, w[1].pct, w[1].productIds.join('+')]), [['set', 'משקה 15% · ₪8.82', 15, 'oat+hazel']], 'מבצע אחד לשני המוצרים');
    await page.waitForSelector('#lineCheck_0_2 [data-paper-promo-done]');
    assert.equal(await page.locator('#receiptQuantityRows [data-role="paper-promo-open"]').count(), 0);
    for (const li of [1, 2]) assert.match(flat(await page.locator('#lineCheck_0_' + li).innerText()), /המבצע נפתח במערכת: 15% · 1\.12\.2026 עד 31\.12\.2026 הגיע \d+ אחרת לא הגיע$/);
    assert.equal(flat(await page.locator('#receiptQuantityProgress').textContent()), 'המבצע נפתח: משקה 15% · ₪8.82 · 15% ✓');
    assert.deepEqual(await page.evaluate(() => [t.marks(), t.paper()]), [['ok,,,,'], 0], 'מה שסומן נשאר, ואין עוד מבצע חסר');
    await snap('1-done');
    await done();
  }
  // ----- 2. מסך הקליטה: הכרטיס "למה הבדיקה עדיין לא הושלמה?" אומר את האחוז, והכפתור שלו פותח את החלון -----
  {
    const { storage } = await build(false);
    const { page, snap, done } = await open('receiving', { storage });
    const panel = page.locator('#app [data-price-panel]').first();
    await panel.waitFor({ state: 'attached' });
    if (!(await panel.evaluate(el => el.open))) await panel.locator('summary').first().click();
    const help = page.locator('#app [data-price-summary-help]');
    await help.scrollIntoViewIfNeeded();
    const text = flat(await help.innerText());
    assert.match(text, /^למה הבדיקה עדיין לא הושלמה\?/);
    assert.match(text, /₪15\.87 מההנחה עדיין לא מוסברים על ידי המבצעים שבמאגר — כנראה המבצע שחסר במאגר \(למטה\)\. האחוז חושב מהתעודה: 15% על 2 המוצרים שאין להם מבצע נותן בדיוק ₪15\.87 — לאגורה\. מה לעשות\? פתח את המבצע של /);
    assert.match(text, /— 15%, כמו שחושב מהתעודה \(הכפתור למטה\)\. המוצרים שייכים למבצע שכבר קיים\? "שייך למבצע קיים"\. פתח מבצע 15% ל-2 המוצרים /);
    assert.doesNotMatch(text, /בדוק את אחוז ההנחה/);
    const button = help.locator('> button[data-role="paper-promo-open"]');
    assert.equal(await button.count(), 1);
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox(), helpBox = await help.boundingBox();
    assert.ok(box.height >= 44, 'יעד מגע של 44px: ' + box.height);
    assert.ok(box.x >= helpBox.x && box.x + box.width <= helpBox.x + helpBox.width + 1, 'הכפתור בתוך הכרטיס');
    await snap('2-card');
    await button.click();
    await page.waitForSelector('#paperPromoModal:not(.hidden)');
    assert.equal(await onTop(page, '#paperPromoSave'), true);
    assert.deepEqual(await page.evaluate(() => t.sheet()), { pct: '15', start: '2026-12-01', end: '2026-12-31', name: 'משקה 15% · ₪8.82', receiptId: null, ids: 'oat+hazel' });
    await page.locator('#paperPromoModal [data-pp-action="cancel"]').click();
    await sheetClosed(page);
    // "פתח מבצע חדש למוצר": העורך המלא, עם האחוז שחושב
    const add = help.locator('[data-role="price-add-promo"]').first();
    await add.scrollIntoViewIfNeeded();
    await add.click();
    await page.waitForFunction(() => t.view() === 'promoEdit');
    assert.deepEqual(await page.evaluate(() => [document.getElementById('promoPct').value, t.edit()]), ['15', [15, 'oat']]);
    assert.match(flat(await page.locator('#app').innerText()), /אחוז ההנחה המוצע \(15%\) חושב מהתעודה: 15% על 2 מוצרים בכוכבית שאין להם מבצע: ₪15\.87 בדיוק\. בדוק מול דף המבצעים לפני השמירה\./);
    assert.deepEqual(await page.evaluate(() => t.promos()), [], 'שום דבר לא נשמר עד שבודקים ושומרים בעורך');
    await snap('2-editor');
    // "ביטול" מחזיר למסך הקליטה, והכרטיס כמו שהיה (העיצוב המינימלי שכאן אינו מכסה את מסך העורך, ולכן הבדיקה של הדף — אחרי החזרה)
    await page.locator('#app [data-role="pe-cancel"]').click();
    await page.waitForFunction(() => t.view() === 'receiving');
    assert.equal(await page.locator('#app [data-price-summary-help] > button[data-role="paper-promo-open"]').count(), 1);
    await done();
  }
  // ----- 3. בלי לפתוח ברשימה: מסך ההשוואה, והכרטיס "חסר מבצע במאגר" על שני המוצרים -----
  {
    const { storage } = await build(false);
    const { page, snap, done } = await open('receiving', { storage });
    await page.evaluate(() => t.start());
    await page.waitForSelector('#receiptQuantityModal:not(.hidden)');
    for (let k = 0; k < 5; k++) await page.locator('[data-line-mark="0:' + k + ':ok"]').click();
    // מקופלת — ההודעה המקוצרת, עם הכפתור
    assert.match(flat(await page.locator('#lineCheck_0_2').innerText()), /הגיע · 4 יח׳ בקופה ₪14\.90 שנה בתעודה קיים מבצע 15% ₪7\.50 במקום ₪8\.82 · לא קיים במערכת פתח מבצע$/);
    assert.ok((await page.locator('#lineCheck_0_2 [data-role="paper-promo-open"]').boundingBox()).height >= 44);
    await page.locator('#receiptQuantityConfirm').click();
    await page.waitForFunction(() => t.view() === 'reconcile');
    assert.equal(await page.evaluate(() => t.valid()), false, 'ההשוואה נעולה עד שהמבצע נפתח');
    const gapButton = page.locator('#app [data-role="ai-create-missing-promo"]');
    assert.equal(await gapButton.count(), 1);
    await gapButton.scrollIntoViewIfNeeded();
    assert.equal(flat(await gapButton.textContent()), 'פתח מבצע 15% ל-2 המוצרים וחשב מחדש');
    assert.equal(flat(await page.locator('#app [data-gap-products]').innerText()), OAT + ': 8 יח׳ × ₪8.82 × 15% = ₪10.58 ' + HAZEL + ': 4 יח׳ × ₪8.82 × 15% = ₪5.29 יחד ₪15.87 — מדויק לאגורה. האחוז חושב מהתעודה, בהנחה שלמוצרים האלה אותו אחוז הנחה.');
    await snap('3-reconcile');
    await gapButton.click();
    await page.waitForSelector('#paperPromoModal:not(.hidden)');
    assert.equal(await page.locator('#confirmModal').isVisible(), false, 'בלי שאלת אישור');
    assert.equal(await onTop(page, '#paperPromoSave'), true);
    await page.locator('#paperPromoSave').click();
    await sheetClosed(page);
    assert.deepEqual(await page.evaluate(() => [t.view(), t.valid(), t.paper(), t.promos()]), ['reconcile', true, 0, [['משקה 15% · ₪8.82', 15, '2026-12-01', '2026-12-31', 1, 'oat+hazel']]]);
    assert.equal(await page.locator('#app [data-role="paper-promo-open"], #app [data-role="ai-create-missing-promo"]').count(), 0);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#app [data-role="ai-apply"]')].map(b => b.textContent.trim())), ['הכול תואם — המשך']);
    await page.locator('#app [data-role="ai-apply"]').click();
    await page.waitForSelector('#receiptSummaryModal:not(.hidden)');
    assert.deepEqual(await page.evaluate(() => t.pending()), { status: 'ok', pct: '15+15' }, 'שתי השורות נקלטות כמבצע, והתעודה מאוזנת');
    await snap('3-summary-after');
    await done();
  }
  // ----- 4. התעודה שנשמרה פתוחה: "פתח מבצע" מכרטיס התעודה מעביר את שתי השורות -----
  {
    const { saved } = await build(true);
    const { page, snap, done } = await open('receiptsHistory', { receipts: [saved] });
    const card = page.locator('details[data-receipt-card="' + saved.id + '"]');
    assert.match(flat(await card.locator('summary').first().innerText()), /הפרש פתוח .*מבצע בתעודה שלא קיים במערכת/);
    await card.locator('summary').first().click();
    assert.equal(await card.evaluate(el => el.open), true);
    assert.equal(flat(await card.locator('[data-plain-action]').innerText()), 'מה לעשות עכשיו בתעודה קיים מבצע על 2 מוצרים, שלא קיים במערכת · ' + OAT + ' · ' + HAZEL + ' · 15% זו ההנחה שנשארה בתעודה כפער סכום (₪15.87). אחרי "פתח מבצע" השורות עוברות למחיר המבצע, והפער נסגר. פתח מבצע');
    assert.equal(await card.locator('[data-paper-promo]').count(), 2);
    const action = card.locator('[data-plain-action] button');
    await action.scrollIntoViewIfNeeded();
    await snap('4-card');
    await action.click();
    await page.waitForSelector('#paperPromoModal:not(.hidden)');
    assert.deepEqual(await page.evaluate(() => t.sheet()), { pct: '15', start: '2026-12-01', end: '2026-12-31', name: 'משקה 15% · ₪8.82', receiptId: saved.id, ids: 'oat+hazel' });
    assert.ok(inScreen(await page.locator('#paperPromoModal > div').boundingBox()), 'החלון כולו בתוך המסך');
    await page.locator('#paperPromoSave').click();
    await sheetClosed(page);
    const after = page.locator('details[data-receipt-card="' + saved.id + '"]');
    await page.waitForFunction(id => { const el = document.querySelector('details[data-receipt-card="' + id + '"]'); return !!el && !el.querySelector('[data-paper-promo]'); }, saved.id);
    assert.equal(await after.evaluate(el => el.open), true, 'הכרטיס נשאר פתוח');
    assert.match(flat(await after.locator('summary').first().innerText()), /אומתה/);
    assert.match(flat(await after.innerText()), /8 × ₪7\.497 · מבצע 15% ₪59\.98 .*4 × ₪7\.497 · מבצע 15% ₪29\.99/);
    assert.equal(await after.locator('[data-plain-action]').count(), 0);
    assert.equal(flat(await page.locator('#toastMsg').textContent()), 'המבצע נפתח: משקה 15% · ₪8.82 · 15% · התעודה אומתה ✓');
    assert.deepEqual(await page.evaluate(() => t.receipts()), [['ok', 0, '15+15']], 'התעודה נסגרה, ושתי השורות במחיר המבצע');
    assert.deepEqual((await page.evaluate(() => window.cloudWrites)).map(w => [w[0], w[1].pct || w[1].status]).filter(w => w[1]), [['set', 15], ['update', 'ok']]);
    await snap('4-card-after');
    await done();
  }
  console.log('tnuva: האחוז שחושב מהתעודה לכמה מוצרים בכוכבית, בדפדפן אמיתי (390px) — על שתי השורות ברשימה, בכרטיס שבמסך הקליטה, במסך ההשוואה ובכרטיס התעודה השמורה; מבצע אחד לשני המוצרים — תקין');
} finally {
  await browser.close();
  server.close();
}

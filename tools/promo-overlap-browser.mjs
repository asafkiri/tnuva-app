// גרסה 171 — מוצר בכמה מבצעים באותו יום, בלחיצות אמיתיות: Chromium, רוחב טלפון (390px), הדף עצמו.
// מבצעי דצמבר כמו אצל בעל העסק (נתונים מומצאים): מבצע שנפתח ביד לשני משקאות שיבולת שועל, עוד אחד למשקה הווניל, המבצע מדף
// הפעילות עם שישה משקאות — כולם 15% — ומבצע יופלה. מסך המבצעים → שני המבצעים שנפתחו ביד מסומנים "כפול", והשאר לא → לחיצה על
// המבצע שנפתח ביד → בעורך כתוב שהמוצרים שלו נמצאים גם במבצע הגדול, באותה הנחה → הקלדת 20% באחוז → ההערה מתעדכנת: המבצע הגדול
// קובע, והאחוז כאן לא ישפיע → קליטה של תעודה עם שני המשקאות בכוכבית (שירות הסריקה מוחלף) → "המחירים שנבדקו תואמים", בלי
// "נדרשת הכרעה", ובפירוט לפי שורה — לפי איזה מבצע נבדקה כל שורה, ושיש עוד אחד באותה הנחה. Firebase מוחלף; כל רשת חיצונית חסומה.
// מה שנבדק בכל מסך: בלי שגיאות דף, בלי גלילה לצדדים, ההערות בתוך רוחב המסך, ויעד מגע של 44px לפחות לכרטיס המבצע.
// הרצה: node tools/promo-overlap-browser.mjs (Playwright + Chromium; TNUVA_CHROMIUM — נתיב לדפדפן; TNUVA_CSS — עיצוב מלא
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
// כמו ב-promo-overlap.test.mjs
const products = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', code: '8', barcode: '7290000000008', price: 5.36, posPrice: 6.9 },
  { id: 'oat', name: 'משקה שיבולת שועל 1 ליטר', code: '15', barcode: '7290000000015', price: 8.82, posPrice: 14.9 },
  { id: 'hazel', name: 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', code: '22', barcode: '7290000000022', price: 8.82, posPrice: 14.9 },
  { id: 'vanilla', name: 'משקה שיבולת שועל בטעם וניל 1 ליטר', code: '39', barcode: '7290000000039', price: 8.82, posPrice: 14.9 },
  { id: 'matcha', name: 'משקה שיבולת שועל מאצ׳ה 1 ליטר', code: '46', barcode: '7290000000046', price: 9.4, posPrice: 15.9 },
  { id: 'icecoffee', name: 'אייס קפה שיבולת שועל 1 ליטר', code: '53', barcode: '7290000000053', price: 9.4, posPrice: 15.9 },
  { id: 'almond', name: 'משקה שקדים 1 ליטר', code: '60', barcode: '7290000000060', price: 9.4, posPrice: 15.9 },
  { id: 'berries', name: 'יופלה פירות יער 3% 150 גרם', code: '77', barcode: '7290000000077', price: 3.69, posPrice: 5.9 },
  { id: 'cheesecake', name: 'יופלה עוגת גבינה ותות 3% 150 גרם', code: '84', barcode: '7290000000084', price: 3.69, posPrice: 5.9 },
  { id: 'cottage', name: 'קוטג׳ 5% 250 גרם', code: '91', barcode: '7290000000091', price: 4.6, posPrice: 6.5 }
];
const DEC = { start: '2026-12-01', end: '2026-12-31', minQty: 1, minUnit: 'unit', cartonSize: null, type: 'receipt' };
const promos = [
  { id: 'p-a-hand', name: 'משקה 15% · ₪8.82', pct: 15, productIds: ['oat', 'hazel'], ...DEC },
  { id: 'p-b-vanilla', name: 'משקה שיבולת שועל בטעם וניל', pct: 15, productIds: ['vanilla'], ...DEC },
  { id: 'p-x-page', name: 'משקה 15% · ₪9.4', pct: 15, productIds: ['icecoffee', 'matcha', 'oat', 'hazel', 'vanilla', 'almond'], ...DEC },
  { id: 'p-y-yoplait', name: 'יופלה 20% · ₪3.69', pct: 20, productIds: ['cheesecake', 'berries'], ...DEC }
];
const r2 = n => Math.round(n * 100) / 100;
// תעודה כמו שתנובה מדפיסה: כל שורה במחיר מלא, כוכבית ליד שורת מבצע, וכל ההנחות בשורת הסיכום —
// 8 × 8.82 × 15% = 10.58, 4 × 8.82 × 15% = 5.29, 12 × 3.69 × 20% = 8.86, ביחד ₪24.73
const NOTE = [['milk', 48], ['oat', 8, true], ['hazel', 4, true], ['berries', 12, true], ['cottage', 18]];
const PAPER = (() => {
  const rows = NOTE.map(([id, q, star = false], i) => { const p = products.find(x => x.id === id);
    return { section: 'items', sourcePage: 1, lineNumber: i + 1, code: p.code, description: p.name, quantity: q, unitPriceExVat: p.price, lineTotalExVat: r2(q * p.price), promoStar: star, confidence: .95 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0)), discount = 24.73;
  return { noteIndex: 0, docType: 'invoice', docNumber: '561099001', docDate: '2026-12-08', pageCount: 1, vatPct: 18, rows, confidence: .95,
    itemsSectionTotalExVat: gross, itemsPrintedLines: rows.length, promoDiscountExVat: discount, documentDiscountExVat: discount,
    subtotalExVat: r2(gross - discount), netToChargeExVat: r2(gross - discount), warnings: [] };
})();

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
todayStr = () => '2026-12-09';
openReceivingScanner = () => {};
window.scanRequests = 0;
window.fetch = async (url, options) => {
  if (String(url).endsWith('/health')) return new Response(JSON.stringify({ ok: true, keyConfigured: true, serviceVersion: 20, photoFirst: true }), { status: 200 });
  if (!String(url).endsWith('/scan')) throw new Error('External network is forbidden in the browser check: ' + url);
  window.scanRequests++;
  return new Response(JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'promo-overlap-browser',
    scan: { warnings: [], documents: [${JSON.stringify(PAPER)}] } }), { status: 200 });
};
setView('promos');
// (המשתנים של המודול אינם גלובליים — הבדיקה ניגשת אליהם רק דרך t)
window.t = { view: () => currentView, state: () => receiptPaperScanState, editing: () => promoEdit && promoEdit.id,
  audit: () => { const a = receiptPriceAudit(); return { complete: a.complete,
    rows: a.rows.filter(r => r.promo).map(r => [r.productId, r.promo.name, r.promoAlso ? r.promoAlso.why : null]) }; },
  receive: () => { setView('receiving'); aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null,
    pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVIw', orientationConfirmed: true }] }]; return tnuvaStartPaperScan(); } };
window.t.loaded = true;
`;
const css = `.hidden{display:none!important}.min-h-\\[44px\\]{min-height:44px}.flex{display:flex}.block{display:block}.fixed{position:fixed}.absolute{position:absolute}.relative{position:relative}
.inset-x-0{left:0;right:0}.bottom-0{bottom:0}.z-40{z-index:40}.flex-1{flex:1}.items-center{align-items:center}.items-stretch{align-items:stretch}.justify-center{justify-content:center}.justify-between{justify-content:space-between}
.gap-1\\.5{gap:.375rem}.gap-2{gap:.5rem}.w-full{width:100%}.w-12{width:3rem}.w-20{width:5rem}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.overflow-y-auto{overflow-y:auto}.max-h-72{max-height:18rem}
.p-2\\.5{padding:.625rem}.p-3{padding:.75rem}.p-4{padding:1rem}.py-3{padding-top:.75rem;padding-bottom:.75rem}.py-3\\.5{padding-top:.875rem;padding-bottom:.875rem}.px-1{padding-left:.25rem;padding-right:.25rem}.mb-2{margin-bottom:.5rem}.mb-2\\.5{margin-bottom:.625rem}.mb-3{margin-bottom:.75rem}.mb-24{margin-bottom:6rem}.mt-1{margin-top:.25rem}.mt-1\\.5{margin-top:.375rem}.mt-2{margin-top:.5rem}
.space-y-1\\.5>*+*{margin-top:.375rem}.space-y-3>*+*{margin-top:.75rem}.rounded-xl{border-radius:.75rem}.rounded-2xl{border-radius:1rem}.rounded-lg{border-radius:.5rem}.border{border:1px solid #cbd5e1}.border-2{border:2px solid #cbd5e1}.border-t{border-top:1px solid #cbd5e1}
.bg-white{background:#fff}.bg-rose-600{background:#e11d48;color:#fff}.bg-slate-100{background:#f1f5f9}.bg-amber-50{background:#fffbeb}.text-amber-800{color:#92400e}.text-amber-900{color:#78350f}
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
const RULE = 'כשמוצר נמצא בשני מבצעים באותו יום, המבצע עם יותר מוצרים קובע.';
const COVERED = 'כפול: כל המוצרים שלו נמצאים גם ב"משקה 15% · ₪9.4" (6 מוצרים), והוא קובע. המבצע הזה לא משפיע על שום מחיר, ואפשר למחוק אותו.';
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
  const shown = async (locator, where) => { await locator.scrollIntoViewIfNeeded(); assert.ok(await locator.isVisible(), where + ': על המסך'); const box = await locator.boundingBox(); assert.ok(inWidth(box), where + ': בתוך רוחב המסך — ' + JSON.stringify(box)); };

  // 1. מסך המבצעים: שני המבצעים שנפתחו ביד — "כפול", בתוך הכרטיס שלהם; המבצע מדף הפעילות ומבצע היופלה — לא
  assert.equal(await page.evaluate(() => t.view()), 'promos');
  const covered = page.locator('#app [data-promo-covered]');
  assert.equal(await covered.count(), 2, 'שני מבצעים מסומנים "כפול"');
  for (const id of ['p-a-hand', 'p-b-vanilla']) {
    const line = page.locator('#app [data-role="promo-open"][data-id="' + id + '"] [data-promo-covered]');
    assert.equal(flat(await line.innerText()), COVERED, id);
    await shown(line, '"כפול" על ' + id);
  }
  for (const id of ['p-x-page', 'p-y-yoplait']) assert.equal(await page.locator('#app [data-role="promo-open"][data-id="' + id + '"] [data-promo-covered]').count(), 0, id + ' אינו "כפול"');
  await noSideScroll('מסך המבצעים');
  await snap('1-promos', true);

  // 2. לחיצה על המבצע שנפתח ביד → בעורך: המוצרים שלו נמצאים גם במבצע הגדול, באותה הנחה
  const hand = page.locator('#app [data-role="promo-open"][data-id="p-a-hand"]');
  await tappable(hand, 'כרטיס המבצע');
  await hand.click();
  await page.waitForFunction(() => t.view() === 'promoEdit', null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => t.editing()), 'p-a-hand');
  const note = page.locator('#app #peOverlapNote');
  const PAGE_LINE = 'כל 2 המוצרים שבסל נמצאים גם ב"משקה 15% · ₪9.4" (6 מוצרים, 15%, 1.12.2026 עד 31.12.2026).';
  assert.equal(flat(await note.innerText()), PAGE_LINE + ' באותה הנחה, כך שאין הבדל מי קובע. ' + RULE);
  await shown(note, 'ההערה בעורך');
  await noSideScroll('עורך המבצע');
  await snap('2-editor-same', true);

  // 3. הקלדת 20% באחוז → ההערה מתעדכנת מיד: המבצע הגדול קובע, והאחוז כאן לא ישפיע
  await page.locator('#app #promoPct').fill('20');
  assert.equal(flat(await note.innerText()), PAGE_LINE + ' שם יש יותר מוצרים, ולכן בימים החופפים הוא קובע, והאחוז כאן לא ישפיע עליהם. המבצע הזה לא ישפיע על שום מחיר. ' + RULE);
  await shown(note, 'ההערה אחרי 20%');
  await noSideScroll('עורך המבצע אחרי 20%');
  await snap('3-editor-20', true);
  assert.equal((await page.evaluate(() => window.cloudWrites)).length, 0, 'בלי שמירה — שום דבר לא נכתב');

  // 4. קליטה של תעודה עם שני המשקאות בכוכבית: הבדיקה מושלמת, בלי "נדרשת הכרעה", ובפירוט — לפי איזה מבצע, ושיש עוד אחד באותה הנחה
  await page.evaluate(() => t.receive());
  await page.waitForFunction(() => t.state() === 'failed' || t.state() === 'ok', null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.scanRequests), 1);
  assert.equal(await page.evaluate(() => t.state()), 'ok', 'התעודה נקראה');
  assert.deepEqual(await page.evaluate(() => t.audit()), { complete: true,
    rows: [['oat', 'משקה 15% · ₪9.4', 'same'], ['hazel', 'משקה 15% · ₪9.4', 'same'], ['berries', 'יופלה 20% · ₪3.69', null]] });
  const status = page.locator('#app [data-price-panel] > summary [role="status"]');
  assert.equal(flat(await status.innerText()), 'המחירים שנבדקו תואמים · 5 שורות');
  assert.ok(!flat(await page.locator('#app').innerText()).includes('נדרשת הכרעה'), 'בלי "נדרשת הכרעה"');
  await page.locator('#app [data-price-panel] > summary').click();
  await page.locator('#app [data-price-details] > summary').click();
  const also = page.locator('#app [data-promo-also]');
  assert.equal(await also.count(), 2, 'שתי שורות המשקאות');
  for (let i = 0; i < 2; i++) {
    assert.equal(flat(await also.nth(i).innerText()), 'למוצר הזה יש גם את "משקה 15% · ₪8.82", באותה הנחה — אין הבדל.');
    await shown(also.nth(i), 'ההערה בשורה ' + (i + 1));
  }
  assert.ok(!flat(await page.locator('#app [data-price-details]').innerText()).includes('נדרשת הכרעה'), 'בלי "נדרשת הכרעה" גם בפירוט');
  await noSideScroll('הקליטה');
  await snap('4-receiving', true);
  assert.deepEqual(errors, [], 'שגיאות דף');
  await context.close();
  console.log('תנובה: Chromium 390px, לחיצות אמיתיות — מבצעי דצמבר עם שני מבצעים שנפתחו ביד בתוך המבצע מדף הפעילות: במסך המבצעים שניהם "כפול" (והשאר לא), בעורך כתוב מי קובע ומתעדכן בהקלדת אחוז, ובקליטה "המחירים שנבדקו תואמים" בלי "נדרשת הכרעה", ובכל שורת משקה — שיש עוד מבצע באותה הנחה; בלי שגיאות דף ובלי גלילה לצדדים');
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

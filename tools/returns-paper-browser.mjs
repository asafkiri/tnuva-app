// גרסה 169 — תעודת חזרות מצילום, בלחיצות אמיתיות: Chromium, רוחב טלפון (390px), הדף עצמו.
// מסך החזרות → "צלם תעודת חזרות מהנהג" → "צלם" (בחירת קובץ אמיתית דרך חלון הקבצים, צילום סינתטי של נייר) →
// "קרא את התעודה" (שירות הסריקה מוחלף: מחזיר העתק סינתטי של הנייר מ-3.12) → בדיקה → "+" על שורה ותיקון בהקלדה →
// "שמור תעודת חזרות" → מסך התעודות, והכרטיס "מצילום תעודת הנהג · אומתה". Firebase מוחלף; כל רשת חיצונית חסומה.
// מה שנבדק בכל מסך: בלי שגיאות דף, בלי גלילה לצדדים, הכפתורים בתוך המסך ויעד מגע של 44px לפחות.
// הרצה: node tools/returns-paper-browser.mjs (Playwright + Chromium; TNUVA_CHROMIUM — נתיב לדפדפן; TNUVA_CSS — עיצוב מלא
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
  { id: 'crate-a', name: 'ארגז תנובה א', barcode: '59259', price: 15.1 },
  { id: 'crate-b', name: 'ארגז תנובה ב', barcode: '59549', price: 22 },
  { id: 'crate-c', name: 'ארגז תנובה ג', barcode: '59631', price: 13.5 }
];
// כמו ב-returns-paper.test.mjs: שלושה ארגזים, "לול" שאינו במאגר ושורת 0.00 בלי קוד; הסיכום במינוס
const row = (n, code, description, quantity, unit, total) => ({ section: 'items', sourcePage: 1, lineNumber: n, code, description, quantity, unitPriceExVat: unit, lineTotalExVat: total, promoStar: false, confidence: .95 });
const PAPER = { noteIndex: 0, pageCount: 1, docType: 'credit', docDate: '03/12/2026', vatPct: 18, rows: [row(1, '59259', 'ארגז תנובה א', 10, 15.1, 151),
  row(2, '59549', 'ארגז תנובה ב', 2, 22, 44), row(3, '59631', 'ארגז תנובה ג', 2, 13.5, 27), row(4, '59068', 'לול', 1, 600, 600), row(5, null, 'בקבוק פקדון', null, null, 0)],
  itemsPrintedLines: 4, itemsSectionTotalExVat: -822, promoDiscountExVat: null, subtotalExVat: -822, vatAmount: -147.97, totalInclVat: -970, roundingDiff: 0.03, confidence: .9, warnings: [] };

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
products = ${JSON.stringify(products)}; promos = []; receipts = []; returns = [];
todayStr = () => '2026-12-03';
window.scanRequests = 0;
window.fetch = async (url, options) => {
  if (!String(url).endsWith('/scan')) throw new Error('External network is forbidden in the browser check: ' + url);
  window.scanRequests++;
  const sent = JSON.parse(options.body), paper = ${JSON.stringify(PAPER)};
  paper.pageCount = sent.documents[0].pages.length; // הנייר נקרא מכל הצילומים שנשלחו
  return new Response(JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'returns-paper-browser', scan: { warnings: [], documents: [paper] } }), { status: 200 });
};
setView('returns');
// (המשתנים של המודול אינם גלובליים — הבדיקה ניגשת אליהם רק דרך t)
window.t = { view: () => currentView, step: () => retPaper && retPaper.step, busy: () => !!(retPaper && retPaper.busy), pages: () => retPaper ? retPaper.pages.length : 0,
  lines: () => retPaper && retPaper.lines.map(l => [l.code, l.qty]), saved: () => returns.filter(r => r.fromPaper).map(r => [r.creditStatus, r.creditNoteTotal, r.totalExVat, r.items.length]) };
window.t.loaded = true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.block{display:block}.fixed{position:fixed}.absolute{position:absolute}.relative{position:relative}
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
const inScreen = box => !!box && box.x >= 0 && box.x + box.width <= 390 + 1 && box.y >= 0 && box.y + box.height <= 844 + 1;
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
  const tappable = async (locator, where) => { const box = await locator.boundingBox(); assert.ok(box && box.height >= 44 && box.width >= 44, where + ': יעד מגע של 44px — ' + JSON.stringify(box)); return box; };

  // 1. מסך החזרות: הכפתור
  const entry = page.locator('#app [data-role="ret-paper"]');
  assert.equal(flat(await entry.innerText()), 'צלם תעודת חזרות מהנהג');
  assert.ok(inScreen(await tappable(entry, 'הכפתור במסך החזרות')), 'הכפתור בתוך המסך בלי גלילה');
  await noSideScroll('מסך החזרות');
  await snap('1-returns');

  // 2. המסך החדש: לפני צילום אין מה לקרוא
  await entry.click();
  assert.equal(await page.evaluate(() => t.view()), 'returnsPaper');
  const read = page.locator('#app [data-role="ret-paper-read"]');
  assert.equal(await read.isDisabled(), true, '"קרא את התעודה" כבוי לפני צילום');
  assert.ok(inScreen(await tappable(read, '"קרא את התעודה"')) && inScreen(await page.locator('#app [data-role="ret-paper-cancel"]').boundingBox()), 'הפס התחתון בתוך המסך');
  await snap('2-photo-empty');

  // 3. "צלם" — חלון הקבצים של הדפדפן, צילום סינתטי של נייר (פס לבן עם שורות על רקע כהה)
  const jpeg = Buffer.from((await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 1500; const g = c.getContext('2d');
    g.fillStyle = '#3b3b3b'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#ffffff'; g.fillRect(170, 90, 860, 1320);
    g.fillStyle = '#111111'; for (let y = 160; y < 1340; y += 46) { g.fillRect(220, y, 760, 7); g.fillRect(220, y + 16, 380, 5); }
    return c.toDataURL('image/jpeg', .9);
  })).split(',')[1], 'base64');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#app [data-role="ret-paper-cam"]').click()]);
  assert.equal(chooser.isMultiple(), false, 'המצלמה — צילום אחד בכל פעם');
  await chooser.setFiles({ name: 'paper.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await page.waitForFunction(() => t.pages() > 0 && !t.busy(), null, { timeout: 15000 });
  assert.equal(await page.locator('#app img').count(), await page.evaluate(() => t.pages()), 'הצילום מוצג');
  assert.equal(await read.isDisabled(), false);
  assert.match(flat(await page.locator('#app [data-role="ret-paper-cam"]').innerText()), /עוד צילום/);
  await noSideScroll('אחרי צילום');
  await snap('3-photo');

  // 4. "קרא את התעודה" → הבדיקה
  await read.click();
  await page.waitForFunction(() => t.step() === 'review' || t.step() === 'failed', null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => t.step()), 'review', flat(await page.locator('#app').innerText()));
  assert.equal(await page.evaluate(() => window.scanRequests), 1);
  assert.deepEqual(await page.evaluate(() => t.lines()), [['59259', 10], ['59549', 2], ['59631', 2], ['59068', 1]]);
  const screen = flat(await page.locator('#app').innerText());
  for (const part of ['חשבונית זיכוי · 3.12.2026', '₪822.00', '4 שורות', 'נשמרת כארגזים יומיים', 'לול', 'לא במאגר — נשמר בשם ובמחיר שבנייר', 'תואם — התעודה תישמר "אומתה"'])
    assert.ok(screen.includes(part), 'במסך: ' + part);
  assert.ok(!screen.includes('בקבוק פקדון'), 'שורת ה-0.00 אינה שורה');
  await noSideScroll('הבדיקה');
  await snap('4-review', true);
  // הסיכום אינו מוסתר מאחורי הפס התחתון כשגוללים עד הסוף
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const summary = await page.locator('#rpSummary').boundingBox(), bar = await page.locator('#app [data-role="ret-paper-save"]').boundingBox();
  assert.ok(summary.y + summary.height <= bar.y - 4, 'הסיכום מעל הפס התחתון: ' + JSON.stringify({ summary, bar }));
  await tappable(page.locator('#app [data-role="ret-paper-save"]'), '"שמור תעודת חזרות"');
  await snap('5-review-bottom');

  // 5. "+" פעמיים על הארגז הראשון, ותיקון בהקלדה בחזרה ל-10
  const plus = page.locator('#app [data-role="rp-plus"][data-id="0"]');
  const plusBox = await plus.boundingBox(); assert.ok(plusBox.height >= 36 && plusBox.width >= 36, 'כפתור "+": ' + JSON.stringify(plusBox));
  await plus.click(); await plus.click();
  assert.deepEqual((await page.evaluate(() => t.lines()))[0], ['59259', 12]);
  assert.match(flat(await page.locator('#rpSummary').innerText()), /הספק חייב לך עוד ₪30\.20 — התעודה תישמר עם "נותר פער"/);
  assert.match(flat(await page.locator('#rpTag_0').innerText()), /הנהג רשם 10 — זוכה חסר 2; ההפרש יירשם כפער/);
  await page.locator('#rpTag_0').scrollIntoViewIfNeeded();
  await snap('6-gap');
  const qty = page.locator('#app input[data-role="rp-qty"][data-id="0"]');
  await qty.fill('10');
  assert.deepEqual((await page.evaluate(() => t.lines()))[0], ['59259', 10]);
  assert.match(flat(await page.locator('#rpSummary').innerText()), /תואם — התעודה תישמר "אומתה"/);
  assert.equal(flat(await page.locator('#rpTag_0').innerText()), '');
  await qty.blur();

  // 6. "שמור תעודת חזרות" → מסך התעודות
  await page.locator('#app [data-role="ret-paper-save"]').click();
  await page.waitForFunction(() => t.view() === 'receiptsHistory', null, { timeout: 15000 });
  const sets = (await page.evaluate(() => window.cloudWrites)).filter(w => w[0] === 'set' && /\/returns\//.test(w[1]));
  assert.equal(sets.length, 1, 'נכתבה תעודת חזרות אחת');
  assert.equal(sets[0][2].credited, true); assert.equal(sets[0][2].creditStatus, 'ok'); assert.equal(sets[0][2].creditNoteTotal, 822); assert.equal(sets[0][2].totalExVat, 822);
  assert.deepEqual(await page.evaluate(() => t.saved()), [['ok', 822, 822, 4]]);
  const card = page.locator('#app details').filter({ hasText: 'מצילום תעודת הנהג' });
  assert.equal(await card.count(), 1, 'הכרטיס במסך התעודות');
  assert.match(flat(await card.innerText()), /תעודת חזרות \/ זיכוי .*אומתה/);
  await noSideScroll('מסך התעודות');
  await snap('7-history');
  assert.deepEqual(errors, [], 'שגיאות דף');
  await context.close();
  console.log('תנובה: Chromium 390px, לחיצות אמיתיות — "צלם תעודת חזרות מהנהג", צילום דרך חלון הקבצים, "קרא את התעודה", הבדיקה (ארבע שורות, הלול מהנייר, "תואם"), "+" ותיקון בהקלדה, "שמור תעודת חזרות" — תעודה אחת, "אומתה", והכרטיס במסך התעודות; בלי שגיאות דף ובלי גלילה לצדדים');
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

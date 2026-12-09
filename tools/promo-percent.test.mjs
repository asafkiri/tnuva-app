// v168 — כמה מוצרים בכוכבית בלי מבצע במערכת: האחוז מחושב מהתעודה, ו"פתח מבצע" פותח מבצע אחד לכולם.
// בעל העסק, 2.12.2026, עם צילום של "למה הבדיקה עדיין לא הושלמה?" ושל התעודה מ-1.12 (561011706): "אם אין לי את הדוח מבצעים הוא לא
// יכול להוציא את האחוז הנחה לבד?". בתעודה שתי שורות בכוכבית — משקה שיבולת שועל 8 יח׳ ואגוזי לוז 4 יח׳, שתיהן ב-₪8.82 — והנחת
// מבצעים של ₪15.87; כל המבצעים שבמערכת הסתיימו ב-30.11, ודף המבצעים של דצמבר עוד לא הגיע. 8 × 8.82 × 15% = 10.58 ועוד
// 4 × 8.82 × 15% = 5.29 — בדיוק 15.87. עד 167 האחוז חושב רק כשכל ההנחה שייכת למוצר אחד, ולכן נכתב על שניהם "אחוז ההנחה לא ידוע
// מהתעודה" ו"בדוק את אחוז ההנחה ואת התאריכים".
// נתונים מומצאים באותו מבנה: תעודה של 5 שורות (חלב, שתי שורות שיבולת השועל בכוכבית, קוטג׳, סויה) מ-1.12, ובמערכת רק מבצעי נובמבר.
// מה שנבדק:
// 1. הכלל (paperPromoDocMissing / receiptPaperPromos): 15% לשני המוצרים, עם ההנחה של כל אחד, הסל והסכום; על אף אחד מהם לבדו שום
//    מספר שלם אינו נותן את הסכום.
// 2. הבדיקה שורה-שורה: על שתי השורות "בתעודה קיים מבצע: 15% הנחה", השורה "חושב מהתעודה", והכפתור "פתח מבצע ל-2 המוצרים"; מקופלת —
//    כמו מוצר יחיד; שאר השורות בלי שינוי.
// 3. החלון: ממולא (15%, החודש של התעודה, "משקה 15% · ₪8.82"), עם החשבון מוצר-מוצר; שמירה אחת — מבצע אחד לשני המוצרים; שתי
//    השורות מאשרות; והקליטה נשמרת בדיוק כמו קליטה שבה המבצע היה קיים מראש.
// 4. הכרטיס "למה הבדיקה עדיין לא הושלמה?" (המסך שבצילום): האחוז כתוב, עם כפתור שפותח את אותו חלון; "פתח מבצע חדש למוצר" פותח
//    את העורך עם האחוז; ובחלון הסיכום — ההודעה על כל מוצר.
// 5. בלי לפתוח: מסך ההשוואה — הכרטיס "חסר מבצע במאגר" על שני המוצרים, עם החשבון, והכפתור שפותח את אותו חלון.
// 6. מה קודם למה, ומה נשאר לא ידוע: אחוז אחד על כולם קודם למוצר יחיד (וכשגם מוצר יחיד היה נותן את הסכום — זה נאמר בחלון);
//    מוצר יחיד כשאין אחוז משותף — כמו ב-164; אחוזים שונים, כוכבית בלי הנחה, ואחוז מעל 50 — לא ידוע, כמו קודם.
// 7. תעודה שנשמרה פתוחה: "מה לעשות עכשיו" אומר שזה מבצע אחד על 2 מוצרים; "פתח מבצע" — שתי השורות עוברות למחיר המבצע והתעודה
//    נסגרת; גם תעודה אחרת מאותה תקופה, שרק אחד מהמוצרים בה.
// 8. שתי תעודות בקליטה אחת: מוצר שבשתיהן, והסכום שבכרטיס של כל תעודה הוא שלה.
// 9. התקופה והחפיפה כשהמבצע של כמה מוצרים: אינה נכנסת למבצע אחר של אף אחד מהם.
// 10. הגרסה.
// הרצה: node --test tools/promo-percent.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

const products = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', code: '8', barcode: '7290000000008', price: 5.36, posPrice: 6.9 },
  { id: 'oat', name: 'משקה שיבולת שועל 1 ליטר', code: '15', barcode: '7290000000015', price: 8.82, posPrice: 14.9 },
  { id: 'hazel', name: 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', code: '22', barcode: '7290000000022', price: 8.82, posPrice: 14.9 },
  { id: 'cottage', name: 'קוטג׳ 5% 250 גרם', code: '39', barcode: '7290000000039', price: 4.6, posPrice: 6.5 },
  { id: 'soy', name: 'משקה סויה מועשר 1 ליטר', code: '46', barcode: '7290000000046', price: 7.32, posPrice: 11.9 },
  { id: 'cream', name: 'שמנת חמוצה 15% 200 מ״ל', code: '53', barcode: '7290000000053', price: 2, posPrice: 3.5 }
];
const NOV = { start: '2026-11-01', end: '2026-11-30', minQty: 1, minUnit: 'unit', cartonSize: null, type: 'receipt' };
const DEC = { ...NOV, start: '2026-12-01', end: '2026-12-31' };
// מה שיש במערכת ב-1.12: רק מבצעי נובמבר (הסתיימו ב-30.11)
const promos = [
  { id: 'p-soy-nov', name: 'משקה 15% · ₪7.67', pct: 15, productIds: ['soy'], ...NOV },
  { id: 'p-cottage-nov', name: 'קוטג׳ 12% · ₪4.6', pct: 12, productIds: ['cottage'], ...NOV }
];
const OAT_PROMO = { id: 'p-oat-dec', name: 'משקה 15% · ₪8.82', pct: 15, productIds: ['oat', 'hazel'], ...DEC };
const r2 = n => Math.round(n * 100) / 100;
// תעודה כמו שתנובה מדפיסה: כל שורה במחיר מלא, כוכבית ליד שורת מבצע, וכל ההנחות בשורת הסיכום (discount). spec: [מוצר, כמות, כוכבית, מחיר].
function paper(spec, discount, { number = '561011706', date = '2026-12-01', catalog = products } = {}) {
  const rows = spec.map(([id, q, star = false, unit, code], i) => { const p = catalog.find(x => x.id === id), price = unit == null ? p.price : unit;
    return { section: 'items', sourcePage: 1, lineNumber: i + 1, code: code || p.code, description: p.name, quantity: q, unitPriceExVat: price, lineTotalExVat: r2(q * price), promoStar: !!star, confidence: .95 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0));
  return { noteIndex: 0, docType: 'invoice', docNumber: number, docDate: date, pageCount: 1, vatPct: 18, rows, confidence: .95,
    itemsSectionTotalExVat: gross, itemsPrintedLines: spec.length, promoDiscountExVat: discount, documentDiscountExVat: discount, subtotalExVat: r2(gross - discount), netToChargeExVat: r2(gross - discount), warnings: [] };
}
const NOTE = [['milk', 112], ['oat', 8, true], ['hazel', 4, true], ['cottage', 18], ['soy', 8]];
const DISCOUNT = 15.87; // 8 × 8.82 × 15% = 10.58, ועוד 4 × 8.82 × 15% = 5.29
const json = (r, e) => JSON.parse(r.run('JSON.stringify(' + e + ')'));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(res => setImmediate(res)); };
// האפליקציה במסך הקליטה, שירות הפענוח עונה לכל תעודה, ו"התחל בדיקה שורה-שורה" נלחץ — הרשימה על המסך
async function scan(papers, { catalog = products, system = promos, today = '2026-12-01', ...opts } = {}) {
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud, data: { products: catalog, promos: structuredClone(system), items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } }, ...opts });
  await cloud.tick();
  const original = c.context.fetch;
  c.context.fetch = async (url, options) => {
    if (!String(url).endsWith('/scan')) return original(url, options);
    const sent = options?.body || '', index = papers.findIndex((p, i) => sent.includes('UEFQRVI' + i));
    const body = JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'p' + index, scan: { warnings: [], documents: papers[index] ? [structuredClone(papers[index])] : [] } });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  c.run(`todayStr = () => '${today}'; currentView = 'receiving'; mainMode = 'receiving'; receiptDupConfirmed = true;
    testConfirms = []; showConfirm = (title, message, label, cb) => testConfirms.push({ title, message, label, cb });
    navigator.vibrate = () => {};
    window.BarcodeDetector = class { detect() { return Promise.resolve([]); } };
    navigator.mediaDevices = { getUserMedia: async () => ({ getTracks: () => [], getVideoTracks: () => [] }) };
    $('scanVideo').play = async () => {};
    aiScanDocuments = ${JSON.stringify(papers.map((p, i) => ({ noteIndex: i, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVI' + i, orientationConfirmed: true }] })))}; renderReceiving();`);
  await c.run(`tnuvaStartPaperScan({ manualQuantities: true, intent: 'lines' })`); await settle();
  assert.equal(c.run('receiptPaperScanState'), 'ok', 'התעודה נקראה');
  assert.equal(c.run(`!!receiptQuantityReview && receiptQuantityReview.mode === 'lines' && !receiptQuantityReview.pending`), true, 'הרשימה על המסך');
  return c;
}
const note = (opts = {}) => scan([paper(NOTE, DISCOUNT)], opts);
const click = (r, dataset) => r.run(`receiptLineCheckClick({ target: { closest: () => ({ dataset: ${JSON.stringify(dataset)} }) } })`);
const rows = r => r.run(`$('receiptQuantityRows').innerHTML`);
const marks = r => json(r, 'receiptQuantityReview').docs.map(d => d.lines.map(l => l.mark + (l.got ? ':' + l.got : '')).join(','));
function row(r, di, li) {
  const h = rows(r), i = h.indexOf('<div id="lineCheck_' + di + '_' + li + '"');
  assert.ok(i >= 0, 'שורה ' + di + ':' + li + ' קיימת');
  const ends = [h.indexOf('<div id="lineCheck_', i + 10), h.indexOf('<section', i), h.indexOf('</section>', i)].filter(x => x > 0);
  return h.slice(i, ends.length ? Math.min(...ends) : undefined);
}
const markAll = (r, n = NOTE.length, di = 0) => { for (let k = 0; k < n; k++) click(r, { lineMark: di + ':' + k + ':ok' }); };
const finish = async r => { r.events.get('receiptQuantityConfirm:click')({}); await settle(); };
const sheet = r => json(r, 'paperPromoSheet');
const sheetShown = r => !r.run(`$('paperPromoModal').classList.contains('hidden')`);
const sheetHtml = r => r.run(`$('paperPromoBody').innerHTML`);
const sheetType = (r, field, value) => r.run(`paperPromoSheetInput({ target: { dataset: { ppField: ${JSON.stringify(field)} }, value: ${JSON.stringify(value)} } })`);
const sheetClick = async (r, action) => { r.run(`paperPromoSheetClick({ target: { closest: () => ({ dataset: { ppAction: ${JSON.stringify(action)} } }) } })`); await settle(); };
const sheetMsg = r => strip(r.run(`$('paperPromoMsg').innerHTML`));
const promoWrites = r => r.writes.filter(w => w.op === 'set' && w.path.includes('promos'));
const app = r => r.run('app.innerHTML');
const summaryShown = r => !r.run(`$('receiptSummaryModal').classList.contains('hidden')`);
const paperPromos = r => json(r, 'receiptPaperPromos().map(x => [x.productId, x.pct, x.qty, x.saving, (x.basket || []).map(b => b.productId).join("+"), x.total == null ? null : x.total])');
async function finishAndSave(r) {
  await finish(r);
  if (!r.run('!!pendingReceipt')) { r.click('ai-apply'); await settle(); }
  assert.ok(r.run('!!pendingReceipt'), json(r, 'aiScanEvaluation && aiScanEvaluation.errors')?.join(';'));
  await r.run('confirmReceipt()'); await settle();
  const w = r.writes.find(x => x.op === 'set' && x.path.includes('receipts'));
  assert.ok(w, 'התעודה נשמרה');
  return { id: w.path[w.path.length - 1], ...w.data };
}
// בלי לפתוח את המבצע: "סיום", מסך ההשוואה הנעול, "שמור כתעודה פתוחה ואטפל אחר כך" (עם שאלת האישור שלו) ו"אשר וקלוט"
async function parkAndSave(r) {
  await finish(r);
  assert.equal(r.run('aiScanEvaluation.valid'), false);
  r.click('rc-recon-save'); await settle();
  assert.deepEqual(json(r, 'testConfirms.map(x => [x.title, x.label])'), [['הפרש לא מוסבר', 'שמור כפתוחה']]);
  r.run('testConfirms.pop().cb()'); await settle();
  assert.equal(summaryShown(r), true);
  const summary = r.run(`$('rsBody').innerHTML`);
  await r.run('confirmReceipt()'); await settle();
  const w = r.writes.find(x => x.op === 'set' && x.path.includes('receipts'));
  assert.ok(w, 'התעודה נשמרה');
  return { rc: { id: w.path[w.path.length - 1], ...w.data }, summary };
}
function history(r, list) {
  r.context.testReceipts = structuredClone(list);
  r.run(`receipts = testReceipts; returns = []; currentView = 'receiptsHistory'; renderReceiptsHistory();`);
}
function card(r, id) {
  const h = app(r), a = h.indexOf('<details data-receipt-card="' + id + '"');
  assert.ok(a >= 0, 'הכרטיס של ' + id);
  const next = h.indexOf('<details data-receipt-card="', a + 10);
  return h.slice(a, next > 0 ? next : undefined);
}
const OAT = { productId: 'oat', name: 'משקה שיבולת שועל 1 ליטר', base: 8.82, qty: 8, saving: 10.58, day: '2026-12-01', lastDay: '2026-12-01' };
const HAZEL = { productId: 'hazel', name: 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', base: 8.82, qty: 4, saving: 5.29, day: '2026-12-01', lastDay: '2026-12-01' };
const hit = x => ({ productId: x.productId, name: x.name, pct: 15, base: 8.82, charged: 7.497, qty: x.qty, saving: x.saving, day: x.day, lastDay: x.lastDay, basket: [OAT, HAZEL], total: 15.87, alts: [] });

test('1. התעודה של 1.12: שתי שורות בכוכבית, אף מבצע במערכת — 15% על שתיהן משחזר את ההנחה לאגורה, וזה האחוז של שני המוצרים', async () => {
  const r = await note();
  // בדיקת המחירים: כל ההנחה לא מוסברת, ושני המוצרים בכוכבית בלי מבצע
  assert.deepEqual(json(r, 'receiptPriceAudit().documents.map(d => [d.summaryDiscount, d.knownSummaryDiscount, d.summaryRemainder, d.summaryPending])'), [[15.87, 0, 15.87, true]]);
  assert.deepEqual(json(r, 'receiptPaperPromos()'), [hit(OAT), hit(HAZEL)]);
  assert.deepEqual(json(r, '[...receiptPaperPromoMap().keys()]'), ['oat', 'hazel']);
  // הכלל עצמו, על המספרים של התעודה: על אף אחד מהמוצרים לבדו שום מספר שלם אינו נותן 15.87 (22% = 15.52, 45% = 15.88) — ויחד, 15%
  const A = '{ quantity: 8, originalUnitPrice: 8.82 }', B = '{ quantity: 4, originalUnitPrice: 8.82 }';
  assert.deepEqual(json(r, `[paperPromoExactPct([${A}], 1587), paperPromoExactPct([${B}], 1587), paperPromoExactPct([${A}, ${B}], 1587)]`), [null, null, 15]);
  assert.deepEqual(json(r, `[paperPromoRowsCents([${A}], 22), paperPromoRowsCents([${B}], 45), paperPromoRowsCents([${A}], 15), paperPromoRowsCents([${B}], 15)]`), [1552, 1588, 1058, 529]);
  // כל שורה מעוגלת בנפרד, כמו שתנובה מסכמת: 10.58 + 5.29, ולא 105.84 × 15% = 15.876 שהיה מתעגל ל-15.88
  assert.equal(json(r, `paperPromoExactPct([${A}, ${B}], 1588)`), null);
  const starred = (list, cents) => json(r, `paperPromoDocMissing(${JSON.stringify(list.map(([productId, quantity, price]) => ({ productId, name: productId, printedPromo: true, hasActivePromo: false, basePriceCheckable: true, printedVsCatalog: { off: false }, quantity, originalUnitPrice: price, catalogBasePrice: price })))}, ${cents}).map(g => [g.rows[0].productId, g.pct, g.exact, g.shared ? g.shared.ids.join('+') : null])`);
  assert.deepEqual(starred([['oat', 8, 8.82], ['hazel', 4, 8.82]], 1587), [['oat', 15, null, 'oat+hazel'], ['hazel', 15, null, 'oat+hazel']]);
  // מוצר אחד בכוכבית — כמו קודם: האחוז שלו, בלי סל
  assert.deepEqual(starred([['oat', 8, 8.82]], 1058), [['oat', 15, 15, null]]);
  // בלי הנחה לא-מוסברת — אין מה לחשב
  assert.deepEqual(starred([['oat', 8, 8.82], ['hazel', 4, 8.82]], 0), []);
});

test('2. הבדיקה שורה-שורה: על שתי השורות "בתעודה קיים מבצע: 15% הנחה", איך זה חושב, ו"פתח מבצע ל-2 המוצרים"; שאר השורות בלי שינוי', async () => {
  const r = await note();
  const notice = id => new RegExp('<div data-paper-promo="' + id + '" class="mt-2 rounded-xl border-2 border-rose-300 bg-white p-2\\.5 text-right"><div class="text-sm font-black text-rose-700"><i class="fa-solid fa-tag" aria-hidden="true"></i> בתעודה קיים מבצע: 15% הנחה</div>' +
    '<div class="text-xs font-bold text-slate-700 mt-0\\.5">₪7\\.50 ליח׳ במקום ₪8\\.82 · המבצע לא קיים במערכת</div>' +
    '<div data-paper-promo-shared class="text-\\[11px\\] font-bold text-slate-500 mt-0\\.5">חושב מהתעודה — 15% על 2 מוצרים בכוכבית שאין להם מבצע: ₪15\\.87 בדיוק</div>' +
    '<button type="button" data-role="paper-promo-open" data-id="' + id + '" aria-label="פתח מבצע: [^"]* ועוד 1" class="btn-tap w-full min-h-\\[44px\\] mt-2 rounded-xl bg-rose-600 text-white font-black text-sm flex items-center justify-center gap-2"><i class="fa-solid fa-plus" aria-hidden="true"></i> פתח מבצע ל-2 המוצרים</button></div>');
  assert.match(row(r, 0, 1), notice('oat')); assert.match(row(r, 0, 2), notice('hazel'));
  assert.equal((rows(r).match(/data-paper-promo="/g) || []).length, 2, 'רק על שתי שורות המבצע');
  // שאר השורות — בדיוק מה שהיה בלי מבצעים בנייר
  const plain = (di, li) => r.run(`receiptLineRowHtml(${di}, ${li}, receiptQuantityReview.docs[${di}].lines[${li}], null, new Map())`);
  for (const li of [0, 3, 4]) assert.equal(row(r, 0, li), plain(0, li));
  assert.deepEqual(marks(r), [',,,,'], 'ההודעה אינה סימון');
  // מקופלת (אחרי "הגיע"): השורה הקצרה, כמו למוצר יחיד — האחוז, המחיר, והכפתור הקטן
  markAll(r);
  for (const [li, id] of [[1, 'oat'], [2, 'hazel']]) assert.match(row(r, 0, li), new RegExp('<div data-paper-promo="' + id + '" class="mt-1\\.5 [^"]*"><div class="min-w-0"><div class="text-\\[13px\\] font-black text-rose-700 leading-tight"><i class="fa-solid fa-tag" aria-hidden="true"></i> בתעודה קיים מבצע 15%</div>' +
    '<div class="text-\\[11px\\] font-bold text-slate-600 leading-tight mt-0\\.5">₪7\\.50 במקום ₪8\\.82 · לא קיים במערכת</div></div><button type="button" data-role="paper-promo-open" data-id="' + id + '" aria-label="[^"]*" class="[^"]*">פתח מבצע</button></div>'));
  for (const li of [0, 3, 4]) assert.equal(row(r, 0, li), plain(0, li));
  assert.deepEqual(marks(r), ['ok,ok,ok,ok,ok']);
});

test('3. החלון: 15%, החודש של התעודה ו"משקה 15% · ₪8.82", עם החשבון מוצר-מוצר; שמירה אחת פותחת מבצע אחד לשני המוצרים — והקליטה נשמרת כמו קליטה שבה המבצע היה קיים', async () => {
  const r = await note();
  click(r, { lineMark: '0:0:ok' });
  const before = marks(r);
  click(r, { role: 'paper-promo-open', id: 'hazel' }); // מהשורה של המוצר השני — אותו חלון, אותו מבצע
  assert.equal(sheetShown(r), true);
  const s = sheet(r);
  assert.deepEqual([s.productId, s.productIds, s.receiptId, s.pct, s.start, s.end, s.name, s.from, s.day, s.lastDay, s.warnings, s.force], ['hazel', ['oat', 'hazel'], null, '15', '2026-12-01', '2026-12-31', 'משקה 15% · ₪8.82', 'month', '2026-12-01', '2026-12-01', [], false]);
  const h = sheetHtml(r), text = strip(h);
  assert.match(h, /<div class="font-black text-base text-slate-900 mt-2 leading-tight">2 מוצרים · 15% הנחה<\/div>/);
  assert.match(text, /בתעודה: 2 מוצרים בכוכבית \(מבצע\) שאין להם מבצע במערכת, והנחת מבצעים של ₪15\.87 שאינה מוסברת\. 15% על כל אחד מהם נותן בדיוק את הסכום הזה: משקה שיבולת שועל 1 ליטר — 8 יח׳ × ₪8\.82, הנחה ₪10\.58 משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר — 4 יח׳ × ₪8\.82, הנחה ₪5\.29 האחוז חושב מהתעודה, בהנחה שלמוצרים האלה אותו אחוז הנחה\. יש דף מבצעים\? כדאי לבדוק מולו\./);
  assert.deepEqual([...h.matchAll(/data-paper-promo-member="([^"]+)"/g)].map(m => m[1]), ['oat', 'hazel']);
  assert.doesNotMatch(h, /data-paper-promo-alt/, 'אין הסבר אחר לסכום הזה');
  assert.match(h, /<input id="paperPromoPct" data-pp-field="pct" type="text" inputmode="decimal" autocomplete="off" value="15"/);
  assert.match(h, /<input id="paperPromoName" data-pp-field="name" type="text" autocomplete="off" value="משקה 15% · ₪8\.82"/);
  assert.match(text, /החודש של התעודה \(1\.12\.2026\) — אפשר לשנות\./);
  assert.match(text, /מבצע אחד נפתח ל-2 המוצרים האלה יחד, בלי מינימום\. המוצרים שייכים למבצע שכבר קיים\? "שייך למבצע קיים" — בבדיקת המחירים שבמסך הקליטה\./);
  // הפוקוס על הכפתור הראשי — האחוז כבר מלא, והמקלדת לא קופצת
  assert.match(h, /<button type="button" id="paperPromoSave" data-pp-action="save" data-autofocus class="[^"]*">פתח מבצע<\/button>/);
  // אחוז אחר — אזהרה עם הסכום של שני המוצרים יחד
  sheetType(r, 'pct', '18'); await sheetClick(r, 'save');
  assert.equal(sheetMsg(r), '18% לא נותן את ההנחה שבתעודה (₪15.87) — בתעודה ההנחה היא 15%, וההפרש יישאר פתוח. אפשר לתקן, או ללחוץ "פתח בכל זאת".');
  assert.equal(promoWrites(r).length, 0);
  sheetType(r, 'pct', '15');
  await sheetClick(r, 'save');
  assert.equal(sheetShown(r), false);
  const w = promoWrites(r);
  assert.equal(w.length, 1, 'מבצע אחד');
  const id = w[0].path.at(-1);
  assert.deepEqual(w[0].data, { name: 'משקה 15% · ₪8.82', pct: 15, start: '2026-12-01', end: '2026-12-31', minQty: 1, minUnit: 'unit', cartonSize: null, productIds: ['oat', 'hazel'], type: 'receipt', operationId: id });
  assert.deepEqual(json(r, `promos.find(p => p.id === ${JSON.stringify(id)})`), { id, ...w[0].data });
  // הרשימה: ההודעה בראש החלון, ועל שתי השורות אישור במקום "פתח מבצע"; הסימונים כמו שהיו
  assert.deepEqual(json(r, 'receiptLineNotice'), { tone: 'ok', text: 'המבצע נפתח: משקה 15% · ₪8.82 · 15% ✓' });
  assert.doesNotMatch(rows(r), /data-paper-promo="|paper-promo-open/);
  for (const [li, pid] of [[1, 'oat'], [2, 'hazel']]) assert.match(row(r, 0, li), new RegExp('<div data-paper-promo-done="' + pid + '" class="[^"]*"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> המבצע נפתח במערכת: 15% · 1\\.12\\.2026 עד 31\\.12\\.2026</div>'));
  assert.deepEqual(marks(r), before);
  assert.deepEqual(json(r, 'receiptPaperPromos()'), []);
  assert.equal(r.run('receiptPriceAudit().complete'), true);
  assert.deepEqual(json(r, 'receiptPriceAudit().documents.map(d => [d.knownSummaryDiscount, d.summaryRemainder, d.summaryPending])'), [[15.87, 0, false]]);
  // עד התעודה השמורה — בדיוק כמו קליטה שבה המבצע היה במאגר מלכתחילה
  for (const li of [1, 2, 3, 4]) click(r, { lineMark: '0:' + li + ':ok' });
  const saved = await finishAndSave(r);
  const known = await note({ system: [...promos, OAT_PROMO] });
  assert.doesNotMatch(rows(known), /data-paper-promo/);
  markAll(known);
  const expected = await finishAndSave(known);
  const money = rc => ({ status: rc.status, items: rc.items, totalExVat: rc.totalExVat, calculatedExVat: rc.calculatedExVat, grossExVat: rc.grossExVat, supplierDiscount: rc.supplierDiscount, noteTotalInc: rc.noteTotalInc,
    unresolvedAmountGap: rc.unresolvedAmountGap, unresolvedUnitsGap: rc.unresolvedUnitsGap, supplierCreditClaim: rc.supplierCreditClaim, findings: rc.aiAudit && rc.aiAudit.findings, hasDiscrepancy: rc.aiAudit && rc.aiAudit.hasDiscrepancy });
  assert.deepEqual(money(saved), money(expected));
  assert.equal(saved.status, 'ok'); assert.equal(saved.unresolvedAmountGap, 0);
  assert.deepEqual(saved.items.filter(l => ['oat', 'hazel'].includes(l.productId)).map(l => [l.productId, l.qty, l.unitPrice, l.basePrice, l.lineTotal, l.promoPct]), [['oat', 8, 7.497, 8.82, 59.98, 15], ['hazel', 4, 7.497, 8.82, 29.99, 15]]);
  assert.equal(saved.totalExVat, r2(112 * 5.36 + 12 * 8.82 + 18 * 4.6 + 8 * 7.32 - 15.87));
});

test('4. "למה הבדיקה עדיין לא הושלמה?": האחוז כתוב בכרטיס, עם כפתור שפותח את החלון; "פתח מבצע חדש למוצר" פותח את העורך עם האחוז; חלון הסיכום', async () => {
  const r = await note();
  const help = r.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), true)'), text = strip(help);
  assert.match(text, /הנחת המבצעים בתעודה: ₪15\.87 · מבצעים שנמצאו במאגר לשורות התעודה: ₪0\.00 \. ₪15\.87 מההנחה עדיין לא מוסברים על ידי המבצעים שבמאגר — כנראה המבצע שחסר במאגר \(למטה\)\./);
  assert.match(help, /<span data-paper-pct="oat">האחוז חושב מהתעודה: <b>15%<\/b> על 2 המוצרים שאין להם מבצע נותן בדיוק ₪15\.87 — לאגורה\.<\/span>/);
  assert.equal((help.match(/data-paper-pct=/g) || []).length, 1, 'פעם אחת לשני המוצרים');
  assert.match(text, /מה לעשות\? פתח את המבצע של "משקה שיבולת שועל 1 ליטר", "משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר" — 15%, כמו שחושב מהתעודה \(הכפתור למטה\)\. המוצרים שייכים למבצע שכבר קיים\? "שייך למבצע קיים"\./);
  assert.match(help, /<button type="button" data-role="paper-promo-open" data-id="oat" class="btn-tap w-full min-h-\[44px\] mt-2 rounded-xl bg-rose-600 text-white font-black text-sm"><i class="fa-solid fa-plus" aria-hidden="true"><\/i> פתח מבצע 15% ל-2 המוצרים<\/button>/);
  assert.equal((help.match(/data-role="paper-promo-open"/g) || []).length, 1);
  // על כל מוצר: האחוז, במקום "בדוק את אחוז ההנחה ואת התאריכים"; "שייך למבצע קיים" ו"פתח מבצע חדש למוצר" — כמו קודם
  assert.equal((text.match(/בתעודה המוצר מסומן בכוכבית \(מבצע\), אבל במאגר אין לו מבצע בתוקף לתאריך התעודה\. לפי התעודה: 15% הנחה — ₪7\.50 ליח׳ במקום ₪8\.82\./g) || []).length, 2);
  assert.doesNotMatch(text, /בדוק את אחוז ההנחה|הגדר את המבצע של/);
  assert.equal((help.match(/data-existing-promo-picker/g) || []).length, 2);
  assert.deepEqual([...help.matchAll(/data-role="price-add-promo" data-doc="(\d+)" data-row="(\d+)"/g)].map(m => m[1] + ':' + m[2]), ['0:1', '0:2']);
  // המסך עצמו (מסך הקליטה): הכרטיס שם, והכפתור — דרך מאזין הלחיצות של המסך — פותח את אותו חלון
  r.run(`$('receiptQuantityModal').classList.add('hidden'); renderReceiving()`);
  assert.match(app(r), /<span data-paper-pct="oat">האחוז חושב מהתעודה: <b>15%<\/b>/);
  r.click('paper-promo-open', 'oat');
  assert.equal(sheetShown(r), true);
  assert.deepEqual([sheet(r).pct, sheet(r).productIds, sheet(r).name], ['15', ['oat', 'hazel'], 'משקה 15% · ₪8.82']);
  await sheetClick(r, 'cancel');
  // "פתח מבצע חדש למוצר": העורך המלא, למוצר הזה, עם האחוז שחושב ועם ההסבר — בלי שמירה עד שבודקים ושומרים שם
  r.click('price-add-promo', null, { doc: '0', row: '2' });
  assert.equal(r.run('currentView'), 'promoEdit');
  assert.deepEqual(json(r, '[promoEdit.pct, promoEdit.productIds, promoEdit.name, promoEdit.start, promoEdit.end]'), [15, ['hazel'], 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', '2026-12-01', '2026-12-01']);
  assert.equal(r.run('promoEdit.receiptNotice'), 'אחוז ההנחה המוצע (15%) חושב מהתעודה: 15% על 2 מוצרים בכוכבית שאין להם מבצע: ₪15.87 בדיוק. בדוק מול דף המבצעים לפני השמירה. התאריכים מוגדרים ליום התעודה וניתנים לשינוי.');
  assert.equal(promoWrites(r).length, 0);
  // חלון הסיכום (בלי כפתורי החלטה): ההודעה הקצרה על כל מוצר, עם "פתח מבצע"; בלי הכפתור הגדול
  const summary = r.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), false)');
  assert.match(summary, /<span data-paper-pct="oat">האחוז חושב מהתעודה: <b>15%<\/b> על 2 המוצרים שאין להם מבצע נותן בדיוק ₪15\.87 — לאגורה\.<\/span>/);
  assert.match(strip(summary), /פתח את המבצע של "משקה שיבולת שועל 1 ליטר", "משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר" — 15%, כמו שחושב מהתעודה \(הכפתור למטה\)\. משקה שיבולת שועל 1 ליטר/);
  assert.deepEqual([...summary.matchAll(/<button type="button" data-role="paper-promo-open" data-id="([^"]+)"[^>]*>([^<]*)<\/button>/g)].map(m => m[1] + ':' + m[2]), ['oat:פתח מבצע', 'hazel:פתח מבצע']);
  assert.doesNotMatch(summary, /חזור למסך הקליטה להשלמת המבצע|data-existing-promo-picker|price-add-promo/);
});

test('5. בלי לפתוח: במסך ההשוואה הכרטיס "חסר מבצע במאגר" מדבר על שני המוצרים, עם החשבון, והכפתור שלו פותח את אותו חלון', async () => {
  const r = await note();
  markAll(r);
  await finish(r);
  assert.equal(r.run('currentView'), 'reconcile');
  assert.equal(r.run('aiScanEvaluation.valid'), false);
  const gaps = json(r, `aiScanEvaluation.findings.filter(f => f.type === 'promo_missing_catalog')`);
  assert.equal(gaps.length, 1);
  assert.deepEqual([gaps[0].productId, gaps[0].pct, gaps[0].amount, gaps[0].qty, gaps[0].unitPrice, gaps[0].starred], ['oat', 15, 15.87, 12, 8.82, true]);
  assert.deepEqual(gaps[0].products, [{ productId: 'oat', name: 'משקה שיבולת שועל 1 ליטר', qty: 8, unitPrice: 8.82, amount: 10.58 }, { productId: 'hazel', name: 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', qty: 4, unitPrice: 8.82, amount: 5.29 }]);
  assert.equal(json(r, 'aiScanEvaluation.errors')[0], 'חסר מבצע במאגר: משקה שיבולת שועל 1 ליטר · משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר 15% (₪15.87). הנייר נתן הנחה שהמערכת אינה מכירה, ולכן החשבון אינו נסגר.');
  assert.doesNotMatch(json(r, 'aiScanEvaluation.errors').join(' '), /בדוק בדף המבצעים איזה מוצר קיבל הנחה/);
  const screen = app(r);
  assert.match(strip(screen), /חסר מבצע במאגר — זו הסיבה שהחשבון לא נסגר תנובה נתנה בתעודה הנחה של ₪15\.87 על 2 מוצרים שמסומנים בכוכבית, ולמוצרים האלה אין מבצע במערכת\. משקה שיבולת שועל 1 ליטר: 8 יח׳ × ₪8\.82 × 15% = ₪10\.58 משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר: 4 יח׳ × ₪8\.82 × 15% = ₪5\.29 יחד ₪15\.87 — מדויק לאגורה\. האחוז חושב מהתעודה, בהנחה שלמוצרים האלה אותו אחוז הנחה\./);
  assert.match(screen, /<button data-role="ai-create-missing-promo" data-id="oat" class="[^"]*"><i class="fa-solid fa-plus ml-1"><\/i>פתח מבצע 15% ל-2 המוצרים וחשב מחדש<\/button>/);
  assert.equal((screen.match(/data-role="ai-create-missing-promo"/g) || []).length, 1);
  // גם בדיקת המחירים שבראש המסך אומרת את אותו אחוז
  assert.match(screen, /<span data-paper-pct="oat">האחוז חושב מהתעודה: <b>15%<\/b> על 2 המוצרים שאין להם מבצע נותן בדיוק ₪15\.87 — לאגורה\.<\/span>/);
  // הכפתור שבכרטיס: אותו חלון "פתח מבצע" — לא שאלת אישור
  r.click('ai-create-missing-promo', 'oat');
  assert.equal(sheetShown(r), true);
  assert.deepEqual(json(r, 'testConfirms'), []);
  assert.deepEqual([sheet(r).pct, sheet(r).productIds, sheet(r).start, sheet(r).end, sheet(r).name], ['15', ['oat', 'hazel'], '2026-12-01', '2026-12-31', 'משקה 15% · ₪8.82']);
  await sheetClick(r, 'save');
  assert.equal(sheetShown(r), false);
  assert.deepEqual(promoWrites(r).map(w => [w.data.pct, w.data.productIds]), [[15, ['oat', 'hazel']]]);
  assert.equal(r.toasts.at(-1), 'המבצע נפתח: משקה 15% · ₪8.82 · 15% ✓');
  assert.equal(r.run('aiScanEvaluation.valid'), true);
  assert.deepEqual(json(r, 'aiScanEvaluation.errors'), []);
  assert.doesNotMatch(app(r), /חסר מבצע במאגר|data-paper-promo|ai-create-missing-promo|data-paper-pct/);
  assert.deepEqual(json(r, `reconcileData.filter(l => ['oat', 'hazel'].includes(l.productId)).map(l => [l.productId, l.price, l.basePrice, l.promoPct, l.promoOn])`), [['oat', 7.497, 8.82, 15, true], ['hazel', 7.497, 8.82, 15, true]]);
  if (!r.run('!!pendingReceipt')) { r.click('ai-apply'); await settle(); }
  await r.run('confirmReceipt()'); await settle();
  const w = r.writes.find(x => x.op === 'set' && x.path.includes('receipts'));
  assert.deepEqual([w.data.status, w.data.unresolvedAmountGap, w.data.items.filter(l => l.promoPct === 15).map(l => l.productId)], ['ok', 0, ['oat', 'hazel']]);
  // ממצא של המנוע שאין מאחוריו הודעה על השורות (שאלת האישור הישנה): גם שם — מבצע אחד לשני המוצרים
  const old = await note();
  markAll(old); await finish(old);
  old.run('paperPromoLookup = () => null');
  old.click('ai-create-missing-promo', 'oat');
  assert.equal(sheetShown(old), false);
  assert.deepEqual(json(old, 'testConfirms.map(x => [x.title, x.label])'), [['פתיחת מבצע חסר', 'פתח מבצע']]);
  await old.run('testConfirms.pop().cb()'); await settle();
  assert.deepEqual(old.writes.filter(x => x.op === 'set' && x.path.includes('promos')).map(x => [x.data.name, x.data.pct, x.data.productIds, x.data.start, x.data.end]), [['משקה 15% · ₪8.82', 15, ['oat', 'hazel'], '2026-12-01', '2026-12-31']]);
  assert.equal(old.run('aiScanEvaluation.valid'), true);
});

test('6. מה קודם למה: אחוז אחד על כל המוצרים שבכוכבית קודם למוצר יחיד (וכשגם מוצר יחיד היה נותן את הסכום — החלון אומר זאת); ומה נשאר לא ידוע', async () => {
  // 8 + 4 יח׳ ב-20%: 14.11 + 7.06 = 21.17 — וגם 30% על הראשון לבדו נותן 21.17. עד 167 נכתב "30%" על הראשון, והשני נשאר בלי אחוז.
  const both = await scan([paper(NOTE, 21.17)]);
  assert.deepEqual(json(both, `[paperPromoExactPct([{ quantity: 8, originalUnitPrice: 8.82 }], 2117), paperPromoExactPct([{ quantity: 4, originalUnitPrice: 8.82 }], 2117)]`), [30, null]);
  assert.deepEqual(paperPromos(both), [['oat', 20, 8, 14.11, 'oat+hazel', 21.17], ['hazel', 20, 4, 7.06, 'oat+hazel', 21.17]]);
  assert.deepEqual(json(both, 'receiptPaperPromos()[1].alts'), [{ productId: 'oat', name: 'משקה שיבולת שועל 1 ליטר', pct: 30 }]);
  click(both, { role: 'paper-promo-open', id: 'oat' });
  assert.equal(sheet(both).pct, '20');
  assert.match(sheetHtml(both), /<div data-paper-promo-alt class="text-\[11px\] font-bold text-amber-800 mt-1">גם 30% על "משקה שיבולת שועל 1 ליטר" לבדו נותן את אותו סכום — פחות סביר, כי גם שאר המוצרים מסומנים בכוכבית\.<\/div>/);
  await sheetClick(both, 'cancel');
  // מסך ההשוואה אומר אותו אחוז — לא "30%" על מוצר אחד
  markAll(both); await finish(both);
  assert.deepEqual(json(both, `aiScanEvaluation.findings.filter(f => f.type === 'promo_missing_catalog').map(f => [f.pct, f.amount, (f.products || []).map(x => x.productId + ':' + x.amount)])`), [[20, 21.17, ['oat:14.11', 'hazel:7.06']]]);
  // 4 + 4 יח׳ ב-15%: 5.29 + 5.29 = 10.58 — וגם 30% על כל אחד מהם לבדו. עד 167: לא ידוע.
  const equal = await scan([paper([['milk', 112], ['oat', 4, true], ['hazel', 4, true], ['cottage', 18]], 10.58)]);
  assert.deepEqual(paperPromos(equal), [['oat', 15, 4, 5.29, 'oat+hazel', 10.58], ['hazel', 15, 4, 5.29, 'oat+hazel', 10.58]]);
  assert.deepEqual(json(equal, 'receiptPaperPromos()[0].alts.map(a => [a.productId, a.pct])'), [['oat', 30], ['hazel', 30]]);
  // מוצר אחד לבדו נותן את כל ההנחה, ואין אחוז משותף — כמו ב-164: האחוז שלו, והשני נשאר בלי אחוז
  const one = await scan([paper([['milk', 112], ['hazel', 4, true], ['cream', 2, true], ['cottage', 18]], 5.29)]);
  assert.deepEqual(paperPromos(one), [['hazel', 15, 4, 5.29, '', null], ['cream', null, 2, null, '', null]]);
  assert.match(row(one, 0, 1), /בתעודה קיים מבצע: 15% הנחה<\/div><div class="text-xs font-bold text-slate-700 mt-0\.5">₪7\.50 ליח׳ במקום ₪8\.82 · המבצע לא קיים במערכת<\/div><button type="button" data-role="paper-promo-open" data-id="hazel" aria-label="פתח מבצע: משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר"[^>]*><i class="fa-solid fa-plus" aria-hidden="true"><\/i> פתח מבצע<\/button>/);
  click(one, { role: 'paper-promo-open', id: 'hazel' });
  assert.deepEqual([sheet(one).productIds, sheet(one).name, sheet(one).pct], [['hazel'], 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', '15']);
  assert.match(strip(sheetHtml(one)), /בתעודה: 4 יח׳ ב-₪7\.50 ליח׳ במקום ₪8\.82 15% הנחה · ₪5\.29 מהנחת המבצעים שבסיכום התעודה/);
  assert.match(strip(sheetHtml(one)), /המבצע נפתח למוצר הזה בלבד, בלי מינימום\./);
  await sheetClick(one, 'cancel');
  // אחוזים שונים (15% ו-10%): 5.29 + 0.40 = 5.69 — שום אחוז אחד אינו נותן את זה, ולכן לא ידוע, כמו קודם; החלון מחכה לאחוז
  const mixed = await scan([paper([['milk', 112], ['hazel', 4, true], ['cream', 2, true], ['cottage', 18]], 5.69)]);
  assert.deepEqual(paperPromos(mixed), [['hazel', null, 4, null, '', null], ['cream', null, 2, null, '', null]]);
  assert.match(strip(row(mixed, 0, 1)), /בתעודה קיים מבצע על המוצר \(כוכבית\) אחוז ההנחה לא ידוע מהתעודה · המבצע לא קיים במערכת פתח מבצע/);
  assert.match(strip(mixed.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), true)')), /הגדר את המבצע של "משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר", "שמנת חמוצה 15% 200 מ״ל" — שייך למבצע קיים או פתח מבצע חדש \(למטה\)\. משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר בתעודה המוצר מסומן בכוכבית \(מבצע\), אבל במאגר אין לו מבצע בתוקף לתאריך התעודה\. בדוק את אחוז ההנחה ואת התאריכים\./);
  assert.doesNotMatch(mixed.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), true)'), /data-paper-pct|data-role="paper-promo-open"/);
  click(mixed, { role: 'paper-promo-open', id: 'hazel' });
  assert.equal(sheet(mixed).pct, ''); assert.deepEqual(sheet(mixed).productIds, ['hazel']);
  // אחרי שהראשון נפתח, מה שנשאר שייך לשני — והאחוז שלו כבר ידוע (כמו ב-164)
  sheetType(mixed, 'pct', '15'); await sheetClick(mixed, 'save');
  assert.deepEqual(paperPromos(mixed), [['cream', 10, 2, 0.4, '', null]]);
  // שלוש שורות בכוכבית, שתיים ב-15% והשלישית בלי הנחה בתעודה (כוכבית שאין מאחוריה כסף): לא ידוע לאף אחת — כמו קודם
  const extra = await scan([paper([['milk', 112], ['oat', 8, true], ['hazel', 4, true], ['cottage', 18, true]], 15.87)]);
  assert.deepEqual(paperPromos(extra).map(x => [x[0], x[1]]), [['oat', null], ['hazel', null], ['cottage', null]]);
  // מוצר בכוכבית שכבר יש לו מבצע במערכת אינו חלק מהחשבון: הקוטג׳ (12%, 9.94) מוסבר, ו-15.87 שנשארו — 15% על שני האחרים
  const withKnown = await scan([paper([['milk', 112], ['oat', 8, true], ['hazel', 4, true], ['cottage', 18, true]], 25.81)], { system: [...promos, { id: 'p-cottage-dec', name: 'קוטג׳ 12% · ₪4.6', pct: 12, productIds: ['cottage'], ...DEC }] });
  assert.deepEqual(json(withKnown, 'receiptPriceAudit().documents.map(d => [d.knownSummaryDiscount, d.summaryRemainder])'), [[9.94, 15.87]]);
  assert.deepEqual(paperPromos(withKnown), [['oat', 15, 8, 10.58, 'oat+hazel', 15.87], ['hazel', 15, 4, 5.29, 'oat+hazel', 15.87]]);
  // שורה שהמחיר המודפס בה אינו מחיר המאגר אינה "מבצע שלא קיים במערכת" — כמו קודם — והיא גם אינה נכנסת לחשבון: השורה האחרת
  // נשארת לבדה, ועליה לבדה שום מספר שלם אינו נותן את ההנחה
  const priced = await scan([paper([['milk', 112], ['oat', 8, true], ['hazel', 4, true, 9.1], ['cottage', 18]], 15.87)]);
  assert.deepEqual(paperPromos(priced), [['oat', null, 8, null, '', null]]);
  // אחוז מעל 50 אינו מוצע
  const huge = await scan([paper(NOTE, 63.5)]);
  assert.deepEqual(paperPromos(huge).map(x => [x[0], x[1]]), [['oat', null], ['hazel', null]]);
  // שורה בכוכבית שנשארת מחוץ לחשבון — מוצר שלא זוהה, או מחיר מודפס שאינו מחיר המאגר — יכולה להחזיק חלק מאותה הנחה: האחוז המשותף
  // אינו מוצע, גם כשהחשבון על שתי האחרות יוצא לאגורה. מוצר אחד לבדו — כמו קודם.
  const eligible = (productId, quantity, price) => ({ productId, name: productId, printedPromo: true, hasActivePromo: false, basePriceCheckable: true, printedVsCatalog: { off: false }, quantity, originalUnitPrice: price, catalogBasePrice: price });
  const unknownRow = { productId: null, name: 'שורה שלא זוהתה', printedPromo: true, quantity: 6, originalUnitPrice: 4.39 };
  const rule = (list, cents) => json(huge, `paperPromoDocMissing(${JSON.stringify(list)}, ${cents}).map(g => [g.rows[0].productId, g.pct])`);
  const two = [eligible('oat', 8, 8.82), eligible('hazel', 4, 8.82)];
  assert.deepEqual(rule(two, 1587), [['oat', 15], ['hazel', 15]]);
  assert.deepEqual(rule([...two, unknownRow], 1587), [['oat', null], ['hazel', null]]);
  assert.deepEqual(rule([...two, { ...eligible('soy', 8, 7.5), printedVsCatalog: { off: true } }], 1587), [['oat', null], ['hazel', null]]);
  assert.deepEqual(rule([eligible('hazel', 4, 8.82), unknownRow], 529), [['hazel', 15]]);
  // שורה בכוכבית שלמוצר שלה כבר יש מבצע במערכת, ושורה בלי כוכבית — אינן מפריעות לחשבון
  assert.deepEqual(rule([...two, { ...eligible('cottage', 18, 4.6), hasActivePromo: true }, { ...eligible('milk', 112, 5.36), printedPromo: false }], 1587), [['oat', 15], ['hazel', 15]]);
  // מסך ההשוואה אינו מחשב את האחוז המשותף בעצמו: הוא מקבל את הסלים של בדיקת המחירים (aiPaperPromoBaskets). סל אחד שההנחה שלו
  // היא בדיוק השארית — הממצא; יש סל אבל לא כך — אין ממצא (וגם לא ניחוש של מוצר יחיד, שעלול לסתור את בדיקת המחירים); בלי סלים — כמו 167
  const engine = (cents, baskets) => json(huge, `(() => { const item = (id, qty) => ({ product: products.find(p => p.id === id), qty, paperUnitPrice: 8.82, promotionTexts: ['*'] });
    const g = aiDetectCatalogPromoGap(${cents}, new Map([['oat', item('oat', 8)], ['hazel', item('hazel', 4)]]), '2026-12-01', ${JSON.stringify(baskets)});
    return g && [g.productId, g.pct, g.amount, (g.products || []).map(x => x.productId + ':' + x.amount).join('+')]; })()`);
  const member = (productId, qty, saving) => ({ productId, name: productId, base: 8.82, qty, saving, day: '2026-12-01', lastDay: '2026-12-01' });
  const basket20 = [member('oat', 8, 14.11), member('hazel', 4, 7.06)];
  const baskets20 = basket20.map(m => ({ productId: m.productId, pct: 20, basket: basket20, total: 21.17 }));
  assert.deepEqual(engine(2117, baskets20), ['oat', 20, 21.17, 'oat:14.11+hazel:7.06']);
  assert.deepEqual(engine(2117, null), ['oat', 30, 21.17, ''], 'בלי סלים — המוצר היחיד, כמו ב-167');
  assert.deepEqual(engine(2117, []), ['oat', 30, 21.17, '']);
  assert.equal(engine(2116, baskets20), null, 'הסל אינו השארית: בלי ממצא, וגם לא 30% על מוצר אחד');
  assert.equal(engine(2117, [baskets20[0]]), null, 'סל שלא כל המוצרים שלו ברשימה');
  assert.equal(engine(2117, [baskets20[0], { ...baskets20[1], pct: 15 }]), null);
});

test('7. תעודה שנשמרה פתוחה: "מה לעשות עכשיו" — מבצע אחד על 2 מוצרים; "פתח מבצע" מעביר את שתי השורות למחיר המבצע והתעודה נסגרת; גם תעודה אחרת מאותה תקופה', async () => {
  const r = await note();
  markAll(r);
  const { rc, summary } = await parkAndSave(r);
  // חלון הסיכום לפני השמירה: ההודעה על שני המוצרים, עם "פתח מבצע"
  assert.deepEqual([...summary.matchAll(/<div data-paper-promo="([^"]+)"/g)].map(m => m[1]), ['oat', 'hazel']);
  // נשמרה פתוחה: הפער הוא ההנחה שלא שויכה, ושתי השורות במחיר המלא
  assert.deepEqual([rc.status, rc.unresolvedAmountGap], ['open', -15.87]);
  assert.deepEqual(rc.items.filter(l => ['oat', 'hazel'].includes(l.productId)).map(l => [l.productId, l.unitPrice, l.promoPct, l.lineTotal]), [['oat', 8.82, 0, 70.56], ['hazel', 8.82, 0, 35.28]]);
  // תעודה נוספת מ-3.12 שרק האגוזי לוז בה (4 יח׳, ההנחה 5.29) — נשמרה פתוחה באותה דרך
  const other = await scan([paper([['milk', 20], ['hazel', 4, true]], 5.29, { number: '561011999', date: '2026-12-03' })], { today: '2026-12-03' });
  markAll(other, 2);
  const second = (await parkAndSave(other)).rc; second.id = 'rc-second';
  history(r, [rc, second]);
  r.run(`todayStr = () => '2026-12-04'`);
  assert.deepEqual(json(r, 'savedReceiptPaperPromos(receipts[0])'), [hit(OAT), hit(HAZEL)]);
  assert.deepEqual(json(r, 'savedReceiptPaperPromos(receipts[1]).map(x => [x.productId, x.pct, x.saving, x.basket || null, x.day])'), [['hazel', 15, 5.29, null, '2026-12-03']]);
  const c = card(r, rc.id);
  assert.match(c, /<span class="text-rose-600 font-black">מבצע בתעודה שלא קיים במערכת<\/span>/);
  assert.deepEqual([...c.matchAll(/<div data-paper-promo="([^"]+)" class="mt-1\.5 /g)].map(m => m[1]), ['oat', 'hazel']);
  assert.match(c, new RegExp('data-plain-action="paper_promo"><div class="text-\\[11px\\] font-black text-rose-600">מה לעשות עכשיו</div><div class="font-black text-slate-900 text-sm mt-0\\.5">בתעודה קיים מבצע על 2 מוצרים, שלא קיים במערכת · משקה שיבולת שועל 1 ליטר · משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר · 15%</div>' +
    '<div class="text-\\[11px\\] font-bold text-slate-600 mt-1">זו ההנחה שנשארה בתעודה כפער סכום \\(₪15\\.87\\)\\. אחרי "פתח מבצע" השורות עוברות למחיר המבצע, והפער נסגר\\.</div>' +
    '<button data-role="paper-promo-open" data-id="oat" data-receipt="' + rc.id + '" class="[^"]*">פתח מבצע</button></div>'));
  // "פתח מבצע" מהכרטיס
  const writesBefore = r.writes.length;
  r.click('paper-promo-open', 'oat', { receipt: rc.id });
  assert.equal(sheetShown(r), true);
  assert.deepEqual([sheet(r).receiptId, sheet(r).pct, sheet(r).productIds, sheet(r).start, sheet(r).end], [rc.id, '15', ['oat', 'hazel'], '2026-12-01', '2026-12-31']);
  assert.match(strip(sheetHtml(r)), /מבצע אחד נפתח ל-2 המוצרים האלה יחד, בלי מינימום\. אחרי הפתיחה השורות שלהם בתעודה יעברו למחיר המבצע — רק אם זה סוגר את פער הסכום שנשאר בה\./);
  await sheetClick(r, 'save');
  const added = r.writes.slice(writesBefore);
  assert.deepEqual(added.map(w => [w.op, w.path.at(-2), w.op === 'update' ? w.path.at(-1) : null]), [['set', 'promos', null], ['update', 'receipts', rc.id], ['update', 'receipts', 'rc-second']]);
  assert.deepEqual(added[0].data.productIds, ['oat', 'hazel']);
  // התעודה: שתי השורות במחיר המבצע, הפער נסגר, "ok"; שאר השורות לא השתנו
  assert.deepEqual([added[1].data.status, added[1].data.unresolvedAmountGap, added[1].data.unresolvedUnitsGap, added[1].data.totalExVat], ['ok', 0, 0, rc.totalExVat]);
  assert.deepEqual(added[1].data.items.filter(l => ['oat', 'hazel'].includes(l.productId)).map(l => [l.productId, l.qty, l.unitPrice, l.basePrice, l.lineTotal, l.promoPct]), [['oat', 8, 7.497, 8.82, 59.98, 15], ['hazel', 4, 7.497, 8.82, 29.99, 15]]);
  assert.deepEqual(added[1].data.items.filter(l => !['oat', 'hazel'].includes(l.productId)), rc.items.filter(l => !['oat', 'hazel'].includes(l.productId)));
  // התעודה השנייה, שרק אחד מהמוצרים בה: השורה שלו במחיר המבצע, ונסגרה
  assert.deepEqual([added[2].data.status, added[2].data.unresolvedAmountGap, added[2].data.items.find(l => l.productId === 'hazel').promoPct], ['ok', 0, 15]);
  assert.deepEqual(json(r, 'receipts.map(x => [x.status, x.unresolvedAmountGap])'), [['ok', 0], ['ok', 0]]);
  assert.equal(r.toasts.at(-1), 'המבצע נפתח: משקה 15% · ₪8.82 · 15% · 2 תעודות אומתו ✓');
  const done = card(r, rc.id);
  assert.match(done, /<i class="fa-solid fa-circle-check"><\/i> אומתה<\/span>/);
  assert.doesNotMatch(done, /data-paper-promo|paper-promo-open|data-plain-action|הפרשים מול התעודה/);
  assert.deepEqual(json(r, 'receipts.map(x => savedReceiptPaperPromos(x).length)'), [0, 0]);
  // מבצע שאינו סוגר את הפער לאגורה אינו משנה את התעודה: 18% במקום 15%
  const g = await note();
  markAll(g);
  const open = (await parkAndSave(g)).rc;
  history(g, [open]);
  const info = 'savedReceiptPaperPromos(receipts[0])[0]';
  assert.equal(g.run(`paperPromoReceiptFix(receipts[0], ${info}, ${JSON.stringify({ ...OAT_PROMO, pct: 18 })})`), null);
  // מבצע של אחד מהשניים בלבד מעביר רק את השורה שלו — ואינו סוגר את התעודה, ולכן שום דבר לא נכתב
  assert.equal(g.run(`paperPromoReceiptFix(receipts[0], ${info}, ${JSON.stringify({ ...OAT_PROMO, productIds: ['oat'] })})`), null);
  assert.equal(json(g, `paperPromoReceiptFix(receipts[0], ${info}, ${JSON.stringify(OAT_PROMO)})`).open, false);
});

test('8. שתי תעודות בקליטה אחת: מוצר שבשתיהן מקבל את האחוז כששתיהן מסכימות, והסכום שבכרטיס של כל תעודה הוא שלה', async () => {
  // תעודה א: שיבולת שועל 8 + אגוזי לוז 4 (15.87). תעודה ב: שיבולת שועל 4 בלבד (5.29).
  const r = await scan([paper(NOTE, DISCOUNT), paper([['milk', 10], ['oat', 4, true]], 5.29, { number: '561011707' })]);
  assert.deepEqual(json(r, 'receiptPriceAudit().documents.map(d => [d.index, d.summaryRemainder])'), [[0, 15.87], [1, 5.29]]);
  // המוצר שבשתי התעודות: 12 יח׳, 10.58 + 5.29; המבצע — לשני המוצרים, 21.16 יחד
  assert.deepEqual(paperPromos(r), [['oat', 15, 12, 15.87, 'oat+hazel', 21.16], ['hazel', 15, 4, 5.29, 'oat+hazel', 21.16]]);
  const help = r.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), true)');
  // בכל כרטיס — מה שבתעודה שלו: בשנייה רק שיבולת השועל, ₪5.29; והכפתור בשתיהן פותח את אותו מבצע, לשני המוצרים
  assert.deepEqual([...help.matchAll(/<span data-paper-pct="oat">האחוז חושב מהתעודה: <b>15%<\/b> על ([^<]*)<\/span>/g)].map(m => m[1].replace(/&quot;/g, '"')), ['2 המוצרים שאין להם מבצע נותן בדיוק ₪15.87 — לאגורה.', '"משקה שיבולת שועל 1 ליטר" נותן בדיוק ₪5.29 — לאגורה.']);
  assert.deepEqual([...help.matchAll(/data-role="paper-promo-open" data-id="([^"]+)"[^>]*><i[^>]*><\/i> ([^<]*)<\/button>/g)].map(m => m[1] + ':' + m[2]), ['oat:פתח מבצע 15% ל-2 המוצרים', 'oat:פתח מבצע 15% ל-2 המוצרים']);
  click(r, { role: 'paper-promo-open', id: 'oat' });
  await sheetClick(r, 'save');
  assert.deepEqual(promoWrites(r).map(w => [w.data.pct, w.data.productIds]), [[15, ['oat', 'hazel']]]);
  assert.deepEqual(json(r, 'receiptPaperPromos()'), []);
  assert.equal(r.run('receiptPriceAudit().complete'), true);
  // שתי תעודות שאינן מסכימות על המוצר (15% באחת, 10% בשנייה): האחוז שלו לא ידוע — וגם של אגוזי הלוז, כי ה-15% שלו חושב בתעודה
  // הראשונה בהנחה ששיבולת השועל באותו אחוז, וההנחה הזאת לא מתקיימת (עד הגרסה הראשונה של 168 נכתב עליו 15%)
  const clash = await scan([paper(NOTE, DISCOUNT), paper([['milk', 10], ['oat', 4, true]], 3.53, { number: '561011708' })]);
  assert.deepEqual(paperPromos(clash), [['oat', null, 12, null, '', null], ['hazel', null, 4, null, '', null]]);
});

test('9. התקופה של מבצע לכמה מוצרים אינה נכנסת למבצע אחר של אף אחד מהם; ותקופה שחופפת מבצע של אחד מהם — אזהרה', async () => {
  // 10.12: לאגוזי לוז היה מבצע 1.12–5.12 (נגמר), ולשיבולת שועל כבר הוגדר מבצע מ-20.12
  const system = [...promos, { id: 'p-hazel-early', name: 'אגוזי לוז תחילת חודש', pct: 10, productIds: ['hazel'], ...DEC, end: '2026-12-05' },
    { id: 'p-oat-late', name: 'שיבולת שועל סוף חודש', pct: 20, productIds: ['oat'], ...DEC, start: '2026-12-20' }];
  const r = await scan([paper(NOTE, DISCOUNT, { date: '2026-12-10' })], { system, today: '2026-12-10' });
  assert.deepEqual(json(r, `[paperPromoPeriod('2026-12-10', ['oat', 'hazel']), paperPromoPeriod('2026-12-10', 'oat'), paperPromoPeriod('2026-12-10', 'hazel'), paperPromoPeriod('2026-12-10', null)]`),
    [{ start: '2026-12-06', end: '2026-12-19', from: 'month' }, { start: '2026-12-01', end: '2026-12-19', from: 'month' }, { start: '2026-12-06', end: '2026-12-31', from: 'month' }, { start: '2026-12-01', end: '2026-12-31', from: 'month' }]);
  click(r, { role: 'paper-promo-open', id: 'oat' });
  assert.deepEqual([sheet(r).start, sheet(r).end, sheet(r).productIds], ['2026-12-06', '2026-12-19', ['oat', 'hazel']]);
  sheetType(r, 'start', '2026-12-01'); await sheetClick(r, 'save');
  assert.equal(sheetMsg(r), 'לאחד המוצרים כבר יש מבצע בתקופה הזאת: "אגוזי לוז תחילת חודש" (1.12.2026 עד 5.12.2026). כשמוצר נמצא בשני מבצעים חופפים, המבצע עם יותר מוצרים קובע. אפשר לתקן, או ללחוץ "פתח בכל זאת".');
  assert.equal(promoWrites(r).length, 0);
  sheetType(r, 'start', '2026-12-06'); await sheetClick(r, 'save');
  assert.deepEqual(promoWrites(r).map(w => [w.data.start, w.data.end, w.data.productIds]), [['2026-12-06', '2026-12-19', ['oat', 'hazel']]]);
  // שם ברירת המחדל: אותה מילה ראשונה ואותו מחיר — כמו בייבוא דף המבצעים ("משקה 15% · ₪8.82"); מחירים שונים — בלי המחיר; שמות
  // שונים — "מבצע 15% · 3 מוצרים", כדי שהשם לא יציג משפחה אחת כשבסל יש כמה
  const name = (list, pct) => json(r, `paperPromoBasketName(${JSON.stringify(list.map(([n, base]) => ({ name: n, base })))}, ${pct})`);
  assert.equal(name([['משקה שיבולת שועל 1 ליטר', 8.82], ['משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', 8.82]], 15), 'משקה 15% · ₪8.82');
  assert.equal(name([['משקה סויה מועשר 1 ליטר', 7.32], ['משקה סויה וניל 1 ליטר', 7.67]], 15), 'משקה 15%');
  assert.equal(name([['משקה סויה מועשר 1 ליטר', 7.32], ['משקה שיבולת שועל 1 ליטר', 8.82], ['בולגרית 5% 250 גרם', 18.42]], 15), 'מבצע 15% · 3 מוצרים');
  assert.equal(name([['בולגרית 5% 250 גרם', 18.5], ['בולגרית 16% 250 גרם', 18.5]], 12.5), 'בולגרית 12.5% · ₪18.5');
  assert.equal(name([['', 0], ['  ', 0]], 20), 'מבצע 20% · 2 מוצרים');
});

// ממצאי הביקורת על הגרסה הראשונה של 168 (לפני המיזוג): מסך ההשוואה חישב את האחוז המשותף בעצמו — על כל השורות של המוצר, עם כוכבית
// ובלי, בכל התעודות, מעוגל פעם אחת למוצר — ולכן יכול היה לומר אחוז אחר מבדיקת המחירים, ואף לפתוח מבצע באחוז הלא נכון.
const ean = s12 => { let sum = 0; for (let i = 0; i < 12; i++) sum += Number(s12[i]) * (i % 2 ? 3 : 1); return s12 + ((10 - sum % 10) % 10); };
const real = (id, name, base12, price) => { const barcode = ean(base12); return { id, name, code: barcode.slice(-8).replace(/^0+/, ''), barcode, price, posPrice: 9.9 }; };
const CAT2 = [real('milk', 'חלב 3% בקרטון 1 ליטר', '729001000000', 5.36), real('oat', 'משקה שיבולת שועל 1 ליטר', '729002000001', 8.82),
  real('hazel', 'משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר', '729003000002', 8.82), real('cottage', 'קוטג׳ 5% 250 גרם', '729004000003', 4.6), real('soy', 'משקה סויה מועשר 1 ליטר', '729005000004', 7.32)];
const engineGaps = r => json(r, `(aiScanEvaluation && aiScanEvaluation.findings || []).filter(f => f.type === 'promo_missing_catalog').map(f => [f.productId, f.pct, f.amount, (f.products || []).map(x => x.productId + ':' + x.qty + ':' + x.amount).join('+')])`);
const helpPct = r => [...app(r).matchAll(/<span data-paper-pct="[^"]+">(.*?)<\/span>/g)].map(m => strip(m[1]));
async function reconcile(papers, counts, opts) {
  const r = await scan(papers, opts);
  counts.forEach((n, di) => markAll(r, n, di));
  await finish(r);
  assert.equal(r.run('currentView'), 'reconcile');
  return r;
}

test('11. מסך ההשוואה אומר תמיד את האחוז של בדיקת המחירים — גם כשמוצר מופיע גם בשורה בלי כוכבית, בשתי שורות, בשתי תעודות, או כשקוד נקרא בטעות', async () => {
  // (א) אותו מוצר גם בשורה בכוכבית וגם בשורה בלי: 30% על השורות שבכוכבית (4 + 4 יח׳) = ₪21.16. בגרסה הראשונה מסך ההשוואה ספר את כל
  // 8 היחידות של כל מוצר, אמר 15%, והכפתור שלו שאל "פתח מבצע 15%" — ושמר מבצע של 15% לשני המוצרים.
  for (const papers of [[paper([['milk', 112], ['oat', 4, true], ['oat', 4], ['hazel', 4, true], ['hazel', 4]], 21.16)],
    [paper([['milk', 10], ['oat', 4, true], ['hazel', 4, true]], 21.16), paper([['milk', 10], ['oat', 4], ['hazel', 4]], 0, { number: '561011707' })]]) {
    const r = await reconcile(papers, papers.map(p => p.rows.length));
    assert.deepEqual(paperPromos(r), [['oat', 30, 4, 10.58, 'oat+hazel', 21.16], ['hazel', 30, 4, 10.58, 'oat+hazel', 21.16]]);
    assert.deepEqual(engineGaps(r), [['oat', 30, 21.16, 'oat:4:10.58+hazel:4:10.58']]);
    assert.match(app(r), /<button data-role="ai-create-missing-promo" data-id="oat" class="[^"]*"><i class="fa-solid fa-plus ml-1"><\/i>פתח מבצע 30% ל-2 המוצרים וחשב מחדש<\/button>/);
    assert.deepEqual(helpPct(r), ['האחוז חושב מהתעודה: 30% על 2 המוצרים שאין להם מבצע נותן בדיוק ₪21.16 — לאגורה.']);
    r.click('ai-create-missing-promo', 'oat');
    assert.equal(sheetShown(r), true, 'אותו חלון, באותו אחוז — לא שאלת אישור על אחוז אחר');
    assert.deepEqual(json(r, 'testConfirms'), []);
    assert.deepEqual([sheet(r).pct, sheet(r).productIds], ['30', ['oat', 'hazel']]);
    assert.equal(promoWrites(r).length, 0);
  }
  // (ב) מוצר בשתי שורות בכוכבית (8 + 4) ואגוזי לוז: 15% לשורה = 10.58 + 5.29 + 5.29 = ₪21.16. בגרסה הראשונה מסך ההשוואה עיגל פעם
  // אחת למוצר (12 × 8.82 × 15% = 15.88), ואמר שההנחה "אין לה מבצע מתאים" בזמן שבדיקת המחירים אמרה 15%.
  const lines = await reconcile([paper([['milk', 112], ['oat', 8, true], ['oat', 4, true], ['hazel', 4, true], ['cottage', 18]], 21.16)], [5]);
  assert.deepEqual(paperPromos(lines), [['oat', 15, 12, 15.87, 'oat+hazel', 21.16], ['hazel', 15, 4, 5.29, 'oat+hazel', 21.16]]);
  assert.deepEqual(engineGaps(lines), [['oat', 15, 21.16, 'oat:12:15.87+hazel:4:5.29']]);
  assert.doesNotMatch(json(lines, 'aiScanEvaluation.errors').join(' '), /אין לה מבצע מתאים במאגר/);
  // (ג) הקוד של אגוזי הלוז נקרא בטעות בספרה אחת ותוקן: לבדיקת המחירים השורה לא זוהתה בוודאות (מחוץ לחשבון), ולכן אין אחוז משותף —
  // 30% על שיבולת השועל לבדה. בגרסה הראשונה מסך ההשוואה ספר את השורה, ואמר 20% על שניהם. עכשיו שני המסכים — 30% על שיבולת השועל,
  // כמו ב-167; וכשאף אחוז אינו מתאים (₪15.87) — אף מסך אינו מציע אחוז.
  const misread = CAT2.find(p => p.id === 'hazel').code.replace(/\d$/, d => String((Number(d) + 5) % 10));
  const spec = discount => [paper([['milk', 112], ['oat', 8, true], ['hazel', 4, true, null, misread], ['cottage', 18], ['soy', 8]], discount, { catalog: CAT2 })];
  const repaired = await reconcile(spec(21.17), [5], { catalog: CAT2 });
  assert.equal(repaired.run('aiScanResponse.scan.documents[0].rows[2].barcodeMatchMethod'), 'tnuva_code_repair');
  assert.deepEqual(paperPromos(repaired), [['oat', 30, 8, 21.17, '', null]]);
  assert.deepEqual(engineGaps(repaired), [['oat', 30, 21.17, '']]);
  repaired.click('ai-create-missing-promo', 'oat');
  assert.deepEqual([sheetShown(repaired), sheet(repaired).pct, sheet(repaired).productIds], [true, '30', ['oat']]);
  const unknown = await reconcile(spec(15.87), [5], { catalog: CAT2 });
  assert.deepEqual(paperPromos(unknown), [['oat', null, 8, null, '', null]]);
  assert.deepEqual(engineGaps(unknown), []);
  assert.doesNotMatch(app(unknown), /ai-create-missing-promo|data-paper-pct/);
  // (ד) שתי תעודות, מוצר אחד בכל אחת (15% כל אחד, כל תעודה לבדה): שני מבצעים נפרדים. בגרסה הראשונה מסך ההשוואה אמר "15% ל-2
  // המוצרים", והכפתור שלו פתח מבצע לאחד מהם בלבד. עכשיו — כמו ב-167: ההודעה הכללית, ובבדיקת המחירים כפתור לכל אחד.
  const apart = await reconcile([paper([['milk', 10], ['oat', 8, true]], 10.58), paper([['milk', 10], ['hazel', 4, true]], 5.29, { number: '561011707' })], [2, 2]);
  assert.deepEqual(paperPromos(apart), [['oat', 15, 8, 10.58, '', null], ['hazel', 15, 4, 5.29, '', null]]);
  assert.deepEqual(engineGaps(apart), []);
  assert.deepEqual(helpPct(apart), ['האחוז חושב מהתעודה: 15% על "משקה שיבולת שועל 1 ליטר" נותן בדיוק ₪10.58 — לאגורה.', 'האחוז חושב מהתעודה: 15% על "משקה שיבולת שועל בטעם אגוזי לוז 1 ליטר" נותן בדיוק ₪5.29 — לאגורה.']);
  // (ה) שתי תעודות שחולקות מוצר: א — שיבולת שועל + אגוזי לוז (₪15.87), ב — אגוזי לוז + שמנת (₪8.29), הכול 15%. סל אחד של שלושתם —
  // מכל מוצר אותו מבצע, ₪24.16 יחד. בגרסה הראשונה כל מוצר פתח סל אחר (2, 3 או 2 מוצרים), ו"ההנחה שאינה מוסברת" לא הייתה של אף תעודה.
  const chain = await scan([paper([['milk', 10], ['oat', 8, true], ['hazel', 4, true]], 15.87), paper([['milk', 10], ['hazel', 4, true], ['cream', 10, true]], 8.29, { number: '561011707' })]);
  assert.deepEqual(paperPromos(chain), [['oat', 15, 8, 10.58, 'oat+hazel+cream', 24.16], ['hazel', 15, 8, 10.58, 'oat+hazel+cream', 24.16], ['cream', 15, 10, 3, 'oat+hazel+cream', 24.16]]);
  for (const id of ['oat', 'hazel', 'cream']) {
    click(chain, { role: 'paper-promo-open', id });
    assert.deepEqual([sheet(chain).productIds, sheet(chain).pct, sheet(chain).name], [['oat', 'hazel', 'cream'], '15', 'מבצע 15% · 3 מוצרים'], id);
    assert.match(strip(sheetHtml(chain)), /והנחת מבצעים של ₪24\.16 שאינה מוסברת/);
    await sheetClick(chain, 'cancel');
  }
  // בכל כרטיס — מה שבתעודה שלו; והכפתור פותח את המבצע של שלושתם
  const help = chain.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), true)');
  assert.deepEqual([...help.matchAll(/<span data-paper-pct="[^"]+">(.*?)<\/span>/g)].map(m => strip(m[1])), ['האחוז חושב מהתעודה: 15% על 2 המוצרים שאין להם מבצע נותן בדיוק ₪15.87 — לאגורה.', 'האחוז חושב מהתעודה: 15% על 2 המוצרים שאין להם מבצע נותן בדיוק ₪8.29 — לאגורה.']);
  assert.deepEqual([...help.matchAll(/data-role="paper-promo-open" data-id="[^"]+"[^>]*><i[^>]*><\/i> ([^<]*)<\/button>/g)].map(m => m[1]), ['פתח מבצע 15% ל-3 המוצרים', 'פתח מבצע 15% ל-3 המוצרים']);
  markAll(chain, 3, 0); markAll(chain, 3, 1); await finish(chain);
  assert.deepEqual(engineGaps(chain), [['oat', 15, 24.16, 'oat:8:10.58+hazel:8:10.58+cream:10:3']]);
  chain.click('ai-create-missing-promo', 'oat');
  assert.deepEqual([sheetShown(chain), sheet(chain).productIds], [true, ['oat', 'hazel', 'cream']]);
  // אותה שרשרת, כשהתעודה השנייה נותנת לשיבולת השועל אחוז אחר (10% עם השמנת): ההנחה שהאחוז המשותף נשען עליה לא מתקיימת — לא ידוע לאף אחד
  const broken = await scan([paper([['milk', 10], ['oat', 8, true], ['hazel', 4, true]], 15.87), paper([['milk', 10], ['oat', 4, true], ['cream', 10, true]], 5.53, { number: '561011707' })]);
  assert.deepEqual(paperPromos(broken).map(x => [x[0], x[1]]), [['oat', null], ['hazel', null], ['cream', null]]);
  // (ו) הסכום שבכרטיס — רק של השורות שנכנסו לחשבון: שורה בכוכבית שהמחיר המודפס בה אינו מחיר המאגר (9.10) נשארת בחוץ. בגרסה
  // הראשונה נכתב "15% … נותן בדיוק ₪16.04" כשההנחה שלא הוסברה הייתה ₪10.58.
  const off = await scan([paper([['milk', 112], ['oat', 8, true], ['oat', 4, true, 9.1], ['cottage', 18]], 10.58)]);
  const offHelp = strip(off.run('receiptPriceSummaryHelpHtml(receiptPriceAudit(), true)'));
  assert.match(offHelp, /האחוז חושב מהתעודה: 15% על "משקה שיבולת שועל 1 ליטר" נותן בדיוק ₪10\.58 — לאגורה\./);
  assert.doesNotMatch(offHelp, /16\.04/);
  assert.equal((offHelp.match(/לפי התעודה: 15% הנחה/g) || []).length, 1, 'רק על השורה שנכנסה לחשבון');
  // (ז) ספירה, ואז צילום התעודה במסך ההשוואה ("פענח תעודות שטרם נקראו"): ההערכה שבסוף הפענוח רצה רגע לפני שדגל הקריאה יורד. בתיקון
  // הראשון בדיקת המחירים ענתה אז "עוד רצה", ומסך ההשוואה חזר לכלל של 167 — "30% על שיבולת השועל" ליד "20% על 2 המוצרים" בכרטיס.
  const note20 = [['milk', 112], ['oat', 8, true], ['hazel', 4, true], ['cottage', 18], ['soy', 8]];
  const counted = note20.map(([id, qty]) => { const p = products.find(x => x.id === id); return { productId: id, name: p.name, barcode: p.barcode, qty }; });
  const cloud = fakeCloud();
  const cf = runtime('tnuva', { cloud, data: { products, promos: structuredClone(promos), items: counted, paper: { ok: true, serviceVersion: 20, model: 'fixture', requestId: 'count-first', scan: { warnings: [], documents: [paper(note20, 21.17)] } } } });
  await cloud.tick();
  cf.run(`todayStr = () => '2026-12-01'; receiptDupConfirmed = true; testConfirms = []; showConfirm = (title, message, label, cb) => testConfirms.push({ title, message, label, cb });
    receiptList = structuredClone(testData.items); receiptOpened = true; currentView = 'receiving'; saveReceiptDraft(); openReconcile();
    aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,Zml4', orientationConfirmed: true }] }]; renderReconcile();`);
  assert.equal(cf.run('currentView'), 'reconcile');
  cf.click('ai-run'); for (let i = 0; i < 6; i++) await settle();
  assert.equal(cf.run('aiScanBusy'), false);
  assert.deepEqual(engineGaps(cf), [['oat', 20, 21.17, 'oat:8:14.11+hazel:4:7.06']]);
  assert.deepEqual(helpPct(cf), ['האחוז חושב מהתעודה: 20% על 2 המוצרים שאין להם מבצע נותן בדיוק ₪21.17 — לאגורה.']);
  cf.click('ai-create-missing-promo', 'oat');
  assert.deepEqual([sheetShown(cf), sheet(cf).pct, sheet(cf).productIds], [true, '20', ['oat', 'hazel']]);
  assert.deepEqual(json(cf, 'testConfirms'), []);
  // המסכים עצמם — כמו קודם: בזמן שהקריאה רצה בדיקת המחירים אינה מוצגת
  cf.run('aiScanBusy = true');
  assert.equal(cf.run('receiptPriceAudit().state'), 'running');
  assert.equal(cf.run(`receiptPriceAudit({ anyState: true }).state`), 'ready');
  cf.run('aiScanBusy = false');
});

test('10. הגרסה (171), כולל ההערה ב-service worker', () => {
  const html = fs.readFileSync(process.env.RECEIPT_TEST_APP || new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /const APP_VERSION = '171'/);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /^\/\/ גרסה 171 — /);
});

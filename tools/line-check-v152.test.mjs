// v152 — בחירה אחת במסך הצילום, והרשימה שורה-שורה כמו במסך הסריקה (כמו ברמן 159 ויטבתה 405).
// 4.11.2026, בעל העסק: ביטבתה ובתנובה בוחרים פעמיים — "סריקה או ידני" במסך הצילום, ואחרי ההמתנה לפענוח שוב איך בודקים;
// וברשימה שורה-שורה אין מחיר קופה, אין הפרדה בין המוצרים, והחוויה לא נוחה. אותם נתונים מומצאים כמו ב-line-check.test.mjs.
// מה שנבדק:
// 1. מסך הצילום: (v163) הבדיקה שורה-שורה היא הכפתור הראשי — "התחל קליטת מוצרים" ירד — ומתחתיה "הכל הגיע", "לא הגיע כלום"
//    ו"יש חוסרים או עודפים"; כבויות עד שהצילום מוכן. בצירוף נייר לקליטה שמורה — כפתור אחד שקורא את הנייר.
// 2. הבחירה נפתחת לבד כשהפענוח מסתיים: שורה-שורה — החלון; "הכל הגיע" — שאלה אחת עם מה שנקרא, ואחריה אותו "כל הכמויות
//    תואמות"; חוסרים ועודפים — החלון הקיים. פעם אחת (הבחירה נמחקת), עם רטט.
// 3. מסך ההמתנה אומר מה נבחר; "שנה את הבדיקה" מבטל, ואז אחרי הפענוח הכפתורים כמו קודם. rc-photo-quantity (בלי
//    בחירה) — כמו קודם; (v163) "מעבר לקליטה בסריקת מוצרים" ירד, ובמקומו "התחל לסרוק בינתיים" שפותח את חלון הבדיקה.
// 4. הבחירה מחכה: למסך הקליטה (נפתחת כשחוזרים), לפענוח שנכשל (רצה פעם אחת אחרי התיקון), ולרענון או טלפון אחר (מהטיוטה).
// 5. השורה: מחיר הקופה בדיוק כמו בשורת הסריקה (posPriceLineHtml משותפת), "אין מחיר קופה", ברקוד ומחיר ליחידה,
//    "שורה N בתעודה", הכמות גדולה, "2 ארגזים × 6", "הגיע N"; כותרת התעודה sticky באותו סדר טקסט; גוף החלון אפור.
// 6. קיפול: "הגיע"/"לא הגיע" מקפלים (בלי כפתורי סימון, עם "שנה"); "שנה" פותח; "אחרת" נשארת פתוחה; פתיחה מחדש — מקופל;
//    המונה "סומנו X מתוך Y שורות · חוסר N יח׳ · עודף M יח׳"; "חוסרים ועודפים" — לבן ובלי שינוי.
// הרצה: node --test tools/line-check-v152.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

const products = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', code: '8', barcode: '7290000000008', price: 5 },
  { id: 'cottage', name: 'קוטג׳ 5% 250 גרם', code: '15', barcode: '7290000000015', price: 7 },
  { id: 'yogurt', name: 'יוגורט טבעי 150 גרם', code: '910', barcode: '7290000000022', price: 3 },
  { id: 'cream', name: 'שמנת חמוצה 15% 200 מ״ל', code: '39', barcode: '7290000000039', price: 2 },
  { id: 'pudding', name: 'מעדן שוקולד 125 גרם', code: '46', barcode: '7290000000046', price: 4 },
  { id: 'butter', name: 'חמאה 100 גרם', code: '53', barcode: '7290000000053', price: 6 }
];
const r2 = n => Math.round(n * 100) / 100;
function paper(spec, number) {
  const rows = spec.map(([id, q], i) => { const p = products.find(x => x.id === id);
    return { section: 'items', sourcePage: 1, lineNumber: i + 1, code: p.code, description: p.name, quantity: q, unitPriceExVat: p.price, lineTotalExVat: r2(q * p.price), promoStar: false, confidence: .95 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0));
  return { noteIndex: 0, docType: 'invoice', docNumber: number, docDate: '2026-11-02', pageCount: 1, vatPct: 18, rows, confidence: .95,
    itemsSectionTotalExVat: gross, itemsPrintedLines: spec.length, promoDiscountExVat: 0, subtotalExVat: gross, warnings: [] };
}
const BIG = paper([['milk', 12], ['cottage', 6], ['yogurt', 4]], '4471001'), SMALL = paper([['milk', 5], ['cream', 2]], '4471002');
const json = (r, e) => JSON.parse(r.run('JSON.stringify(' + e + ')'));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(res => setImmediate(res)); };
const DATA = { products, promos: [], items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } };
// הקליטה פתוחה במסך הצילום עם התעודות; שירות הפענוח עונה לכל תעודה (ואפשר לעכב אותו: hold)
function ready(papers, opts = {}) {
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud, data: DATA, ...opts });
  const original = c.context.fetch;
  let gate = null;
  c.context.fetch = async (url, options) => {
    if (!String(url).endsWith('/scan')) return original(url, options);
    if (gate) await gate;
    const sent = options?.body || '', index = papers.findIndex((p, i) => sent.includes('UEFQRVI' + i));
    const body = JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'p' + index, scan: { warnings: [], documents: papers[index] ? [structuredClone(papers[index])] : [] } });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  c.hold = () => { let release; gate = new Promise(res => release = res); return () => { gate = null; release(); }; };
  c.run(`todayStr = () => '2026-11-03'; currentView = 'receiving'; mainMode = 'receiving'; receiptDupConfirmed = true;
    testConfirms = []; showConfirm = (title, message, label, cb) => testConfirms.push({ title, message, label, cb });
    globalThis.buzzes = []; navigator.vibrate = ms => buzzes.push(ms);
    aiScanDocuments = ${JSON.stringify(papers.map((p, i) => ({ noteIndex: i, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVI' + i, orientationConfirmed: true }] })))};`);
  c.cloud = cloud;
  return c;
}
async function start(papers, intent, opts = {}, before = '') {
  const c = ready(papers, opts);
  await c.cloud.tick();
  if (before) c.run(before);
  await c.run(`tnuvaStartPaperScan({ manualQuantities: true, intent: ${JSON.stringify(intent)} })`);
  return c;
}
const twoPapers = (intent = null, opts = {}) => start([BIG, SMALL], intent, opts);
const click = (r, dataset) => r.run(`receiptLineCheckClick({ target: { closest: () => ({ dataset: ${JSON.stringify(dataset)} }) } })`);
const type = (r, dataset, value) => r.run(`receiptLineCheckInput({ target: { dataset: ${JSON.stringify(dataset)}, value: ${JSON.stringify(value)} } })`);
const review = r => json(r, 'receiptQuantityReview');
const rows = r => r.run(`$('receiptQuantityRows').innerHTML`);
const progress = r => r.run(`$('receiptQuantityProgress').textContent`);
const modalOpen = r => r.run(`!$('receiptQuantityModal').classList.contains('hidden')`);
const app = r => r.node('app').innerHTML;
const draft = r => JSON.parse(r.storage.get('tn_receipt_draft'));
// ה-HTML של שורה אחת (lineCheck_di_li) מתוך הרשימה — עד השורה הבאה או סוף התעודה
function row(r, di, li) {
  const h = rows(r), i = h.indexOf('<div id="lineCheck_' + di + '_' + li + '"');
  assert.ok(i >= 0, 'שורה ' + di + ':' + li + ' קיימת');
  const ends = [h.indexOf('<div id="lineCheck_', i + 10), h.indexOf('<section', i), h.indexOf('</section>', i)].filter(x => x > 0);
  return h.slice(i, ends.length ? Math.min(...ends) : undefined);
}
const markRestOk = r => review(r).docs.forEach((d, di) => d.lines.forEach((l, li) => { if (!l.mark) click(r, { lineMark: di + ':' + li + ':ok' }); }));
// הקריאות שעובדות על הפתיחה שנדחתה (setTimeout בחלון) — בהרצה: מה שנצבר בתור
function runQueued(r) { const fns = r.callbacks.splice(0); fns.forEach(fn => fn()); return fns.length; }

test('1. מסך הצילום: הבדיקה שורה-שורה ראשית, ומתחתיה "הכל הגיע", "לא הגיע כלום" ו"חוסרים ועודפים" — כבויות עד שהצילום מוכן; בלי "התחל קליטת מוצרים"', async () => {
  const c = ready([BIG]);
  await c.cloud.tick();
  c.run('receiptEntryMode = "photo"; receiptOpened = false; receiptList = []; renderReceiving()');
  const html = app(c);
  assert.doesNotMatch(html, /rc-photo-start|התחל קליטת מוצרים/, 'v163: הסריקה בלי רשימה ירדה ממסך הצילום');
  assert.match(html, /<button data-role="rc-photo-lines"  class="[^"]*py-4[^"]*text-lg bg-indigo-600 text-white"/, 'הבדיקה שורה-שורה — הכפתור הראשי');
  assert.match(strip(html), /התחל בדיקה שורה-שורה אפשר לסרוק מוצרים בזמן קריאת התעודה\. בלי לעבור שורה-שורה הכל הגיע כמו בתעודה לא הגיע כלום יש חוסרים או עודפים הבחירה תיפתח בסיום קריאת התעודה\. הקלדה ידנית או קליטה בלי תעודה הקלדת סכום ומספר פריטים ידנית/);
  for (const role of ['rc-photo-lines', 'rc-photo-all', 'rc-photo-none', 'rc-photo-differences']) assert.match(html, new RegExp('<button data-role="' + role + '"  class='), role + ' פעיל');
  assert.doesNotMatch(html, /rc-photo-quantity|הכמויות נבדקות ידנית|data-photo-counted/, 'הכפתור הישן ירד; בלי ספירה — בלי ההודעה עליה');
  c.run('aiScanDocuments[0].pages[0].orientationConfirmed = false; renderReceiving()');
  const off = app(c);
  for (const role of ['rc-photo-lines', 'rc-photo-all', 'rc-photo-none', 'rc-photo-differences']) assert.match(off, new RegExp('<button data-role="' + role + '" disabled class='), role + ' כבוי');
  // מה שכבר נסרק (קליטה שהתחילה בלי תעודה) — נאמר מעל הכפתור
  c.run(`aiScanDocuments[0].pages[0].orientationConfirmed = true; receiptList = [{ productId: 'milk', name: 'חלב', barcode: '7290000000008', qty: 7 }]; receiptPhotoCaptureOpen = true; renderReceiving()`);
  assert.match(strip(app(c)), /7 יח׳ כבר נסרקו — הם יסומנו ברשימה כשהתעודה תיקרא\. התחל בדיקה שורה-שורה/);
  // צירוף נייר לקליטה שנשמרה בלי תעודה — הספירה כבר בפנים: כפתור אחד שקורא את הנייר
  c.run(`receiptAttachTarget = { id: 'r1', label: '1.11' }; renderReceiving()`);
  const attach = app(c);
  assert.match(attach, /<button data-role="rc-photo-start"  class="[^"]*bg-blue-600 text-white">קרא את התעודה — הבדיקה תרוץ מול הספירה<\/button>/);
  assert.doesNotMatch(attach, /rc-photo-lines|rc-photo-all|rc-photo-none|rc-photo-differences/);
});

test('2. הבחירה נפתחת לבד כשהפענוח מסתיים — שורה-שורה, "הכל הגיע" (שאלה אחת), חוסרים ועודפים; פעם אחת, עם רטט', async () => {
  const a = await twoPapers('lines');
  assert.equal(a.run('receiptPaperScanState'), 'ok', JSON.stringify(a.run('receiptPaperScanProblems'))); assert.equal(a.run('receiptCountingMode'), 'manual');
  assert.equal(modalOpen(a), true, 'החלון נפתח לבד'); assert.equal(review(a).mode, 'lines');
  assert.equal(a.run(`$('receiptQuantityTitle').textContent`), 'בדיקה שורה-שורה');
  assert.equal(a.run('receiptQuantityIntent'), null, 'הבחירה נמחקה'); assert.equal(draft(a).quantityIntent, null);
  assert.deepEqual(json(a, 'buzzes'), [[60, 40, 60]], 'רטט אחד');
  assert.deepEqual(review(a).docs.map(d => d.lines.length), [3, 2]);
  // "הכל הגיע" — שאלה אחת עם מה שנקרא (התעודות לפי הסדר בצילום והסכום, כמו בכל המסכים), ואחריה בדיוק "כל הכמויות תואמות"
  const b = await twoPapers('all');
  assert.equal(modalOpen(b), false);
  const q = json(b, 'testConfirms');
  assert.equal(q.length, 1); assert.equal(q[0].title, 'הכל הגיע כמו בתעודה'); assert.equal(q[0].label, 'כן, הכל הגיע');
  assert.equal(q[0].message, 'נקרא: תעודה 1 · ₪114.00 בנייר · 3 שורות · 22 יח׳ | תעודה 2 · ₪29.00 בנייר · 2 שורות · 7 יח׳. לאשר שכל הכמויות תואמות את התעודה?');
  assert.equal(b.run('receiptQuantityIntent'), null); assert.deepEqual(json(b, 'receiptList'), [], 'לפני האישור — כלום');
  b.run('testConfirms[0].cb()');
  assert.deepEqual(json(b, 'receiptList.map(l => l.productId + " " + l.qty).sort()'), ['cottage 6', 'cream 2', 'milk 17', 'yogurt 4']);
  assert.equal(b.run('receiptQuantityCheckAudit().method'), 'manual');
  assert.ok(b.run('!!pendingReceipt || currentView === "reconcile"'), 'ממשיך כמו "כל הכמויות תואמות"');
  const d = await twoPapers('differences');
  assert.equal(modalOpen(d), true); assert.equal(d.run(`$('receiptQuantityTitle').textContent`), 'חוסרים ועודפים');
  assert.equal(review(d).mode, undefined); assert.match(rows(d), /data-quantity-kind=/);
  assert.equal(d.run('receiptQuantityIntent'), null);
  // בלי בחירה (rc-photo-quantity, כמו קודם) — כלום לא נפתח, ושלושת הכפתורים
  const n = await twoPapers(null);
  assert.equal(modalOpen(n), false); assert.deepEqual(json(n, 'buzzes'), []); assert.equal(n.run('testConfirms.length'), 0);
  assert.match(app(n), /data-role="rc-quantity-lines"[\s\S]*data-role="rc-quantity-all"[\s\S]*data-role="rc-quantity-differences"/);
});

test('3. מסך ההמתנה אומר מה נבחר; "שנה את הבדיקה" מבטל; "התחל לסרוק בינתיים" במקום "מעבר לקליטה בסריקת מוצרים"', async () => {
  const c = ready([BIG, SMALL]);
  await c.cloud.tick();
  const release = c.hold();
  const run = c.run(`tnuvaStartPaperScan({ manualQuantities: true, intent: 'all' })`);
  await settle();
  assert.equal(c.run('receiptPaperScanState'), 'running');
  assert.equal(modalOpen(c), false, '"הכל הגיע" מחכה לפענוח — בלי חלון');
  let html = app(c);
  assert.match(html, /data-manual-receiving/);
  assert.match(strip(html), /בסיום הפענוח תופיע לבד השאלה "הכל הגיע כמו בתעודה\?", והטלפון ירטוט\. אפשר להניח את הטלפון בצד\. התחל לסרוק בינתיים — בדיקה שורה-שורה שנה את הבדיקה/);
  assert.doesNotMatch(html, /rc-count-by-scan|מעבר לקליטה בסריקת מוצרים/, 'v163: הקישור ירד');
  assert.equal(draft(c).quantityIntent, 'all', 'הבחירה בטיוטה');
  c.click('rc-intent-clear');
  assert.equal(c.run('receiptQuantityIntent'), null); assert.equal(draft(c).quantityIntent, null);
  html = app(c);
  assert.doesNotMatch(html, /rc-intent-clear|תיפתח לבד|תופיע לבד/);
  assert.match(strip(html), /בסיום הפענוח אפשר לבדוק שורה-שורה, לאשר שהכל הגיע או לדווח על חוסרים ועודפים\. התחל לסרוק בינתיים — בדיקה שורה-שורה/);
  release(); await run; await settle();
  assert.equal(c.run('receiptPaperScanState'), 'ok');
  assert.equal(modalOpen(c), false, 'בלי בחירה — לא נפתח'); assert.deepEqual(json(c, 'buzzes'), []);
  assert.match(app(c), /data-role="rc-quantity-lines"/);
  for (const [intent, text] of [['all', 'תופיע לבד השאלה "הכל הגיע כמו בתעודה?"'], ['differences', 'תיפתח לבד רשימת החוסרים והעודפים'], ['none', 'תופיע לבד השאלה "לא הגיע כלום?"'], ['lines', 'תיפתח לבד הבדיקה שורה-שורה, והטלפון ירטוט. אפשר כבר לסרוק מוצרים. המשך לסרוק בינתיים']]) {
    c.run(`receiptQuantityIntent = ${JSON.stringify(intent)}; receiptPaperScanState = 'running'`);
    assert.ok(strip(c.run('receiptManualReceivingHtml()')).includes(text), intent + ': ' + text);
  }
  // התפקיד הישן אינו עושה דבר — אין עוד מעבר לקליטה בסריקה
  c.run(`receiptQuantityIntent = 'lines'; receiptPaperScanState = 'ok'; saveReceiptDraft()`);
  c.click('rc-count-by-scan');
  assert.equal(c.run('receiptCountingMode'), 'manual'); assert.equal(c.run('receiptQuantityIntent'), 'lines');
});

test('4. הבחירה מחכה: למסך הקליטה, לפענוח שנכשל (רצה פעם אחת אחרי התיקון), ולרענון מהטיוטה', async () => {
  const a = await start([BIG, SMALL], 'lines', {}, `currentView = 'history'`);
  assert.equal(a.run('receiptPaperScanState'), 'ok'); assert.equal(modalOpen(a), false); assert.equal(a.run('receiptQuantityIntent'), 'lines', 'מחכה');
  a.run(`currentView = 'receiving'; renderReceiving()`);
  assert.equal(modalOpen(a), false, 'לא בתוך הציור');
  assert.ok(runQueued(a) >= 1); assert.equal(modalOpen(a), true); assert.equal(review(a).mode, 'lines'); assert.equal(a.run('receiptQuantityIntent'), null);
  // פענוח שנכשל — הבחירה נשארת, והכרטיס הצהוב; אחרי התיקון (אימוץ העוגנים מחדש) הבחירה רצה פעם אחת
  const f = ready([BIG, SMALL]);
  await f.cloud.tick();
  f.run(`const realCheck = tnuvaPaperCheck; tnuvaPaperCheck = (doc, pages) => ({ ...realCheck(doc, pages), receivable: false, problems: ['boom'], review: [] }); globalThis.realCheck = realCheck;`);
  await f.run(`tnuvaStartPaperScan({ manualQuantities: true, intent: 'lines' })`);
  assert.equal(f.run('receiptPaperScanState'), 'failed'); assert.equal(f.run('receiptQuantityIntent'), 'lines');
  // v163: החלון כבר פתוח (בדיקה ממתינה, בלי רשימה) ואומר שהקריאה לא הושלמה; התיקון — במסך הקליטה שמאחוריו
  assert.equal(modalOpen(f), true); assert.equal(review(f).pending, true); assert.deepEqual(review(f).docs, []);
  assert.match(strip(f.run(`$('receiptLinePaperStatus').innerHTML`)), /^קריאת התעודה לא הושלמה/, 'כרטיס המצב שבראש החלון התעדכן במקום');
  assert.match(strip(app(f)), /צריך להשלים את פענוח התעודה/);
  f.run('tnuvaPaperCheck = realCheck');
  assert.equal(f.run('tnuvaAdoptPaperAnchors()'), true);
  assert.equal(f.run('receiptQuantityIntent'), null, 'הבחירה נוצלה');
  assert.ok(modalOpen(f) || f.run('currentView') === 'reconcile', 'הבדיקה — או מסך הזיהוי לפניה');
  assert.deepEqual(json(f, 'buzzes'), [[60, 40, 60]]);
  // רענון: הבחירה בטיוטה, והחלון נפתח אחרי הציור, בלי קריאה נוספת לשירות
  const storage = new Map();
  const s = await start([BIG, SMALL], 'lines', { storage }, `currentView = 'history'`);
  assert.equal(draft(s).quantityIntent, 'lines');
  const again = runtime('tnuva', { storage, data: DATA });
  again.run(`todayStr = () => '2026-11-03'; testConfirms = []; showConfirm = (title, message, label, cb) => testConfirms.push({ title, message, label, cb }); globalThis.buzzes = []; navigator.vibrate = ms => buzzes.push(ms);`);
  assert.equal(again.run('receiptQuantityIntent'), 'lines'); assert.equal(again.run('receiptPaperScanState'), 'ok');
  again.run(`currentView = 'receiving'; mainMode = 'receiving'; renderReceiving()`);
  assert.ok(runQueued(again) >= 1);
  assert.equal(modalOpen(again), true); assert.equal(review(again).mode, 'lines'); assert.equal(again.run('receiptQuantityIntent'), null);
  assert.equal(again.requests.length, 0); assert.deepEqual(json(again, 'buzzes'), [[60, 40, 60]]);
});

test('5. השורה כמו במסך הסריקה: מחיר קופה, ברקוד ומחיר ליחידה, מספר השורה, הכמות גדולה, "הגיע N"; כותרת sticky; גוף אפור', async () => {
  const r = await twoPapers();
  r.run(`products.find(p => p.id === 'milk').posPrice = 6.9; products.find(p => p.id === 'milk').boxSize = 6;`);
  r.run('startReceiptLineCheck()');
  assert.equal(r.run(`$('receiptQuantityBody').classList.contains('bg-slate-50')`), true, 'גוף החלון אפור');
  const a = row(r, 0, 0);
  assert.equal(strip(a), 'שורה 1 בתעודה · גם בתעודה 2 (5 יח׳) חלב 3% בקרטון 1 ליטר בקופה: ₪6.90 7290000000008 · ₪5.00 ליח׳ 17 יח׳ ב-2 תעודות 12 + 5 הגיע 17 אחרת לא הגיע'); // v 157: החלב בשתי התעודות — שורה אחת של 17; 17 לא מתחלק ב-6, אז בלי ארגזים
  const pos = r.run(`posPriceLineHtml(products.find(p => p.id === 'milk'))`);
  assert.match(pos, /fa-cash-register.*בקופה: ₪6\.90/);
  assert.ok(a.includes(pos), 'בבדיקה שורה-שורה');
  assert.ok(r.run(`buildReceiptRow({ productId: 'milk', name: 'חלב 3% בקרטון 1 ליטר', barcode: '7290000000008', qty: 1 })`).includes(pos), 'ובסריקה — אותה שורה');
  const b = row(r, 0, 1);
  // v161: בלי מחיר קופה — שדה ההשלמה בשורה במקום "בדוק בקופה ועדכן" (line-check-pos-price.test.mjs)
  assert.match(strip(b), /^שורה 2 בתעודה קוטג׳ 5% 250 גרם אין מחיר קופה — אפשר להשלים כאן כמה עובר בקופה \(כולל מע״מ\) ₪ 7290000000015 · ₪7\.00 ליח׳ 6 יח׳ בתעודה הגיע 6 אחרת לא הגיע$/);
  assert.match(b, /fa-triangle-exclamation/); assert.match(b, /data-line-pos="cottage"/);
  assert.equal(r.run(`receiptLineBoxText({ boxSize: 6 }, 6)`), 'ארגז אחד של 6');
  assert.equal(r.run(`receiptLineBoxText({ boxSize: 4 }, 6)`), '', 'לא מתחלק — בלי ארגזים');
  const all = rows(r);
  assert.equal((all.match(/data-line-mark="\d+:\d+:ok"/g) || []).length, 4); // 157: 4 מוצרים — 4 שורות
  assert.equal((all.match(/aria-pressed="true"/g) || []).length, 0);
  assert.doesNotMatch(strip(all), /סמן הכל|הכל הגיע/);
  assert.match(a, /data-line-mark="0:0:ok"[^>]*class="[^"]*text-base[^"]*bg-emerald-50 border-2 border-emerald-500/, '"הגיע" רחב ומודגש');
  assert.match(all, /sticky top-0 z-10 bg-white border-r-4 border-blue-500/);
  assert.match(strip(all), /^תעודה 1 מתוך 2 ₪114\.00 בנייר · 3 שורות · 22 יח׳ התעודה הזאת לא שלנו/);
  r.run('closeReceiptQuantityReview(); startReceiptQuantityReview(false)');
  assert.equal(r.run(`$('receiptQuantityTitle').textContent`), 'חוסרים ועודפים');
  assert.equal(r.run(`$('receiptQuantityBody').classList.contains('bg-slate-50')`), false);
  assert.doesNotMatch(rows(r), /בקופה|data-line-open|data-line-mark/);
  assert.equal(r.run(`$('receiptQuantityConfirm').className`), 'btn-tap w-full bg-blue-600 text-white rounded-xl py-3 font-black text-base');
});

test('6. קיפול: "הגיע"/"לא הגיע" מקפלים, "שנה" פותח, "אחרת" פתוחה, פתיחה מחדש מקופלת; המונה עם החוסרים והעודפים', async () => {
  const r = await twoPapers();
  r.run(`products.find(p => p.id === 'milk').posPrice = 6.9`);
  r.run('startReceiptLineCheck()');
  click(r, { lineMark: '0:0:ok' });
  let a = row(r, 0, 0);
  assert.doesNotMatch(a, /data-line-mark=/, 'מקופלת — בלי כפתורי סימון');
  assert.equal(strip(a), 'חלב 3% בקרטון 1 ליטר הגיע · 17 יח׳ ב-2 תעודות בקופה ₪6.90 שנה');
  assert.match(a, /data-line-open="0:0"/); assert.match(a, /border-emerald-300 bg-emerald-50/);
  assert.equal(progress(r), 'סומנו 1 מתוך 4 שורות');
  assert.equal(json(r, 'receiptQuantityReview.docs[1].lines[0].mark'), 'ok', '157: גם השורה בתעודה השנייה');
  assert.equal(json(r, 'receiptQuantityReview.docs[0].lines[0].mark'), 'ok', 'הסימון נשמר כמו ב-v151');
  click(r, { lineOpen: '0:0' });
  a = row(r, 0, 0);
  assert.match(a, /data-line-mark="0:0:ok" aria-pressed="true"/); assert.equal((a.match(/data-line-mark=/g) || []).length, 3);
  assert.equal(progress(r), 'סומנו 1 מתוך 4 שורות', 'פתיחה אינה סימון');
  click(r, { lineMark: '0:0:ok' });
  assert.doesNotMatch(row(r, 0, 0), /data-line-mark=/, 'מתקפלת שוב');
  click(r, { lineMark: '0:2:none' }); // 157: החלב הוא קבוצה אחת לשתי התעודות — השורה האדומה כאן היא היוגורט
  const c = row(r, 0, 2);
  assert.equal(strip(c), 'יוגורט טבעי 150 גרם לא הגיע · 0 מתוך 4 אין מחיר קופה — אפשר להשלים כאן כמה עובר בקופה (כולל מע״מ) ₪ שנה');
  assert.match(c, /border-rose-300 bg-rose-50/);
  assert.equal(progress(r), 'סומנו 2 מתוך 4 שורות · חוסר 4 יח׳');
  click(r, { lineMark: '0:1:qty' }); type(r, { lineGot: '0:1' }, '4');
  const b = row(r, 0, 1);
  assert.match(b, /data-line-got="0:1"/); assert.match(b, /data-line-mark="0:1:qty" aria-pressed="true"/);
  assert.equal(r.run(`$('lineCheckSum_0_1').textContent`), 'התקבלו 4 · חוסר 2');
  assert.equal(progress(r), 'סומנו 3 מתוך 4 שורות · חוסר 6 יח׳');
  type(r, { lineGot: '0:1' }, '8');
  assert.equal(progress(r), 'סומנו 3 מתוך 4 שורות · חוסר 4 יח׳ · עודף 2 יח׳');
  type(r, { lineGot: '0:1' }, 'x');
  assert.equal(progress(r), 'סומנו 2 מתוך 4 שורות · חוסר 4 יח׳', 'כמות לא תקינה — השורה לא נספרת');
  type(r, { lineGot: '0:1' }, '4');
  click(r, { extraAdd: 'butter' }); type(r, { extraGot: '0' }, '3');
  assert.equal(progress(r), 'סומנו 3 מתוך 4 שורות · חוסר 6 יח׳ · עודף 3 יח׳');
  click(r, { lineOpen: '0:0' }); assert.match(row(r, 0, 0), /data-line-mark=/);
  r.run('closeReceiptQuantityReview(); startReceiptLineCheck()');
  assert.equal(r.run('testConfirms.length'), 0, 'בלי שאלה — ממשיכים מאותו מקום');
  assert.doesNotMatch(row(r, 0, 0), /data-line-mark=/); assert.match(row(r, 0, 1), /data-line-got="0:1"/);
  assert.equal(r.run('finishReceiptLineCheck()'), false);
  assert.equal(r.run(`$('lineCheck_1_1').classList.contains('ring-4')`), true, 'השורה הפתוחה הראשונה — השמנת');
  markRestOk(r);
  assert.equal(progress(r), 'כל 4 שורות סומנו — אפשר לסיים · חוסר 6 יח׳ · עודף 3 יח׳');
  assert.equal(r.run('finishReceiptLineCheck()'), true);
  assert.equal(modalOpen(r), false);
  assert.deepEqual(json(r, 'receiptList.map(l => l.productId + " " + l.qty).sort()'), ['butter 3', 'cottage 4', 'cream 2', 'milk 17', 'yogurt 0']);
});

// v171 — מוצר שנמצא בכמה מבצעים בתוקף באותו יום: כלל אחד לכל האפליקציה.
// בעל העסק, 9.12.2026: מבצעי דצמבר יובאו מדף הפעילות, ולמשקאות שיבולת השועל נשאר גם מבצע ישן שפתח ביד "לפני שהיה לי דף
// מבצעים" — שניהם 15%. הקליטה של 8.12 נשמרה בלי שבדיקת המחירים הושלמה: על שתי השורות "יותר ממבצע אחד בתוקף מתאים למוצר;
// נדרשת הכרעה במאגר", ושאר האפליקציה לקחה בשקט את הראשון לפי סדר המסמכים. ההצעה שלו: "מבצע עם אותו המוצר בסל גדול יותר —
// המבצע של הסל הגדול יותר יפעל (כי הוא כנראה האמתי)".
// הכלל: אותה הנחה — אין שאלה; הנחות שונות — המבצע עם יותר מוצרים קובע; כמה מבצעים בגודל הגדול ביותר ובהנחה שונה — הבדיקה
// עדיין שואלת.
// נתונים מומצאים באותו מבנה: תעודה מ-8.12 — חלב, שני משקאות שיבולת שועל ויופלה פירות יער בכוכבית, וקוטג׳ — והנחת סיכום של
// ₪24.73 (8 × 8.82 × 15% = 10.58, 4 × 8.82 × 15% = 5.29, 12 × 3.69 × 20% = 8.86).
// מה שנבדק:
// 1. הדצמבר של בעל העסק — שני מבצעים של 15%: בלי שאלה, הבדיקה מושלמת, בכל שורה כתוב לפי איזה מבצע נבדקה ושיש עוד אחד באותה
//    הנחה; שאר האפליקציה בוחרת אותו מבצע; והקליטה נשמרת עם בדיקה שלמה.
// 2. הנחות שונות: המבצע עם יותר מוצרים קובע, בלי קשר לסדר במאגר — בבדיקה ובשאר האפליקציה; ואם דווקא הקטן היה האמיתי,
//    ההנחה בתעודה לא מתיישבת, והבדיקה אומרת זאת ולא עוברת בשקט.
// 3. תיקו בגודל ובהנחה שונה — הבדיקה עדיין שואלת, ושני המבצעים כתובים; תיקו באותה הנחה — אין שאלה; מבצע שהמינימום שלו לא
//    הושג בתעודה אינו מועמד.
// 4. הכלל עצמו (promoPickAmong).
// 5. מסך המבצעים: מבצע שכולו בתוך מבצע גדול יותר, לכל התקופה שלו — "כפול"; חלקי, חורג בתאריכים, שהסתיים, או שהגדול דורש
//    מינימום גבוה יותר — לא.
// 6. עורך המבצע: מי קובע על המוצרים שבסל, כשהם גם במבצע אחר בתאריכים חופפים — ומתעדכן כשמשנים אחוז, תאריך, מוצר, סוג או
//    מינימום.
// 7. הגרסה.
// הרצה: node --test tools/promo-overlap.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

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
  { id: 'cottage', name: 'קוטג׳ 5% 250 גרם', code: '91', barcode: '7290000000091', price: 4.6, posPrice: 6.5 },
  { id: 'soy', name: 'משקה סויה מועשר 1 ליטר', code: '107', barcode: '7290000000107', price: 7.32, posPrice: 11.9 }
];
const DEC = { start: '2026-12-01', end: '2026-12-31', minQty: 1, minUnit: 'unit', cartonSize: null, type: 'receipt' };
const NOV = { ...DEC, start: '2026-11-01', end: '2026-11-30' };
// מה שנפתח ביד לפני שהיה דף מבצעים — ראשון במאגר, כך שעד 170 שאר האפליקציה בחרה דווקא בו
const HAND = { id: 'p-a-hand', name: 'משקה 15% · ₪8.82', pct: 15, productIds: ['oat', 'hazel'], ...DEC };
const HAND_VANILLA = { id: 'p-b-vanilla', name: 'משקה שיבולת שועל בטעם וניל', pct: 15, productIds: ['vanilla'], ...DEC };
// מדף הפעילות של דצמבר
const PAGE = { id: 'p-x-page', name: 'משקה 15% · ₪9.4', pct: 15, productIds: ['icecoffee', 'matcha', 'oat', 'hazel', 'vanilla', 'almond'], ...DEC };
const YOPLAIT = { id: 'p-y-yoplait', name: 'יופלה 20% · ₪3.69', pct: 20, productIds: ['cheesecake', 'berries'], ...DEC };
const DECEMBER = [HAND, HAND_VANILLA, PAGE, YOPLAIT];
const r2 = n => Math.round(n * 100) / 100;
// תעודה כמו שתנובה מדפיסה: כל שורה במחיר מלא, כוכבית ליד שורת מבצע, וכל ההנחות בשורת הסיכום. spec: [מוצר, כמות, כוכבית].
function paper(spec, discount, { number = '561099001', date = '2026-12-08' } = {}) {
  const rows = spec.map(([id, q, star = false], i) => { const p = products.find(x => x.id === id);
    return { section: 'items', sourcePage: 1, lineNumber: i + 1, code: p.code, description: p.name, quantity: q, unitPriceExVat: p.price, lineTotalExVat: r2(q * p.price), promoStar: !!star, confidence: .95 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0));
  return { noteIndex: 0, docType: 'invoice', docNumber: number, docDate: date, pageCount: 1, vatPct: 18, rows, confidence: .95,
    itemsSectionTotalExVat: gross, itemsPrintedLines: spec.length, promoDiscountExVat: discount, documentDiscountExVat: discount, subtotalExVat: r2(gross - discount), netToChargeExVat: r2(gross - discount), warnings: [] };
}
const NOTE = [['milk', 48], ['oat', 8, true], ['hazel', 4, true], ['berries', 12, true], ['cottage', 18]];
const DISCOUNT = 24.73;
const json = (r, e) => JSON.parse(r.run('JSON.stringify(' + e + ')'));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(res => setImmediate(res)); };
const count = (s, part) => s.split(part).length - 1;
// האפליקציה במסך הקליטה, שירות הפענוח עונה לכל תעודה, והבדיקה שורה-שורה על המסך
async function scan(papers, system, { today = '2026-12-09' } = {}) {
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud, data: { products, promos: structuredClone(system), items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } } });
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
  return c;
}
// בלי קליטה: האפליקציה עם המבצעים, במסך שצריך
async function plain(system, today = '2026-12-09') {
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud, data: { products, promos: structuredClone(system), items: [], paper: null }, handoff: false });
  await cloud.tick();
  c.run(`todayStr = () => '${today}'; receipts = []; returns = [];`);
  return c;
}
const audit = r => json(r, 'receiptPriceAudit()');
const byProduct = a => Object.fromEntries(a.rows.map(x => [x.productId, x]));
const AMBIGUOUS = 'יותר ממבצע אחד בתוקף מתאים למוצר; נדרשת הכרעה במאגר';
const click = (r, dataset) => r.run(`receiptLineCheckClick({ target: { closest: () => ({ dataset: ${JSON.stringify(dataset)} }) } })`);
const markAll = (r, n = NOTE.length, di = 0) => { for (let k = 0; k < n; k++) click(r, { lineMark: di + ':' + k + ':ok' }); };
async function finishAndSave(r) {
  r.events.get('receiptQuantityConfirm:click')({}); await settle();
  if (!r.run('!!pendingReceipt')) { r.click('ai-apply'); await settle(); }
  assert.ok(r.run('!!pendingReceipt'), json(r, 'aiScanEvaluation && aiScanEvaluation.errors')?.join(';'));
  await r.run('confirmReceipt()'); await settle();
  const w = r.writes.find(x => x.op === 'set' && x.path.includes('receipts'));
  assert.ok(w, 'התעודה נשמרה');
  return { id: w.path[w.path.length - 1], ...w.data };
}

test('1. הדצמבר של בעל העסק: שני מבצעים של 15% על משקאות שיבולת השועל — בלי שאלה, הבדיקה מושלמת, והקליטה נשמרת עם בדיקה שלמה', async () => {
  const r = await scan([paper(NOTE, DISCOUNT)], DECEMBER);
  const a = audit(r), rows = byProduct(a);
  assert.equal(a.complete, true, 'בדיקת המחירים הושלמה');
  assert.deepEqual(a.documents.map(d => [d.summaryDiscount, d.knownSummaryDiscount, d.complete]), [[24.73, 24.73, true]]);
  assert.equal(a.rows.some(x => String(x.reason).includes(AMBIGUOUS)), false, 'אין "נדרשת הכרעה"');
  // כל שורה נבדקה לפי המבצע עם יותר מוצרים, וכתוב שיש עוד אחד באותה הנחה
  for (const id of ['oat', 'hazel']) {
    assert.equal(rows[id].capability, 'checkable');
    assert.equal(rows[id].promo.name, PAGE.name);
    assert.deepEqual(rows[id].promoAlso, { why: 'same', size: 6, others: [{ id: HAND.id, name: HAND.name, pct: 15, size: 2 }] });
  }
  assert.equal(rows.berries.promo.name, YOPLAIT.name);
  assert.equal(rows.berries.promoAlso, undefined, 'מוצר עם מבצע אחד — בלי הערה');
  const html = strip(r.run('receiptPriceAuditHtml()'));
  assert.equal(count(html, 'למוצר הזה יש גם את "משקה 15% · ₪8.82", באותה הנחה — אין הבדל.'), 2);
  assert.equal(html.includes('נדרשת הכרעה'), false);
  // שאר האפליקציה — אותו מבצע (עד 170: הראשון במאגר, המבצע שנפתח ביד)
  assert.deepEqual(json(r, `['oat', 'hazel', 'vanilla', 'matcha'].map(id => promoForProduct(id, '2026-12-08').id)`), [PAGE.id, PAGE.id, PAGE.id, PAGE.id]);
  assert.equal(r.run(`productActivePromo({ id: 'oat' }, '2026-12-08').id`), PAGE.id);
  // הקליטה נשמרת, ובדיקת המחירים שבתוכה שלמה
  markAll(r);
  const rc = await finishAndSave(r);
  assert.equal(rc.priceAudit.complete, true);
  assert.deepEqual(rc.priceAudit.rows.filter(x => x.promo).map(x => [x.productId, x.promo.name, x.promoAlso ? x.promoAlso.why : null]),
    [['oat', PAGE.name, 'same'], ['hazel', PAGE.name, 'same'], ['berries', YOPLAIT.name, null]]);
});

test('2. הנחות שונות: המבצע עם יותר מוצרים קובע, בלי קשר לסדר במאגר; ואם דווקא הקטן היה האמיתי — הבדיקה אומרת שההנחה לא מתיישבת', async () => {
  const HAND20 = { ...HAND, name: 'משקה 20% · ₪8.82', pct: 20 };
  for (const system of [[HAND20, HAND_VANILLA, PAGE, YOPLAIT], [YOPLAIT, PAGE, HAND_VANILLA, HAND20]]) {
    const r = await scan([paper(NOTE, DISCOUNT)], system);
    const a = audit(r), rows = byProduct(a);
    assert.equal(a.complete, true, 'ההנחה בתעודה היא 15% — של המבצע הגדול');
    assert.equal(rows.oat.promo.name, PAGE.name);
    assert.deepEqual(rows.oat.promoAlso, { why: 'bigger', size: 6, others: [{ id: HAND20.id, name: HAND20.name, pct: 20, size: 2 }] });
    assert.equal(count(strip(r.run('receiptPriceAuditHtml()')), 'למוצר הזה יש גם את "משקה 20% · ₪8.82" (20%). הבדיקה לפי "משקה 15% · ₪9.4", כי יש בו יותר מוצרים (6 מול 2).'), 2);
    // שאר האפליקציה: אותו מבצע, ואותו מחיר צפוי
    assert.equal(r.run(`promoForProduct('oat', '2026-12-08').id`), PAGE.id);
    assert.equal(r.run(`promoForProduct('hazel', '2026-12-08').pct`), 15);
  }
  // אם הנייר ירד דווקא ב-20% על המשקאות (8 × 8.82 × 20% = 14.11, 4 × 8.82 × 20% = 7.06): הבדיקה לא מסבירה את ההנחה, ואומרת זאת
  const r = await scan([paper(NOTE, r2(14.11 + 7.06 + 8.86))], [HAND20, HAND_VANILLA, PAGE, YOPLAIT]);
  const a = audit(r);
  assert.equal(a.complete, false);
  assert.match(a.documents[0].summaryStatus, /^הנחת הסיכום ₪30\.03 אינה מתיישבת עם סך הנחות המבצע הצפויות ₪24\.73/);
});

test('3. תיקו בגודל ובהנחה שונה — הבדיקה עדיין שואלת, עם שני המבצעים; תיקו באותה הנחה — בלי שאלה; מינימום שלא הושג — לא מועמד', async () => {
  const A = { id: 'p-a', name: 'שיבולת שועל א', pct: 15, productIds: ['oat', 'hazel'], ...DEC };
  const B = { id: 'p-b', name: 'שיבולת שועל ב', pct: 20, productIds: ['oat', 'hazel'], ...DEC };
  let r = await scan([paper(NOTE, DISCOUNT)], [A, B, YOPLAIT]);
  let a = audit(r), rows = byProduct(a);
  assert.equal(a.complete, false);
  for (const id of ['oat', 'hazel']) {
    assert.equal(rows[id].capability, 'partial');
    assert.equal(rows[id].reason, AMBIGUOUS + ' — "שיבולת שועל א" (15%) ו־"שיבולת שועל ב" (20%), עם אותו מספר מוצרים (2). במסך המבצעים, מחק את המבצע שאינו נכון או הוצא ממנו את המוצר.');
  }
  assert.equal(r.run(`promoForProduct('oat', '2026-12-08').id`), A.id, 'שאר האפליקציה — הראשון ביניהם, כמו קודם');
  // אותו גודל ואותה הנחה — אין מה להכריע
  const C = { ...A, id: 'p-c', name: 'שיבולת שועל ג' };
  r = await scan([paper(NOTE, DISCOUNT)], [A, C, YOPLAIT]);
  a = audit(r); rows = byProduct(a);
  assert.equal(a.complete, true);
  assert.deepEqual([rows.oat.promo.name, rows.oat.promoAlso.why, rows.oat.promoAlso.others.map(o => o.name)], [A.name, 'same', [C.name]]);
  // מבצע הסל הגדול דורש 30 יחידות מהסל, ובתעודה יש 12 — לכן הוא לא מועמד, והמבצע שנפתח ביד הוא היחיד שחל
  const BIG_MIN = { ...PAGE, pct: 20, minQty: 30 };
  r = await scan([paper(NOTE, DISCOUNT)], [HAND, BIG_MIN, YOPLAIT]);
  a = audit(r); rows = byProduct(a);
  assert.equal(a.complete, true);
  assert.deepEqual([rows.oat.promo.name, rows.oat.promoAlso], [HAND.name, undefined]);
});

test('4. הכלל עצמו: אותה הנחה, מבצע עם יותר מוצרים, ותיקו', async () => {
  const r = await plain([]);
  const pick = list => json(r, `(p => ({ promo: p.promo && p.promo.id, others: p.others.map(x => x.id), why: p.why, ambiguous: p.ambiguous }))(promoPickAmong(${JSON.stringify(list)}))`);
  const P = (id, pct, n, extra = {}) => ({ id, pct, productIds: Array.from({ length: n }, (_, i) => 'x' + i), ...extra });
  assert.deepEqual(pick([]), { promo: null, others: [], why: '', ambiguous: false });
  assert.deepEqual(pick([P('a', 15, 2)]), { promo: 'a', others: [], why: '', ambiguous: false });
  assert.deepEqual(pick([P('small', 15, 2), P('big', 15, 6)]), { promo: 'big', others: ['small'], why: 'same', ambiguous: false });
  assert.deepEqual(pick([P('small', 20, 2), P('big', 15, 6)]), { promo: 'big', others: ['small'], why: 'bigger', ambiguous: false });
  assert.deepEqual(pick([P('a', 15, 4), P('b', 20, 4), P('c', 10, 1)]), { promo: 'a', others: ['b', 'c'], why: 'tie', ambiguous: true });
  // שני הגדולים מסכימים — הקטן בהנחה אחרת לא מעכב
  assert.deepEqual(pick([P('c', 20, 1), P('a', 15, 4), P('b', 15, 4)]), { promo: 'a', others: ['c', 'b'], why: 'bigger', ambiguous: false });
  // מחיר קבוע שונה הוא הנחה אחרת
  assert.deepEqual(pick([P('a', 15, 3, { fixedPrice: 9 }), P('b', 15, 3)]), { promo: 'a', others: ['b'], why: 'tie', ambiguous: true });
  assert.equal(r.run(`promoDisplayName({ pct: 12 })`), 'מבצע 12%');
});

test('5. מסך המבצעים: מבצע שכולו בתוך מבצע גדול יותר, לכל התקופה שלו — "כפול"; חלקי, חורג בתאריכים, שהסתיים, או שהגדול דורש מינימום גבוה יותר — לא', async () => {
  const NOV_OAT = { id: 'p-nov', name: 'משקה 15% · ₪7.67', pct: 15, productIds: ['oat'], ...NOV };
  const PARTIAL = { id: 'p-partial', name: 'שיבולת שועל וסויה', pct: 10, productIds: ['oat', 'soy'], ...DEC };
  const LATE = { id: 'p-late', name: 'אגוזי לוז עד ינואר', pct: 15, productIds: ['hazel'], ...DEC, start: '2026-12-15', end: '2027-01-10' };
  // הסל הגדול דורש 30 יחידות: בתעודה עם פחות, הקטן הוא שחל — ולכן אינו "כפול"
  const COTTAGE = { id: 'p-cottage', name: 'קוטג׳ 10%', pct: 10, productIds: ['cottage'], ...DEC };
  const COTTAGE_MILK_30 = { id: 'p-cottage-milk', name: 'קוטג׳ וחלב מ־30', pct: 10, productIds: ['cottage', 'milk'], ...DEC, minQty: 30 };
  // הפוך: הקטן דורש 6, והגדול חל מיחידה אחת — כל תעודה שהגיעה ל־6 הגיעה גם לגדול, ולכן הקטן "כפול"
  const CHEESECAKE_6 = { id: 'p-cheesecake-6', name: 'עוגת גבינה מ־6', pct: 20, productIds: ['cheesecake'], ...DEC, minQty: 6 };
  const r = await plain([HAND, HAND_VANILLA, PAGE, YOPLAIT, NOV_OAT, PARTIAL, LATE, COTTAGE, COTTAGE_MILK_30, CHEESECAKE_6]);
  r.run(`currentView = 'promos'; renderPromos();`);
  const html = r.run('app.innerHTML');
  const card = id => { const i = html.indexOf('data-role="promo-open" data-id="' + id + '"'); assert.ok(i >= 0, id); const next = html.indexOf('data-role="promo-open"', i + 10); return html.slice(i, next > 0 ? next : undefined); };
  const covered = id => (strip(card(id)).match(/כפול: .*?אפשר למחוק אותו\./) || [null])[0];
  assert.equal(covered(HAND.id), 'כפול: כל המוצרים שלו נמצאים גם ב"משקה 15% · ₪9.4" (6 מוצרים), והוא קובע. המבצע הזה לא משפיע על שום מחיר, ואפשר למחוק אותו.');
  assert.equal(covered(HAND_VANILLA.id), 'כפול: כל המוצרים שלו נמצאים גם ב"משקה 15% · ₪9.4" (6 מוצרים), והוא קובע. המבצע הזה לא משפיע על שום מחיר, ואפשר למחוק אותו.');
  assert.equal(covered(CHEESECAKE_6.id), 'כפול: כל המוצרים שלו נמצאים גם ב"יופלה 20% · ₪3.69" (2 מוצרים), והוא קובע. המבצע הזה לא משפיע על שום מחיר, ואפשר למחוק אותו.');
  for (const id of [PAGE.id, YOPLAIT.id, NOV_OAT.id, PARTIAL.id, LATE.id, COTTAGE.id, COTTAGE_MILK_30.id]) assert.equal(covered(id), null, id);
  assert.equal(count(html, 'data-promo-covered'), 3);
  assert.deepEqual(json(r, `promos.map(p => [p.id, (promoCoveredBy(p) || {}).id || null])`),
    [[HAND.id, PAGE.id], [HAND_VANILLA.id, PAGE.id], [PAGE.id, null], [YOPLAIT.id, null], [NOV_OAT.id, null], [PARTIAL.id, null], [LATE.id, null],
      [COTTAGE.id, null], [COTTAGE_MILK_30.id, null], [CHEESECAKE_6.id, YOPLAIT.id]]);
});

test('6. עורך המבצע: מי קובע על המוצרים שבסל — ומתעדכן כשמשנים אחוז, תאריך, מוצר, סוג או מינימום', async () => {
  let r = await plain(DECEMBER);
  const note = () => strip(r.node('peOverlapNote').innerHTML);
  const type = (id, value) => { r.node(id).value = value; r.events.get('app:input')({ target: r.node(id) }); };
  // בדפדפן העורך נבנה מחדש עם הערכים של המבצע; כאן השדות נשמרים בין מסכים, ולכן ממלאים אותם כמו שהעורך ממלא
  const open = js => r.run(js + `; ['promoPct', 'promoStart', 'promoEnd'].forEach(id => { $(id).value = String({ promoPct: promoEdit.pct, promoStart: promoEdit.start, promoEnd: promoEdit.end }[id] ?? ''); }); refreshPromoOverlapNote();`);
  const RULE = ' כשמוצר נמצא בשני מבצעים באותו יום, המבצע עם יותר מוצרים קובע.';
  const PAGE_LINE = 'גם ב"משקה 15% · ₪9.4" (6 מוצרים, 15%, 1.12.2026 עד 31.12.2026).';
  // המבצע שנפתח ביד: שני המוצרים שלו בתוך המבצע מדף הפעילות
  open(`openPromoEdit('${HAND.id}')`);
  assert.equal(note(), 'כל 2 המוצרים שבסל נמצאים ' + PAGE_LINE + ' באותה הנחה, כך שאין הבדל מי קובע.' + RULE);
  type('promoPct', '20');
  assert.equal(note(), 'כל 2 המוצרים שבסל נמצאים ' + PAGE_LINE + ' שם יש יותר מוצרים, ולכן בימים החופפים הוא קובע, והאחוז כאן לא ישפיע עליהם. המבצע הזה לא ישפיע על שום מחיר.' + RULE);
  // אחרי התאריכים של המבצע הגדול — אין חפיפה, ואין מה לומר
  type('promoStart', '2027-01-01'); type('promoEnd', '2027-01-31');
  assert.equal(note(), '');
  r.run(`setView('promos')`);
  // המבצע מדף הפעילות: הוא הגדול, והוא קובע
  open(`openPromoEdit('${PAGE.id}')`);
  assert.equal(note(), '2 מוצרים מהסל נמצאים גם ב"משקה 15% · ₪8.82" (2 מוצרים, 15%, 1.12.2026 עד 31.12.2026). באותה הנחה, כך שאין הבדל מי קובע.'
    + ' מוצר אחד מהסל נמצא גם ב"משקה שיבולת שועל בטעם וניל" (מוצר אחד, 15%, 1.12.2026 עד 31.12.2026). באותה הנחה, כך שאין הבדל מי קובע.' + RULE);
  type('promoPct', '12');
  assert.match(note(), /^2 מוצרים מהסל נמצאים גם ב"משקה 15% · ₪8\.82" \(2 מוצרים, 15%, 1\.12\.2026 עד 31\.12\.2026\)\. כאן יש יותר מוצרים, ולכן בימים החופפים המבצע הזה קובע\. /);
  // מבצע חדש למוצר אחד: עד שיש תאריך סיום — בלי הערה; אחר כך — שני המבצעים הגדולים קובעים עליו
  open(`setView('promos'); newPromo()`);
  r.run(`togglePromoProduct('oat')`);
  assert.equal(note(), '');
  type('promoEnd', '2026-12-31'); type('promoPct', '25');
  assert.equal(note(), 'המוצר שבסל נמצא גם ב"משקה 15% · ₪8.82" (2 מוצרים, 15%, 1.12.2026 עד 31.12.2026). שם יש יותר מוצרים, ולכן בימים החופפים הוא קובע, והאחוז כאן לא ישפיע עליו. המבצע הזה לא ישפיע על שום מחיר.'
    + ' המוצר שבסל נמצא ' + PAGE_LINE + ' שם יש יותר מוצרים, ולכן בימים החופפים הוא קובע, והאחוז כאן לא ישפיע עליו. המבצע הזה לא ישפיע על שום מחיר.' + RULE);
  // עוד מוצר — עכשיו באותו גודל כמו המבצע שנפתח ביד, ובהנחה אחרת
  r.run(`togglePromoProduct('hazel')`);
  assert.match(note(), /^כל 2 המוצרים שבסל נמצאים גם ב"משקה 15% · ₪8\.82" \(2 מוצרים, 15%, 1\.12\.2026 עד 31\.12\.2026\)\. לשניהם אותו מספר מוצרים והנחה שונה, ולכן בימים החופפים בדיקת המחירים תשאל איזה מהם נכון\. /);
  // מבצע מרכזת אינו חלק מהכלל
  r.run(`setPromoType('monthEnd')`);
  assert.equal(note(), '');
  r.run(`setPromoType('receipt')`);
  assert.notEqual(note(), '');
  // המבצע הגדול דורש 30 יחידות מהסל: הוא קובע רק בתעודה שהגיעה למינימום שלו, ולכן בלי "לא ישפיע על שום מחיר" —
  // עד שגם כאן המינימום 30 (כל תעודה שמגיעה ל־30 כאן מגיעה ל־30 גם שם)
  r = await plain([HAND, { ...PAGE, minQty: 30 }]);
  const MIN = ' מבצע עם מינימום קובע רק בתעודה שהגיעה למינימום שלו.';
  open(`openPromoEdit('${HAND.id}')`);
  assert.equal(note(), 'כל 2 המוצרים שבסל נמצאים ' + PAGE_LINE + ' באותה הנחה, כך שאין הבדל מי קובע.' + RULE + MIN);
  type('promoPct', '20');
  assert.equal(note(), 'כל 2 המוצרים שבסל נמצאים ' + PAGE_LINE + ' שם יש יותר מוצרים, ולכן בימים החופפים הוא קובע, והאחוז כאן לא ישפיע עליהם.' + RULE + MIN);
  type('promoMin', '30');
  assert.equal(note(), 'כל 2 המוצרים שבסל נמצאים ' + PAGE_LINE + ' שם יש יותר מוצרים, ולכן בימים החופפים הוא קובע, והאחוז כאן לא ישפיע עליהם. המבצע הזה לא ישפיע על שום מחיר.' + RULE + MIN);
  assert.equal(r.run(`promoCoveredBy(promos[0])`), null, 'במסך המבצעים — לא "כפול"');
});

test('7. הגרסה (171: מבצע עם יותר מוצרים קובע), כולל ההערה ב-service worker', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /const APP_VERSION = '171'/);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /^\/\/ גרסה 171 — /);
});

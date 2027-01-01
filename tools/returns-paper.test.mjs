// גרסה 169: תעודת חזרות מצילום. בעל העסק מחזיר לנהג ארגזים בלי לרשום אותם באפליקציה, הנהג מוציא במקום
// "חש. זיכוי" — ועד היום את הנייר הזה הקלידו שורה-שורה ואז אישרו. עכשיו מצלמים אותו: הקריאה נבדקת מול
// עצמה (כל שורה, הסכום לאגורה, מונה "פריטים"), ונשמרת תעודת חזרות חדשה שכבר אומתה — בלי קישור לתעודה
// אחרת שמחכה לאימות. הבדיקה מריצה את מודול האפליקציה המלא; רק הרשת והענן מזויפים.
//
// הנייר כאן הוא העתק סינתטי של המספרים מהנייר של 3.12.2026 (בלי שום פרט של החנות): שלושה סוגי ארגזים,
// "לול" שאינו במאגר, ושורת "בקבוק פקדון" ב-0.00 בלי קוד וכמות. הסיכום מודפס במינוס, כמו בכל זיכוי.
//
// הרצה: node --test tools/returns-paper.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const TODAY = '2026-12-03';
const CRATES = [
  { id: 'crate-a', name: 'ארגז תנובה א', barcode: '59259', price: 15.1 },
  { id: 'crate-b', name: 'ארגז תנובה ב', barcode: '59549', price: 22 },
  { id: 'crate-c', name: 'ארגז תנובה ג', barcode: '59631', price: 13.5 }
];
const row = (lineNumber, code, description, quantity, unitPriceExVat, lineTotalExVat, extra) => Object.assign({ section: 'items', sourcePage: 1,
  lineNumber, code, description, quantity, unitPriceExVat, lineTotalExVat, promoStar: false, confidence: .95 }, extra || {});
function paperRows() {
  return [
    row(1, '59259', 'ארגז תנובה א', 10, 15.1, 151),
    row(2, '59549', 'ארגז תנובה ב', 2, 22, 44),
    row(3, '59631', 'ארגז תנובה ג', 2, 13.5, 27),
    row(4, '59068', 'לול', 1, 600, 600),
    row(5, null, 'בקבוק פקדון', null, null, 0, { confidence: .8 })
  ];
}
function creditPaper(over) {
  const doc = Object.assign({ noteIndex: 0, pageCount: 1, docType: 'credit', docDate: '03/12/2026', vatPct: 18, rows: paperRows(),
    itemsPrintedLines: 4, itemsSectionTotalExVat: -822, returnsSectionTotalExVat: null, returnsPrintedLines: null, promoDiscountExVat: null,
    subtotalExVat: -822, vatAmount: -147.97, totalInclVat: -970, roundingDiff: 0.03, confidence: .9, warnings: [] }, over || {});
  return { ok: true, serviceVersion: 20, model: 'fixture', requestId: 'returns-paper-fixture', scan: { warnings: [], documents: [doc] } };
}
const json = (c, expression) => JSON.parse(c.run('JSON.stringify(' + expression + ')'));
const text = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const paperWrites = c => json(c, "testWrites.filter(w => w.op === 'set' && w.path && w.path[w.path.length - 2] === 'returns')");

function setup({ paper = creditPaper(), storage, products = CRATES } = {}) {
  const c = runtime('tnuva', { storage, data: { products: structuredClone(products), promos: [], items: [], paper } });
  c.context.testConfirms = [];
  c.run(`todayStr = () => '${TODAY}';
    returns = []; receipts = []; currentView = 'returns'; mainMode = 'returns';
    showConfirm = (title, msg, okText, cb) => { testConfirms.push({ title, msg, okText, cb }); };`);
  return c;
}
// מסך החזרות → "צלם תעודת חזרות מהנהג" → צילום (מוכן, בלי דחיסה) → "קרא את התעודה"
async function readPaper(c) {
  c.click('ret-paper');
  assert.equal(c.run('currentView'), 'returnsPaper');
  c.run("retPaper.pages = [{ dataUrl: 'data:image/jpeg;base64,Zml4dHVyZQ==' }]");
  await c.run('retPaperRead()');
  return c;
}

test('the returns screen offers to photograph the driver\'s paper', () => {
  const c = setup();
  c.run('renderReturns()');
  const html = c.run("$('app').innerHTML");
  assert.ok(html.includes('data-role="ret-paper"'), 'הכפתור במסך החזרות');
  assert.match(text(html), /צלם תעודת חזרות מהנהג/);
  c.click('ret-paper');
  assert.equal(c.run('currentView'), 'returnsPaper');
  assert.match(text(c.run("$('app').innerHTML")), /תעודת חזרות מצילום/);
  assert.match(c.run("$('app').innerHTML"), /data-role="ret-paper-read"[^>]* disabled/, 'אין מה לקרוא לפני צילום');
});

test('the real paper: four lines, the 0.00 deposit row dropped, crates priced from the catalog, the dolly from the paper', async () => {
  const c = await readPaper(setup());
  assert.equal(c.run('retPaper.step'), 'review', c.run('retPaper.error') + ' ' + json(c, 'retPaper.problems').join(' | '));
  const st = json(c, '{ lines: retPaper.lines, total: retPaper.paperTotal, kind: retPaper.kind, day: retPaper.docDate, notes: retPaper.notes }');
  assert.equal(st.total, 822);
  assert.equal(st.day, '2026-12-03');
  assert.equal(st.kind, 'daily', 'ארגזים ולול — ארגזים יומיים');
  assert.deepEqual(st.lines.map(l => [l.code, l.productId, l.qty, l.unitPrice]), [
    ['59259', 'crate-a', 10, 15.1], ['59549', 'crate-b', 2, 22], ['59631', 'crate-c', 2, 13.5], ['59068', null, 1, 600]]);
  assert.equal(st.lines[3].name, 'לול', 'שורה שאינה במאגר נשמרת בשם שבנייר');
  assert.deepEqual(json(c, 'retPaperTotals(retPaper)'), { expected: 822, owed: 0, qtyDiff: false, ok: true });
  const html = text(c.run("$('app').innerHTML"));
  assert.match(html, /חשבונית זיכוי · 3\.12\.2026/);
  assert.match(html, /לא במאגר — נשמר בשם ובמחיר שבנייר/);
  assert.match(html, /תואם — התעודה תישמר "זוכתה"/);
  assert.doesNotMatch(html, /בקבוק פקדון/, 'שורת ה-0.00 אינה שורה');
  assert.ok(c.storage.get('tn_returns_paper_v1'), 'הקריאה ששולמה נשמרת בטלפון עד השמירה');
  assert.doesNotMatch(c.storage.get('tn_returns_paper_v1'), /data:image/, 'בלי הצילומים');
});

test('saving writes one new, already verified returns record — no WhatsApp, no link to a pending one', async () => {
  const c = await readPaper(setup());
  c.run(`returns = [{ id: 'pending-1', timestamp: Date.UTC(2026, 10, 20), date: '2026-11-20', docDate: '2026-11-20', sentTo: 'קבוצה',
    items: [{ name: 'ארגז תנובה א', barcode: '59259', qty: 3, unitPrice: 15.1, lineTotal: 45.3 }], totalExVat: 45.3, totalIncVat: 53.45, credited: false }]`);
  await c.run('retPaperSave()');
  const writes = paperWrites(c);
  assert.equal(writes.length, 1);
  const w = writes[0];
  assert.equal(w.path[w.path.length - 1], w.operationId, 'מזהה קבוע — שמירה חוזרת אינה יוצרת תעודה שנייה');
  const d = w.data;
  assert.equal(d.credited, true); assert.equal(d.creditStatus, 'ok'); assert.equal(d.creditNoteTotal, 822);
  assert.equal(d.totalExVat, 822); assert.equal(d.returnKind, 'daily'); assert.equal(d.docDate, '2026-12-03'); assert.equal(d.date, TODAY);
  assert.equal(d.sentTo, '');
  assert.deepEqual(d.items.map(l => [l.name, l.barcode, l.qty, l.unitPrice, l.lineTotal, l.noteQty]), [
    ['ארגז תנובה א', '59259', 10, 15.1, 151, undefined], ['ארגז תנובה ב', '59549', 2, 22, 44, undefined],
    ['ארגז תנובה ג', '59631', 2, 13.5, 27, undefined], ['לול', '', 1, 600, 600, undefined]]);
  assert.equal(d.fromPaper.lines, 4); assert.equal(d.fromPaper.paperTotal, 822); assert.equal(d.fromPaper.source, 'returns');
  assert.equal(c.run('currentView'), 'receiptsHistory');
  assert.equal(c.run('retPaper'), null);
  assert.equal(c.storage.get('tn_returns_paper_v1'), undefined, 'הקריאה נמחקה מהטלפון אחרי השמירה');
  assert.equal(json(c, "returns.find(r => r.id === 'pending-1').credited"), false, 'התעודה שמחכה לאימות לא נגעה');
  assert.equal(json(c, "testWrites.filter(w => String(w.path).indexOf('pending-1') > -1).length"), 0);
  assert.match(json(c, 'testToasts').join(' '), /תעודת החזרות נשמרה וזוכתה/);
  const card = text(c.run('returnCardInReceipts(returns[0])'));
  assert.match(card, /מצילום תעודת הנהג/); assert.doesNotMatch(card, /נשלח אל/);
  assert.match(card, /זוכתה/);
  assert.deepEqual(json(c, "actionTitleFromCloud('save returns paper')"), ['returns', 'תעודת חזרות מצילום']);
  assert.match(c.run(`actionDetailsFromCloud('save returns paper', testWrites[testWrites.length - 1])`), /מצילום תעודת הנהג · שורות: 4 · זיכוי בנייר: ₪822\.00 · אומת/);
});

test('the driver wrote 10 crates but 12 went back: the gap is recorded, like the reconcile screen', async () => {
  const c = await readPaper(setup());
  c.click('rp-plus', '0'); c.click('rp-plus', '0');
  assert.equal(json(c, 'retPaper.lines[0].qty'), 12);
  const t = json(c, 'retPaperTotals(retPaper)');
  assert.equal(t.expected, 852.2); assert.equal(t.owed, 30.2); assert.equal(t.ok, false);
  const html = text(c.run("$('app').innerHTML"));
  assert.match(html, /הנהג רשם 10 — זוכה חסר 2; ההפרש יירשם כפער/);
  assert.match(html, /הספק חייב לך עוד ₪30\.20/);
  // הקלדה ישירה בשדה מעדכנת את השורה והסיכום בלי לצייר את המסך
  c.run("retPaperSetQtyLive(2, '1')");
  assert.equal(json(c, 'retPaper.lines[2].qty'), 1);
  c.run("retPaperSetQtyLive(2, '2')");
  await c.run('retPaperSave()');
  const d = paperWrites(c)[0].data;
  assert.equal(d.creditStatus, 'open');
  assert.equal(d.items[0].qty, 12); assert.equal(d.items[0].noteQty, 10); assert.equal(d.items[0].lineTotal, 181.2);
  assert.equal(d.totalExVat, 852.2); assert.equal(d.creditNoteTotal, 822);
  const card = text(c.run('returnCardInReceipts(returns[0])'));
  assert.match(card, /נותר פער/); assert.match(card, /זוכה חסר: ארגז תנובה א 2 יח׳/);
  assert.match(json(c, 'testToasts').join(' '), /נשמרה — יש פער/);
});

test('a catalog price that differs from the paper is shown and leaves the record open', async () => {
  const products = structuredClone(CRATES); products[1].price = 23;
  const c = await readPaper(setup({ products }));
  assert.equal(c.run('retPaper.step'), 'review');
  const t = json(c, 'retPaperTotals(retPaper)');
  assert.equal(t.expected, 824); assert.equal(t.owed, 2); assert.equal(t.qtyDiff, false); assert.equal(t.ok, false);
  assert.match(text(c.run("$('app').innerHTML")), /במחירון שלך ₪23\.00 ליח׳ — הזיכוי בנייר שונה/);
  await c.run('retPaperSave()');
  assert.equal(paperWrites(c)[0].data.creditStatus, 'open');
});

test('a delivery note, a mixed note and a paper that does not close are not saved', async () => {
  const cases = [
    [creditPaper({ docType: 'invoice', subtotalExVat: 822, itemsSectionTotalExVat: 822, vatAmount: 147.97, totalInclVat: 970 }), /זו לא נראית תעודת חזרות/],
    [creditPaper({ docType: 'invoice', rows: paperRows().concat([row(6, '59259', 'ארגז תנובה א', 1, 15.1, 15.1, { section: 'returns' })]) }), /גם סחורה שהגיעה וגם החזרות/],
    [creditPaper({ subtotalExVat: -823, itemsSectionTotalExVat: -823 }), /הקריאה לא נסגרה מול הנייר/]
  ];
  for (const [paper, message] of cases) {
    const c = await readPaper(setup({ paper }));
    assert.equal(c.run('retPaper.step'), 'failed');
    assert.match(c.run('retPaper.error'), message);
    assert.match(text(c.run("$('app').innerHTML")), /קרא שוב/);
    await c.run('retPaperSave()');
    assert.equal(paperWrites(c).length, 0);
    assert.equal(c.storage.get('tn_returns_paper_v1'), undefined, 'קריאה שנכשלה אינה נשמרת לשחזור');
  }
  const c = await readPaper(setup({ paper: creditPaper({ subtotalExVat: -823, itemsSectionTotalExVat: null }) }));
  assert.match(json(c, 'retPaper.problems').join(' '), /החשבון לא נסגר: שורות הפריטים ₪822\.00 = ₪822\.00, אבל "סהכ חייב מעמ" נקרא ₪823\.00/);
});

test('a credit read from a gallery image keeps signed evidence and saves positive crate credits once', async () => {
  const rows = [row(1, '59259', 'ארגז א', 9, 15.10, -135.90), row(2, '59549', 'ארגז ב', 3, 22, -66),
    row(3, '59631', 'ארגז ג', 6, 13.50, -81), row(4, null, 'בקבוק פקדון', null, null, 0)];
  const paper = creditPaper({ rows, itemsPrintedLines: 3, itemsSectionTotalExVat: -282.90, subtotalExVat: -282.90,
    totalInclVat: -333.80, vatAmount: -50.92, roundingDiff: .02 });
  const c = await readPaper(setup({ paper }));
  assert.equal(c.run('retPaper.step'), 'review');
  assert.deepEqual(json(c, 'retPaper.read.raw.rows.map(r => r.lineTotalExVat)'), [-135.90, -66, -81, 0]);
  assert.deepEqual(json(c, 'retPaper.lines.map(r => r.paperTotal)'), [135.90, 66, 81]);
  await c.run('retPaperSave()');
  assert.equal(paperWrites(c).length, 1);
  const { data } = paperWrites(c)[0];
  assert.equal(data.totalExVat, 282.90);
  assert.equal(data.creditNoteTotal, 282.90);
  assert.equal(data.credited, true);
  assert.equal(data.creditStatus, 'ok');
  assert.equal(data.returnKind, 'daily');
  assert.equal(data.fromPaper.source, 'returns');
});

test('negative credit totals in a returns section work with an unknown product and no unit price', async () => {
  const paper = creditPaper({ rows: [row(1, '99988', 'ארגז', 3, null, -12, { section: 'returns' })],
    itemsPrintedLines: null, itemsSectionTotalExVat: null, returnsPrintedLines: 1, returnsSectionTotalExVat: -12,
    subtotalExVat: -12, vatAmount: -2.16, totalInclVat: -14.16, roundingDiff: 0 });
  const c = await readPaper(setup({ paper, products: [] }));
  assert.equal(c.run('retPaper.step'), 'review');
  assert.equal(c.run('retPaper.lines[0].unitPrice'), 4);
  assert.equal(c.run('retPaperTotals(retPaper).expected'), 12);
});

test('negative row amounts in ordinary goods are still invalid', () => {
  const c = setup();
  const plain = creditPaper({ docType: 'invoice', rows: [row(1, '59259', 'ארגז', 1, 15.1, -15.1)],
    itemsPrintedLines: 1, itemsSectionTotalExVat: 15.1, subtotalExVat: 15.1, vatAmount: 2.72, totalInclVat: 17.82 });
  c.context.invoice = plain.scan.documents[0];
  assert.equal(c.run('tnuvaPaperCheck(invoice, 1).ok'), false);
  assert.equal(c.run('tnuvaPaperIsCredit(invoice)'), false);
});

test('the items counter: unread, or counting the 0.00 row too — the agora-exact sum still decides', async () => {
  for (const [printed, note] of [[null, /מונה "פריטים" לא נקרא/], [5, /סופר גם את שורת ה-0\.00/]]) {
    const c = await readPaper(setup({ paper: creditPaper({ itemsPrintedLines: printed }) }));
    assert.equal(c.run('retPaper.step'), 'review', String(printed));
    assert.match(json(c, 'retPaper.notes').join(' '), note);
  }
  // מונה שאינו מתאים לשום דבר עדיין עוצר
  const c = await readPaper(setup({ paper: creditPaper({ itemsPrintedLines: 6 }) }));
  assert.equal(c.run('retPaper.step'), 'failed');
});

test('a credit note whose rows were all marked "returns" is read as one credit section', async () => {
  const rows = paperRows().map(r => Object.assign(r, { section: 'returns' }));
  const c = await readPaper(setup({ paper: creditPaper({ rows, itemsPrintedLines: null, itemsSectionTotalExVat: null, returnsPrintedLines: 4, returnsSectionTotalExVat: -822 }) }));
  assert.equal(c.run('retPaper.step'), 'review', json(c, 'retPaper.problems').join(' | '));
  assert.equal(json(c, 'retPaper.lines.length'), 4);
});

test('the same paper twice, or a sent return with the same amount, asks before saving', async () => {
  const c = await readPaper(setup());
  c.run(`returns = [{ id: 'sent-1', timestamp: Date.UTC(2026, 11, 2), date: '2026-12-02', docDate: '2026-12-02', sentTo: 'קבוצה',
    items: [{ name: 'ארגז תנובה א', barcode: '59259', qty: 10, unitPrice: 15.1, lineTotal: 151 }], totalExVat: 822, totalIncVat: 969.96, credited: false }];
    renderReturnsPaper();`);
  assert.match(text(c.run("$('app').innerHTML")), /ייתכן שהתעודה כבר נשמרה/);
  await c.run('retPaperSave()');
  assert.equal(paperWrites(c).length, 0, 'לא נשמר לפני תשובה');
  const ask = json(c, 'testConfirms.map(x => ({ title: x.title, msg: x.msg, okText: x.okText }))');
  assert.equal(ask.length, 1);
  assert.match(ask[0].msg, /מחכה לזיכוי/); assert.match(ask[0].msg, /אפשר לאשר אותה במסך התעודות/);
  await c.run('testConfirms[0].cb()');
  assert.equal(paperWrites(c).length, 1, 'אחרי "זו תעודה אחרת — שמור"');
  assert.equal(json(c, "returns.find(r => r.id === 'sent-1').credited"), false, 'בלי קישור: התעודה ששלחה לא אומתה');
  // אותו נייר שוב — אותו מפתח נייר
  await readPaper(c);
  assert.equal(c.run('retPaper.step'), 'review');
  assert.equal(json(c, 'retPaperDuplicate(retPaper).fromPaper.lines'), 4);
});

test('crates already in the unsent daily list are offered for removal, and only when asked', async () => {
  for (const clear of [false, true]) {
    const c = setup();
    c.run(`returnsSlot = 'daily'; returnsList = [{ productId: 'crate-a', name: 'ארגז תנובה א', barcode: '59259', qty: 12 },
      { productId: 'crate-c', name: 'ארגז תנובה ג', barcode: '59631', qty: 1 }]; saveReturnsDraft();`);
    await readPaper(c);
    assert.deepEqual(json(c, 'retPaperOverlap(retPaper).map(o => [o.slot, o.productId, o.take])'), [['daily', 'crate-a', 10], ['daily', 'crate-c', 1]]);
    assert.match(text(c.run("$('app').innerHTML")), /חלק מזה כבר ברשימה שעוד לא נשלחה/);
    if (clear) c.click('rp-overlap');
    await c.run('retPaperSave()');
    assert.equal(paperWrites(c).length, 1);
    const left = json(c, "returnsSlots.daily.map(it => [it.productId, it.qty])");
    assert.deepEqual(left, clear ? [['crate-a', 2]] : [['crate-a', 12], ['crate-c', 1]]);
  }
});

test('a paid read survives closing the app; the returns screen says so and resumes it', async () => {
  const storage = new Map();
  const first = await readPaper(setup({ storage }));
  first.click('rp-minus', '1');
  first.click('rp-kind');
  const second = setup({ storage });
  assert.equal(second.run('retPaper'), null);
  second.run('renderReturns()');
  assert.match(text(second.run("$('app').innerHTML")), /יש תעודת חזרות מצילום שלא נשמרה/);
  second.click('ret-paper');
  assert.equal(second.run('retPaper.step'), 'review');
  assert.equal(json(second, 'retPaper.lines[1].qty'), 1, 'התיקון נשמר');
  assert.equal(second.run('retPaper.kind'), 'weekly');
  // ביטול — אחרי אישור — מוחק אותה
  second.click('ret-paper-cancel');
  assert.equal(json(second, 'testConfirms.length'), 1);
  second.run('testConfirms[0].cb()');
  assert.equal(second.run('retPaper'), null);
  assert.equal(storage.get('tn_returns_paper_v1'), undefined);
  assert.equal(second.run('currentView'), 'returns');
});

test('a save that did not reach the cloud is retried with the same id and data', async () => {
  const storage = new Map();
  const c = await readPaper(setup({ storage }));
  c.run(`testCloudOk = false; runCloudTask = async (label, task) => { testWrites.push(structuredClone(task)); return testCloudOk; };`);
  await c.run('retPaperSave()');
  assert.equal(c.run('currentView'), 'returnsPaper', 'נשאר במסך');
  assert.match(text(c.run("$('app').innerHTML")), /נסה לשמור שוב/);
  assert.match(text(c.run("$('app').innerHTML")), /השמירה עוד לא הגיעה לענן/);
  c.click('rp-plus', '0');
  assert.equal(json(c, 'retPaper.lines[0].qty'), 10, 'אחרי שליחה אין שינויים — מה שנשלח הוא מה שיישמר');
  // גם אחרי סגירת האפליקציה: אותה משימה בדיוק
  const again = setup({ storage });
  again.click('ret-paper');
  again.run(`runCloudTask = async (label, task) => { testWrites.push(structuredClone(task)); return true; };`);
  await again.run('retPaperSave()');
  const [a] = paperWrites(c), [b] = paperWrites(again);
  assert.deepEqual(b.path, a.path); assert.deepEqual(b.data, a.data);
  assert.equal(json(again, 'testConfirms.length'), 0, 'שליחה חוזרת אינה שואלת על כפילות של עצמה');
  assert.equal(again.run('currentView'), 'receiptsHistory');
});

test('a credit note photographed in receiving can be saved as a returns paper from the same read', async () => {
  const c = runtime('tnuva', { data: { products: structuredClone(CRATES), promos: [], items: [], paper: creditPaper() } });
  c.context.testConfirms = [];
  c.run(`todayStr = () => '${TODAY}'; returns = []; currentView = 'receiving'; mainMode = 'receiving';
    showConfirm = (title, msg, okText, cb) => { testConfirms.push({ title, msg, okText, cb }); };
    aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,Zml4dHVyZQ==', orientationConfirmed: true }] }];`);
  await c.run('tnuvaStartPaperScan()');
  assert.equal(c.run('receiptPaperScanState'), 'failed', 'הקליטה עדיין עוצרת על זיכוי');
  const offer = c.run("tnuvaPaperProblemsHtml('x')");
  assert.ok(offer.includes('data-role="rc-credit-to-returns" data-doc="0"'));
  assert.match(text(offer), /שמור כתעודת חזרות · ₪822\.00/);
  // עד 168 עמד כאן כרטיס החשבון: "הפרש ₪1,644.00 — אחד משני המספרים נקרא שגוי" (822 מול -822) ו"הקלד עם הסיכום המחושב"
  assert.doesNotMatch(text(offer), /הפרש ₪1,644|אחד משני המספרים נקרא שגוי/);
  assert.ok(!offer.includes('rc-anchor-entry'), 'בלי "הקלד עם הסיכום המחושב" לחשבונית זיכוי');
  assert.match(text(offer), /זו חשבונית זיכוי — יש להזין אותה במסך החזרות/, 'ההודעה עצמה נשארת');
  const requests = c.requests.length;
  c.click('rc-credit-to-returns', undefined, { doc: '0' });
  assert.equal(c.run('currentView'), 'returnsPaper');
  assert.equal(c.run('retPaper.step'), 'review');
  assert.equal(c.requests.length, requests, 'בלי קריאה נוספת לשירות');
  await c.run('retPaperSave()');
  const d = paperWrites(c)[0].data;
  assert.equal(d.fromPaper.source, 'receiving'); assert.equal(d.creditNoteTotal, 822); assert.equal(d.creditStatus, 'ok');
});

test('an ordinary delivery note in receiving gets no such offer', async () => {
  const c = runtime('tnuva');
  c.run(`aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,Zml4dHVyZQ==', orientationConfirmed: true }] }];`);
  await c.run('tnuvaStartPaperScan()');
  assert.equal(c.run('retPaperFromReceivingHtml()'), '');
});

test('the version (176: returns open on weekly), including the service worker note', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /const APP_VERSION = '188'/);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /^\/\/ גרסה 188 — /);
});

// גרסה 170: חשבונית זיכוי בקליטה. ב-8.12.2026 צולמו בקליטה אחת שלוש תעודות: שתי תעודות משלוח ו"חש. זיכוי פגומים" על ארגזים.
// הכותרת של הזיכוי לא נקראה (docType: invoice) והסיכום נקרא במינוס, והקליטה דיברה בשני קולות: הציעה לשמור את הנייר כתעודת
// חזרות, ולידו קראה את שורותיו כסחורה ("הפרש ₪810.60 — אחד משני המספרים נקרא שגוי", "הקלד עם הסיכום המחושב"). בעל העסק לחץ
// "שמור את תעודה 3 כתעודת חזרות" — "וחשבתי שזהו זה יפתור את הבעיה … אבל הוא לא שחרר את זה והלחצן נשאר". הקליטה נשארה תקועה,
// ובדיקת המחירים של תעודה 1 אמרה "אין כאן מה לעשות עכשיו" ו"ייתכן שחסר מבצע במאגר".
//
// עכשיו: הזיכוי מזוהה גם לפי המינוס בסיכום ואינו נקרא כסחורה; השמירה כתעודת חזרות מוציאה אותו מהקליטה, והקליטה ממשיכה עם
// שאר התעודות מאותה קריאה; קליטה שנשמרה לפני 170 עם נייר שכבר נשמר — "כבר נשמרה ✓" וכפתור אחד שמוציא אותו; ובדיקת המחירים
// של שאר התעודות אומרת מה לעשות. הניירות כאן סינתטיים (בלי שום פרט של החנות); הבדיקה מריצה את מודול האפליקציה המלא.
//
// הרצה: node --test tools/credit-in-receiving.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const TODAY = '2026-12-08';
const PRODUCTS = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', barcode: '7290004131074', price: 5.36 },
  { id: 'oat', name: 'משקה שיבולת שועל 1 ליטר', barcode: '7290110325619', price: 8.82 },
  { id: 'top', name: 'יופלה און טופ פצפוצים 157 גרם', barcode: '7290110326210', price: 3.69 },
  { id: 'cream', name: 'שמנת חמוצה 15% 200 מ"ל', barcode: '72963746', price: 2.1 },
  { id: 'cheese', name: 'גבינה לבנה 5% 250 גרם', barcode: '7290004127329', price: 4.5 },
  { id: 'crate-a', name: 'ארגז תנובה א', barcode: '59259', price: 15.1 },
  { id: 'crate-b', name: 'ארגז תנובה ב', barcode: '59549', price: 22 },
  { id: 'crate-c', name: 'ארגז תנובה ג', barcode: '59631', price: 13.5 }
];
const PROMOS = [{ id: 'drinks', name: 'משקה 15%', pct: 15, start: '2026-12-01', end: '2026-12-31', minQty: 1, minUnit: 'unit', type: 'receipt', productIds: ['oat'] }];
const r2 = n => Math.round(n * 100) / 100;
// תעודת משלוח: שורות במחיר מלא, וההנחה של המשקה בכוכבית בסיכום (8.82 × 15% × 4 = 5.29)
function goods(spec) {
  const rows = spec.map(([id, q]) => { const p = PRODUCTS.find(x => x.id === id);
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
// "חש. זיכוי" שהכותרת שלו לא נקראה: נקרא כחשבונית, והזיכוי ניכר רק במינוס של הסיכומים (כמו ב-8.12)
function credit(over) {
  return Object.assign({ noteIndex: 0, docType: 'invoice', docDate: '08/12/2026', pageCount: 1, vatPct: 18,
    rows: [crate(1, '59259', 'ארגז תנובה א', 10, 15.1), crate(2, '59549', 'ארגז תנובה ב', 6, 22), crate(3, '59631', 'ארגז תנובה ג', 4, 13.5)],
    itemsSectionTotalExVat: -337, itemsPrintedLines: 3, returnsSectionTotalExVat: null, returnsPrintedLines: null, promoDiscountExVat: null,
    subtotalExVat: -337, vatAmount: -60.66, totalInclVat: -397.66, roundingDiff: 0, confidence: .86,
    warnings: ['סימן המסמך אינו נראה במפורש'] }, over || {});
}
const THREE = () => [goods([['milk', 96], ['oat', 4], ['cream', 10], ['top', 6]]), goods([['cheese', 12], ['milk', 10]]), credit()];
function signedCredit(docType = 'credit') {
  const rows = [crate(1, '59259', 'ארגז תנובה א', 9, 15.1), crate(2, '59549', 'ארגז תנובה ב', 3, 22), crate(3, '59631', 'ארגז תנובה ג', 6, 13.5)];
  return credit({ docType, rows: rows.map(row => ({ ...row, lineTotalExVat: -row.lineTotalExVat })),
    itemsSectionTotalExVat: -282.90, subtotalExVat: -282.90, vatAmount: -50.92, totalInclVat: -333.80, roundingDiff: .02 });
}
const photos = c => json(c, 'aiScanDocuments.map(d => d.pages.map(p => p.dataUrl))');

const json = (c, expression) => JSON.parse(c.run('JSON.stringify(' + expression + ')'));
const text = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const returnsWrites = c => json(c, "testWrites.filter(w => w.op === 'set' && w.path && w.path[w.path.length - 2] === 'returns')");
const problems = c => c.run("tnuvaPaperProblemsHtml('x')");
const help = (c, actions = true) => text(c.run(`receiptPriceSummaryHelpHtml(receiptPriceAudit(), ${actions})`));

// קליטה מצילום: כל נייר נשלח לקריאה בבקשה משלו (כמו בשרת), והתשובה היא הנייר שבצילום הזה.
async function receiving(papers, { storage, returns = [] } = {}) {
  const c = runtime('tnuva', { storage, handoff: false, data: { products: structuredClone(PRODUCTS), promos: structuredClone(PROMOS), items: [],
    paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } } });
  const original = c.context.fetch;
  c.context.fetch = async (url, options) => {
    if (!String(url).endsWith('/scan')) return original(url, options);
    c.requests.push({ url: String(url) });
    const sent = options?.body || '', index = papers.findIndex((p, i) => sent.includes('UEFQRVI' + i));
    const body = JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'paper-' + index,
      scan: { warnings: [], documents: papers[index] ? [structuredClone(papers[index])] : [] } });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  c.context.testConfirms = []; c.context.testReturns = returns;
  c.run(`todayStr = () => '${TODAY}'; currentView = 'receiving'; mainMode = 'receiving'; refreshScanHost = () => {};
    returns = testReturns; receipts = [];
    showConfirm = (title, msg, okText, cb) => { testConfirms.push({ title, msg, okText, cb }); };
    aiScanDocuments = ${JSON.stringify(papers.map((p, i) => ({ noteIndex: i, amount: null, units: null, lines: null,
      pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVI' + i, orientationConfirmed: true }] })))};`);
  await c.run('tnuvaStartPaperScan()');
  return c;
}

test('a credit note known only by the minus on its summary is not read as goods: no "difference" card, one green offer', async () => {
  const c = await receiving(THREE());
  assert.deepEqual(json(c, 'aiScanResponse.scan.documents.map(tnuvaScanDocIsCredit)'), [false, false, true]);
  assert.equal(json(c, 'aiScanResponse.scan.documents[2].__tnuvaCredit'), true);
  assert.equal(json(c, 'aiScanResponse.scan.documents[2].rows.length'), 0, 'הארגזים שבזיכוי אינם שורות סחורה');
  assert.equal(c.run('receiptPaperScanState'), 'failed', 'הקליטה עדיין עוצרת עליו — עד שהוא יוצא ממנה');
  const offer = problems(c);
  assert.ok(offer.includes('data-role="rc-credit-to-returns" data-doc="2"'));
  assert.match(text(offer), /שמור את תעודה 3 כתעודת חזרות · ₪337\.00/);
  assert.match(text(offer), /מאותה קריאה, בלי לצלם שוב\. אחרי השמירה היא יוצאת מהקליטה, והקליטה ממשיכה עם 2 התעודות האחרות\./);
  assert.equal((text(offer).match(/בלי לצלם שוב/g) || []).length, 1);
  // עד 169: "הפרש ₪674.00 — אחד משני המספרים נקרא שגוי" (337 מול ‎-337) ו"הקלד עם הסיכום המחושב ₪337.00"
  assert.doesNotMatch(text(offer), /הפרש ₪674|אחד משני המספרים נקרא שגוי|הקלד עם/);
  assert.ok(!offer.includes('rc-anchor-entry'));
  const warnings = json(c, 'aiScanResponse.scan.warnings').join(' | ');
  assert.match(warnings, /חשבונית זיכוי \(3 שורות, ₪337\.00\) — היא אינה נקלטת כסחורה/);
  assert.doesNotMatch(warnings, /מקטע החזרות/);
  // גם כפתור שנשאר על מסך ישן אינו קולט אותה כסחורה
  assert.equal(c.run("tnuvaStartAnchorEntry(2, 'computed')"), false);
  assert.match(json(c, 'testToasts').at(-1), /זו חשבונית זיכוי — היא לא נקלטת כסחורה/);
  assert.equal(c.run('receiptEntryMode'), 'photo');
});

test('the credit note\'s crates never ask to "pick a product" in the price check', async () => {
  const c = await receiving(THREE());
  const a = json(c, 'receiptPriceAudit()');
  assert.deepEqual([...new Set(a.rows.map(r => r.documentIndex))], [0, 1]);
  assert.deepEqual(a.documents.map(d => d.index), [0, 1]);
  assert.equal(json(c, 'receiptRowActions().total'), 0);
  assert.doesNotMatch(text(c.run('receiptPriceAuditHtml()')), /צריך לבחור מוצר|ארגז תנובה/);
  // זיכוי לבד בקליטה: אין בדיקת מחירים בכלל
  const alone = await receiving([credit()]);
  assert.equal(alone.run('receiptPriceAuditHtml()'), '');
});

test('the price check of the other papers says to take the credit note out — not "nothing to do", not "a promotion may be missing"', async () => {
  const c = await receiving(THREE());
  const h = help(c);
  assert.match(h, /כל 4 השורות בתעודה 1 ממתינות לתעודה 3: סכום התעודה אינו חיובי — כנראה חשבונית זיכוי/);
  assert.match(h, /הנחת המבצעים בתעודה: ₪5\.29 \. היא תיבדק מול המבצעים שבמאגר כשתעודה 3 תצא מהקליטה\./);
  assert.match(h, /תעודה 3 היא חשבונית זיכוי — היא לא נקלטת כסחורה, ובגללה הבדיקה כאן לא רצה\. שמור אותה כתעודת חזרות \(הכפתור הירוק למעלה\): היא תצא מהקליטה, והבדיקה כאן תרוץ לבד\./);
  assert.doesNotMatch(h, /אין כאן מה לעשות|ייתכן שחסר מבצע במאגר|מבצעים שנמצאו במאגר לשורות התעודה/);
  assert.match(c.run('receiptPriceAuditHtml()'), /data-price-next>תעודה 1: נשאר להוציא מהקליטה את תעודה 3 \(חשבונית הזיכוי\)\. האישורים שכבר נתת נשמרו/);
  assert.match(help(c, false), /שמור אותה כתעודת חזרות \(הכפתור הירוק במסך הקליטה\)/);
});

test('saving it as a returns paper takes it out of the receiving, which goes on with the other papers from the same read', async () => {
  const c = await receiving(THREE());
  const requests = c.requests.length;
  c.click('rc-credit-to-returns', undefined, { doc: '2' });
  assert.equal(c.run('currentView'), 'returnsPaper');
  assert.equal(c.run('retPaper.step'), 'review');
  assert.equal(c.run('retPaper.source'), 'receiving');
  const screen = c.run("$('app').innerHTML");
  assert.ok(screen.includes('data-rp-from-receiving'));
  assert.match(text(screen), /נפתח מהקליטה: בשמירה חשבונית הזיכוי יוצאת מהקליטה, וחוזרים לקליטה להמשיך עם שאר התעודות — בלי לצלם שוב\./);
  await c.run('retPaperSave()');
  const writes = returnsWrites(c);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].data.fromPaper.source, 'receiving');
  assert.equal(writes[0].data.creditNoteTotal, 337); assert.equal(writes[0].data.creditStatus, 'ok');
  // עד 169: "הקליטה עצמה לא משתנה" — המסך עבר למסך התעודות, והכפתור חיכה בקליטה כאילו לא נשמר כלום
  assert.equal(c.run('currentView'), 'receiving');
  assert.equal(json(c, 'aiScanDocuments.length'), 2);
  assert.equal(c.run('receiptPaperScanState'), 'ok', json(c, 'receiptPaperScanProblems').join(' | '));
  assert.equal(c.requests.length, requests, 'בלי קריאה נוספת לשירות — שתי התעודות האחרות מאותה קריאה');
  assert.match(json(c, 'testToasts').at(-1), /תעודת החזרות נשמרה וזוכתה ✓ · חשבונית הזיכוי יצאה מהקליטה/);
  assert.equal(c.run('retPaperFromReceivingHtml()'), '', 'הכפתור לא נשאר');
  const a = json(c, 'receiptPriceAudit()');
  assert.equal(a.complete, true, 'בדיקת המחירים של שתי התעודות רצה לבד');
  assert.deepEqual(a.documents.map(d => d.index), [0, 1]);
  assert.match(text(c.run('receiptPriceAuditHtml()')), /המחירים תואמים ✓/);
});

test('a receiving kept on the phone from before 170, with the paper already saved: "already saved ✓" and one button that takes it out', async () => {
  // הקליטה של 8.12 כפי שנשמרה בטלפון ב-169: המתאם עוד לא זיהה את הזיכוי, ושורות הארגזים נשארו בה כשורות סחורה.
  const first = await receiving(THREE());
  first.run('saveReceiptDraft()');
  const draft = JSON.parse(first.storage.get('tn_receipt_draft'));
  const old = draft.aiScan.scan.documents[2];
  delete old.__tnuvaCredit;
  old.rows = structuredClone(old.__tnuvaPaper.rows);
  const storage = new Map([['tn_receipt_draft', JSON.stringify(draft)]]);
  const c = runtime('tnuva', { storage, handoff: false, data: { products: structuredClone(PRODUCTS), promos: structuredClone(PROMOS), items: [],
    paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } } });
  c.run(`todayStr = () => '${TODAY}'; currentView = 'receiving'; mainMode = 'receiving'; receipts = []; returns = [];
    restoreReceiptDraft();`);
  assert.equal(json(c, 'aiScanDocuments.length'), 3);
  assert.equal(json(c, 'aiScanResponse.scan.documents[2].rows.length'), 3, 'הקליטה מהטלפון לא משתנה בשחזור');
  assert.deepEqual(json(c, 'aiScanResponse.scan.documents.map(tnuvaScanDocIsCredit)'), [false, false, true]);
  // התעודה שנשמרה ב-169 מאותו נייר (אותו מפתח: התאריך, הסכום, והקוד והכמות של כל שורה)
  c.run(`const hit = retPaperReceivingCandidates()[0]; returns = [Object.assign({ id: 'saved-169' }, retPaperRecord(hit.st, 'saved-169'))];`);
  const card = problems(c);
  assert.ok(card.includes('data-credit-saved="2"'));
  assert.match(text(card), /תעודה 3 כבר נשמרה כתעודת חזרות · ₪337\.00 · זוכתה/);
  assert.match(text(card), /נשאר רק להוציא אותה מהקליטה: הקליטה תמשיך עם 2 התעודות האחרות, מאותה קריאה, בלי לצלם שוב\./);
  assert.ok(card.includes('data-role="rc-credit-drop" data-doc="2"'));
  assert.ok(!card.includes('rc-credit-to-returns'), '"שמור" לא נשאר על נייר שכבר נשמר');
  assert.ok(!card.includes('rc-anchor-entry'));
  assert.doesNotMatch(text(card), /הפרש ₪674|אחד משני המספרים נקרא שגוי/);
  assert.match(help(c), /תעודה 3 כבר נשמרה כתעודת חזרות, אבל היא עדיין בקליטה, ובגללה הבדיקה כאן לא רצה\. הוצא אותה מהקליטה \(הכפתור הירוק למעלה\), והבדיקה כאן תרוץ לבד\./);
  // הכפתור מוציא רק חשבונית זיכוי
  assert.equal(c.run('receivingDropCreditDoc(0, { quiet: true })'), false);
  assert.equal(json(c, 'aiScanDocuments.length'), 3);
  const requests = c.requests.length, writes = returnsWrites(c).length;
  c.click('rc-credit-drop', undefined, { doc: '2' });
  assert.equal(json(c, 'aiScanDocuments.length'), 2);
  assert.equal(c.run('receiptPaperScanState'), 'ok', json(c, 'receiptPaperScanProblems').join(' | '));
  assert.equal(c.requests.length, requests, 'בלי לצלם ובלי לקרוא שוב');
  assert.equal(returnsWrites(c).length, writes, 'לא נשמרה תעודת חזרות שנייה');
  assert.match(json(c, 'testToasts').at(-1), /חשבונית הזיכוי יצאה מהקליטה ✓/);
  assert.equal(json(c, 'receiptPriceAudit().complete'), true);
});

test('confirming a negative-line credit saves it once and keeps only the shipment, with or without a credit title', async () => {
  for (const type of ['credit', 'invoice']) {
    const c = await receiving([THREE()[0], signedCredit(type)]);
    const [shipment] = photos(c), requests = c.requests.length;
    c.run('creditAskSync()');
    assert.equal(c.node('creditAskModal').dataset.doc, '1');
    assert.match(c.node('creditAskSum').textContent, /282\.90/);
    assert.deepEqual(json(c, 'aiScanResponse.scan.documents[1].__tnuvaPaper.rows.map(row => row.lineTotalExVat)'), [-135.90, -66, -81]);
    assert.deepEqual(json(c, 'retPaperReceivingCandidates()[0].st.lines.map(line => line.paperTotal)'), [135.90, 66, 81]);
    await Promise.all([c.run('creditAskYes()'), c.run('creditAskYes()')]);
    const writes = returnsWrites(c);
    assert.equal(writes.length, 1);
    const { data } = writes[0];
    assert.equal(data.credited, true);
    assert.equal(data.creditStatus, 'ok');
    assert.equal(data.creditNoteTotal, 282.90);
    assert.equal(data.totalExVat, 282.90);
    assert.deepEqual(data.items.map(i => [i.paperCode, i.qty, i.unitPrice, i.lineTotal]),
      [['59259', 9, 15.1, 135.9], ['59549', 3, 22, 66], ['59631', 6, 13.5, 81]]);
    assert.deepEqual(photos(c), [shipment]);
    assert.equal(c.run('receiptPaperScanState'), 'ok');
    assert.equal(c.requests.length, requests);
  }
});

test('mixed signs, missing values and real discrepancies still block a credit and retain both pictures after yes', async () => {
  for (const mutate of [
    p => { p.rows[0].lineTotalExVat = 135.90; },
    p => { p.rows[0].lineTotalExVat = null; },
    p => { p.rows[0].quantity++; },
    p => { p.rows[0].unitPriceExVat++; },
    p => { p.subtotalExVat = -282.91; },
    p => { p.itemsSectionTotalExVat = -282.91; }
  ]) {
    const paper = signedCredit();
    mutate(paper);
    const c = await receiving([THREE()[0], paper]);
    const before = photos(c);
    c.run('creditAskSync()');
    assert.equal(c.node('creditAskModal').dataset.doc, '1');
    assert.equal(c.run('retPaperReceivingCandidates().length'), 0);
    await c.run('creditAskYes()');
    assert.deepEqual(photos(c), before);
    assert.equal(returnsWrites(c).length, 0);
    assert.equal(c.node('creditAskModal').classList.contains('hidden'), false);
    assert.equal(c.node('creditAskRepair').classList.contains('hidden'), false);
    c.events.get('creditAskRepair:click')();
    assert.equal(c.run('receiptPhotoCaptureOpen'), true);
    assert.deepEqual(photos(c), before);
  }
});

test('repairing the second photo reads just that credit and keeps the scanned invoice', async () => {
  const papers = [THREE()[0], signedCredit()];
  papers[1].rows[0].quantity = 8;
  const c = await receiving(papers);
  const [shipment] = photos(c);
  c.run('creditAskSync()');
  await c.run('creditAskYes()');
  c.events.get('creditAskRepair:click')();
  assert.match(c.node('app').innerHTML, /data-role="rc-credit-retry" data-doc="1"/);
  c.click('rc-photo-remove-doc', undefined, { doc: '1' });
  assert.equal(c.context.testConfirms.length, 1);
  assert.equal(photos(c).length, 2);
  const before = c.requests.filter(r => r.url.endsWith('/scan')).length;
  papers[1] = signedCredit();
  await c.click('rc-credit-retry', undefined, { doc: '1' });
  c.run('creditAskSync()');
  assert.equal(c.requests.filter(r => r.url.endsWith('/scan')).length, before + 1);
  assert.match(c.node('creditAskSum').textContent, /282\.90/);
  await c.run('creditAskYes()');
  assert.equal(returnsWrites(c).length, 1);
  assert.deepEqual(photos(c), [shipment]);
});

test('a failed cloud save keeps the credit until the same write succeeds on retry', async () => {
  const c = await receiving([THREE()[0], signedCredit()]);
  const before = photos(c);
  c.run('creditAskSync(); const successfulWrite = runCloudTask; runCloudTask = async () => false;');
  await c.run('creditAskYes()');
  assert.deepEqual(photos(c), before);
  assert.equal(c.run('currentView'), 'returnsPaper');
  assert.equal(returnsWrites(c).length, 0);
  const task = json(c, 'retPaper.saveTask');
  c.run('retPaperCancel(); creditAskSync()');
  await c.run('creditAskYes()');
  assert.equal(c.run('currentView'), 'returnsPaper');
  assert.deepEqual(json(c, 'retPaper.saveTask'), task);
  await c.run('runCloudTask = successfulWrite; retPaperSave()');
  assert.deepEqual(returnsWrites(c), [task]);
  assert.deepEqual(photos(c), [before[0]]);
  assert.equal(c.run('receiptPaperScanState'), 'ok');
});

test('a reconnect only releases the credit after the matching queued operation is confirmed', async () => {
  const c = await receiving([THREE()[0], signedCredit()]);
  c.run('creditAskSync(); runCloudTask = async () => false');
  await c.run('creditAskYes()');
  const task = json(c, 'retPaper.saveTask');
  assert.ok(task.operationId);
  c.run("finishQueuedReceivingCredit({ ...retPaper.saveTask, operationId: 'different' })");
  assert.equal(photos(c).length, 2);
  assert.deepEqual(json(c, 'retPaper.saveTask'), task);
  c.run('finishQueuedReceivingCredit(retPaper.saveTask)');
  assert.equal(photos(c).length, 1);
  assert.equal(c.run('retPaper'), null);
  assert.equal(c.run('currentView'), 'receiving');
  assert.equal(c.run('returns.length'), 1);
  assert.equal(c.run('returns[0].id'), task.operationId);
  assert.equal(c.run('retPaperPending()'), false);
});

test('a failed credit in the fallback UI offers repair and ignores stale removal actions', async () => {
  const c = await receiving([THREE()[0], THREE()[1], credit({ subtotalExVat: -338, itemsSectionTotalExVat: -338, vatAmount: -60.84, totalInclVat: -398.84 })]);
  assert.equal(json(c, 'retPaperReceivingCandidates().length'), 0);
  const card = problems(c);
  assert.ok(card.includes('data-credit-unsaved="2"'));
  assert.ok(card.includes('data-role="rc-credit-repair" data-doc="2"'));
  assert.ok(!card.includes('rc-credit-drop'));
  assert.ok(!card.includes('rc-anchor-entry'));
  assert.doesNotMatch(help(c), /הוצא אותה מהקליטה/);
  const before = photos(c);
  c.click('rc-credit-drop', undefined, { doc: '2' });
  assert.deepEqual(photos(c), before);
  c.click('rc-credit-repair', undefined, { doc: '2' });
  assert.equal(c.run('receiptPhotoCaptureOpen'), true);
  assert.deepEqual(photos(c), before);
  assert.equal(returnsWrites(c).length, 0);
});

test('the same return already recorded with the same amount: take it out without saving it twice', async () => {
  const sent = [{ id: 'sent-1', timestamp: Date.UTC(2026, 11, 7), date: '2026-12-07', docDate: '2026-12-07', sentTo: 'קבוצה',
    items: [{ name: 'ארגז תנובה א', barcode: '59259', qty: 10, unitPrice: 15.1, lineTotal: 151 }], totalExVat: 337, totalIncVat: 397.66, credited: false }];
  const c = await receiving(THREE(), { returns: sent });
  const card = problems(c);
  assert.ok(card.includes('data-role="rc-credit-to-returns" data-doc="2"'), 'אפשר עדיין לשמור, אם זו החזרה אחרת');
  assert.match(text(card), /ייתכן שהיא כבר נרשמה/);
  assert.match(text(card), /זו אותה החזרה — הוצא את תעודה 3 מהקליטה בלי לשמור/);
  assert.ok(card.includes('data-existing="sent-1"'));
  c.click('rc-credit-drop', undefined, { doc: '2' });
  assert.equal(json(c, 'aiScanDocuments.length'), 3);
  c.click('rc-credit-drop', undefined, { doc: '2', existing: 'sent-1' });
  assert.equal(json(c, 'aiScanDocuments.length'), 2);
  assert.equal(returnsWrites(c).length, 0);
  assert.equal(json(c, "returns.find(r => r.id === 'sent-1').credited"), false, 'התעודה שנשלחה לא נגעה');
});

test('a credit note alone in the receiving: after saving it, the photo screen opens for the delivery note', async () => {
  const c = await receiving([credit()]);
  c.click('rc-credit-to-returns', undefined, { doc: '0' });
  assert.match(text(c.run("$('app').innerHTML")), /וחוזרים לקליטה לצלם את תעודת המשלוח\./);
  await c.run('retPaperSave()');
  assert.equal(returnsWrites(c).length, 1);
  assert.equal(c.run('currentView'), 'receiving');
  assert.deepEqual(json(c, 'aiScanDocuments.map(d => d.pages.length)'), [0]);
  assert.equal(c.run('receiptPhotoCaptureOpen'), true);
  assert.deepEqual(json(c, 'receiptPaperScanProblems'), ['חשבונית הזיכוי יצאה מהקליטה. צלם את תעודת המשלוח.']);
  assert.match(json(c, 'testToasts').at(-1), /חשבונית הזיכוי יצאה מהקליטה/);
});

test('leaving the returns paper without saving goes back to the receiving, where the credit note still waits', async () => {
  const c = await receiving(THREE());
  c.click('rc-credit-to-returns', undefined, { doc: '2' });
  c.click('ret-paper-cancel');
  const ask = json(c, 'testConfirms.map(x => ({ title: x.title, msg: x.msg, okText: x.okText }))');
  assert.equal(ask.length, 1);
  assert.equal(ask[0].title, 'לחזור לקליטה בלי לשמור?');
  assert.match(ask[0].msg, /חשבונית הזיכוי נשארת בקליטה/);
  c.run('testConfirms[0].cb()');
  assert.equal(c.run('currentView'), 'receiving');
  assert.equal(json(c, 'aiScanDocuments.length'), 3);
  assert.ok(problems(c).includes('data-role="rc-credit-to-returns" data-doc="2"'));
  assert.equal(returnsWrites(c).length, 0);
});

test('what counts as a credit note: the title, or a minus on "סהכ חייב מעמ" — not a VAT-only minus, not a paper with goods too', async () => {
  const c = await receiving([goods([['milk', 10]])]);
  const is = paper => c.run('tnuvaPaperIsCredit(' + JSON.stringify(paper) + ')');
  const items = [{ section: 'items', code: '4131074', quantity: 10, unitPriceExVat: 5.36, lineTotalExVat: 53.6 }];
  const back = [{ section: 'returns', code: '4131074', quantity: 2, unitPriceExVat: 5.36, lineTotalExVat: 10.72 }];
  const zero = { section: 'items', code: null, description: 'בקבוק פקדון', quantity: null, unitPriceExVat: null, lineTotalExVat: 0 };
  assert.equal(is({ docType: 'credit', subtotalExVat: 53.6, rows: items }), true);
  assert.equal(is({ docType: 'invoice', subtotalExVat: -53.6, rows: items }), true);
  assert.equal(is({ docType: 'invoice', subtotalExVat: -10.72, rows: back.concat([zero]) }), true, 'שורת 0.00 בלי קוד וכמות אינה סחורה');
  assert.equal(is({ docType: 'invoice', subtotalExVat: 53.6, vatAmount: -9.65, totalInclVat: 63.25, rows: items }), false);
  assert.equal(is({ docType: 'invoice', subtotalExVat: -10, rows: items.concat(back) }), false, 'סחורה והחזרות באותו נייר');
  assert.equal(is({ docType: 'invoice', subtotalExVat: null, rows: items }), false);
  // מינוס רק במע"מ: הקליטה עוצרת כמו קודם, בלי הצעה לשמור תעודת חזרות
  const vat = await receiving([credit({ subtotalExVat: 337, itemsSectionTotalExVat: 337, vatAmount: -60.66, totalInclVat: 397.66 })]);
  assert.equal(vat.run('receiptPaperScanState'), 'failed');
  assert.equal(vat.run('retPaperFromReceivingHtml()'), '');
  assert.equal(json(vat, 'aiScanResponse.scan.documents.map(tnuvaScanDocIsCredit)')[0], false);
});

test('the version (176: returns open on weekly), including the service worker note', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /const APP_VERSION = '186'/);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /^\/\/ גרסה 186 — /);
});

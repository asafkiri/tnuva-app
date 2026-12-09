// v151 — בדיקה שורה-שורה בטלפון, לכל תעודה בנפרד; "התעודה הזאת לא שלנו"; כרטיס הקליטה לפי תעודות.
// כמו בברמן (גרסה 154 שם): שתי תעודות שצולמו לאותה קליטה, ומוצר אחד (חלב) שמופיע בשתיהן — 12 בראשונה ו-5 בשנייה,
// לא 17 בשורה אחת. הנתונים מומצאים, באותו מבנה שמחזיר שירות הסריקה (קוד תנובה לכל שורה, סיכום ומונה פריטים).
// מה שנבדק:
// 1. הכפתור החדש בשני המסכים של הבדיקה הידנית; שני הכפתורים הקיימים — באותם טקסטים ובאותו סדר.
// 2. השורות של כל תעודה בנפרד, בלי "סמן הכל"; "סיום" רק כשכל השורות סומנו.
// 3. "סיום" = בדיוק "יש חוסרים או עודפים" עם אותם הבדלים: אותה ספירה, אותו סיכום, ורק תוספת של מה שסומן בכל תעודה.
// 4. "התעודה הזאת לא שלנו": התעודה יוצאת מהקליטה (קריאה, עוגנים), מה שסומן נשאר; כשל — כלום לא משתנה; תעודה אחת — אין כפתור.
// 5. הבדיקה נשמרת בטיוטה וממשיכה מאותו מקום; החלון חוזר בדיוק לבדיקה הקיימת; "הגיע משהו נוסף".
// 6. כרטיס הקליטה בהיסטוריה: לפי תעודה (מה שסומן, או רק מה שידוע בלעדיו); מספרים שלא נסגרים — כמו קודם.
// 7. טלפון בגרסה 150 שממשיך את הקליטה רואה את הבדיקה הרגילה עם מה שכבר סומן.
// הרצה: node --test tools/line-check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

// הקוד המודפס = 8 הספרות האחרונות של הברקוד בלי אפסים מובילים (tnuvaCodeOf). היוגורט מודפס בכוונה בקוד שאינו במאגר —
// השורה שלו מוכרעת אוטומטית לפי שם ומחיר (autoResolutions), כמו שורה שהקוד שלה לא נקרא, ושני המסלולים נבדקים.
const products = [
  { id: 'milk', name: 'חלב 3% בקרטון 1 ליטר', code: '8', barcode: '7290000000008', price: 5 },
  { id: 'cottage', name: 'קוטג׳ 5% 250 גרם', code: '15', barcode: '7290000000015', price: 7 },
  { id: 'yogurt', name: 'יוגורט טבעי 150 גרם', code: '910', barcode: '7290000000022', price: 3 },
  { id: 'cream', name: 'שמנת חמוצה 15% 200 מ״ל', code: '39', barcode: '7290000000039', price: 2 },
  { id: 'pudding', name: 'מעדן שוקולד 125 גרם', code: '46', barcode: '7290000000046', price: 4 },
  { id: 'butter', name: 'חמאה 100 גרם', code: '53', barcode: '7290000000053', price: 6 }
];
const r2 = n => Math.round(n * 100) / 100;
// תעודה של שירות הסריקה: שורות לפי קוד תנובה, סיכום ומונה פריטים שנסגרים בדיוק
function paper(spec, number) {
  const rows = spec.map(([id, q], i) => { const p = products.find(x => x.id === id);
    return { section: 'items', sourcePage: 1, lineNumber: i + 1, code: p.code, description: p.name, quantity: q, unitPriceExVat: p.price, lineTotalExVat: r2(q * p.price), promoStar: false, confidence: .95 }; });
  const gross = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0));
  return { noteIndex: 0, docType: 'invoice', docNumber: number, docDate: '2026-11-02', pageCount: 1, vatPct: 18, rows, confidence: .95,
    itemsSectionTotalExVat: gross, itemsPrintedLines: spec.length, promoDiscountExVat: 0, subtotalExVat: gross, warnings: [] };
}
const BIG = paper([['milk', 12], ['cottage', 6], ['yogurt', 4]], '4471001'), SMALL = paper([['milk', 5], ['cream', 2]], '4471002');
const BIG_AMOUNT = BIG.subtotalExVat, SMALL_AMOUNT = SMALL.subtotalExVat; // 114, 29
const json = (r, e) => JSON.parse(r.run('JSON.stringify(' + e + ')'));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
// שתי התעודות צולמו ונקראו (קריאה אחת לכל תעודה), והכמויות נבדקות ידנית — כמו "פענח תעודה — הכמויות נבדקות ידנית"
async function scan(papers, opts = {}) {
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud, data: { products, promos: [], items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } }, ...opts });
  await cloud.tick();
  const original = c.context.fetch;
  c.context.fetch = async (url, options) => {
    if (!String(url).endsWith('/scan')) return original(url, options);
    const sent = options?.body || '', index = papers.findIndex((p, i) => sent.includes('UEFQRVI' + i));
    const body = JSON.stringify({ ok: true, serviceVersion: 20, model: 'fixture', requestId: 'p' + index, scan: { warnings: [], documents: papers[index] ? [structuredClone(papers[index])] : [] } });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  c.run(`todayStr = () => '2026-11-03'; currentView = 'receiving'; mainMode = 'receiving'; receiptDupConfirmed = true;
    testConfirms = []; showConfirm = (title, message, label, cb) => testConfirms.push({ title, message, label, cb });
    aiScanDocuments = ${JSON.stringify(papers.map((p, i) => ({ noteIndex: i, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVI' + i, orientationConfirmed: true }] })))};`);
  await c.run('tnuvaStartPaperScan({ manualQuantities: true })');
  assert.equal(c.run('receiptPaperScanState'), 'ok', 'התעודות נקראו ואומתו');
  return c;
}
const twoPapers = opts => scan([BIG, SMALL], opts);
const click = (r, dataset) => r.run(`receiptLineCheckClick({ target: { closest: () => ({ dataset: ${JSON.stringify(dataset)} }) } })`);
const type = (r, dataset, value) => r.run(`receiptLineCheckInput({ target: { dataset: ${JSON.stringify(dataset)}, value: ${JSON.stringify(value)} } })`);
const review = r => json(r, 'receiptQuantityReview');
const marks = r => review(r).docs.map(d => d.lines.map(l => l.mark + (l.got ? ':' + l.got : '')).join(','));
// כל השורות "הגיע" — חוץ ממה שכבר סומן
function markRestOk(r) {
  review(r).docs.forEach((d, di) => d.lines.forEach((l, li) => { if (!l.mark) click(r, { lineMark: di + ':' + li + ':ok' }); }));
}
// מהבדיקה ועד הסיכום, כמו בטלפון: מסך ההשוואה (אם נשאר) → "קלוט" → הסיכום
function closeNormal(r) {
  if (!r.run('!!pendingReceipt')) r.click('ai-apply');
  assert.ok(r.run('!!pendingReceipt'), json(r, 'aiScanEvaluation && aiScanEvaluation.errors')?.join(';'));
}
// ואז השמירה עצמה — התעודה כפי שנכתבה לענן
async function save(r) {
  closeNormal(r);
  await r.run('confirmReceipt()');
  const w = r.writes.find(x => x.op === 'set' && x.path.includes('receipts'));
  assert.ok(w, 'התעודה נשמרה');
  return { id: w.path[w.path.length - 1], ...w.data };
}
const financialFields = ['lines', 'ex', 'calculatedEx', 'receivedEx', 'roundingAdjustment', 'grossEx', 'supplierDiscount', 'supplierPromoItems', 'supplierPromoMismatchItems', 'supplierCreditClaim', 'noteTotal', 'status', 'noteParts', 'unresolvedAmountGap', 'unresolvedUnitsGap'];
function finance(r) { const p = JSON.parse(JSON.stringify(json(r, 'pendingReceipt'), (k, v) => k === 'recordedAt' || k === 'operationId' ? undefined : v)); return Object.fromEntries(financialFields.filter(k => k in p).map(k => [k, p[k]])); }
const items = rc => rc.items.map(l => [l.productId, l.qty, l.noteQty == null ? null : l.noteQty]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
const state = r => json(r, `({ docs: aiScanDocuments.map(d => [d.noteIndex, d.amount, d.lines, !!d.cachedResult]), nums: aiScanResponse.scan.documents.map(d => [d.noteIndex, d.invoiceNumber]),
  per: (aiScanResponse.perDocument || []).map(p => [p.docIndex, p.ok]), notes: receiptNotes, st: receiptPaperScanState, problems: receiptPaperScanProblems, source: receiptAnchorSource, list: receiptList })`);

test('1. הכפתור החדש בשני המסכים של הבדיקה הידנית — והכפתורים הקיימים כמו שהיו', async () => {
  const r = await twoPapers();
  assert.equal(r.run('receiptCountingMode'), 'manual');
  const manual = r.run('receiptQuantityButtonsHtml()');
  assert.deepEqual([...manual.matchAll(/data-role="(rc-quantity-[a-z]+)"/g)].map(m => m[1]), ['rc-quantity-lines', 'rc-quantity-all', 'rc-quantity-differences', 'rc-quantity-none'], 'החדש ראשון, אחריו שני הקיימים, ובסוף "לא הגיע כלום" (v163)');
  assert.match(strip(manual), /התעודה נקראה והסכום תואם ✓ הגיע בדיוק מה שכתוב בתעודה\? בדוק שורה-שורה בטלפון כל תעודה בנפרד — בכל שורה: הגיע, כמות אחרת או לא הגיע כן — הכול הגיע כמו בתעודה לא — חסר או עודף משהו תבחר את המוצר ותכתוב כמה יחידות לא הגיע כלום — הכל חסר$/);
  // בקליטה בסריקה — בתוך "בדקת ידנית את הכמויות מול התעודה?"
  r.run(`receiptCountingMode = 'scan'`);
  const folded = r.run('receiptQuantityButtonsHtml()');
  assert.match(folded, /<details data-quantity-picker/);
  assert.deepEqual([...folded.matchAll(/data-role="(rc-quantity-[a-z]+)"/g)].map(m => m[1]), ['rc-quantity-toggle', 'rc-quantity-lines', 'rc-quantity-all', 'rc-quantity-differences']);
  assert.match(strip(folded), /בדקת ידנית את הכמויות מול התעודה\? בדוק שורה-שורה בטלפון כל הכמויות תואמות יש חוסרים או עודפים$/);
  // הלחיצה במסך — פותחת את הבדיקה
  r.click('rc-quantity-lines');
  assert.equal(review(r).mode, 'lines'); assert.equal(r.run('receiptCountingMode'), 'manual');
  assert.equal(r.run(`$('receiptQuantityModal').classList.contains('hidden')`), false, 'החלון פתוח');
});

test('2. השורות של כל תעודה בנפרד; בלי "סמן הכל"; "סיום" רק כשכל השורות סומנו', async () => {
  const r = await twoPapers();
  r.run('startReceiptLineCheck()');
  const rv = review(r);
  assert.equal(rv.mode, 'lines');
  assert.deepEqual(rv.docs.map(d => [d.doc, d.number, d.amount, d.lines.map(l => l.productId + '×' + l.paperQty).join(' ')]), [
    [0, '4471001', BIG_AMOUNT, 'milk×12 cottage×6 yogurt×4'],
    [1, '4471002', SMALL_AMOUNT, 'milk×5 cream×2']], 'חלב: 12 בתעודה הראשונה ו-5 בשנייה — לא 17 בשורה אחת');
  assert.equal(r.run(`$('receiptQuantityTitle').textContent`), 'בדיקה שורה-שורה');
  assert.equal(r.run(`$('receiptQuantitySearch').classList.contains('hidden')`), true);
  assert.equal(r.run(`$('receiptQuantityProgress').textContent`), 'סומנו 0 מתוך 4 שורות'); // 157: 5 שורות בשתי תעודות, 4 מוצרים — 4 שורות ברשימה
  assert.equal(r.run(`$('receiptQuantityConfirm').textContent`), 'סיום (נשארו 4)');
  assert.match(r.run(`$('receiptQuantityConfirm').className`), /bg-slate-400/, 'אפור, לא מושבת');
  const html = r.run(`$('receiptQuantityRows').innerHTML`);
  // v141: מספר התעודה המודפס אינו מוצג — התעודה מזוהה לפי הסדר בצילום והסכום שנקרא בה
  assert.match(strip(html), /^תעודה 1 מתוך 2 ₪114\.00 בנייר · 3 שורות · 22 יח׳ התעודה הזאת לא שלנו/);
  assert.match(strip(html), /תעודה נפרדת תעודה 2 מתוך 2 ₪29\.00 בנייר · 2 שורות · 7 יח׳ התעודה הזאת לא שלנו/);
  assert.doesNotMatch(html, /4471001|4471002/);
  assert.equal((html.match(/data-line-mark="\d+:\d+:ok"/g) || []).length, 4, 'שלוש בחירות לכל אחת מ-4 השורות — החלב פעם אחת, לשתי התעודות (157)');
  assert.equal((html.match(/data-line-show=/g) || []).length, 1, 'בתעודה השנייה — שורת הפניה לחלב');
  assert.equal((html.match(/aria-pressed="true"/g) || []).length, 0, 'אף שורה לא מסומנת מראש');
  assert.doesNotMatch(strip(html), /סמן הכל|הכל הגיע/);
  assert.match(strip(html), /הגיע משהו נוסף\?/);
  // "סיום" לפני שהכל סומן — לא נשמר כלום, ואומר מה נשאר (בחלון עצמו)
  click(r, { lineMark: '0:0:ok' });
  assert.equal(r.run('finishReceiptLineCheck()'), false);
  assert.equal(r.run(`$('receiptQuantityProgress').textContent`), 'נשארו 3 שורות בלי סימון — סמן בכל שורה: הגיע, כמות אחרת או לא הגיע');
  assert.equal(r.run(`$('lineCheck_0_1').classList.contains('ring-4')`), true, 'השורה הראשונה שנשארה — מסומנת');
  assert.equal(r.run('receiptList.length'), 0, 'הספירה לא השתנתה'); assert.equal(review(r).confirmedAt, null);
  // כמות אחרת בלי מספר — עדיין לא סומנה; עם מספר — כן
  click(r, { lineMark: '0:1:qty' });
  assert.equal(r.run(`$('receiptQuantityProgress').textContent`), 'סומנו 1 מתוך 4 שורות');
  type(r, { lineGot: '0:1' }, '4');
  assert.equal(r.run(`$('lineCheckSum_0_1').textContent`), 'התקבלו 4 · חוסר 2');
  assert.equal(r.run(`$('receiptQuantityProgress').textContent`), 'סומנו 2 מתוך 4 שורות · חוסר 2 יח׳', 'v152: המונה אומר גם מה סומן');
  type(r, { lineGot: '0:1' }, 'x'); assert.equal(r.run(`receiptLineGot(receiptQuantityReview.docs[0].lines[1])`), null, 'לא מספר — לא סומנה');
  type(r, { lineGot: '0:1' }, '6'); assert.equal(r.run(`$('lineCheckSum_0_1').textContent`), 'כמו בתעודה');
  type(r, { lineGot: '0:1' }, '8'); assert.equal(r.run(`$('lineCheckSum_0_1').textContent`), 'התקבלו 8 · עודף 2');
  // תעודה אחת — בלי "תעודה נפרדת" ובלי "לא שלנו"
  const one = await scan([BIG]);
  one.run('startReceiptLineCheck()');
  assert.equal(review(one).docs.length, 1);
  const single = one.run(`$('receiptQuantityRows').innerHTML`);
  assert.doesNotMatch(single, /data-line-drop=|לא שלנו|תעודה נפרדת|מתוך/);
  assert.match(strip(single), /^התעודה ₪114\.00 בנייר · 3 שורות · 22 יח׳/);
  assert.equal(one.run('receivingDropScanDoc(0)'), null, 'התעודה היחידה — לא יוצאת (מבטלים את הקליטה)');
});

test('3. "סיום" עובר בדיוק כמו "יש חוסרים או עודפים": אותה ספירה, אותו סיכום, ועוד מה שסומן בכל תעודה', async () => {
  // חלב: "אחרת" 10 מתוך 17 בשתי התעודות (157: קבוצה אחת; החלוקה אוטומטית — 10 בתעודה הראשונה, 0 בשנייה)
  const a = await twoPapers();
  a.run('startReceiptLineCheck()');
  click(a, { lineMark: '0:0:qty' }); type(a, { lineGot: '0:0' }, '10'); markRestOk(a);
  assert.equal(a.run(`$('receiptQuantityConfirm').textContent`), 'סיום — שמור את הבדיקה');
  assert.equal(a.run(`$('receiptQuantityProgress').textContent`), 'כל 4 שורות סומנו — אפשר לסיים · חוסר 7 יח׳');
  assert.equal(a.run('finishReceiptLineCheck()'), true);
  assert.equal(a.run(`$('receiptQuantityModal').classList.contains('hidden')`), true, 'החלון נסגר');
  const listA = json(a, 'receiptList');
  assert.deepEqual(listA.map(l => l.productId + ' ' + l.qty).sort(), ['cottage 6', 'cream 2', 'milk 10', 'yogurt 4']);
  closeNormal(a);
  // אותם הבדלים ב"יש חוסרים או עודפים" (הדרך הקיימת)
  const b = await twoPapers();
  b.run('startReceiptQuantityReview(false)');
  assert.equal(b.run(`$('receiptQuantityTitle').textContent`), 'חוסרים ועודפים');
  b.run(`const row = receiptQuantityReview.rows.find(x => x.productId === 'milk'); row.kind = 'shortage'; row.difference = '7';`);
  assert.equal(b.run('commitReceiptQuantityReview()'), true);
  assert.deepEqual(json(b, 'receiptList'), listA, 'אותה ספירה');
  closeNormal(b);
  assert.deepEqual(finance(a), finance(b), 'אותו סיכום');
  const qa = json(a, 'receiptQuantityCheckAudit()'), qb = json(b, 'receiptQuantityCheckAudit()');
  assert.deepEqual(qa.differences, qb.differences);
  assert.equal(qa.method, 'manual'); assert.equal(qb.byLine, undefined, 'הדרך הקיימת — בלי תוספת');
  assert.equal(qa.byLine, true);
  assert.deepEqual(qa.papers, [
    { number: '4471001', amount: BIG_AMOUNT, lines: [{ productId: 'milk', paperQty: 12, got: 10, split: true }, { productId: 'cottage', paperQty: 6, got: 6 }, { productId: 'yogurt', paperQty: 4, got: 4 }] }, // 157: split — החלוקה בין התעודות אוטומטית
    { number: '4471002', amount: SMALL_AMOUNT, lines: [{ productId: 'milk', paperQty: 5, got: 0, split: true }, { productId: 'cream', paperQty: 2, got: 2 }] }]);
  assert.ok(!JSON.stringify(qa).includes('[['), 'בלי מערך בתוך מערך (Firestore)');
  // ובתעודה שנשמרה — אותן שורות
  const savedA = await save(a), savedB = await save(b);
  assert.deepEqual(items(savedA), items(savedB));
  assert.deepEqual(items(savedA).find(x => x[0] === 'milk'), ['milk', 10, 17]);
  for (const k of ['noteParts', 'count', 'status', 'noDoc', 'vatPct', 'totalExVat']) assert.deepEqual(savedA[k], savedB[k], k);
  assert.equal(savedA.quantityCheck.byLine, true); assert.equal(savedB.quantityCheck.byLine, undefined);
});

test('4. "התעודה הזאת לא שלנו": התעודה יוצאת מהקליטה, העוגנים מהתעודה שנשארה, ומה שסומן נשאר', async () => {
  const r = await twoPapers();
  r.run('startReceiptLineCheck()');
  click(r, { lineMark: '0:0:ok' }); click(r, { lineMark: '0:1:qty' }); type(r, { lineGot: '0:1' }, '5'); click(r, { lineMark: '1:1:ok' });
  // שאלה בתוך החלון (חלון האישור הרגיל נפתח מתחת לבדיקה)
  click(r, { lineDrop: '1' });
  assert.match(strip(r.run(`$('receiptQuantityRows').innerHTML`)), /להוציא את תעודה 2 \(₪29\.00\) מהקליטה\? השורות שלה לא ייספרו, והצילום והקריאה שלה נמחקים מהטלפון — כמו "הסר תעודה" במסך הצילום\. אם זו התעודה שלך, לחץ "ביטול"\. הוצא מהקליטה ביטול/);
  assert.equal(r.run('testConfirms.length'), 0);
  click(r, { lineDropNo: '1' });
  assert.doesNotMatch(r.run(`$('receiptQuantityRows').innerHTML`), /להוציא את/, '"ביטול" — כלום לא השתנה');
  assert.deepEqual(state(r).nums, [[0, '4471001'], [1, '4471002']]);
  click(r, { lineDrop: '1' }); click(r, { lineDropYes: '1' });
  const s = state(r);
  assert.deepEqual(s.nums, [[0, '4471001']], 'רק התעודה שלנו בקליטה');
  assert.deepEqual(s.notes, [{ amount: BIG_AMOUNT, units: null, lines: 3 }], 'העוגנים — מהתעודה שנשארה');
  assert.deepEqual(s.per, [[0, true]]);
  assert.deepEqual(s.docs, [[0, BIG_AMOUNT, 3, true]]);
  assert.equal(s.st, 'ok'); assert.deepEqual(s.problems, []); assert.equal(s.source, 'paper');
  assert.equal(r.run('receiptCountingMode'), 'manual');
  assert.deepEqual(marks(r), ['ok,qty:5,'], 'מה שסומן בתעודה שנשארה — נשאר');
  assert.equal(r.run(`$('receiptQuantityProgress').textContent`), 'תעודה 2 (₪29.00) יצאה מהקליטה, והצילום שלה נמחק מהטלפון');
  assert.doesNotMatch(r.run(`$('receiptQuantityRows').innerHTML`), /data-line-drop=/, 'תעודה אחת — בלי "לא שלנו"');
  assert.equal(r.run('receiptQuantityPaperRows().length'), 3);
  // הטיוטה — עם תעודה אחת (גם אחרי פתיחה מחדש)
  const draft = JSON.parse(r.storage.get('tn_receipt_draft'));
  assert.deepEqual(draft.aiScan.scan.documents.map(d => d.noteIndex), [0]); assert.equal(draft.photoInputs.length, 1); assert.equal(draft.quantityReview.mode, 'lines');
  // ומשם — רגיל: סיום ושמירה, עם תעודה אחת
  markRestOk(r);
  assert.equal(r.run('finishReceiptLineCheck()'), true);
  assert.deepEqual(json(r, 'receiptList.map(l => l.productId + " " + l.qty)'), ['milk 12', 'cottage 5', 'yogurt 4']);
  const saved = await save(r);
  assert.deepEqual(saved.noteParts.map(n => n.amount), [BIG_AMOUNT]);
  assert.equal(saved.count, 3);
  assert.deepEqual(items(saved).find(x => x[0] === 'cottage'), ['cottage', 5, 6], 'מה שסומן לפני שהתעודה יצאה — נשמר');
  r.context.packed = saved.paperScan;
  const scan = JSON.parse(JSON.stringify(await r.run('unpackReceiptValue(packed)')));
  assert.deepEqual(scan.scan.documents.map(d => d.invoiceNumber), ['4471001']);
  assert.deepEqual(scan.perDocument.map(p => p.docIndex), [0]);
});

test('4ב. "לא שלנו" שנכשל — הקליטה בדיוק כמו שהייתה', async () => {
  const r = await twoPapers();
  r.run('startReceiptLineCheck()');
  click(r, { lineMark: '0:0:ok' });
  const before = state(r), draftBefore = r.storage.get('tn_receipt_draft');
  // התעודה שנשארת לא עוברת את בדיקת הנייר — העוגנים לא נקראים ממנה
  r.run(`const realCheck = tnuvaPaperCheck; tnuvaPaperCheck = (doc, pages) => ({ ...realCheck(doc, pages), ok: false, receivable: false, problems: ['boom'] });`);
  assert.equal(r.run('receivingDropScanDoc(1)'), null);
  assert.deepEqual(state(r), before, 'בלי שינוי');
  assert.equal(r.storage.get('tn_receipt_draft'), draftBefore, 'הטיוטה — כמו שהייתה');
  assert.deepEqual(marks(r), ['ok,,', 'ok,']); // 157: החלב — בשתי התעודות
  // דרך החלון — הודעה בראש החלון, והבדיקה נשארת
  click(r, { lineDrop: '1' }); click(r, { lineDropYes: '1' });
  assert.equal(r.run(`$('receiptQuantityProgress').textContent`), 'לא הצלחתי להוציא את התעודה מהקליטה — נסה שוב');
  assert.deepEqual(state(r), before);
  assert.equal(review(r).docs.length, 2);
});

test('5. נשמר בטיוטה וממשיך מאותו מקום; החלון חוזר בדיוק לבדיקה הקיימת; "הגיע משהו נוסף"', async () => {
  const storage = new Map();
  const r = await twoPapers({ storage });
  r.run('startReceiptLineCheck()');
  click(r, { lineMark: '0:0:ok' }); click(r, { lineMark: '0:1:none' });
  // פתיחה מחדש של האפליקציה באותו טלפון — הקריאה מהטיוטה, בלי סריקה
  const again = runtime('tnuva', { storage, data: { products, promos: [], items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [] } } } });
  again.run(`todayStr = () => '2026-11-03'; currentView = 'receiving'; mainMode = 'receiving'; testConfirms = []; showConfirm = (title, message, label, cb) => testConfirms.push({ title, message, label, cb });`);
  assert.equal(again.run(`receiptQuantityReview && receiptQuantityReview.mode`), 'lines');
  assert.equal(again.run('receiptPaperScanState'), 'ok');
  again.run('startReceiptLineCheck()');
  assert.equal(again.run('testConfirms.length'), 0, 'בלי שאלה');
  assert.equal(again.requests.length, 0, 'בלי קריאה נוספת לשירות');
  assert.deepEqual(marks(again), ['ok,none,', 'ok,'], 'מה שסומן — נשאר (157: "הגיע" על החלב — בשתי התעודות)');
  assert.equal(again.run(`$('receiptQuantityProgress').textContent`), 'סומנו 2 מתוך 4 שורות · חוסר 6 יח׳');
  // "חזרה" ו"יש חוסרים או עודפים" — החלון כמו שהיה תמיד
  again.run('closeReceiptQuantityReview(); startReceiptQuantityReview(false)');
  assert.equal(again.run(`$('receiptQuantityTitle').textContent`), 'חוסרים ועודפים');
  assert.equal(again.run(`$('receiptQuantityIntro').textContent`), 'חפש את המוצר, בחר "חוסר" או "עודף" וכתוב כמה יחידות. את שאר המוצרים אל תשנה — בסיום הם יאושרו כמו בתעודה.');
  assert.equal(again.run(`$('receiptQuantitySearch').classList.contains('hidden')`), false);
  assert.equal(again.run(`$('receiptQuantityProgress').className`), 'hidden text-sm font-black text-slate-700 mt-2');
  assert.equal(again.run(`$('receiptQuantityConfirm').textContent`), 'אשר הפרשים — שאר הכמויות תואמות');
  assert.equal(again.run(`$('receiptQuantityConfirm').className`), 'btn-tap w-full bg-blue-600 text-white rounded-xl py-3 font-black text-base');
  assert.match(again.run(`$('receiptQuantityRows').innerHTML`), /data-quantity-kind=/, 'השורות של הבדיקה הקיימת');
  assert.equal(again.run('receiptQuantityReview.mode'), undefined);
  // "הגיע משהו נוסף": מה שנספר ואינו בתעודות נכנס לבד (אחרי שאלה), ומוצר נוסף מהחיפוש
  const x = await twoPapers();
  x.run(`receiptList = [{ productId: 'cottage', name: 'קוטג׳ 5% 250 גרם', barcode: '7290000000015', qty: 6 }, { productId: 'pudding', name: 'מעדן שוקולד 125 גרם', barcode: '7290000000046', qty: 2 }]; saveReceiptDraft();`);
  x.run('startReceiptLineCheck()');
  assert.match(json(x, 'testConfirms.map(c => c.message)').join(' '), /כבר נספרו 8 יח׳/);
  assert.equal(x.run('receiptQuantityReview'), null, 'לפני האישור — כלום');
  x.run('testConfirms[testConfirms.length - 1].cb()');
  assert.deepEqual(review(x).extras.map(e => [e.productId, e.got]), [['pudding', '2']], 'רק מה שאינו בתעודות');
  assert.match(strip(x.run(`$('receiptQuantityRows').innerHTML`)), /הגיע משהו נוסף\? .* מעדן שוקולד 125 גרם הסר/);
  type(x, { lineSearch: '' }, 'חמאה');
  assert.match(x.run(`$('receiptLineSearchResults').innerHTML`), /data-extra-add="butter"/);
  click(x, { extraAdd: 'butter' }); type(x, { extraGot: '1' }, '3');
  markRestOk(x);
  assert.equal(x.run('finishReceiptLineCheck()'), true);
  const rows = json(x, 'receiptQuantityReview.rows.filter(r => r.paperQty === 0).map(r => [r.productId, r.kind, r.difference])');
  assert.deepEqual(rows, [['pudding', 'surplus', '2'], ['butter', 'surplus', '3']]);
  assert.deepEqual(json(x, 'receiptList.filter(l => ["pudding", "butter"].includes(l.productId)).map(l => l.productId + " " + l.qty)'), ['pudding 2', 'butter 3']);
});

test('6. כרטיס הקליטה בהיסטוריה: לפי תעודה, ובלי חלוקה — בדיוק כמו קודם', async () => {
  const r = await twoPapers();
  r.run('startReceiptLineCheck()');
  // חלב: הגיעו 5 מתוך 17 — החלוקה אוטומטית (157): 5 בתעודה הראשונה, 0 (החוסר) בשנייה, האחרונה
  click(r, { lineMark: '0:0:qty' }); type(r, { lineGot: '0:0' }, '5'); markRestOk(r);
  assert.equal(r.run('finishReceiptLineCheck()'), true);
  const saved = await save(r);
  assert.equal(saved.paperScan.encoding, 'json', 'הקריאה השמורה — JSON, נפתח בכרטיס');
  r.context.SAVED = saved;
  const sec = json(r, 'receiptPaperSections(SAVED)');
  assert.deepEqual(sec.sections.map(s => [s.amount, s.lineCount, s.units, s.rows.map(x => x.name + ' ' + x.got + '/' + x.billed).join(' | ')]), [
    [BIG_AMOUNT, 3, 22, 'חלב 3% בקרטון 1 ליטר 5/12 | קוטג׳ 5% 250 גרם 6/6 | יוגורט טבעי 150 גרם 4/4'],
    [SMALL_AMOUNT, 2, 7, 'חלב 3% בקרטון 1 ליטר 0/5 | שמנת חמוצה 15% 200 מ״ל 2/2']], 'מה שסומן בכל תעודה — לפי החלוקה');
  assert.deepEqual(sec.others, []);
  assert.equal(sec.split, true, 'הכרטיס יודע שהחלוקה אוטומטית');
  // בלי מה שסומן (קליטה ישנה): מוצר שבשתי התעודות עם הפרש — אין לדעת באיזו תעודה, ולא מנחשים: הכרטיס כמו קודם
  r.context.OLD = { ...saved, quantityCheck: { method: 'manual', confirmedAt: 1, differences: [] } };
  assert.equal(r.run('receiptPaperSections(OLD)'), null);
  // ובלי הפרש — לפי התעודות
  r.context.OLD2 = { ...r.context.OLD, items: saved.items.map(l => l.productId === 'milk' ? (({ noteQty, ...rest }) => ({ ...rest, qty: 17 }))(l) : l) };
  assert.deepEqual(json(r, 'receiptPaperSections(OLD2).sections.map(s => s.rows[0].got + "/" + s.rows[0].billed)'), ['12/12', '5/5']);
  // מה שהכרטיס מציג
  r.run(`receipts = [SAVED]; receiptHistoryFilter = 'all'; renderReceiptsHistory();`);
  const card = strip(r.run('app.innerHTML'));
  assert.match(card, /הכמויות נבדקו שורה-שורה/);
  assert.match(card, /תעודה 1 מתוך 2 ₪114\.00 בנייר · 3 שורות · 22 יח׳ חלב 3% בקרטון 1 ליטר 5 יח׳ \(חויב 12\) קוטג׳ 5% 250 גרם 6 יח׳ יוגורט טבעי 150 גרם 4 יח׳/);
  assert.match(card, /תעודה נפרדת תעודה 2 מתוך 2 ₪29\.00 בנייר · 2 שורות · 7 יח׳ חלב 3% בקרטון 1 ליטר 0 יח׳ \(חויב 5\) שמנת חמוצה 15% 200 מ״ל 2 יח׳/);
  assert.match(card, /מוצר שמופיע בכמה תעודות נספר יחד, והחלוקה בין התעודות אוטומטית — לפי סדר התעודות, והחוסר על האחרונה\./, '157: ההערה על החלוקה');
  assert.doesNotMatch(card, /4471001|4471002/, 'מספר התעודה המודפס אינו מוצג (v141)');
  // מספרים שלא נסגרים (תיקון אחרי השמירה) — בלי חלוקה; תעודה אחת — בלי חלוקה; חשבונית זיכוי בתוך הקליטה — בלי חלוקה
  const stored = JSON.parse(saved.paperScan.data);
  const packed = v => ({ encoding: 'json', data: JSON.stringify(v) });
  r.context.EDITED = { ...saved, items: saved.items.map(l => l.productId === 'milk' ? { ...l, noteQty: 16 } : l) };
  assert.equal(r.run('receiptPaperSections(EDITED)'), null);
  r.context.ONE = { ...saved, paperScan: packed({ ...stored, scan: { ...stored.scan, documents: stored.scan.documents.slice(0, 1) } }) };
  assert.equal(r.run('receiptPaperSections(ONE)'), null);
  r.context.CREDIT = { ...saved, paperScan: packed({ ...stored, scan: { ...stored.scan, documents: stored.scan.documents.map((d, i) => i ? { ...d, __tnuvaCredit: true } : d) } }) };
  assert.equal(r.run('receiptPaperSections(CREDIT)'), null);
  // תעודה בלי שורות שנקראו; מוצר שחויב ואינו באף תעודה — לא נסגר, כמו קודם; עודף שאינו בתעודות — "לא באף תעודה"
  r.context.EMPTY = { ...saved, paperScan: packed({ ...stored, scan: { ...stored.scan, documents: [stored.scan.documents[0], { ...stored.scan.documents[1], rows: [] }] } }) };
  assert.equal(r.run('receiptPaperSections(EMPTY)'), null);
  r.context.OUTSIDE = { ...saved, items: saved.items.concat([{ productId: 'butter', name: 'חמאה 100 גרם', barcode: '', qty: 2 }]) };
  assert.equal(r.run('receiptPaperSections(OUTSIDE)'), null, 'חויב (אין noteQty) ואינו באף תעודה');
  r.context.SURPLUS = { ...saved, items: saved.items.concat([{ productId: 'butter', name: 'חמאה 100 גרם', barcode: '', qty: 2, noteQty: 0 }]) };
  assert.deepEqual(json(r, 'receiptPaperSections(SURPLUS).others.map(x => x.name + " " + x.got + "/" + x.billed)'), ['חמאה 100 גרם 2/0']);
  assert.equal(r.run('receiptPaperSections({ items: [] })'), null);
  r.context.GZIP = { ...saved, paperScan: { encoding: 'gzip-base64', data: 'AAAA' } };
  assert.equal(r.run('receiptPaperSections(GZIP)'), null, 'קריאה דחוסה — הכרטיס כמו קודם');
  // "הכמויות אושרו ידנית" — כמו קודם, לכל בדיקה ידנית אחרת
  r.run(`receipts = [OLD]; renderReceiptsHistory();`);
  assert.match(strip(r.run('app.innerHTML')), /הכמויות אושרו ידנית/);
});

test('7. טלפון בגרסה 150 שממשיך את הקליטה: השורות לכל מוצר (rows) מעודכנות עם כל סימון — שורה שלא סומנה נחשבת "הגיע"', async () => {
  const r = await twoPapers();
  r.run('startReceiptLineCheck()');
  // (הסדר — כמו בהשוואה: שורה שהוכרעה אוטומטית, היוגורט, נכנסת אחרי כל השורות שזוהו לפי הקוד)
  const rows = () => json(r, 'receiptQuantityReview.rows.map(x => x.productId + " " + x.kind + " " + x.difference + "/" + x.paperQty).sort().join(" | ")');
  assert.equal(rows(), 'cottage match 0/6 | cream match 0/2 | milk match 0/17 | yogurt match 0/4', 'עוד לא סומן כלום — כמו "יש חוסרים או עודפים" בפתיחה');
  // 157: חלב — קבוצה אחת: "אחרת" 12 מתוך 17 (12 בתעודה הראשונה, 0 בשנייה)
  click(r, { lineMark: '0:0:qty' }); type(r, { lineGot: '0:0' }, '12'); click(r, { lineMark: '0:1:qty' }); type(r, { lineGot: '0:1' }, '4');
  assert.equal(rows(), 'cottage shortage 2/6 | cream match 0/2 | milk shortage 5/17 | yogurt match 0/4');
  // מה שטלפון ב-150 עושה עם הבדיקה הזו: החלון הרגיל, "אשר הפרשים — שאר הכמויות תואמות"
  assert.equal(r.run('commitReceiptQuantityReview()'), true);
  assert.deepEqual(json(r, 'receiptList.map(l => l.productId + " " + l.qty).sort()'), ['cottage 4', 'cream 2', 'milk 12', 'yogurt 4'], 'מה שסומן, והשאר — הגיע; לא רשימה ריקה');
});

test('8. מה שנספר אחרי שהבדיקה כבר התחילה — גם הוא ב"הגיע משהו נוסף"; מה שהוסף שם קודם — נשאר', async () => {
  const r = await twoPapers();
  r.run('startReceiptLineCheck()');
  click(r, { extraAdd: 'butter' });
  // "חזרה" → סורקים מוצר שאינו בתעודות → שוב "בדוק שורה-שורה"
  r.run(`closeReceiptQuantityReview(); receiptList = [{ productId: 'pudding', name: 'מעדן שוקולד 125 גרם', barcode: '', qty: 2 }]; saveReceiptDraft(); startReceiptLineCheck();`);
  r.run('testConfirms[testConfirms.length - 1].cb()');
  assert.deepEqual(review(r).extras.map(e => [e.productId, e.got]), [['butter', '1'], ['pudding', '2']]);
  markRestOk(r);
  assert.equal(r.run('finishReceiptLineCheck()'), true);
  assert.deepEqual(json(r, 'receiptList.filter(l => ["pudding", "butter"].includes(l.productId)).map(l => l.productId + " " + l.qty)'), ['butter 1', 'pudding 2']);
});

test('9. שורת פיקדון אינה שורה לסימון — כמו בהשוואה', async () => {
  // שמנת עם פיקדון ליחידה; בתעודה גם שורת "פיקדון" שלה
  const withDeposit = products.map(p => p.id === 'cream' ? { ...p, deposit: 1.2 } : p);
  const doc = paper([['cream', 2], ['milk', 3]], '4471003');
  doc.rows.push({ section: 'items', sourcePage: 1, lineNumber: 3, code: '39', description: 'פיקדון שמנת', quantity: 2, unitPriceExVat: 1.2, lineTotalExVat: 2.4, promoStar: false, confidence: .95 });
  doc.itemsPrintedLines = 3; doc.itemsSectionTotalExVat = r2(doc.itemsSectionTotalExVat + 2.4); doc.subtotalExVat = doc.itemsSectionTotalExVat;
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud, data: { products: withDeposit, promos: [], items: [], paper: { ok: true, serviceVersion: 20, scan: { warnings: [], documents: [doc] } } } });
  await cloud.tick();
  c.run(`todayStr = () => '2026-11-03'; currentView = 'receiving'; mainMode = 'receiving'; receiptDupConfirmed = true; showConfirm = (t, m, l, cb) => cb();
    aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null, pages: [{ dataUrl: 'data:image/jpeg;base64,UEFQRVI0', orientationConfirmed: true }] }];`);
  await c.run('tnuvaStartPaperScan({ manualQuantities: true })');
  assert.equal(c.run('receiptPaperScanState'), 'ok');
  assert.deepEqual(json(c, 'receiptQuantityPaperRows().map(r => r.productId + "×" + r.paperQty)'), ['cream×2', 'milk×3']);
  c.run('startReceiptLineCheck()');
  assert.deepEqual(review(c).docs.map(d => d.lines.map(l => l.productId + '×' + l.paperQty).join(' ')), ['cream×2 milk×3'], 'שתי שורות סחורה, בלי הפיקדון');
  markRestOk(c);
  assert.equal(c.run('finishReceiptLineCheck()'), true);
  assert.deepEqual(json(c, 'receiptList.map(l => l.productId + " " + l.qty)'), ['cream 2', 'milk 3']);
});

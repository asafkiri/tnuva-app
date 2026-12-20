import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

const root = 'artifacts/tnuva-app-classic/public/data/receipts/';

// A single supplier invoice for 60. The historic case has already had its
// paper quantities edited, but the old scan and total are still on file.
function makeReceipt({ historic = false, cake = 0, cream = 0 } = {}) {
  const lines = [
    { productId:'milk', name:'חלב', paperQty:10, got:10, price:5 },
    { productId:'cake', name:'עוגה', paperQty:2, got:cake, price:3 },
    { productId:'cream', name:'שמנת', paperQty:1, got:cream, price:4 }
  ];
  const items = lines.filter(l => !historic || l.got).map(l => ({
    productId:l.productId, name:l.name, qty:l.got, unitPrice:l.price,
    basePrice:l.price, lineTotal:l.got*l.price, promoPct:0, barcode:'',
    ...(!historic && l.paperQty !== l.got ? {noteQty:l.paperQty} : {})
  }));
  const received = items.reduce((sum,l) => sum+l.lineTotal,0);
  const missing = lines.filter(l => l.got < l.paperQty);
  const doc = {
    docType:'invoice', noteIndex:0, itemsPrintedLines:3, itemsSectionTotalExVat:60,
    subtotalExVat:60, returnsPrintedLines:0, returnsSectionTotalExVat:0,
    rows:lines.map(l => ({
      __tnuvaProductId:l.productId, section:'items', quantity:l.paperQty,
      unitPriceExVat:l.price, lineTotalExVat:l.paperQty*l.price
    }))
  };
  return {
    id:'receipt_test', date:'2026-12-17', docDate:'2026-12-17', timestamp:1, vatPct:18,
    count:items.length, items, noDoc:false, status:'open', supplierDiscount:0,
    noteTotalInc:60, noteParts:[{amount:60,lines:3,units:null}],
    unresolvedAmountGap:historic ? 60-received : 0, unresolvedUnitsGap:0,
    receivedExVat:received, calculatedExVat:received, grossExVat:received,
    totalExVat:received, totalIncVat:Number((received*1.18).toFixed(2)),
    quantityCheck:{
      method:'manual', byLine:true, confirmedAt:1,
      papers:[{amount:60,number:null,lines:lines.map(({productId,paperQty,got}) => ({productId,paperQty,got}))}],
      differences:missing.map(({productId,paperQty,got}) => ({productId,paperQty,received:got}))
    },
    aiAudit:{hasDiscrepancy:true,findings:missing.map(l => ({
      type:'shortage',productId:l.productId,name:l.name,qty:l.paperQty-l.got,
      expectedPrice:l.price,paperPrice:l.price,amount:(l.paperQty-l.got)*l.price,
      text:'חסר '+(l.paperQty-l.got)+' '+l.name
    }))},
    priceAudit:{complete:true,state:'ready',rows:lines.map(l => ({
      name:l.name,productId:l.productId,quantity:l.paperQty,chargedUnitPrice:l.price,
      originalUnitPrice:l.price,comparisonPrice:l.price,result:'match',capability:'checkable'
    }))},
    paperScan:{encoding:'json',data:JSON.stringify({scan:{documents:[doc]}})}
  };
}

function edit(record = makeReceipt()) {
  const cloud = fakeCloud();
  const r = runtime('tnuva',{cloud});
  const {id,...persisted} = record;
  cloud.put(root+id,persisted);
  r.context.record = structuredClone(record);
  r.context.setDoc = async (ref,data) => cloud.put(ref.path,data);
  r.run("runCloudTask=originalCloudTask; receipts=[record]; currentView='receiptsHistory'; openReceiptFix(record.id)");
  return {r,cloud,record,persisted};
}

const removeMissing = "receiptFixSetNoteLive('cake','0'); receiptFixSetNoteLive('cream','0')";

function checkGreen(r,original,saved) {
  const amount = original.receivedExVat;
  assert.equal(saved.noteTotalInc,amount);
  assert.equal(saved.totalExVat,amount);
  assert.deepEqual(saved.invoiceCorrection.original.quantityCheck,original.quantityCheck);
  assert.deepEqual(saved.invoiceCorrection.original.paperScan,original.paperScan);
  assert.equal(saved.invoiceCorrection.original.noteTotalInc,original.noteTotalInc);
  r.context.saved = {id:original.id,...saved};
  r.run("receipts=[saved]; currentView='receiptsHistory'; receiptHistoryFilter='all'; renderReceiptsHistory()");
  assert.equal(r.run('receiptDiscrepancyInfo(saved).open'),false);
  assert.equal(r.run('receiptPayableBaseEx(saved)'),amount);
  assert.match(r.node('app').innerHTML,/bg-emerald-500[\s\S]*תקינה/);
  assert.doesNotMatch(r.node('app').innerHTML,/rc-replace-invoice|הפרש פתוח|פער בסכום|אושרה ידנית/);
}

test('saving corrected paper quantities once closes the same receipt in a transaction',async () => {
  const {r,cloud,record} = edit();
  const other = {items:[],status:'ok'};
  cloud.put(root+'untouched',other);
  const before = cloud.transactions;
  r.run(removeMissing);
  await r.run('saveReceiptFix()');
  const saved = cloud.get(root+record.id);
  assert.ok(cloud.transactions > before);
  assert.equal(cloud.paths('/receipts/').length,2);
  assert.deepEqual(cloud.get(root+'untouched'),other);
  assert.equal(saved.timestamp,record.timestamp);
  assert.deepEqual(saved.items.map(l => [l.productId,l.qty]),[['milk',10]]);
  checkGreen(r,record,saved);
});

test('reducing a paper quantity to a nonzero received count keeps the received goods and payment',async () => {
  const {r,cloud,record} = edit(makeReceipt({cake:1,cream:1}));
  r.run("receiptFixSetNoteLive('cake','1')");
  await r.run('saveReceiptFix()');
  const saved = cloud.get(root+record.id);
  assert.equal(saved.items.find(l => l.productId==='cake').qty,1);
  checkGreen(r,record,saved);
});

test('a receipt corrected earlier turns green on load once, retaining its original evidence',() => {
  const r = runtime('tnuva',{handoff:false});
  const record = makeReceipt({historic:true});
  r.context.record = structuredClone(record);
  assert.equal(r.run('receiptDiscrepancyInfo(record).open'),true);
  const saved = structuredClone(r.run('autoCorrectedReceipt(record)'));
  checkGreen(r,record,saved);
  assert.deepEqual(structuredClone(r.run('autoCorrectedReceipt(saved)')),saved);
});

test('a credit entered on another phone while editing cannot be overwritten',async () => {
  const {r,cloud,record,persisted} = edit();
  r.run(removeMissing);
  const changed = {...persisted,shortCreditNotes:[{amount:5}]};
  cloud.put(root+record.id,changed);
  await r.run('saveReceiptFix()');
  assert.deepEqual(cloud.get(root+record.id),changed);
});

for (const [label,action] of [
  ['no edits',''],
  ['only the physical count changed',"receiptFixSetQtyLive('cake','1')"],
  ['one shortage still present',"receiptFixSetNoteLive('cream','0')"],
  ['a unit price also changed',removeMissing+"; receiptFixSetPriceLive('milk','4.75')"]
]) {
  test('the original invoice remains open after saving with '+label,async () => {
    const {r,cloud,record} = edit();
    if (action) r.run(action);
    await r.run('saveReceiptFix()');
    const saved = cloud.get(root+record.id);
    assert.equal(saved.noteTotalInc,record.noteTotalInc);
    assert.ok(!saved.invoiceCorrection);
    r.context.saved = {id:record.id,...saved};
    assert.equal(r.run('receiptDiscrepancyInfo(saved).open'),true);
  });
}

test('no automatic replacement for unexplained gaps, credits, offsets, price issues, promotions or returns',() => {
  const r = runtime('tnuva',{handoff:false});
  const cases = {
    'missing evidence':rc => { delete rc.quantityCheck; delete rc.aiAudit; delete rc.priceAudit; delete rc.paperScan; },
    'unexplained amount':rc => { rc.noteTotalInc=61; rc.noteParts[0].amount=61; rc.unresolvedAmountGap=11; },
    'remaining mismatch':rc => { rc.items[0].noteQty=11; },
    'credit claim':rc => { rc.supplierCreditClaim={status:'open',amount:5}; },
    'credit note':rc => { rc.shortCreditNotes=[{amount:5}]; },
    'offset':rc => { rc.externalOffsets=[{productId:'milk',qty:1}]; },
    'price discrepancy':rc => { rc.priceAudit.rows[0].result='difference'; },
    'missing promo':rc => { rc.aiAudit.findings.push({type:'promo_missing'}); },
    'multiple invoices':rc => { rc.noteParts=[{amount:50,lines:1},{amount:10,lines:2}]; },
    'returns':rc => {
      const scan = JSON.parse(rc.paperScan.data);
      scan.scan.documents[0].returnsPrintedLines=1;
      rc.paperScan.data=JSON.stringify(scan);
    }
  };
  for (const [label,alter] of Object.entries(cases)) {
    const record = makeReceipt({historic:true});
    alter(record);
    r.context.record = structuredClone(record);
    assert.deepEqual(structuredClone(r.run('autoCorrectedReceipt(record)')),record,label);
  }
});

test('two separate edits close only after the final paper mismatch is resolved',async () => {
  const first = edit();
  first.r.run("receiptFixSetNoteLive('cream','0')");
  await first.r.run('saveReceiptFix()');
  const record = {id:first.record.id,...first.cloud.get(root+first.record.id)};
  assert.equal(record.status,'open');
  const second = edit(record);
  second.r.run("receiptFixSetNoteLive('cake','0')");
  assert.match(second.r.node('rfStatus').innerHTML,/הכל תואם/);
  await second.r.run('saveReceiptFix()');
  checkGreen(second.r,first.record,second.cloud.get(root+record.id));
});

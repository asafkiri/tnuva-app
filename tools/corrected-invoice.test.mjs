import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

const root = 'artifacts/tnuva-app-classic/public/data/receipts/';
const makeReceipt = () => ({
  id:'receipt_test', date:'2026-12-17', docDate:'2026-12-17', timestamp:1, vatPct:18,
  count:2, items:[
    {productId:'milk',name:'מוצר א',qty:54,unitPrice:10.72,lineTotal:578.88},
    {productId:'other',name:'מוצר ב',qty:1,unitPrice:950.42,lineTotal:950.42}
  ],
  noteTotalInc:1752.50, noteParts:[{amount:1752.50,lines:4,units:null}],
  supplierDiscount:0, unresolvedAmountGap:223.20, unresolvedUnitsGap:0,
  receivedExVat:1529.30,totalExVat:1529.30,status:'open', noDoc:false,
  aiAudit:{hasDiscrepancy:true,findings:[{type:'shortage',qty:18},{type:'shortage',qty:6}]},
  priceAudit:{rows:[{result:'match'}]},
  scanAudit:{id:'original'}, quantityCheck:{method:'manual', differences:[{paperQty:18, received:0}]},
  paperScan:{encoding:'json',data:JSON.stringify({scan:{documents:[{rows:[]}]}})}
});
const load = (cloud = fakeCloud(), record = makeReceipt()) => {
  const runtimeContext = runtime('tnuva',{cloud});
  cloud.put(root+record.id,record);
  runtimeContext.context.record = record;
  runtimeContext.run("receipts=[record]; currentView='receiptsHistory'; renderReceiptsHistory()");
  return {r:runtimeContext,cloud,record};
};
const plan = r => JSON.parse(r.run("JSON.stringify(receiptInvoiceCorrectionPlan(record, '1529.30', '2', '123456789', 100))"));

test('corrected invoice closes old 223.20 gap, preserves original evidence, same count and payment',() => {
  const {r,record}=load();
  assert.equal(r.run('receiptDiscrepancyInfo(record).open'),true);
  assert.match(r.node('app').innerHTML,/rc-replace-invoice/);
  const patch=plan(r);
  assert.equal(patch.noteTotalInc,1529.30);
  assert.deepEqual(patch.noteParts,[{amount:1529.30,lines:2,units:null}]);
  assert.equal(patch.totalExVat,1529.30);
  assert.equal(patch.unresolvedAmountGap,0);
  assert.equal(patch.aiAudit,null);
  assert.deepEqual(patch.invoiceCorrection.original.aiAudit,record.aiAudit);
  assert.deepEqual(patch.invoiceCorrection.original.paperScan,record.paperScan);
  assert.equal(patch.invoiceCorrection.original.unresolvedUnitsGap,0);
  r.context.patch=patch;
  r.run("receipts=[{...record,...patch}];renderReceiptsHistory()");
  assert.equal(r.run('receiptDiscrepancyInfo(receipts[0]).open'),false);
  assert.equal(r.run('receiptPayableBaseEx(receipts[0])'),1529.30);
  assert.match(r.node('app').innerHTML,/התקבלה תעודה מתוקנת · אושרה ידנית/);
  assert.doesNotMatch(r.node('app').innerHTML,/הפרש פתוח|בדיקת מחירים בסריקה/);
});

test('mismatched new amount, row count, invoice number and genuine shortage cannot become green',() => {
  const {r}=load();
  for (const input of ["'1529.31', '2', '123'","'1529.30', '4', '123'","'1529.30', '2', ''","'', '2', '123'"])
    assert.throws(()=>r.run("receiptInvoiceCorrectionPlan(record, "+input+")"));
  r.run("record.items[0].noteQty=72");
  assert.equal(r.run('receiptCanReplaceInvoice(record)'),false);
  assert.throws(()=>plan(r));
});

test('no manual replacement of credit, offset, price difference, multiple invoices, or return-bearing paper',()=>{
  const {r}=load(); const original=makeReceipt();
  for (const patch of [
    {supplierCreditClaim:{status:'open',amount:5}},
    {shortCreditNotes:[{amount:5}]},
    {externalOffsets:[{qty:1}]},
    {priceAudit:{rows:[{result:'difference'}]}},
    {aiAudit:{findings:[{type:'promo_missing'}]}},
    {noteParts:[{amount:500,lines:1},{amount:1252.50,lines:3}]},
    {paperScan:{scan:{documents:[{docType:'invoice',returnsPrintedLines:1,rows:[]}]}}}
  ]) {
    r.context.record={...structuredClone(original),...patch};
    assert.equal(r.run('receiptCanReplaceInvoice(record)'),false);
  }
});

test('saving replaces the same receipt transactionally, without altering other receipts or products', async()=>{
  const {r,cloud,record}=load();
  const other={items:[],status:'ok'}; cloud.put(root+'untouched',other);
  const patch=plan(r); r.context.patch=patch;
  await r.run('saveReceiptInvoiceCorrection(record,patch)');
  const saved=cloud.get(root+record.id);
  assert.equal(saved.noteTotalInc,1529.30);
  assert.deepEqual(saved.items,record.items);
  assert.equal(saved.timestamp,record.timestamp);
  assert.deepEqual(cloud.get(root+'untouched'),other);
  assert.equal(cloud.paths('/receipts/').length,2);
});

test('if the receipt changed on another phone it is not overwritten', async()=>{
  const {r,cloud,record}=load(); r.context.patch=plan(r);
  const changed={...record,shortCreditNotes:[{amount:50}]};
  cloud.put(root+record.id,changed);
  await assert.rejects(r.run('saveReceiptInvoiceCorrection(record,patch)'),/התעודה השתנתה/);
  assert.deepEqual(cloud.get(root+record.id),changed);
});

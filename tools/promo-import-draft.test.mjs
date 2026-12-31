import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const products = ['7290000000008','7290000000015','7290000000022'].map((barcode,i) =>
  ({ id:'p'+i, name:'משקה '+i, barcode, price:8.82 }));
const sheet = {validFrom:'2027-01-01',validTo:'2027-01-31'};
const rows = products.map((p,i)=>({sourceLine:i+1, rowKey:'line:'+(i+1), bc:p.barcode,
  name:p.name, colors:['green'], pct:10, list:8.82, promo:i===2?7.5:7.94, gp:8.82}));
const sourceRows=rows.map(r=>({sourceLine:r.sourceLine,page:1,bc:r.bc,colors:r.colors,
  parts:[{x:60,s:'₪ '+r.promo},{x:120,s:'10%'},{x:180,s:'8.82'},{x:280,s:r.name},{x:470,s:r.bc}]}));
const parsed={...sheet,rows:rows.slice(0,2),sourceRows,notes:[],problems:['conflict'],lines:[{page:1}],colorsByBarcode:{}};
const ai={...sheet,rows:rows.map(r=>({barcode:r.bc,name:r.name,sourceLine:r.sourceLine,listPrice:r.list,discountPct:r.pct,promoPrice:r.promo})),warnings:['בדיקת ייבוא']};
const start="promoImportStart([{name:'test.pdf',type:'application/pdf',size:4000}])";
function session(storage=new Map(), catalog=products, ready=true) {
  const c=runtime('tnuva',{storage,data:{products:catalog,promos:[],items:[]}});
  // Browser inputs coerce numbers to text; the harness uses plain objects.
  let value='';
  Object.defineProperty(c.node('prod_price'),'value',{get:()=>value,set:v=>{value=String(v??'')}});
  c.context.aiResult=structuredClone(ai);c.context.pdfResult=structuredClone(parsed);
  c.run(`currentView='promos';promoHistoryLoaded.promos=${ready};reads=0;parses=0;
    promoImportParseFile=async()=>{parses++;return pdfResult};
    promoImportAiRead=async()=>{reads++;return aiResult};renderPromos();`);
  return c;
}
const choose=(c,choice)=>c.click('promo-import-choice','0',{choice});
const summary=c=>c.run('promoImportHtml()');
const ids=c=>JSON.parse(c.run('JSON.stringify(promoImport.sheet.groups.map(g=>g.productIds))'));
const disk=c=>c.storage.get(c.run('PROMO_IMPORT_KEY'));

test('restart restores the paid read, evidence, decision and group exclusions without another request',async()=>{
  const a=session();await a.run(start);
  assert.equal(a.run('reads'),1);assert.ok(disk(a));
  choose(a,'price');a.click('promo-import-group-toggle','1');
  assert.equal(a.writes.length,0);
  const b=session(a.storage);
  assert.equal(b.run('promoImport.stage'),'summary');
  assert.match(summary(b),/מומלץ לבחור.*7.94.*2 מוצרים/);
  assert.match(summary(b),/בדיקת ייבוא/);
  assert.equal(b.run('promoImport.sheet.choices[0]===promoImport.sheet.rows[2]'),true);
  assert.equal(b.run('promoImport.sheet.choices[0].choice'),'price');
  assert.equal(b.run('promoImport.sheet.groups[1].excluded'),true);
  await b.run(start);
  assert.equal(b.run('parses+reads'),0);
  b.click('promo-import-group-toggle','1');
  choose(b,'pct');assert.deepEqual(ids(b),[['p0','p1','p2']]);
  const c=session(b.storage);
  assert.equal(c.run("promoImport.sheet.choices[0].choice"),'pct');
  await c.run('promoImportCreateAll()');
  assert.deepEqual(c.writes.map(w=>[w.data.pct,w.data.productIds]),[[10,['p0','p1','p2']]]);
  assert.equal(disk(c),undefined);
  assert.equal(session(c.storage).run('promoImport'),null);
});

test('closing during the second read offers free local recovery and never resends by itself',async()=>{
  const a=session();
  a.run("promoImportAiRead=()=>{reads++;return new Promise(()=>{})};"+start);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(a.run('reads'),1);assert.ok(disk(a));
  const b=session(a.storage);
  assert.equal(b.run('promoImport.stage'),'interrupted');
  assert.match(summary(b),/המשך ללא סריקה בתשלום/);
  b.click('promo-import-retry');assert.equal(b.run('reads'),0);b.run('hideConfirm()');
  b.click('promo-import-local');
  assert.equal(b.run('promoImport.stage'),'summary');
  assert.equal(b.run('reads+parses'),0);assert.equal(b.writes.length,0);
  assert.equal(session(b.storage).run('promoImport.stage'),'summary');
});

test('a suspended screen still saves the answer; deletion is explicit',async()=>{
  const a=session();
  a.run("promoImportAiRead=async()=>{currentView='home';return aiResult}");
  await a.run(start);
  const b=session(a.storage);
  assert.equal(b.run('promoImport.stage'),'summary');
  choose(b,'skip');
  b.click('promo-import-discard');b.run('hideConfirm()');
  assert.equal(session(b.storage).run('promoImport.sheet.choices[0].choice'),'skip');
  b.click('promo-import-discard');b.run('confirmCb()');
  assert.equal(disk(b),undefined);assert.equal(b.writes.length,0);
});

test('restored matching and product creation stay in their wizard without a new scan',async()=>{
  const a=session(new Map(),products.slice(0,2));await a.run(start);
  assert.equal(a.run('promoImport.stage'),'wizard',a.run('promoImport.error'));
  const b=session(a.storage,products.slice(0,2));
  b.click('promo-import-next');
  assert.equal(b.node('prod_barcode').value,products[2].barcode);
  assert.equal(b.run('reads+parses'),0);
  const c=session();
  c.run(`pdfResult.sourceRows[2].bc='';pdfResult.sourceRows[2].parts[4].s='############';
    aiResult.rows[2].barcode=null;aiResult.rows[2].candidateProductIds=['p2'];aiResult.rows[2].matchConfidence=0`);
  await c.run(start);
  const d=session(c.storage);
  assert.equal(d.run('promoImport.stage'),'matching');
  d.click('promo-import-name-pick','p2');
  assert.equal(d.run('promoImport.stage'),'summary');
  const e=session(d.storage);
  choose(e,'price');assert.deepEqual(ids(e),[['p2'],['p0','p1']]);
  assert.equal(e.run('reads+parses'),0);
});

test('a restart after partial confirmation never duplicates an acknowledged promotion or changes retry IDs',async()=>{
  const a=session();await a.run(start);choose(a,'price');
  a.run('runCloudTask=async(label,task)=>{testWrites.push(task);return testWrites.length===1}');
  await a.run('promoImportCreateAll()');
  assert.equal(a.writes.length,2);
  const b=session(a.storage,products,false);
  assert.equal(b.run('promoImport.busy'),false);
  assert.equal(b.run('promoImport.sheet.groups[0].created'),true);
  await b.run('promoImportCreateAll()');assert.equal(b.writes.length,0);
  b.run('promoHistoryLoaded.promos=true');
  await b.run('promoImportCreateAll()');
  assert.deepEqual(b.writes.map(w=>w.operationId),[a.writes[1].operationId]);
  assert.equal(disk(b),undefined);
});

test('storage failure is visible, corrupt drafts ignored, and unrelated drafts remain',async()=>{
  const c=session();
  c.run("const save=localStorage.setItem;localStorage.setItem=(key,v)=>{if(key===PROMO_IMPORT_KEY)throw Error('quota');save(key,v)}");
  await c.run(start);
  assert.match(c.node('app').innerHTML,/הסריקה לא נשמרה/);
  assert.equal(c.run('promoImport.stage'),'summary');
  const k=c.run('PROMO_IMPORT_KEY');
  for(const invalid of ['{','{}','{"v":1,"draft":{"stage":"matching","sheet":{}}}']){
    const d=session(new Map([[k,invalid],['another-draft','kept']]));
    assert.equal(d.run('promoImport'),null);
    assert.equal(d.storage.get('another-draft'),'kept');
  }
});

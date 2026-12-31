import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const oat = { id:'oat', barcode:'7290116936765', name:'SIMPLE משקה שיבולת שועל 1 ליטר', price:8.82 };
const peer = { id:'peer', barcode:'7290116936956', name:'משקה כוסמין 1 ליטר', price:8.82 };
const dates = { start:'2027-01-01', end:'2027-01-31' };
const sheetRow = (p, promoPrice) => ({ barcode:p.barcode, name:p.name, listPrice:p.price, discountPct:10, promoPrice });
const conflict = sheetRow(oat, 7.50), ok = sheetRow(peer, 7.94);
const choose = (c, choice, index=0) => c.click('promo-import-choice', String(index), {choice});
const preview = c => c.run('promoImportHtml()');
const groups = c => JSON.parse(c.run('JSON.stringify(promoImport.sheet.groups)'));
async function read({rows=[ok,conflict], products=[peer,oat], promos=[], ai=rs=>rs}={}) {
  const c = runtime('tnuva', { data: { products, promos, items: [] } });
  const cell = (x,y,str) => ({str, transform:[1,0,0,1,x,y]});
  const items = [cell(180,820,'ינואר 2027')];
  rows.forEach((r,i)=>{
    const y = 770-i*25;
    items.push(cell(65,y,'₪ '+r.promoPrice.toFixed(2)),cell(123,y,r.discountPct+'%'),cell(175,y,r.listPrice.toFixed(2)),
      cell(240,y,r.name),cell(435,y,r.barcode || '############'),cell(503,y,'20500434'));
  });
  c.context.pdf = { OPS:{}, getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({
    getTextContent:async()=>({items}),getOperatorList:async()=>({fnArray:[],argsArray:[]})
  })})}) };
  c.context.fakeAI = () => ({ validFrom:dates.start, validTo:dates.end, rows:ai(rows.map((r,i)=>({...r,sourceLine:i+2}))) });
  c.run("currentView='promos';tnvLoadPdfjs=async()=>pdf;promoImportFileArrayBuffer=async()=>[];promoImportAiRead=async()=>fakeAI()");
  await c.run("promoImportStart([{name:'sheet.pdf',type:'application/pdf',size:1200}])");
  return c;
}

test('a printed conflict is shown once, separately from verified products, until explicit choice and approval', async () => {
  const c = await read();
  assert.equal(c.run('promoImport.stage'),'summary');
  assert.equal(c.run('promoImport.sheet.choices.length'),1);
  assert.doesNotMatch(preview(c), /שורה לא נקראה|החשבון לא נסגר/);
  for (const text of ['לפי אחוז ההנחה','לפי מחיר המבצע','7.94','7.50','15%','10%','דלג על המוצר']) assert.ok(preview(c).includes(text));
  assert.match(preview(c), /data-role="promo-import-create"[^>]* disabled/);
  assert.deepEqual(groups(c).map(g=>g.productIds),[['peer']]);
  await c.run('promoImportCreateAll()');
  choose(c,'pct');
  assert.deepEqual(groups(c).map(g=>[g.discountPct,g.productIds]),[[10,['peer','oat']]]);
  assert.equal(groups(c)[0].products[1].promoPrice,7.94);
  assert.equal(c.writes.length,0);
  await c.run('promoImportCreateAll()');
  assert.equal(c.writes.length,1);
  const w=c.writes[0].data;
  assert.deepEqual([w.pct,w.productIds,w.start,w.end,w.minQty,w.type],[10,['peer','oat'],dates.start,dates.end,1,'receipt']);
});

test('price recovers 15% and can be changed before approval without duplicating a row',async()=>{
  const c=await read();
  for(const key of ['price','pct','skip','price','price']) choose(c,key);
  assert.deepEqual(groups(c).map(g=>[g.discountPct,g.productIds]),[[15,['oat']],[10,['peer']]]);
  assert.equal(c.writes.length,0);
  await c.run('promoImportCreateAll()');
  assert.equal(c.writes.length,2);
  const promo = c.writes.find(w=>w.data.productIds.includes('oat')).data;
  assert.equal(promo.pct,15);
  c.context.promoFixture=promo;
  assert.equal(c.run("promos=[promoFixture]; receiptList=[{productId:'oat',qty:8}];effectiveLineTotal(products[1],8,'2027-01-02')"),59.98);
  assert.equal(c.run("products[1].price"),8.82);
});

test('skip or cancel leaves the product out, never writing before approval',async()=>{
  const c=await read();
  choose(c,'pct');choose(c,'skip');
  await c.run('promoImportCreateAll()');
  assert.deepEqual(c.writes.map(w=>w.data.productIds),[['peer']]);
  const b=await read();
  choose(b,'price');b.click('promo-import-close');
  assert.equal(b.writes.length,0);assert.equal(b.run('promoImport'),null);
});

test('a single discrepant row survives an omitted, corrected or failed second read',async()=>{
  for (const ai of [()=>[],rs=>[{...rs[0],discountPct:15}],()=>{throw Error('offline')}]) {
    const c=await read({rows:[conflict],ai});
    assert.equal(c.run('promoImport.stage'),'summary');
    assert.deepEqual(groups(c),[]);
    choose(c,'pct');
    assert.equal(groups(c)[0].discountPct,10);
    assert.equal(c.writes.length,0);
  }
});

test('date, minimum and unrelated exclusions survive recomputing the groups',async()=>{
  const c=await read({ai:rs=>[rs[0],{...rs[1],noteKind:'minUnits',noteMinUnits:3,noteText:'3 יחידות'}]});
  c.click('promo-import-group-toggle','0');
  choose(c,'price');choose(c,'pct');
  await c.run('promoImportCreateAll()');
  assert.deepEqual(c.writes.map(w=>[w.data.productIds,w.data.minQty]),[[['oat'],3]]);
  const d=await read({rows:[conflict],ai:rs=>[{...rs[0],noteKind:'startDate',noteStartDate:'2027-01-10'}]});
  choose(d,'price');await d.run('promoImportCreateAll()');
  assert.equal(d.writes[0].data.start,'2027-01-10');
});

test('an earlier import links just the missing product, idempotently',async()=>{
  const basket={...dates,id:'basket',name:'משקה 10% · ₪8.82',pct:10,minQty:1,type:'receipt',productIds:['peer']};
  const c=await read({promos:[basket]});
  choose(c,'pct');
  assert.match(preview(c),/הוספה למבצע קיים/);
  await c.run('promoImportCreateAll()');
  assert.deepEqual(c.writes.map(w=>[w.op,w.path.at(-1),w.productId]),[['promo-add-product','basket','oat']]);
  const d=await read({promos:[{...basket,productIds:['peer','oat']}]});
  choose(d,'pct');await d.run('promoImportCreateAll()');
  assert.equal(d.writes.length,0);
});

test('two conflicts need independent decisions and cannot silently change the catalog',async()=>{
  const c=await read({rows:[{...ok,promoPrice:7.5},conflict]});
  choose(c,'skip',0);await c.run('promoImportCreateAll()');
  assert.equal(c.writes.length,0);
  choose(c,'price',1);c.run('products[1].price=9.95');await c.run('promoImportCreateAll()');
  assert.equal(c.writes.length,0);
  assert.match(c.toasts.at(-1),/השתנו/);
});

test('a non-integer rate must reproduce the printed price and invalid data stay blocked',async()=>{
  const c=await read({rows:[{...conflict,promoPrice:7.55}]});
  choose(c,'price');assert.equal(groups(c)[0].discountPct,14.4);
  for(const data of [{promoPrice:0},{promoPrice:9},{discountPct:0},{discountPct:100}]) {
    const d=await read({rows:[ok,{...conflict,...data}]});
    assert.doesNotMatch(preview(d), /data-role="promo-import-choice"/);
    assert.deepEqual(groups(d).map(g=>g.productIds),[['peer']]);
  }
});

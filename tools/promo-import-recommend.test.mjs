import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const codes = ['7290000000008','7290000000015','7290000000022','7290000000039','7290000000046','7290000000053','7290000000060'];
function setup(count = 2, peerPct = 10) {
  const products = codes.slice(0, count + 1).map((barcode, i) => ({id:'p'+i, barcode, price:8.82, name:'משקה '+i}));
  const c = runtime('tnuva', {data:{products,promos:[],items:[]}});
  c.context.sheetRows = products.map((p,i) => ({
    bc:p.barcode, name:p.name, colors:['green'], sourceLine:i+22, rowKey:'line:'+(i+22),
    list:p.price, gp:p.price, minUnits:1, effStart:'2027-01-01', effEnd:'2027-01-31',
    pct:i === count ? 10 : peerPct, promo:i === count || peerPct === 15 ? 7.50 : 7.94,
    needsChoice:i === count
  }));
  c.run(`currentView='promos';
    const sheet={validFrom:'2027-01-01',validTo:'2027-01-31',rows:sheetRows,groups:[]};
    promoImport={stage:'summary',sheet,missing:[],unresolved:[]};
    promoImportPrepareChoices(sheet);`);
  return c;
}
const hint = c => c.run('promoImportChoicesHtml(promoImport)').match(/<div data-promo-recommendation="(pct|price)"[^>]*>(.*?)<\/div>/);

test('six matching products suggest 7.94 without selecting, saving or overriding a different decision', async () => {
  const c = setup(6);
  assert.equal(hint(c)[1], 'pct');
  assert.match(hint(c)[2], /7\.94.*6 מוצרים/);
  assert.doesNotMatch(c.run('promoImportChoicesHtml(promoImport)'),/aria-pressed="true"/);
  assert.equal(c.run('sheet.groups.some(g=>g.productIds.includes("p6"))'),false);
  assert.equal(c.writes.length,0);
  c.click('promo-import-choice','0',{choice:'price'});
  assert.equal(hint(c)[1],'pct');
  assert.equal(c.writes.length,0);
  await c.run('promoImportCreateAll()');
  assert.equal(c.writes.find(w=>w.data.productIds.includes('p6')).data.pct,15);
});

test('the price option is recommended when it alone agrees with the group, even with peers on both sides', () => {
  const c = setup(2,15);
  c.run('sheet.rows.splice(1,0,sheet.rows.pop()); sheet.rows.forEach((r,i)=>r.sourceLine=i+22)');
  assert.equal(hint(c)[1], 'price');
  assert.match(hint(c)[2],/7\.50.*2 מוצרים/);
});

test('one product, duplicates, mixed discounts and another manually resolved row cannot establish agreement', () => {
  assert.equal(hint(setup(1)),null);
  const c = setup();
  for (const patch of [
    {productId:'p1',bc:codes[1]}, {pct:15,promo:7.5}, {promo:7.93},
    {needsChoice:true,choice:'pct'}, {skipped:true}, {list:8.83}, {gp:8.83}
  ]) {
    c.context.patch = patch;
    c.run('sheet.rows[0]={...sheetRows[1],sourceLine:22,productId:"p0",bc:"7290000000008",...patch}');
    assert.equal(hint(c),null,JSON.stringify(patch));
  }
});

test('recommendations never cross a different band, separator, date, minimum, or outdated catalog', () => {
  const c = setup(3);
  for (const patch of [
    {colors:['other']}, {sourceLine:30}, {effStart:'2027-01-10'}, {effEnd:'2027-01-12'}, {minUnits:3}
  ]) {
    c.context.patch = patch;
    c.run('sheet.rows[2]={...sheetRows[1],sourceLine:24,productId:"p2",bc:"7290000000022",...patch}');
    assert.equal(hint(c),null,JSON.stringify(patch));
  }
  c.run('sheet.rows[2].minUnits=1');
  assert.equal(hint(c)[1],'pct');
  c.run('products[0].price=8.9');
  assert.equal(hint(c),null);
  c.run('products[0].price=8.82; products[3].price=9');
  assert.equal(hint(c),null);
});

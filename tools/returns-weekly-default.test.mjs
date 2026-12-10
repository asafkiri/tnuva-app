// גרסה 176: מסך החזרות נפתח תמיד על "חזרה שבועית". "ארגזים יומיים" רק בלחיצה,
// ויציאה וכניסה מחזירות לשבועית. כפתור השבועית קצת גדול יותר.
//
// הרצה: node --test tools/returns-weekly-default.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const json = (c, e) => JSON.parse(c.run('JSON.stringify(' + e + ')'));
function setup(storage) {
  const c = runtime('tnuva', { storage, data: { products: [], promos: [], items: [] } });
  c.run(`returnsSlots.weekly = returnsList = [{ productId: 'w1', name: 'יופלה', barcode: '1', qty: 2 }];
    returnsSlots.daily = [{ productId: 'd1', name: 'ארגז', barcode: '2', qty: 5 }]; returnsSlot = 'weekly';
    setView('home'); setView('returns');`);
  return c;
}

test('entering the returns screen opens the weekly tab', () => {
  const c = setup();
  assert.equal(c.run('returnsSlot'), 'weekly');
  c.click('ret-slot', null, { slot: 'daily' });
  assert.equal(c.run('returnsSlot'), 'daily');
  assert.deepEqual(json(c, 'returnsList.map(i => [i.productId, i.qty])'), [['d1', 5]]);
  // יוצאים ונכנסים — שוב שבועית, והרשימות לא השתנו
  c.run("setView('home'); setView('returns')");
  assert.equal(c.run('returnsSlot'), 'weekly');
  assert.deepEqual(json(c, 'returnsList.map(i => [i.productId, i.qty])'), [['w1', 2]]);
  assert.deepEqual(json(c, 'returnsSlots.daily.map(i => [i.productId, i.qty])'), [['d1', 5]]);
});

test('coming back from photographing the driver\'s paper keeps the tab', () => {
  const c = setup();
  c.click('ret-slot', null, { slot: 'daily' });
  c.run("setView('returnsPaper'); setView('returns')");
  assert.equal(c.run('returnsSlot'), 'daily');
});

test('the daily tab is not remembered after reopening the app', () => {
  const storage = new Map();
  const a = setup(storage);
  a.click('ret-slot', null, { slot: 'daily' });
  const b = runtime('tnuva', { storage, data: { products: [], promos: [], items: [] } });
  assert.equal(b.run('returnsSlot'), 'weekly');
});

test('the weekly button is a bit bigger than the daily one', () => {
  const c = setup();
  const html = c.run("$('app').innerHTML");
  const btn = slot => html.match(new RegExp('<button data-role="ret-slot" data-slot="' + slot + '" class="([^"]+)"'))[1];
  assert.match(btn('weekly'), /flex-\[1\.4\].*text-base/);
  assert.match(btn('daily'), /flex-1 .*text-sm/);
});

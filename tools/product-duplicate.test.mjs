import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, runtime } from './receipt-scan-harness.mjs';

const hidden = (c, id) => c.node(id).classList.contains('hidden');
const snapshot = (c, expr) => JSON.parse(c.run(`JSON.stringify(${expr})`));
const row = 'aiScanResponse.scan.documents[0].rows[0]';

function editor(price = 5, code = null) {
  const data = fixture('tnuva');
  data.products[0].price = price;
  data.paper.scan.documents[0].rows = [{
    section: 'items', lineNumber: 1, sourcePage: 1, code, description: 'חלב מחלבה',
    quantity: 10, unitPriceExVat: 5, lineTotalExVat: 50, promoStar: false, confidence: .8
  }];
  const c = runtime('tnuva', { data });
  // HTMLInputElement.value converts numeric prices to strings.
  for (const id of ['prod_price', 'prod_posPrice', 'prod_boxSize', 'prod_deposit']) {
    let value = '';
    Object.defineProperty(c.node(id), 'value', { get: () => value, set: x => { value = String(x ?? ''); } });
  }
  // The harness only implements the one-argument form of DOMTokenList.toggle.
  for (const id of ['prod_duplicate', 'prod_useExisting']) {
    const classes = c.node(id).classList;
    classes.toggle = (name, force = !classes.contains(name)) => {
      if (force) classes.add(name); else classes.remove(name);
      return force;
    };
  }
  c.run(`scanPurpose = 'receiving'; refreshScanHost = () => {};
    closeScanner = () => {}; scanBeep = () => {}; buzz = () => {};`);
  return c;
}

async function duplicateFromRow(price) {
  const c = editor(price);
  await c.scan();
  assert.equal(c.run('receiptRowActions().unidentified.length'), 1);
  assert.equal(c.run('receiptOpenRowNewProduct(0, 0)'), true);
  c.run("scanPurpose = 'prodbarcode'; onScanned(products[0].barcode)");
  assert.equal(hidden(c, 'prod_duplicate'), false);
  assert.equal(c.node('prod_save').disabled, true);
  return c;
}

test('typing a duplicate keeps the name visible until corrected and never blocks the original product', async () => {
  const c = editor();
  c.run("currentView = 'prices'; openProdModal(null, false, '')");
  const input = c.node('prod_barcode');
  input.value = c.run('products[0].barcode');
  c.events.get('prod_barcode:input')({ target: input });
  await new Promise(resolve => setImmediate(resolve)); // let the harness expire temporary notices
  assert.equal(hidden(c, 'prod_duplicate'), false);
  assert.equal(c.node('prod_duplicateName').textContent, c.run('products[0].name'));
  assert.equal(c.node('prod_save').disabled, true);
  assert.equal(c.node('prod_again').disabled, true);
  input.value = '7291111111111';
  c.events.get('prod_barcode:input')({ target: input });
  assert.equal(hidden(c, 'prod_duplicate'), true);
  assert.equal(c.node('prod_save').disabled, false);
  assert.equal(c.node('prod_again').disabled, false);
  c.run('hideProdModal(); openProdModal(products[0], false)');
  assert.equal(hidden(c, 'prod_duplicate'), true);
  assert.equal(c.node('prod_save').disabled, false);
});

test('the catalog shortcut opens the existing product without saving the new form', () => {
  const c = editor();
  c.run("currentView = 'prices'; openProdModal(null, false, products[0].barcode)");
  c.events.get('prod_useExisting:click')({ target: c.node('prod_useExisting') });
  assert.equal(c.run('priceEditId'), 'milk');
  assert.equal(c.node('prod_name').value, c.run('products[0].name'));
  assert.equal(hidden(c, 'prod_duplicate'), true);
  assert.equal(c.node('prod_save').disabled, false);
  assert.deepEqual(c.writes, []);
});

test('one tap after a scan resolves the paper identity only, preserving any price discrepancy', async () => {
  for (const price of [5, 3]) {
    const c = await duplicateFromRow(price);
    const before = snapshot(c, '[products, receiptList, aiScanResponse.scan.documents[0].__tnuvaPaper]');
    c.node('prod_price').value = '9.99';
    c.events.get('prod_useExisting:click')({ target: c.node('prod_useExisting') });
    const mapped = snapshot(c, row);
    assert.equal(mapped.__tnuvaProductId, 'milk');
    assert.equal(mapped.barcodeUserConfirmedFromMethod, 'picked_from_catalog');
    assert.equal(c.run('receiptRowActions().unidentified.length'), 0);
    assert.equal(c.run('receiptRowActions().priced.length'), price === 5 ? 0 : 1);
    assert.equal(hidden(c, 'prodModal'), true);
    assert.equal(c.run('tnuvaRowProductContext'), null);
    assert.deepEqual(snapshot(c, '[products, receiptList, aiScanResponse.scan.documents[0].__tnuvaPaper]'), before);
    assert.deepEqual(c.writes, []);
  }
});

test('a stale or ambiguous suggestion cannot change the paper row', async () => {
  for (const change of [
    `${row}.quantity = 7`,
    "products.push({ ...products[0], id: 'second' })",
    "document.getElementById('prod_barcode').value = products[1].barcode",
    'hideProdModal()'
  ]) {
    const c = await duplicateFromRow();
    c.run(change);
    const before = snapshot(c, row);
    c.run('useExistingBarcodeProduct()');
    assert.deepEqual(snapshot(c, row), before, change);
    assert.deepEqual(c.writes, []);
  }
});

test('a different paper code is visible before choosing, and only the requested line is resolved', async () => {
  const c = editor(5, '9999933');
  await c.scan();
  c.run('receiptOpenRowNewProduct(0, 0)');
  c.node('prod_barcode').value = c.run('products[0].barcode');
  c.events.get('prod_barcode:input')();
  assert.match(c.node('prod_duplicateHint').textContent, /9999933/);
  assert.match(c.node('prod_useExisting').textContent, /שייך לשורה 1/);
  assert.equal(c.run('receiptRowActions().unidentified.length'), 1);
  c.events.get('prod_useExisting:click')();
  assert.equal(c.run('receiptRowActions().unidentified.length'), 0);
  assert.deepEqual(c.writes, []);
});

test('a cloud-only duplicate blocks saving until its catalog entry arrives', async () => {
  const c = editor();
  c.run(`currentView='prices'; pricingCatsLoaded=true; openProdModal(null, false, '7290000000022');
    $('prod_name').value='בדיקה'; $('prod_price').value='3';
    const remote = {id:'barcode_7290000000022',barcode:'7290000000022',name:'מוצר מרחוק',price:4};
    findCloudProductByBarcode = async (code, except) => remote.id !== except ? remote : null;`);
  await c.run('saveProd(false)');
  assert.equal(c.node('prod_save').disabled, true);
  assert.equal(c.node('prod_duplicateName').textContent, 'מוצר מרחוק');
  assert.equal(hidden(c, 'prod_useExisting'), true);
  c.run('products.push(remote); syncProductBarcodeDuplicate(false)');
  assert.equal(hidden(c, 'prod_useExisting'), false);
  c.events.get('prod_useExisting:click')();
  assert.equal(c.run('priceEditId'), 'barcode_7290000000022');
  assert.deepEqual(c.writes, []);
});

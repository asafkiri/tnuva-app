import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeCloud, runtime } from './receipt-scan-harness.mjs';

// Same id in the two collections. A date correction must target just one document.
const id = 'date-test';
const path = kind => 'artifacts/tnuva-app-classic/public/data/' + kind + '/' + id;
const role = { receipts: 'rc-edit-date', returns: 'ret-edit-date' };
const line = { productId: 'milk', name: 'חלב בדיקה', qty: 2, unitPrice: 5, lineTotal: 10 };
const common = {
  timestamp: Date.UTC(2026, 8, 21, 12), date: '2026-09-21', vatPct: 18,
  items: [line], totalExVat: 10, totalIncVat: 11.8
};

function setup() {
  const cloud = fakeCloud();
  const c = runtime('tnuva', { cloud });
  const audit = [];
  c.context.setDoc = async (ref, data) => { audit.push({ path: ref.path, data }); };
  const receipt = { ...common, docDate: '2026-09-20', noteTotalInc: 10, status: 'ok', count: 1 };
  const ret = { ...common, docDate: '2026-09-19', credited: true, creditNoteTotal: 10, creditStatus: 'ok' };
  cloud.put(path('receipts'), receipt);
  cloud.put(path('returns'), ret);
  c.context.savedReceipt = { id, ...structuredClone(receipt) };
  c.context.savedReturn = { id, ...structuredClone(ret) };
  c.run(`receipts = [savedReceipt]; returns = [savedReturn];
    receiptHistoryFilter = 'all'; currentView = 'receiptsHistory'; renderReceiptsHistory();`);
  const closed = () => c.node('historyDateModal').classList.contains('hidden');
  const open = kind => {
    assert.ok(c.node('app').innerHTML.includes('data-role="' + role[kind] + '"'), kind);
    c.click(role[kind], id);
    assert.equal(closed(), false);
    assert.equal(c.node('historyDateInput').value, c.run(`${kind}[0].docDate || ${kind}[0].date`));
  };
  const save = async date => {
    c.node('historyDateInput').value = date;
    await c.events.get('historyDateSave:click')();
  };
  return { c, cloud, receipt, ret, open, save, closed, audit };
}

test('receipts and returns have the same single date button between edit and delete', () => {
  const { c } = setup();
  for (const credited of [true, false]) {
    c.run(`returns[0].credited = ${credited}; renderReceiptsHistory()`);
    const buttons = [...c.node('app').innerHTML.matchAll(/<button\b[^>]*data-role="([^"]+)"[^>]*>.*?<\/button>/gs)];
    const roles = buttons.map(m => m[1]);
    const dateButton = (before, action, after) => {
      assert.equal(roles.filter(role => role === action).length, 1);
      const index = roles.indexOf(action);
      assert.deepEqual(roles.slice(index - 1, index + 2), [before, action, after]);
      return buttons[index][0].replace(action, 'edit-date');
    };
    const receipt = dateButton('rc-fix-open', 'rc-edit-date', 'del-receipt');
    const ret = dateButton('ret-edit-items', 'ret-edit-date', 'ret-delete');
    assert.equal(receipt, ret);
    assert.match(receipt, /ערוך תאריך תעודה/);
  }
});

test('a double tap submits a single date change', async () => {
  const { cloud, open, save, audit } = setup();
  open('receipts');
  const before = cloud.transactions;
  await Promise.all([save('2026-09-09'), save('2026-09-09')]);
  assert.equal(cloud.transactions - before, 1);
  assert.equal(cloud.get(path('receipts')).docDate, '2026-09-09');
  assert.equal(audit.length, 1);
  assert.match(audit[0].path, /\/actionLog\//);
  assert.equal(audit[0].data.meta.from, '2026-09-20');
  assert.equal(audit[0].data.meta.to, '2026-09-09');
});

test('changing a receipt then a credited return reorders history and moves the report amounts', async () => {
  const { c, cloud, receipt, ret, open, save, closed } = setup();
  const order = () => [...c.node('app').innerHTML.matchAll(/data-role="(rc|ret)-edit-date"/g)].map(m => m[1]);
  const totals = date => {
    const { recEx, retEx } = c.run(`receiptRangeData('${date}', '${date}')`);
    return [recEx, retEx];
  };
  assert.deepEqual(order(), ['rc', 'ret']);
  open('receipts');
  await save('2026-08-31');
  assert.equal(closed(), true);
  assert.deepEqual(cloud.get(path('receipts')), { ...receipt, docDate: '2026-08-31' });
  assert.deepEqual(cloud.get(path('returns')), ret);
  assert.deepEqual(order(), ['ret', 'rc']);
  assert.deepEqual(totals(receipt.docDate), [0, 0]);
  assert.deepEqual(totals('2026-08-31'), [10, 0]);

  open('returns');
  await save('2026-08-30');
  assert.equal(closed(), true);
  assert.deepEqual(cloud.get(path('returns')), { ...ret, docDate: '2026-08-30' });
  assert.deepEqual(cloud.get(path('receipts')), { ...receipt, docDate: '2026-08-31' });
  assert.deepEqual(order(), ['rc', 'ret']);
  assert.deepEqual(totals(ret.docDate), [0, 0]);
  assert.deepEqual(totals('2026-08-30'), [0, 10]);
});

test('cancel, invalid dates and unchanged dates never write a document', async () => {
  for (const kind of Object.keys(role)) {
    const { c, cloud, open, save, closed } = setup();
    const original = cloud.get(path(kind));
    const version = cloud._version(path(kind));
    open(kind);
    c.node('historyDateInput').value = '2026-08-01';
    c.events.get('historyDateCancel:click')();
    assert.equal(closed(), true);
    open(kind);
    for (const value of ['', '31/08/2026', '2026-02-29', '2026-09-31']) {
      await save(value);
      assert.equal(closed(), false, value);
      assert.ok(c.node('historyDateError').textContent, value);
      assert.equal(c.run(kind + '[0].docDate'), original.docDate);
    }
    await save(original.docDate);
    assert.equal(closed(), true);
    assert.equal(cloud._version(path(kind)), version);
    assert.deepEqual(cloud.get(path(kind)), original);
  }
});

test('a concurrent correction, replacement, deletion or failed write does not apply the chosen date', async () => {
  for (const kind of Object.keys(role)) {
    for (const failure of ['changed', 'replaced', 'deleted', 'offline']) {
      const { c, cloud, open, save, audit } = setup();
      const key = path(kind);
      open(kind);
      if (failure === 'changed') cloud.put(key, { ...cloud.get(key), docDate: '2026-08-21' });
      if (failure === 'replaced') cloud.put(key, { ...cloud.get(key), timestamp: common.timestamp + 1 });
      if (failure === 'deleted') cloud.documents.delete(key);
      if (failure === 'offline') c.context.networkFailure = true;
      const before = cloud.get(key);
      await save('2026-08-22');
      assert.deepEqual(cloud.get(key), before, kind + ' ' + failure);
      assert.notEqual(c.run(kind + '[0]?.docDate'), '2026-08-22');
      assert.ok(c.node('historyDateError').textContent, failure);
      assert.equal(audit.length, 0);
    }
  }
});

test('changing only the date preserves unrelated changes from another device', async () => {
  const { cloud, open, save, receipt } = setup();
  open('receipts');
  const latest = { ...receipt, note: 'הערה מהטלפון השני' };
  cloud.put(path('receipts'), latest);
  await save('2026-08-31');
  assert.deepEqual(cloud.get(path('receipts')), { ...latest, docDate: '2026-08-31' });
});

test('an older return with no paper date starts with the entry date and retains the original timestamp', async () => {
  const { c, cloud, ret, open, save } = setup();
  delete ret.docDate;
  cloud.put(path('returns'), ret);
  c.run('delete returns[0].docDate; renderReceiptsHistory()');
  open('returns');
  await save('2026-09-18');
  assert.deepEqual(cloud.get(path('returns')), { ...ret, docDate: '2026-09-18' });
});

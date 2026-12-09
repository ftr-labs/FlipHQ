import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrateItem, migrateItems, nextStatus, newItem, toCsv } from '../utils/items.js';
import { itemProfit } from '../utils/money.js';

test('v1 Found item keeps its data and gains the new fields', () => {
  const m = migrateItem({ id: '1700000000000', name: 'Lamp', status: 'Found', fixCost: 12, acquisitionCost: 5, loggedAt: '2025-01-01T00:00:00Z' });
  assert.equal(m.status, 'found');
  assert.equal(m.schema, 2);
  assert.equal(m.fixCostEst, 12);
  assert.equal(m.fixSpent, undefined);
  assert.equal(m.fixCost, 12, 'old field kept');
});

test('v1 Fixed item becomes ready with the repair counted as spent', () => {
  const m = migrateItem({ id: '1', name: 'Phone', status: 'Fixed', fixCost: 40 });
  assert.equal(m.status, 'ready');
  assert.equal(m.fixSpent, 40);
  assert.equal(m.plan, 'fix');
});

test('v1 Flipped item becomes sold and keeps its old profit (no invented fees)', () => {
  const old = { id: '1', name: 'Chair', status: 'Flipped', sellPrice: 80, acquisitionCost: 10, fixCost: 0 };
  const m = migrateItem(old);
  assert.equal(m.status, 'sold');
  assert.equal(m.soldPrice, 80);
  assert.equal(itemProfit(m).profit, 70);
});

test('v1 Flipped with no sale price stays sold with unknown profit, not a loss or an estimate', () => {
  const m = migrateItem({ id: '1', name: 'Chair', status: 'Flipped', acquisitionCost: 10, fixCost: 5 });
  assert.equal(m.status, 'sold');
  const p = itemProfit(m);
  assert.equal(p.unknown, true);
  assert.equal(p.actual, true);
});

test('migration is idempotent and drops junk', () => {
  const once = migrateItem({ id: '1', name: 'A', status: 'Fixed', fixCost: 3 });
  assert.deepEqual(migrateItem(once), once);
  assert.equal(migrateItems([null, 'x', { id: 2 }]).length, 1);
  assert.equal(migrateItems(undefined).length, 0);
});

test('status order', () => {
  assert.equal(nextStatus('found'), 'ready');
  assert.equal(nextStatus('listed'), 'sold');
  assert.equal(nextStatus('sold'), null);
});

test('new items get unique ids', () => {
  const a = newItem({ name: 'A' });
  const b = newItem({ name: 'B' });
  assert.notEqual(a.id, b.id);
  assert.equal(a.status, 'found');
});

test('csv escapes commas and quotes', () => {
  const csv = toCsv([{ name: 'Lamp, "brass"', status: 'sold', soldPrice: 20, acquisitionCost: 5, feesPaid: 0, shippingPaid: 0 }], itemProfit);
  const [header, row] = csv.split('\n');
  assert.ok(header.startsWith('Name,Status'));
  assert.ok(row.startsWith('"Lamp, ""brass""",Sold'));
  assert.ok(row.includes(',15,actual,'));
});


test('CSV neutralises cells that would run as spreadsheet formulas', () => {
  const csv = toCsv([{ name: '=HYPERLINK("x")', status: 'found', acquisitionCost: 5 }], itemProfit);
  assert.ok(csv.split('\n')[1].startsWith('"\'=HYPERLINK'));
});

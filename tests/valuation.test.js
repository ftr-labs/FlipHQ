import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateValuation, calculateGenericValuation, valuationForItem } from '../utils/valuation.js';
import { basePrices, averageFixCosts } from '../constants/valuationMetadata.js';

test('working item has no repair path', () => {
  const v = calculateValuation({ category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'None of the above' });
  assert.equal(v.asIsValue, basePrices.phone);
  assert.equal(v.fixedValue, null);
  assert.equal(v.fixCost, 0);
  assert.equal(v.confidence, 'low');
});

test('broken item: as-is below fixed, repair cost scales with damage', () => {
  const v = calculateValuation({ category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'Cracked Screen' });
  assert.equal(v.fixedValue, 180);
  assert.equal(v.asIsValue, 72);
  // multiplier 0.4 -> severity (0.6/0.5)^1.5 = 1.3145
  assert.equal(v.fixCost, Math.round(averageFixCosts.phone * Math.pow(1.2, 1.5)));
});

test('eBay comps move a manual estimate', () => {
  const table = calculateValuation({ category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'None of the above' });
  const withComps = calculateValuation({
    category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'None of the above',
    marketPrice: 500, marketSampleSize: 12,
  });
  assert.ok(withComps.asIsValue > table.asIsValue + 150);
  assert.equal(withComps.usedMarketData, true);
  assert.equal(withComps.confidence, 'high');
});

test('too few comps are ignored', () => {
  const v = calculateValuation({ category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'None of the above', marketPrice: 500, marketSampleSize: 2 });
  assert.equal(v.usedMarketData, false);
  assert.equal(v.asIsValue, 180);
});

test('collectibles without comps need a specialist, with comps they price', () => {
  const sub = Object.keys(basePrices).find((k) => k === 'tradingCard') ?? 'coin';
  const none = calculateValuation({ category: 'collectibles', subcategory: sub, type: 'modern', condition: 'None of the above' });
  assert.equal(none.needsSpecialist, true);
  const comps = calculateValuation({ category: 'collectibles', subcategory: sub, type: 'modern', condition: 'None of the above', marketPrice: 40, marketSampleSize: 8 });
  assert.equal(comps.needsSpecialist, false);
});

test('generic valuation from comps and condition tier', () => {
  const good = calculateGenericValuation({ condition: 'Good', marketPrice: 100, marketSampleSize: 10 });
  assert.equal(good.asIsValue, 82);
  assert.equal(good.fixedValue, null);
  const fair = calculateGenericValuation({ condition: 'Fair', marketPrice: 100, marketSampleSize: 10 });
  assert.equal(fair.asIsValue, 62);
  const none = calculateGenericValuation({ condition: 'Good', marketPrice: 100, marketSampleSize: 1 });
  assert.equal(none.insufficientData, true);
});

test('user price overrides the chosen path only', () => {
  const item = { category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'Cracked Screen' };
  const asIs = valuationForItem({ ...item, userPrice: 90 });
  assert.equal(asIs.asIsValue, 90);
  assert.equal(asIs.fixedValue, 180);
  const fixed = valuationForItem({ ...item, userPrice: 220, plan: 'fix' });
  assert.equal(fixed.fixedValue, 220);
  assert.equal(fixed.asIsValue, 72);
  assert.equal(fixed.confidence, 'yours');
});

test('generic item with no comps becomes priceable once the user sets a price', () => {
  const v = valuationForItem({ isGeneric: true, condition: 'Good', userPrice: 45 });
  assert.equal(v.insufficientData, false);
  assert.equal(v.asIsValue, 45);
});

test('a saved user price keeps its meaning when the plan changes', () => {
  const item = { category: 'electronics', subcategory: 'phone', type: 'modern', condition: 'Cracked Screen', userPrice: 90, userPriceFor: 'asIs' };
  const v = valuationForItem({ ...item, plan: 'fix' });
  assert.equal(v.asIsValue, 90);
  assert.equal(v.fixedValue, 180);
});

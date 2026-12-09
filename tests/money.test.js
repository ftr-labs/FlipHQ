import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  platformFee,
  defaultShipping,
  netProceeds,
  evaluateDeal,
  itemProfit,
  dealForItem,
  summarize,
  parseMoney,
  formatMoney,
  suggestPlatform,
  typedSaleCosts,
  sellingPath,
} from '../utils/money.js';

test('platform fees', () => {
  assert.equal(platformFee('ebay', 100), 14);
  assert.equal(platformFee('ebay', 10), 1.66);
  assert.equal(platformFee('facebook', 500), 0);
  assert.equal(platformFee('poshmark', 10), 2.95);
  assert.equal(platformFee('poshmark', 50), 10);
  assert.equal(platformFee('mercari', 40), 4);
  assert.equal(platformFee('depop', 100), 3.75);
  assert.equal(platformFee('ebay', 0), 0);
  assert.equal(platformFee('unknown', 100), 14, 'unknown platform falls back to eBay');
});

test('shipping is only charged where the seller pays it', () => {
  assert.equal(defaultShipping('facebook', 'electronics'), 0);
  assert.equal(defaultShipping('poshmark', 'clothing'), 0);
  assert.equal(defaultShipping('ebay', 'clothing'), 8);
  assert.equal(defaultShipping('ebay', undefined), 12);
});

test('net proceeds subtract fee and shipping', () => {
  assert.equal(netProceeds(100, 'ebay', 10), 76);
  assert.equal(netProceeds(100, 'facebook', 0), 100);
});

test('as-is item: profit after fees, shipping and cost', () => {
  const deal = evaluateDeal({
    valuation: { asIsValue: 100, fixedValue: null, fixCost: 0, spread: 0.1 },
    cost: 20,
    platform: 'ebay',
    shipping: 10,
  });
  assert.equal(deal.path, 'asIs');
  assert.equal(deal.fixed, null);
  assert.equal(deal.profit, 56);
  assert.equal(deal.clears, 76);
  // target = max(10, 40% of 76 = 30.4) -> max buy floor(76 - 30.4) = 45
  assert.equal(deal.maxBuy, 45);
  assert.equal(deal.verdict, 'buy');
});

test('verdict turns thin, then pass, as the price rises', () => {
  const valuation = { asIsValue: 100, fixedValue: null, fixCost: 0, spread: 0.1 };
  const at = (cost) => evaluateDeal({ valuation, cost, platform: 'facebook', shipping: 0 }).verdict;
  assert.equal(at(60), 'buy');
  assert.equal(at(61), 'thin');
  assert.equal(at(99), 'thin');
  assert.equal(at(100), 'pass');
});

test('a tiny item is a pass whatever it costs', () => {
  const deal = evaluateDeal({ valuation: { asIsValue: 8, fixedValue: null, fixCost: 0 }, cost: 0, platform: 'facebook' });
  assert.equal(deal.maxBuy, 0);
  assert.equal(deal.verdict, 'pass');
});

test('no value means unknown, not a loss verdict', () => {
  const deal = evaluateDeal({ valuation: { asIsValue: 0, fixedValue: null, fixCost: 0 }, cost: 5 });
  assert.equal(deal.verdict, 'unknown');
});

test('repair is recommended only when it clearly pays', () => {
  const worth = evaluateDeal({
    valuation: { asIsValue: 40, fixedValue: 180, fixCost: 40, spread: 0.1 },
    cost: 20, platform: 'facebook', shipping: 0,
  });
  assert.equal(worth.fixRecommended, true);
  assert.equal(worth.path, 'fix');
  assert.equal(worth.profit, 120);
  assert.equal(worth.asIs.profit, 20);

  const notWorth = evaluateDeal({
    valuation: { asIsValue: 90, fixedValue: 120, fixCost: 25, spread: 0.1 },
    cost: 20, platform: 'facebook', shipping: 0,
  });
  // fix gains 5 which is under max(10, 12.5)
  assert.equal(notWorth.fixRecommended, false);
  assert.equal(notWorth.path, 'asIs');
});

test('the user can force a plan', () => {
  const valuation = { asIsValue: 90, fixedValue: 120, fixCost: 25, spread: 0.1 };
  assert.equal(evaluateDeal({ valuation, plan: 'fix', platform: 'facebook' }).path, 'fix');
  assert.equal(evaluateDeal({ valuation: { ...valuation, fixedValue: null }, plan: 'fix', platform: 'facebook' }).path, 'asIs');
});

test('profit range brackets the estimate', () => {
  const deal = evaluateDeal({ valuation: { asIsValue: 100, fixedValue: null, fixCost: 0, spread: 0.2 }, cost: 10, platform: 'facebook' });
  assert.equal(deal.lowProfit, 70);
  assert.equal(deal.highProfit, 110);
});

test('sold item profit uses what actually happened', () => {
  const p = itemProfit({ status: 'sold', soldPrice: 100, platform: 'ebay', shippingPaid: 9, acquisitionCost: 15, fixSpent: 5 });
  assert.equal(p.actual, true);
  assert.equal(p.fees, 14);
  assert.equal(p.profit, 57);

  const withFees = itemProfit({ status: 'sold', soldPrice: 100, feesPaid: 3, shippingPaid: 0, acquisitionCost: 15 });
  assert.equal(withFees.profit, 82);
});

test('sold item without a platform is fee free', () => {
  const p = itemProfit({ status: 'sold', soldPrice: 50, acquisitionCost: 10 });
  assert.equal(p.profit, 40);
});

test('sold item never counts the estimated repair on an as-is plan', () => {
  const p = itemProfit({ status: 'sold', soldPrice: 50, acquisitionCost: 10, fixCostEst: 30, plan: 'asIs', platform: 'facebook' });
  assert.equal(p.profit, 40);
});

const genericItem = (extra = {}) => ({
  isGeneric: true,
  condition: 'Good',
  marketPrice: 100,
  marketSampleSize: 12,
  acquisitionCost: 10,
  platform: 'facebook',
  ...extra,
});

test('unsold item profit is the estimate', () => {
  const p = itemProfit(genericItem({ status: 'found' }));
  assert.equal(p.actual, false);
  assert.equal(p.sale, 82);
  assert.equal(p.profit, 72);
});

test('listed item uses the list price', () => {
  const p = itemProfit(genericItem({ status: 'listed', listPrice: 120 }));
  assert.equal(p.sale, 120);
  assert.equal(p.profit, 110);
});

test('a price set by the user beats the comps', () => {
  const p = itemProfit(genericItem({ status: 'found', userPrice: 60 }));
  assert.equal(p.profit, 50);
});

test('an item with no data adds nothing to potential', () => {
  const p = itemProfit({ isGeneric: true, condition: 'Good', status: 'found', acquisitionCost: 10 });
  assert.equal(p.unknown, true);
  assert.equal(p.profit, 0);
});

test('summary splits realized from potential and counts stages', () => {
  const items = [
    genericItem({ status: 'found' }),
    genericItem({ status: 'listed', listPrice: 120 }),
    { status: 'sold', soldPrice: 100, feesPaid: 0, shippingPaid: 0, acquisitionCost: 20, loggedAt: '2026-01-01T00:00:00Z', soldAt: '2026-01-11T00:00:00Z' },
  ];
  const s = summarize(items);
  assert.equal(s.realized, 80);
  assert.equal(s.potential, 182);
  assert.equal(s.tiedUp, 20);
  assert.deepEqual(s.counts, { found: 1, ready: 0, listed: 1, sold: 1 });
  assert.equal(s.avgDaysToSell, 10);
});

test('parseMoney reads what people type', () => {
  assert.equal(parseMoney('$40'), 40);
  assert.equal(parseMoney(' 40 '), 40);
  assert.equal(parseMoney('40.5'), 40.5);
  assert.equal(parseMoney('40,50'), 40.5);
  assert.equal(parseMoney('1,200'), 1200);
  assert.equal(parseMoney('$1,200.99'), 1200.99);
  assert.equal(parseMoney('.5'), 0.5);
  assert.equal(parseMoney('0'), 0);
  assert.equal(parseMoney(''), null);
  assert.equal(parseMoney('abc'), null);
  assert.equal(parseMoney('-5'), null);
  assert.equal(parseMoney('4.5.6'), null);
  assert.equal(parseMoney(undefined), null);
});

test('formatMoney', () => {
  assert.equal(formatMoney(1234.4), '$1,234');
  assert.equal(formatMoney(-56.6), '-$57');
  assert.equal(formatMoney(-0.2), '$0');
  assert.equal(formatMoney(12, { sign: true }), '+$12');
  assert.equal(formatMoney(1.5, { cents: true }), '$1.50');
  assert.equal(formatMoney(14, { cents: true }), '$14');
  assert.equal(formatMoney(null), '—');
});

test('platform suggestion', () => {
  assert.equal(suggestPlatform({ category: 'furniture', value: 300 }), 'facebook');
  assert.equal(suggestPlatform({ category: 'electronics', subcategory: 'tv', value: 300 }), 'facebook');
  assert.equal(suggestPlatform({ category: 'electronics', subcategory: 'phone', value: 200 }), 'ebay');
  assert.equal(suggestPlatform({ value: 15 }), 'facebook');
});

test('a listed item is priced at its list price, and the deal and profit agree', () => {
  const item = { status: 'listed', isGeneric: true, userPrice: 100, listPrice: 150, platform: 'facebook', acquisitionCost: 20 };
  const deal = dealForItem(item);
  assert.equal(deal.salePrice, 150);
  assert.equal(deal.path, 'asIs');
  assert.equal(itemProfit(item).profit, deal.profit);
  assert.equal(deal.profit, 130);
});

test('an unlisted item ignores a stale list price', () => {
  const item = { status: 'ready', isGeneric: true, userPrice: 100, listPrice: 150, platform: 'facebook', acquisitionCost: 20 };
  assert.equal(dealForItem(item).salePrice, 100);
});

test('repair money spent with no table repair path still comes out of profit', () => {
  const item = { status: 'ready', isGeneric: true, userPrice: 100, platform: 'facebook', acquisitionCost: 20, fixSpent: 15 };
  assert.equal(itemProfit(item).profit, 65);
});

test('a sold item with no recorded price stays out of realized profit', () => {
  const s = summarize([
    { status: 'sold', acquisitionCost: 10 },
    { status: 'sold', soldPrice: 50, acquisitionCost: 10 },
  ]);
  assert.equal(s.realized, 40);
  assert.equal(s.counts.sold, 2);
});

test('a leftover shipping value is ignored on local and buyer-pays platforms', () => {
  const valuation = { asIsValue: 100, fixedValue: null, fixCost: 0, spread: 0.1 };
  const local = evaluateDeal({ valuation, cost: 20, platform: 'facebook', shipping: 20 });
  const none = evaluateDeal({ valuation, cost: 20, platform: 'facebook', shipping: 0 });
  assert.equal(local.profit, none.profit);
});

test('money already spent on a repair comes out even if you then sell as-is', () => {
  const item = { category: 'electronics', subcategory: 'phone', condition: 'Cracked', marketPrice: 200, marketSampleSize: 20, platform: 'facebook', acquisitionCost: 10, fixSpent: 20, plan: 'asIs' };
  const without = itemProfit({ ...item, fixSpent: null });
  const spent = itemProfit(item);
  assert.equal(spent.profit, without.profit - 20);
  assert.equal(spent.fix, 20);
});

test('editing a sale only keeps fees and shipping the user typed', () => {
  const auto = { platform: 'ebay', category: 'clothing', soldPrice: 100, feesPaid: 14, shippingPaid: 8 };
  assert.deepEqual(typedSaleCosts(auto), { fees: null, shipping: null });
  assert.deepEqual(typedSaleCosts({ ...auto, feesPaid: 5, shippingPaid: 0 }), { fees: 5, shipping: 0 });
  assert.deepEqual(typedSaleCosts({ platform: 'ebay', soldPrice: 100 }), { fees: null, shipping: null });
});

test('a price the user types applies to the path on screen', () => {
  const valuation = { asIsValue: 40, fixedValue: 150, fixCost: 20, spread: 0.1 };
  assert.equal(sellingPath({ valuation, platform: 'ebay', plan: 'auto' }), 'fix');
  assert.equal(sellingPath({ valuation, platform: 'ebay', plan: 'asIs' }), 'asIs');
  assert.equal(sellingPath({ valuation: { asIsValue: 40, fixedValue: null }, platform: 'ebay', plan: 'auto' }), 'asIs');
});

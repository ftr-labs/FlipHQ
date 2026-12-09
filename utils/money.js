// FTR Labs
import { valuationForItem } from './valuation.js';

// Approximate US seller fees, checked against public fee pages in December 2026.
// Re-check before each release: platforms change these often.
export const FEES_CHECKED = 'Dec 2026';

export const PLATFORMS = {
  facebook: {
    label: 'FB Marketplace',
    local: true,
    fee: () => 0,
    note: 'Local pickup, no fees',
  },
  offerup: {
    label: 'OfferUp',
    local: true,
    fee: () => 0,
    note: 'Local pickup, no fees',
  },
  ebay: {
    label: 'eBay',
    sellerShips: true,
    fee: (p) => p * 0.136 + (p > 10 ? 0.4 : 0.3),
    note: '13.6% + $0.40 per order',
  },
  mercari: {
    label: 'Mercari',
    sellerShips: true,
    fee: (p) => p * 0.1,
    note: '10% selling fee',
  },
  poshmark: {
    label: 'Poshmark',
    sellerShips: false,
    fee: (p) => (p < 15 ? 2.95 : p * 0.2),
    note: '20%, or $2.95 under $15. Buyer pays the label',
  },
  depop: {
    label: 'Depop',
    sellerShips: true,
    fee: (p) => p * 0.033 + 0.45,
    note: '3.3% + $0.45 payment processing',
  },
  etsy: {
    label: 'Etsy',
    sellerShips: false,
    fee: (p) => p * 0.095 + 0.45,
    note: '6.5% + 3% + $0.25 processing, $0.20 listing. Buyer pays shipping',
  },
};

export const PLATFORM_IDS = Object.keys(PLATFORMS);

// What a seller-paid label typically costs for each kind of item (USD).
const SHIPPING_BY_CATEGORY = {
  electronics: 14,
  clothing: 8,
  furniture: 80,
  decor: 14,
  collectibles: 6,
  tools: 16,
  household: 14,
};
const DEFAULT_SHIPPING = 12;

// Items that sell better locally than shipped.
const BULKY_SUBCATEGORIES = new Set([
  'tv', 'monitor', 'printer', 'sofa', 'bed', 'table', 'cabinet', 'desk', 'dresser',
  'bookshelf', 'chair', 'coffeeTable', 'bench', 'ottoman', 'nightstand',
]);

const roundCents = (n) => Math.round(n * 100) / 100;

export const platformFee = (platformId, salePrice) => {
  const price = Number(salePrice) || 0;
  if (price <= 0) return 0;
  const platform = PLATFORMS[platformId] ?? PLATFORMS.ebay;
  return roundCents(platform.fee(price));
};

export const isLocal = (platformId) => !!PLATFORMS[platformId]?.local;

export const defaultShipping = (platformId, category) => {
  const platform = PLATFORMS[platformId] ?? PLATFORMS.ebay;
  if (platform.local || !platform.sellerShips) return 0;
  return SHIPPING_BY_CATEGORY[category] ?? DEFAULT_SHIPPING;
};

/**
 * Where to sell by default: local for bulky or cheap items (shipping eats the margin),
 * eBay for the rest (biggest audience).
 */
export const suggestPlatform = ({ category, subcategory, value } = {}) => {
  if (category === 'furniture' || BULKY_SUBCATEGORIES.has(subcategory)) return 'facebook';
  if ((Number(value) || 0) < 25) return 'facebook';
  return 'ebay';
};

export const netProceeds = (salePrice, platformId, shipping) => {
  const price = Number(salePrice) || 0;
  return roundCents(price - platformFee(platformId, price) - (Number(shipping) || 0));
};

// The profit we want before calling something a buy: the user's minimum, or 40%
// of what the flip clears, whichever is larger. Covers time, risk and bad comps.
const TARGET_SHARE = 0.4;
export const profitTarget = (clears, minProfit = 10) =>
  Math.max(Number(minProfit) || 0, clears * TARGET_SHARE);

/**
 * Prices one way of selling (as-is, or after a repair).
 * clears = what is left after fees, shipping and the repair, before what you paid.
 */
const pricePath = ({ value, spread, fixCost, cost, platform, shipping, minProfit }) => {
  const fee = platformFee(platform, value);
  const clears = roundCents(value - fee - shipping - fixCost);
  const profit = roundCents(clears - cost);
  const lowSale = value * (1 - spread);
  const highSale = value * (1 + spread);
  const maxBuy = Math.max(0, Math.floor(clears - profitTarget(clears, minProfit)));
  const spent = cost + fixCost;

  return {
    salePrice: value,
    fee,
    shipping,
    fixCost,
    clears,
    profit,
    lowProfit: roundCents(netProceeds(lowSale, platform, shipping) - fixCost - cost),
    highProfit: roundCents(netProceeds(highSale, platform, shipping) - fixCost - cost),
    roi: spent > 0 ? profit / spent : null,
    maxBuy,
  };
};

// A repair has to pay for itself with room to spare: it can fail, and it takes time.
const fixIsWorthIt = (asIs, fixed) =>
  fixed.profit - asIs.profit >= Math.max(10, fixed.fixCost * 0.5);

/**
 * The decision at the shelf: buy or pass, the most to pay, and whether to fix it.
 *
 * @param {Object} p
 * @param {Object} p.valuation - from valuation.js (asIsValue, fixedValue, fixCost, spread)
 * @param {number} p.cost - what the item costs or cost (0 if unknown yet)
 * @param {string} p.platform - key of PLATFORMS
 * @param {number} [p.shipping] - seller-paid shipping; defaults per platform and category
 * @param {string} [p.category]
 * @param {number} [p.minProfit] - the least the user wants to clear per flip
 * @param {'auto'|'asIs'|'fix'} [p.plan]
 */
export const evaluateDeal = ({
  valuation,
  cost = 0,
  platform = 'ebay',
  shipping = null,
  category,
  minProfit = 10,
  plan = 'auto',
}) => {
  const paid = Math.max(0, Number(cost) || 0);
  const p = PLATFORMS[platform];
  const noShip = !!p && (p.local || !p.sellerShips);
  const ship = noShip ? 0 : shipping == null || shipping === '' ? defaultShipping(platform, category) : Number(shipping) || 0;
  const shared = { spread: valuation.spread ?? 0.15, cost: paid, platform, shipping: ship, minProfit };

  const asIs = pricePath({ ...shared, value: valuation.asIsValue || 0, fixCost: valuation.repairPaid || 0 });
  const fixed = valuation.fixedValue != null
    ? pricePath({ ...shared, value: valuation.fixedValue, fixCost: valuation.fixCost })
    : null;

  const fixRecommended = !!fixed && fixIsWorthIt(asIs, fixed);
  const path = plan === 'fix' && fixed ? 'fix' : plan === 'asIs' || !fixRecommended ? 'asIs' : 'fix';
  const chosen = path === 'fix' ? fixed : asIs;

  let verdict;
  if (chosen.salePrice <= 0) verdict = 'unknown';
  else if (chosen.maxBuy <= 0 || chosen.profit <= 0) verdict = 'pass';
  else if (paid <= chosen.maxBuy) verdict = 'buy';
  else verdict = 'thin';

  return { asIs, fixed, path, fixRecommended, verdict, ...chosen };
};

/** Which way of selling is on screen: the user's choice, or the better one. */
export const sellingPath = (args) => evaluateDeal(args).path;

/** Sale fees and shipping the user typed. Automatic ones come back null so they recalculate. */
export const typedSaleCosts = ({ soldPrice, platform, category, feesPaid, shippingPaid }) => ({
  fees: feesPaid == null || feesPaid === platformFee(platform, soldPrice) ? null : feesPaid,
  shipping: shippingPaid == null || shippingPaid === defaultShipping(platform, category) ? null : shippingPaid,
});

/**
 * The deal for a saved, unsold item: list price once listed, real repair spend once known.
 */
export const dealForItem = (item, { minProfit = 10 } = {}) => {
  const cost = Number(item.acquisitionCost) || 0;
  const valuation = valuationForItem(item);
  const listPrice = Number(item.listPrice) || 0;
  const listed = item.status === 'listed' && listPrice > 0;
  const priced = listed
    ? { ...valuation, asIsValue: item.plan === 'fix' ? valuation.asIsValue : listPrice, fixedValue: item.plan === 'fix' ? listPrice : valuation.fixedValue }
    : valuation;

  // Money already spent on a repair replaces the estimate.
  const fixSpent = item.fixSpent != null ? Number(item.fixSpent) || 0 : null;
  // Spent on a repair the tables don't know about: same value, but the money still comes out.
  const untracked = fixSpent > 0 && priced.fixedValue == null;
  let withFix = priced;
  if (untracked) withFix = { ...priced, fixedValue: priced.asIsValue, fixCost: fixSpent };
  else if (fixSpent != null && priced.fixedValue != null) withFix = { ...priced, fixCost: fixSpent, repairPaid: fixSpent };
  return evaluateDeal({
    valuation: withFix,
    cost,
    platform: item.platform || suggestPlatform({ ...item, value: priced.asIsValue }),
    shipping: item.shippingEst,
    category: item.category,
    minProfit,
    plan: untracked ? 'fix' : listed ? (item.plan === 'fix' ? 'fix' : 'asIs') : item.plan || 'auto',
  });
};

/**
 * Profit for a saved item. Sold items use what really happened; the rest use the
 * current estimate (list price if listed) so Home and Inventory always agree.
 */
export const itemProfit = (item, { minProfit = 10 } = {}) => {
  const cost = Number(item.acquisitionCost) || 0;

  if (item.status === 'sold') {
    // e.g. a v1 "Flipped" item: sold, but the price was never recorded. Don't invent a loss.
    if (item.soldPrice == null || item.soldPrice === '') {
      return { actual: true, unknown: true, sale: 0, fees: 0, shipping: 0, fix: 0, cost, profit: 0 };
    }
    const sale = Number(item.soldPrice) || 0;
    const fees = item.feesPaid != null ? Number(item.feesPaid) || 0 : item.platform ? platformFee(item.platform, sale) : 0;
    const shipping = item.shippingPaid != null
      ? Number(item.shippingPaid) || 0
      : item.platform ? defaultShipping(item.platform, item.category) : 0;
    const fix = item.fixSpent != null ? Number(item.fixSpent) || 0 : item.plan === 'fix' ? Number(item.fixCostEst) || 0 : 0;
    return {
      actual: true,
      sale,
      fees,
      shipping,
      fix,
      cost,
      profit: roundCents(sale - fees - shipping - fix - cost),
    };
  }

  const deal = dealForItem(item, { minProfit });

  const unknown = deal.salePrice <= 0;

  return {
    actual: false,
    unknown,
    path: deal.path,
    sale: deal.salePrice,
    fees: deal.fee,
    shipping: deal.shipping,
    fix: deal.fixCost,
    cost,
    profit: unknown ? 0 : deal.profit,
  };
};

const DAY_MS = 24 * 60 * 60 * 1000;

export const summarize = (items, options) => {
  const summary = {
    realized: 0,
    potential: 0,
    tiedUp: 0,
    revenue: 0,
    counts: { found: 0, ready: 0, listed: 0, sold: 0 },
    avgDaysToSell: null,
  };
  let daysTotal = 0;
  let daysCount = 0;

  for (const item of items) {
    const result = itemProfit(item, options);
    if (summary.counts[item.status] != null) summary.counts[item.status] += 1;

    if (result.actual) {
      if (result.unknown) continue;
      summary.realized += result.profit;
      summary.revenue += result.sale;
      const start = Date.parse(item.loggedAt);
      const end = Date.parse(item.soldAt);
      if (start && end && end >= start) {
        daysTotal += (end - start) / DAY_MS;
        daysCount += 1;
      }
    } else {
      if (!result.unknown) summary.potential += result.profit;
      summary.tiedUp += result.cost + (Number(item.fixSpent) || 0);
    }
  }

  summary.realized = roundCents(summary.realized);
  summary.potential = roundCents(summary.potential);
  summary.tiedUp = roundCents(summary.tiedUp);
  summary.revenue = roundCents(summary.revenue);
  if (daysCount) summary.avgDaysToSell = Math.round(daysTotal / daysCount);
  return summary;
};

/**
 * Reads what people type into a price field: "$40", "40.50", "40,50", "1,200", " 12 ".
 * Returns null for empty or unreadable input so callers can tell "nothing" from "0".
 */
export const parseMoney = (input) => {
  if (input == null) return null;
  if (typeof input === 'number') return Number.isFinite(input) && input >= 0 ? roundCents(input) : null;
  let s = String(input).trim().replace(/[$\s]/g, '');
  if (!s) return null;
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  if (!/^\d*\.?\d+$/.test(s) && !/^\d+\.$/.test(s)) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? roundCents(n) : null;
};

export const formatMoney = (amount, { cents = false, sign = false } = {}) => {
  const n = Number(amount);
  if (amount == null || !Number.isFinite(n)) return '—';
  const rounded = cents ? Math.round(Math.abs(n) * 100) / 100 : Math.round(Math.abs(n));
  const body = rounded.toLocaleString('en-US', {
    minimumFractionDigits: cents && rounded % 1 ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  if (rounded === 0) return '$0';
  if (n < 0) return `-$${body}`;
  return sign ? `+$${body}` : `$${body}`;
};

export const formatRange = (low, high) => {
  if (Math.round(low) === Math.round(high)) return formatMoney(low);
  return `${formatMoney(low)} to ${formatMoney(high)}`;
};

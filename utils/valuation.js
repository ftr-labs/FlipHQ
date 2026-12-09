// FTR Labs
import {
  basePrices,
  averageFixCosts,
  getTypeMultiplier,
  conditionMultipliers,
  demandScores,
} from '../constants/valuationMetadata.js';

// eBay shows asking prices; realized sale prices run roughly 18% lower.
export const MARKET_ASKING_TO_SOLD_FACTOR = 0.82;
export const MIN_MARKET_SAMPLES = 3;

export const GENERIC_CONDITIONS = ['Excellent', 'Good', 'Fair', 'Poor'];

// Relative to the median used listing, which is itself a typical used item: Good ~ the median.
const GENERIC_CONDITION_MULTIPLIERS = {
  Excellent: 1.15,
  Good: 1.0,
  Fair: 0.75,
  Poor: 0.45,
};

const hasMarket = (marketPrice, marketSampleSize) =>
  Number(marketPrice) > 0 && Number(marketSampleSize) >= MIN_MARKET_SAMPLES;

const confidenceFor = (usedMarketData, sampleSize) => {
  if (!usedMarketData) return 'low';
  return sampleSize >= 10 ? 'high' : 'medium';
};

// More comps behind the number = tighter band.
const marketSpread = (sampleSize) => Math.max(0.12, Math.min(0.28, 0.30 - sampleSize * 0.01));

// High demand = tighter range, low demand = wider range.
const tableSpread = (subcategory) => {
  const demandScore = demandScores[subcategory] ?? 5;
  return Math.max(0.10, Math.min(0.25, 0.15 + ((10 - demandScore) / 10) * 0.05));
};

/**
 * Value of an item picked from the category tables (manual path).
 *
 * - fixedValue: resale value in good working order, the table price blended with
 *   live eBay comps when there are enough of them.
 * - asIsValue: that value scaled by the condition multiplier.
 * - fixCost: typical repair cost scaled by how bad the defect is; 0 when nothing is wrong.
 *
 * fixedValue is null when there is nothing to fix, so callers only offer a repair
 * path when one exists. Collectibles without comps are flagged `needsSpecialist`:
 * table prices for them are meaningless.
 */
export const calculateValuation = ({
  category,
  subcategory,
  type,
  condition,
  marketPrice = null,
  marketSampleSize = 0,
}) => {
  const sampleSize = Number(marketSampleSize) || 0;
  const usedMarketData = hasMarket(marketPrice, sampleSize);
  let basePrice = basePrices[subcategory] ?? 0;

  if (usedMarketData) {
    const marketSignal = marketPrice * MARKET_ASKING_TO_SOLD_FACTOR;
    // More listings behind the signal = more weight on it, capped at 70%.
    const marketWeight = Math.min(0.7, 0.2 + sampleSize * 0.04);
    basePrice = basePrice > 0
      ? basePrice * (1 - marketWeight) + marketSignal * marketWeight
      : marketSignal;
  }

  const typeMultiplier = getTypeMultiplier(category, subcategory, type);
  const conditionMultiplier = conditionMultipliers[condition] ?? conditionMultipliers.default ?? 1;
  const goodValue = Math.round(basePrice * typeMultiplier);
  const asIsValue = Math.round(goodValue * conditionMultiplier);

  // Severity is 0 for a working item and 1 at a 0.5 multiplier (a "typical" repair);
  // the 1.5 exponent makes severe damage climb faster than mild wear.
  const severity = Math.pow(Math.max(0, 1 - conditionMultiplier) / 0.5, 1.5);
  const fixCost = Math.round((averageFixCosts[subcategory] ?? 0) * severity);
  const canFix = conditionMultiplier < 1 && fixCost > 0;

  return {
    asIsValue,
    fixedValue: canFix ? goodValue : null,
    fixCost: canFix ? fixCost : 0,
    spread: usedMarketData ? marketSpread(sampleSize) : tableSpread(subcategory),
    demandScore: demandScores[subcategory] ?? 5,
    usedMarketData,
    marketSampleSize: usedMarketData ? sampleSize : 0,
    confidence: confidenceFor(usedMarketData, sampleSize),
    needsSpecialist: category === 'collectibles' && !usedMarketData,
    insufficientData: goodValue <= 0,
  };
};

/**
 * Value of an item outside the category tables (Smart Log, photo, free text), from
 * live eBay comps and a universal condition tier only. There is no repair model here:
 * for an arbitrary item we have no real data on what fixing it costs.
 */
export const calculateGenericValuation = ({
  condition,
  marketPrice = null,
  marketSampleSize = 0,
}) => {
  const sampleSize = Number(marketSampleSize) || 0;

  if (!hasMarket(marketPrice, sampleSize)) {
    return {
      asIsValue: 0,
      fixedValue: null,
      fixCost: 0,
      spread: 0.25,
      demandScore: null,
      usedMarketData: false,
      marketSampleSize: 0,
      confidence: 'none',
      needsSpecialist: false,
      insufficientData: true,
    };
  }

  const multiplier = GENERIC_CONDITION_MULTIPLIERS[condition] ?? GENERIC_CONDITION_MULTIPLIERS.Good;

  return {
    asIsValue: Math.round(marketPrice * MARKET_ASKING_TO_SOLD_FACTOR * multiplier),
    fixedValue: null,
    fixCost: 0,
    spread: marketSpread(sampleSize),
    demandScore: null,
    usedMarketData: true,
    marketSampleSize: sampleSize,
    confidence: confidenceFor(true, sampleSize),
    needsSpecialist: false,
    insufficientData: false,
  };
};

/**
 * Valuation for a saved item or an estimate in progress. A price the user set
 * themselves (`userPrice`) replaces the value of the path they plan to sell on.
 */
export const valuationForItem = (item) => {
  const base = item.isGeneric
    ? calculateGenericValuation(item)
    : calculateValuation(item);

  const userPrice = Number(item.userPrice) || 0;
  if (userPrice <= 0) return base;

  // userPriceFor records which price the user meant, so a later plan change can't move it.
  const target = item.userPriceFor ?? (item.plan === 'fix' ? 'fix' : 'asIs');
  const overrideFixed = target === 'fix' && base.fixedValue != null;
  return {
    ...base,
    asIsValue: overrideFixed ? base.asIsValue : userPrice,
    fixedValue: overrideFixed ? userPrice : base.fixedValue,
    spread: 0.1,
    confidence: 'yours',
    needsSpecialist: false,
    insufficientData: false,
  };
};

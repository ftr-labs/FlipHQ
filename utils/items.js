// FTR Labs
// An item's life: found it -> ready to sell (fixed or cleaned) -> listed -> sold.
export const STATUSES = ['found', 'ready', 'listed', 'sold'];

export const STATUS_LABELS = {
  found: 'Found',
  ready: 'Ready',
  listed: 'Listed',
  sold: 'Sold',
};

const LEGACY_STATUS = {
  Found: 'found',
  Fixed: 'ready',
  Flipped: 'sold',
};

export const SCHEMA_VERSION = 2;

/**
 * Brings an item saved by v1.2 or earlier up to the current shape. Never drops data:
 * v1 fields are kept, new fields are derived from them.
 *
 * v1 differences: status was Found/Fixed/Flipped, the sale price was `sellPrice`,
 * and `fixCost` held the estimate saved at log time (or what the user typed on Fix).
 */
export const migrateItem = (item) => {
  if (!item || typeof item !== 'object') return null;
  if (item.schema === SCHEMA_VERSION) return item;

  const status = LEGACY_STATUS[item.status] ?? (STATUSES.includes(item.status) ? item.status : 'found');
  const migrated = {
    ...item,
    schema: SCHEMA_VERSION,
    id: String(item.id ?? Date.now()),
    name: item.name || 'Untitled item',
    status,
    acquisitionCost: Number(item.acquisitionCost) || 0,
    loggedAt: item.loggedAt || new Date(Number(item.id) || Date.now()).toISOString(),
  };

  if (item.fixCost != null && migrated.fixCostEst == null) migrated.fixCostEst = Number(item.fixCost) || 0;
  // Fixed or Flipped in v1 means the repair happened; its cost is the best number we have.
  if ((item.status === 'Fixed' || item.status === 'Flipped') && migrated.fixSpent == null && item.fixCost != null) {
    migrated.fixSpent = Number(item.fixCost) || 0;
    migrated.plan = migrated.fixSpent > 0 ? 'fix' : 'asIs';
  }
  if (item.sellPrice != null && migrated.soldPrice == null) {
    migrated.soldPrice = Number(item.sellPrice) || 0;
    // v1 recorded no platform; treat the sale as fee-free rather than invent fees.
    migrated.feesPaid = 0;
    migrated.shippingPaid = 0;
  }

  return migrated;
};

export const migrateItems = (items) =>
  (Array.isArray(items) ? items : []).map(migrateItem).filter(Boolean);

export const newItem = (fields, now = new Date()) => ({
  status: 'found',
  plan: 'auto',
  ...fields,
  schema: SCHEMA_VERSION,
  id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
  loggedAt: now.toISOString(),
});

export const nextStatus = (status) => {
  const i = STATUSES.indexOf(status);
  return i >= 0 && i < STATUSES.length - 1 ? STATUSES[i + 1] : null;
};

const csvCell = (value) => {
  if (value == null) return '';
  let s = String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (items, profitFor) => {
  const header = ['Name', 'Status', 'Logged', 'Sold', 'Paid', 'Fix spent', 'Platform', 'Sold price', 'Fees', 'Shipping', 'Profit', 'Profit type', 'Source', 'Notes'];
  const rows = items.map((item) => {
    const p = profitFor(item);
    return [
      item.name,
      STATUS_LABELS[item.status] ?? item.status,
      item.loggedAt?.slice(0, 10),
      item.soldAt?.slice(0, 10),
      item.acquisitionCost,
      item.fixSpent,
      item.platform,
      item.soldPrice,
      p.actual ? p.fees : '',
      p.actual ? p.shipping : '',
      p.unknown ? '' : p.profit,
      p.actual ? 'actual' : 'estimate',
      item.source,
      item.notes,
    ].map(csvCell).join(',');
  });
  return [header.join(','), ...rows].join('\n');
};

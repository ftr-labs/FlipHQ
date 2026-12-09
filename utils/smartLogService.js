// studioFTR
import { SUPABASE_FUNCTIONS_URL, APP_SHARED_SECRET } from '@env';
import { getDeviceId } from './deviceId';

const API_URL = `${SUPABASE_FUNCTIONS_URL}/smart-log-proxy`;
const API_TIMEOUT_MS = 25000;

const post = async (payload) => {
  const deviceId = await getDeviceId();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-secret': APP_SHARED_SECRET },
      body: JSON.stringify({ deviceId, ...payload }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (e) {
    throw new Error(e?.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
};

const market = (data) => ({
  marketPrice: data.marketPrice ?? null,
  marketSampleSize: data.marketSampleSize ?? 0,
  comps: Array.isArray(data.comps) ? data.comps : [],
  searchQuery: data.searchQuery || '',
});

/**
 * Identifies an item from a description and/or a photo, then prices it from eBay.
 * @param {{text?: string, image?: string}} input - image is base64 JPEG
 * @returns {Promise<{capped: true, message} | {failed: true} | {itemName, condition, notes, ...market}>}
 *   throws Error('timeout' | 'network') when the request never completes.
 */
export const identifyItem = async ({ text = '', image = null }) => {
  const { ok, data } = await post(image ? { text, image, mediaType: 'image/jpeg' } : { text });
  if (data.capped) return { capped: true, message: data.message };
  if (!ok || data.error || !data.itemName) return { failed: true };
  return {
    itemName: data.itemName,
    condition: data.condition,
    notes: data.notes || '',
    ...market(data),
  };
};

/** Live eBay comps for an item the user already named. */
export const lookupMarket = async (query) => {
  const { ok, data } = await post({ query: String(query).slice(0, 80) });
  if (data.capped) return { capped: true, message: data.message };
  if (!ok || data.error) return { failed: true };
  return market(data);
};


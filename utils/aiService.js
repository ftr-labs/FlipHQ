// studioFTR
import { SUPABASE_FUNCTIONS_URL, APP_SHARED_SECRET } from '@env';
import { getDeviceId } from './deviceId';

const API_URL = `${SUPABASE_FUNCTIONS_URL}/flipbot-proxy`;
const API_TIMEOUT_MS = 40000;
export const MAX_MESSAGE_LENGTH = 1500;

/**
 * Sends a message to FlipBot through the Supabase proxy.
 * @param {string} userMessage
 * @param {Array<{role: 'user'|'assistant', content: string}>} history
 * @param {Object} [item] - optional context about the item the chat was opened from
 * @param {string} [image] - optional base64 JPEG sent with this message only
 * @returns {Promise<{message: string, capped: boolean}>} throws an Error with a user-facing message
 */
export const sendMessageToFlipBot = async (userMessage, history = [], item = null, image = null) => {
  const deviceId = await getDeviceId();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  let response;
  let data;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-secret': APP_SHARED_SECRET },
      body: JSON.stringify({
        deviceId,
        message: userMessage.slice(0, MAX_MESSAGE_LENGTH),
        history: history.slice(-12),
        ...(item ? { item } : {}),
        ...(image ? { image } : {}),
      }),
      signal: controller.signal,
    });
    data = await response.json().catch(() => ({}));
  } catch (e) {
    if (__DEV__) console.error('FlipBot request failed:', e);
    throw new Error(
      e?.name === 'AbortError'
        ? 'FlipBot took too long. Check your connection and try again.'
        : 'No connection. Check your internet and try again.'
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok || !data.message) {
    throw new Error(data.error || 'FlipBot is having trouble right now. Try again in a moment.');
  }
  return { message: data.message, capped: !!data.capped };
};

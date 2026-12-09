// studioFTR
import { SUPABASE_FUNCTIONS_URL, APP_SHARED_SECRET } from '@env';
import { getDeviceId } from './deviceId';

export const sendReport = async ({ reply = '', note = '' }) => {
  const deviceId = await getDeviceId();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  let response;
  let data;
  try {
    response = await fetch(`${SUPABASE_FUNCTIONS_URL}/report-proxy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-secret': APP_SHARED_SECRET },
      body: JSON.stringify({ deviceId, reply, note }),
      signal: controller.signal,
    });
    data = await response.json().catch(() => ({}));
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok || !data.ok) throw new Error(data.error || "Couldn't send that report. Try again in a moment.");
};

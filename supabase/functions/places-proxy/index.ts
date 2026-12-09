import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// v13. Body: {deviceId, latitude, longitude}. Returns Google's status and a trimmed result list
// (only the fields the app shows), so Places content isn't passed along wholesale.
const APP = "fliphq";
const SERVICE = "places";
const DEVICE_CAP = 18;
const GLOBAL_CAP = 600; // spend fuse for everyone together, per day
const GLOBAL_ID = "__global__";
const RADIUS_M = 19312; // about 12 miles
const KEYWORDS =
  "thrift store|garage sale|flea market|secondhand|pawn shop|antique store|estate sale|consignment|charity shop|goodwill|salvage yard|vintage store|rummage sale|surplus store|liquidation";

const HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-app-secret",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

// A failed fetch can put the request URL, key included, into the error text.
const redact = (v: unknown) => String(v).replace(/key=[^&\s")]+/g, "key=***");

const validCoord = (v: unknown, limit: number) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= limit;

async function underCap(supabase: any, deviceId: string) {
  const device = await supabase.rpc("increment_api_usage", {
    p_device_id: deviceId, p_app: APP, p_service: SERVICE, p_cap: DEVICE_CAP,
  });
  if (device.error) throw new Error(`usage: ${device.error.message}`);
  if (!device.data?.[0]?.allowed) return false;

  const global = await supabase.rpc("increment_api_usage", {
    p_device_id: GLOBAL_ID, p_app: APP, p_service: SERVICE, p_cap: GLOBAL_CAP,
  });
  if (global.error) throw new Error(`usage: ${global.error.message}`);
  if (!global.data?.[0]?.allowed) console.error("global cap reached for places");
  return !!global.data?.[0]?.allowed;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });

  try {
    const appSecret = req.headers.get("x-app-secret");
    if (!appSecret || appSecret !== Deno.env.get("APP_SHARED_SECRET")) {
      return reply({ error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => null);
    const deviceId = typeof body?.deviceId === "string" ? body.deviceId.slice(0, 64) : "";
    const { latitude, longitude } = body ?? {};

    if (!deviceId || deviceId === GLOBAL_ID || !validCoord(latitude, 90) || !validCoord(longitude, 180)) {
      return reply({ error: "deviceId, latitude, and longitude are required" }, 400);
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    if (!(await underCap(supabase, deviceId))) {
      return reply({
        status: "OVER_LIMIT",
        results: [],
        message: "You've hit today's scan limit. Try again tomorrow.",
      });
    }

    const url =
      "https://maps.googleapis.com/maps/api/place/nearbysearch/json" +
      `?keyword=${encodeURIComponent(KEYWORDS)}` +
      `&location=${latitude},${longitude}` +
      `&radius=${RADIUS_M}` +
      `&key=${Deno.env.get("GOOGLE_PLACES_API_KEY")}`;

    const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
    const data = await resp.json();

    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      console.error("Places error:", data.status, redact(data.error_message));
    }

    const results = (Array.isArray(data.results) ? data.results : []).map((p: any) => ({
      place_id: p.place_id,
      name: p.name,
      vicinity: p.vicinity,
      geometry: { location: { lat: p.geometry?.location?.lat, lng: p.geometry?.location?.lng } },
      rating: typeof p.rating === "number" ? p.rating : undefined,
      user_ratings_total: typeof p.user_ratings_total === "number" ? p.user_ratings_total : undefined,
      open_now: typeof p.opening_hours?.open_now === "boolean" ? p.opening_hours.open_now : undefined,
      business_status: p.business_status,
    }));

    return reply({ status: data.status ?? "UNKNOWN_ERROR", results });
  } catch (err) {
    console.error("places-proxy crashed:", redact(err));
    return reply({ status: "UNKNOWN_ERROR", results: [], error: "Something went wrong" }, 500);
  }
});

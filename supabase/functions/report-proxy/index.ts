import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Body: {deviceId, reply?, note?}. Stores a user's report about an AI answer in FHQ_reports.
const DEVICE_CAP = 10;
const GLOBAL_CAP = 300;
const GLOBAL_ID = "__global__";

const HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-app-secret",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });

  try {
    const appSecret = req.headers.get("x-app-secret");
    if (!appSecret || appSecret !== Deno.env.get("APP_SHARED_SECRET")) {
      return reply({ error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => null);
    const deviceId = text(body?.deviceId, 64);
    const reported = text(body?.reply, 4000);
    const note = text(body?.note, 1000);

    if (!deviceId || deviceId === GLOBAL_ID || (!reported && !note)) {
      return reply({ error: "Tell us what was wrong first." }, 400);
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    for (const [id, cap] of [[deviceId, DEVICE_CAP], [GLOBAL_ID, GLOBAL_CAP]] as const) {
      const used = await supabase.rpc("increment_api_usage", {
        p_device_id: id, p_app: "fliphq", p_service: "report", p_cap: cap,
      });
      if (used.error) throw new Error(`usage: ${used.error.message}`);
      if (!used.data?.[0]?.allowed) {
        return reply({ error: "That's a lot of reports for one day. Email studioftr.apps@gmail.com instead." }, 429);
      }
    }

    const { error } = await supabase.from("FHQ_reports").insert({ device_id: deviceId, reply: reported, note });
    if (error) throw new Error(`insert: ${error.message}`);

    return reply({ ok: true });
  } catch (err) {
    console.error("report-proxy crashed:", err);
    return reply({ error: "Couldn't send that report. Try again in a moment." }, 500);
  }
});

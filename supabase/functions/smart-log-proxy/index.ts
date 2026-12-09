import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk";

// v10. Four modes, all backward compatible with app build 22 (which sends {deviceId, text}):
//   {deviceId, text}            describe it in words  -> classify, then price from eBay
//   {deviceId, image, text?}    photo (base64 JPEG)   -> identify from the photo, then price
//   {deviceId, gtin, text?}     scanned barcode       -> name it from eBay listings with that barcode, then price
//   {deviceId, query}           market only           -> price an item the user already named
const APP = "fliphq";
const MODEL = "claude-haiku-5-5";
const GLOBAL_ID = "__global__";

// Per device per day, and a ceiling for everyone together per day (a spend fuse).
const CAPS = {
  parse: { device: 40, global: 1500 },
  photo: { device: 25, global: 800 },
  market: { device: 150, global: 5000 },
};

const EBAY_TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token";
const EBAY_SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search";
const MIN_SAMPLES = 3;
const MAX_IMAGE_CHARS = 2_000_000; // about 1.5 MB of JPEG; the app sends ~1024px
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const CONDITIONS = ["Excellent", "Good", "Fair", "Poor"];

const CONDITION_RULES = `condition: exactly one of ${CONDITIONS.join(", ")}:
  Excellent = like new, no visible wear.
  Good = works, only cosmetic wear (scuffs, scratches, fading, light stains, normal use). This is the default for a used item.
  Fair = works with a real functional flaw (weak battery, sticky key, missing part, small tear) or heavy cosmetic damage.
  Poor = broken, not working, badly damaged, or for parts.
  Cosmetic wear alone is never Fair. If condition isn't mentioned or visible, use Good.`;

const TEXT_PROMPT = `You read a short description of a secondhand item someone found and is considering reselling.

Decide:
- isItem: true if this describes an actual physical, sellable object (even a vague or unusual one). false if it's gibberish, a non-item statement, or too vague to be an object at all.
- itemName: a short, clean label for the item (fix typos, don't just copy the input), max 6 words. Empty string if isItem is false.
- ${CONDITION_RULES}
- searchQuery: what a buyer would type into eBay to find this same item: brand, model, item type, 2-6 words. No defects, condition words, store names or prices. Empty string if isItem is false.
- notes: the defects or notable details mentioned, max 12 words. Empty string if none.

Be decisive. Never ask a question.`;

const PHOTO_PROMPT = `You look at a photo of a secondhand item someone found and is considering reselling. The user may add a short note.

Decide:
- isItem: true if the photo shows a physical, sellable object. false if it shows no clear item (a blank wall, a person only, a screenshot of text).
- itemName: a short, specific label: brand and model if you can read or recognise them, otherwise the item type with its key trait. Max 6 words.
- ${CONDITION_RULES}
  Judge only what you can see plus the user's note; don't invent hidden damage.
- searchQuery: what a buyer would type into eBay to find this same item: brand, model, item type, 2-6 words. No condition words.
- notes: visible defects or notable details (colour, size, material, markings), max 12 words. Empty string if nothing notable.

Be decisive. Never ask a question.`;

const GTIN_PROMPT = `You get the titles of eBay listings that all share one product barcode, plus an optional note from someone who found that item secondhand.

Decide:
- isItem: true unless the titles clearly describe unrelated products.
- itemName: the product the titles agree on: brand, model or title, key variant. Max 6 words. For a book, the title (and author if short).
- ${CONDITION_RULES}
  Use only the user's note for condition. With no note, use Good.
- searchQuery: what a buyer would type into eBay to find this same product, 2-6 words. No condition words.
- notes: defects from the user's note, max 12 words. Empty string if none.

Be decisive. Never ask a question.`;

const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    isItem: { type: "boolean" },
    itemName: { type: "string" },
    condition: { type: "string", enum: CONDITIONS },
    searchQuery: { type: "string" },
    notes: { type: "string" },
  },
  required: ["isItem", "itemName", "condition", "searchQuery", "notes"],
  additionalProperties: false,
};

const HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-app-secret",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

type Classified = { itemName: string; condition: string; searchQuery: string; notes: string };

async function classify(content: any, system: string): Promise<Classified | null> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    console.error("ANTHROPIC_API_KEY is not set");
    return null;
  }

  const client = new Anthropic({ apiKey, timeout: 8000, maxRetries: 1 });

  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 300,
      system,
      messages: [{ role: "user", content }],
      thinking: { type: "disabled" },
      output_config: { effort: "low", format: { type: "json_schema", schema: OUTPUT_SCHEMA } },
    } as any);
  } catch (err) {
    console.error("Anthropic error:", (err as any)?.status, (err as any)?.message);
    return null;
  }

  const raw = response.content
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("");

  let parsed;
  try {
    parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    console.error("parse failed, raw:", raw.slice(0, 200));
    return null;
  }

  const itemName = typeof parsed.itemName === "string" ? parsed.itemName.trim().slice(0, 60) : "";
  if (!parsed.isItem || !itemName) return null;

  const condition = CONDITIONS.includes(parsed.condition) ? parsed.condition : "Good";
  const query = typeof parsed.searchQuery === "string" && parsed.searchQuery.trim() ? parsed.searchQuery.trim() : itemName;
  const notes = typeof parsed.notes === "string" ? parsed.notes.trim().slice(0, 120) : "";
  return { itemName, condition, searchQuery: query.slice(0, 80), notes };
}

// eBay app tokens last about two hours; warm instances reuse one instead of asking on every request.
let cachedToken = { value: "", expires: 0 };

async function getEbayToken(): Promise<string | null> {
  if (cachedToken.value && Date.now() < cachedToken.expires) return cachedToken.value;
  try {
    const basicAuth = btoa(`${Deno.env.get("EBAY_CLIENT_ID")}:${Deno.env.get("EBAY_CLIENT_SECRET")}`);
    const resp = await fetch(EBAY_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basicAuth}`,
      },
      body: "grant_type=client_credentials&scope=https://api.ebay.com/oauth/api_scope",
      signal: AbortSignal.timeout(6000),
    });

    if (!resp.ok) {
      console.error("eBay OAuth token error:", resp.status, (await resp.text()).slice(0, 200));
      return null;
    }
    const token = await resp.json();
    cachedToken = { value: token.access_token, expires: Date.now() + (Number(token.expires_in) - 300) * 1000 };
    return token.access_token;
  } catch (err) {
    console.error("eBay OAuth token failed:", err);
    return null;
  }
}

type Comp = { title: string; price: number; url: string };

// Used, fixed-price listings only. Drops the cheapest 20% (accessories, parts listings) and
// priciest 10% (outliers), then takes the median. eBay data never goes to the AI.
async function lookupMarket(token: string | null, query: string, gtin = "") {
  const none = { marketPrice: null, marketSampleSize: 0, comps: [] as Comp[] };
  if (!token || (!query && !gtin)) return none;
  const match = gtin ? `gtin=${gtin}` : `q=${encodeURIComponent(query)}`;

  try {
    const resp = await fetch(
      `${EBAY_SEARCH_URL}?${match}&limit=30&filter=buyingOptions:{FIXED_PRICE},conditions:{USED}`,
      {
        headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!resp.ok) {
      console.error("eBay search error:", resp.status, (await resp.text()).slice(0, 200));
      return none;
    }

    const items = (await resp.json()).itemSummaries;
    const listings = (Array.isArray(items) ? items : [])
      .map((item: any) => ({
        title: String(item?.title ?? "").slice(0, 90),
        price: parseFloat(item?.price?.value),
        url: typeof item?.itemWebUrl === "string" ? item.itemWebUrl.split("?")[0] : "",
      }))
      .filter((l: Comp) => !isNaN(l.price) && l.price > 0 && l.price < 100000)
      .sort((a: Comp, b: Comp) => a.price - b.price);

    const trimmed = listings.slice(
      Math.floor(listings.length * 0.2),
      listings.length - Math.floor(listings.length * 0.1)
    );
    if (trimmed.length < MIN_SAMPLES) return none;

    const mid = Math.floor(trimmed.length / 2);
    const median = trimmed.length % 2 ? trimmed[mid].price : (trimmed[mid - 1].price + trimmed[mid].price) / 2;

    // The comps closest to the median, shown low to high, so the user can sanity-check the number.
    const comps = [...trimmed]
      .sort((a, b) => Math.abs(a.price - median) - Math.abs(b.price - median))
      .slice(0, 6)
      .sort((a, b) => a.price - b.price);

    return { marketPrice: Math.round(median * 100) / 100, marketSampleSize: trimmed.length, comps };
  } catch (err) {
    console.error("eBay search failed:", err);
    return none;
  }
}

// Titles of any listings (new or used) carrying this exact barcode, to name the product.
async function titlesForGtin(token: string | null, gtin: string): Promise<string[]> {
  if (!token) return [];
  try {
    const resp = await fetch(`${EBAY_SEARCH_URL}?gtin=${gtin}&limit=12`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
      console.error("eBay gtin error:", resp.status, (await resp.text()).slice(0, 200));
      return [];
    }
    const items = (await resp.json()).itemSummaries;
    return (Array.isArray(items) ? items : []).map((i: any) => String(i?.title ?? "").slice(0, 100)).filter(Boolean);
  } catch (err) {
    console.error("eBay gtin failed:", err);
    return [];
  }
}

async function underCap(supabase: any, deviceId: string, service: keyof typeof CAPS) {
  const cap = CAPS[service];
  const device = await supabase.rpc("increment_api_usage", {
    p_device_id: deviceId, p_app: APP, p_service: service, p_cap: cap.device,
  });
  if (device.error) throw new Error(`usage: ${device.error.message}`);
  if (!device.data?.[0]?.allowed) return false;

  const global = await supabase.rpc("increment_api_usage", {
    p_device_id: GLOBAL_ID, p_app: APP, p_service: service, p_cap: cap.global,
  });
  if (global.error) throw new Error(`usage: ${global.error.message}`);
  if (!global.data?.[0]?.allowed) {
    console.error(`global cap reached for ${service}`);
    return false;
  }
  return true;
}

const CAPPED_MESSAGES = {
  parse: "You've hit today's smart-log limit. Log it manually for now.",
  photo: "You've hit today's photo limit. Describe it in words instead.",
  market: "You've hit today's price-check limit. Try again tomorrow.",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });

  try {
    const appSecret = req.headers.get("x-app-secret");
    if (!appSecret || appSecret !== Deno.env.get("APP_SHARED_SECRET")) {
      return reply({ error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => null);
    const deviceId = typeof body?.deviceId === "string" ? body.deviceId.slice(0, 64) : "";
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 500) : "";
    const query = typeof body?.query === "string" ? body.query.trim().slice(0, 80) : "";
    const image = typeof body?.image === "string" ? body.image : "";
    const mediaType = IMAGE_TYPES.includes(body?.mediaType) ? body.mediaType : "image/jpeg";
    const gtin = typeof body?.gtin === "string" && /^\d{8,14}$/.test(body.gtin) ? body.gtin : "";

    if (!deviceId || deviceId === GLOBAL_ID) return reply({ error: "deviceId is required" }, 400);
    if (image && image.length > MAX_IMAGE_CHARS) return reply({ error: "Photo is too large" }, 413);
    if (image && !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return reply({ error: "That photo couldn't be read" }, 400);

    const service: keyof typeof CAPS = image ? "photo" : gtin ? "parse" : query && !text ? "market" : "parse";
    if (service === "parse" && !text && !gtin) return reply({ error: "text, image, gtin or query is required" }, 400);

    // Start the eBay token fetch right away so it overlaps with the usage check and the AI call.
    const tokenPromise = getEbayToken();

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    if (!(await underCap(supabase, deviceId, service))) {
      return reply({ capped: true, message: CAPPED_MESSAGES[service] });
    }

    if (service === "market") {
      const market = await lookupMarket(await tokenPromise, query);
      return reply({ capped: false, searchQuery: query, ...market });
    }

    if (gtin) {
      const token = await tokenPromise;
      const titles = await titlesForGtin(token, gtin);
      if (!titles.length) return reply({ capped: false, noMatch: true, error: "No listings for that barcode" });
      const named = await classify(
        `Barcode ${gtin}. Listing titles:\n${titles.map((t) => `- ${t}`).join("\n")}\n\nUser's note: ${text || "none"}`,
        GTIN_PROMPT
      );
      if (!named) return reply({ capped: false, error: "Could not classify that item" });
      let market = await lookupMarket(token, "", gtin);
      if (market.marketSampleSize < MIN_SAMPLES) market = await lookupMarket(token, named.searchQuery);
      return reply({
        capped: false,
        itemName: named.itemName,
        condition: named.condition,
        notes: named.notes,
        searchQuery: named.searchQuery,
        ...market,
      });
    }

    const item = service === "photo"
      ? await classify(
          [
            { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
            { type: "text", text: text ? `User's note: ${text}` : "No note." },
          ],
          PHOTO_PROMPT
        )
      : await classify(text, TEXT_PROMPT);

    if (!item) return reply({ capped: false, error: "Could not classify that item" });

    const market = await lookupMarket(await tokenPromise, item.searchQuery);

    return reply({
      capped: false,
      itemName: item.itemName,
      condition: item.condition,
      notes: item.notes,
      searchQuery: item.searchQuery,
      ...market,
    });
  } catch (err) {
    console.error("smart-log-proxy crashed:", err);
    return reply({ error: "Something went wrong" }, 500);
  }
});

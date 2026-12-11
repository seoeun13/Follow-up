// Supabase Edge Function: scan-card
// Reads a business card photo with Claude (vision) and returns
// { name, company, title, email, phone }. The image is used only for this
// request: it is never written to storage or a database.
//
// Secrets: ANTHROPIC_API_KEY (set with `supabase secrets set`).
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase automatically.

import Anthropic from "npm:@anthropic-ai/sdk@1";
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_BODY_BYTES = 4 * 1024 * 1024; // ~3 MB image after base64; the app sends far less
const MODEL = "claude-opus-5-5";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ErrorCode =
  | "method_not_allowed"
  | "unauthorized"
  | "payload_too_large"
  | "invalid_image"
  | "not_business_card"
  | "scan_failed";

const STATUS: Record<ErrorCode, number> = {
  method_not_allowed: 405,
  unauthorized: 401,
  payload_too_large: 413,
  invalid_image: 400,
  not_business_card: 422,
  scan_failed: 502,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

const fail = (code: ErrorCode) => json({ error: code }, STATUS[code]);

const CARD_SCHEMA = {
  type: "object",
  properties: {
    is_business_card: { type: "boolean" },
    name: { type: "string" },
    company: { type: "string" },
    title: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
  },
  required: ["is_business_card", "name", "company", "title", "email", "phone"],
  additionalProperties: false,
};

const PROMPT = `Look at this image and decide whether it is a business card.
If it is not a business card, set is_business_card to false and every other field to "".
If it is, set is_business_card to true and copy these fields exactly as printed:
- name: the person's full name
- company: the company or organization
- title: the job title or position
- email: the email address
- phone: the main phone number (prefer mobile), as printed
Use "" for any field that is missing or unreadable. Do not guess or invent values.`;

const FIELDS = ["name", "company", "title", "email", "phone"] as const;

// Read the body as a stream so an oversized request is cut off early,
// even when Content-Length is missing or wrong.
async function readLimited(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return fail("method_not_allowed");

  // 1. Only signed-in users. The gateway's JWT check also accepts the public
  //    anon key, so confirm here that the token belongs to a real user.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return fail("unauthorized");
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return fail("unauthorized");

  // 2. Size-limited body: { image: "<base64 JPEG>" }
  const raw = await readLimited(req);
  if (raw === null) return fail("payload_too_large");
  let image: unknown;
  try {
    image = JSON.parse(raw).image;
  } catch {
    return fail("invalid_image");
  }
  if (typeof image !== "string" || image.length < 100 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return fail("invalid_image");
  }
  // JPEG files start with FF D8 FF, which is "/9j/" in base64.
  if (!image.startsWith("/9j/")) return fail("invalid_image");

  // 3. Ask Claude. The API key stays on the server and is never returned.
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    console.error("scan-card: ANTHROPIC_API_KEY is not set");
    return fail("scan_failed");
  }
  const anthropic = new Anthropic({ apiKey });

  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: CARD_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      console.error("scan-card: stop_reason", response.stop_reason);
      return fail("scan_failed");
    }
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return fail("scan_failed");

    const parsed = JSON.parse(text.text) as Record<string, unknown>;
    if (parsed.is_business_card !== true) return fail("not_business_card");

    const result: Record<string, string> = {};
    for (const f of FIELDS) {
      const v = parsed[f];
      result[f] = typeof v === "string" ? v.trim().slice(0, 200) : "";
    }
    return json(result);
  } catch (err) {
    // Log details server-side only; the client gets a generic code.
    if (err instanceof Anthropic.APIError) {
      console.error("scan-card: Anthropic API error", err.status, err.name);
    } else {
      console.error("scan-card: unexpected error", err instanceof Error ? err.message : "unknown");
    }
    return fail("scan_failed");
  }
});

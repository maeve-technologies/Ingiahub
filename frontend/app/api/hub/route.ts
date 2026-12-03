// Place at: app/api/hub/route.ts in the Next.js project.
// Env: APPS_SCRIPT_URL, APPS_SCRIPT_API_SECRET
import { createHash, createHmac, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACTIONS = new Set([
  "health", "bootstrap", "requestOtp", "verifyOtp", "registerVisitor", "verifyPin", "checkIn", "checkOut",
  "adminLogin", "adminDashboard", "attendanceList", "visitorList", "setWorkstationStatus", "activeVisits", "forceCheckOut",
  "myStatus", "resetPin", "setVisitorStatus", "presenceToken", "enrollDevice", "unlinkDevice", "tap"
]);
const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

export async function POST(request: NextRequest) {
  const endpoint = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_API_SECRET;
  if (!endpoint || !secret) return fail("The County ICT Hub backend has not been configured yet.", 503);

  const raw = await request.text();
  if (raw.length > 8 * 1024) return fail("Request too large.", 413);
  let payload: Record<string, unknown>;
  try { payload = JSON.parse(raw); } catch { return fail("Invalid request body.", 400); }
  if (!payload || typeof payload !== "object" || !ACTIONS.has(String(payload.action))) return fail("Unknown action.", 400);

  // Opaque per-client key the backend uses to throttle PIN/login guessing. Always overwritten server-side.
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
  payload._c = createHash("sha256").update(secret + ip).digest("hex").slice(0, 24);

  const timestamp = Date.now().toString();
  const nonce = randomUUID();
  const signature = createHmac("sha256", secret).update(`${timestamp}.${nonce}.${JSON.stringify(payload)}`).digest("base64");
  try {
    const upstream = await fetch(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timestamp, nonce, payload, signature }), cache: "no-store", redirect: "follow"
    });
    const text = await upstream.text();
    try { return NextResponse.json(JSON.parse(text), { status: upstream.ok ? 200 : 502 }); }
    catch { return fail("The attendance service returned an unreadable response.", 502); }
  } catch { return fail("Unable to reach the attendance service.", 502); }
}

import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomUUID } from "node:crypto";

export const runtime = "nodejs";

const ACTIONS = new Set([
  "health", "bootstrap", "requestOtp", "verifyOtp", "registerVisitor", "verifyPin", "checkIn", "checkOut",
  "adminLogin", "adminDashboard", "attendanceList", "visitorList", "setWorkstationStatus"
]);
const MAX_BODY = 8 * 1024;
const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

export async function POST(request: NextRequest) {
  const endpoint = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_API_SECRET;
  if (!endpoint || !secret) return fail("The County ICT Hub backend has not been configured yet.", 503);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail("Request too large.", 413);
  let payload: Record<string, unknown>;
  try { payload = JSON.parse(raw); } catch { return fail("Invalid request body.", 400); }
  if (!payload || typeof payload !== "object" || !ACTIONS.has(String(payload.action))) return fail("Unknown action.", 400);

  const timestamp = Date.now().toString();
  const nonce = randomUUID();
  // Apps Script verifies base64(HMAC-SHA256(timestamp.nonce.payload)), so the digest must be base64, not hex.
  const signature = createHmac("sha256", secret).update(`${timestamp}.${nonce}.${JSON.stringify(payload)}`).digest("base64");

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timestamp, nonce, payload, signature }),
      cache: "no-store",
      redirect: "follow"
    });
    const text = await upstream.text();
    try { return NextResponse.json(JSON.parse(text), { status: upstream.ok ? 200 : 502 }); }
    catch { return fail("The attendance service returned an unreadable response.", 502); }
  } catch {
    return fail("Unable to reach the attendance service.", 502);
  }
}

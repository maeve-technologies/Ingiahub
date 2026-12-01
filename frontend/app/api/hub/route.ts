import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const endpoint = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_API_SECRET;
  if (!endpoint || !secret) {
    return NextResponse.json({ ok: false, error: "The County ICT Hub backend has not been configured yet." }, { status: 503 });
  }

  let payload: Record<string, unknown>;
  try { payload = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 }); }

  const timestamp = Date.now().toString();
  const nonce = randomUUID();
  const body = JSON.stringify(payload);
  const message = `${timestamp}.${nonce}.${body}`;
  const signature = createHmac("sha256", secret).update(message).digest("hex");

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timestamp, nonce, payload, signature }),
      cache: "no-store"
    });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to reach the attendance service." }, { status: 502 });
  }
}

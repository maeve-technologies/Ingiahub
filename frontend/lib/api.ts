export async function api<T = Record<string, unknown>>(payload: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/hub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  } catch { throw new Error("No connection. Check your internet and try again."); }
  const json = await res.json().catch(() => ({ ok: false, error: "Unexpected response from the server." }));
  if (!res.ok || json.ok === false) throw new Error(String(json.error || "The request could not be completed."));
  return json.data as T;
}

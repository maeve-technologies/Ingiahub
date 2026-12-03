"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import QrImg from "@/components/QrImg";
import { api } from "@/lib/api";

const KEY = "hubDisplayKey";

// Run this on a screen at the hub entrance. The QR changes every few seconds, so scanning it proves someone is at the hub.
export default function Display() {
  const [key, setKey] = useState("");
  const [input, setInput] = useState("");
  const [tok, setTok] = useState("");
  const [err, setErr] = useState("");
  const [now, setNow] = useState("");

  useEffect(() => { try { setKey(localStorage.getItem(KEY) || ""); } catch {} }, []);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date().toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!key) return;
    let stop = false;
    const load = async () => {
      try { const r = await api<{ token: string }>({ action: "presenceToken", display_key: key }); if (!stop) { setTok(r.token); setErr(""); } }
      catch (e) {
        const m = (e as Error).message;
        if (stop) return;
        setErr(m);
        if (/display key/i.test(m)) { try { localStorage.removeItem(KEY); } catch {} setKey(""); setTok(""); }
      }
    };
    load();
    const i = setInterval(load, 15000);
    return () => { stop = true; clearInterval(i); };
  }, [key]);

  if (!key) return (
    <main><section className="panel"><h2>Hub display</h2>
      <p className="lede">Enter the display key (ICT Hub Setup, Generate hub display key). It is saved on this screen only.</p>
      <div className="field"><label htmlFor="dk">Display key</label><input id="dk" type="password" value={input} onChange={(e) => setInput(e.target.value)} /></div>
      {err && <div className="msg" role="alert">{err}</div>}
      <button className="btn" disabled={!input.trim()} onClick={() => { try { localStorage.setItem(KEY, input.trim()); } catch {} setKey(input.trim()); }}>Start display</button>
    </section></main>
  );
  return (
    <main style={{ textAlign: "center", paddingTop: 28 }}>
      <Image src="/logo.png" alt="M@EVE Technologies" width={110} height={108} priority />
      <h1 style={{ fontSize: 38, margin: "10px 0 2px" }}>County ICT Hub</h1>
      <p className="lede" style={{ fontSize: 22, margin: "0 0 18px" }}>Scan with your phone to check in. Scan again to check out.</p>
      <div style={{ display: "inline-block", padding: 16, border: "3px solid var(--blue)", borderRadius: 20, background: "#fff" }}>
        {tok ? <QrImg path={`/tap?p=${encodeURIComponent(tok)}`} size={340} /> : <div style={{ width: 340, height: 340, display: "grid", placeItems: "center" }}>Loading…</div>}
      </div>
      <p className="lede">{err ? <span style={{ color: "var(--err)" }}>{err}</span> : <>The code refreshes automatically. {now}</>}</p>
      <p className="note" style={{ maxWidth: 560, margin: "0 auto" }}>First time? Open <b>/phone</b> on your phone to link it with an email code. No smartphone? Use the PIN kiosk.</p>
    </main>
  );
}

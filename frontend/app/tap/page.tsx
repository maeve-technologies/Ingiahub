"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { clearDevice, getDevice } from "@/lib/device";

type Res = { action: "CHECK_IN" | "CHECK_OUT"; name: string; workstation_id: string | null; at: string; message: string };
const LAST = "hubLastTap";
const clock = (v: string) => new Date(v).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });

// Opened by scanning the rotating QR on the hub screen. Scan once = check in, scan again = check out.
export default function Tap() {
  const [state, setState] = useState<"working" | "ok" | "err" | "unlinked">("working");
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; ran.current = true;
    const p = new URLSearchParams(window.location.search).get("p") || "";
    // A refresh must never toggle the visit again: show the result we already have for this scan.
    try {
      const o = JSON.parse(sessionStorage.getItem(LAST) || "null");
      if (o && Date.now() - o.t < 120000 && (!p || o.p === p)) { setRes(o.res); setState("ok"); return; }
    } catch {}
    const dev = getDevice();
    if (!dev) { setState("unlinked"); return; }
    api<Res>({ action: "tap", deviceToken: dev, presence: p })
      .then((r) => { setRes(r); setState("ok"); try { sessionStorage.setItem(LAST, JSON.stringify({ p, res: r, t: Date.now() })); } catch {} window.history.replaceState(null, "", "/tap"); })
      .catch((e: Error) => { if (/linked/i.test(e.message)) { clearDevice(); setState("unlinked"); } else { setErr(e.message); setState("err"); } });
  }, []);

  async function unlink() {
    try { await api({ action: "unlinkDevice", deviceToken: getDevice() }); } catch {}
    clearDevice(); setState("unlinked");
  }
  const inn = res?.action === "CHECK_IN";

  return (
    <>
      <header className="topbar"><div className="brand"><Image src="/logo-mark.png" alt="M@EVE Technologies" width={44} height={38} priority /><div>County ICT Hub<small>One-tap check-in</small></div></div></header>
      <main>
        <section className="panel" role="status" aria-live="polite" style={{ textAlign: "center" }}>
          {state === "working" && <><h2>Checking you in…</h2><p className="lede">One moment.</p></>}
          {state === "ok" && res && (<>
            <div className="tapmark" style={{ background: inn ? "var(--green)" : "var(--blue)" }} aria-hidden>{inn ? "✓" : "👋"}</div>
            <h2>{inn ? `Welcome, ${res.name}` : `Goodbye, ${res.name}`}</h2>
            <p className="lede">{inn ? "You’re checked in" : "You’re checked out"} at {clock(res.at)}.</p>
            {inn && <div className="pin-reveal" style={{ letterSpacing: ".05em" }}>{res.workstation_id || "No computer"}</div>}
            <p className="note">{inn ? "Go to this computer. When you leave, scan the QR code on the hub screen again to check out." : "Thanks for visiting the County ICT Hub."}</p>
          </>)}
          {state === "err" && (<><div className="tapmark" style={{ background: "var(--warn)" }} aria-hidden>!</div><h2>Not done</h2><div className="msg" role="alert">{err}</div><p className="note">Scan the QR code on the hub screen again, or ask the attendant for help.</p></>)}
          {state === "unlinked" && (<><h2>Set up this phone</h2><p className="lede">Verify once with an email code, and this phone will check you in and out whenever you scan the hub screen.</p><Link href="/phone" className="btn" style={{ display: "block", textDecoration: "none" }}>Set up this phone</Link></>)}
        </section>
        {state !== "unlinked" && <p className="footer"><button className="back" style={{ margin: 0 }} onClick={unlink}>Not your phone? Unlink it</button></p>}
      </main>
    </>
  );
}

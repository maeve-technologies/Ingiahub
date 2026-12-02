"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type Purpose = { id: string; name: string };
type Workstation = { id: string; name: string; availability: string };
type Boot = { hubName: string; purposes: Purpose[]; workstations: Workstation[] };
type Visitor = { visitor_id: string; full_name: string };
type View = "home" | "pin-in" | "pin-out" | "pick" | "register" | "done";
type Step = "email" | "otp" | "details";

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [boot, setBoot] = useState<Boot | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [online, setOnline] = useState(true);
  const [pin, setPin] = useState("");
  const [token, setToken] = useState("");
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [purposeId, setPurposeId] = useState("");
  const [other, setOther] = useState("");
  const [ws, setWs] = useState("");
  const [done, setDone] = useState<{ text: string; pin?: string } | null>(null);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [form, setForm] = useState({ full_name: "", phone_number: "", sub_county: "", ward: "" });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const loadBoot = useCallback(async () => {
    try { setBoot(await api<Boot>({ action: "bootstrap" })); } catch (e) { setMsg((e as Error).message); }
  }, []);

  useEffect(() => {
    loadBoot();
    const on = () => setOnline(true), off = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearTimeout(timer.current); };
  }, [loadBoot]);

  function reset(next: View = "home") {
    clearTimeout(timer.current);
    setView(next); setMsg(""); setPin(""); setToken(""); setVisitor(null); setPurposeId(""); setOther(""); setWs("");
    setStep("email"); setEmail(""); setOtp(""); setForm({ full_name: "", phone_number: "", sub_county: "", ward: "" });
    if (next === "home") { setDone(null); loadBoot(); }
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true); setMsg("");
    try { await fn(); }
    catch (e) {
      const m = (e as Error).message;
      if (/session expired/i.test(m)) { setToken(""); setPin(""); setView(view === "pick" ? "pin-in" : view); }
      setMsg(m);
    } finally { setBusy(false); }
  }

  function finish(text: string, revealPin?: string) {
    setDone({ text, pin: revealPin }); setView("done"); setPin(""); setToken(""); setMsg("");
    timer.current = setTimeout(() => reset(), revealPin ? 60000 : 12000);
  }

  const verify = (mode: "in" | "out") => run(async () => {
    const r = await api<{ visitor: Visitor; visitorToken: string }>({ action: "verifyPin", pin });
    if (mode === "out") {
      const o = await api<{ message: string; workstation_id: string | null }>({ action: "checkOut", visitorToken: r.visitorToken, method: "PIN" });
      finish(`Goodbye ${r.visitor.full_name.split(" ")[0]}. ${o.message}`);
    } else { setToken(r.visitorToken); setVisitor(r.visitor); setView("pick"); await loadBoot(); }
  });

  const checkIn = () => run(async () => {
    const o = await api<{ message: string; workstation_id: string | null }>({
      action: "checkIn", visitorToken: token, purpose_id: purposeId, workstation_id: ws, other_purpose: other, method: "PIN"
    });
    finish(`${o.message} ${o.workstation_id ? "Please go to " + o.workstation_id + "." : "Ask the attendant for a computer."}`);
  });

  const sendOtp = () => run(async () => {
    await api({ action: "requestOtp", email: email.trim(), purpose: "registration" });
    setStep("otp");
  });
  const checkOtp = () => run(async () => {
    const r = await api<{ visitorExists: boolean; visitorToken: string }>({ action: "verifyOtp", email: email.trim(), otp });
    if (r.visitorExists) { reset("pin-in"); setMsg("This email is already registered. Enter your PIN to check in."); return; }
    setToken(r.visitorToken); setStep("details");
  });
  const register = () => run(async () => {
    const r = await api<{ pin: string; message: string }>({ action: "registerVisitor", mode: "self", visitorToken: token, email: email.trim(), ...form });
    finish(r.message, r.pin);
  });

  // Kiosk safety: return to the home screen after 90s of inactivity so nobody's session is left open.
  useEffect(() => {
    if (view === "home" || view === "done") return;
    let t = setTimeout(() => reset(), 90000);
    const bump = () => { clearTimeout(t); t = setTimeout(() => reset(), 90000); };
    const evs = ["pointerdown", "keydown"] as const;
    evs.forEach((e) => window.addEventListener(e, bump));
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, bump)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const selectedPurpose = boot?.purposes.find((p) => p.id === purposeId);
  const needsOther = selectedPurpose?.name === "Other";
  const canIn = !!purposeId && (!needsOther || other.trim().length > 1);

  const Msg = () => (msg ? <div className="msg" role="alert">{msg}</div> : null);
  const Back = () => <button className="back" onClick={() => reset()}>← Back to home</button>;
  const PinField = () => (
    <div className="field"><label htmlFor="pin">Six-digit visitor PIN</label>
      <input id="pin" className="pin" value={pin} inputMode="numeric" autoComplete="off" maxLength={6} placeholder="••••••"
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
  );
  const input = (id: keyof typeof form, label: string, type = "text", ph = "") => (
    <div className="field"><label htmlFor={id}>{label}</label>
      <input id={id} type={type} placeholder={ph} value={form[id]} onChange={(e) => setForm({ ...form, [id]: e.target.value })} /></div>
  );

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <Image src="/logo-mark.png" alt="M@EVE Technologies" width={44} height={38} priority />
          <div>{boot?.hubName ?? "County ICT Hub"}<small>Visitor services · by M@EVE Technologies</small></div>
        </div>
        <div className="row" style={{ gap: 14 }}><div className={"net" + (online ? "" : " off")} role="status">{online ? "Online" : "Offline"}</div><Link href="/admin" className="sm">Staff sign in</Link></div>
      </header>

      <main>
        {view === "home" && (<>
          <section className="hero">
            <div>
              <h1>Sign in, pick a computer, get to work.</h1>
              <p>Check in with your personal PIN and choose any free workstation. New here? Register in a minute and get your own PIN.</p>
            </div>
            <div className="logo-stage"><Image src="/logo.png" alt="M@EVE Technologies logo" width={281} height={277} priority /></div>
          </section>
          <Msg />
          <section className="choices" aria-label="Choose an option">
            <button className="choice" style={{ "--c": "var(--green)" } as React.CSSProperties} onClick={() => { reset("pin-in"); }}><strong>Check in</strong><span>Use your visitor PIN, then choose your purpose and a free computer.</span></button>
            <button className="choice" style={{ "--c": "var(--cyan)" } as React.CSSProperties} onClick={() => reset("register")}><strong>I’m new here</strong><span>Verify your email address and receive your personal PIN.</span></button>
            <button className="choice" style={{ "--c": "var(--blue)" } as React.CSSProperties} onClick={() => reset("pin-out")}><strong>Check out</strong><span>Finished? Enter your PIN to free up your computer.</span></button>
          </section>
        </>)}

        {(view === "pin-in" || view === "pin-out") && (
          <section className="panel"><Back />
            <h2>{view === "pin-in" ? "Check in" : "Check out"}</h2>
            <p className="lede">Enter the PIN you received when you registered.</p>
            <PinField /><Msg />
            <button className="btn" disabled={busy || pin.length !== 6} onClick={() => verify(view === "pin-in" ? "in" : "out")}>{busy ? "Checking…" : view === "pin-in" ? "Continue" : "Check out"}</button>
            <p className="note">Forgot your PIN? Ask the hub attendant to help you.</p>
          </section>
        )}

        {view === "pick" && boot && (
          <section className="panel"><Back />
            <h2>Welcome, {visitor?.full_name.split(" ")[0]}</h2>
            <p className="lede">Tell us why you’re here and pick a free computer.</p>
            <div className="field"><label htmlFor="purpose">Purpose of visit</label>
              <select id="purpose" value={purposeId} onChange={(e) => setPurposeId(e.target.value)}>
                <option value="">Select a purpose</option>
                {boot.purposes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></div>
            {needsOther && <div className="field"><label htmlFor="other">Describe your visit</label><input id="other" value={other} onChange={(e) => setOther(e.target.value)} /></div>}
            <div className="field" style={{ marginBottom: 0 }}><label>Computer ({boot.workstations.filter((w) => w.availability === "AVAILABLE").length} free)</label></div>
            <div className="grid" role="group" aria-label="Workstations">
              {boot.workstations.map((w) => (
                <button key={w.id} className="pc" aria-pressed={ws === w.id} disabled={w.availability !== "AVAILABLE"}
                  aria-label={`${w.name}, ${w.availability.toLowerCase()}`} onClick={() => setWs(ws === w.id ? "" : w.id)}>{w.id.replace("PC-", "")}</button>
              ))}
            </div>
            <div className="legend"><span>Tap a number to select it</span><span>Dashed = in use or unavailable</span></div>
            <Msg />
            <button className="btn" disabled={busy || !canIn} onClick={checkIn}>{busy ? "Checking in…" : ws ? `Check in at PC-${ws.slice(3)}` : "Check in without a computer"}</button>
          </section>
        )}

        {view === "register" && (
          <section className="panel"><Back />
            <h2>Register as a visitor</h2>
            {step === "email" && (<>
              <p className="lede">We’ll email a six-digit verification code to confirm it’s you.</p>
              <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <Msg /><button className="btn" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())} onClick={sendOtp}>{busy ? "Sending…" : "Send code"}</button>
            </>)}
            {step === "otp" && (<>
              <p className="lede">Enter the six-digit code we emailed to {email}. It expires in 5 minutes. Check your spam folder if you don’t see it.</p>
              <div className="field"><label htmlFor="otp">Verification code</label><input id="otp" className="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
              <Msg /><button className="btn" disabled={busy || otp.length !== 6} onClick={checkOtp}>{busy ? "Verifying…" : "Verify"}</button>
              <button className="btn ghost" disabled={busy} onClick={() => { setStep("email"); setOtp(""); setMsg(""); }}>Use a different email</button>
            </>)}
            {step === "details" && (<>
              <p className="lede">Email verified. Tell us a little about you.</p>
              {input("full_name", "Full name")}{input("phone_number", "Mobile number (optional)", "tel", "07XXXXXXXX")}
              {input("sub_county", "Sub-county (optional)")}{input("ward", "Ward (optional)")}
              <Msg /><button className="btn" disabled={busy || form.full_name.trim().length < 2} onClick={register}>{busy ? "Registering…" : "Complete registration"}</button>
            </>)}
          </section>
        )}

        {view === "done" && done && (
          <section className="panel" role="status">
            <h2>All done</h2>
            <div className="msg ok">{done.text}</div>
            {done.pin && (<>
              <div className="pin-reveal" aria-label={`Your PIN is ${done.pin.split("").join(" ")}`}>{done.pin}</div>
              <p className="note">Write this PIN down now. It is shown only once and is how you will check in and out.</p>
            </>)}
            <button className="btn" onClick={() => reset()}>Finish</button>
          </section>
        )}

        <div className="footer">County ICT Hub · Powered by M@EVE Technologies · <Link href="/admin">Staff</Link></div>
      </main>
    </>
  );
}

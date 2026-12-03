"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { getDevice, setDevice } from "@/lib/device";
import QrImg from "@/components/QrImg";

type Purpose = { id: string; name: string };
type Workstation = { id: string; name: string; availability: string };
type Boot = { hubName: string; purposes: Purpose[]; workstations: Workstation[] };
type Visitor = { visitor_id: string; full_name: string };
type Active = { workstation_id: string | null; check_in_at: string } | null;
type Who = { visitor: Visitor; visitorToken: string; activeVisit: Active };
type View = "home" | "pin-in" | "pin-out" | "login" | "pick" | "active" | "register" | "done";
type Step = "email" | "otp" | "details";

const SKEY = "hubVisitorSession";
const first = (n: string) => n.split(" ")[0];
const clock = (v: string) => new Date(v).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });
const emailOk = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());

// Defined OUTSIDE Kiosk on purpose: components created inside another component are rebuilt on every
// keystroke, which makes inputs lose focus after one character.
function Msg({ text }: { text: string }) { return text ? <div className="msg" role="alert">{text}</div> : null; }
function Digits({ id, label, value, onChange, plain }: { id: string; label: string; value: string; onChange: (v: string) => void; plain?: boolean }) {
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <input id={id} className="pin" value={value} inputMode="numeric" autoComplete={plain ? "one-time-code" : "off"} maxLength={6} placeholder="••••••" autoFocus
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
  );
}
function Field({ id, label, value, onChange, type = "text", ph = "", auto, im }: { id: string; label: string; value: string; onChange: (v: string) => void; type?: string; ph?: string; auto?: string; im?: React.HTMLAttributes<HTMLInputElement>["inputMode"] }) {
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <input id={id} type={type} placeholder={ph} autoComplete={auto} inputMode={im} value={value} onChange={(e) => onChange(e.target.value)} /></div>
  );
}

export default function Kiosk({ mode }: { mode: "kiosk" | "phone" }) {
  const phone = mode === "phone";
  const [view, setView] = useState<View>("home");
  const [boot, setBoot] = useState<Boot | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [online, setOnline] = useState(true);
  const [pin, setPin] = useState("");
  const [token, setToken] = useState("");
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [active, setActive] = useState<Active>(null);
  const [purposeId, setPurposeId] = useState("");
  const [other, setOther] = useState("");
  const [ws, setWs] = useState("");
  const [done, setDone] = useState<{ text: string; pin?: string } | null>(null);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [form, setForm] = useState({ full_name: "", phone_number: "", sub_county: "", ward: "", id_number: "", age_group: "ADULT" });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [linked, setLinked] = useState(false);

  const loadBoot = useCallback(async () => {
    try { setBoot(await api<Boot>({ action: "bootstrap" })); } catch (e) { setMsg((e as Error).message); }
  }, []);

  function reset(next: View = "home") {
    clearTimeout(timer.current);
    setView(next); setMsg(""); setPin(""); setToken(""); setVisitor(null); setActive(null); setPurposeId(""); setOther(""); setWs("");
    setStep("email"); setEmail(""); setOtp(""); setForm({ full_name: "", phone_number: "", sub_county: "", ward: "", id_number: "", age_group: "ADULT" });
    if (next === "home") { setDone(null); loadBoot(); }
  }
  function signOut() { try { sessionStorage.removeItem(SKEY); } catch {} reset(); }

  function enter(w: Who) {
    setToken(w.visitorToken); setVisitor(w.visitor); setActive(w.activeVisit); setMsg("");
    setView(w.activeVisit ? "active" : "pick");
    if (phone) { try { sessionStorage.setItem(SKEY, JSON.stringify({ token: w.visitorToken })); } catch {} }
    if (!w.activeVisit) loadBoot();
  }
  async function resume() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SKEY) || "null");
      if (!s?.token) return false;
      const r = await api<{ visitor: Visitor; activeVisit: Active }>({ action: "myStatus", visitorToken: s.token });
      enter({ visitor: r.visitor, visitorToken: s.token, activeVisit: r.activeVisit });
      return true;
    } catch { try { sessionStorage.removeItem(SKEY); } catch {} return false; }
  }

  useEffect(() => {
    loadBoot();
    if (phone) { resume(); if (getDevice()) setLinked(true); }
    const on = () => setOnline(true), off = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shared kiosk: return to home after 90s of inactivity so nobody's session is left open. Not used on a personal phone.
  useEffect(() => {
    if (phone || view === "home" || view === "done") return;
    let t = setTimeout(() => reset(), 90000);
    const bump = () => { clearTimeout(t); t = setTimeout(() => reset(), 90000); };
    const evs = ["pointerdown", "keydown"] as const;
    evs.forEach((e) => window.addEventListener(e, bump));
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, bump)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setMsg("");
    try { await fn(); }
    catch (e) {
      const m = (e as Error).message;
      if (/session expired/i.test(m)) { try { sessionStorage.removeItem(SKEY); } catch {} setToken(""); setPin(""); setView(phone ? "login" : "pin-in"); setStep("email"); }
      setMsg(m);
    } finally { setBusy(false); }
  }
  function finish(text: string, revealPin?: string) {
    setDone({ text, pin: revealPin }); setView("done"); setPin(""); setToken(""); setMsg("");
    timer.current = setTimeout(() => reset(), revealPin ? 60000 : 15000);
  }

  const verifyPin = (m: "in" | "out") => run(async () => {
    const r = await api<Who>({ action: "verifyPin", pin });
    if (m === "out") {
      if (!r.activeVisit) throw new Error("You are not checked in right now.");
      const o = await api<{ message: string }>({ action: "checkOut", visitorToken: r.visitorToken, method: "PIN" });
      finish(`Goodbye ${first(r.visitor.full_name)}. ${o.message}`);
    } else enter(r);
  });
  const checkOut = () => run(async () => {
    const o = await api<{ message: string }>({ action: "checkOut", visitorToken: token, method: phone ? "EMAIL" : "PIN" });
    try { sessionStorage.removeItem(SKEY); } catch {}
    finish(`Goodbye ${first(visitor?.full_name || "")}. ${o.message}`);
  });
  const checkIn = () => run(async () => {
    const o = await api<{ message: string; workstation_id: string | null }>({
      action: "checkIn", visitorToken: token, purpose_id: purposeId, workstation_id: ws, other_purpose: other, method: phone ? "EMAIL" : "PIN"
    });
    finish(`${o.message} ${o.workstation_id ? "Please go to " + o.workstation_id + "." : "Ask the attendant for a computer."}${phone ? " Open this page again when you leave to check out." : ""}`);
  });

  const sendLoginCode = () => run(async () => { await api({ action: "requestOtp", email: email.trim() }); setStep("otp"); });
  async function link(vt: string) {
    try { const r = await api<{ deviceToken: string }>({ action: "enrollDevice", visitorToken: vt, label: navigator.userAgent.slice(0, 60) }); setDevice(r.deviceToken); setLinked(true); } catch { /* linking is optional */ }
  }
  const checkLoginCode = () => run(async () => {
    const r = await api<Who & { visitorExists: boolean }>({ action: "verifyOtp", email: email.trim(), otp });
    if (!r.visitorExists) throw new Error("No visitor profile found for this email. Please register first.");
    enter(r);
    if (phone) await link(r.visitorToken);
  });
  const sendRegCode = () => run(async () => { await api({ action: "requestOtp", email: email.trim(), purpose: "registration" }); setStep("otp"); });
  const checkRegCode = () => run(async () => {
    const r = await api<{ visitorExists: boolean; visitorToken: string }>({ action: "verifyOtp", email: email.trim(), otp });
    if (r.visitorExists) { reset(phone ? "login" : "pin-in"); setMsg("This email is already registered. Sign in instead."); return; }
    setToken(r.visitorToken); setStep("details");
  });
  const register = () => run(async () => {
    const r = await api<{ pin: string; message: string; visitorToken?: string }>({ action: "registerVisitor", mode: "self", visitorToken: token, email: email.trim(), ...form });
    if (phone && r.visitorToken) await link(r.visitorToken);
    finish(r.message, r.pin);
  });
  async function openLogin() { if (!(await resume())) { reset("login"); } }

  const needsOther = boot?.purposes.find((p) => p.id === purposeId)?.name === "Other";
  const canIn = !!purposeId && (!needsOther || other.trim().length > 1);
  const back = <button className="back" onClick={() => reset()}>← Back to home</button>;
  const notYou = <button className="back" onClick={() => (phone ? signOut() : reset())}>Not you? Start over</button>;
  const emailStep = (onSend: () => void, onVerify: () => void, intro: string) => (<>
    {step === "email" && (<>
      <p className="lede">{intro}</p>
      <Field id="email" label="Email address" type="email" auto="email" ph="name@example.com" value={email} onChange={setEmail} />
      <Msg text={msg} /><button className="btn" disabled={busy || !emailOk(email)} onClick={onSend}>{busy ? "Sending…" : "Send code"}</button>
    </>)}
    {step === "otp" && (<>
      <p className="lede">Enter the six-digit code we emailed to {email}. It expires in 5 minutes. Check your spam folder if you don’t see it.</p>
      <Digits id="otp" label="Verification code" plain value={otp} onChange={setOtp} />
      <Msg text={msg} /><button className="btn" disabled={busy || otp.length !== 6} onClick={onVerify}>{busy ? "Verifying…" : "Verify"}</button>
      <button className="btn ghost" disabled={busy} onClick={() => { setStep("email"); setOtp(""); setMsg(""); }}>Use a different email</button>
    </>)}
  </>);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <Image src="/logo-mark.png" alt="M@EVE Technologies" width={44} height={38} priority />
          <div>{boot?.hubName ?? "County ICT Hub"}<small>Visitor services · by M@EVE Technologies</small></div>
        </div>
        <div className="row" style={{ gap: 14 }}>
          <div className={"net" + (online ? "" : " off")} role="status">{online ? "Online" : "Offline"}</div>
          {!phone && <Link href="/admin" className="sm">Staff sign in</Link>}
        </div>
      </header>

      <main>
        {view === "home" && (<>
          <section className="hero">
            <div>
              <h1>{phone ? "Check in or out from your phone." : "Sign in, pick a computer, get to work."}</h1>
              <p>{phone ? "We’ll email you a code to confirm it’s you. No smartphone? Use your PIN at the hub’s kiosk." : "Check in with your personal PIN, or scan the QR code with your phone. New here? Register in a minute."}</p>
            </div>
            <div className="logo-stage"><Image src="/logo.png" alt="M@EVE Technologies logo" width={281} height={277} priority /></div>
          </section>
          <Msg text={msg} />
          {phone && linked && <p className="note" style={{ marginTop: 0, marginBottom: 16 }}>This phone is linked. Scan the QR code on the hub screen to check in or out in one step.</p>}
          <section className="choices" aria-label="Choose an option">
            {phone ? (<>
              <button className="choice" style={{ "--c": "var(--green)" } as React.CSSProperties} onClick={openLogin}><strong>Check in or out</strong><span>Verify with an email code, then pick a computer or check out.</span></button>
              <button className="choice" style={{ "--c": "var(--cyan)" } as React.CSSProperties} onClick={() => reset("register")}><strong>I’m new here</strong><span>Verify your email and receive your personal PIN.</span></button>
            </>) : (<>
              <button className="choice" style={{ "--c": "var(--green)" } as React.CSSProperties} onClick={() => reset("pin-in")}><strong>Check in with PIN</strong><span>Use your visitor PIN, then choose your purpose and a free computer.</span></button>
              <button className="choice" style={{ "--c": "var(--cyan)" } as React.CSSProperties} onClick={() => reset("register")}><strong>I’m new here</strong><span>Verify your email address and receive your personal PIN.</span></button>
              <button className="choice" style={{ "--c": "var(--blue)" } as React.CSSProperties} onClick={() => reset("pin-out")}><strong>Check out with PIN</strong><span>Finished? Enter your PIN to free up your computer.</span></button>
            </>)}
          </section>
          {!phone && (
            <aside className="qrpanel">
              <QrImg path="/phone" size={132} />
              <div><h3>Have a smartphone?</h3><p>Scan this code to check in or out from your phone, no PIN needed. Use the PIN buttons if you don’t have a phone.</p></div>
            </aside>
          )}
        </>)}

        {(view === "pin-in" || view === "pin-out") && (
          <section className="panel">{back}
            <h2>{view === "pin-in" ? "Check in" : "Check out"}</h2>
            <p className="lede">Enter your personal PIN. Never share it with anyone.</p>
            <Digits id="pin" label="Six-digit visitor PIN" value={pin} onChange={setPin} />
            <Msg text={msg} />
            <button className="btn" disabled={busy || pin.length !== 6} onClick={() => verifyPin(view === "pin-in" ? "in" : "out")}>{busy ? "Checking…" : view === "pin-in" ? "Continue" : "Check out"}</button>
            <p className="note">Forgot your PIN, or think someone else knows it? Ask the hub attendant for a new one.</p>
          </section>
        )}

        {view === "login" && (
          <section className="panel">{back}<h2>Verify it’s you</h2>
            {emailStep(sendLoginCode, checkLoginCode, "Enter the email address you registered with. We’ll link this phone, so next time you can just scan the QR code on the hub screen.")}
            <p className="note">No email on file? Use your PIN at the hub’s kiosk instead.</p>
          </section>
        )}

        {view === "active" && active && (
          <section className="panel" role="status">{notYou}
            <h2>You’re already checked in</h2>
            <p className="lede">{first(visitor?.full_name || "")}, you’ve been on <b>{active.workstation_id || "no assigned computer"}</b> since {clock(active.check_in_at)}.</p>
            <div className="note" style={{ marginTop: 0 }}>To use a different computer, check out first, then check in again.</div>
            {linked && <p className="note">This phone is linked. Next time, just scan the QR code on the hub screen to check in or out in one step.</p>}
            <Msg text={msg} />
            <button className="btn" disabled={busy} onClick={checkOut}>{busy ? "Checking out…" : "Check out now"}</button>
            <button className="btn ghost" onClick={() => (phone ? signOut() : reset())}>Stay checked in</button>
          </section>
        )}

        {view === "pick" && boot && (
          <section className="panel">{notYou}
            <h2>Welcome, {first(visitor?.full_name || "")}</h2>
            <p className="lede">Tell us why you’re here and pick a free computer.</p>
            {linked && <p className="note">This phone is linked. Next time, just scan the QR code on the hub screen to check in or out in one step.</p>}
            <div className="field"><label htmlFor="purpose">Purpose of visit</label>
              <select id="purpose" value={purposeId} onChange={(e) => setPurposeId(e.target.value)}>
                <option value="">Select a purpose</option>
                {boot.purposes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></div>
            {needsOther && <Field id="other" label="Describe your visit" value={other} onChange={setOther} />}
            <div className="field" style={{ marginBottom: 0 }}><label>Computer ({boot.workstations.filter((w) => w.availability === "AVAILABLE").length} free)</label></div>
            <div className="grid" role="group" aria-label="Workstations">
              {boot.workstations.map((w) => (
                <button key={w.id} className="pc" aria-pressed={ws === w.id} disabled={w.availability !== "AVAILABLE"}
                  aria-label={`${w.name}, ${w.availability.toLowerCase()}`} onClick={() => setWs(ws === w.id ? "" : w.id)}>{w.id.replace("PC-", "")}</button>
              ))}
            </div>
            <div className="legend"><span>Tap a number to select it</span><span>Dashed = in use or unavailable</span></div>
            <Msg text={msg} />
            <button className="btn" disabled={busy || !canIn} onClick={checkIn}>{busy ? "Checking in…" : ws ? `Check in at PC-${ws.slice(3)}` : "Check in without a computer"}</button>
          </section>
        )}

        {view === "register" && (
          <section className="panel">{back}<h2>Register as a visitor</h2>
            {step !== "details" && emailStep(sendRegCode, checkRegCode, "We’ll email a six-digit verification code to confirm it’s you." + (phone ? " This phone will also be linked for one-tap check-in." : ""))}
            {step === "details" && (<>
              <p className="lede">Email verified. Tell us a little about you.</p>
              <Field id="full_name" label="Full name" value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} />
              <div className="field"><label htmlFor="age_group">Age group</label>
                <select id="age_group" value={form.age_group} onChange={(e) => setForm({ ...form, age_group: e.target.value })}>
                  <option value="ADULT">I am 18 or older</option><option value="MINOR">I am under 18</option></select></div>
              {form.age_group === "ADULT" && <Field id="id_number" label="National ID number" im="numeric" ph="e.g. 12345678" value={form.id_number} onChange={(v) => setForm({ ...form, id_number: v.replace(/\D/g, "").slice(0, 8) })} />}
              <Field id="phone_number" label="Mobile number (optional)" type="tel" ph="07XXXXXXXX" value={form.phone_number} onChange={(v) => setForm({ ...form, phone_number: v })} />
              <Field id="sub_county" label="Sub-county (optional)" value={form.sub_county} onChange={(v) => setForm({ ...form, sub_county: v })} />
              <Field id="ward" label="Ward (optional)" value={form.ward} onChange={(v) => setForm({ ...form, ward: v })} />
              <Msg text={msg} /><button className="btn" disabled={busy || form.full_name.trim().length < 2 || (form.age_group === "ADULT" && !/^\d{7,8}$/.test(form.id_number))} onClick={register}>{busy ? "Registering…" : "Complete registration"}</button>
              <p className="note">Your ID number is used only to identify you at the hub and is kept confidential. Under 18? Choose “under 18” and no ID is needed.</p>
            </>)}
          </section>
        )}

        {view === "done" && done && (
          <section className="panel" role="status">
            <h2>All done</h2>
            <div className="msg ok">{done.text}</div>
            {linked && <p className="note">This phone is linked. Next time, just scan the QR code on the hub screen to check in or out in one step.</p>}
            {done.pin && (<>
              <div className="pin-reveal" aria-label={`Your PIN is ${done.pin.split("").join(" ")}`}>{done.pin}</div>
              <p className="note">Write this PIN down now. It is shown only once. It is personal: anyone who has it can check in as you.</p>
            </>)}
            <button className="btn" onClick={() => reset()}>Finish</button>
          </section>
        )}

        <div className="footer">County ICT Hub · Powered by M@EVE Technologies{!phone && <> · <Link href="/admin">Staff</Link></>}</div>
      </main>
    </>
  );
}

"use client";
import { useState } from "react";

type View = "home" | "pin" | "register" | "lookup";
type ApiReply = { ok?: boolean; message?: string; error?: string; [key: string]: unknown };

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [purpose, setPurpose] = useState("Training");
  const [result, setResult] = useState<ApiReply | null>(null);

  async function callApi(action: string, payload: Record<string, unknown>) {
    setBusy(true); setMessage(""); setResult(null);
    try {
      const response = await fetch("/api/hub", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload })
      });
      const data = await response.json() as ApiReply;
      if (!response.ok || data.ok === false) throw new Error(String(data.error || data.message || "The request could not be completed."));
      setResult(data); setMessage(String(data.message || "Request completed."));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Connection error. Please try again.");
    } finally { setBusy(false); }
  }

  function go(next: View) { setMessage(""); setResult(null); setView(next); }

  return <div className="shell">
    <header className="topbar">
      <div className="brand"><div className="brandmark">ICT</div><div>COUNTY ICT HUB<small>VISITOR SERVICES</small></div></div>
      <div className="status">● Visitor services portal</div>
    </header>
    <main>
      {view === "home" ? <>
        <section className="hero">
          <div><div className="eyebrow">Welcome to the County ICT Hub</div><h1>Learn. Connect.<br/>Get things done.</h1><p>Register your visit, check in, and choose an available computer. If you have visited before, use your personal PIN to get started.</p></div>
          <div className="hero-panel"><strong>Your digital access point</strong><p>Simple visitor check-in and workstation allocation for the County ICT Hub.</p><div className="number">01 — 50</div></div>
        </section>
        <h3 className="section-label">How would you like to continue?</h3>
        <section className="cards">
          <button className="action-card" onClick={() => go("register")}><div className="iconbox">＋</div><strong>I'm a new visitor</strong><span>Register your details and receive your personal visitor PIN.</span><div className="arrow">Start registration →</div></button>
          <button className="action-card" onClick={() => go("pin")}><div className="iconbox">⌑</div><strong>I have a visitor PIN</strong><span>Returning visitors can use their PIN to continue with check-in.</span><div className="arrow">Enter my PIN →</div></button>
          <button className="action-card" onClick={() => go("lookup")}><div className="iconbox">▦</div><strong>Scan the QR code</strong><span>Use your phone to open the visitor check-in service.</span><div className="arrow">Continue on phone →</div></button>
        </section>
      </> : <section className="panel">
        <button className="back" onClick={() => go("home")}>← Back to home</button>
        {view === "register" && <>
          <div className="eyebrow">New visitor</div><h2>Register your visit</h2><p>Enter your details below. Your registration will be saved when the backend is connected and the required verification is enabled.</p>
          <div className="field"><label>Full name</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name"/></div>
          <div className="field"><label>Mobile number</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="e.g. 07XXXXXXXX" inputMode="tel"/></div>
          <div className="field"><label>Email address (optional)</label><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" type="email"/></div>
          <div className="field"><label>Purpose of visit</label><select value={purpose} onChange={e=>setPurpose(e.target.value)}><option>Training</option><option>Internet access</option><option>Computer use</option><option>Digital services</option><option>Research</option><option>Other</option></select></div>
          <button className="primary" disabled={busy || !name.trim() || !phone.trim()} onClick={()=>callApi("registerVisitor",{mode:"self",name,phone,email,purpose})}>{busy?"Please wait…":"Continue registration"}</button>
        </>}
        {view === "pin" && <>
          <div className="eyebrow">Returning visitor</div><h2>Enter your visitor PIN</h2><p>Use the six-digit personal PIN given to you when you registered.</p>
          <div className="field"><label>Visitor PIN</label><input value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="••••••" inputMode="numeric" maxLength={6}/></div>
          <button className="primary" disabled={busy || pin.length !== 6} onClick={()=>callApi("verifyPin",{pin})}>{busy?"Checking…":"Verify PIN"}</button>
        </>}
        {view === "lookup" && <>
          <div className="eyebrow">Phone check-in</div><h2>Continue on your phone</h2><p>Scan the official County ICT Hub QR code displayed at the entrance. This starter page is the destination for that QR code; phone verification will be enabled when the SMS provider and backend are configured.</p>
          <div className="notice">QR scanning and one-time SMS verification are not active yet. Please use the visitor PIN option or ask a staff member for assistance during setup.</div>
        </>}
        {message && <div className={"message" + (result ? " ok" : "")}>{message}</div>}
        {result && <div className="notice">The backend returned a response. The next screen and workstation selection will be connected as the backend integration is completed.</div>}
      </section>}
      <div className="footer">County ICT Hub · Visitor Attendance & Workstation Services</div>
    </main>
  </div>;
}

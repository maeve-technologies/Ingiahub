"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

type Staff = { full_name: string; role: string };
type Row = Record<string, string>;
type Tab = "present" | "register" | "visits" | "visitors";
const KEY = "hubStaffSession";
const fmt = (v?: string) => (v ? new Date(v).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "—");

export default function Admin() {
  const [token, setToken] = useState("");
  const [staff, setStaff] = useState<Staff | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<Tab>("present");
  const [stats, setStats] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ full_name: "", phone_number: "", email: "", sub_county: "", ward: "", id_number: "", age_group: "ADULT" });
  const [newPin, setNewPin] = useState("");
  const [reveal, setReveal] = useState<{ name: string; pin: string } | null>(null);

  useEffect(() => {
    try { const s = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (s) { setToken(s.token); setStaff(s.staff); } } catch {}
    setReady(true);
  }, []);

  const logout = useCallback((m = "") => { sessionStorage.removeItem(KEY); setToken(""); setStaff(null); setMsg(m); }, []);
  const guard = useCallback((e: unknown) => {
    const m = (e as Error).message;
    if (/session|expired|permission|authori/i.test(m)) logout("Your session expired. Please sign in again."); else setMsg(m);
  }, [logout]);

  const load = useCallback(async () => {
    if (!token) return;
    setMsg("");
    try {
      setStats(await api<Record<string, number>>({ action: "adminDashboard", staffToken: token }));
      if (tab === "present") setRows(await api<Row[]>({ action: "activeVisits", staffToken: token }));
      if (tab === "visits") { const r = await api<Row[] | { rows: Row[] }>({ action: "attendanceList", staffToken: token }); setRows(Array.isArray(r) ? r : r.rows); }
      if (tab === "visitors") { const r = await api<Row[] | { rows: Row[] }>({ action: "visitorList", staffToken: token, query: q }); setRows(Array.isArray(r) ? r : r.rows); }
    } catch (e) { guard(e); }
  }, [token, tab, q, guard]);
  useEffect(() => { if (tab !== "register") load(); }, [load, tab]);

  async function login() {
    setBusy(true); setMsg("");
    try {
      const r = await api<{ staff: Staff; staffToken: string }>({ action: "adminLogin", email, password });
      sessionStorage.setItem(KEY, JSON.stringify({ token: r.staffToken, staff: r.staff }));
      setToken(r.staffToken); setStaff(r.staff); setPassword("");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  async function checkout(id: string) {
    setBusy(true);
    try { await api({ action: "forceCheckOut", staffToken: token, attendance_id: id }); setOk("Visitor checked out."); await load(); }
    catch (e) { guard(e); } finally { setBusy(false); }
  }
  async function register() {
    setBusy(true); setMsg(""); setNewPin("");
    try {
      const r = await api<{ pin: string }>({ action: "registerVisitor", mode: "staff", staffToken: token, ...form });
      setNewPin(r.pin); setForm({ full_name: "", phone_number: "", email: "", sub_county: "", ward: "", id_number: "", age_group: "ADULT" });
    } catch (e) { guard(e); } finally { setBusy(false); }
  }
  async function resetPin(id: string, name: string) {
    if (!window.confirm(`Issue a new PIN for ${name}? Their old PIN stops working immediately.`)) return;
    setBusy(true); setMsg(""); setOk("");
    try { const r = await api<{ pin: string }>({ action: "resetPin", staffToken: token, visitor_id: id }); setReveal({ name, pin: r.pin }); }
    catch (e) { guard(e); } finally { setBusy(false); }
  }
  async function setStatus(id: string, status: string) {
    setBusy(true); setMsg(""); setOk("");
    try { await api({ action: "setVisitorStatus", staffToken: token, visitor_id: id, status }); setOk(status === "ACTIVE" ? "Visitor reactivated." : "Visitor suspended."); await load(); }
    catch (e) { guard(e); } finally { setBusy(false); }
  }
  const f = (k: keyof typeof form, label: string, full = false, type = "text") => (
    <div className={"field" + (full ? " full" : "")}><label htmlFor={k}>{label}</label>
      <input id={k} type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
  );
  const Msg = () => (<>{msg && <div className="msg" role="alert">{msg}</div>}{ok && <div className="msg ok" role="status">{ok}</div>}</>);

  if (!ready) return null;
  return (
    <>
      <header className="topbar">
        <div className="brand"><Image src="/logo-mark.png" alt="M@EVE Technologies" width={44} height={38} /><div>Staff console<small>County ICT Hub</small></div></div>
        <div className="row" style={{ gap: 14 }}>
          {staff && <span className="net">{staff.full_name}</span>}
          {staff ? <button className="sm" onClick={() => logout()}>Sign out</button> : <Link href="/" className="net">Visitor screen</Link>}
        </div>
      </header>
      <main>
        {!token ? (
          <section className="panel">
            <h2>Staff sign in</h2><p className="lede">For hub attendants and administrators.</p>
            <div className="field"><label htmlFor="em">Email</label><input id="em" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="field"><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && email && password && login()} /></div>
            <Msg /><button className="btn" disabled={busy || !email || !password} onClick={login}>{busy ? "Signing in…" : "Sign in"}</button>
          </section>
        ) : (<>
          <section className="stats" aria-label="Today">
            <div className="stat" style={{ "--c": "var(--green)" } as React.CSSProperties}><b>{stats.currentlyPresent ?? "–"}</b><span>In the hub now</span></div>
            <div className="stat" style={{ "--c": "var(--cyan)" } as React.CSSProperties}><b>{stats.todayVisits ?? "–"}</b><span>Visits today</span></div>
            <div className="stat" style={{ "--c": "var(--lime)" } as React.CSSProperties}><b>{stats.totalWorkstations === undefined ? "–" : stats.totalWorkstations - (stats.occupiedWorkstations ?? 0)}</b><span>Free computers</span></div>
            <div className="stat"><b>{stats.newRegistrations ?? "–"}</b><span>New visitors today</span></div>
          </section>
          <div className="tabs" role="tablist">
            {([["present", "Present now"], ["register", "Register visitor"], ["visits", "Recent visits"], ["visitors", "Visitors"]] as [Tab, string][]).map(([t, l]) => (
              <button key={t} role="tab" className="tab" aria-selected={tab === t} onClick={() => { setTab(t); setRows([]); setMsg(""); setOk(""); setNewPin(""); setReveal(null); }}>{l}</button>
            ))}
          </div>
          <Msg />
          {tab === "present" && <div className="tablewrap"><table><thead><tr><th>Visitor</th><th>Computer</th><th>Since</th><th></th></tr></thead><tbody>
            {rows.map((r) => <tr key={r.attendance_id}><td>{r.full_name}</td><td>{r.workstation_id || "—"}</td><td>{fmt(r.check_in_at)}</td><td><button className="sm" disabled={busy} onClick={() => checkout(r.attendance_id)}>Check out</button></td></tr>)}
            {!rows.length && <tr><td colSpan={4}>Nobody is checked in.</td></tr>}</tbody></table></div>}
          {tab === "visits" && <div className="tablewrap"><table><thead><tr><th>Visitor</th><th>PC</th><th>In</th><th>Out</th><th>Status</th></tr></thead><tbody>
            {rows.map((r) => <tr key={r.attendance_id}><td>{r.full_name || r.visitor_id}</td><td>{r.workstation_id || "—"}</td><td>{fmt(r.check_in_at)}</td><td>{fmt(r.check_out_at)}</td><td>{r.status}</td></tr>)}
            {!rows.length && <tr><td colSpan={5}>No visits found.</td></tr>}</tbody></table></div>}
          {tab === "visitors" && (<>
            {reveal && <div className="msg ok">New PIN for {reveal.name}: <b style={{ letterSpacing: ".3em", fontSize: 20 }}>{reveal.pin}</b>. Give it to them in person now; it is not shown again.</div>}
            <div className="row" style={{ marginBottom: 12 }}>
              <input aria-label="Search visitors" style={{ flex: 1, height: 46, border: "1.5px solid #c5d4dc", borderRadius: 10, padding: "0 14px", font: "inherit" }} placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} />
              <button className="sm" onClick={load}>Search</button>
            </div>
            <div className="tablewrap"><table><thead><tr><th>ID</th><th>Name</th><th>ID no.</th><th>Email</th><th>Sub-county</th><th>Status</th><th></th></tr></thead><tbody>
              {rows.map((r) => <tr key={r.visitor_id}><td>{r.visitor_id}</td><td>{r.full_name}</td><td>{r.id_number || "—"}</td><td>{r.email || "—"}</td><td>{r.sub_county || "—"}</td><td>{r.status}</td><td style={{ display: "flex", gap: 6 }}><button className="sm" disabled={busy} onClick={() => resetPin(r.visitor_id, r.full_name)}>Reset PIN</button><button className="sm" disabled={busy} onClick={() => setStatus(r.visitor_id, r.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE")}>{r.status === "ACTIVE" ? "Suspend" : "Reactivate"}</button></td></tr>)}
              {!rows.length && <tr><td colSpan={7}>No visitors found.</td></tr>}</tbody></table></div>
          </>)}
          {tab === "register" && (<div style={{ maxWidth: 680 }}>
            {newPin ? (<><div className="msg ok">Visitor registered. Give them this PIN now; it is not shown again.</div><div className="pin-reveal">{newPin}</div><button className="btn" onClick={() => setNewPin("")}>Register another</button></>) : (<>
              <p className="lede">Register a visitor who has no phone or is not able to verify by SMS.</p>
              <div className="form2">{f("full_name", "Full name", true)}
                <div className="field full"><label htmlFor="age_group">Age group</label><select id="age_group" value={form.age_group} onChange={(e) => setForm({ ...form, age_group: e.target.value })} style={{ width: "100%", height: 50, border: "1.5px solid #c5d4dc", borderRadius: 10, padding: "0 14px", font: "inherit" }}><option value="ADULT">Adult (18 or older)</option><option value="MINOR">Under 18</option></select></div>
                {form.age_group === "ADULT" && f("id_number", "ID number (national ID, or passport for foreigners)", true)}{f("phone_number", "Mobile (optional)")}{f("email", "Email (optional)", false, "email")}{f("sub_county", "Sub-county (optional)")}{f("ward", "Ward (optional)")}</div>
              <button className="btn" style={{ maxWidth: 680 }} disabled={busy || form.full_name.trim().length < 2 || (form.age_group === "ADULT" && form.id_number.trim().length < 6)} onClick={register}>{busy ? "Registering…" : "Register and generate PIN"}</button></>)}
          </div>)}
        </>)}
      </main>
    </>
  );
}

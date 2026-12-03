"use client";
import Image from "next/image";
import QrImg from "@/components/QrImg";

// Print this page and put it at the hub entrance. Visitors scan it to open /phone.
export default function QrPoster() {
  return (
    <main style={{ textAlign: "center", paddingTop: 48 }}>
      <Image src="/logo.png" alt="M@EVE Technologies" width={140} height={138} priority />
      <h1 style={{ fontSize: 40, margin: "16px 0 4px" }}>County ICT Hub</h1>
      <p className="lede" style={{ fontSize: 20 }}>Scan to check in or out with your phone</p>
      <div style={{ display: "inline-block", padding: 16, border: "3px solid var(--blue)", borderRadius: 20 }}><QrImg path="/phone" size={320} /></div>
      <p className="lede">No smartphone? Use the PIN screen at the kiosk, or ask the attendant.</p>
      <button className="sm" onClick={() => window.print()} style={{ margin: 16 }}>Print this poster</button>
      <style>{"@media print{button{display:none!important}}"}</style>
    </main>
  );
}

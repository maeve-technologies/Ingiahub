"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

export default function QrImg({ path, size = 160 }: { path: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(window.location.origin + path, { width: size * 2, margin: 1, color: { dark: "#0b2a3c", light: "#ffffff" } })
      .then(setSrc).catch(() => setSrc(""));
  }, [path, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="QR code: scan to check in or out from your phone" width={size} height={size} style={{ borderRadius: 8 }} /> : <div style={{ width: size, height: size }} />;
}

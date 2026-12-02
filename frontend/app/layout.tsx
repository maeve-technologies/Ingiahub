import type { Metadata, Viewport } from "next";
import { Figtree, Lexend } from "next/font/google";
import SwRegister from "./sw-register";
import "./globals.css";

const display = Lexend({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700"] });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "County ICT Hub | Visitor Check-in",
  description: "Visitor registration, check-in and workstation selection for the County ICT Hub.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "ICT Hub", statusBarStyle: "default" }
};
export const viewport: Viewport = { themeColor: "#0a5f96", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}<SwRegister /></body>
    </html>
  );
}

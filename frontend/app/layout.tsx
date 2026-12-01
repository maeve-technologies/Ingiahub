import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "County ICT Hub | Visitor Check-in",
  description: "Visitor registration and attendance for the County ICT Hub."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

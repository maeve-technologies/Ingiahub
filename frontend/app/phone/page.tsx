import type { Metadata } from "next";
import Kiosk from "@/components/Kiosk";
export const metadata: Metadata = { title: "Phone check-in | County ICT Hub" };
export default function Page() { return <Kiosk mode="phone" />; }

import type { Metadata } from "next";
import { SettingsView } from "@/components/home/Pages";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

export default function Page() {
  return <SettingsView />;
}

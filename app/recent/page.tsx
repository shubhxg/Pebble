import type { Metadata } from "next";
import { RecentView } from "@/components/home/Pages";

export const metadata: Metadata = { title: "Recent", robots: { index: false } };

export default function Page() {
  return <RecentView />;
}

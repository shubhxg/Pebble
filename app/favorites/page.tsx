import type { Metadata } from "next";
import { FavoritesView } from "@/components/home/Pages";

export const metadata: Metadata = { title: "Favorites", robots: { index: false } };

export default function Page() {
  return <FavoritesView />;
}

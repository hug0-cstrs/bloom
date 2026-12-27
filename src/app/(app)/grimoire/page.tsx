import type { Metadata } from "next";
import { GrimoireScreen } from "@/features/grimoire/grimoire-screen";

export const metadata: Metadata = { title: "Grimoire" };

export default function GrimoirePage() {
  return <GrimoireScreen />;
}

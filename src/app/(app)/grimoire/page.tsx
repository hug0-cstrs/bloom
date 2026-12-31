import type { Metadata } from "next";
import { GrimoireScreen } from "@/features/grimoire/grimoire-screen";
import { PageTurn } from "@/features/grimoire/page-turn";

export const metadata: Metadata = { title: "Grimoire" };

export default function GrimoirePage() {
  return (
    <PageTurn>
      <GrimoireScreen />
    </PageTurn>
  );
}

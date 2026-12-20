import type { Metadata } from "next";
import { Kit } from "./kit";

export const metadata: Metadata = { title: "Kit" };

/** Catalogue des composants. L'extension `.dev.tsx` l'exclut du build de production. */
export default function KitPage() {
  return <Kit />;
}

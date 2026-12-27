import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Page introuvable" };

/** Toute adresse inconnue, avec la barre de navigation autour. */
export default function UnknownPage() {
  notFound();
}

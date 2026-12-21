"use client";

import { useSearchParams } from "next/navigation";
import { BackButton } from "@/features/auth/screen";

/** Ouverte depuis le profil, la page y ramène ; sinon, vers l'inscription. */
export function PrivacyBack() {
  const from = useSearchParams().get("depuis");
  return <BackButton href={from === "profil" ? "/profil" : "/inscription"} />;
}

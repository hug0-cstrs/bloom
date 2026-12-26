import { headers } from "next/headers";
import { SaveCopies } from "./copies";

/**
 * Garde Aujourd'hui et les courses lisibles sans connexion. L'heure de la requête change à chaque
 * rendu du serveur, donc après chaque geste enregistré : les copies suivent. À rendre sous
 * `<Suspense>`, seulement avec une session.
 */
export async function KeepCopies() {
  return <SaveCopies stamp={(await headers()).get("x-request-time")} />;
}

import "server-only";
import { cookies } from "next/headers";

const NAME = "bloom-pending-email";

/** Adresse en attente de confirmation : un cookie plutôt que l'URL, qui finit dans les logs. */
export async function setPendingEmail(email: string) {
  (await cookies()).set(NAME, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/inscription",
    maxAge: 60 * 60,
  });
}

export async function getPendingEmail(): Promise<string | undefined> {
  return (await cookies()).get(NAME)?.value;
}

export async function clearPendingEmail() {
  (await cookies()).delete({ name: NAME, path: "/inscription" });
}

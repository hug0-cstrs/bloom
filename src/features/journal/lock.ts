import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { getProfile } from "@/features/profile/queries";
import { ActionError } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import { getJournalLockKey } from "@/lib/env.server";
import type { createClient } from "@/lib/supabase/server";
import { AWAY_MS } from "./lock-time";
import { isOpenToken, openToken, type LockSession } from "./lock-token";

type Server = Awaited<ReturnType<typeof createClient>>;

/**
 * Verrou du journal (D44). Le réglage est dans le profil ; l'ouverture est un cookie signé, propre
 * à la session de l'appareil, qui tombe après cinq minutes sans nouvelles de l'app.
 */
const COOKIE = "bloom-journal";
const CLOSED = "Ton journal est fermé. Ouvre-le pour continuer.";

export type Session = { userId: string; sessionId: string | null; email: string };

export async function readSession(supabase: Server): Promise<Session | null> {
  const { data } = await supabase.auth.getClaims();
  const { sub, session_id: sessionId, email } = data?.claims ?? {};
  if (!sub) return null;
  return {
    userId: sub,
    // Sans numéro de session, une ouverture ne pourrait pas lui être liée : le verrou tient.
    sessionId: typeof sessionId === "string" && sessionId ? sessionId : null,
    email: typeof email === "string" ? email : "",
  };
}

export const isBound = (session: Session | null): session is Session & LockSession =>
  session !== null && session.sessionId !== null;

async function hasOpenCookie(session: Session | null): Promise<boolean> {
  if (!isBound(session)) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  return token !== undefined && isOpenToken(token, session, getJournalLockKey());
}

/** Seulement dans une Server Action ou une route : un écran ne peut pas poser de cookie. */
export async function openJournalHere(supabase: Server): Promise<boolean> {
  const session = await readSession(supabase);
  if (!isBound(session)) return false;
  (await cookies()).set(COOKIE, openToken(session, Date.now() + AWAY_MS, getJournalLockKey()), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AWAY_MS / 1000,
  });
  return true;
}

export async function closeJournalHere(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Prolonge une ouverture encore valable. N'ouvre jamais un journal fermé. */
export async function keepJournalOpen(supabase: Server): Promise<boolean> {
  const session = await readSession(supabase);
  return (await hasOpenCookie(session)) && (await openJournalHere(supabase));
}

/** Pour les routes : le journal peut-il être lu depuis cette session ? */
export async function isJournalReadable(supabase: Server): Promise<boolean> {
  const session = await readSession(supabase);
  if (!session) return false;
  if (await hasOpenCookie(session)) return true;
  const { data, error } = await supabase
    .from("profiles")
    .select("journal_lock")
    .eq("id", session.userId)
    .single();
  if (error) throw error;
  return !data.journal_lock;
}

export type JournalLock = { enabled: boolean; open: boolean; email: string };

/** État du verrou, le même pour toute la durée d'un rendu. */
export const getJournalLock = cache(async (): Promise<JournalLock> => {
  const [{ supabase }, { journalLock }] = await Promise.all([requireUser(), getProfile()]);
  const session = await readSession(supabase);
  return {
    enabled: journalLock,
    open: !journalLock || (await hasOpenCookie(session)),
    email: session?.email ?? "",
  };
});

/**
 * Comme `requireUser()`, pour tout ce qui lit le journal ou en retire quelque chose. Écrire reste
 * toujours permis : une phrase en cours s'enregistre même si le verrou vient de tomber.
 */
export async function requireOpenJournal() {
  const [user, { open }] = await Promise.all([requireUser(), getJournalLock()]);
  if (!open) throw new ActionError(CLOSED);
  return user;
}

import "server-only";
import {
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { decodeAttestationObject } from "@simplewebauthn/server/helpers";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { ActionError } from "@/lib/actions";
import { getProfile } from "@/features/profile/queries";
import { requireUser } from "@/lib/auth/session";
import { formatDayMonthFr, toLocalDate } from "@/lib/dates";
import { getSiteUrl } from "@/lib/env";
import { getJournalLockKey } from "@/lib/env.server";
import { allowAttempt } from "@/lib/rate-limit";
import type { createClient } from "@/lib/supabase/server";
import { isBound, readSession } from "./lock";
import type { LockSession } from "./lock-token";
import { createChallenge, readChallenge, type Purpose } from "./passkey-challenge";
import { deviceOf, type Device } from "./passkey-device";
import type { NewPasskey, PasskeyAnswer } from "./passkey-schemas";

type Server = Awaited<ReturnType<typeof createClient>>;

/**
 * Face ID et empreinte pour ouvrir le journal (D45). L'appareil garde la clé secrète et ne s'en
 * sert qu'après avoir reconnu la personne ; Bloom ne reçoit que la clé publique et des signatures.
 */
const COOKIE = "bloom-journal-cle";
const COOKIE_SECONDS = 400 * 24 * 60 * 60;
/** L'appareil dit avoir déjà une clé, sans dire laquelle. */
const SOME_KEY = "1";

const EXPIRED = "La demande a expiré. Recommence.";
const REFUSED = "Cet appareil n'a pas été reconnu. Écris ton mot de passe.";
const LIMIT = "Tu as déjà 10 appareils. Retires-en un pour ajouter celui-ci.";
const TOO_MANY = "Trop d'essais d'affilée. Écris ton mot de passe, ou patiente quelques minutes.";

/** L'adresse à laquelle les clés sont attachées. Aucune sur une préversion : pas de Face ID. */
function relyingParty(): { id: string; origin: string } | null {
  const site = getSiteUrl();
  return site && { id: site.hostname, origin: site.origin };
}

async function requireSession(supabase: Server): Promise<LockSession & { email: string }> {
  const session = await readSession(supabase);
  if (!isBound(session)) throw new ActionError("Ta session a expiré, reconnecte-toi.");
  return session;
}

async function readKeys(supabase: Server, userId: string) {
  const { data, error } = await supabase
    .from("journal_passkeys")
    .select("id, credential_id, public_key, counter, device, created_at")
    .eq("user_id", userId)
    .order("created_at");
  if (error) throw error;
  return data;
}
type Key = Awaited<ReturnType<typeof readKeys>>[number];

/** Les clés que cet appareil est censé avoir : la sienne, ou toutes s'il ne sait pas laquelle. */
async function keysHere(keys: Key[]): Promise<Key[]> {
  const mark = (await cookies()).get(COOKIE)?.value;
  return mark === SOME_KEY ? keys : keys.filter((key) => key.id === mark);
}

async function markDevice(value: string): Promise<void> {
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_SECONDS,
  });
}

export type Passkeys = {
  /** L'appareil qui affiche l'écran. */
  device: Device;
  /** Il a déjà une clé : le journal peut lui proposer Face ID. */
  here: boolean;
  list: { id: string; device: Device; /** « 25 décembre » */ addedOn: string; here: boolean }[];
};

export const getPasskeys = cache(async (): Promise<Passkeys> => {
  const [{ supabase, userId }, { timeZone }, requestHeaders] = await Promise.all([
    requireUser(),
    getProfile(),
    headers(),
  ]);
  const keys = relyingParty() ? await readKeys(supabase, userId) : [];
  const here = await keysHere(keys);
  return {
    device: deviceOf(requestHeaders.get("user-agent") ?? ""),
    here: here.length > 0,
    list: keys.map((key) => ({
      id: key.id,
      device: key.device as Device,
      addedOn: formatDayMonthFr(toLocalDate(key.created_at, timeZone)),
      here: here.length === 1 && here[0] === key,
    })),
  };
});

/** Une demande ne sert qu'une fois : un message intercepté ne peut pas être rejoué. */
async function spendChallenge(challenge: string, purpose: Purpose, session: LockSession) {
  const nonce = readChallenge(challenge, purpose, session, getJournalLockKey());
  if (!nonce || !(await allowAttempt(`journal-challenge:${nonce}`, 1))) {
    throw new ActionError(EXPIRED);
  }
}

/** Lit la demande signée dans la réponse. Sa signature est vérifiée ensuite, avec la clé. */
function challengeIn(clientDataJSON: string): string {
  try {
    const data: unknown = JSON.parse(Buffer.from(clientDataJSON, "base64url").toString());
    const { challenge } = data as { challenge?: unknown };
    if (typeof challenge === "string") return challenge;
  } catch {
    // Réponse illisible : traitée comme une demande inconnue.
  }
  return "";
}

/**
 * De quoi ajouter cet appareil. À n'appeler qu'après le mot de passe : la demande rendue ici en
 * est la preuve, et rien d'autre n'est demandé ensuite.
 */
export async function preparePasskey(supabase: Server) {
  const party = relyingParty();
  if (!party) return undefined;
  const session = await requireSession(supabase);
  const keys = await readKeys(supabase, session.userId);
  return generateRegistrationOptions({
    rpName: "Bloom",
    rpID: party.id,
    userName: session.email,
    userDisplayName: "Mon journal",
    userID: Buffer.from(session.userId.replaceAll("-", ""), "hex"),
    challenge: createChallenge("add", session, getJournalLockKey()),
    attestationType: "none",
    excludeCredentials: keys.map((key) => ({ id: key.credential_id, transports: ["internal"] })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "discouraged",
      userVerification: "required",
    },
  });
}

/**
 * Bloom ne demande pas de certificat d'appareil. En refuser un évite aussi que le serveur aille
 * vérifier sa révocation à une adresse choisie par l'expéditeur (SSRF).
 */
function hasCertificate(attestationObject: string): boolean {
  const attestation = decodeAttestationObject(Buffer.from(attestationObject, "base64url"));
  const format = attestation.get("fmt");
  if (format === "none") return false;
  return format !== "packed" || attestation.get("attStmt").get("x5c") !== undefined;
}

export async function savePasskey(supabase: Server, { id, ...answer }: NewPasskey): Promise<void> {
  const party = relyingParty();
  if (!party) throw new ActionError(REFUSED);
  const session = await requireSession(supabase);
  const challenge = challengeIn(answer.clientDataJSON);
  await spendChallenge(challenge, "add", session);

  const result = await (async () => {
    if (hasCertificate(answer.attestationObject)) return null;
    return verifyRegistrationResponse({
      response: {
        id,
        rawId: id,
        type: "public-key",
        response: answer,
        clientExtensionResults: {},
      },
      expectedChallenge: challenge,
      expectedOrigin: party.origin,
      expectedRPID: party.id,
      requireUserVerification: true,
    });
  })().catch(() => null);
  if (!result?.verified) throw new ActionError("Cet appareil n'a pas pu être ajouté. Recommence.");

  const { credential } = result.registrationInfo;
  const { data, error } = await supabase
    .from("journal_passkeys")
    .insert({
      user_id: session.userId,
      credential_id: credential.id,
      public_key: Buffer.from(credential.publicKey).toString("base64url"),
      counter: credential.counter,
      device: deviceOf((await headers()).get("user-agent") ?? ""),
    })
    .select("id")
    .single();
  if (error?.code === "54000") throw new ActionError(LIMIT);
  if (error) throw error;
  await markDevice(data.id);
}

/** L'appareil refuse une seconde clé : il en a donc une, connue de Bloom. */
export const rememberDevice = () => markDevice(SOME_KEY);

export type PasskeyRequest = { challenge: string; rpId: string; ids: string[] };

/** Ce que l'appareil doit signer pour ouvrir le journal. */
export async function askPasskey(supabase: Server): Promise<PasskeyRequest> {
  const party = relyingParty();
  const session = await requireSession(supabase);
  const keys = await keysHere(await readKeys(supabase, session.userId));
  if (!party || keys.length === 0) throw new ActionError(REFUSED);
  return {
    challenge: createChallenge("open", session, getJournalLockKey()).toString("base64url"),
    rpId: party.id,
    ids: keys.map((key) => key.credential_id),
  };
}

/** Lève une erreur si la signature ne vient pas d'un appareil de ce compte. */
export async function checkPasskey(
  supabase: Server,
  { id, ...answer }: PasskeyAnswer,
): Promise<void> {
  const party = relyingParty();
  if (!party) throw new ActionError(REFUSED);
  const session = await requireSession(supabase);
  if (!(await allowAttempt(`journal-key:${session.userId}`, 30))) throw new ActionError(TOO_MANY);
  const challenge = challengeIn(answer.clientDataJSON);
  await spendChallenge(challenge, "open", session);

  const key = (await readKeys(supabase, session.userId)).find((row) => row.credential_id === id);
  if (!key) throw new ActionError(REFUSED);
  const result = await verifyAuthenticationResponse({
    response: {
      id,
      rawId: id,
      type: "public-key",
      response: answer,
      clientExtensionResults: {},
    },
    expectedChallenge: challenge,
    expectedOrigin: party.origin,
    expectedRPID: party.id,
    credential: {
      id: key.credential_id,
      publicKey: Buffer.from(key.public_key, "base64url"),
      counter: key.counter,
    },
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) throw new ActionError(REFUSED);

  const { newCounter } = result.authenticationInfo;
  if (newCounter !== key.counter) {
    const { error } = await supabase
      .from("journal_passkeys")
      .update({ counter: newCounter })
      .eq("id", key.id)
      .eq("user_id", session.userId);
    if (error) throw error;
  }
  await markDevice(key.id);
}

/** Verrou retiré : les appareils ajoutés ne servent plus à rien. */
export async function forgetPasskeys(supabase: Server, userId: string): Promise<void> {
  const { error } = await supabase.from("journal_passkeys").delete().eq("user_id", userId);
  if (error) throw error;
  (await cookies()).delete(COOKIE);
}

import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { LockSession } from "./lock-token";

/** Une demande sert à ajouter un appareil ou à ouvrir le journal, jamais aux deux. */
export type Purpose = "add" | "open";

export const CHALLENGE_MS = 5 * 60 * 1000;
const HEAD = 24;
const SIZE = HEAD + 32;

const sign = (head: Buffer, purpose: Purpose, { userId, sessionId }: LockSession, key: Buffer) =>
  createHmac("sha256", key)
    .update(`passkey:${purpose}:${userId}:${sessionId}:${head.toString("hex")}`)
    .digest();

/**
 * Demande signée par l'appareil (WebAuthn). Elle porte sa date de fin et sa propre signature :
 * rien à garder côté serveur, et elle ne vaut que pour cette session et cet usage.
 */
export function createChallenge(
  purpose: Purpose,
  session: LockSession,
  key: Buffer,
  now: number = Date.now(),
): Buffer<ArrayBuffer> {
  const head = Buffer.alloc(HEAD);
  head.writeBigUInt64BE(BigInt(now + CHALLENGE_MS));
  randomBytes(HEAD - 8).copy(head, 8);
  return Buffer.concat([head, sign(head, purpose, session, key)]);
}

/** Le numéro unique d'une demande encore valable, sinon `null`. */
export function readChallenge(
  challenge: string,
  purpose: Purpose,
  session: LockSession,
  key: Buffer,
  now: number = Date.now(),
): string | null {
  const bytes = Buffer.from(challenge, "base64url");
  if (bytes.length !== SIZE) return null;
  const head = bytes.subarray(0, HEAD);
  if (!timingSafeEqual(bytes.subarray(HEAD), sign(head, purpose, session, key))) return null;
  if (Number(head.readBigUInt64BE()) <= now) return null;
  return head.toString("hex", 8);
}

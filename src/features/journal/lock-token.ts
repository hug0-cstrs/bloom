import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** Session à laquelle appartient l'ouverture : une autre connexion, un autre compte, et rien ne s'ouvre. */
export type LockSession = { userId: string; sessionId: string };

const sign = ({ userId, sessionId }: LockSession, until: number, key: Buffer) =>
  createHmac("sha256", key).update(`${userId}:${sessionId}:${until}`).digest("hex");

/** « Ouvert jusqu'à `until` », signé : ni l'heure ni le compte ne peuvent être changés. */
export const openToken = (session: LockSession, until: number, key: Buffer) =>
  `${until}.${sign(session, until, key)}`;

export function isOpenToken(
  token: string,
  session: LockSession,
  key: Buffer,
  now: number = Date.now(),
): boolean {
  const [, until, signature] = /^(\d{13})\.([0-9a-f]{64})$/.exec(token) ?? [];
  if (!until || !signature || Number(until) <= now) return false;
  const expected = sign(session, Number(until), key);
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

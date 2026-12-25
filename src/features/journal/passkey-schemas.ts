import { z } from "zod";

/** Octets en base64url, comme WebAuthn les échange. */
const bytes = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[A-Za-z0-9_-]+$/);

export const NewPasskeySchema = z.object({
  id: bytes(1400),
  clientDataJSON: bytes(4000),
  attestationObject: bytes(12_000),
});
export type NewPasskey = z.output<typeof NewPasskeySchema>;

export const PasskeyAnswerSchema = z.object({
  id: bytes(1400),
  clientDataJSON: bytes(4000),
  authenticatorData: bytes(4000),
  signature: bytes(4000),
});
export type PasskeyAnswer = z.output<typeof PasskeyAnswerSchema>;

export const PasskeyIdSchema = z.object({ id: z.uuid() });

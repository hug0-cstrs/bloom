import { z } from "zod";

const password = z.string().min(1, "Écris ton mot de passe.").max(200);

export const OpenJournalSchema = z.object({ password });
export const JournalLockSchema = z.object({ password, lock: z.enum(["on", "off", "add"]) });

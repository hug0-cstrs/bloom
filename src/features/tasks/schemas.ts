import { z } from "zod";

export const ToggleTaskSchema = z.object({ id: z.uuid(), done: z.boolean() });

import { usePending } from "@/features/offline/use-outbox";
import type { Patch } from "./logic";

/** Les tâches cochées ou décochées, pas encore enregistrées. */
export function useTicked(): Patch {
  const ticked = usePending("task").map(
    ({ input }) => [input.id, input.done ? "done" : "todo"] as const,
  );
  return { state: Object.fromEntries(ticked) };
}

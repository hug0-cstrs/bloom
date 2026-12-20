import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions";
import { succeeds } from "@/lib/notify";
import { deleteTask, restoreTask } from "./actions";
import type { DeletedTask } from "./schemas";

const UNDO_MS = 5000;

/** Supprime une tâche et propose d'annuler pendant 5 s. `null` : pas de connexion. */
export async function removeTask(id: string): Promise<ActionResult<DeletedTask> | null> {
  const result = await deleteTask({ id }).catch(() => null);
  if (result?.ok) {
    toast("Tâche supprimée.", {
      duration: UNDO_MS,
      action: { label: "Annuler", onClick: () => void succeeds(restoreTask(result.data)) },
    });
  }
  return result;
}

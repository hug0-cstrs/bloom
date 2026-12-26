import { useEffect, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions";
import { succeeds } from "@/lib/notify";

const UNDO_MS = 10_000;

/** Supprime tout de suite, et garde le dernier élément retiré le temps de pouvoir annuler. */
export function useRemoval<Item>({
  onRemove,
  onRestore,
}: {
  onRemove: (item: Item) => Promise<ActionResult<unknown>>;
  onRestore: (item: Item) => Promise<ActionResult<unknown>>;
}) {
  const [removed, setRemoved] = useState<Item | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!removed || pending) return;
    const timer = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed, pending]);

  function remove(item: Item, onRemoved?: () => void) {
    startTransition(async () => {
      if (!(await succeeds(onRemove(item)))) return;
      onRemoved?.();
      setRemoved(item);
    });
  }

  function undo() {
    if (!removed) return;
    startTransition(async () => {
      if (await succeeds(onRestore(removed))) setRemoved(null);
    });
  }

  return { removed, pending, remove, undo };
}

import type { DeletedEntry } from "./schemas";

/**
 * La page qui vient d'être supprimée, le temps de pouvoir annuler. En mémoire seulement :
 * l'éditeur la dépose, la liste la propose. Jamais écrite sur l'appareil.
 */
let last: DeletedEntry | null = null;
const listeners = new Set<() => void>();

export function setLastDeleted(entry: DeletedEntry | null): void {
  last = entry;
  listeners.forEach((listener) => listener());
}

export const getLastDeleted = () => last;

export function subscribeToTrash(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

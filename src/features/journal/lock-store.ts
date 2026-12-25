import { AWAY_MS } from "./lock-time";

/**
 * Ce que cet écran sait du verrou. Le serveur décide ; ici, on referme sans l'attendre une page
 * déjà affichée. En mémoire seulement.
 */
let closed = false;
/** Le serveur a répondu que rien n'est ouvert : inutile de le lui redemander. */
let idle = false;
let seenAt: number | null = null;
/** Nombre d'absences assez longues pour refermer le journal, même s'il l'était déjà. */
let absences = 0;
const listeners = new Set<() => void>();

export const isClosed = () => closed;
export const getAbsences = () => absences;

export function subscribeToLock(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const notify = () => listeners.forEach((listener) => listener());

function setClosed(next: boolean) {
  if (next === closed) return;
  closed = next;
  notify();
}

/** Le mot de passe vient d'être accepté. */
export function markOpen(): void {
  idle = false;
  setClosed(false);
}

/** Un journal ouvert est affiché : il faut le prolonger. */
export function resumeKeeping(): void {
  idle = false;
}

/** L'app est sous les yeux de la personne. Après une trop longue absence, le journal se referme. */
export function noteSeen(now: number = Date.now()): void {
  if (seenAt !== null && now - seenAt >= AWAY_MS) {
    absences++;
    closed = true;
    notify();
  }
  seenAt = now;
}

/** Prolonge l'ouverture côté serveur. `keepalive` : l'envoi survit au départ de l'app. */
export async function keepOpen(): Promise<void> {
  if (closed || idle) return;
  const response = await fetch("/api/journal/verrou", { method: "POST", keepalive: true }).catch(
    () => null,
  );
  if (response?.status === 409) idle = true;
}

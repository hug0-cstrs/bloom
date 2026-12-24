/** `waiting` : pas encore enregistré, un nouvel essai suivra. */
export type SaveStatus = "idle" | "saving" | "saved" | "waiting";

export const SAVE_DELAY = 800;
export const RETRY_DELAY = 10_000;

export type Autosaver<T> = {
  /** Enregistre `value` après une courte pause dans l'écriture. */
  change(value: T): void;
  /** Enregistre tout de suite ce qui attend. */
  flush(): Promise<void>;
  /** L'écran s'ouvre ou revient : envoie ce qui attend, avec de nouveaux essais. */
  resume(): void;
  /** L'écran se ferme : un dernier envoi, sans nouvel essai. */
  stop(): Promise<void>;
  /** Oublie ce qui attend, et finit l'envoi en cours. */
  cancel(): Promise<void>;
};

/**
 * Enregistrement automatique : un seul envoi à la fois, toujours avec la dernière version. Un
 * envoi lent ne peut donc pas écraser un texte plus récent. `save` répond `true` une fois la
 * valeur enregistrée. `initial` : une valeur retrouvée sur l'appareil, envoyée par `resume`.
 */
export function createAutosaver<T>(
  save: (value: T) => Promise<boolean>,
  onStatus: (status: SaveStatus) => void,
  initial: T | null = null,
): Autosaver<T> {
  let next: { value: T } | null = initial === null ? null : { value: initial };
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retrying = true;

  function schedule(delay: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  }

  async function run() {
    while (next) {
      const current = next;
      next = null;
      onStatus("saving");
      if (!(await save(current.value).catch(() => false))) {
        // Écrit entre-temps : la version la plus récente reste celle à envoyer.
        next ??= current;
        onStatus("waiting");
        if (retrying) schedule(RETRY_DELAY);
        return;
      }
    }
    onStatus("saved");
  }

  function flush(): Promise<void> {
    clearTimeout(timer);
    if (!running && next) {
      running = run().finally(() => {
        running = null;
      });
    }
    return running ?? Promise.resolve();
  }

  return {
    change(value) {
      next = { value };
      onStatus("saving");
      schedule(SAVE_DELAY);
    },
    flush,
    resume() {
      retrying = true;
      if (next) schedule(0);
    },
    async stop() {
      retrying = false;
      await flush();
    },
    async cancel() {
      clearTimeout(timer);
      next = null;
      await running;
      // Un envoi raté pendant l'attente a pu se reprogrammer.
      clearTimeout(timer);
      next = null;
    },
  };
}

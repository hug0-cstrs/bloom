import { startTransition } from "react";
import type { MoodId } from "@/features/checkins/moods";
import type { ActionResult } from "@/lib/actions";
import type { LocalDate } from "@/lib/dates";

/**
 * Gestes notés d'un tap. Chacun est écrit sur l'appareil avant d'être envoyé, et effacé une fois
 * enregistré : sans réseau, ou si l'app se ferme en route, il part plus tard (D57). La clé porte
 * le compte, comme les brouillons du journal, et `clearLocalData` efface tout.
 */
export type Inputs = {
  mood: { date: LocalDate; mood: MoodId };
  /** `null` efface la nuit notée. */
  sleep: { date: LocalDate; minutes: number | null };
  energy: { date: LocalDate; energy: number };
  habit: { id: string; date: LocalDate; delta: number; goal: boolean };
  task: { id: string; done: boolean };
  item: { id: string; checked: boolean };
};
export type Kind = keyof Inputs;
export type Gesture<K extends Kind = Kind> = {
  [P in K]: {
    /** Numéro choisi ici : renvoyé, le geste ne compte qu'une fois. */
    n: string;
    at: number;
    kind: P;
    input: Inputs[P];
    /** Nombre de réponses en erreur du serveur. */
    failures?: number;
  };
}[K];

/** Ce que l'écran doit savoir. */
export type View = {
  loaded: (gestures: Gesture[]) => void;
  /** Appelé dans la transition de l'envoi : l'écran change en même temps que ses données. */
  removed: (n: string) => void;
  /** Vrai quand un geste attend le réseau. */
  waiting: (waiting: boolean) => void;
  sent: (gesture: Gesture, data: unknown) => void;
  refused: (gesture: Gesture, error: string) => void;
  signedOut: (error: string) => void;
};

const DAY = 86_400_000;
const KEPT_FOR = 30 * DAY;
/** Sans réponse au bout de ce délai, le réseau est considéré comme perdu. */
const TIMEOUT_MS = 20_000;
const RETRY_MS = 10_000;
const RETRY_MAX_MS = 5 * 60_000;
/** Un geste que le serveur n'arrive jamais à enregistrer ne doit pas attendre pour toujours. */
const MAX_FAILURES = 8;

/** Le dernier choix remplace le précédent ; une habitude, elle, s'additionne. */
function target({ n, kind, input }: Gesture): string {
  if (kind === "habit") return n;
  return `${kind}:${"id" in input ? input.id : input.date}`;
}

export function withGesture(gestures: Gesture[], added: Gesture): Gesture[] {
  return [...gestures.filter((gesture) => target(gesture) !== target(added)), added];
}

const keyOf = (account: string) => `bloom:gestures:${account}`;

function read(account: string): Gesture[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(keyOf(account)) ?? "[]");
    if (!Array.isArray(stored)) return [];
    // Le serveur revérifie chaque geste : ici, seulement de quoi ne pas casser l'écran.
    return (stored as Gesture[]).filter(
      (gesture) => gesture?.n && gesture.input && gesture.at > Date.now() - KEPT_FOR,
    );
  } catch {
    return [];
  }
}

/** Relit avant d'écrire : un autre onglet, ou la déconnexion, a pu passer entre-temps. */
function update(account: string, change: (gestures: Gesture[]) => Gesture[]): void {
  try {
    const next = change(read(account));
    if (next.length === 0) localStorage.removeItem(keyOf(account));
    else localStorage.setItem(keyOf(account), JSON.stringify(next));
  } catch {
    // Stockage plein ou interdit : le geste part quand même, tant que l'app reste ouverte.
  }
}

/** `next` : réglé. `later` : gardé, mais les suivants peuvent partir. */
type Outcome = "next" | "later" | "offline" | "signedOut";

/** `send` rejette, ou ne répond pas, quand le réseau manque. */
export function createOutbox(send: (gesture: Gesture) => Promise<ActionResult<unknown>>) {
  let account: string | null = null;
  let view: View | null = null;
  let queue: Gesture[] = [];
  let sending = false;
  let rounds = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function forget(owner: string, n: string) {
    queue = queue.filter((gesture) => gesture.n !== n);
    update(owner, (gestures) => gestures.filter((gesture) => gesture.n !== n));
    startTransition(() => view?.removed(n));
  }

  /** Envoie un geste. */
  async function deliver(owner: string, gesture: Gesture): Promise<Outcome> {
    let clock: ReturnType<typeof setTimeout> | undefined;
    const silence = new Promise<null>((resolve) => {
      clock = setTimeout(() => resolve(null), TIMEOUT_MS);
    });
    const result = await Promise.race([send(gesture).catch(() => null), silence]);
    clearTimeout(clock);

    if (!result) return "offline";
    if (result.ok) {
      forget(owner, gesture.n);
      view?.sent(gesture, result.data);
      return "next";
    }
    if (result.retry === "session") {
      view?.signedOut(result.error);
      return "signedOut";
    }
    const failures = (gesture.failures ?? 0) + 1;
    if (result.retry === "later" && failures < MAX_FAILURES) {
      const count = (gestures: Gesture[]) =>
        gestures.map((other) => (other.n === gesture.n ? { ...other, failures } : other));
      queue = count(queue);
      update(owner, count);
      return "later";
    }
    forget(owner, gesture.n);
    view?.refused(gesture, result.error);
    return "next";
  }

  async function flush(): Promise<void> {
    if (sending || !account || !view || queue.length === 0) return;
    clearTimeout(timer);
    // L'événement `online` relancera l'envoi.
    if (!navigator.onLine) return view.waiting(true);

    sending = true;
    const owner = account;
    const tried = new Set<string>();
    let stuck = false;
    for (;;) {
      const gesture = queue.find(({ n }) => !tried.has(n));
      if (!gesture || account !== owner) break;
      tried.add(gesture.n);
      const outcome = await new Promise<Outcome>((resolve) =>
        startTransition(async () => resolve(await deliver(owner, gesture))),
      );
      if (outcome !== "next") stuck = true;
      if (outcome === "offline") break;
      if (outcome === "signedOut") {
        // Réessayer ne sert à rien avant une nouvelle connexion.
        sending = false;
        return;
      }
    }
    sending = false;
    view?.waiting(stuck);
    rounds = stuck ? rounds + 1 : 0;
    if (stuck) timer = setTimeout(flush, Math.min(RETRY_MS * 2 ** (rounds - 1), RETRY_MAX_MS));
  }

  return {
    flush,
    push(gesture: Gesture) {
      queue = withGesture(queue, gesture);
      if (account) update(account, (gestures) => withGesture(gestures, gesture));
      void flush();
    },
    /** Reprend les gestes gardés pour ce compte. Rend de quoi tout arrêter. */
    open(owner: string, opened: View) {
      account = owner;
      view = opened;
      // Notés avant de savoir quel compte est ouvert.
      for (const early of queue) update(owner, (gestures) => withGesture(gestures, early));
      queue = queue.reduce(withGesture, read(owner));
      view.loaded(queue);
      void flush();
      return () => {
        clearTimeout(timer);
        account = null;
        view = null;
        queue = [];
      };
    },
  };
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/actions";
import { createOutbox, withGesture, type Gesture, type View } from "../outbox";

const KEY = "bloom:gestures:laura";
const OK: ActionResult<unknown> = { ok: true, data: undefined };
const TODAY = "2026-12-27";

let count = 0;
const make = (rest: Pick<Gesture, "kind" | "input">, at = Date.now()) =>
  ({ n: `n${++count}`, at, ...rest }) as Gesture;
const glass = (at?: number) =>
  make({ kind: "habit", input: { id: "eau", date: TODAY, delta: 1, goal: false } }, at);
const mood = (value: "pluie" | "soleil", date = TODAY) =>
  make({ kind: "mood", input: { date, mood: value } });

const stored = (key = KEY) => JSON.parse(localStorage.getItem(key) ?? "[]") as Gesture[];
const store = (gestures: Gesture[], key = KEY) =>
  localStorage.setItem(key, JSON.stringify(gestures));
const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
/** Laisse les envois en cours se terminer. */
const settle = () => vi.advanceTimersByTimeAsync(0);

function setup() {
  const send = vi.fn(async (gesture: Gesture): Promise<ActionResult<unknown>> => {
    void gesture;
    return OK;
  });
  const view = {
    loaded: vi.fn(),
    removed: vi.fn(),
    waiting: vi.fn(),
    sent: vi.fn(),
    refused: vi.fn(),
    signedOut: vi.fn(),
  } satisfies View;
  return { send, view, outbox: createOutbox(send) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-27T08:00:00Z"));
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("le dernier choix remplace le précédent, les verres s'additionnent", () => {
  const list = [mood("pluie"), glass(), mood("soleil"), glass(), mood("pluie", "2026-12-26")];
  const kept = list.reduce<Gesture[]>(withGesture, []);
  expect(kept).toEqual([list[1], list[2], list[3], list[4]]);
});

describe("envoi", () => {
  it("écrit sur l'appareil avant d'envoyer, efface une fois enregistré", async () => {
    const { send, view, outbox } = setup();
    outbox.open("laura", view);
    let answer: (result: ActionResult<unknown>) => void = () => undefined;
    send.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const first = glass();
    outbox.push(first);
    expect(stored()).toEqual([first]);
    await settle();
    expect(view.removed).not.toHaveBeenCalled();
    answer(OK);
    await settle();
    expect(view.removed).toHaveBeenCalledExactlyOnceWith(first.n);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(view.waiting).toHaveBeenLastCalledWith(false);
  });

  it("sans réseau, garde tout et n'essaie pas ; au retour, envoie dans l'ordre", async () => {
    const { send, view, outbox } = setup();
    online(false);
    outbox.open("laura", view);
    const gestures = [glass(), mood("pluie"), glass()];
    gestures.forEach((gesture) => outbox.push(gesture));
    await settle();
    expect(send).not.toHaveBeenCalled();
    expect(view.waiting).toHaveBeenLastCalledWith(true);
    expect(stored()).toEqual(gestures);
    online(true);
    void outbox.flush();
    await settle();
    expect(send.mock.calls.map(([gesture]) => gesture)).toEqual(gestures);
    expect(stored()).toEqual([]);
  });

  it("réponse perdue : le geste repart avec le même numéro, de moins en moins souvent", async () => {
    const { send, view, outbox } = setup();
    send.mockRejectedValue(new TypeError("Failed to fetch"));
    outbox.open("laura", view);
    outbox.push(glass());
    await settle();
    expect(view.waiting).toHaveBeenLastCalledWith(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(2);
    send.mockResolvedValue(OK);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(new Set(send.mock.calls.map(([{ n }]) => n)).size).toBe(1);
    expect(stored()).toEqual([]);
  });

  it("un réseau muet compte comme une coupure", async () => {
    const { send, view, outbox } = setup();
    send.mockReturnValue(new Promise(() => undefined));
    outbox.open("laura", view);
    outbox.push(glass());
    await vi.advanceTimersByTimeAsync(20_000);
    expect(view.waiting).toHaveBeenLastCalledWith(true);
    expect(stored()).toHaveLength(1);
  });

  it("un geste changé pendant l'envoi part à son tour", async () => {
    const { send, view, outbox } = setup();
    outbox.open("laura", view);
    let answer: (result: ActionResult<unknown>) => void = () => undefined;
    send.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    outbox.push(mood("pluie"));
    const last = mood("soleil");
    outbox.push(last);
    answer(OK);
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith(last);
    expect(stored()).toEqual([]);
  });
});

describe("réponses du serveur", () => {
  it("un refus retire le geste, et laisse passer les suivants", async () => {
    const { send, view, outbox } = setup();
    send.mockResolvedValueOnce({ ok: false, error: "Partie." });
    online(false);
    outbox.open("laura", view);
    const [gone, kept] = [glass(), glass()];
    outbox.push(gone);
    outbox.push(kept);
    online(true);
    void outbox.flush();
    await settle();
    expect(view.refused).toHaveBeenCalledExactlyOnceWith(gone, "Partie.");
    expect(view.sent).toHaveBeenCalledExactlyOnceWith(kept, undefined);
    expect(stored()).toEqual([]);
  });

  it("session finie : tout reste, et rien ne repart en boucle", async () => {
    const { send, view, outbox } = setup();
    send.mockResolvedValue({ ok: false, error: "Session.", retry: "session" });
    outbox.open("laura", view);
    outbox.push(glass());
    await settle();
    expect(view.signedOut).toHaveBeenCalledExactlyOnceWith("Session.");
    expect(stored()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("panne du serveur : réessaie, puis renonce au lieu d'attendre pour toujours", async () => {
    const { send, view, outbox } = setup();
    send.mockResolvedValue({ ok: false, error: "Raté.", retry: "later" });
    outbox.open("laura", view);
    outbox.push(glass());
    await settle();
    expect(stored()[0]).toMatchObject({ failures: 1 });
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(send).toHaveBeenCalledTimes(8);
    expect(view.refused).toHaveBeenCalledOnce();
    expect(stored()).toEqual([]);
  });
});

describe("comptes", () => {
  it("reprend les gestes gardés, sauf ceux de plus de trente jours", async () => {
    const { send, view, outbox } = setup();
    const recent = glass();
    store([glass(Date.now() - 31 * 86_400_000), recent]);
    outbox.open("laura", view);
    expect(view.loaded).toHaveBeenCalledExactlyOnceWith([recent]);
    await settle();
    expect(send).toHaveBeenCalledExactlyOnceWith(recent);
  });

  it("ne montre ni n'envoie jamais les gestes d'un autre compte", async () => {
    const { send, view, outbox } = setup();
    online(false);
    const close = outbox.open("laura", view);
    outbox.push(glass());
    close();
    online(true);
    outbox.open("zoé", view);
    await settle();
    expect(view.loaded).toHaveBeenLastCalledWith([]);
    expect(send).not.toHaveBeenCalled();
    expect(stored()).toHaveLength(1);
  });

  it("la déconnexion pendant un envoi ne laisse rien revenir", async () => {
    const { send, view, outbox } = setup();
    let answer: (result: ActionResult<unknown>) => void = () => undefined;
    send.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const close = outbox.open("laura", view);
    outbox.push(glass());
    outbox.push(glass());
    localStorage.clear();
    close();
    answer(OK);
    await settle();
    expect(localStorage).toHaveLength(0);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("garde un geste noté avant que le compte soit connu", async () => {
    const { send, view, outbox } = setup();
    const early = glass();
    outbox.push(early);
    outbox.open("laura", view);
    expect(view.loaded).toHaveBeenCalledWith([early]);
    await settle();
    expect(send).toHaveBeenCalledExactlyOnceWith(early);
  });

  it.each(["pas du JSON", '{"n":1}', '[null,{"n":"a"},3]'])("ignore %s", (raw) => {
    const { view, outbox } = setup();
    localStorage.setItem(KEY, raw);
    outbox.open("laura", view);
    expect(view.loaded).toHaveBeenCalledWith([]);
  });
});

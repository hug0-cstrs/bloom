import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deleteWorkout, saveWorkout } from "../actions";
import type { Workout } from "../logic";
import { getLastExercises, getWorkouts } from "../queries";

const mocks = vi.hoisted(() => ({
  signedIn: true,
  calls: [] as unknown[][],
  answer: { data: null as unknown, error: null as object | null },
  refresh: vi.fn(),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/supabase/server", () => {
  const query: Record<string, unknown> = {
    then: (done: (value: unknown) => unknown) => done(mocks.answer),
    single: async () => ({ data: { timezone: "Europe/Paris" }, error: null }),
  };
  for (const method of ["select", "eq", "order", "limit", "delete"]) {
    query[method] = (...args: unknown[]) => (mocks.calls.push([method, ...args]), query);
  }
  const claims = () => ({ data: mocks.signedIn ? { claims: { sub: "user-1" } } : null });
  return {
    createClient: async () => ({
      auth: { getClaims: async () => claims() },
      from: (table: string) => (mocks.calls.push(["from", table]), query),
      rpc: async (...args: unknown[]) => (mocks.calls.push(["rpc", ...args]), mocks.answer),
    }),
  };
});

const ID = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";
const WORKOUT: Workout = {
  id: ID,
  date: "2026-12-21",
  kind: "jambes",
  minutes: 45,
  feeling: 3,
  note: "",
  exercises: [{ exercise: "Squat", sets: 3, reps: 10, weight: 42.5 }],
};
const rpcs = () => mocks.calls.filter(([method]) => method === "rpc");

beforeEach(() => {
  // Lundi 21 décembre 2026, 9 h à Paris.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T08:00:00Z"));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.assign(mocks, { signedIn: true, answer: { data: null, error: null } });
  mocks.calls.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("enregistre la séance et ses exercices en une fois", async () => {
  expect((await saveWorkout({ ...WORKOUT, note: "  " })).ok).toBe(true);
  expect(rpcs()).toEqual([
    [
      "rpc",
      "save_workout",
      {
        p_id: ID,
        p_date: "2026-12-21",
        p_kind: "jambes",
        p_duration: 45,
        p_feeling: 3,
        p_note: null,
        p_sets: WORKOUT.exercises,
      },
    ],
  ]);
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("rend une séance ancienne, mais refuse l'avenir", async () => {
  expect((await saveWorkout({ ...WORKOUT, date: "2024-02-29" })).ok).toBe(true);
  expect(await saveWorkout({ ...WORKOUT, date: "2026-12-22" })).toEqual({
    ok: false,
    error: "Cette journée ne peut pas être notée.",
  });
  expect(rpcs()).toHaveLength(1);
});

it.each([
  ["type inconnu", { kind: "danse" }],
  ["année mal tapée", { date: "0026-12-21" }],
  ["durée nulle", { minutes: 0 }],
  ["ressenti hors échelle", { feeling: 6 }],
  ["note trop longue", { note: "a".repeat(501) }],
  ["exercice sans nom", { exercises: [{ ...WORKOUT.exercises[0], exercise: " " }] }],
  ["charge impossible", { exercises: [{ ...WORKOUT.exercises[0], weight: 1000 }] }],
  ["31 exercices", { exercises: Array.from({ length: 31 }, () => WORKOUT.exercises[0]) }],
])("refuse : %s", async (_, change) => {
  expect((await saveWorkout({ ...WORKOUT, ...change } as Workout)).ok).toBe(false);
  expect(mocks.calls).toEqual([]);
});

it("explique la limite", async () => {
  mocks.answer.error = { code: "54000" };
  expect(await saveWorkout(WORKOUT)).toEqual({
    ok: false,
    error: "Tu as déjà 3 000 séances. Supprimes-en une pour en noter une autre.",
  });
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("supprime seulement une séance du compte", async () => {
  expect((await deleteWorkout({ id: ID })).ok).toBe(true);
  expect(mocks.calls).toEqual([
    ["from", "workouts"],
    ["delete"],
    ["eq", "id", ID],
    ["eq", "user_id", "user-1"],
  ]);
});

it("n'écrit rien sans session", async () => {
  mocks.signedIn = false;
  expect((await saveWorkout(WORKOUT)).ok).toBe(false);
  expect((await deleteWorkout({ id: ID })).ok).toBe(false);
  expect(mocks.calls).toEqual([]);
});

it("lit les séances du compte, exercices dans l'ordre, et dit s'il en reste", async () => {
  const row = {
    id: ID,
    workout_date: "2026-12-21",
    kind: "type-retiré",
    duration_minutes: null,
    feeling: null,
    note: null,
    workout_sets: [
      { position: 1, exercise: "Fentes", sets: 2, reps: null, weight_kg: null },
      { position: 0, exercise: "Squat", sets: 3, reps: 10, weight_kg: 42.5 },
    ],
  };
  mocks.answer.data = [row, { ...row, id: "autre" }];
  expect(await getWorkouts(1)).toEqual({
    more: true,
    workouts: [
      {
        id: ID,
        date: "2026-12-21",
        kind: "autre",
        minutes: null,
        feeling: null,
        note: "",
        exercises: [
          { exercise: "Squat", sets: 3, reps: 10, weight: 42.5 },
          { exercise: "Fentes", sets: 2, reps: null, weight: null },
        ],
      },
    ],
  });
  expect(mocks.calls).toContainEqual(["eq", "user_id", "user-1"]);
  expect(mocks.calls).toContainEqual(["limit", 2]);
});

it("lit la dernière fois de chaque exercice", async () => {
  mocks.answer.data = [
    {
      exercise: "Squat",
      sets: 3,
      reps: 10,
      weight_kg: 40,
      workout_id: ID,
      workout_date: "2026-12-14",
    },
  ];
  expect(await getLastExercises()).toEqual([
    { exercise: "Squat", sets: 3, reps: 10, weight: 40, workout: ID, date: "2026-12-14" },
  ]);
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createStarterReminders,
  deleteReminder,
  listReminders,
  listStarterReminders,
  saveMoonReminders,
  saveReminder,
  setReminderEnabled,
} from "../actions";
import {
  describeSchedule,
  formatClock,
  formatDays,
  formatEvery,
  isPast,
  MOON_MESSAGES,
  notificationTitle,
  reminderUrl,
  scheduleColumns,
  scheduleOf,
} from "../logic";
import { ScheduleSchema, type Schedule } from "../schemas";

type Call = { method: string; args: unknown[] };
type Answer = { data?: unknown; error: object | null };

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  queries: [] as Call[][],
  answers: [] as Answer[],
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/supabase/server", () => {
  /** Note chaque appel, et répond à chaque requête avec la réponse suivante. */
  function from(table: string) {
    const calls: Call[] = [{ method: "from", args: [table] }];
    mocks.queries.push(calls);
    const query: object = new Proxy(
      {},
      {
        get: (_, method: string) => {
          if (method === "then") {
            const answer = mocks.answers.shift() ?? { data: null, error: null };
            return (resolve: (value: Answer) => void) => resolve(answer);
          }
          return (...args: unknown[]) => (calls.push({ method, args }), query);
        },
      },
    );
    return query;
  }
  return { createClient: async () => ({ auth: { getClaims: mocks.claims }, from }) };
});

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const SOURCE_ID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const PARIS = { data: { timezone: "Europe/Paris" }, error: null };
const ROW = {
  id: ID,
  title: "Matin doux",
  enabled: true,
  kind: "recurring",
  fire_at: null,
  time_of_day: "07:30:00",
  days_of_week: [1, 2, 3, 4, 5],
  interval_minutes: null,
  window_start: null,
  window_end: null,
};

const argsOf = (method: string) =>
  mocks.queries.flat().flatMap((call) => (call.method === method ? [call.args] : []));

beforeEach(() => {
  // Lundi 21 décembre 2026, 9 h à Paris.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T08:00:00Z"));
  mocks.queries.length = 0;
  mocks.answers.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
});
afterEach(() => vi.useRealTimers());

describe("libellés", () => {
  it("écrit les heures, les pas et les jours à la française", () => {
    expect([formatClock("08:00"), formatClock("18:30"), formatClock("00:05")]).toEqual([
      "8 h",
      "18 h 30",
      "0 h 05",
    ]);
    expect([formatEvery(30), formatEvery(60), formatEvery(90), formatEvery(240)]).toEqual([
      "30 min",
      "1 h",
      "1 h 30",
      "4 h",
    ]);
    expect(formatDays([])).toBe("Chaque jour");
    expect(formatDays([1, 2, 3, 4, 5, 6, 7])).toBe("Chaque jour");
    expect(formatDays([1, 2, 3, 4, 5])).toBe("En semaine");
    expect(formatDays([6, 7])).toBe("Le week-end");
    expect(formatDays([3])).toBe("Le mercredi");
    expect(formatDays([1, 3, 5])).toBe("Lun. mer. ven.");
  });

  it("décrit chaque type de rappel", () => {
    expect(describeSchedule({ kind: "once", date: "2026-12-24", time: "10:00" })).toBe(
      "Le 24 décembre à 10 h",
    );
    expect(describeSchedule({ kind: "recurring", time: "07:30", days: [6, 7] })).toBe(
      "Le week-end à 7 h 30",
    );
    expect(
      describeSchedule({ kind: "interval", every: 120, start: "09:00", end: "19:00", days: [] }),
    ).toBe("Chaque jour, toutes les 2 h de 9 h à 19 h");
  });

  it("garde un titre de notification court", () => {
    expect(notificationTitle("  Lecture ")).toBe("Lecture");
    const long = notificationTitle("Préparer le dossier de candidature pour l'atelier");
    expect(long).toHaveLength(30);
    expect(long.endsWith("…")).toBe(true);
  });

  it("ouvre l'écran de l'objet rappelé, jamais une adresse externe", () => {
    const linkedTo = (source_type: string) =>
      reminderUrl({ id: ID, kind: "recurring", source_type, source_id: SOURCE_ID });
    expect(linkedTo("routine")).toBe(`/routines/${SOURCE_ID}/lecture`);
    expect(linkedTo("task")).toBe(`/planning?tache=${SOURCE_ID}`);
    expect(linkedTo("habit")).toBe("/suivi");
    expect(linkedTo("inconnu")).toBe("/");
    const free = { id: ID, source_type: null, source_id: null };
    expect(reminderUrl({ ...free, kind: "once" })).toBe(`/planning?rappel=${ID}`);
    expect(reminderUrl({ ...free, kind: "lunar" })).toBe("/grimoire/lune");
  });
});

describe("planification", () => {
  it("place un rappel ponctuel à l'heure locale, changements d'heure compris", () => {
    const at = (date: string, timeZone: string) =>
      scheduleColumns({ kind: "once", date, time: "10:00" }, timeZone).fire_at;
    expect(at("2026-12-24", "Europe/Paris")).toBe("2026-12-24T09:00:00.000Z");
    expect(at("2027-03-28", "Europe/Paris")).toBe("2027-03-28T08:00:00.000Z");
    expect(at("2026-12-24", "America/New_York")).toBe("2026-12-24T15:00:00.000Z");
  });

  it("vide les colonnes des autres types, puis relit la même planification", () => {
    const schedule: Schedule = {
      kind: "interval",
      every: 90,
      start: "09:00",
      end: "18:00",
      days: [1, 3],
    };
    const columns = scheduleColumns(schedule, "Europe/Paris");
    expect(columns).toEqual({
      kind: "interval",
      fire_at: null,
      time_of_day: null,
      days_of_week: [1, 3],
      interval_minutes: 90,
      window_start: "09:00",
      window_end: "18:00",
    });
    const row = { ...ROW, ...columns, window_start: "09:00:00", window_end: "18:00:00" };
    expect(scheduleOf(row, "Europe/Paris")).toEqual(schedule);
    expect(
      scheduleOf({ ...ROW, kind: "once", fire_at: "2026-12-24T09:00:00+00:00" }, "Europe/Paris"),
    ).toEqual({ kind: "once", date: "2026-12-24", time: "10:00" });
  });

  it("refuse les formes impossibles", () => {
    const bad = [
      { kind: "once", date: "2026-02-30", time: "10:00" },
      { kind: "recurring", time: "24:00", days: [] },
      { kind: "recurring", time: "08:00", days: [8] },
      { kind: "interval", every: 45, start: "09:00", end: "19:00", days: [] },
      { kind: "interval", every: 60, start: "19:00", end: "09:00", days: [] },
      { kind: "weekly", time: "08:00" },
    ];
    for (const schedule of bad) expect(ScheduleSchema.safeParse(schedule).success).toBe(false);
    expect(ScheduleSchema.parse({ kind: "recurring", time: "08:00", days: [5, 1, 5] })).toEqual({
      kind: "recurring",
      time: "08:00",
      days: [1, 5],
    });
  });

  it("un rappel ponctuel passé n'a plus de sens", () => {
    expect(isPast({ kind: "once", date: "2026-12-21", time: "08:59" }, "Europe/Paris")).toBe(true);
    expect(isPast({ kind: "once", date: "2026-12-21", time: "09:01" }, "Europe/Paris")).toBe(false);
    expect(isPast({ kind: "recurring", time: "08:00", days: [] }, "Europe/Paris")).toBe(false);
  });
});

describe("saveReminder", () => {
  it("crée un rappel lié avec le nom de son objet et un corps doux", async () => {
    mocks.answers.push(
      PARIS,
      { data: { name: "Matin doux" }, error: null },
      { data: ROW, error: null },
    );
    const result = await saveReminder({
      title: "ignoré",
      source: { type: "routine", id: SOURCE_ID },
      schedule: { kind: "recurring", time: "07:30", days: [1, 2, 3, 4, 5] },
    });
    expect(result).toEqual({
      ok: true,
      data: {
        id: ID,
        title: "Matin doux",
        enabled: true,
        schedule: { kind: "recurring", time: "07:30", days: [1, 2, 3, 4, 5] },
      },
    });
    // L'objet est cherché dans le compte connecté.
    expect(mocks.queries[1]).toContainEqual({ method: "eq", args: ["user_id", "user-1"] });
    expect(argsOf("insert")[0]?.[0]).toMatchObject({
      user_id: "user-1",
      title: "Matin doux",
      body: "Ta routine t'attend.",
      source_type: "routine",
      source_id: SOURCE_ID,
      kind: "recurring",
      time_of_day: "07:30",
      timezone: "Europe/Paris",
    });
  });

  it("un objet d'un autre compte, ou supprimé, est refusé", async () => {
    mocks.answers.push(PARIS, { data: null, error: null });
    const result = await saveReminder({
      title: "",
      source: { type: "task", id: SOURCE_ID },
      schedule: { kind: "once", date: "2026-12-22", time: "10:00" },
    });
    expect(result).toEqual({ ok: false, error: "Cet élément n'existe plus." });
    expect(argsOf("insert")).toHaveLength(0);
  });

  it("un rappel libre demande un titre, et un moment à venir", async () => {
    const recurring: Schedule = { kind: "recurring", time: "08:00", days: [] };
    mocks.answers.push(PARIS);
    expect(await saveReminder({ title: " ", source: null, schedule: recurring })).toEqual({
      ok: false,
      error: "Donne un titre à ton rappel.",
    });
    mocks.answers.push(PARIS);
    expect(
      await saveReminder({
        title: "Appeler maman",
        source: null,
        schedule: { kind: "once", date: "2026-12-21", time: "08:00" },
      }),
    ).toEqual({ ok: false, error: "Choisis un moment à venir." });
    expect(argsOf("insert")).toHaveLength(0);
  });

  it("explique les limites posées par la base", async () => {
    mocks.answers.push(PARIS, { data: null, error: { code: "54000" } });
    const result = await saveReminder({
      title: "Appeler maman",
      source: null,
      schedule: { kind: "recurring", time: "08:00", days: [] },
    });
    expect(result).toEqual({
      ok: false,
      error: "Tu as atteint le nombre maximum de rappels. Retires-en un pour en ajouter un autre.",
    });
  });

  it("modifie un rappel de son compte sans toucher à son objet", async () => {
    mocks.answers.push(
      PARIS,
      { data: { source_id: SOURCE_ID }, error: null },
      { data: ROW, error: null },
    );
    const result = await saveReminder({
      id: ID,
      title: "ignoré",
      source: { type: "habit", id: SOURCE_ID },
      schedule: { kind: "recurring", time: "07:30", days: [1, 2, 3, 4, 5] },
    });
    expect(result.ok).toBe(true);
    const update = argsOf("update")[0]?.[0] as Record<string, unknown>;
    expect(update).not.toHaveProperty("title");
    expect(update).not.toHaveProperty("source_id");
    expect(update).not.toHaveProperty("user_id");
    expect(mocks.queries[2]).toContainEqual({ method: "eq", args: ["user_id", "user-1"] });
  });

  it("modifie le titre et le moment d'un rappel libre", async () => {
    mocks.answers.push(
      PARIS,
      { data: { source_id: null }, error: null },
      { data: { ...ROW, title: "Appeler papa" }, error: null },
    );
    const result = await saveReminder({
      id: ID,
      title: "Appeler papa",
      source: null,
      schedule: { kind: "once", date: "2026-12-22", time: "10:00" },
    });
    expect(result.ok && result.data.title).toBe("Appeler papa");
    expect(argsOf("update")[0]?.[0]).toMatchObject({
      title: "Appeler papa",
      kind: "once",
      fire_at: "2026-12-22T09:00:00.000Z",
      time_of_day: null,
    });
  });

  it("refuse sans session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    const result = await saveReminder({
      title: "x",
      source: null,
      schedule: { kind: "recurring", time: "08:00", days: [] },
    });
    expect(result.ok).toBe(false);
    expect(mocks.queries).toHaveLength(0);
  });
});

describe("listReminders, setReminderEnabled, deleteReminder", () => {
  it("liste les rappels d'un objet du compte, dans le fuseau du compte", async () => {
    mocks.answers.push(PARIS, { data: [ROW], error: null });
    const result = await listReminders({ type: "routine", id: SOURCE_ID });
    expect(result.ok && result.data[0]?.schedule).toEqual({
      kind: "recurring",
      time: "07:30",
      days: [1, 2, 3, 4, 5],
    });
    expect(mocks.queries[1]).toEqual(
      expect.arrayContaining([
        { method: "eq", args: ["user_id", "user-1"] },
        { method: "eq", args: ["source_type", "routine"] },
        { method: "eq", args: ["source_id", SOURCE_ID] },
      ]),
    );
  });

  it("active, désactive et supprime seulement dans son compte", async () => {
    mocks.answers.push({ data: { id: ID }, error: null });
    expect((await setReminderEnabled({ id: ID, enabled: false })).ok).toBe(true);
    expect(argsOf("update")[0]).toEqual([{ enabled: false }]);
    mocks.answers.push({ data: null, error: null });
    expect(await setReminderEnabled({ id: ID, enabled: true })).toEqual({
      ok: false,
      error: "Ce rappel n'existe plus.",
    });
    expect((await deleteReminder({ id: ID })).ok).toBe(true);
    for (const calls of mocks.queries) {
      expect(calls).toContainEqual({ method: "eq", args: ["user_id", "user-1"] });
    }
  });
});

describe("saveMoonReminders", () => {
  const NONE = { data: [], error: null };
  const ONE = { data: [{ id: ID }], error: null };

  it("crée au premier allumage, avec son texte et son heure", async () => {
    mocks.answers.push(PARIS, NONE, NONE, { error: null });
    expect((await saveMoonReminders({ phases: ["full"], time: "20:00" })).ok).toBe(true);
    // Rien n'est créé pour la nouvelle lune, restée éteinte.
    expect(argsOf("insert")).toEqual([
      [
        {
          ...MOON_MESSAGES.full,
          user_id: "user-1",
          kind: "lunar",
          moon_phase: "full",
          time_of_day: "20:00",
          timezone: "Europe/Paris",
        },
      ],
    ]);
  });

  it("change l'heure et éteint sans rien recréer", async () => {
    mocks.answers.push(PARIS, ONE, ONE);
    expect((await saveMoonReminders({ phases: ["new"], time: "21:30" })).ok).toBe(true);
    const common = { time_of_day: "21:30", timezone: "Europe/Paris" };
    expect(argsOf("update")).toEqual([
      [{ enabled: true, ...common }],
      [{ enabled: false, ...common }],
    ]);
    expect(argsOf("eq").filter(([column]) => column === "user_id")).toEqual([
      ["user_id", "user-1"],
      ["user_id", "user-1"],
    ]);
    expect(argsOf("insert")).toEqual([]);
  });

  it("un rappel créé au même moment ailleurs prend ce réglage", async () => {
    mocks.answers.push(PARIS, NONE, { error: { code: "23505" } }, ONE, NONE);
    expect((await saveMoonReminders({ phases: ["new"], time: "20:00" })).ok).toBe(true);
    expect(argsOf("update")).toHaveLength(3);
  });

  it("explique la limite, et refuse une saisie ou une session invalide", async () => {
    mocks.answers.push(PARIS, NONE, { error: { code: "54000" } });
    expect(await saveMoonReminders({ phases: ["new"], time: "20:00" })).toEqual({
      ok: false,
      error: expect.stringContaining("nombre maximum de rappels"),
    });
    mocks.queries.length = 0;
    expect((await saveMoonReminders({ phases: ["new"], time: "25:00" })).ok).toBe(false);
    mocks.claims.mockResolvedValue({ data: null });
    expect((await saveMoonReminders({ phases: ["new"], time: "20:00" })).ok).toBe(false);
    expect(mocks.queries).toHaveLength(0);
  });

  it("ses notifications respectent les longueurs de l'écran verrouillé", () => {
    for (const { title, body } of Object.values(MOON_MESSAGES)) {
      expect(notificationTitle(title)).toBe(title);
      expect(body.length).toBeLessThanOrEqual(80);
    }
  });
});

describe("rappels de départ (onboarding)", () => {
  const ROUTINE = {
    data: { id: SOURCE_ID, name: "Matin doux", scheduled_time: null, days_of_week: [] },
    error: null,
  };
  const WATER = {
    data: { id: ID, name: "Eau", target_per_day: 8, unit: "verres", days_of_week: [] },
    error: null,
  };

  it("propose la routine du matin et l'eau, lues côté serveur", async () => {
    mocks.answers.push(ROUTINE, WATER, { data: [], error: null });
    const result = await listStarterReminders({});
    expect(result).toEqual({
      ok: true,
      data: [
        { key: "morning", name: "Matin doux", detail: "7 h 30 · Chaque jour" },
        { key: "water", name: "Eau", detail: "Toutes les 2 h · 8 verres" },
      ],
    });
    expect(argsOf("eq")).toContainEqual(["moment", "matin"]);
    expect(argsOf("eq")).toContainEqual(["metric", "water"]);
    expect(argsOf("is")).toContainEqual(["archived_at", null]);
  });

  it("ne repropose pas un objet qui a déjà un rappel", async () => {
    mocks.answers.push(ROUTINE, WATER, { data: [{ source_id: SOURCE_ID }], error: null });
    const result = await listStarterReminders({});
    expect(result.ok && result.data.map((s) => s.key)).toEqual(["water"]);
  });

  it("crée seulement les rappels choisis, au nom de l'objet et sans doublon", async () => {
    mocks.answers.push(ROUTINE, WATER, { data: [], error: null }, PARIS, { error: null });
    const result = await createStarterReminders({ keys: ["water"] });
    expect(result).toEqual({ ok: true, data: ["water"] });
    const [rows] = argsOf("insert")[0] as [Record<string, unknown>[]];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "interval",
      interval_minutes: 120,
      title: "Eau",
      source_type: "habit",
      source_id: ID,
      user_id: "user-1",
    });
  });

  it("ne crée rien quand tout est déjà en place", async () => {
    mocks.answers.push(
      ROUTINE,
      { data: null, error: null },
      {
        data: [{ source_id: SOURCE_ID }],
        error: null,
      },
    );
    expect(await createStarterReminders({ keys: ["morning", "water"] })).toEqual({
      ok: true,
      data: [],
    });
    expect(argsOf("insert")).toEqual([]);
  });

  it("refuse une clé inconnue", async () => {
    const result = await createStarterReminders({ keys: ["lune"] } as never);
    expect(result.ok).toBe(false);
  });
});

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatDays,
  formatMinutes,
  routineDetail,
  templatesToDiscover,
  totalMinutes,
} from "../logic";
import { SaveRoutineSchema } from "../schemas";
import { TEMPLATES } from "../templates";

const ROUTINE = {
  id: null,
  name: " Matin doux ",
  moment: "matin",
  scheduledTime: "07:30",
  days: [5, 1, 5, 3],
  steps: [{ title: " Verre d'eau ", description: "  ", durationMinutes: null }],
} as const;

describe("SaveRoutineSchema", () => {
  it("nettoie la saisie et range les jours", () => {
    expect(SaveRoutineSchema.parse(ROUTINE)).toEqual({
      ...ROUTINE,
      name: "Matin doux",
      days: [1, 3, 5],
      steps: [{ title: "Verre d'eau", description: null, durationMinutes: null }],
    });
  });

  it.each([
    ["sans étape", { steps: [] }],
    ["51 étapes", { steps: Array.from({ length: 51 }, () => ROUTINE.steps[0]) }],
    ["étape sans titre", { steps: [{ title: " ", description: null, durationMinutes: null }] }],
    ["durée nulle", { steps: [{ title: "x", description: null, durationMinutes: 0 }] }],
    ["durée démesurée", { steps: [{ title: "x", description: null, durationMinutes: 601 }] }],
    ["durée décimale", { steps: [{ title: "x", description: null, durationMinutes: 2.5 }] }],
    ["nom vide", { name: "  " }],
    ["moment inconnu", { moment: "midi" }],
    ["jour 8", { days: [8] }],
    ["heure invalide", { scheduledTime: "25:00" }],
    ["identifiant invalide", { id: "42" }],
  ])("refuse : %s", (_, patch) => {
    expect(SaveRoutineSchema.safeParse({ ...ROUTINE, ...patch }).success).toBe(false);
  });
});

describe("durées et jours", () => {
  it("additionne les étapes chronométrées", () => {
    expect(
      totalMinutes([{ durationMinutes: 5 }, { durationMinutes: null }, { durationMinutes: 15 }]),
    ).toBe(20);
  });

  it.each([
    [5, "5 min"],
    [60, "1 h"],
    [65, "1 h 05"],
    [150, "2 h 30"],
  ])("%i minutes : %s", (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text.replaceAll(" ", "\u00a0"));
  });

  it.each([
    [[], "Tous les jours"],
    [[1, 2, 3, 4, 5, 6, 7], "Tous les jours"],
    [[5, 4, 3, 2, 1], "En semaine"],
    [[7, 6], "Le week-end"],
    [[7], "Chaque dimanche"],
    [[1, 3, 5], "Lun., mer., ven."],
  ])("jours %j : %s", (days, text) => {
    expect(formatDays(days)).toBe(text);
  });

  it("ne dit la durée et les jours que s'ils apportent quelque chose", () => {
    const spaced = (text: string) => text.replaceAll("\u00a0", " ");
    expect(spaced(routineDetail(6, 20, []))).toBe("6 étapes · 20 min");
    expect(spaced(routineDetail(1, 0, [7]))).toBe("1 étape · Chaque dimanche");
    expect(routineDetail(6, 20, [])).toMatch(/^6\u00a0étapes · 20\u00a0min$/);
  });
});

describe("modèles", () => {
  it("ne propose pas un modèle déjà présent, quelle que soit la casse ou l'accent", () => {
    const names = templatesToDiscover(TEMPLATES, ["matin", " SOIR", "Sommeil etoile"]).map(
      ({ name }) => name,
    );
    expect(names).toEqual(["Sport", "Skincare", "Sunday Reset", "Réveil en douceur"]);
  });

  it("chaque modèle est une routine valide", () => {
    for (const { name, moment, days, steps } of TEMPLATES) {
      const routine = { id: null, name, moment, scheduledTime: null, days, steps };
      expect(SaveRoutineSchema.safeParse(routine).success, name).toBe(true);
    }
  });

  it("les modèles de départ sont ceux que crée la base", () => {
    const dir = join(process.cwd(), "supabase/migrations");
    const file = readdirSync(dir).find((name) => name.endsWith("_routines_save_and_defaults.sql"));
    const sql = readFileSync(join(dir, file!), "utf8");
    const seeded = [
      ...sql.matchAll(
        /\(\d, '([^']+)', '(\w+)', '\w+', '(\{[\d,]*\})'(?:::smallint\[\])?, \$j\$(\[[^$]+\])\$j\$/g,
      ),
    ].map(([, name, moment, days, steps]) => ({
      name,
      moment,
      days: JSON.parse(days!.replace("{", "[").replace("}", "]")),
      steps: (JSON.parse(steps!) as { title: string; duration_minutes?: number }[]).map((step) => ({
        title: step.title,
        description: null,
        durationMinutes: step.duration_minutes ?? null,
      })),
    }));
    const defaults = TEMPLATES.slice(0, 5).map(({ name, moment, days, steps }) => ({
      name,
      moment,
      days,
      steps,
    }));
    expect(seeded).toEqual(defaults);
  });
});

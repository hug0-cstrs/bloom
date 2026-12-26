import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  exerciseDetail,
  findLast,
  lastTimeText,
  readExercises,
  readWeight,
  readWhole,
  workoutDetail,
  type LastTime,
  type Workout,
} from "../logic";
import { WorkoutList } from "../workout-list";
import { readCount } from "../workouts-screen";

const actions = vi.hoisted(() => ({ saveWorkout: vi.fn(), deleteWorkout: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("../queries", () => ({}));
vi.mock("@/features/profile/queries", () => ({}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const TODAY = "2026-12-21";
const LEGS: Workout = {
  id: "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61",
  date: "2026-12-14",
  kind: "jambes",
  minutes: 45,
  feeling: 3,
  note: "Belle lumière",
  exercises: [{ exercise: "Squat", sets: 3, reps: 10, weight: 42.5 }],
};
const RUN: Workout = {
  ...LEGS,
  id: "6b1d9c40-2f3e-4a5b-9c8d-7e6f5a4b3c2d",
  date: "2026-11-30",
  kind: "cardio",
  minutes: null,
  feeling: null,
  note: "",
  exercises: [],
};
const HISTORY: LastTime[] = [{ ...LEGS.exercises[0]!, workout: LEGS.id, date: LEGS.date }];

const list = (workouts: Workout[], moreHref: string | null = null) => (
  <WorkoutList workouts={workouts} history={HISTORY} today={TODAY} moreHref={moreHref} />
);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = (name: string) => act(async () => press(name));

beforeEach(() => {
  vi.clearAllMocks();
  actions.saveWorkout.mockResolvedValue({ ok: true });
  actions.deleteWorkout.mockResolvedValue({ ok: true });
});

describe("textes et saisie", () => {
  it.each([
    [3, 10, 42.5, "3 × 10 à 42,5 kg"],
    [3, 10, null, "3 × 10"],
    [2, null, 20, "2 séries à 20 kg"],
    [1, null, null, "1 série"],
  ])("%s séries, %s répétitions, %s kg : « %s »", (sets, reps, weight, text) => {
    expect(exerciseDetail({ sets, reps, weight }).replaceAll("\u00a0", " ")).toBe(text);
  });

  it("résume la séance sans inventer ce qui manque", () => {
    expect(workoutDetail(LEGS)).toBe("45\u00a0min · Juste bien");
    expect(workoutDetail(RUN)).toBe("");
  });

  it("lit les nombres à la française, et refuse le reste", () => {
    expect([readWhole("", 99), readWhole("12", 99), readWhole("100", 99)]).toEqual([
      null,
      12,
      undefined,
    ]);
    expect(readWhole("1,5", 99)).toBeUndefined();
    expect(["42,5", "42.25", "0", "", "-3", "1e3", "1000", "1,234"].map(readWeight)).toEqual([
      42.5,
      42.25,
      null,
      null,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("ignore les exercices laissés vides et nomme celui à corriger", () => {
    const blank = { key: "a", exercise: "", sets: "", reps: "", weight: "" };
    expect(readExercises([blank, { ...blank, exercise: " Gainage " }])).toEqual([
      { exercise: "Gainage", sets: 1, reps: null, weight: null },
    ]);
    expect(readExercises([{ ...blank, reps: "10" }])).toEqual({
      problem: "Donne un nom à chaque exercice.",
    });
    expect(readExercises([{ ...blank, exercise: "Squat", weight: "lourd" }])).toEqual({
      problem: "Vérifie les nombres de «\u00a0Squat\u00a0».",
    });
  });

  it("rappelle la dernière fois, jamais la séance elle-même ni une plus tardive", () => {
    const now = { workout: RUN.id, date: TODAY };
    const last = findLast(HISTORY, " squat ", now);
    expect(last && lastTimeText(last).replaceAll("\u00a0", " ")).toBe(
      "Dernière fois, le 14 décembre : 3 × 10 à 42,5 kg",
    );
    expect(findLast(HISTORY, "", now)).toBeNull();
    expect(findLast(HISTORY, "Squat", { workout: LEGS.id, date: TODAY })).toBeNull();
    expect(findLast(HISTORY, "Squat", { workout: RUN.id, date: "2026-12-01" })).toBeNull();
  });

  it("lit l'adresse avec prudence", () => {
    expect([undefined, "60", "61", "-5", "x", "99999", ["60", "90"]].map(readCount)).toEqual([
      30, 60, 90, 30, 30, 990, 30,
    ]);
  });
});

describe("Mes séances", () => {
  it("regroupe par mois et montre le détail", () => {
    render(list([LEGS, RUN], "/suivi/seances?nombre=60"));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "décembre 2026",
      "novembre 2026",
    ]);
    const december = within(screen.getByRole("region", { name: "décembre 2026" }));
    expect(december.getByRole("button", { name: "Jambes" })).toBeInTheDocument();
    expect(december.getByText("Squat")).toBeInTheDocument();
    expect(december.getByText("Belle lumière")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les plus anciennes" })).toHaveAttribute(
      "href",
      "/suivi/seances?nombre=60",
    );
  });

  it("demande seulement le type", async () => {
    render(list([]));
    press("Noter une séance");
    await submit("Noter la séance");
    expect(screen.getByText("Choisis un type de séance.")).toBeInTheDocument();
    press("Cardio");
    await submit("Noter la séance");
    expect(actions.saveWorkout).toHaveBeenCalledExactlyOnceWith({
      id: expect.any(String),
      date: TODAY,
      kind: "cardio",
      minutes: null,
      feeling: null,
      note: "",
      exercises: [],
    });
  });

  it("note un exercice en reprenant la dernière fois", async () => {
    render(list([LEGS]));
    press("Noter une séance");
    press("Haut du corps");
    press("Légère");
    // Le ressenti reste facultatif : le toucher à nouveau le retire.
    press("Légère");
    press("Ajouter un exercice");
    const name = screen.getByRole("combobox", { name: "Exercice 1" });
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: "squat" } });
    expect(screen.getByText(/^Dernière fois, le 14 décembre/)).toBeInTheDocument();
    press("Reprendre");
    type("Charge (kg)", "45");
    expect(screen.queryByRole("button", { name: "Reprendre" })).not.toBeInTheDocument();
    await submit("Noter la séance");
    expect(actions.saveWorkout.mock.calls[0]![0]).toMatchObject({
      kind: "haut",
      feeling: null,
      exercises: [{ exercise: "squat", sets: 3, reps: 10, weight: 45 }],
    });
  });

  it("garde la saisie quand l'enregistrement échoue, et renvoie la même séance", async () => {
    actions.saveWorkout.mockRejectedValueOnce(new Error("réseau"));
    render(list([]));
    press("Noter une séance");
    press("Autre");
    type("Durée (min)", "20");
    await submit("Noter la séance");
    expect(screen.getByText(/^Pas de connexion pour le moment/)).toBeInTheDocument();
    expect(screen.getByLabelText("Durée (min)")).toHaveValue("20");
    await submit("Noter la séance");
    const [first, second] = actions.saveWorkout.mock.calls.map(([sent]) => sent);
    expect(second).toEqual(first);
  });

  it("refuse un jour à venir ou une durée illisible", async () => {
    render(list([]));
    press("Noter une séance");
    press("Autre");
    type("Jour", "2026-12-22");
    await submit("Noter la séance");
    expect(screen.getByText("Choisis un jour passé, ou aujourd'hui.")).toBeInTheDocument();
    type("Jour", TODAY);
    type("Durée (min)", "1,5");
    await submit("Noter la séance");
    expect(screen.getByText(/^Une durée va de 1 à 600 minutes/)).toBeInTheDocument();
    expect(actions.saveWorkout).not.toHaveBeenCalled();
  });

  it("modifie, puis supprime avec un retour possible", async () => {
    render(list([LEGS]));
    press("Jambes");
    type("Note", "Vent frais");
    await submit("Enregistrer");
    expect(actions.saveWorkout).toHaveBeenLastCalledWith({ ...LEGS, note: "Vent frais" });

    press("Jambes");
    await submit("Supprimer la séance");
    expect(actions.deleteWorkout).toHaveBeenCalledExactlyOnceWith({ id: LEGS.id });
    expect(screen.getByRole("status")).toHaveTextContent("Séance supprimée.");
    await submit("Annuler");
    expect(actions.saveWorkout).toHaveBeenLastCalledWith(LEGS);
  });
});

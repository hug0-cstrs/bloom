import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HabitChip } from "@/components/bloom/habit-chip";
import { incrementHabit } from "@/features/habits/actions";
import { HabitRow } from "@/features/habits/habit-row";
import { WithOutbox } from "@/features/offline/__tests__/with-outbox";
import { reachesGoal } from "@/features/habits/logic";
import { routineMoment } from "@/features/routines/logic";
import { ResetCard } from "@/features/routines/reset-card";
import { RoutineCard } from "@/features/routines/routine-card";
import { toggleTask } from "@/features/tasks/actions";
import { PrioritiesCard } from "@/features/tasks/priorities-card";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  rpc: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  updated: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock("@/lib/supabase/server", () => {
  const query = {
    update: (values: unknown) => (mocks.update(values), query),
    eq: (...filter: unknown[]) => (mocks.eq(...filter), query),
    select: () => query,
    maybeSingle: mocks.updated,
  };
  return {
    createClient: async () => ({
      auth: { getClaims: mocks.claims },
      from: () => query,
      rpc: mocks.rpc,
    }),
  };
});

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const OTHER_ID = "7a1b2c3d-4e5f-4a6b-9c8d-0e1f2a3b4c5d";
const DATE = "2026-12-20";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.updated.mockResolvedValue({ data: { id: ID }, error: null });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("toggleTask", () => {
  it("coche et décoche une tâche du compte connecté", async () => {
    expect((await toggleTask({ id: ID, done: true })).ok).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith({ completed_at: expect.any(String) });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect((await toggleTask({ id: ID, done: false })).ok).toBe(true);
    expect(mocks.update).toHaveBeenLastCalledWith({ completed_at: null });
  });

  it("signale une tâche introuvable, refuse sans session", async () => {
    mocks.updated.mockResolvedValue({ data: null, error: null });
    expect(await toggleTask({ id: ID, done: true })).toEqual({
      ok: false,
      error: "Cette tâche n'existe plus.",
    });
    mocks.update.mockClear();
    mocks.claims.mockResolvedValue({ data: null });
    expect((await toggleTask({ id: ID, done: true })).ok).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

it("toggleTask garde le moment du geste, jamais dans l'avenir", async () => {
  await toggleTask({ id: ID, done: true, at: "2026-12-20T08:00:00.000Z" });
  expect(mocks.update).toHaveBeenLastCalledWith({ completed_at: "2026-12-20T08:00:00.000Z" });
  await toggleTask({ id: ID, done: true, at: "2999-01-01T00:00:00.000Z" });
  const { completed_at } = mocks.update.mock.lastCall![0] as { completed_at: string };
  expect(Date.parse(completed_at)).toBeLessThanOrEqual(Date.now());
});

describe("incrementHabit", () => {
  it("laisse la base additionner", async () => {
    expect((await incrementHabit({ id: ID, date: DATE, delta: 1 })).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("increment_habit", {
      p_habit_id: ID,
      p_date: DATE,
      p_delta: 1,
    });
    // Aucune lecture en plus pour un geste ordinaire.
    expect(mocks.updated).not.toHaveBeenCalled();
  });

  it("dit si la fleur du jour est éclose quand l'objectif est atteint", async () => {
    const reach = () => incrementHabit({ id: ID, date: DATE, delta: 1, goal: true });
    expect(await reach()).toEqual({ ok: true, data: { bloomed: true } });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(mocks.eq).toHaveBeenCalledWith("bloomed_on", DATE);
    mocks.updated.mockResolvedValue({ data: null, error: null });
    expect(await reach()).toEqual({ ok: true, data: { bloomed: false } });
    // Le geste est enregistré : une lecture ratée ne le fait pas échouer.
    mocks.updated.mockResolvedValue({ data: null, error: { code: "XX000" } });
    expect(await reach()).toEqual({ ok: true, data: { bloomed: false } });
  });

  it.each([
    { id: "1", date: DATE, delta: 1 },
    { id: ID, date: "hier", delta: 1 },
    { id: ID, date: DATE, delta: 0.5 },
    { id: ID, date: DATE, delta: 10_001 },
  ])("refuse %o", async (input) => {
    expect((await incrementHabit(input)).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("routineMoment", () => {
  it.each([
    ["04:59", null],
    ["05:00", "matin"],
    ["11:59", "matin"],
    ["12:00", null],
    ["17:59", null],
    ["18:00", "soir"],
    ["23:59", "soir"],
    ["00:00", null],
  ])("à %s : %s", (time, expected) => {
    expect(routineMoment(new Date(`2026-01-14T${time}:00+01:00`), "Europe/Paris")).toBe(expected);
  });
});

it("reachesGoal : seulement au passage de l'objectif", () => {
  expect(reachesGoal(7, 1, 8)).toBe(true);
  expect(reachesGoal(6, 1, 8)).toBe(false);
  expect(reachesGoal(8, 1, 8)).toBe(false);
  expect(reachesGoal(8, -1, 8)).toBe(false);
});

describe("PrioritiesCard", () => {
  const base = { notes: null, dueDate: DATE, isPriority: true, done: false };
  const tasks = [
    { ...base, id: ID, title: "Appeler le dentiste", dueTime: "10:30:00" },
    { ...base, id: OTHER_ID, title: "Acheter des fleurs", dueTime: null },
  ];

  it("compte, range la tâche cochée en bas, et revient en arrière en cas de refus", async () => {
    let answer: (value: { data: null; error: object | null }) => void = () => undefined;
    mocks.updated.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(<PrioritiesCard date={DATE} tasks={tasks} />, { wrapper: WithOutbox });
    expect(screen.getByText("0/2 accomplie")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: /dentiste/ }));
    await waitFor(() => expect(screen.getByText("1/2 accomplie")).toBeInTheDocument());
    const names = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(names).toEqual([
      "Modifier : Acheter des fleurs",
      "Modifier : Appeler le dentiste10\u00A0h\u00A030",
    ]);

    answer({ data: null, error: null });
    await waitFor(() => expect(screen.getByText("0/2 accomplie")).toBeInTheDocument());
    expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith("Cette tâche n'existe plus.");
  });

  it("propose une priorité du jour quand il n'y en a pas", async () => {
    render(<PrioritiesCard date={DATE} tasks={[]} />, { wrapper: WithOutbox });
    fireEvent.click(screen.getByRole("button", { name: "Choisir une priorité" }));
    expect(await screen.findByLabelText("Date")).toHaveValue(DATE);
    expect(screen.getByRole("switch", { name: "Prioritaire" })).toBeChecked();
  });

  it("n'en propose plus au-delà de trois", () => {
    const third = { ...base, id: "3", title: "Lire", dueTime: null };
    const { rerender } = render(<PrioritiesCard date={DATE} tasks={tasks} />, {
      wrapper: WithOutbox,
    });
    expect(screen.getByRole("button", { name: "Ajouter une priorité" })).toBeInTheDocument();
    rerender(<PrioritiesCard date={DATE} tasks={[...tasks, third]} />);
    expect(screen.queryByRole("button", { name: "Ajouter une priorité" })).toBeNull();
  });
});

describe("HabitChip", () => {
  function setup() {
    vi.useFakeTimers();
    const onAdd = vi.fn();
    const onDetail = vi.fn();
    render(
      <HabitChip
        name="Hydratation"
        value={3}
        target={8}
        unit="verres"
        icon={null}
        onAdd={onAdd}
        onDetail={onDetail}
      />,
    );
    return { onAdd, onDetail, chip: screen.getByRole("button", { name: /^Hydratation 3\/8/ }) };
  }

  it("tap : ajoute, sans ouvrir le détail", () => {
    const { onAdd, onDetail, chip } = setup();
    fireEvent.pointerDown(chip, { button: 0 });
    vi.advanceTimersByTime(200);
    fireEvent.pointerUp(chip);
    fireEvent.click(chip, { detail: 1 });
    vi.advanceTimersByTime(1000);
    expect(onAdd).toHaveBeenCalledOnce();
    expect(onDetail).not.toHaveBeenCalled();
  });

  it("appui long : ouvre le détail, sans ajouter", () => {
    const { onAdd, onDetail, chip } = setup();
    fireEvent.pointerDown(chip, { button: 0 });
    vi.advanceTimersByTime(500);
    fireEvent.pointerUp(chip);
    // Annulé : le relâcher ne clique pas dans la feuille ouverte sous le doigt.
    expect(fireEvent.touchEnd(chip)).toBe(false);
    fireEvent.click(chip, { detail: 1 });
    expect(onDetail).toHaveBeenCalledOnce();
    expect(onAdd).not.toHaveBeenCalled();
    // Le clavier fonctionne toujours ensuite.
    fireEvent.click(chip, { detail: 0 });
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it("défilement : n'ouvre rien", () => {
    const { onDetail, chip } = setup();
    fireEvent.pointerDown(chip, { button: 0 });
    fireEvent.pointerCancel(chip);
    vi.advanceTimersByTime(1000);
    expect(onDetail).not.toHaveBeenCalled();
  });

  it("offre un bouton « Détail » au clavier", () => {
    const { onDetail } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Détail : Hydratation" }));
    expect(onDetail).toHaveBeenCalledOnce();
  });
});

describe("HabitRow", () => {
  const habit = { id: ID, icon: null, color: "sky", unit: null, isWater: false };

  it("compte chaque tap et fête l'objectif atteint", async () => {
    render(
      <HabitRow date={DATE} habits={[{ ...habit, name: "Lecture", target: 10, value: 9 }]} />,
      { wrapper: WithOutbox },
    );
    fireEvent.click(screen.getByRole("button", { name: /^Lecture 9\/10/ }));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledOnce());
    expect(mocks.toastSuccess).toHaveBeenCalledWith("La fleur du jour est éclose 🌸");
    expect(mocks.rpc).toHaveBeenCalledWith(
      "increment_habit",
      expect.objectContaining({ p_delta: 1 }),
    );
  });

  it("n'annonce pas une fleur encore en bouton", async () => {
    mocks.updated.mockResolvedValue({ data: null, error: null });
    render(
      <HabitRow date={DATE} habits={[{ ...habit, name: "Lecture", target: 10, value: 9 }]} />,
      { wrapper: WithOutbox },
    );
    fireEvent.click(screen.getByRole("button", { name: /^Lecture 9\/10/ }));
    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Bien joué, ton jardin grandit 🌱"),
    );
  });

  const lecture = (value: number) => (
    <HabitRow
      date={DATE}
      habits={[{ ...habit, name: "Lecture", target: 10, value, unit: "pages" }]}
    />
  );

  it("un tap de trop s'annule, même celui qui atteint l'objectif", async () => {
    const { rerender } = render(lecture(9), { wrapper: WithOutbox });
    expect(screen.queryByRole("button", { name: "Annuler" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Lecture/ }));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledOnce());
    rerender(lecture(10));
    expect(screen.getByRole("status")).toHaveTextContent("Lecture : 10/10 pages");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    });
    expect(mocks.rpc.mock.calls.map(([, args]) => args)).toEqual([
      { p_habit_id: ID, p_date: DATE, p_delta: 1, p_tap: expect.any(String) },
      { p_habit_id: ID, p_date: DATE, p_delta: -1, p_tap: expect.any(String) },
    ]);
    expect(screen.queryByRole("button", { name: "Annuler" })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/appuie longtemps pour corriger/);
  });

  it("un tap refusé est retiré, et le dit", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "23503" } });
    render(lecture(3), { wrapper: WithOutbox });
    fireEvent.click(screen.getByRole("button", { name: /^Lecture/ }));
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith("Cette habitude n'existe plus."),
    );
    expect(await screen.findByRole("button", { name: /^Lecture 3\/10/ })).toBeInTheDocument();
  });

  const openDetail = async (value: number) => {
    render(lecture(value), { wrapper: WithOutbox });
    fireEvent.click(screen.getByRole("button", { name: "Détail : Lecture" }));
    return within(await screen.findByRole("dialog", { name: "Lecture" }));
  };

  it("le détail se ferme sur une valeur partielle, déjà enregistrée", async () => {
    const sheet = await openDetail(2);
    await act(async () => {
      fireEvent.click(sheet.getByRole("button", { name: "Ajouter 1" }));
    });
    expect(mocks.rpc).toHaveBeenCalledOnce();
    fireEvent.click(sheet.getByRole("button", { name: "Terminé" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Fermer n'ajoute rien.
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });

  it("le détail complète l'objectif d'un coup, puis ne le propose plus", async () => {
    const sheet = await openDetail(3);
    await act(async () => {
      fireEvent.click(sheet.getByRole("button", { name: "J'ai atteint mon objectif" }));
    });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "increment_habit",
      expect.objectContaining({ p_delta: 7 }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("objectif atteint : il ne reste qu'à fermer", async () => {
    const sheet = await openDetail(10);
    expect(sheet.queryByRole("button", { name: /objectif/ })).toBeNull();
    expect(sheet.getByText("Objectif du jour atteint")).toBeInTheDocument();
    expect(sheet.getByRole("button", { name: "Terminé" })).toBeInTheDocument();
  });

  it("une habitude unique déjà faite ouvre le détail au lieu de compter double", async () => {
    render(
      <HabitRow date={DATE} habits={[{ ...habit, name: "Méditation", target: 1, value: 1 }]} />,
      { wrapper: WithOutbox },
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^Méditation 1\/1/ }));
    });
    expect(screen.getByRole("dialog", { name: "Méditation" })).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

it("ResetCard : à commencer, puis à reprendre", () => {
  const routine = { id: "r2", name: "Sunday Reset", moment: "sunday_reset" as const, total: 6 };
  const { rerender } = render(<ResetCard routine={{ ...routine, done: 0, next: "Bilan" }} />);
  expect(screen.getByRole("link")).toHaveAttribute("href", "/routines/r2/lecture");
  expect(screen.getByText("Prépare une semaine toute neuve")).toBeInTheDocument();
  rerender(<ResetCard routine={{ ...routine, done: 2, next: "Ménage express" }} />);
  expect(screen.getByText("À reprendre : Ménage express")).toBeInTheDocument();
});

describe("RoutineCard", () => {
  const routine = { id: "r1", name: "Rituel du soir", moment: "soir" as const, total: 6 };

  it("propose de commencer, de reprendre, puis félicite", () => {
    const { rerender } = render(<RoutineCard routine={{ ...routine, done: 0, next: "Sérum" }} />);
    expect(screen.getByRole("link", { name: "Commencer" })).toHaveAttribute(
      "href",
      "/routines/r1/lecture",
    );
    rerender(<RoutineCard routine={{ ...routine, done: 4, next: "Lecture" }} />);
    expect(screen.getByRole("link", { name: "Reprendre" })).toBeInTheDocument();
    expect(screen.getByText("Lecture")).toBeInTheDocument();
    rerender(<RoutineCard routine={{ ...routine, done: 6, next: undefined }} />);
    expect(screen.getByText("Accomplie. Belle nuit à toi.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

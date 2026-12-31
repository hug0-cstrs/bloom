import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WithOutbox } from "@/features/offline/__tests__/with-outbox";
import type { Reminder } from "@/features/reminders/schemas";
import type { Task } from "@/features/tasks/schemas";
import { PlanningBoard } from "../board";
import { moveId } from "@/lib/utils";
import {
  applyPatch,
  rankOf,
  taskItem,
  type PlanDay,
  type PlanItem,
  type PlanTarget,
} from "../logic";
import { readPlanningParams } from "../params";

const actions = vi.hoisted(() => ({
  toggleTask: vi.fn(),
  reorderTasks: vi.fn(),
  deleteTask: vi.fn(),
  restoreTask: vi.fn(),
}));
const { toast } = vi.hoisted(() => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));
const reminders = vi.hoisted(() => ({
  listReminders: vi.fn(),
  saveReminder: vi.fn(),
  deleteReminder: vi.fn(),
  setReminderEnabled: vi.fn(),
}));
vi.mock("@/features/reminders/actions", () => reminders);
vi.mock("@/features/tasks/actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast }));

const WEEK = [14, 15, 16, 17, 18, 19, 20];
const BREAD: Task = {
  id: "t1",
  title: "Acheter du pain",
  notes: null,
  dueDate: "2026-12-16",
  dueTime: "18:00:00",
  isPriority: true,
  done: false,
};
const IDEA: Task = { ...BREAD, id: "t2", title: "Trier les photos", dueDate: null, dueTime: null };

const CALL: Reminder = {
  id: "m1",
  title: "Appeler maman",
  enabled: true,
  schedule: { kind: "once", date: "2026-12-20", time: "18:00" },
};
const CALL_ITEM: PlanItem = {
  id: CALL.id,
  kind: "reminder",
  title: CALL.title,
  detail: "Rappel",
  time: "18:00:00",
  done: false,
  reminder: CALL,
};

const days = WEEK.map((day): PlanDay => ({
  date: `2026-12-${day}`,
  label: `jour ${day} décembre`,
  weekday: "j",
  day,
  moon: { name: "Pleine lune", illumination: 1, waxing: true },
  items: day === 16 ? [taskItem(BREAD)] : day === 20 ? [CALL_ITEM] : [],
}));

function setup(
  view: "jour" | "semaine" = "jour",
  unscheduled = [IDEA],
  target: PlanTarget | null = null,
) {
  render(
    <PlanningBoard
      days={days}
      unscheduled={unscheduled.map(taskItem)}
      today="2026-12-20"
      selected="2026-12-20"
      view={view}
      previous="2026-12-13"
      next="2026-12-27"
      target={target}
    />,
    { wrapper: WithOutbox },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/planning");
});

describe("readPlanningParams", () => {
  const today = "2026-12-20";
  it("lit un jour et une vue", () => {
    expect(readPlanningParams({ jour: "2027-01-02", vue: "semaine" }, today)).toEqual({
      date: "2027-01-02",
      view: "semaine",
    });
  });
  it.each(["demain", "2026-02-30", "1026-01-01", "9999-01-01", ["2026-01-01", "x"], undefined])(
    "revient à aujourd'hui pour %j",
    (jour) => {
      expect(readPlanningParams({ jour, vue: "x" }, today)).toEqual({ date: today, view: "jour" });
    },
  );
  it("lit l'élément visé par une notification, et ignore ce qui n'est pas un identifiant", () => {
    const id = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
    expect(readPlanningParams({ rappel: id }, today).reminderId).toBe(id);
    expect(readPlanningParams({ tache: id }, today).taskId).toBe(id);
    const bad = readPlanningParams({ rappel: "1 or 1=1", tache: [id, id] }, today);
    expect([bad.reminderId, bad.taskId]).toEqual([undefined, undefined]);
  });
});

it("applyPatch : coche, retire, et laisse les routines tranquilles", () => {
  const routine = { ...taskItem(BREAD), id: "r1", kind: "routine" as const, task: undefined };
  const items = [taskItem(BREAD), taskItem(IDEA), routine];
  const shown = applyPatch(items, { state: { t1: "done", t2: "gone", r1: "gone" } });
  expect(shown.map(({ id, done }) => [id, done])).toEqual([
    ["t1", true],
    ["r1", false],
  ]);
  expect(shown[0]?.task?.done).toBe(true);
});

describe("ordre à la main", () => {
  const items = ["a", "b", "c", "d"].map((id) => taskItem({ ...IDEA, id }));
  it("range les tâches citées sans bouger les autres", () => {
    const shown = applyPatch(items, { rank: rankOf(["d", "b", "a"]) });
    expect(shown.map(({ id }) => id)).toEqual(["d", "b", "c", "a"]);
  });
  it("monte, descend, et s'arrête aux bords", () => {
    const ids = ["a", "b", "c"];
    expect(moveId(ids, "c", -1)).toEqual(["a", "c", "b"]);
    expect(moveId(ids, "a", 1)).toEqual(["b", "a", "c"]);
    expect(moveId(ids, "a", -1)).toBe(ids);
    expect(moveId(ids, "c", 1)).toBe(ids);
    expect(moveId(ids, "x", 1)).toBe(ids);
  });
});

describe("PlanningBoard", () => {
  const titles = () =>
    screen.getAllByRole("button", { name: /^Déplacer/ }).map((node) => node.ariaLabel);

  it("range au clavier : focus gardé, position annoncée, échec annulé", async () => {
    let answer: (value: object) => void = () => undefined;
    actions.reorderTasks.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    setup("jour", [IDEA, { ...IDEA, id: "t3", title: "Écrire à Zoé" }]);
    const handle = screen.getByRole("button", { name: "Déplacer : Trier les photos" });
    handle.focus();
    // La poignée est le seul arrêt : la ligne, rendue focalisable par Motion, n'enregistrait rien.
    expect(handle.closest("li")).not.toHaveAttribute("tabindex");
    fireEvent.keyDown(handle, { key: "ArrowUp" });
    expect(actions.reorderTasks).not.toHaveBeenCalled();
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    await waitFor(() =>
      expect(titles()).toEqual(["Déplacer : Écrire à Zoé", "Déplacer : Trier les photos"]),
    );
    expect(actions.reorderTasks).toHaveBeenCalledExactlyOnceWith({ ids: ["t3", "t2"] });
    expect(document.activeElement).toHaveAccessibleName("Déplacer : Trier les photos");
    expect(screen.getByText("Trier les photos, position 2 sur 2")).toBeInTheDocument();
    answer({ ok: false, error: "Raté." });
    await waitFor(() => expect(titles()[0]).toBe("Déplacer : Trier les photos"));
  });

  it("range sans glisser, avec Monter et Descendre", async () => {
    actions.reorderTasks.mockResolvedValue({ ok: true });
    setup("jour", [IDEA, { ...IDEA, id: "t3", title: "Écrire à Zoé" }]);
    fireEvent.click(screen.getByRole("button", { name: "Déplacer : Écrire à Zoé" }));
    expect(screen.getByRole("button", { name: "Descendre" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Monter" }));
    await waitFor(() =>
      expect(actions.reorderTasks).toHaveBeenCalledExactlyOnceWith({ ids: ["t3", "t2"] }),
    );
  });

  it("ne propose pas de ranger une tâche seule", () => {
    setup();
    expect(screen.queryByRole("button", { name: /^Déplacer/ })).not.toBeInTheDocument();
  });

  it("un rappel s'ouvre au toucher, se modifie et se supprime", async () => {
    reminders.saveReminder.mockResolvedValue({ ok: false, error: "Choisis un moment à venir." });
    reminders.deleteReminder.mockResolvedValue({ ok: true });
    setup();
    const open = () =>
      fireEvent.click(screen.getByRole("button", { name: /Modifier :\s*.*Appeler maman/ }));
    open();
    const title = await screen.findByLabelText("Titre");
    expect(title).toHaveValue("Appeler maman");
    fireEvent.change(title, { target: { value: "Appeler papa" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    // Un refus reste lisible dans la feuille, sans perdre la saisie.
    expect(await screen.findByText("Choisis un moment à venir.")).toBeInTheDocument();
    expect(title).toHaveValue("Appeler papa");
    expect(reminders.saveReminder).toHaveBeenCalledExactlyOnceWith({
      id: "m1",
      title: "Appeler papa",
      source: null,
      schedule: CALL.schedule,
    });

    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Rappel supprimé."));
    expect(reminders.deleteReminder).toHaveBeenCalledExactlyOnceWith({ id: "m1" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("arrive avec la feuille ouverte depuis une notification, une seule fois", async () => {
    window.history.replaceState(null, "", "/planning?rappel=m1");
    setup("jour", [IDEA], { date: "2026-12-20", reminder: CALL });
    expect(await screen.findByRole("dialog", { name: "Modifier le rappel" })).toBeInTheDocument();
    expect(screen.getByText("Le 20 décembre à 18 h")).toBeInTheDocument();
    expect(window.location.search).toBe("?jour=2026-12-20");
  });

  it("arrive sur la tâche visée par une notification", async () => {
    reminders.listReminders.mockResolvedValue({ ok: true, data: [] });
    setup("jour", [IDEA], { date: "2026-12-20", task: IDEA });
    expect(await screen.findByRole("dialog", { name: "Modifier la tâche" })).toBeInTheDocument();
    expect(screen.getByLabelText("Titre")).toHaveValue("Trier les photos");
  });

  it("change de jour sans recharger, et garde l'adresse à jour", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^jour 15 décembre/ }));
    expect(screen.getByText("Journée libre comme l’air.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^jour 16 décembre/ }));
    expect(screen.getByRole("heading", { name: "jour 16 décembre" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Modifier :\s*.*Acheter du pain/ })).toBeVisible();
    expect(window.location.search).toBe("?jour=2026-12-16");
  });

  it("montre les sept jours dans la vue Semaine", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Semaine" }));
    const week = screen.getByRole("region", { name: "Semaine" });
    expect(within(week).getAllByRole("heading")).toHaveLength(7);
    expect(window.location.search).toBe("?jour=2026-12-20&vue=semaine");
    fireEvent.click(within(week).getByRole("button", { name: "jour 16 décembre" }));
    expect(screen.getByRole("button", { name: "Jour" })).toHaveAttribute("aria-pressed", "true");
  });

  it("coche tout de suite, et revient en arrière en cas d'échec", async () => {
    let answer: (value: object) => void = () => undefined;
    actions.toggleTask.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    setup();
    const box = screen.getByRole("checkbox", { name: "Trier les photos" });
    fireEvent.click(box);
    await waitFor(() => expect(box).toBeChecked());
    expect(actions.toggleTask).toHaveBeenCalledExactlyOnceWith({
      id: "t2",
      done: true,
      at: expect.any(String),
    });
    answer({ ok: false, error: "Raté." });
    await waitFor(() => expect(box).not.toBeChecked());
    expect(toast.error).toHaveBeenCalledWith("Raté.");
  });

  it("prépare une tâche pour le jour affiché", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^jour 17 décembre/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une tâche" }));
    expect(await screen.findByLabelText("Date")).toHaveValue("2026-12-17");
  });
});

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Task } from "@/features/tasks/schemas";
import { WeekAhead } from "../week-ahead";

const actions = vi.hoisted(() => ({
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  restoreTask: vi.fn(),
}));
vi.mock("@/features/tasks/actions", () => actions);
vi.mock("@/features/reminders/actions", () => ({
  listReminders: vi.fn().mockResolvedValue({ ok: true, data: [] }),
  saveReminder: vi.fn(),
  setReminderEnabled: vi.fn(),
  deleteReminder: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const task = (title: string, dueDate: string | null = null): Task => ({
  id: `id-${title}`,
  title,
  notes: null,
  dueDate,
  dueTime: null,
  isPriority: false,
  done: false,
});
const MONDAY = "2026-12-28";
const TUESDAY = "2026-12-29";
const DAYS = [
  {
    date: MONDAY,
    label: "lundi 28 décembre",
    weekday: "lun",
    day: 28,
    tasks: ["Un", "Deux", "Trois", "Quatre"].map((title) => task(title, MONDAY)),
  },
  { date: TUESDAY, label: "mardi 29 décembre", weekday: "mar", day: 29, tasks: [] },
];

beforeEach(() => {
  vi.clearAllMocks();
  actions.createTask.mockResolvedValue({ ok: true });
  actions.updateTask.mockResolvedValue({ ok: true });
});

it("résume chaque jour et ajoute une tâche au bon", async () => {
  render(<WeekAhead days={DAYS} loose={[]} />);
  expect(screen.getByText("Trois")).toBeInTheDocument();
  expect(screen.queryByText("Quatre")).toBeNull();
  expect(screen.getByText("et 1 autre")).toBeInTheDocument();
  expect(screen.getByText("Rien de prévu")).toBeInTheDocument();
  expect(screen.queryByText("À planifier")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Ajouter une tâche, mardi 29 décembre" }));
  const sheet = within(await screen.findByRole("dialog"));
  expect(sheet.getByLabelText("Date")).toHaveValue(TUESDAY);
  fireEvent.change(sheet.getByLabelText("Titre"), { target: { value: "Fleuriste" } });
  await act(async () => fireEvent.click(sheet.getByRole("button", { name: "Ajouter" })));
  expect(actions.createTask).toHaveBeenCalledWith(
    expect.objectContaining({ title: "Fleuriste", dueDate: TUESDAY }),
  );
});

it("ouvre une tâche sans date pour lui choisir un jour", async () => {
  render(<WeekAhead days={DAYS} loose={["a", "b", "c", "d", "e", "f", "g"].map((t) => task(t))} />);
  expect(screen.getAllByRole("button", { name: /^Choisir un jour/ })).toHaveLength(5);
  expect(screen.getByText("et 2 autres dans ton planning")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Choisir un jour : ?a$/ }));
  const sheet = within(await screen.findByRole("dialog"));
  fireEvent.change(sheet.getByLabelText("Date"), { target: { value: MONDAY } });
  await act(async () => fireEvent.click(sheet.getByRole("button", { name: "Enregistrer" })));
  expect(actions.updateTask).toHaveBeenCalledWith(
    expect.objectContaining({ id: "id-a", dueDate: MONDAY }),
  );
});

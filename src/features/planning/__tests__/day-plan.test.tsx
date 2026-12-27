import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Task } from "@/features/tasks/schemas";
import { push, reset } from "@/features/offline/use-outbox";
import { DayPlanCard } from "../day-plan-card";
import { routineLink, sortPlan, type PlanItem } from "../logic";

vi.mock("@/features/tasks/actions", () => ({}));
vi.mock("@/features/reminders/actions", () => ({
  listReminders: async () => ({ ok: true, data: [] }),
}));

function item(title: string, time: string | null, extra: Partial<PlanItem> = {}): PlanItem {
  return { id: title, kind: "task", title, detail: "Tâche", time, done: false, ...extra };
}

describe("sortPlan", () => {
  it("trie par heure, garde l'ordre à égalité, et finit par les éléments sans horaire", () => {
    const items = [
      item("Courses", null),
      item("Fleurs", "18:00:00"),
      item("Lecture", null),
      item("Matin doux", "07:30:00"),
      item("Dentiste", "10:30:00"),
      item("Appel", "18:00:00"),
    ];
    expect(sortPlan(items).map(({ title }) => title)).toEqual([
      "Matin doux",
      "Dentiste",
      "Fleurs",
      "Appel",
      "Courses",
      "Lecture",
    ]);
  });
});

describe("DayPlanCard", () => {
  it("annonce l'heure, la nature et l'état de chaque élément", () => {
    render(
      <DayPlanCard
        items={[
          item("Matin doux", "07:30:00", {
            kind: "routine",
            detail: "Routine · 6 étapes",
            done: true,
            link: routineLink("r1", "2026-12-21", "2026-12-20"),
          }),
          item("Courses", null),
        ]}
      />,
    );
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toEqual([
      "7\u00A0h\u00A030Modifier : Matin douxRoutine · 6 étapes, accomplie",
      "Sans horaireModifier : CoursesTâche",
    ]);
    // Une routine d'un autre jour ne peut pas être suivie : on la prépare.
    expect(screen.getByRole("link", { name: /Modifier/ })).toHaveAttribute("href", "/routines/r1");
  });

  it("ouvre la feuille d'une tâche, et l'écran d'une routine", async () => {
    const task: Task = {
      id: "t1",
      title: "Courses",
      notes: "Pain, lait",
      dueDate: "2026-12-20",
      dueTime: "18:00:00",
      isPriority: false,
      done: false,
    };
    render(
      <DayPlanCard
        items={[
          item("Matin doux", "07:30:00", {
            kind: "routine",
            link: routineLink("r1", "2026-12-20", "2026-12-20"),
          }),
          item("Courses", "18:00:00", { task }),
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /Ouvrir :\s*Matin doux/ })).toHaveAttribute(
      "href",
      "/routines/r1/lecture",
    );
    fireEvent.click(screen.getByRole("button", { name: /Modifier :\s*Courses/ }));
    expect(await screen.findByLabelText("Titre")).toHaveValue("Courses");
    expect(screen.getByLabelText("Heure")).toHaveValue("18:00");
    expect(screen.getByLabelText("Notes")).toHaveValue("Pain, lait");
  });

  it("accueille une journée libre", () => {
    render(<DayPlanCard items={[]} />);
    expect(screen.getByText("Journée libre comme l’air.")).toBeInTheDocument();
  });

  it("barre une tâche cochée ailleurs, avant même son envoi", async () => {
    const task: Task = {
      id: "t1",
      title: "Courses",
      notes: null,
      dueDate: "2026-12-21",
      dueTime: null,
      isPriority: false,
      done: false,
    };
    render(<DayPlanCard items={[item("Courses", null, { id: "t1", task })]} />);
    expect(screen.getByRole("listitem")).not.toHaveTextContent("accomplie");
    act(() => void push("task", { id: "t1", done: true }));
    expect(screen.getByRole("listitem")).toHaveTextContent("accomplie");
    act(reset);
  });
});

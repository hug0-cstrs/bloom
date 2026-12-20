import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Task } from "@/features/tasks/schemas";
import { DayPlanCard } from "../day-plan-card";
import { sortPlan, type PlanItem } from "../logic";

vi.mock("@/features/tasks/actions", () => ({}));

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
          }),
          item("Courses", null),
        ]}
      />,
    );
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toEqual([
      "7\u00A0h\u00A030Matin douxRoutine · 6 étapes, accomplie",
      "Sans horaireCoursesTâche",
    ]);
  });

  it("ouvre la feuille d'une tâche, pas celle d'une routine", async () => {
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
          item("Matin doux", "07:30:00", { kind: "routine" }),
          item("Courses", "18:00:00", { task }),
        ]}
      />,
    );
    expect(screen.queryByRole("button", { name: /Matin doux/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Modifier :\s*Courses/ }));
    expect(await screen.findByLabelText("Titre")).toHaveValue("Courses");
    expect(screen.getByLabelText("Heure")).toHaveValue("18:00");
    expect(screen.getByLabelText("Notes")).toHaveValue("Pain, lait");
  });

  it("accueille une journée libre", () => {
    render(<DayPlanCard items={[]} />);
    expect(screen.getByText("Journée libre comme l’air.")).toBeInTheDocument();
  });
});

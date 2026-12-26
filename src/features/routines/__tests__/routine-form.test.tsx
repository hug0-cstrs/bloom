import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { RoutineForm } from "../routine-form";
import type { RoutineInput } from "../schemas";

const mocks = vi.hoisted(() => ({ saveRoutine: vi.fn(), deleteRoutine: vi.fn() }));
vi.mock("../actions", () => mocks);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const ROUTINE: RoutineInput = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Sunday Reset",
  moment: "sunday_reset",
  scheduledTime: null,
  days: [7],
  steps: [
    { title: "Bilan de la semaine", description: null, durationMinutes: null, opens: "review" },
    { title: "Ménage express", description: null, durationMinutes: null, opens: "chores" },
  ],
};

it("une étape renommée garde ce qu'elle ouvre, une étape ajoutée n'ouvre rien", async () => {
  mocks.saveRoutine.mockResolvedValue({ ok: true, data: ROUTINE.id });
  render(<RoutineForm initial={ROUTINE} />);
  const first = screen.getByLabelText("Étape 1");
  expect(first).toHaveAccessibleDescription("Cette étape montre le bilan de ta semaine.");
  expect(screen.getByLabelText("Étape 2")).toHaveAccessibleDescription(
    "Cette étape montre le ménage du moment.",
  );
  fireEvent.change(first, { target: { value: "Ma semaine" } });
  fireEvent.click(screen.getByRole("button", { name: "Ajouter une étape" }));
  expect(screen.getByLabelText("Étape 3")).not.toHaveAccessibleDescription();
  fireEvent.change(screen.getByLabelText("Étape 3"), { target: { value: "Bain" } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enregistrer" })));
  const { steps } = mocks.saveRoutine.mock.calls[0]![0] as RoutineInput;
  expect(steps.map(({ title, opens }) => [title, opens])).toEqual([
    ["Ma semaine", "review"],
    ["Ménage express", "chores"],
    ["Bain", null],
  ]);
});

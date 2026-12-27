import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Habit } from "@/features/habits/queries";
import { WithOutbox } from "@/features/offline/__tests__/with-outbox";
import { QuickAddPanel } from "../panel";
import { QuickAdd } from "../quick-add";

const mocks = vi.hoisted(() => ({
  createTask: vi.fn(),
  incrementHabit: vi.fn(),
  setMood: vi.fn(),
  saveReminder: vi.fn(),
}));
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
vi.mock("@/features/tasks/actions", () => ({ createTask: mocks.createTask }));
vi.mock("@/features/habits/actions", () => ({ incrementHabit: mocks.incrementHabit }));
vi.mock("@/features/checkins/actions", () => ({ setMood: mocks.setMood }));
vi.mock("@/features/reminders/actions", () => ({
  saveReminder: mocks.saveReminder,
  listReminders: vi.fn(),
  setReminderEnabled: vi.fn(),
  deleteReminder: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const DATE = "2026-12-20";
const WATER: Habit = {
  id: "h1",
  name: "Hydratation",
  icon: null,
  color: null,
  unit: "verres",
  target: 8,
  value: 7,
  isWater: true,
};
const READING: Habit = { ...WATER, id: "h2", name: "Lecture", target: 1, value: 0, isWater: false };

function setup(props: Partial<Parameters<typeof QuickAddPanel>[0]> = {}) {
  render(
    <QuickAdd>
      <QuickAddPanel date={DATE} mood={null} water={WATER} habits={[READING]} {...props} />
    </QuickAdd>,
    { wrapper: WithOutbox },
  );
  fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
}
const field = () => screen.getByLabelText(/Qu'as-tu en tête/);
const send = () => fireEvent.submit(field().closest("form")!);

beforeEach(() => {
  vi.clearAllMocks();
  for (const action of Object.values(mocks)) action.mockResolvedValue({ ok: true });
});

describe("Qu'as-tu en tête ?", () => {
  it("crée une tâche sans date, vide le champ et garde la feuille ouverte", async () => {
    setup();
    fireEvent.change(field(), { target: { value: "  Rappeler Zoé " } });
    send();
    expect(await screen.findByText("C'est noté dans « À planifier ».")).toBeInTheDocument();
    expect(mocks.createTask).toHaveBeenCalledExactlyOnceWith({
      title: "Rappeler Zoé",
      notes: null,
      dueDate: null,
      dueTime: null,
      isPriority: false,
    });
    expect(field()).toHaveValue("");
  });

  it("n'envoie ni un champ vide, ni deux fois la même pensée", async () => {
    let answer: (value: object) => void = () => undefined;
    mocks.createTask.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    setup();
    send();
    expect(screen.getByRole("status")).toHaveTextContent("Écris d'abord quelques mots.");
    expect(mocks.createTask).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: "Pain" } });
    send();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Ajouter la tâche" })).toHaveAttribute(
        "aria-disabled",
        "true",
      ),
    );
    send();
    expect(mocks.createTask).toHaveBeenCalledTimes(1);
    answer({ ok: true });
    await waitFor(() => expect(field()).toHaveValue(""));
  });

  it("garde le texte si l'envoi échoue", async () => {
    mocks.createTask.mockRejectedValue(new Error("offline"));
    setup();
    fireEvent.change(field(), { target: { value: "Pain" } });
    send();
    expect(await screen.findByText(/Pas de connexion/)).toBeInTheDocument();
    expect(field()).toHaveValue("Pain");
  });
});

describe("tuiles", () => {
  it("ouvre une page neuve du journal et se ferme", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Note au journal" }));
    expect(push).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^\/journal\/[0-9a-f-]{36}$/),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Ajouter" })).toHaveAttribute(
        "aria-expanded",
        "false",
      ),
    );
  });

  it("ajoute un verre d'eau en un tap et fête l'objectif", async () => {
    mocks.incrementHabit.mockResolvedValue({ ok: true, data: { bloomed: false } });
    setup();
    fireEvent.click(screen.getByRole("button", { name: /Verre d'eau/ }));
    expect(mocks.incrementHabit).toHaveBeenCalledExactlyOnceWith({
      id: "h1",
      date: DATE,
      delta: 1,
      goal: true,
      tap: expect.any(String),
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());

    // Un tap de trop s'annule sur place.
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(mocks.incrementHabit).toHaveBeenLastCalledWith({
      id: "h1",
      date: DATE,
      delta: -1,
      goal: false,
      tap: expect.any(String),
    });
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Annuler" })).not.toBeInTheDocument(),
    );
  });

  it("enregistre l'humeur sans quitter la feuille", async () => {
    setup();
    const tile = screen.getByRole("button", { name: "Humeur" });
    fireEvent.click(tile);
    expect(tile).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("radio", { name: "Pluie" }));
    await waitFor(() =>
      expect(mocks.setMood).toHaveBeenCalledExactlyOnceWith({ date: DATE, mood: "pluie" }),
    );
    fireEvent.click(tile);
    expect(screen.queryByRole("radio", { name: "Pluie" })).not.toBeInTheDocument();
  });

  it("déplie les habitudes du jour", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Habitude" }));
    expect(screen.getByRole("button", { name: /^Lecture/ })).toBeInTheDocument();
  });

  it("ouvre une nouvelle tâche pour aujourd'hui", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Tâche" }));
    expect(await screen.findByLabelText("Date")).toHaveValue(DATE);
  });

  it("ne montre ni eau ni habitude quand rien n'est prévu", () => {
    setup({ water: null, habits: [] });
    expect(screen.queryByRole("button", { name: /Verre d'eau/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Habitude" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rappel" })).toBeEnabled();
  });

  it("crée un rappel libre, puis rend un formulaire vide", async () => {
    mocks.saveReminder.mockResolvedValue({ ok: true, data: {} });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Rappel" }));
    fireEvent.click(await screen.findByRole("button", { name: "Créer le rappel" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Donne un titre à ton rappel.");
    expect(mocks.saveReminder).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Titre"), { target: { value: " Appeler maman " } });
    fireEvent.click(screen.getByRole("button", { name: "Créer le rappel" }));
    await waitFor(() =>
      expect(mocks.saveReminder).toHaveBeenCalledWith({
        title: "Appeler maman",
        source: null,
        schedule: expect.objectContaining({ kind: "once", date: DATE }),
      }),
    );
    expect(await screen.findByText(/^C'est prévu : le 20 décembre à/)).toBeInTheDocument();
    expect(screen.getByLabelText("Titre")).toHaveValue("");
  });
});

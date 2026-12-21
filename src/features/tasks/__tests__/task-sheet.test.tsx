import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskSheet, type TaskDraft } from "../task-sheet";

const actions = vi.hoisted(() => ({
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  restoreTask: vi.fn(),
}));
const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
const reminders = vi.hoisted(() => ({
  listReminders: vi.fn(),
  saveReminder: vi.fn(),
  setReminderEnabled: vi.fn(),
  deleteReminder: vi.fn(),
}));
vi.mock("../actions", () => actions);
vi.mock("@/features/reminders/actions", () => reminders);
vi.mock("sonner", () => ({ toast }));

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const NEW: TaskDraft = { dueDate: "2026-12-20", isPriority: true };
const onOpenChange = vi.fn();

function open(draft: TaskDraft) {
  render(<TaskSheet open onOpenChange={onOpenChange} draft={draft} />);
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  for (const action of Object.values(actions)) action.mockResolvedValue({ ok: true });
  reminders.listReminders.mockResolvedValue({ ok: true, data: [] });
});

describe("TaskSheet", () => {
  it("crée une tâche, puis se ferme", async () => {
    open(NEW);
    type("Titre", " Acheter du pain ");
    type("Heure", "09:15");
    press("Ajouter");
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(actions.createTask).toHaveBeenCalledExactlyOnceWith({
      title: "Acheter du pain",
      notes: null,
      dueDate: "2026-12-20",
      dueTime: "09:15",
      isPriority: true,
    });
  });

  it("demande un titre, sans rien envoyer", async () => {
    open(NEW);
    press("Ajouter");
    expect(await screen.findByText("Donne un titre à ta tâche.")).toBeInTheDocument();
    expect(actions.createTask).not.toHaveBeenCalled();
  });

  it("reste ouverte avec la saisie quand le serveur refuse", async () => {
    actions.createTask.mockResolvedValue({ ok: false, error: "Tu as déjà 3 priorités." });
    open(NEW);
    type("Titre", "Lire");
    press("Ajouter");
    expect(await screen.findByText("Tu as déjà 3 priorités.")).toBeInTheDocument();
    expect(screen.getByLabelText("Titre")).toHaveValue("Lire");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("retirer la date retire l'heure", async () => {
    open({ ...NEW, id: ID, title: "Lire", dueTime: "10:30:00" });
    type("Date", "");
    expect(screen.getByLabelText("Heure")).toBeDisabled();
    press("Enregistrer");
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith(
        expect.objectContaining({ id: ID, dueDate: null, dueTime: null }),
      ),
    );
  });

  it("supprime, et propose d'annuler", async () => {
    const deleted = { id: ID, title: "Lire" };
    actions.deleteTask.mockResolvedValue({ ok: true, data: deleted });
    open({ ...NEW, id: ID, title: "Lire" });
    press("Supprimer");
    await waitFor(() => expect(toast).toHaveBeenCalledOnce());
    const [message, options] = toast.mock.calls[0]!;
    expect(message).toBe("Tâche supprimée.");
    expect(options).toMatchObject({ duration: 5000, action: { label: "Annuler" } });
    options.action.onClick();
    expect(actions.restoreTask).toHaveBeenCalledExactlyOnceWith(deleted);
  });

  it("charge les rappels d'une tâche une seule fois", async () => {
    open({ ...NEW, id: ID, title: "Lire" });
    expect(await screen.findByRole("button", { name: "Ajouter un rappel" })).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(reminders.listReminders).toHaveBeenCalledExactlyOnceWith({ type: "task", id: ID });
  });
});

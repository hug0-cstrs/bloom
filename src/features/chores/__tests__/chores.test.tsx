import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChoreList } from "../chore-list";
import { choreIdeas, isDue, nextOn, type Chore, type Every } from "../logic";

const mocks = vi.hoisted(() => ({
  saveChore: vi.fn(),
  setChoreDone: vi.fn(),
  deleteChore: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("../actions", () => mocks);
vi.mock("sonner", () => ({ toast }));

const TODAY = "2026-12-26";
const chore = (id: string, title: string, every: Every, lastDoneOn: string | null): Chore => ({
  id,
  title,
  every,
  lastDoneOn,
  createdAt: "2026-12-01T08:00:00Z",
});
const CHORES = [
  chore("a", "Vitres", "trimestre", "2026-12-01"),
  chore("b", "Aspirateur", "semaine", "2026-12-19"),
  chore("c", "Frigo", "mois", "2026-12-10"),
  chore("d", "Four", "mois", null),
];

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const submit = (name: string | RegExp) => act(async () => press(name));
const box = (name: string) => screen.getByRole("checkbox", { name });
const tick = (name: string) => act(async () => fireEvent.click(box(name)));
const titles = (section: string) =>
  within(screen.getByRole("region", { name: section }))
    .getAllByRole("checkbox")
    .map((item) => document.getElementById(item.getAttribute("aria-labelledby")!)!.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  Object.values(mocks).forEach((action) => action.mockResolvedValue({ ok: true }));
});

describe("quand une tâche revient", () => {
  it.each([
    ["semaine", "2026-12-19", "2026-12-26"],
    ["quinzaine", "2026-12-19", "2027-01-02"],
    ["mois", "2027-01-31", "2027-02-28"],
    ["trimestre", "2026-11-30", "2027-02-28"],
  ] as const)("%s, faite le %s → %s", (every, lastDoneOn, next) => {
    expect(nextOn({ every, lastDoneOn })).toBe(next);
    expect(isDue({ every, lastDoneOn }, next)).toBe(true);
    expect(isDue({ every, lastDoneOn }, lastDoneOn)).toBe(false);
  });

  it("jamais faite : c'est le moment", () => {
    expect(isDue({ every: "trimestre", lastDoneOn: null }, TODAY)).toBe(true);
  });

  it("ne propose pas ce qu'elle a déjà", () => {
    const all = choreIdeas([]);
    const left = choreIdeas([{ title: "arroser les PLANTES" }]);
    expect(left).toHaveLength(all.length - 1);
    expect(left.map(({ title }) => title)).not.toContain("Arroser les plantes");
  });
});

describe("Mon ménage", () => {
  it("sépare le moment et plus tard, sans jamais parler de retard", () => {
    const { container } = render(<ChoreList chores={CHORES} today={TODAY} />);
    expect(titles("C'est le moment")).toEqual(["Aspirateur", "Four"]);
    expect(titles("Plus tard")).toEqual(["Frigo", "Vitres"]);
    expect(box("Frigo")).toHaveAccessibleDescription("Chaque mois · vers le 10 janvier");
    expect(container).not.toHaveTextContent(/retard/);
  });

  it("coche sur place, et décocher rend la dernière fois", async () => {
    const { rerender } = render(<ChoreList chores={CHORES} today={TODAY} />);
    await tick("Frigo");
    expect(mocks.setChoreDone).toHaveBeenLastCalledWith({ id: "c", doneOn: TODAY });
    const saved = CHORES.map((item) => (item.id === "c" ? { ...item, lastDoneOn: TODAY } : item));
    rerender(<ChoreList chores={saved} today={TODAY} />);
    expect(box("Frigo")).toBeChecked();
    expect(box("Frigo")).toHaveAccessibleDescription("Fait aujourd'hui");
    expect(titles("Plus tard")).toEqual(["Frigo", "Vitres"]);
    await tick("Frigo");
    expect(mocks.setChoreDone).toHaveBeenLastCalledWith({ id: "c", doneOn: "2026-12-10" });
  });

  it("montre au retour ce qui a été fait aujourd'hui, encore à portée", async () => {
    render(<ChoreList chores={[chore("a", "Vitres", "trimestre", TODAY)]} today={TODAY} />);
    expect(titles("C'est le moment")).toEqual(["Vitres"]);
    expect(box("Vitres")).toBeChecked();
    await tick("Vitres");
    expect(mocks.setChoreDone).toHaveBeenCalledExactlyOnceWith({ id: "a", doneOn: null });
  });

  it("revient en arrière quand la coche échoue", async () => {
    mocks.setChoreDone.mockRejectedValue(new Error("réseau"));
    render(<ChoreList chores={CHORES} today={TODAY} />);
    await tick("Aspirateur");
    expect(box("Aspirateur")).not.toBeChecked();
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it("commence vide, avec des idées à ajouter d'un geste", async () => {
    render(<ChoreList chores={[]} today={TODAY} />);
    expect(screen.getByRole("heading", { name: "Une maison légère" })).toBeInTheDocument();
    expect(mocks.saveChore).not.toHaveBeenCalled();
    mocks.saveChore.mockRejectedValueOnce(new Error("réseau"));
    const idea = "Laver les vitres, tous les 3 mois";
    await submit(idea);
    expect(screen.getByRole("list", { name: "Idées de tâches" })).toHaveFocus();
    await submit(idea);
    const [first, second] = mocks.saveChore.mock.calls.map(([sent]) => sent);
    expect(first).toEqual({
      id: expect.any(String),
      title: "Laver les vitres",
      every: "trimestre",
    });
    // Toucher à nouveau après une coupure ne double pas la tâche.
    expect(second).toEqual(first);
  });

  it("ajoute, modifie, supprime et rend une tâche", async () => {
    render(<ChoreList chores={CHORES} today={TODAY} />);
    press("Ajouter une tâche");
    await submit("Ajouter la tâche");
    expect(screen.getByRole("alert")).toHaveTextContent("Donne un nom à ta tâche.");
    fireEvent.change(screen.getByLabelText("Tâche"), { target: { value: "Balcon" } });
    press("Chaque mois");
    await submit("Ajouter la tâche");
    expect(mocks.saveChore).toHaveBeenLastCalledWith({
      id: expect.any(String),
      title: "Balcon",
      every: "mois",
    });
    press("Modifier : Vitres");
    press("Chaque semaine");
    await submit("Enregistrer");
    expect(mocks.saveChore).toHaveBeenLastCalledWith({
      id: "a",
      title: "Vitres",
      every: "semaine",
    });
    press("Modifier : Vitres");
    await submit("Supprimer la tâche");
    expect(mocks.deleteChore).toHaveBeenCalledExactlyOnceWith({ id: "a" });
    await submit("Annuler");
    expect(mocks.saveChore).toHaveBeenLastCalledWith(CHORES[0]);
  });
});

describe("étape « Ménage express »", () => {
  it("ne montre que les tâches du moment, à cocher", async () => {
    render(<ChoreList plain chores={CHORES} today={TODAY} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    // L'étape a déjà son titre.
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    await tick("Four");
    expect(mocks.setChoreDone).toHaveBeenCalledExactlyOnceWith({ id: "d", doneOn: TODAY });
  });

  it("le dit quand il n'y a rien à faire, et propose des idées sans aucune tâche", () => {
    const { unmount } = render(<ChoreList plain chores={[CHORES[2]!]} today={TODAY} />);
    expect(screen.getByText(/^Rien à faire en ce moment/)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    unmount();
    render(<ChoreList plain chores={[]} today={TODAY} />);
    expect(screen.getByRole("list", { name: "Idées de tâches" })).toBeInTheDocument();
  });
});

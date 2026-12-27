import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WithOutbox } from "@/features/offline/__tests__/with-outbox";
import { AddIngredients } from "../add-ingredients";
import { AISLE_LABELS, itemKey, suggestAisle } from "../aisles";
import { ItemsLeft } from "../items-left";
import type { ShoppingItem } from "../schemas";
import { ShoppingList } from "../shopping-list";

const mocks = vi.hoisted(() => ({
  addItems: vi.fn(),
  saveItem: vi.fn(),
  checkItem: vi.fn(),
  removeItems: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("../actions", () => mocks);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast }));

const item = (id: string, label: string, change: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id,
  label,
  aisle: suggestAisle(label),
  checkedAt: null,
  createdAt: "2026-12-21T08:00:00Z",
  ...change,
});
const ITEMS = [
  item("a", "Yaourts"),
  item("b", "Tomates"),
  item("c", "Pommes", { checkedAt: "2026-12-21T09:00:00Z" }),
  item("d", "Beurre", { checkedAt: "2026-12-21T09:00:00Z" }),
];

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const submit = (name: string | RegExp) => act(async () => press(name));

beforeEach(() => {
  vi.clearAllMocks();
  Object.values(mocks).forEach((action) => action.mockResolvedValue({ ok: true }));
});

describe("rayon proposé", () => {
  it.each([
    ["Tomates", "Fruits et légumes"],
    ["1 kg de pommes de terre", "Fruits et légumes"],
    ["Jus d'orange", "Boissons"],
    ["huile d'olive", "Épicerie"],
    ["Lait", "Crèmerie et frais"],
    ["Lait de coco", "Épicerie"],
    ["12 ŒUFS", "Crèmerie et frais"],
    ["Crème solaire", "Hygiène et beauté"],
    ["1 petit pot de crème", "Crèmerie et frais"],
    ["300g de pâtes", "Épicerie"],
    ["Pâte feuilletée", "Crèmerie et frais"],
    ["Pain au chocolat", "Boulangerie"],
    ["blancs de poulet", "Viandes et poissons"],
    ["Eau de Javel", "Entretien"],
    ["Papier toilette", "Hygiène et beauté"],
    ["Glace à la vanille", "Surgelés"],
    ["Cadeau pour Zoé", "Autre"],
    ["", "Autre"],
  ])("%s → %s", (label, aisle) => {
    expect(AISLE_LABELS[suggestAisle(label)]).toBe(aisle);
  });

  it.each([
    ["2 citrons", "Citron"],
    ["300 g de pâtes", "Pâtes"],
    ["2 cuillères à soupe d'huile", "huile"],
    ["1 petit pot de crème", "Crème"],
  ])("« %s » et « %s » sont le même article", (a, b) => {
    expect(itemKey(a)).toBe(itemKey(b));
  });

  it("ne confond pas deux articles, et garde une quantité seule", () => {
    expect(itemKey("Lait de coco")).not.toBe(itemKey("Lait"));
    expect(itemKey("1 l")).toBe("1 l");
  });
});

describe("Mes courses", () => {
  it("range par rayon, dans l'ordre du magasin", () => {
    render(<ShoppingList items={ITEMS} />, { wrapper: WithOutbox });
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Fruits et légumes",
      "Crèmerie et frais",
    ]);
    const vegetables = within(screen.getByRole("region", { name: "Fruits et légumes" }));
    expect(vegetables.getByRole("checkbox", { name: "Tomates" })).not.toBeChecked();
    expect(vegetables.getByRole("checkbox", { name: "Pommes" })).toBeChecked();
  });

  it("ajoute à la suite, dans le bon rayon ; le curseur reste dans le champ", async () => {
    render(<ShoppingList items={[]} />, { wrapper: WithOutbox });
    expect(screen.getByRole("heading", { name: "Rien à acheter" })).toBeInTheDocument();
    const field = screen.getByLabelText("Ajouter un article");
    await submit("Ajouter à la liste");
    expect(mocks.addItems).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: " Poireaux " } });
    await submit("Ajouter à la liste");
    expect(mocks.addItems).toHaveBeenCalledExactlyOnceWith({
      items: [{ id: expect.any(String), label: "Poireaux", aisle: "fruits_legumes" }],
    });
    expect(field).toHaveValue("");
    expect(field).toHaveFocus();
  });

  it("rend le texte quand l'ajout échoue", async () => {
    mocks.addItems.mockRejectedValue(new Error("réseau"));
    render(<ShoppingList items={ITEMS} />, { wrapper: WithOutbox });
    const field = screen.getByLabelText("Ajouter un article");
    fireEvent.change(field, { target: { value: "Poireaux" } });
    await submit("Ajouter à la liste");
    expect(field).toHaveValue("Poireaux");
    expect(screen.queryByRole("checkbox", { name: "Poireaux" })).not.toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it("coche tout de suite, et revient en arrière si ça échoue", async () => {
    let answer: (result: { ok: boolean; error?: string }) => void = () => undefined;
    mocks.checkItem.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(<ShoppingList items={ITEMS} />, { wrapper: WithOutbox });
    const tomatoes = screen.getByRole("checkbox", { name: "Tomates" });
    await act(async () => fireEvent.click(tomatoes));
    expect(mocks.checkItem).toHaveBeenCalledExactlyOnceWith({ id: "b", checked: true });
    expect(tomatoes).toBeChecked();
    await act(async () => answer({ ok: false, error: "Raté." }));
    expect(tomatoes).not.toBeChecked();
  });

  it("retire les articles cochés, avec un retour possible", async () => {
    render(<ShoppingList items={ITEMS} />, { wrapper: WithOutbox });
    await submit("Retirer les 2 articles cochés");
    expect(mocks.removeItems).toHaveBeenCalledExactlyOnceWith({ ids: ["c", "d"] });
    expect(screen.getByRole("status")).toHaveTextContent("2 articles retirés.");
    await submit("Annuler");
    expect(mocks.addItems).toHaveBeenCalledExactlyOnceWith({ items: [ITEMS[2], ITEMS[3]] });
  });

  it("le rayon suit le nouveau nom", async () => {
    render(<ShoppingList items={[item("p", "Pain")]} />, { wrapper: WithOutbox });
    press("Modifier : Pain");
    fireEvent.change(screen.getByLabelText("Article"), { target: { value: "Poulet" } });
    expect(screen.getByRole("button", { name: "Viandes et poissons" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await submit("Enregistrer");
    expect(mocks.saveItem).toHaveBeenCalledExactlyOnceWith({
      id: "p",
      label: "Poulet",
      aisle: "viandes_poissons",
    });
  });

  it.each([
    ["avant", "surgeles", (): void => undefined],
    ["dans la feuille", "boulangerie", (): void => void press("Surgelés")],
  ] as const)("un rayon choisi %s ne bouge plus", async (_when, aisle, choose) => {
    render(<ShoppingList items={[item("p", "Pain", { aisle })]} />, { wrapper: WithOutbox });
    press("Modifier : Pain");
    choose();
    fireEvent.change(screen.getByLabelText("Article"), { target: { value: "Poulet" } });
    await submit("Enregistrer");
    expect(mocks.saveItem).toHaveBeenCalledExactlyOnceWith({
      id: "p",
      label: "Poulet",
      aisle: "surgeles",
    });
  });

  it("change le rayon, ou retire un seul article", async () => {
    render(<ShoppingList items={ITEMS} />, { wrapper: WithOutbox });
    press("Modifier : Tomates");
    expect(screen.getByRole("button", { name: "Fruits et légumes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    press("Épicerie");
    await submit("Enregistrer");
    expect(mocks.saveItem).toHaveBeenCalledExactlyOnceWith({
      id: "b",
      label: "Tomates",
      aisle: "epicerie",
    });
    press("Modifier : Yaourts");
    await submit("Retirer de la liste");
    expect(mocks.removeItems).toHaveBeenCalledExactlyOnceWith({ ids: ["a"] });
    expect(screen.getByRole("status")).toHaveTextContent("1 article retiré.");
  });
});

describe("depuis une recette", () => {
  const RECIPES = [
    { id: "r1", title: "Pâtes au citron", times: 2, ingredients: ["300 g de pâtes", "2 citrons"] },
    { id: "r2", title: "Soupe", times: 1, ingredients: ["Poireaux"] },
  ];

  it("propose ce qui manque et signale ce qui est déjà là", async () => {
    mocks.addItems.mockRejectedValueOnce(new Error("réseau"));
    render(<AddIngredients recipes={RECIPES} listed={["Citron"]} />);
    press("Ajouter aux courses");
    expect(screen.getByRole("heading", { name: "Pâtes au citron · 2 repas" })).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: /^2 citrons\s*Déjà dans ta liste : Citron$/ }),
    ).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Poireaux" }));
    await submit("Ajouter 1 article");
    expect(screen.getByRole("alert")).toHaveTextContent(/^Pas de connexion/);
    await submit("Ajouter 1 article");
    const [first, second] = mocks.addItems.mock.calls.map(([sent]) => sent);
    expect(first).toEqual({
      items: [{ id: expect.any(String), label: "300 g de pâtes", aisle: "epicerie" }],
    });
    expect(second).toEqual(first);
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Article ajouté.");
  });

  it("n'ajoute rien quand tout est décoché", () => {
    render(<AddIngredients recipes={[RECIPES[1]!]} listed={["poireau"]} />);
    press("Ajouter aux courses");
    expect(screen.getByText("Déjà dans ta liste : poireau")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rien à ajouter" })).toBeDisabled();
  });
});

describe("ItemsLeft", () => {
  it("suit les coches avant même leur envoi", async () => {
    // Le réseau ne répond pas.
    mocks.checkItem.mockReturnValue(new Promise(() => undefined));
    render(
      <>
        <ItemsLeft items={ITEMS} />
        <ShoppingList items={ITEMS} />
      </>,
      { wrapper: WithOutbox },
    );
    expect(screen.getByText(/^2 articles à prendre/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("checkbox", { name: "Yaourts" })));
    expect(screen.getByText(/^1 article à prendre/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("checkbox", { name: "Tomates" })));
    expect(screen.getByText(/^Tout est pris/)).toBeInTheDocument();
  });
});

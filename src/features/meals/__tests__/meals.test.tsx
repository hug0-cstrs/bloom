import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { weekDays } from "@/lib/dates";
import {
  ingredientList,
  matchRecipes,
  readWeek,
  recipesToBuy,
  weekHref,
  weekLabel,
  type Meal,
  type RecipeName,
} from "../logic";
import { MealWeek } from "../meal-week";
import { AddRecipe, EditRecipe, FavoriteRecipe } from "../recipe-tools";

const mocks = vi.hoisted(() => ({
  saveMeal: vi.fn(),
  deleteMeal: vi.fn(),
  saveRecipe: vi.fn(),
  setFavoriteRecipe: vi.fn(),
  deleteRecipe: vi.fn(),
}));
const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("../actions", () => mocks);
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const TODAY = "2026-12-23";
const WEEK = weekDays(TODAY);
const RECIPES: RecipeName[] = [
  { id: "r1", title: "Soupe à l'oignon", favorite: true },
  { id: "r2", title: "Pâtes au citron", favorite: false },
];
const MEALS: Meal[] = [
  { date: "2026-12-21", slot: "midi", title: "Pâtes au citron", recipeId: "r2" },
  { date: "2026-12-21", slot: "soir", title: "Restes", recipeId: null },
];

const week = (recipes = RECIPES, meals = MEALS) => (
  <MealWeek days={WEEK} meals={meals} recipes={recipes} today={TODAY} />
);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const submit = (name: string) => act(async () => press(name));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  Object.values(mocks).forEach((action) => action.mockResolvedValue({ ok: true }));
});

describe("semaine et recettes", () => {
  it.each([
    [undefined, "2026-12-21", "Cette semaine"],
    ["2026-12-30", "2026-12-28", "Semaine prochaine"],
    ["2026-12-14", "2026-12-14", "Semaine dernière"],
    ["2027-01-14", "2027-01-11", "Du 11 au 17 janvier"],
    ["2026-11-30", "2026-11-30", "Du 30 novembre au 6 décembre"],
    ["2026-02-30", "2026-12-21", "Cette semaine"],
    ["1999-12-31", "2026-12-21", "Cette semaine"],
    [["2026-12-30", "2026-12-14"], "2026-12-21", "Cette semaine"],
  ])("semaine demandée %s : lundi %s, « %s »", (value, monday, label) => {
    const days = readWeek(value, TODAY);
    expect(days).toHaveLength(7);
    expect(days[0]).toBe(monday);
    expect(weekLabel(days, TODAY)).toBe(label);
  });

  it("garde une adresse simple pour la semaine en cours", () => {
    expect(weekHref("2026-12-21", TODAY)).toBe("/maison");
    expect(weekHref("2026-12-28", TODAY)).toBe("/maison?semaine=2026-12-28");
  });

  it("lit les ingrédients ligne par ligne, et cherche sans accents", () => {
    expect(ingredientList(" 2 œufs \n\n\tSel\r\n")).toEqual(["2 œufs", "Sel"]);
    expect(matchRecipes(RECIPES, " PATES ").map(({ id }) => id)).toEqual(["r2"]);
    expect(matchRecipes(RECIPES, "", 1).map(({ id }) => id)).toEqual(["r1"]);
    expect(matchRecipes(RECIPES, "tarte")).toEqual([]);
  });
});

it("rassemble les recettes des repas à venir, chacune une fois", () => {
  const recipes = RECIPES.map((recipe) => ({ ...recipe, ingredients: ["Sel"] }));
  const meal = (date: string, slot: Meal["slot"], recipeId: string | null): Meal => ({
    date,
    slot,
    title: "x",
    recipeId,
  });
  const meals = [
    meal("2026-12-25", "midi", "r1"),
    meal("2026-12-23", "soir", "r2"),
    meal("2026-12-24", "midi", "r1"),
    meal("2026-12-22", "midi", "r1"),
    meal("2026-12-24", "soir", null),
  ];
  expect(recipesToBuy(meals, recipes, TODAY)).toEqual([
    { id: "r2", title: "Pâtes au citron", times: 1, ingredients: ["Sel"] },
    { id: "r1", title: "Soupe à l'oignon", times: 2, ingredients: ["Sel"] },
  ]);
  const bare = recipes.map((recipe) => ({ ...recipe, ingredients: [] }));
  expect(recipesToBuy(meals, bare, TODAY)).toEqual([]);
});

describe("repas", () => {
  it("commence à aujourd'hui, et replie les jours passés", () => {
    const { rerender } = render(week());
    const [first, last] = screen.getAllByRole("list").filter((list) => list.matches(".grid"));
    expect(first).toHaveTextContent(/^mercredi 23 décembreAujourd'hui/);
    expect(first!.children).toHaveLength(5);
    expect(last!.closest("details")).not.toHaveAttribute("open");
    expect(last!.children).toHaveLength(2);
    // Une autre semaine se montre en entier.
    rerender(<MealWeek days={WEEK} meals={MEALS} recipes={RECIPES} today="2026-12-28" />);
    expect(screen.queryByText("Plus tôt cette semaine")).not.toBeInTheDocument();
  });

  it("montre chaque jour, midi et soir, et mène à la recette", () => {
    render(week());
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(7);
    expect(screen.getByText("Aujourd'hui")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Midi\s*Pâtes au citron/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Ajouter/ })).toHaveLength(12);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Voir la recette : Pâtes au citron" })).toHaveAttribute(
      "href",
      "/maison/recettes/r2",
    );
  });

  it("prévoit un texte libre", async () => {
    render(week());
    press(/^Soir\s*Ajouter\s*, mardi 22 décembre$/);
    const sheet = screen.getByRole("dialog", { name: "Mardi 22 décembre, soir" });
    await submit("Enregistrer");
    expect(within(sheet).getByRole("alert")).toHaveTextContent(
      "Écris un plat, ou choisis une recette.",
    );
    type("Au menu", "Dîner chez Maman");
    await submit("Enregistrer");
    expect(mocks.saveMeal).toHaveBeenCalledExactlyOnceWith({
      date: "2026-12-22",
      slot: "soir",
      title: "Dîner chez Maman",
      recipeId: null,
    });
  });

  it("choisit une recette ; un autre texte la détache", async () => {
    render(week());
    press(/^Midi\s*Ajouter\s*, mardi 22 décembre$/);
    type("Au menu", "pates");
    expect(screen.queryByRole("button", { name: "Soupe à l'oignon" })).not.toBeInTheDocument();
    press("Pâtes au citron");
    expect(screen.getByLabelText("Au menu")).toHaveValue("Pâtes au citron");
    await submit("Enregistrer");
    expect(mocks.saveMeal.mock.calls[0]![0]).toMatchObject({
      title: "Pâtes au citron",
      recipeId: "r2",
    });

    press(/^Midi\s*Pâtes au citron/);
    expect(screen.getByRole("button", { name: "Pâtes au citron" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    type("Au menu", "Pâtes au beurre");
    await submit("Enregistrer");
    expect(mocks.saveMeal.mock.calls[1]![0]).toMatchObject({
      date: "2026-12-21",
      title: "Pâtes au beurre",
      recipeId: null,
    });
  });

  it("sans recette, dit où en créer", () => {
    render(week([]));
    press(/^Midi\s*Ajouter\s*, mardi 22 décembre$/);
    expect(screen.getByRole("link", { name: "recettes" })).toHaveAttribute(
      "href",
      "/maison/recettes",
    );
  });

  it("garde la saisie quand l'enregistrement échoue", async () => {
    mocks.saveMeal.mockRejectedValueOnce(new Error("réseau"));
    render(week());
    press(/^Soir\s*Restes/);
    type("Au menu", "Gratin");
    await submit("Enregistrer");
    expect(screen.getByText(/^Pas de connexion pour le moment/)).toBeInTheDocument();
    expect(screen.getByLabelText("Au menu")).toHaveValue("Gratin");
  });

  it("retire un repas, avec un retour possible", async () => {
    render(week());
    press(/^Midi\s*Pâtes au citron/);
    await submit("Retirer ce repas");
    expect(mocks.deleteMeal).toHaveBeenCalledExactlyOnceWith({ date: "2026-12-21", slot: "midi" });
    expect(screen.getByRole("status")).toHaveTextContent("Repas retiré.");
    await submit("Annuler");
    expect(mocks.saveMeal).toHaveBeenCalledExactlyOnceWith(MEALS[0]);
  });
});

describe("recettes", () => {
  const RECIPE = { ...RECIPES[1]!, ingredients: "Citron", preparation: "Cuire." };

  it("ajoute une recette ; après une coupure, la renvoie sans la doubler", async () => {
    mocks.saveRecipe.mockRejectedValueOnce(new Error("réseau"));
    render(<AddRecipe />);
    press("Ajouter une recette");
    await submit("Ajouter la recette");
    expect(screen.getByRole("alert")).toHaveTextContent("Donne un nom à ta recette.");
    type("Nom", "Tarte");
    type("Ingrédients", "Pommes\nPâte");
    await submit("Ajouter la recette");
    expect(screen.getByRole("alert")).toHaveTextContent(/^Pas de connexion/);
    await submit("Ajouter la recette");
    const [first, second] = mocks.saveRecipe.mock.calls.map(([sent]) => sent);
    expect(first).toEqual({
      id: expect.any(String),
      title: "Tarte",
      ingredients: "Pommes\nPâte",
      preparation: "",
    });
    expect(second).toEqual(first);
  });

  it("supprime après une question, puis quitte sa page", async () => {
    render(<EditRecipe recipe={RECIPE} />);
    press("Modifier la recette");
    press("Supprimer la recette");
    expect(screen.getByText("Les repas déjà prévus gardent leur nom.")).toBeInTheDocument();
    expect(mocks.deleteRecipe).not.toHaveBeenCalled();
    await submit("Supprimer");
    expect(mocks.deleteRecipe).toHaveBeenCalledExactlyOnceWith({ id: "r2" });
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/maison/recettes");
  });

  it("met en favori, et revient en arrière si ça échoue", async () => {
    mocks.setFavoriteRecipe.mockResolvedValue({ ok: false, error: "Raté." });
    render(<FavoriteRecipe recipe={RECIPE} />);
    const star = screen.getByRole("button", { name: "Recette favorite : Pâtes au citron" });
    await act(async () => fireEvent.click(star));
    expect(mocks.setFavoriteRecipe).toHaveBeenCalledExactlyOnceWith({ id: "r2", favorite: true });
    expect(star).toHaveAttribute("aria-pressed", "false");
  });
});

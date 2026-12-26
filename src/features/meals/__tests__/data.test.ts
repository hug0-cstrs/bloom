import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deleteMeal, deleteRecipe, saveMeal, saveRecipe, setFavoriteRecipe } from "../actions";
import { getMeals, getRecipe, getRecipes } from "../queries";

const mocks = vi.hoisted(() => ({
  signedIn: true,
  calls: [] as unknown[][],
  answer: { data: null as unknown, error: null as object | null },
  refresh: vi.fn(),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/supabase/server", () => {
  const query: Record<string, unknown> = {
    then: (done: (value: unknown) => unknown) => done(mocks.answer),
    maybeSingle: async () => mocks.answer,
  };
  for (const method of ["select", "eq", "in", "upsert", "update", "delete"]) {
    query[method] = (...args: unknown[]) => (mocks.calls.push([method, ...args]), query);
  }
  const claims = () => ({ data: mocks.signedIn ? { claims: { sub: "user-1" } } : null });
  return {
    createClient: async () => ({
      auth: { getClaims: async () => claims() },
      from: (table: string) => (mocks.calls.push(["from", table]), query),
    }),
  };
});

const ID = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";
const MEAL = { date: "2026-12-22", slot: "midi", title: "Pâtes", recipeId: ID } as const;
const RECIPE = {
  id: ID,
  title: "Pâtes",
  ingredients: "300 g de pâtes\n2 citrons",
  preparation: "",
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.assign(mocks, { signedIn: true, answer: { data: null, error: null } });
  mocks.calls.length = 0;
});
afterEach(() => vi.clearAllMocks());

it("prévoit un repas à la place de celui du même créneau", async () => {
  expect((await saveMeal({ ...MEAL, title: " Pâtes " })).ok).toBe(true);
  expect(mocks.calls).toEqual([
    ["from", "meal_plans"],
    [
      "upsert",
      { user_id: "user-1", plan_date: "2026-12-22", slot: "midi", title: "Pâtes", recipe_id: ID },
      { onConflict: "user_id,plan_date,slot" },
    ],
  ]);
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("retire seulement ce créneau, dans le compte", async () => {
  expect((await deleteMeal({ date: "2026-12-22", slot: "soir" })).ok).toBe(true);
  expect(mocks.calls).toEqual([
    ["from", "meal_plans"],
    ["delete"],
    ["eq", "user_id", "user-1"],
    ["eq", "plan_date", "2026-12-22"],
    ["eq", "slot", "soir"],
  ]);
});

it("enregistre une recette sans toucher au favori", async () => {
  expect((await saveRecipe(RECIPE)).ok).toBe(true);
  expect(mocks.calls.at(-1)).toEqual(["upsert", { ...RECIPE, user_id: "user-1" }]);
});

it.each([
  ["23503", () => saveMeal(MEAL), "Cette recette n'existe plus."],
  ["54000", () => saveMeal(MEAL), "Tu as déjà 5 000 repas. Retires-en d'anciens pour continuer."],
  [
    "54000",
    () => saveRecipe(RECIPE),
    "Tu as déjà 500 recettes. Supprimes-en une pour en ajouter une autre.",
  ],
])("explique l'erreur %s", async (code, run, error) => {
  mocks.answer.error = { code };
  expect(await run()).toEqual({ ok: false, error });
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("dit qu'une recette favorite a disparu, et supprime sans rafraîchir l'écran ouvert", async () => {
  expect(await setFavoriteRecipe({ id: ID, favorite: true })).toEqual({
    ok: false,
    error: "Cette recette n'existe plus.",
  });
  expect((await deleteRecipe({ id: ID })).ok).toBe(true);
  expect(mocks.calls.slice(-3)).toEqual([
    ["delete"],
    ["eq", "id", ID],
    ["eq", "user_id", "user-1"],
  ]);
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it.each([
  ["créneau inconnu", () => saveMeal({ ...MEAL, slot: "matin" as "midi" })],
  ["année mal tapée", () => saveMeal({ ...MEAL, date: "0026-12-22" })],
  ["repas sans nom", () => saveMeal({ ...MEAL, title: " " })],
  ["nom trop long", () => saveRecipe({ ...RECIPE, title: "a".repeat(121) })],
  ["trop d'ingrédients", () => saveRecipe({ ...RECIPE, ingredients: "a".repeat(4001) })],
  ["préparation trop longue", () => saveRecipe({ ...RECIPE, preparation: "a".repeat(10_001) })],
  ["identifiant invalide", () => deleteRecipe({ id: "1" })],
])("refuse : %s", async (_, run) => {
  expect((await run()).ok).toBe(false);
  expect(mocks.calls).toEqual([]);
});

it("n'écrit rien sans session", async () => {
  mocks.signedIn = false;
  const results = await Promise.all([
    saveMeal(MEAL),
    deleteMeal(MEAL),
    saveRecipe(RECIPE),
    setFavoriteRecipe({ id: ID, favorite: true }),
    deleteRecipe({ id: ID }),
  ]);
  expect(results.every(({ ok }) => !ok)).toBe(true);
  expect(mocks.calls).toEqual([]);
});

it("lit les repas de la semaine, dans le compte", async () => {
  mocks.answer.data = [{ plan_date: "2026-12-22", slot: "soir", title: "Soupe", recipe_id: null }];
  expect(await getMeals(["2026-12-21", "2026-12-22"])).toEqual([
    { date: "2026-12-22", slot: "soir", title: "Soupe", recipeId: null },
  ]);
  expect(mocks.calls).toContainEqual(["eq", "user_id", "user-1"]);
  expect(mocks.calls).toContainEqual(["in", "plan_date", ["2026-12-21", "2026-12-22"]]);
});

it("range les recettes : favorites d'abord, puis l'alphabet français", async () => {
  mocks.answer.data = ["Tarte", "Éclair", "Fondant", "Soupe"].map((title) => ({
    id: title,
    title,
    is_favorite: title === "Soupe",
    ingredients: title === "Tarte" ? "Pommes\n\n Pâte " : "",
  }));
  const recipes = await getRecipes();
  expect(recipes.map(({ title }) => title)).toEqual(["Soupe", "Éclair", "Fondant", "Tarte"]);
  expect(recipes.at(-1)).toMatchObject({ ingredients: ["Pommes", "Pâte"], favorite: false });
});

it("lit une recette du compte, ou rien", async () => {
  expect(await getRecipe("pas-un-identifiant")).toBeNull();
  expect(mocks.calls).toEqual([]);
  expect(await getRecipe(ID)).toBeNull();
  mocks.answer.data = { ...RECIPE, is_favorite: true };
  expect(await getRecipe(ID)).toEqual({ ...RECIPE, favorite: true });
  expect(mocks.calls).toContainEqual(["eq", "user_id", "user-1"]);
});

import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, signIn } from "./helpers";

/** Next garde les pages quittées, cachées : on ne vise que le formulaire affiché. */
const form = (page: Page) => page.locator("form:visible");
const stepTitles = (page: Page) =>
  form(page)
    .getByLabel(/^Étape \d+$/)
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));

/** Le toast couvre le bas de l'écran ; survolé, il resterait affiché. */
async function waitForToast(page: Page, text: string) {
  await expect(page.getByText(text)).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(page.getByText(text)).toBeHidden({ timeout: 10_000 });
}

test("une routine naît d'un modèle, se range, se modifie et disparaît", async ({ page }) => {
  // Un nom propre à chaque essai : un essai interrompu ne gêne pas le suivant.
  const name = `Sport du jeudi ${test.info().project.name} ${Date.now()}`;
  const tile = page.getByRole("link", { name: new RegExp(name) });
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));

  await test.step("la liste propose les modèles", async () => {
    await signIn(page, "/routines");
    await expect(page.getByRole("heading", { name: "Mes routines" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Modèles à découvrir" })).toBeVisible();
    await expectAccessible(page);
  });

  await test.step("un modèle remplit le formulaire, qui se range au clavier", async () => {
    await page.locator('a[href="/routines/nouvelle?modele=sport"]').click();
    await expect(form(page).getByLabel("Nom")).toHaveValue("Sport");
    await expect.poll(() => stepTitles(page)).toHaveLength(5);

    await form(page).getByLabel("Nom").fill(name);
    await form(page).getByRole("button", { name: "jeudi" }).click();
    await form(page).getByRole("button", { name: "Déplacer : Note de ressenti" }).focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(
      form(page).getByRole("button", { name: "Déplacer : Note de ressenti" }),
    ).toBeFocused();

    await form(page).getByRole("button", { name: "Ajouter une étape" }).click();
    // Exact : « Déplacer : Étape 6 » et « Retirer : étape 6 » contiennent aussi ce nom.
    const sixth = form(page).getByLabel("Étape 6", { exact: true });
    await expect(sixth).toBeFocused();
    await form(page).getByRole("button", { name: "Créer la routine" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "titre" })).toBeVisible();

    await sixth.fill("Bouteille remplie");
    await form(page).getByLabel("Durée (min)").last().fill("2");
    await form(page).getByRole("button", { name: "Détail" }).last().click();
    await form(page).getByLabel("Détail de l'étape").fill("Avec une rondelle de citron");
    await expectAccessible(page);
    await form(page).getByRole("button", { name: "Créer la routine" }).click();

    await expect(page).toHaveURL("/routines");
    await waitForToast(page, "Routine créée.");
    await expect(tile).toContainText(/6\sétapes · 22\smin · Chaque jeudi/);
  });

  await test.step("la routine se joue, s'interrompt et se reprend", async () => {
    await tile.click();
    await expect(page).toHaveURL(/\/routines\/[\w-]+\/lecture$/);
    await expect(page.getByRole("heading", { level: 2, name: "Échauffement" })).toBeVisible();
    await expect(page.getByText("Étape 1 sur 6")).toBeAttached();
    await expect(page.getByText(/^(10:00|09:\d\d) restant$/)).toBeVisible();
    // La barre d'onglets n'a pas sa place dans le lecteur.
    await expect(page.getByRole("button", { name: "Ajouter" })).toHaveCount(0);
    await expectAccessible(page);

    await page.getByRole("button", { name: "Terminé" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Séance" })).toBeFocused();
    await page.getByRole("button", { name: "Passer" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Note de ressenti" })).toBeVisible();

    // Rouverte de zéro, elle reprend à l'étape enregistrée.
    await expect
      .poll(async () => (await page.reload(), page.getByText("Étape 3 sur 6").count()))
      .toBe(1);
    await expect(page.getByRole("heading", { level: 2, name: "Note de ressenti" })).toBeVisible();
  });

  await test.step("la routine se relit et se modifie", async () => {
    await page.getByRole("link", { name: "Modifier la routine" }).click();
    await expect(form(page).getByLabel("Nom")).toHaveValue(name);
    await expect
      .poll(() => stepTitles(page))
      .toEqual([
        "Échauffement",
        "Séance",
        "Note de ressenti",
        "Étirements",
        "Protéines / collation",
        "Bouteille remplie",
      ]);
    await expect(form(page).getByRole("button", { name: "jeudi" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(form(page).getByLabel("Détail de l'étape")).toHaveValue(
      "Avec une rondelle de citron",
    );
    await form(page).getByRole("button", { name: "Retirer : Séance" }).click();
    await form(page).getByRole("button", { name: "Enregistrer" }).click();

    await expect(page).toHaveURL("/routines");
    await waitForToast(page, "Routine enregistrée.");
    await expect(tile).toContainText(/5\sétapes · 22\smin/);
  });

  await test.step("la suppression se confirme", async () => {
    await tile.click();
    await page.getByRole("link", { name: "Modifier la routine" }).click();
    await form(page).getByRole("button", { name: "Supprimer la routine" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Supprimer", exact: true }).click();

    await expect(page).toHaveURL("/routines");
    await waitForToast(page, "Routine supprimée.");
    await expect(tile).toHaveCount(0);
  });

  expect(problems).toEqual([]);
});

import { expect, test } from "@playwright/test";
import { expectAccessible, form, signIn, waitForToast } from "./helpers";

test("une habitude se crée, se compte, s'archive et disparaît", async ({ page }) => {
  // Un nom propre à chaque essai : un essai interrompu ne gêne pas le suivant.
  const name = `Étirements ${test.info().project.name} ${Date.now()}`;
  const card = page.getByRole("link", { name: new RegExp(name) });
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));

  await test.step("Mon suivi liste les habitudes", async () => {
    await signIn(page, "/suivi");
    await expect(page.getByRole("heading", { level: 1, name: "Mon suivi" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mes habitudes" })).toBeVisible();
    await expectAccessible(page);
  });

  await test.step("le formulaire vérifie, puis crée", async () => {
    await page.getByRole("link", { name: "Nouvelle habitude" }).click();
    await expect(form(page).getByLabel("Nom")).toBeVisible();
    await form(page).getByLabel("Objectif / jour").fill("0");
    await form(page).getByRole("button", { name: "Créer l'habitude" }).click();
    await expect(form(page).getByRole("alert")).toHaveText("Donne un nom à ton habitude.");

    await form(page).getByLabel("Nom").fill(name);
    await form(page).getByRole("button", { name: "Créer l'habitude" }).click();
    await expect(form(page).getByRole("alert")).toHaveText(
      "L'objectif va de 1 à 1000 par jour, sans virgule.",
    );

    await form(page).getByLabel("Objectif / jour").fill("2");
    await form(page).getByLabel("Unité (facultatif)").fill("séries");
    await form(page).getByRole("button", { name: "Feuille" }).click();
    await form(page).getByRole("button", { name: "Orchidée" }).click();
    await expect(form(page).getByRole("button", { name: "Feuille" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expectAccessible(page);
    await form(page).getByRole("button", { name: "Créer l'habitude" }).click();

    await expect(page).toHaveURL("/suivi");
    await waitForToast(page, "Habitude créée.");
    await expect(card).toBeVisible();
    // Nouvelle : aucun jour jugé, aucune série.
    await expect(card).not.toContainText("Série");
  });

  await test.step("tenue aujourd'hui, elle démarre une série", async () => {
    await page.goto("/");
    const chip = page.getByRole("button", { name: new RegExp(`^${name} 0/2`) });
    await chip.click();
    await page.getByRole("button", { name: new RegExp(`^${name} 1/2`) }).click();
    await expect(page.getByRole("button", { name: new RegExp(`^${name} 2/2`) })).toBeVisible();
    // L'affichage est optimiste : le toast confirme que la base a enregistré l'objectif atteint.
    // Sans lui, quitter la page couperait le dernier envoi.
    await waitForToast(page, /ton jardin grandit|La fleur du jour est éclose/);

    await page.goto("/suivi");
    await expect(card).toContainText(/Série de\s*1 jour/);
    await expect(card).toContainText("Tenue 1 jour sur 1 cette semaine");
  });

  await test.step("elle se modifie, s'archive et se réactive", async () => {
    await card.click();
    await expect(form(page).getByLabel("Nom")).toHaveValue(name);
    await expect(form(page).getByLabel("Unité (facultatif)")).toHaveValue("séries");
    await form(page).getByLabel("Unité (facultatif)").fill("répétitions");
    await form(page).getByRole("button", { name: "Enregistrer" }).click();
    await expect(page).toHaveURL("/suivi");
    await waitForToast(page, "Habitude enregistrée.");
    await card.click();
    await expect(form(page).getByLabel("Unité (facultatif)")).toHaveValue("répétitions");
    await page.getByRole("link", { name: "Mon suivi" }).click();

    await card.click();
    await form(page).getByRole("button", { name: "Archiver l'habitude" }).click();
    await expect(page).toHaveURL("/suivi");
    await waitForToast(page, "Habitude archivée.");
    // Repliée, la liste des archivées ne montre rien.
    await expect(card).toHaveCount(0);

    await page.getByText(/^Archivées/).click();
    await page.getByRole("link", { name }).click();
    await expect(page.getByText(/^Archivée : elle n'apparaît plus/)).toBeVisible();
    await form(page).getByRole("button", { name: "Réactiver l'habitude" }).click();
    await waitForToast(page, "Habitude réactivée.");
    await expect(card).toContainText(/Série de\s*1 jour/);
  });

  await test.step("archivée, elle se supprime pour de bon", async () => {
    await card.click();
    await form(page).getByRole("button", { name: "Archiver l'habitude" }).click();
    await waitForToast(page, "Habitude archivée.");
    await page.getByText(/^Archivées/).click();
    await page.getByRole("link", { name }).click();
    await form(page).getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(page).toHaveURL("/suivi");
    await waitForToast(page, "Habitude supprimée.");
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  });

  expect(problems).toEqual([]);
});

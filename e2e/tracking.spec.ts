import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, signIn } from "./helpers";

/** Attend que la Server Action déclenchée par `act` ait répondu : sinon recharger la couperait. */
async function saved(page: Page, act: () => Promise<void>) {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && Boolean(r.request().headers()["next-action"]),
  );
  await act();
  expect((await response).ok()).toBe(true);
}

const card = (page: Page, title: string) => page.getByRole("region", { name: title });

test("Mon suivi se parcourt et se remplit jour par jour", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));

  await test.step("la semaine en cours s'ouvre par défaut", async () => {
    await signIn(page, "/suivi");
    await expect(page.getByRole("heading", { level: 1, name: "Mon suivi" })).toBeVisible();
    await expect(page.getByText(/^Semaine du /)).toBeVisible();
    await expect(page.getByRole("link", { name: "Semaine", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // L'avenir ne se consulte pas.
    await expect(page.getByRole("link", { name: "Semaine suivante" })).toHaveCount(0);
    for (const title of ["Hydratation", "Sommeil", "Énergie", "Sport"]) {
      await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    }
    await expectAccessible(page);
  });

  await test.step("les périodes passées se consultent, puis on revient", async () => {
    await page.getByRole("link", { name: "Semaine précédente" }).click();
    await expect(page).toHaveURL(/\/suivi\?jour=\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole("link", { name: "Semaine suivante" })).toBeVisible();
    // Passée, la semaine se lit : plus de boutons pour l'eau.
    await expect(page.getByRole("button", { name: "Ajouter un verre" })).toHaveCount(0);
    await expect(
      page.getByText(/de sommeil en moyenne cette semaine|Aucune nuit notée cette semaine/),
    ).toBeAttached();

    await page.getByRole("link", { name: "Mois", exact: true }).click();
    await expect(page).toHaveURL(/vue=mois/);
    await expectAccessible(page);
    await page.getByRole("link", { name: "Jour", exact: true }).click();
    await expect(page).toHaveURL(/vue=jour/);
  });

  await test.step("aujourd'hui, la nuit, l'énergie et l'eau se notent", async () => {
    await page.goto("/suivi?vue=jour");
    await expect(
      page.locator("main header").getByText("Aujourd'hui", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^(Noter ma nuit|Modifier)$/ }).click();
    await page.getByLabel("Heures").fill("7");
    await page.getByLabel("Minutes").fill("20");
    await expectAccessible(page);
    await saved(page, () => page.getByRole("button", { name: "Enregistrer" }).click());
    await expect(card(page, "Sommeil")).toContainText(/7\sh\s20/);

    // Un autre projet de test a pu noter 3 : on choisit une valeur qui change vraiment.
    const three = page.getByRole("radio", { name: "3 sur 5" });
    const energy = (await three.isChecked()) ? 4 : 3;
    const energyLabel = energy === 4 ? "Lumière stable" : "Équilibre tranquille";
    await saved(page, () => page.getByRole("radio", { name: `${energy} sur 5` }).click());
    await expect(card(page, "Énergie")).toContainText(energyLabel);

    const counter = card(page, "Hydratation")
      .getByText(/^\d+ verres sur \d+$/)
      .first();
    const before = Number((await counter.textContent())!.split(" ")[0]);
    await saved(page, () => page.getByRole("button", { name: "Ajouter un verre" }).click());
    await expect(counter).toHaveText(new RegExp(`^${before + 1} verres sur`));

    await page.reload();
    await expect(card(page, "Sommeil")).toContainText(/7\sh\s20/);
    await expect(page.getByRole("radio", { name: `${energy} sur 5` })).toBeChecked();
    await expect(counter).toHaveText(new RegExp(`^${before + 1} verres sur`));

    // Remet l'eau comme avant : les autres parcours comptent sur la démo.
    await saved(page, () => page.getByRole("button", { name: "Retirer un verre" }).click());
    await expect(counter).toHaveText(new RegExp(`^${before} verres sur`));
  });

  expect(problems).toEqual([]);
});

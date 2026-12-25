import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, pickPhotos, screenshot, signIn } from "./helpers";

/** Attend que la Server Action déclenchée par `act` ait répondu : sinon recharger la couperait. */
async function saved(page: Page, act: () => Promise<void>) {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && Boolean(r.request().headers()["next-action"]),
  );
  await act();
  expect((await response).ok()).toBe(true);
}

const card = (page: Page, title: string) => page.getByRole("region", { name: title });

test("Mon suivi et le journal se remplissent jour par jour", async ({
  page,
  context,
}, testInfo) => {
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

  // Propre à ce projet de test : l'autre écrit dans le même journal de démo.
  const words = `Un ciel rose, vu sur ${testInfo.project.name} ${Date.now()}`;
  const keyword = `Crépuscule ${testInfo.project.name}`;
  const field = page.getByRole("textbox", { name: "Ta page" });
  const inList = page.getByRole("link").filter({ hasText: words });

  await test.step("une page de journal s'enregistre seule, même après une coupure", async () => {
    await page.goto("/journal");
    await page.getByRole("button", { name: "Écrire une page" }).click();
    await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}$/);
    await field.fill("Un ciel rose");
    await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Type de page : Note" }).click();
    await expect(page.getByRole("heading", { name: "Quelle page veux-tu écrire ?" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: /^Gratitude/ }).click();
    await page.getByRole("textbox", { name: "Gratitude 1" }).fill("Le thé du matin");
    await page.getByRole("textbox", { name: "Titre, facultatif" }).fill("Mon matin");
    await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();

    await context.setOffline(true);
    await field.fill(words);
    await expect(page.getByText(/gardée sur cet appareil/)).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText("Enregistré", { exact: true })).toBeVisible({ timeout: 15_000 });

    await page.reload();
    await expect(field).toHaveValue(words);
    await expect(page.getByRole("textbox", { name: "Gratitude 1" })).toHaveValue("Le thé du matin");

    const addKeyword = page.getByRole("textbox", { name: "Ajouter un mot-clé" });
    await addKeyword.fill(keyword);
    await addKeyword.press("Enter");
    const removeKeyword = page.getByRole("button", { name: `Retirer le mot-clé ${keyword}` });
    await expect(removeKeyword).toBeVisible();
    await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();
    await page.reload();
    await expect(removeKeyword).toBeVisible();
  });

  await test.step("une photo s'ajoute sans sa position, reste privée, se retire et revient", async () => {
    const open = page.getByRole("button", { name: "Agrandir la photo 1" });
    await pickPhotos(page, "e2e/fixtures/photo-gps.jpg");
    await expect(open).toBeVisible();
    await page.reload();
    await open.click();
    const viewer = page.getByRole("dialog");
    await expect(viewer.getByText("Photo 1 sur 1")).toBeVisible();
    const large = viewer.getByRole("img", { name: "Photo 1 de la page" });
    // L'original fait 1 800 × 2 438.
    await expect
      .poll(() => large.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]))
      .toEqual([1181, 1600]);
    await expectAccessible(page);
    await screenshot(page, "journal-photo");

    const url = new URL((await large.getAttribute("src"))!, page.url()).href;
    const mine = await page.request.get(url);
    expect(mine.headers()["cache-control"]).toBe("private, no-cache");
    expect((await mine.body()).includes("Exif")).toBe(false);
    expect((await fetch(url, { redirect: "manual" })).status).toBe(401);

    await viewer.getByRole("button", { name: "Retirer cette photo" }).click();
    await expect(page.getByText("Photo retirée.")).toBeVisible();
    await expect(open).toHaveCount(0);
    expect((await page.request.get(url)).status()).toBe(404);
    await page.getByRole("button", { name: "Annuler" }).click();
    await expect(open).toBeVisible();
  });

  await test.step("la page se retrouve, se supprime, revient, puis disparaît", async () => {
    await page.getByRole("link", { name: "Retour au journal" }).click();
    await expect(page).toHaveURL("/journal");
    await expect(inList.getByRole("heading", { name: "Mon matin" })).toBeVisible();
    await expect(inList.getByText("1 photo", { exact: true })).toBeAttached();

    // Sans accent ni majuscule, un mot du titre et le début d'un mot du texte.
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    const search = page.getByRole("searchbox", { name: "Rechercher dans mon journal" });
    await search.fill("MATIN ros");
    await expect(page.getByText(/pages? trouvées?$/)).toBeVisible();
    await expect(inList).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Météo intérieure/ })).toHaveCount(0);
    await expectAccessible(page);
    expect(asked.filter((url) => /matin/i.test(url))).toEqual([]);
    await page.getByRole("button", { name: "Effacer la recherche" }).click();

    // Un mot-clé montre ses pages, et ne passe pas non plus dans une adresse.
    const mine = page.getByRole("list", { name: "Mes mots-clés" });
    await mine.getByRole("button", { name: keyword }).click();
    await expect(page.getByRole("heading", { name: `Mot-clé : ${keyword}` })).toBeFocused();
    await expect(page.getByText("1 page trouvée")).toBeVisible();
    await expect(inList).toBeVisible();
    await expectAccessible(page);
    expect(asked.filter((url) => /puscule/i.test(url))).toEqual([]);
    await page.getByRole("button", { name: "Toutes les pages" }).click();
    await expect(mine).toBeVisible();

    await page.getByRole("link", { name: "Rêve", exact: true }).click();
    await expect(page).toHaveURL("/journal?type=reve");
    await expect(inList).toHaveCount(0);
    await page.getByRole("link", { name: "Gratitude", exact: true }).click();
    await expect(inList).toBeVisible();
    await page.getByRole("link", { name: "Tout", exact: true }).click();
    await page.getByRole("link", { name: "Mois précédent" }).click();
    await expect(page).toHaveURL(/\/journal\?mois=\d{4}-\d{2}$/);
    await page.getByRole("link", { name: "Mois suivant" }).click();
    await page.locator('main a[aria-current="date"]').click();
    await expect(page).toHaveURL(/\/journal\?jour=\d{4}-\d{2}-\d{2}$/);
    await expect(inList).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("link", { name: "Toutes les pages" }).click();
    await expect(page).toHaveURL("/journal");
    await inList.click();
    await page.getByRole("button", { name: "Page favorite" }).click();
    await expect(page.getByRole("button", { name: "Page favorite" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const remove = page.getByRole("button", { name: "Supprimer la page" });
    await remove.click();
    await expect(page).toHaveURL("/journal");
    await expect(inList).toHaveCount(0);
    await page.getByRole("button", { name: "Annuler" }).click();
    await expect(inList).toBeVisible();

    // Rouverte après l'annulation, elle s'écrit encore ; puis la démo redevient comme avant.
    await inList.click();
    await expect(field).toHaveValue(words);
    await expect(page.getByRole("button", { name: "Agrandir la photo 1" })).toBeVisible();
    await remove.click();
    await expect(page).toHaveURL("/journal");
    await expect(inList).toHaveCount(0);
  });

  expect(problems).toEqual([]);
});

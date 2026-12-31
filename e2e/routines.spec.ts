import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, form, screenshot, signIn, waitForToast } from "./helpers";

/** Attend que la Server Action déclenchée par `act` ait répondu : sinon recharger la couperait. */
async function saved(page: Page, act: () => Promise<void>) {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && Boolean(r.request().headers()["next-action"]),
  );
  await act();
  expect((await response).ok()).toBe(true);
}

const stepTitles = (page: Page) =>
  form(page)
    .getByLabel(/^Étape \d+$/)
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));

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

    // La bougie, de plus en plus courte, puis éteinte.
    const candle = page.locator("svg[data-lit]");
    const candles = [
      ["clair-de-lune", 9],
      ["jardin-enchante", 4],
      ["nuit-etoilee", 6],
      ["nuit-etoilee", 0],
    ] as const;
    for (const [theme, minutes] of candles) {
      await page.evaluate(
        ([theme, minutes]) => {
          document.documentElement.dataset.theme = theme;
          const key = Object.keys(localStorage).find((name) => name.startsWith("bloom-timer:"))!;
          const timer = JSON.parse(localStorage.getItem(key)!);
          localStorage.setItem(
            key,
            JSON.stringify({ ...timer, endsAt: Date.now() + minutes * 60_000 }),
          );
          window.dispatchEvent(new Event("storage"));
        },
        [theme, minutes] as const,
      );
      await expect(candle).toHaveAttribute("data-lit", String(minutes > 0));
      await expect(
        page.getByText(
          minutes ? new RegExp(`^0(${minutes}:00|${minutes - 1}:\\d\\d) restant$`) : "Temps écoulé",
          { exact: true },
        ),
      ).toBeVisible();
      await expectAccessible(page);
      await screenshot(page, `bougie-${theme}-${minutes}`);
    }
    await page.reload();
    await expect(candle).toHaveAttribute("data-lit", "false");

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

  await test.step("ses rappels se créent, se mettent en pause, changent et partent", async () => {
    const section = page.getByRole("region", { name: "Me le rappeler" });
    await tile.click();
    await page.getByRole("link", { name: "Modifier la routine" }).click();
    await expect(section).toBeVisible();

    await section.getByRole("button", { name: "Ajouter un rappel" }).click();
    await section.getByRole("button", { name: "Intervalle", exact: true }).click();
    await section.getByRole("button", { name: "1 h 30", exact: true }).click();
    await section.getByLabel("De").fill("10:00");
    await section.getByLabel("À", { exact: true }).fill("18:00");
    await expectAccessible(page);
    await saved(page, () => section.getByRole("button", { name: "Ajouter", exact: true }).click());
    const label = /toutes les 1 h 30 de 10 h à 18 h$/;
    await expect(section.getByText(label)).toBeVisible();

    // En pause, il le reste après un rechargement.
    await saved(page, () => section.getByRole("switch", { name: label }).click());
    await page.reload();
    await expect(section.getByRole("switch", { name: label })).not.toBeChecked();

    await section.getByRole("button", { name: /^Modifier le rappel : .*de 10 h à 18 h$/ }).click();
    await section.getByRole("button", { name: "Régulier", exact: true }).click();
    await section.getByLabel("Heure").fill("21:15");
    await saved(page, () => section.getByRole("button", { name: "Enregistrer" }).click());
    await expect(section.getByText(/à 21 h 15$/)).toBeVisible();

    await saved(page, () =>
      section.getByRole("button", { name: /^Supprimer le rappel : .*à 21 h 15$/ }).click(),
    );
    await expect(section.getByText(/à 21 h 15$/)).toHaveCount(0);

    // Un dernier rappel reste : il partira avec la routine.
    await section.getByRole("button", { name: "Ajouter un rappel" }).click();
    await saved(page, () => section.getByRole("button", { name: "Ajouter", exact: true }).click());
    await expect(section.getByRole("switch")).toHaveCount(1);
    await page.goto("/routines");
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

  await test.step("un univers se crée, se compose, change et disparaît", async () => {
    const world = `Univers ${test.info().project.name} ${Date.now()}`;
    const open = (label: string) => page.getByRole("button", { name: label, exact: true }).click();
    await page.goto("/univers");
    await expect(page.getByRole("heading", { name: "Mes univers" })).toBeVisible();
    // Les univers de départ rangent les routines selon leur moment.
    await expect(page.getByRole("heading", { name: "Clean Girl" })).toBeVisible();
    await screenshot(page, "univers");

    await open("Créer un univers");
    await form(page).getByLabel("Nom").fill(world);
    await form(page).getByLabel("Phrase d'ambiance (facultatif)").fill("Thé chaud et pluie fine");
    await form(page).getByRole("button", { name: "Tasse fumante" }).click();
    await expectAccessible(page);
    await screenshot(page, "univers-feuille");
    await saved(page, () => open("Créer l'univers"));
    await expect(page.getByRole("dialog")).toBeHidden();
    await waitForToast(page, "Univers créé.");

    await page.getByRole("link", { name: world, exact: true }).click();
    await expect(page).toHaveURL(/\/univers\/[\w-]+$/);
    await expect(page.getByRole("heading", { level: 1, name: world })).toBeVisible();
    await expect(page.getByText("Cet univers n'attend que toi")).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "univers-page-vide");

    await open("Composer cet univers");
    await form(page).getByRole("checkbox", { name: "Matin doux" }).click();
    await form(page).getByRole("checkbox", { name: "Méditation" }).click();
    await expectAccessible(page);
    await screenshot(page, "univers-composer");
    await saved(page, () => open("Enregistrer"));
    await expect(page.getByRole("dialog")).toBeHidden();
    await waitForToast(page, "Univers enregistré.");
    await expect(page.getByRole("link", { name: /^Matin doux/ })).toHaveAttribute(
      "href",
      /\/routines\/[\w-]+\/lecture$/,
    );
    await expect(page.getByRole("button", { name: /^Méditation \d\/1/ })).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "univers-page");

    await open("Modifier l'univers");
    await expect(form(page).getByRole("button", { name: "Tasse fumante" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await form(page).getByLabel("Nom").fill(`${world} bis`);
    await saved(page, () => open("Enregistrer"));
    await expect(page.getByRole("dialog")).toBeHidden();
    await waitForToast(page, "Univers enregistré.");

    await expect(page.getByRole("heading", { level: 1, name: `${world} bis` })).toBeVisible();

    await open("Modifier l'univers");
    await open("Supprimer l'univers");
    const question = page.getByRole("dialog", { name: `Supprimer « ${world} bis » ?` });
    await expect(question).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "univers-suppression");
    await saved(page, () => question.getByRole("button", { name: "Supprimer" }).click());
    await expect(page).toHaveURL("/univers");
    await expect(page.getByRole("heading", { name: "Mes univers" })).toBeVisible();
    await expect(page.getByRole("heading", { name: `${world} bis` })).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  expect(problems).toEqual([]);
});

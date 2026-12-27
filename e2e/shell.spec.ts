import { expect, test, type Page } from "@playwright/test";
import { EMAIL, expectAccessible, PASSWORD, screenshot, sql } from "./helpers";

async function chooseTheme(page: Page, label: string, id: string) {
  await page.getByRole("button", { name: "Mon espace" }).click();
  const radio = page.getByRole("radio", { name: label });
  await expect(radio).toBeVisible();
  if (!(await radio.isChecked())) {
    const saved = page.waitForResponse((response) => response.request().method() === "POST");
    await page.getByText(label, { exact: true }).click();
    await saved;
  }
  await expect(page.locator("html")).toHaveAttribute("data-theme", id);
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(radio).toBeHidden();
}

test("connexion, navigation, thème et déconnexion", async ({ page, context, isMobile }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    // Le navigateur signale lui-même la page introuvable et la coupure, demandées exprès.
    const expected = /404|ERR_INTERNET_DISCONNECTED|Failed to fetch/;
    if (message.type() === "error" && !expected.test(message.text())) {
      problems.push(message.text());
    }
  });

  await test.step("la connexion ramène à la page demandée", async () => {
    await page.goto("/planning");
    await expect(page).toHaveURL("/connexion?suite=%2Fplanning");
    await expectAccessible(page);
    await page.getByLabel("Adresse e-mail").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL("/planning");
  });

  await test.step("chaque section s'ouvre et se signale comme active", async () => {
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    const sections = [
      ["Journal", "Mon journal"],
      ["Grimoire", "Grimoire"],
      ["Planning", "Planning"],
      ["Aujourd'hui", "Laëthitia"],
    ];
    if (!isMobile) {
      sections.unshift(
        ["Routines", "Mes routines"],
        ["Profil et réglages", "Laëthitia", "Mon profil"],
      );
    }
    for (const [link = "", heading = "", title = heading] of sections) {
      await nav.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(nav.locator("[aria-current=page]")).toHaveText(link);
      await expect(page).toHaveTitle(link === "Aujourd'hui" ? "Bloom" : `${title} · Bloom`);
      await expectAccessible(page);
    }
  });

  if (isMobile) {
    await test.step("« Mon espace » mène aux autres sections", async () => {
      await page.getByRole("button", { name: "Mon espace" }).click();
      await page.getByRole("link", { name: "Routines" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Mes routines" })).toBeVisible();
      await expect(page.getByRole("dialog")).toBeHidden();
    });
  }

  await test.step("l'accueil montre la lune du jour", async () => {
    await page.goto("/");
    await expect(page.getByText(/^En \p{L}+ · éclairée à \d+\s%$/u)).toBeVisible();
  });

  await test.step("l'humeur s'enregistre en un tap et remplace la précédente", async () => {
    for (const mood of ["Orage", "Soleil"]) {
      const saved = page.waitForResponse((response) => response.request().method() === "POST");
      await page.getByRole("radio", { name: mood }).click();
      await expect(page.getByRole("radio", { name: mood })).toBeChecked();
      await saved;
      await page.reload();
      await expect(page.getByRole("radio", { name: mood })).toBeChecked();
    }
  });

  await test.step("le planning du jour s'affiche sur ordinateur seulement", async () => {
    const plan = page.getByRole("heading", { name: "Planning du jour" });
    if (isMobile) await expect(plan).toBeHidden();
    else await expect(plan).toBeVisible();
  });

  await test.step("la ville de la météo se règle dans « Mon espace »", async () => {
    await page.getByRole("button", { name: "Mon espace" }).click();
    await page.getByRole("button", { name: /Ma ville/ }).click();
    const field = page.getByLabel("Chercher une ville");
    await expect(field).toBeVisible();
    await expectAccessible(page);
    // Trop court : rien n'est envoyé au service de météo.
    await field.fill("L");
    await field.press("Enter");
    await expect(page.getByText("Écris au moins 2 lettres.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(field).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  await test.step("une tâche s'ouvre, se supprime et revient", async () => {
    const row = page.getByRole("listitem").filter({ has: page.getByRole("checkbox") });
    const edit = row.getByRole("button", { name: /Finir le dossier/ });
    await edit.click();
    await expect(page.getByLabel("Titre")).toHaveValue("Finir le dossier");
    await expectAccessible(page);
    await page.getByRole("button", { name: "Supprimer" }).click();
    await expect(edit).toBeHidden();
    // Recharger seulement après `restoreTask` (la requête qui porte la tâche entière) :
    // recharger avant couperait la restauration en vol.
    await expect(page.getByText("Tâche supprimée.")).toBeVisible();
    const restored = page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        (res.request().postData() ?? "").includes('"title":"Finir le dossier"'),
    );
    await page.getByRole("button", { name: "Annuler" }).click();
    await expect(edit).toBeVisible();
    await restored;
    await page.reload();
    await expect(edit).toBeVisible();
  });

  if (isMobile) {
    await test.step("l'ajout rapide note une pensée, un verre et une humeur", async () => {
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      const sheet = page.getByRole("dialog", { name: "Ajouter…" });
      const water = sheet.getByRole("button", { name: /Verre d'eau/ });
      const glasses = Number((await water.innerText()).match(/(\d+)\/8/)?.[1]);
      const saved = page.waitForResponse((response) => response.request().method() === "POST");
      await water.click();
      await saved;
      await expect(water).toContainText(`${glasses + 1}/8`);
      // Un tap de trop s'annule, sans fermer la feuille.
      const canceled = page.waitForResponse((response) => response.request().method() === "POST");
      await screenshot(page, "ajout-rapide-annuler");
      await sheet.getByRole("button", { name: "Annuler" }).click();
      await canceled;
      await expect(water).toContainText(`${glasses}/8`);
      await sheet.getByRole("button", { name: "Humeur" }).click();
      await expect(sheet.getByRole("radio", { name: "Soleil" })).toBeVisible();
      await expectAccessible(page);

      const title = `Pensée ${Date.now()}`;
      await sheet.getByLabel(/Qu'as-tu en tête/).fill(title);
      await page.keyboard.press("Enter");
      await expect(sheet.getByText(/C'est noté/)).toBeVisible();
      await sheet.getByRole("button", { name: "Fermer" }).click();
      await expect(sheet).toBeHidden();

      // Le planning la montre, puis tout est remis en place.
      await page.goto("/planning");
      await page.getByRole("button", { name: new RegExp(`Modifier.*${title}`) }).click();
      await page.getByRole("button", { name: "Supprimer" }).click();
      await expect(page.getByText("Tâche supprimée.")).toBeVisible();
    });
  }

  await test.step("le planning montre le jour et la semaine, et se balaie", async () => {
    await page.goto("/planning");
    const row = page.getByRole("listitem").filter({ hasText: "Finir le dossier" });
    await expect(row).toBeVisible();
    await expectAccessible(page);

    // Vers la gauche : supprimer, puis annuler.
    await row.scrollIntoViewIfNeeded();
    const box = (await row.getByRole("button").boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 10, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 160, y, { steps: 8 });
    await page.mouse.up();
    await page.getByRole("button", { name: "Annuler" }).click();
    await expect(page.getByText("Tâche supprimée.")).toBeHidden();
    await page.reload();
    await expect(row).toBeVisible();

    await page.getByRole("button", { name: "Semaine", exact: true }).click();
    await expect(page).toHaveURL(/vue=semaine/);
    await expectAccessible(page);
    await page.goto("/");
  });

  await test.step("la notification d'un rappel ouvre sa feuille, qui le modifie et le supprime", async () => {
    const title = `Appel ${Date.now()}`;
    const [id] = sql(`
      insert into public.reminders (user_id, title, kind, time_of_day, timezone)
      select id, '${title}', 'recurring', '18:00', 'Europe/Paris'
      from auth.users where email = '${EMAIL}' returning id;
    `).split("\n");
    // L'adresse envoyée par le dispatch pour un rappel libre.
    await page.goto(`/planning?rappel=${id}`);
    const sheet = page.getByRole("dialog", { name: "Modifier le rappel" });
    await expect(sheet.getByLabel("Titre")).toHaveValue(title);
    await expect(page).toHaveURL(/\/planning\?jour=/);
    await expectAccessible(page);
    await screenshot(page, "rappel-ouvert");
    await sheet.getByLabel("Titre").fill(`${title} bis`);
    await sheet.getByRole("button", { name: "Enregistrer" }).click();
    await expect(sheet).toBeHidden();

    const row = page.getByRole("button", { name: new RegExp(`Modifier.*${title} bis`) });
    await expect(row).toBeVisible();
    await screenshot(page, "planning-rappel");
    await row.click();
    await sheet.getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByText("Rappel supprimé.")).toBeVisible();
    await expect(row).toBeHidden();
    // Une notification restée à l'écran après la suppression mène au planning, sans erreur.
    await page.goto(`/planning?rappel=${id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    await expect(sheet).toBeHidden();
    await page.goto("/");
  });

  await test.step("une priorité se coche et se décoche", async () => {
    const task = page.getByRole("checkbox", { name: /Finir le dossier/ });
    for (const checked of [true, false]) {
      const saved = page.waitForResponse((response) => response.request().method() === "POST");
      await task.click();
      await expect(task).toBeChecked({ checked });
      await saved;
      await page.reload();
      await expect(task).toBeChecked({ checked });
    }
  });

  await test.step("cochée à l'accueil, elle l'est aussi dans un planning déjà ouvert", async () => {
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    const task = page.getByRole("checkbox", { name: /Finir le dossier/ });
    // Next garde le planning en mémoire : sa coche doit suivre celle de l'accueil.
    await nav.getByRole("link", { name: "Planning" }).click();
    await expect(page).toHaveURL(/\/planning/);
    await expect(task.locator("path")).toHaveCSS("opacity", "0");
    for (const checked of [true, false]) {
      await nav.getByRole("link", { name: /^Aujourd/ }).click();
      await expect(page).toHaveURL("/");
      const saved = page.waitForResponse((response) => response.request().method() === "POST");
      await task.click();
      await saved;
      await nav.getByRole("link", { name: "Planning" }).click();
      await expect(page).toHaveURL(/\/planning/);
      await expect(task).toBeChecked({ checked });
      await expect(task.locator("path")).toHaveCSS("opacity", checked ? "1" : "0");
      if (checked) await screenshot(page, "planning-tache-cochee");
    }
    await page.goto("/");
  });

  await test.step("un tap ajoute un verre et s'annule, le détail le retire", async () => {
    const water = page.getByRole("button", { name: /^Hydratation/ });
    const glasses = Number((await water.innerText()).match(/(\d+)\/8/)?.[1]);
    let saved = page.waitForResponse((response) => response.request().method() === "POST");
    await water.click();
    await expect(water).toContainText(`${glasses + 1}/8`);
    await saved;
    await screenshot(page, "rituel-annuler");
    saved = page.waitForResponse((response) => response.request().method() === "POST");
    await page.getByRole("button", { name: "Annuler" }).click();
    await saved;
    await expect(water).toContainText(`${glasses}/8`);
    // Rien ne gêne le tap suivant.
    saved = page.waitForResponse((response) => response.request().method() === "POST");
    await water.click();
    await saved;
    await page.getByRole("button", { name: "Détail : Hydratation" }).press("Enter");
    const sheet = page.getByRole("dialog", { name: "Hydratation" });
    await expect(sheet).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "rituel-detail");
    saved = page.waitForResponse((response) => response.request().method() === "POST");
    await sheet.getByRole("button", { name: "Retirer 1" }).click();
    await saved;
    await sheet.getByRole("button", { name: "Terminé" }).click();
    await expect(sheet).toBeHidden();
    await page.reload();
    await expect(water).toContainText(`${glasses}/8`);
  });

  await test.step("chaque thème est accessible", async () => {
    await page.goto("/");
    await chooseTheme(page, "Jardin enchanté", "jardin-enchante");
    await expectAccessible(page);
    await chooseTheme(page, "Nuit étoilée", "nuit-etoilee");
    await expectAccessible(page);
    // Le réseau tombe pendant qu'on lit : le bandeau arrive, puis repart.
    await context.setOffline(true);
    await expect(page.getByText("Hors connexion", { exact: true })).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "hors-connexion-nuit");
    await context.setOffline(false);
    await expect(page.getByText("Hors connexion", { exact: true })).toHaveCount(0);
  });

  await test.step("le thème est déjà dans la page envoyée par le serveur", async () => {
    const html = await (await page.request.get("/")).text();
    expect(html).toContain('data-theme="nuit-etoilee"');
    expect(html).toMatch(/<meta name="theme-color" content="#141b2d"/);
    await page.goto("/");
    await chooseTheme(page, "Clair de lune", "clair-de-lune");
  });

  await test.step("une adresse inconnue garde la navigation", async () => {
    await page.goto("/sentier-perdu");
    await expect(page.getByText("Ce sentier ne mène nulle part")).toBeVisible();
    await page.getByRole("link", { name: "Revenir à aujourd'hui" }).click();
    await expect(page).toHaveURL("/");
  });

  const copies = () =>
    page.evaluate(async () =>
      (await caches.keys()).filter((name) => name.startsWith("bloom-copy")).sort(),
    );

  await test.step("la journée et les courses se lisent sans connexion", async () => {
    await expect.poll(copies).toEqual(["bloom-copy-1:/", "bloom-copy-1:/maison/courses"]);
    // Elles se refont deux secondes après le dernier geste : ici, le choix du thème.
    const saved = () =>
      page.evaluate(async () => {
        const pages = ["/", "/maison/courses"].map(async (path) => {
          const cache = await caches.open(`bloom-copy-1:${path}`);
          const html = await (await cache.match(path))?.text();
          return html?.match(/data-theme="([^"]+)"/)?.[1];
        });
        return Promise.all(pages);
      });
    await expect.poll(saved, { timeout: 15_000 }).toEqual(["clair-de-lune", "clair-de-lune"]);
    await context.setOffline(true);
    await page.goto("/");
    await expect(page.getByText(/^Hors connexion · dernière mise à jour à /)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Laëthitia");
    await expectAccessible(page);
    await screenshot(page, "hors-connexion-accueil");
    // La copie est vivante : ses scripts et ses feuilles s'ouvrent aussi.
    await page.getByRole("button", { name: "Mon espace" }).click();
    await expect(page.getByRole("radio", { name: "Clair de lune" })).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.goto("/maison/courses");
    await expect(page.getByText(/^Hors connexion · /)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Maison" })).toBeVisible();
    await screenshot(page, "hors-connexion-courses");

    await page.goto("/journal");
    await expect(page.getByRole("heading", { name: "La magie est en pause" })).toBeVisible();
    await screenshot(page, "hors-connexion-pause");
    await page.getByRole("link", { name: "Voir ma journée" }).click();
    await expect(page.getByText(/^Hors connexion · /)).toBeVisible();

    // Au retour du réseau, la vraie page remplace la copie.
    await context.setOffline(false);
    await expect(page.getByText(/^Hors connexion/)).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator('meta[name="bloom-copy"]')).toHaveCount(0);
  });

  await test.step("la déconnexion referme l'app", async () => {
    await page.getByRole("button", { name: "Mon espace" }).click();
    await page.getByRole("button", { name: "Me déconnecter" }).click();
    const confirmation = page.getByRole("dialog", { name: "Tu nous quittes pour l'instant ?" });
    await confirmation.getByRole("button", { name: "Me déconnecter" }).click();
    await expect(page).toHaveURL("/connexion");
    await page.goto("/journal");
    await expect(page).toHaveURL("/connexion?suite=%2Fjournal");
    // Rien de la journée ne reste lisible sur l'appareil.
    expect(await copies()).toEqual([]);
    await context.setOffline(true);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "La magie est en pause" })).toBeVisible();
    await context.setOffline(false);
  });

  expect(problems).toEqual([]);
});

test("hors ligne, la page de secours garde son style", async ({ page, context }) => {
  await page.goto("/connexion");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.goto("/connexion");
  const retry = page.getByRole("link", { name: "Réessayer" });
  await expect(page.getByRole("heading", { name: "La magie est en pause" })).toBeVisible();
  await expect(retry).toHaveCSS("height", "52px");
  await context.setOffline(false);
  await retry.click();
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
});

test("sur un réseau lent, un formulaire rempli tôt n'est pas perdu", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/connexion", { waitUntil: "commit" });
  const submit = page.getByRole("button", { name: "Se connecter" });
  await page.getByLabel("Adresse e-mail").fill(EMAIL);
  await page.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
  await expect(submit).toBeDisabled();
  await expect(submit).toBeEnabled();
  // La suite n'a plus besoin d'être lente.
  await page.unrouteAll({ behavior: "wait" });
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue(EMAIL);
  await submit.click();
  await expect(page).toHaveURL("/");
});

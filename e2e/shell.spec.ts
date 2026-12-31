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
  test.setTimeout(150_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    // Le navigateur signale lui-même la page introuvable et la coupure, demandées exprès.
    const expected = /404|ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch/;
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

  await test.step("le grimoire se cherche et se lit", async () => {
    // Le même compte a peut-être déjà tiré sa carte sur l'autre taille d'écran.
    sql("delete from public.tarot_draws;");
    await page.goto("/grimoire");
    await expect(page.getByRole("link", { name: "Pierres et cristaux" })).toBeVisible();
    await screenshot(page, "grimoire");
    await page.getByRole("searchbox").fill("violettes");
    await expect(page.getByText("2 fiches trouvées")).toBeVisible();
    await expect(page.getByRole("link", { name: "Lavande" })).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "grimoire-recherche");
    await page.getByRole("link", { name: "Améthyste" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Améthyste" })).toBeVisible();
    await expect(page).toHaveTitle("Améthyste · Bloom");
    for (const name of ["Dans la tradition", "Côté science", "En toute sécurité"]) {
      await expect(page.getByRole("heading", { name })).toBeVisible();
    }
    await page
      .getByRole("heading", { name: "En toute sécurité" })
      .evaluate((title) => title.scrollIntoView({ block: "center", behavior: "instant" }));
    await screenshot(page, "grimoire-precautions");
    await page.goto("/grimoire");
    await page.getByRole("link", { name: "Une carte t’attend" }).click();
    await expect(page).toHaveURL("/grimoire/tarot");
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(22);
    const draw = page.getByRole("region", { name: "Tirage du jour" });
    const back = draw.getByRole("button", { name: "Retourner ma carte du jour" });
    await expect(back).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "tarot");
    await back.click();
    await expect(draw.getByText("Ta carte du jour")).toBeVisible();
    await expect(back).toHaveCount(0);
    const card = draw.getByRole("heading", { level: 3 });
    await expect(card).toBeFocused();
    const fades = draw.locator('[style*="opacity"]');
    await expect
      .poll(() => fades.evaluateAll((all) => all.every((e) => getComputedStyle(e).opacity === "1")))
      .toBe(true);
    if (isMobile) {
      // Sans défiler, le bouton reste au-dessus de la barre d'onglets.
      const read = await draw.getByRole("link", { name: "Lire ma carte" }).boundingBox();
      const tabs = await page
        .getByRole("navigation", { name: "Navigation principale" })
        .boundingBox();
      expect(read!.y + read!.height).toBeLessThan(tabs!.y);
    }
    await expectAccessible(page);
    await screenshot(page, "tarot-tiree");
    const name = await card.innerText();
    await page.reload();
    await expect(card).toHaveText(name);
    await expect(back).toHaveCount(0);
    expect(sql("select count(*) from public.tarot_draws;")).toBe("1");
    await page.goto("/grimoire");
    await expect(draw.getByRole("link", { name })).toBeVisible();
    await screenshot(page, "grimoire-tirage");

    // Sa page de journal : la même à chaque fois, créée seulement une fois écrite.
    const pages = () =>
      sql("select count(*) from public.journal_entries where entry_type = 'tirage';");
    const write = draw.getByRole("link", { name: "Écrire sur cette carte" });
    await page.goto("/grimoire/tarot");
    await write.click();
    await expect(page.getByRole("textbox", { name: "Titre, facultatif" })).toHaveValue(name);
    await expect(page.getByRole("button", { name: "Type de page : Tirage" })).toBeVisible();
    await page.goto("/grimoire/tarot");
    expect(pages()).toBe("0");
    await write.click();
    await page.getByRole("textbox", { name: "Ta page" }).fill("Elle me ressemble un peu.");
    await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "tarot-journal");
    await page.goto("/grimoire/tarot");
    await write.click();
    await expect(page.getByRole("textbox", { name: "Ta page" })).toHaveValue(
      "Elle me ressemble un peu.",
    );
    expect(pages()).toBe("1");
    sql("delete from public.journal_entries where entry_type = 'tirage';");
    await page.goto("/grimoire/tarot");
    await page.getByRole("link", { name: "La Lune", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "La Lune" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Côté histoire" })).toBeVisible();
    await screenshot(page, "tarot-carte");
    await page.goto("/grimoire/astrologie");
    const sky = page.getByRole("region", { name: "Le ciel du moment" });
    await expect(sky.getByRole("listitem")).toHaveCount(7);
    await expect(sky.getByRole("link", { name: /^Soleil en / })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(7 + 12);
    await expectAccessible(page);
    await screenshot(page, "astrologie");
    await page.getByRole("link", { name: "Lion", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Lion" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Côté science" })).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "astrologie-signe");

    // Sa date de naissance, donnée depuis le chapitre, puis effacée depuis le profil.
    await page.goto("/grimoire/astrologie");
    const sign = page.getByRole("region", { name: "Mon signe" });
    await sign.getByRole("button", { name: /Trouver mon signe/ }).click();
    const birth = page.getByRole("dialog");
    await birth.getByLabel("Date de naissance").fill("1995-08-10");
    await birth.getByRole("button", { name: "Enregistrer" }).click();
    await expect(sign.getByRole("link", { name: "Lion" })).toBeVisible();
    await expect(birth).toHaveCount(0);
    await expectAccessible(page);
    await screenshot(page, "astrologie-mon-signe");
    // La feuille est partie avec son bouton : la page doit répondre tout de suite.
    await sign.getByRole("link", { name: "Lion" }).click();
    await expect(page).toHaveURL("/grimoire/astrologie/lion");
    await page.goto("/profil");
    await page.getByRole("button", { name: /Date de naissance.*10 août 1995/ }).click();
    await expect(birth.getByLabel("Date de naissance")).toHaveValue("1995-08-10");
    await expectAccessible(page);
    await screenshot(page, "profil-date-de-naissance");
    await birth.getByRole("button", { name: "Effacer ma date" }).click();
    await expect(
      page.getByRole("button", { name: /Date de naissance.*Facultative/ }),
    ).toBeVisible();
    expect(sql("select count(*) from public.profiles where birth_date is not null;")).toBe("0");
    // La page tourne : le mouvement est figé à mi-chemin, le temps d'une capture.
    const half = async (name: string) => {
      await page.waitForFunction(() => {
        const leaves = document
          .getAnimations()
          .filter(
            (animation) =>
              animation instanceof CSSAnimation && animation.animationName.startsWith("leaf-"),
          );
        for (const animation of leaves) {
          animation.pause();
          animation.currentTime = 190;
        }
        return leaves.length > 0;
      });
      await screenshot(page, name);
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          if (animation instanceof CSSAnimation && animation.animationName.startsWith("leaf-")) {
            animation.finish();
          }
        }
      });
    };
    // Ambiance : deux boucles, et une aquarelle qui suit le défilement. Immobile si on le demande.
    const ambience = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((item) => item instanceof CSSAnimation && item.animationName === "ambience")
            .length,
      );
    const slide = () =>
      page
        .locator("[data-parallax]:visible")
        .evaluate((image) => new DOMMatrix(getComputedStyle(image).transform).m42);
    await page.goto("/grimoire");
    // Attendu : même réduite, une animation existe le temps d'une image.
    await expect.poll(ambience).toBe(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(ambience).toBe(2);
    expect(await slide()).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 200));
    await expect.poll(slide).toBeCloseTo(12, 0);
    await screenshot(page, "grimoire-defile");

    await page.goto("/grimoire/pierres-cristaux");
    await page.getByRole("link", { name: "Améthyste" }).click();
    await half("page-tourne");
    await expect(page).toHaveURL("/grimoire/pierres-cristaux/amethyste");
    const leaf = page.getByRole("navigation", { name: "Feuilleter le chapitre" });
    await expect(leaf.getByRole("link")).toHaveCount(1);
    await leaf.getByRole("link", { name: /Page suivante/ }).click();
    await half("page-suivante");
    await expect(page.getByRole("heading", { level: 1, name: "Quartz rose" })).toBeVisible();
    await leaf.getByRole("link", { name: /Page précédente/ }).click();
    await half("page-precedente");
    await expect(page.getByRole("heading", { level: 1, name: "Améthyste" })).toBeVisible();
    await page.getByRole("main").getByRole("link", { name: "Pierres et cristaux" }).click();
    await half("page-retour");
    await expect(page).toHaveURL("/grimoire/pierres-cristaux");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/grimoire/pierres-cristaux/quartz-rose");
    await leaf.scrollIntoViewIfNeeded();
    await expect(leaf.getByRole("link")).toHaveCount(2);
    await expectAccessible(page);
    await screenshot(page, "grimoire-feuilleter");

    await page.goto("/grimoire/pierres-cristaux/pierre-inconnue");
    await expect(page.getByText("Ce sentier ne mène nulle part")).toBeVisible();
    await page.goto("/grimoire/pierres-cristaux/amethyste");
    await page.getByRole("link", { name: "Pierres et cristaux" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Pierres et cristaux" }),
    ).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(12);
  });

  await test.step("la lune se lit jour par jour", async () => {
    await page.goto("/");
    await page.getByRole("main").locator('a[href="/grimoire/lune"]').click();
    await expect(page.getByText("Ce soir", { exact: true })).toBeVisible();
    await expect(page).toHaveTitle("Lune · Bloom");
    const back = page.getByRole("link", { name: "Revenir à ce soir" });
    await expect(back).toHaveCount(0);

    await page.getByRole("link", { name: "Mois suivant" }).click();
    await expect(page).toHaveURL(/\/grimoire\/lune\?mois=\d{4}-\d{2}$/);
    await expect(back).toBeVisible();
    const day = page.getByRole("button", { name: /^\S+ 10 / });
    await day.click();
    await expect(day).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Ce soir", { exact: true })).toHaveCount(0);
    await expectAccessible(page);
    await page.screenshot({ path: test.info().outputPath("lune-jour.png"), fullPage: true });

    const meetings = page.getByRole("list", { name: "Prochains rendez-vous" });
    await meetings.getByRole("link", { name: "Pleine lune" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Pleine lune" })).toBeVisible();
    await expect(page).toHaveURL(/\?jour=/);
    await page.goto("/grimoire/lune");
    await page.getByRole("link", { name: /pleine lune$|nouvelle lune$/ }).click();
    await expect(page).toHaveURL(/\/grimoire\/rituels\//);

    await page.getByRole("link", { name: "Commencer le rituel" }).click();
    await expect(page).toHaveURL(/\/lecture$/);
    const step = page.getByRole("heading", { level: 2 });
    for (let index = 1; index <= 4; index++) {
      await expect(page.getByText(`Étape ${index} sur 4`)).toBeVisible();
      const text = await step.innerText();
      await page.getByRole("button", { name: index < 4 ? "Suivant" : "Terminé" }).click();
      await expect(step).not.toHaveText(text);
    }
    await expect(step).toHaveText("Rituel accompli");
    // Pendant le fondu d'entrée, le texte n'a pas encore son contraste.
    await expect(page.getByRole("main").locator('[style*="opacity"]')).toHaveCSS("opacity", "1");
    await expectAccessible(page);
    await page.screenshot({ path: test.info().outputPath("rituel-fin.png"), fullPage: true });
    await page.getByRole("button", { name: "Écrire dans mon journal" }).click();
    await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}\?type=(intention|gratitude)$/);
    await page.goBack();
    await expect(page.getByRole("link", { name: "Commencer le rituel" })).toBeVisible();

    await page.goto("/grimoire/lune");
    await page.getByRole("link", { name: "Rappels de lune" }).click();
    const full = page.getByRole("switch", { name: "Pleine lune" });
    const moonReminders = () =>
      sql(
        `select string_agg(moon_phase || ' ' || enabled || ' ' || to_char(time_of_day, 'HH24:MI'), ',') from public.reminders where kind = 'lunar' and next_fire_at > now();`,
      );
    await expect(full).not.toBeChecked();
    await full.click();
    await expect.poll(moonReminders).toBe("full true 20:00");
    await page.getByLabel("Heure du murmure").fill("21:30");
    await expect.poll(moonReminders).toBe("full true 21:30");
    await page.reload();
    await expect(full).toBeChecked();
    await expect(page.getByLabel("Heure du murmure")).toHaveValue("21:30");
    await expectAccessible(page);
    await page.screenshot({ path: test.info().outputPath("rappels-lune.png"), fullPage: true });
    await full.click();
    await expect.poll(moonReminders).toBe("");
    // Éteint, il garde son heure : le même compte repart de zéro sur l'autre taille d'écran.
    sql("delete from public.reminders where kind = 'lunar';");

    // L'étape suivante part d'un écran qui porte « Mon espace ».
    await page.goto("/grimoire");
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

  // Compte de démonstration : remis dans son état de départ à la fin.
  const demo = `(select id from auth.users where email = '${EMAIL}')`;
  const glasses = () =>
    Number(
      sql(`select l.value from habit_logs l join habits h on h.id = l.habit_id
           where h.user_id = ${demo} and h.name = 'Hydratation' order by l.log_date desc limit 1`),
    );
  const mood = () =>
    sql(
      `select mood from daily_checkins where user_id = ${demo} order by checkin_date desc limit 1`,
    );
  const ticked = (table: "tasks" | "shopping_items", name: string) =>
    table === "tasks"
      ? sql(
          `select completed_at is not null from tasks where user_id = ${demo} and title = '${name}'`,
        )
      : sql(`select checked_at is not null from shopping_items
             where user_id = ${demo} and label = '${name}'`);
  const before = { glasses: glasses(), mood: mood() };
  const water = page.getByRole("button", { name: /^Hydratation/ });

  await test.step("la journée et les courses se lisent sans connexion", async () => {
    sql(`insert into shopping_items (id, user_id, label, aisle)
         values (gen_random_uuid(), ${demo}, 'Tomates cerises', 'fruits_legumes')`);
    await page.goto("/maison/courses");
    await expect(page.getByRole("checkbox", { name: "Tomates cerises" })).toBeVisible();
    await expect.poll(copies).toEqual(["bloom-copy-1:/", "bloom-copy-1:/maison/courses"]);
    // Elles se refont deux secondes après le dernier geste : ici, le choix du thème.
    const saved = () =>
      page.evaluate(async () => {
        const pages = ["/", "/maison/courses"].map(async (path) => {
          const cache = await caches.open(`bloom-copy-1:${path}`);
          const html = await (await cache.match(path))?.text();
          const theme = html?.match(/data-theme="([^"]+)"/)?.[1];
          return path === "/" ? theme : `${theme} ${html?.includes("Tomates cerises")}`;
        });
        return Promise.all(pages);
      });
    await expect.poll(saved, { timeout: 15_000 }).toEqual(["clair-de-lune", "clair-de-lune true"]);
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

    // Noter sans réseau : tout de suite à l'écran, et toujours là en rouvrant.
    await water.click();
    await page.getByRole("radio", { name: "Pluie" }).click();
    await page.getByRole("checkbox", { name: "Finir le dossier" }).click();
    for (const reopened of [false, true]) {
      if (reopened) await page.goto("/");
      await expect(water).toContainText(`${before.glasses + 1}/8`);
      await expect(page.getByRole("radio", { name: "Pluie" })).toBeChecked();
      await expect(page.getByRole("checkbox", { name: "Finir le dossier" })).toBeChecked();
      await expect(page.getByText(/^3 gestes gardés/)).toBeVisible();
      // Le planning du jour n'est sur l'accueil que sur ordinateur.
      await expect(
        page.getByRole("listitem").filter({ hasText: /Modifier : Finir le dossier.*accomplie/ }),
      ).toHaveCount(isMobile ? 0 : 1);
    }
    await expectAccessible(page);
    await screenshot(page, "hors-connexion-gestes");
    expect(glasses()).toBe(before.glasses);

    await page.goto("/maison/courses");
    await expect(page.getByText(/^Hors connexion · /)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Maison" })).toBeVisible();
    await expect(page.getByText("1 article à prendre")).toBeVisible();
    await page.getByRole("checkbox", { name: "Tomates cerises" }).click();
    await expect(page.getByText("Tout est pris")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Tomates cerises" })).toBeChecked();
    await expect(page.getByText(/^4 gestes gardés/)).toBeVisible();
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
    // Chaque geste est parti, une seule fois.
    await expect.poll(() => ticked("shopping_items", "Tomates cerises")).toBe("t");
    expect(ticked("tasks", "Finir le dossier")).toBe("t");
    expect(mood()).toBe("pluie");
    expect(glasses()).toBe(before.glasses + 1);
    await expect(water).toContainText(`${before.glasses + 1}/8`);
    await expect(page.getByText(/gestes? gardé/)).toHaveCount(0);
  });

  await test.step("une réponse perdue ne fait pas compter le verre deux fois", async () => {
    let lost = false;
    await context.route("**/*", async (route) => {
      const request = route.request();
      if (lost || request.method() !== "POST" || !request.headers()["next-action"]) {
        return route.fallback();
      }
      lost = true;
      // Le serveur enregistre, mais l'app n'en sait rien.
      await route.fetch();
      await route.abort();
    });
    await water.click();
    await expect(page.getByText("Connexion difficile")).toBeVisible();
    await screenshot(page, "connexion-difficile");
    expect(lost).toBe(true);
    await expect(page.getByText("Connexion difficile")).toHaveCount(0, { timeout: 15_000 });
    await expect(water).toContainText(`${before.glasses + 2}/8`);
    expect(glasses()).toBe(before.glasses + 2);
    await context.unrouteAll();

    sql(`
      delete from shopping_items where user_id = ${demo} and label = 'Tomates cerises';
      update tasks set completed_at = null where user_id = ${demo} and title = 'Finir le dossier';
      update habit_logs l set value = ${before.glasses} from habits h
        where h.id = l.habit_id and h.user_id = ${demo} and h.name = 'Hydratation'
          and l.log_date = (select max(log_date) from habit_logs where habit_id = h.id);
      update daily_checkins set mood = '${before.mood}' where user_id = ${demo}
        and checkin_date = (select max(checkin_date) from daily_checkins where user_id = ${demo});
    `);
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

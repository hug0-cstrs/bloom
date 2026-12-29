import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  createTestAccount,
  expectAccessible,
  pickPhotos,
  screenshot,
  setDeviceTheme,
  signInAs,
  sql,
  THEMES,
  type ThemeId,
  waitForToast,
} from "./helpers";

// Des centaines de pages par parcours : leur déroulé pèserait trop lourd.
test.use({ trace: "off" });

/**
 * Audit d'accessibilité de la V1 (M7.1) : chaque écran, dans les trois thèmes, aux
 * deux tailles. axe, rien qui dépasse, titre de page, puis une capture gardée par la
 * CI. Compte jetable : la première connexion crée ses routines et habitudes de départ.
 */
const PASSWORD = "Audit-local-2026";

/** Contenu du jour pour que les écrans ne soient pas vides. */
function addToday(id: string) {
  sql(`
    insert into public.tasks (user_id, title, due_date, due_time, is_priority)
      values ('${id}', 'Appeler la fleuriste', (now() at time zone 'Europe/Paris')::date, '10:30', true);
    insert into public.daily_checkins (user_id, checkin_date, mood, energy, sleep_minutes)
      values ('${id}', (now() at time zone 'Europe/Paris')::date, 'soleil', 4, 450);
    insert into public.reminders (user_id, title, time_of_day, source_type, source_id)
      select '${id}', name, '07:30', 'routine', id from public.routines
      where user_id = '${id}' order by position limit 1;
    insert into public.journal_entries (user_id, entry_date, entry_type, title, content, answers, is_favorite, keywords)
      values
        ('${id}', (now() at time zone 'Europe/Paris')::date, 'gratitude', 'Un matin tranquille', '',
          array['Le thé devant la fenêtre', 'Un message de ma sœur', ''], true, array['matin', 'famille']),
        ('${id}', (now() at time zone 'Europe/Paris')::date, 'humeur', null, 'Une journée toute douce.', '{}', false, array['matin']),
        ('${id}', (now() at time zone 'Europe/Paris')::date - 1, 'reve', 'La bibliothèque du lac',
          'Une bibliothèque suspendue au-dessus d''un lac, où chaque livre ouvert éclairait l''eau.', '{}', false, array['bibliothèque', 'eau']);
  `);
}

/**
 * Le jardin de la semaine : tout est tenu sauf le mardi et, aujourd'hui, la méditation. Le
 * dernier geste, fait à l'écran, ouvre la fleur du jour.
 */
async function growGarden(page: Page, id: string) {
  sql(`
    insert into public.habit_logs (user_id, habit_id, log_date, value)
      select h.user_id, h.id, d.day, h.target_per_day
      from public.habits h,
        (select (now() at time zone 'Europe/Paris')::date as today) t,
        lateral (select t.today - i as day from generate_series(0, extract(isodow from t.today)::int - 1) i) d
      where h.user_id = '${id}'
        and (cardinality(h.days_of_week) = 0 or extract(isodow from d.day)::smallint = any (h.days_of_week))
        and (extract(isodow from d.day) <> 2 or d.day = t.today)
        and not (d.day = t.today and h.name = 'Méditation');
  `);
  await page.goto("/");
  await page.getByRole("button", { name: /^Méditation 0\/1/ }).click();
  await waitForToast(page, "La fleur du jour est éclose 🌸");
  await page.getByRole("link", { name: /^Mon jardin Bloom/ }).click();
  await expect(page).toHaveURL("/jardin");
  const flowers = page.getByRole("list", { name: "Les fleurs de la semaine" });
  await expect(flowers.getByRole("listitem")).toHaveCount(7);
  await expect(flowers.getByText(/aujourd'hui, fleur éclose$/)).toBeAttached();
  await expect(page.getByText("La fleur du jour est éclose.")).toBeVisible();
  for (const theme of THEMES) {
    await setDeviceTheme(page, id, theme);
    await settle(page, "/jardin");
    await expectAccessible(page);
    await screenshot(page, `jardin-${theme}`);
    if (theme === "clair-de-lune") {
      await settle(page, "/");
      await page.getByRole("link", { name: /^Mon jardin Bloom/ }).scrollIntoViewIfNeeded();
      await screenshot(page, "jardin-carte");
    }
  }
}

/**
 * Le bilan de la semaine, avec une météo par jour. L'image est dessinée par l'app dans chaque
 * thème, puis gardée avec les captures.
 */
/** Marque-page et note du grimoire : gardés, puis retrouvés à l'accueil. */
async function markGrimoire(page: Page) {
  await page.goto("/grimoire/pierres-cristaux/amethyste");
  const bookmark = page.getByRole("button", { name: "Marque-page : Améthyste" });
  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  const note = page.getByRole("textbox", { name: "Ma note : Améthyste" });
  await note.fill("Trouvée à Collioure, un matin de pluie.");
  await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();
  await expectAccessible(page);
  await note.evaluate((field) => field.scrollIntoView({ block: "center", behavior: "instant" }));
  await screenshot(page, "grimoire-note");

  await page.reload();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await expect(note).toHaveValue("Trouvée à Collioure, un matin de pluie.");

  await page.goto("/grimoire");
  const notes = page.getByRole("region", { name: "Mes notes" });
  await expect(notes.getByText("Trouvée à Collioure")).toBeVisible();
  const favorites = page.getByRole("region", { name: "Mes marque-pages" });
  await expect(favorites.getByRole("link", { name: "Améthyste" })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("grimoire-mes-pages.png"), fullPage: true });

  // Retiré depuis la fiche, il quitte aussi l'accueil. Une note vidée disparaît.
  await favorites.getByRole("link", { name: "Améthyste" }).click();
  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await note.fill("");
  await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Pierres et cristaux" }).click();
  await page.getByRole("link", { name: "Grimoire", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Grimoire" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Journal spirituel" })).toBeVisible();
  await expect(favorites).toHaveCount(0);
  await expect(notes).toHaveCount(0);
}

async function readReview(page: Page, id: string) {
  sql(`
    insert into public.daily_checkins (user_id, checkin_date, mood, energy, sleep_minutes)
      select '${id}', t.today - i, (array['eclaircie', 'pluie', 'eclaircie', 'orage', 'arc_en_ciel', 'nuageux'])[i], 3, 420 + i * 10
      from (select (now() at time zone 'Europe/Paris')::date as today) t,
        lateral generate_series(1, extract(isodow from t.today)::int - 1) i
      on conflict do nothing;
  `);
  // L'écran n'en dit rien : la cause d'un dessin raté se lit dans le journal de la CI.
  page.on("console", (message) => {
    if (message.text().startsWith("[Bloom]")) console.log(message.text());
  });
  await page.goto("/jardin");
  await page.getByRole("link", { name: "Voir mon bilan de la semaine" }).click();
  await expect(page).toHaveURL("/bilan");
  await expect(page.getByRole("link", { name: /Un matin tranquille/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Semaine suivante" })).toHaveCount(0);
  for (const theme of THEMES) {
    await setDeviceTheme(page, id, theme);
    await settle(page, "/bilan");
    await expectAccessible(page);
    await page.screenshot({ path: test.info().outputPath(`bilan-${theme}.png`), fullPage: true });

    // Sans feuille de partage, le lien enregistre le fichier.
    await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
    const image = page.getByRole("dialog").getByRole("img", { name: /^Semaine du / });
    await expect(async () => {
      if (!(await image.isVisible())) {
        await page.getByRole("button", { name: "Garder en image" }).click({ timeout: 1000 });
      }
      await expect(image).toBeVisible({ timeout: 5000 });
    }).toPass({ timeout: 30_000 });
    const size = () =>
      image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
    await expect.poll(size).toEqual([1080, 1350]);
    await expectAccessible(page);
    await screenshot(page, `bilan-apercu-${theme}`);
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 15_000 }),
      page.getByRole("link", { name: "Enregistrer l'image" }).click({ timeout: 15_000 }),
    ]);
    expect(download.suggestedFilename()).toMatch(/^bloom-semaine-\d{4}-\d{2}-\d{2}\.jpg$/);
    await download.saveAs(test.info().outputPath(`bilan-image-${theme}.jpg`));
  }
  // Une semaine d'avant le compte : rien n'est reproché.
  await page.goto("/bilan?semaine=2026-01-05");
  await expect(page.getByText("Une page encore blanche")).toBeVisible();
  await expect(page.getByRole("button", { name: "Garder en image" })).toHaveCount(0);
  await expectAccessible(page);
  await screenshot(page, "bilan-vide");
}

/**
 * Le Sunday Reset, proposé aujourd'hui quel que soit le jour de la CI : bilan, semaine à venir,
 * intentions. Un thème par étape guidée, décalé entre les deux tailles.
 */
async function playSundayReset(page: Page, id: string, offset: number) {
  const routine = sql(`
    update public.routines set days_of_week = '{}'
      where user_id = '${id}' and moment = 'sunday_reset' returning id;
  `).split("\n")[0]!;
  const step = page.getByRole("heading", { level: 2 });
  const url = `/routines/${routine}/lecture`;
  /** Rouvre l'étape dans un autre thème, une fois la progression enregistrée. */
  async function look(index: number, title: string) {
    await expect(step).toHaveText(title);
    await expect
      .poll(() =>
        sql(
          `select coalesce(max(steps_done), 0) from public.routine_completions where routine_id = '${routine}';`,
        ),
      )
      .toBe(String(index));
    const theme = THEMES[(index + offset) % THEMES.length]!;
    await setDeviceTheme(page, id, theme);
    await settle(page, url);
    await expect(step).toHaveText(title);
    await expectAccessible(page);
    await page.screenshot({
      path: test.info().outputPath(`reset-${index + 1}-${theme}.png`),
      fullPage: true,
    });
  }
  const next = () => page.getByRole("button", { name: "Terminé" }).click();

  await settle(page, "/");
  const card = page.getByRole("link", { name: /^Sunday Reset/ });
  await card.scrollIntoViewIfNeeded();
  await screenshot(page, "reset-carte");
  await card.click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("link", { name: "Lire le bilan complet" })).toBeVisible();
  await look(0, "Bilan de la semaine");
  for (const title of ["Changer les draps", "Ménage express"]) {
    await next();
    await expect(step).toHaveText(title);
  }
  await screenshot(page, "reset-menage-vide");
  for (const title of ["Passer l'aspirateur", "Laver les vitres"]) {
    await page.getByRole("button", { name: new RegExp(`^${title}`) }).click();
    await expect(page.getByRole("checkbox", { name: title })).toBeEnabled();
  }
  await page.getByRole("checkbox", { name: "Passer l'aspirateur" }).click();
  await expect(page.getByText("Fait aujourd'hui")).toBeVisible();
  // La coche s'affiche avant d'être enregistrée.
  await expect
    .poll(() =>
      sql(
        `select count(*) from public.chores where user_id = '${id}' and last_done_on is not null;`,
      ),
    )
    .toBe("1");
  await look(2, "Ménage express");
  await expect(page.getByRole("checkbox", { name: "Passer l'aspirateur" })).toBeChecked();
  await next();
  await expect(step).toHaveText("Préparer les repas");
  await page
    .getByRole("button", { name: /^Midi\s*Ajouter/ })
    .last()
    .click();
  await page.getByRole("dialog").getByLabel("Au menu").fill("Brunch du dimanche");
  await page.getByRole("dialog").getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Brunch du dimanche")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await look(3, "Préparer les repas");
  await next();
  await expect(step).toHaveText("Planifier la semaine");
  await page
    .getByRole("button", { name: /^Ajouter une tâche, / })
    .last()
    .click();
  await page.getByRole("dialog").getByLabel("Titre").fill("Marché aux fleurs");
  await page.getByRole("dialog").getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByRole("listitem").getByText("Marché aux fleurs")).toBeVisible();
  // Pendant sa fermeture, le titre de la feuille s'ajoute à celui de l'étape.
  await expect(page.getByRole("dialog")).toBeHidden();
  await look(4, "Planifier la semaine");
  await next();
  await expect(step).toHaveText("Intentions");
  const intentions = page.getByRole("textbox", { name: "Tes intentions pour la semaine" });
  await intentions.fill("Marcher chaque matin, même dix minutes.");
  await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();
  await look(5, "Intentions");
  await expect(intentions).toHaveValue("Marcher chaque matin, même dix minutes.");
  await next();
  await expect(step).toHaveText("Routine accomplie");
  await page.goto("/journal");
  await expect(page.getByRole("link", { name: /Mes intentions de la semaine/ })).toHaveCount(1);
}

/** Illustrations de Bloom posées comme photos sur la page de gratitude. */
async function addPhotos(page: Page, id: string) {
  const entry = sql(
    `select id from public.journal_entries where user_id = '${id}' and entry_type = 'gratitude';`,
  );
  await page.goto(`/journal/${entry}`);
  const keyword = page.getByRole("textbox", { name: "Ajouter un mot-clé" });
  const known = page.getByRole("list", { name: "Mots-clés déjà utilisés" });
  await expect(async () => {
    await keyword.blur();
    await keyword.focus();
    await expect(known).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expectAccessible(page);
  await expect(keyword).toBeInViewport({ ratio: 1 });
  await screenshot(page, "journal-mots-cles");
  await pickPhotos(
    page,
    ["connexion-ciel", "grimoire-livre", "inspiration-coiffeuse", "amethyste"].map(
      (name) => `public/illustrations/${name}.webp`,
    ),
  );
  const last = page.getByRole("button", { name: "Agrandir la photo 4" });
  await expect(last).toBeVisible({ timeout: 20_000 });
  // L'appareil photo n'est proposé qu'au tactile.
  await expect(page.getByRole("button", { name: "Prendre une photo" })).toBeVisible({
    visible: await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
  });
  await last.scrollIntoViewIfNeeded();
  await screenshot(page, "journal-photos-grille");

  await last.click();
  const viewer = page.getByRole("dialog");
  await expect(viewer.getByText("Photo 4 sur 4")).toBeVisible();
  await viewer.getByRole("button", { name: "Photo précédente" }).click();
  await expect(viewer.getByText("Photo 3 sur 4")).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "journal-photos-grand");

  await page.goto("/journal");
  const strip = page.getByText("4 photos", { exact: true }).locator("..");
  await strip.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      strip
        .locator("img")
        .evaluateAll((all) => all.every((img) => (img as HTMLImageElement).naturalWidth > 0)),
    )
    .toBe(true);
  await screenshot(page, "journal-photos-liste");
}

/** Une première image, la grille, l'image en grand, puis une suppression annulée. */
async function addInspirations(page: Page) {
  await page.goto("/inspiration");
  await expect(page.getByRole("heading", { name: "Tes images à rêver" })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "inspiration-vide");
  await pickPhotos(
    page,
    [
      "inspiration-tasse",
      "routine-matin",
      "amethyste",
      "inspiration-coiffeuse",
      "connexion-ciel",
      "grimoire-livre",
    ].map((name) => `public/illustrations/${name}.webp`),
    "Ajouter des images",
  );
  const open = page.getByRole("button", { name: /^Agrandir l'image/ });
  await expect(open).toHaveCount(6, { timeout: 20_000 });
  await expect(page.getByText("6 inspirations", { exact: true })).toBeVisible();
  await page.reload();
  await expect
    .poll(() =>
      page
        .locator("li img:visible")
        .evaluateAll(
          (all) => all.filter((img) => (img as HTMLImageElement).naturalWidth > 0).length,
        ),
    )
    .toBeGreaterThanOrEqual(4);
  await screenshot(page, "inspiration-grille");

  await page.getByRole("button", { name: "Agrandir l'image 2" }).click();
  const viewer = page.getByRole("dialog");
  await expect(viewer.getByText("Image 2 sur 6")).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "inspiration-grand");
  await viewer.getByRole("button", { name: "Actions sur cette image" }).click();
  const sheet = page.getByRole("dialog", { name: "Ton image" });
  await expect(
    sheet
      .getByRole("link", { name: "Télécharger l'image" })
      .or(sheet.getByRole("link", { name: "Partager" })),
  ).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "inspiration-actions");
  await sheet.getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(open).toHaveCount(5);
  await expectAccessible(page);
  await screenshot(page, "inspiration-supprimee");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(open).toHaveCount(6);

  // Des citations, un favori et un rangement : la grille de l'audit les montre.
  for (const [quote, author] of [
    ["Cultive le calme comme un jardin secret.", ""],
    ["Fleuris là où la vie te pose.", "Un carnet retrouvé"],
  ]) {
    await page.getByRole("button", { name: "Écrire une citation" }).click();
    await page.getByRole("textbox", { name: "Citation", exact: true }).fill(quote!);
    await page.getByLabel("De qui ? (facultatif)").fill(author!);
    if (author) {
      await expectAccessible(page);
      await screenshot(page, "inspiration-ecrire");
    }
    await page.getByRole("button", { name: "Ajouter la citation" }).click();
    await expect(page.getByRole("button", { name: quote! })).toBeVisible();
    await waitForToast(page, "Citation ajoutée.");
  }

  const image = page.getByRole("button", { name: "Agrandir l'image 1" });
  await image.click({ button: "right" });
  await sheet.getByRole("button", { name: "Ajouter aux favoris" }).click();
  await expect(page.getByRole("button", { name: "Agrandir l'image 1, favorite" })).toBeVisible();
  await waitForToast(page, "Ajoutée à tes favoris.");
  await image.click({ button: "right" });
  await sheet.getByRole("button", { name: "Ranger dans un univers" }).click();
  await page.getByRole("checkbox", { name: "Clean Girl" }).click();
  await expectAccessible(page);
  await screenshot(page, "inspiration-ranger");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await waitForToast(page, "C'est rangé.");
  await page.getByRole("group", { name: "Filtrer par univers" }).getByText("Clean Girl").click();
  await expect(open).toHaveCount(1);
  await page.getByRole("tab", { name: "Citations" }).click();
  await expect(page.getByRole("button", { name: /calme/ })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "inspiration-citations");
  await page.getByRole("tab", { name: "Favoris" }).click();
  await expect(open).toHaveCount(1);
  await expectAccessible(page);

  // La couverture d'un univers, puis sa page et son mur.
  await image.click({ button: "right" });
  await sheet.getByRole("button", { name: "Mettre en couverture" }).click();
  await page.getByRole("checkbox", { name: "Clean Girl" }).click();
  await screenshot(page, "inspiration-couverture");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await waitForToast(page, "Couverture enregistrée.");
  await page.goto("/univers");
  await expect(page.getByText(/· 1\sinspiration$/)).toBeVisible();
  await page.getByRole("link", { name: "Clean Girl" }).click();
  await expect(page.getByRole("heading", { name: "Mes inspirations" })).toBeVisible();
  await expect(open).toHaveCount(1);
  await page.getByRole("button", { name: "Modifier l'univers" }).click();
  await expect(page.getByRole("button", { name: "Ton image" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expectAccessible(page);
  await screenshot(page, "univers-modifier-couverture");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Tout voir : Mes inspirations" }).click();
  await expect(page).toHaveURL(/\/inspiration\?univers=/);
  await expect(page.getByText(/^Ce que tu ajoutes ici rejoint/)).toBeVisible();
  await pickPhotos(page, "public/illustrations/routine-skincare.webp", "Ajouter des images");
  await expect(open).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByText("9 inspirations", { exact: true })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "inspiration-univers");
}

/** Note une séance avec un exercice, puis reprend l'exercice dans une seconde. */
async function addWorkouts(page: Page) {
  await page.goto("/suivi");
  await page.getByRole("region", { name: "Sport" }).getByRole("link").click();
  await expect(page).toHaveURL("/suivi/seances");
  await expect(page.getByRole("heading", { name: "Ta première séance t'attend" })).toBeVisible();
  await screenshot(page, "seances-vide");

  const add = page.getByRole("button", { name: "Noter une séance" });
  const sheet = page.getByRole("dialog");
  await add.click();
  await sheet.getByRole("button", { name: "Jambes" }).click();
  await sheet.getByLabel("Durée (min)").fill("45");
  await sheet.getByRole("button", { name: "Juste bien" }).click();
  await sheet.getByRole("button", { name: "Ajouter un exercice" }).click();
  await sheet.getByRole("combobox", { name: "Exercice 1", exact: true }).fill("Squat");
  await sheet.getByLabel("Séries").fill("3");
  await sheet.getByLabel("Répétitions").fill("10");
  await sheet.getByLabel("Charge (kg)").fill("42,5");
  await expectAccessible(page);
  await screenshot(page, "seance-feuille");
  await sheet.getByRole("button", { name: "Noter la séance" }).click();
  await waitForToast(page, "Séance notée.");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText(/^3\s×\s10 à 42,5\skg$/)).toBeVisible();

  await add.click();
  await sheet.getByRole("button", { name: "Corps entier" }).click();
  await sheet.getByRole("button", { name: "Ajouter un exercice" }).click();
  await sheet.getByRole("combobox", { name: "Exercice 1", exact: true }).fill("squat");
  await expect(sheet.getByText(/^Dernière fois, le /)).toBeVisible();
  await screenshot(page, "seance-derniere-fois");
  await sheet.getByRole("button", { name: "Reprendre" }).click();
  await expect(sheet.getByLabel("Charge (kg)")).toHaveValue("42,5");
  await sheet.getByRole("button", { name: "Noter la séance" }).click();
  await expect(sheet).toHaveCount(0);

  const second = page.getByRole("button", { name: "Corps entier" });
  await second.click();
  await sheet.getByRole("button", { name: "Supprimer la séance" }).click();
  await expect(second).toHaveCount(0);
  await screenshot(page, "seance-supprimee");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(second).toBeVisible();

  // La séance a coché l'habitude Sport du jour.
  await page.goto("/suivi?vue=jour");
  await expect(page.getByRole("region", { name: "Sport" })).toContainText("Séance faite");
  await screenshot(page, "suivi-sport-jour");
}

/** Une recette, posée dans la semaine, puis un repas libre retiré et rendu. */
async function addMeals(page: Page) {
  const sheet = page.getByRole("dialog");
  await page.goto("/maison");
  await screenshot(page, "repas-vide");
  await page.getByRole("link", { name: "Mes recettes" }).click();
  await expect(page.getByRole("heading", { name: "Ton carnet de cuisine est vide" })).toBeVisible();
  await screenshot(page, "recettes-vide");

  await page.getByRole("button", { name: "Ajouter une recette" }).click();
  await sheet.getByLabel("Nom").fill("Pâtes au citron");
  await sheet.getByLabel("Ingrédients").fill("300 g de pâtes\n2 citrons\n1 petit pot de crème");
  await sheet
    .getByLabel("Préparation")
    .fill("Cuis les pâtes.\nMélange la crème et le zeste.\nAjoute le jus au dernier moment.");
  await expectAccessible(page);
  await screenshot(page, "recette-feuille");
  await sheet.getByRole("button", { name: "Ajouter la recette" }).click();
  await waitForToast(page, "Recette ajoutée.");
  const star = page.getByRole("button", { name: "Recette favorite : Pâtes au citron" });
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Pâtes au citron" }).click();
  await expect(page.getByRole("listitem").getByText("2 citrons")).toBeVisible();

  await page.goto("/maison");
  const midi = page.getByRole("button", { name: /^Midi\s*Ajouter/ }).first();
  await midi.click();
  await expect(sheet.getByRole("button", { name: "Pâtes au citron" })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, "repas-feuille");
  await sheet.getByRole("button", { name: "Pâtes au citron" }).click();
  await sheet.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("link", { name: "Voir la recette : Pâtes au citron" })).toBeVisible();
  await expect(sheet).toHaveCount(0);

  await page
    .getByRole("button", { name: /^Soir\s*Ajouter/ })
    .first()
    .click();
  await sheet.getByLabel("Au menu").fill("Soupe et tartines");
  await sheet.getByRole("button", { name: "Enregistrer" }).click();
  const soup = page.getByRole("button", { name: /^Soir\s*Soupe et tartines/ });
  await soup.click();
  await sheet.getByRole("button", { name: "Retirer ce repas" }).click();
  await expect(soup).toHaveCount(0);
  await screenshot(page, "repas-retire");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(soup).toBeVisible();
}

/** Les ingrédients de la semaine vont dans la liste, puis quelques articles écrits à la main. */
async function addShopping(page: Page) {
  const sheet = page.getByRole("dialog");
  await page.goto("/maison");
  await page
    .getByRole("navigation", { name: "Maison" })
    .getByRole("link", { name: "Courses" })
    .click();
  await expect(page).toHaveURL("/maison/courses");
  await expect(page.getByRole("heading", { name: "Rien à acheter" })).toBeVisible();
  await screenshot(page, "courses-vide");

  const field = page.getByLabel("Ajouter un article");
  for (const label of ["Citrons", "Jus de pomme", "Papier toilette", "Cadeau pour Zoé"]) {
    await field.fill(label);
    await field.press("Enter");
    await expect(page.getByRole("checkbox", { name: label })).toBeEnabled();
  }
  await expect(page.getByRole("region", { name: "Boissons" })).toContainText("Jus de pomme");

  await page.goto("/maison");
  await page.getByRole("button", { name: "Ajouter aux courses" }).click();
  await expect(sheet.getByRole("checkbox", { name: /^2 citrons/ })).not.toBeChecked();
  await expect(sheet.getByRole("checkbox", { name: "300 g de pâtes" })).toBeChecked();
  await expectAccessible(page);
  await screenshot(page, "courses-ingredients");
  await sheet.getByRole("button", { name: "Ajouter 2 articles" }).click();
  await waitForToast(page, "2 articles ajoutés.");

  await page.goto("/maison/courses");
  await page.getByRole("button", { name: "Modifier : Cadeau pour Zoé" }).click();
  await expectAccessible(page);
  await screenshot(page, "courses-feuille");
  await sheet.getByRole("button", { name: "Entretien" }).click();
  await sheet.getByRole("button", { name: "Enregistrer" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Entretien" })).toContainText("Cadeau pour Zoé");

  const juice = page.getByRole("checkbox", { name: "Jus de pomme" });
  await juice.click();
  await page.getByRole("button", { name: "Retirer l'article coché" }).click();
  await expect(juice).toHaveCount(0);
  await screenshot(page, "courses-retire");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(juice).toBeChecked();
}

/** Le ménage noté pendant le Sunday Reset se retrouve dans « Maison », et se complète. */
async function addChores(page: Page) {
  const sheet = page.getByRole("dialog");
  const now = page.getByRole("region", { name: "C'est le moment" });
  await page.goto("/maison");
  await page
    .getByRole("navigation", { name: "Maison" })
    .getByRole("link", { name: "Ménage" })
    .click();
  await expect(page).toHaveURL("/maison/menage");
  await expect(now.getByRole("checkbox", { name: "Passer l'aspirateur" })).toBeChecked();

  await page.getByRole("button", { name: "Ajouter une tâche" }).click();
  await sheet.getByLabel("Tâche").fill("Nettoyer le balcon");
  await sheet.getByRole("button", { name: "Chaque mois" }).click();
  await expectAccessible(page);
  await screenshot(page, "menage-feuille");
  await sheet.getByRole("button", { name: "Ajouter la tâche" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(now.getByRole("checkbox", { name: "Nettoyer le balcon" })).toBeEnabled();

  await page.getByRole("button", { name: "Modifier : Laver les vitres" }).click();
  await sheet.getByRole("button", { name: "Supprimer la tâche" }).click();
  await expect(page.getByRole("checkbox", { name: "Laver les vitres" })).toHaveCount(0);
  await screenshot(page, "menage-supprime");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(now.getByRole("checkbox", { name: "Laver les vitres" })).toBeVisible();
}

function appPages(id: string): string[] {
  const routine = sql(
    `select id from public.routines where user_id = '${id}' order by position limit 1;`,
  );
  const habit = sql(
    `select id from public.habits where user_id = '${id}' order by position limit 1;`,
  );
  const entry = sql(
    `select id from public.journal_entries where user_id = '${id}' and entry_type = 'gratitude';`,
  );
  // Clean Girl, avec toutes les habitudes : celles du jour et celles au repos.
  sql(`
    insert into public.universe_items (user_id, universe_id, habit_id)
      select h.user_id, u.id, h.id from public.habits h
      join public.universes u on u.user_id = h.user_id and u.position = 0
      where h.user_id = '${id}'
      on conflict do nothing;
  `);
  const recipe = sql(`select id from public.recipes where user_id = '${id}' limit 1;`);
  const universe = sql(`select id from public.universes where user_id = '${id}' and position = 0;`);
  return [
    "/",
    "/planning",
    "/jardin",
    "/bilan",
    "/routines",
    "/routines/nouvelle",
    `/routines/${routine}`,
    `/routines/${routine}/lecture`,
    "/suivi",
    "/suivi/seances",
    "/maison",
    "/maison/courses",
    "/maison/menage",
    "/maison/recettes",
    `/maison/recettes/${recipe}`,
    "/suivi/habitudes/nouvelle",
    `/suivi/habitudes/${habit}`,
    "/profil",
    "/profil/rappels",
    "/journal",
    `/journal/${entry}`,
    `/journal/${randomUUID()}?type=humeur`,
    "/univers",
    `/univers/${universe}`,
    "/inspiration",
    "/grimoire",
    "/grimoire/lune",
    "/grimoire/rituels",
    "/grimoire/rituels/pleine-lune",
    "/grimoire/rituels/pleine-lune/lecture",
    "/grimoire/pierres-cristaux",
    "/grimoire/pierres-cristaux/amethyste",
    "/grimoire/pierres-cristaux/labradorite",
    "/grimoire/plantes",
    "/grimoire/plantes/millepertuis",
    "/grimoire/nature-saisons",
    "/grimoire/nature-saisons/samhain",
    "/grimoire/magie-folklore",
    "/grimoire/magie-folklore/melusine",
    "/grimoire/astrologie",
    "/grimoire/tarot",
    "/grimoire/tarot/lune",
  ];
}

const PUBLIC_PAGES = [
  "/connexion",
  "/inscription",
  "/mot-de-passe",
  "/confidentialite",
  "/au-revoir",
  "/offline",
];

/** Nom de capture lisible : `/routines/<id>/lecture` devient `routines-page-lecture`. */
function shotName(path: string): string {
  return (
    path
      .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "page")
      .replace(/\?\w+=/, "-")
      .replace(/\/+/g, "-")
      .replace(/^-|-$/g, "") || "aujourdhui"
  );
}

/**
 * Attend la fin du rendu en flux : titre affiché, plus de squelette, polices chargées.
 * Pas d'attente de silence réseau : elle coûtait au moins une demi-seconde par page.
 */
async function settle(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/**
 * Sur une PR, chaque page dans un seul thème, en rotation (décalée entre les deux
 * tailles) : les trois thèmes restent couverts. Matrice complète chaque semaine et à
 * la demande (`A11Y_FULL=1`, voir `ci.yml`).
 */
const FULL = process.env.A11Y_FULL === "1";

function matrix(paths: string[], offset: number): [ThemeId, string][] {
  const pairs: [ThemeId, string][] = FULL
    ? THEMES.flatMap((theme) => paths.map((path): [ThemeId, string] => [theme, path]))
    : paths.map((path, index) => [THEMES[(index + offset) % THEMES.length], path]);
  // Regroupées par thème : un seul changement de thème par groupe.
  return pairs.sort(([a], [b]) => THEMES.indexOf(a) - THEMES.indexOf(b));
}

async function audit(page: Page, id: string, pairs: [ThemeId, string][], prefix = "") {
  let current: ThemeId | null = null;
  for (const [theme, path] of pairs) {
    if (theme !== current) {
      await setDeviceTheme(page, id, theme);
      current = theme;
    }
    await test.step(`${theme} ${path}`, async () => {
      await settle(page, path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expectAccessible(page);
      await screenshot(page, `${theme}-${prefix}${shotName(path)}`);
    });
  }
}

test("chaque écran, dans les trois thèmes", async ({ page }, testInfo) => {
  test.setTimeout((FULL ? 16 : 7) * 60_000);
  const offset = testInfo.project.name === "mobile" ? 0 : 1;
  const email = `audit-${testInfo.project.name}@bloom.local`;
  const id = createTestAccount(email, PASSWORD);

  try {
    await signInAs(page, "/profil", email, PASSWORD);
    addToday(id);
    await growGarden(page, id);
    await readReview(page, id);
    await playSundayReset(page, id, offset);
    await setDeviceTheme(page, id, offset === 0 ? "clair-de-lune" : "nuit-etoilee");
    await addPhotos(page, id);
    await addInspirations(page);
    await addWorkouts(page);
    await addMeals(page);
    await addShopping(page);
    await addChores(page);
    await markGrimoire(page);
    sql(`
      insert into public.grimoire_favorites (user_id, page) values
        ('${id}', 'pierres-cristaux/amethyste'), ('${id}', 'pierres-cristaux/pierre-de-lune');
      insert into public.grimoire_notes (user_id, page, content)
        values ('${id}', 'pierres-cristaux/amethyste', 'Trouvée à Collioure, un matin de pluie.');
      insert into public.chores (id, user_id, title, every, last_done_on)
      values (gen_random_uuid(), '${id}', 'Nettoyer le frigo', 'mois', current_date - 5);
    `);
    const pages = appPages(id);

    await audit(page, id, matrix(pages, offset));

    // Zoom à 200 % (WCAG 1.4.10) : 320 px de large, sans défilement horizontal.
    if (testInfo.project.name === "mobile") {
      await page.setViewportSize({ width: 320, height: 640 });
      await setDeviceTheme(page, id, "clair-de-lune");
      for (const path of pages) {
        await test.step(`320 px ${path}`, async () => {
          await settle(page, path);
          await expectAccessible(page);
        });
      }
      await page.setViewportSize({ width: 393, height: 852 });
    }

    // Sans session : les pages publiques.
    await page.context().clearCookies();
    await audit(page, id, matrix(PUBLIC_PAGES, offset), "public-");
  } finally {
    sql(`delete from auth.users where id = '${id}';`);
  }
});

test("le focus clavier reste visible", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Clavier physique : sur ordinateur.");
  const email = `focus-${testInfo.project.name}@bloom.local`;
  const id = createTestAccount(email, PASSWORD);

  try {
    await signInAs(page, "/profil", email, PASSWORD);
    for (const path of ["/", "/planning", "/profil", "/suivi", "/journal"]) {
      await settle(page, path);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        const focus = await page.evaluate(() => {
          const element = document.activeElement as HTMLElement | null;
          if (!element || element === document.body) return { visible: true, what: "body" };
          const style = getComputedStyle(element);
          const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
          const ring = style.boxShadow !== "none";
          return {
            visible: outline || ring,
            what: `${element.tagName.toLowerCase()} ${element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40)}`,
          };
        });
        expect(focus.visible, `${path} : focus invisible sur ${focus.what}`).toBe(true);
      }
    }
  } finally {
    sql(`delete from auth.users where id = '${id}';`);
  }
});

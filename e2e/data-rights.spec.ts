import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  createTestAccount,
  expectAccessible,
  form,
  pickPhotos,
  screenshot,
  signInAs,
  sql,
  THEMES,
  setDeviceTheme,
} from "./helpers";

/**
 * Export et suppression du compte (M6.2, D34), sur un compte jetable créé par SQL :
 * la démo n'est jamais supprimée. Un compte par taille d'écran.
 */
const PASSWORD = "Adieu-local-2026";
const DEVICE_KEY = "cle-appareil-a-ne-jamais-exporter";

/** Contenu propre à ce test : une page de journal et un appareil de notification. */
function addContent(id: string) {
  sql(`
    insert into public.journal_entries (user_id, entry_date, content)
      values ('${id}', '2026-12-20', 'Une page rien que pour moi');
    with w as (
      insert into public.workouts (id, user_id, workout_date, kind)
        values (gen_random_uuid(), '${id}', '2026-12-20', 'cardio') returning id, user_id
    )
    insert into public.workout_sets (user_id, workout_id, position, exercise)
      select user_id, id, 0, 'Course' from w;
    insert into public.recipes (id, user_id, title) values (gen_random_uuid(), '${id}', 'Soupe');
    insert into public.meal_plans (user_id, plan_date, slot, title)
      values ('${id}', '2026-12-20', 'soir', 'Soupe');
    insert into public.shopping_items (id, user_id, label, aisle)
      values (gen_random_uuid(), '${id}', 'Poireaux', 'fruits_legumes');
    insert into public.chores (id, user_id, title, every)
      values (gen_random_uuid(), '${id}', 'Vitres', 'mois');
    insert into public.grimoire_favorites (user_id, page)
      values ('${id}', 'pierres-cristaux/amethyste');
    insert into public.grimoire_notes (user_id, page, content)
      values ('${id}', 'pierres-cristaux/amethyste', 'Offerte par Zoé');
    insert into public.tarot_draws (user_id, draw_date, card)
      values ('${id}', '2026-12-20', 'tarot/lune');
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
      values ('${id}', 'https://push.example/${id}', '${DEVICE_KEY}', '${DEVICE_KEY}');
  `);
}

/** Lignes restantes du compte, toutes tables confondues. */
function rowsLeft(id: string): number {
  return Number(
    sql(`
      select (select count(*) from auth.users where id = '${id}')
        + (select count(*) from public.profiles where id = '${id}')
        + (select count(*) from public.journal_entries where user_id = '${id}')
        + (select count(*) from public.journal_photos where user_id = '${id}')
        + (select count(*) from public.inspirations where user_id = '${id}')
        + (select count(*) from storage.objects where name like '${id}/%')
        + (select count(*) from public.push_subscriptions where user_id = '${id}')
        + (select count(*) from public.workouts where user_id = '${id}')
        + (select count(*) from public.workout_sets where user_id = '${id}')
        + (select count(*) from public.recipes where user_id = '${id}')
        + (select count(*) from public.meal_plans where user_id = '${id}')
        + (select count(*) from public.shopping_items where user_id = '${id}')
        + (select count(*) from public.chores where user_id = '${id}')
        + (select count(*) from public.grimoire_favorites where user_id = '${id}')
        + (select count(*) from public.grimoire_notes where user_id = '${id}')
        + (select count(*) from public.tarot_draws where user_id = '${id}')
        + (select count(*) from public.habits where user_id = '${id}');
    `),
  );
}

/** L'app passe `minutes` en arrière-plan, puis revient. */
async function leaveFor(page: Page, minutes: number) {
  await page.evaluate((ms) => {
    const now = Date.now;
    const turn = (state: string) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    turn("hidden");
    Date.now = () => now() + ms;
    turn("visible");
  }, minutes * 60_000);
}

/** Un appareil qui reconnaît la personne sans rien demander, comme Face ID réussi. */
async function addFaceReader(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send("WebAuthn.enable");
  await session.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

const dialog = (page: Page) => page.getByRole("dialog");

/** Un fuseau où il est minuit passé : la nuit automatique se vérifie à toute heure. */
function midnightZone() {
  const hour = new Date().getUTCHours();
  return hour <= 12 ? `Etc/GMT+${hour}` : `Etc/GMT-${24 - hour}`;
}

async function automaticNight(page: Page, id: string) {
  sql(`update public.profiles set timezone = '${midnightZone()}' where id = '${id}';`);
  await page.goto("/profil");
  const html = page.locator("html");
  const toggle = dialog(page).getByRole("switch", { name: /Nuit automatique/ });
  await page.getByRole("button", { name: /^Thème/ }).click();
  await toggle.click();
  await expect(html).toHaveAttribute("data-theme", "nuit-etoilee");
  await dialog(page).getByText("Clair de lune", { exact: true }).click();
  await expect(
    dialog(page).getByText("C'est la nuit : Clair de lune revient à 6 h."),
  ).toBeVisible();
  await expect(html).toHaveAttribute("data-theme", "nuit-etoilee");
  await expectAccessible(page);
  await screenshot(page, "nuit-automatique");
  await expect
    .poll(() => sql(`select theme, auto_night from public.profiles where id = '${id}';`))
    .toBe("clair-de-lune|t");

  // Le serveur envoie déjà la page de nuit ; le jour, il enverrait le thème choisi.
  expect(await (await page.request.get("/profil")).text()).toContain('data-theme="nuit-etoilee"');
  await page.reload();
  await page.getByRole("button", { name: /^Thème/ }).click();
  await toggle.click();
  await expect(html).toHaveAttribute("data-theme", "clair-de-lune");
  await expectAccessible(page);
  await screenshot(page, "nuit-automatique-desactivee");
  await expect
    .poll(() => sql(`select auto_night from public.profiles where id = '${id}';`))
    .toBe("f");
  sql(`update public.profiles set timezone = 'Europe/Paris' where id = '${id}';`);
  await page.goto("/profil");
}

test("exporter ses données, verrouiller son journal puis supprimer son compte", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const email = `adieu-${testInfo.project.name}@bloom.local`;
  const id = createTestAccount(email, PASSWORD);
  addContent(id);

  try {
    await signInAs(page, "/profil", email, PASSWORD);

    // Une photo posée sur une page neuve, encore blanche : la page se crée avec elle.
    await page.goto(`/journal/${randomUUID()}`);
    await pickPhotos(page, "e2e/fixtures/photo-gps.jpg");
    await expect(page.getByRole("button", { name: "Agrandir la photo 1" })).toBeVisible();
    await page.goto("/inspiration");
    await pickPhotos(page, "e2e/fixtures/photo-gps.jpg", "Ajouter des images");
    await expect(page.getByRole("button", { name: "Agrandir l'image 1" })).toBeVisible();
    await page.goto("/profil");

    // Export : les données lisibles et les photos, sans les clés de l'appareil.
    await page.getByRole("button", { name: /Exporter mes données/ }).click();
    await dialog(page).getByRole("button", { name: "Préparer mon fichier" }).click();
    const save = dialog(page).getByRole("link", { name: "Enregistrer le fichier" });
    await expect(save).toBeVisible();
    await expectAccessible(page);
    const [download] = await Promise.all([page.waitForEvent("download"), save.click()]);
    expect(download.suggestedFilename()).toMatch(/^bloom-export-\d{4}-\d{2}-\d{2}\.zip$/);
    const archive = await download.path();
    const unzip = (...args: string[]) => execFileSync("unzip", args).toString();
    const [json, ...images] = unzip("-Z1", archive).trim().split("\n") as [string, ...string[]];
    unzip("-tq", archive); // Échoue si un fichier de l'archive est abîmé.
    const text = unzip("-p", archive, json);
    expect(text).not.toContain(DEVICE_KEY);
    expect(text).not.toContain("push.example");
    const data = JSON.parse(text);
    expect(data).toMatchObject({
      format: "bloom-export",
      account: { email },
      profile: { display_name: "Camille" },
    });
    expect(data.journalEntries.map((entry: { content: string }) => entry.content).sort()).toEqual([
      "",
      "Une page rien que pour moi",
    ]);
    expect(data.journalPhotos).toHaveLength(1);
    expect(data.workouts).toHaveLength(1);
    expect([data.recipes, data.mealPlans, data.shoppingItems, data.chores]).toEqual([
      [expect.objectContaining({ title: "Soupe" })],
      [expect.objectContaining({ slot: "soir", title: "Soupe" })],
      [expect.objectContaining({ label: "Poireaux" })],
      [expect.objectContaining({ title: "Vitres", every: "mois" })],
    ]);
    expect([data.grimoireFavorites, data.grimoireNotes]).toEqual([
      [expect.objectContaining({ page: "pierres-cristaux/amethyste" })],
      [expect.objectContaining({ content: "Offerte par Zoé" })],
    ]);
    expect(data.tarotDraws).toEqual([
      expect.objectContaining({ draw_date: "2026-12-20", card: "tarot/lune" }),
    ]);
    expect(data.workoutSets[0]).toMatchObject({ exercise: "Course", sets: 1 });
    expect(images).toEqual([
      `photos/${data.journalPhotos[0].id}.jpg`,
      `inspirations/${data.inspirations[0].id}.jpg`,
    ]);
    expect(data.notificationDevices).toHaveLength(1);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();

    // Verrou du journal (D44). Peu de mots de passe : Supabase limite les connexions par adresse.
    const secret = page.getByText("Une page rien que pour moi");
    const closed = page.getByRole("heading", { name: "Ton journal est fermé" });
    await addFaceReader(page);
    await page.getByRole("button", { name: /Verrou du journal/ }).click();
    await expectAccessible(page);
    await screenshot(page, "verrou-reglage");
    await dialog(page).getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
    await dialog(page).getByRole("button", { name: "Mettre le verrou" }).click();
    await expect(dialog(page).getByText(/^Ton journal est fermé/)).toBeVisible();
    // Cet appareil l'ouvrira aussi (D45).
    const add = dialog(page).getByRole("button", { name: "Ajouter cet appareil" });
    await expect(add).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "verrou-ajouter-appareil");
    await add.click();
    await expect(dialog(page).getByText(/^C'est prêt/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /Verrou du journal\s*Activé/ })).toBeVisible();
    await page.getByRole("button", { name: /Verrou du journal/ }).click();
    await expect(dialog(page).getByText("Ordinateur ou tablette · cet appareil")).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "verrou-appareils");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();

    // Fermé, le serveur n'envoie rien : ni texte, ni photo, ni export.
    const photoUrl = `/api/journal/photos/${data.journalPhotos[0].id}`;
    const pageUrl = `/journal/${data.journalEntries.find((e: { content: string }) => e.content).id}`;
    expect(await (await page.request.get("/journal")).text()).not.toContain("rien que pour moi");
    expect(await (await page.request.get(pageUrl)).text()).not.toContain("rien que pour moi");
    const review = "/bilan?semaine=2026-12-20";
    expect(await (await page.request.get(review)).text()).not.toContain("rien que pour moi");
    await page.goto(review);
    await expect(page.getByText("Ton journal est fermé. Ouvre-le")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("heading", { name: "Mes moments de la semaine" }).scrollIntoViewIfNeeded();
    await screenshot(page, "verrou-bilan");
    // Sunday Reset : des intentions s'écrivent journal fermé, mais ne se relisent pas.
    const reset = sql(
      `select id from public.routines where user_id = '${id}' and moment = 'sunday_reset';`,
    );
    sql(`
      insert into public.routine_completions (user_id, routine_id, completed_on, steps_done)
        values ('${id}', '${reset}', (now() at time zone 'Europe/Paris')::date, 5);
    `);
    await page.goto(`/routines/${reset}/lecture`);
    const intentions = page.getByRole("textbox", { name: "Tes intentions pour la semaine" });
    // Écrit avant l'hydratation, le texte ne serait pas vu : on réessaie.
    await expect(async () => {
      await intentions.fill("");
      await intentions.fill("Un vœu à moi");
      await expect(page.getByText("Enregistré", { exact: true })).toBeVisible({ timeout: 4000 });
    }).toPass({ timeout: 30_000 });
    await page.reload();
    await expect(page.getByRole("link", { name: "Ouvrir ma page" })).toBeVisible();
    await expect(intentions).toHaveCount(0);
    expect(await page.content()).not.toContain("Un vœu à moi");
    await expectAccessible(page);
    await screenshot(page, "verrou-intentions");
    expect((await page.request.get(photoUrl)).status()).toBe(423);
    expect((await page.request.get("/api/export")).status()).toBe(423);
    for (const theme of THEMES) {
      await setDeviceTheme(page, id, theme);
      for (const [path, name] of [
        ["/journal", "liste"],
        [pageUrl, "page"],
      ] as const) {
        await page.goto(path);
        await expect(closed).toBeVisible();
        await expectAccessible(page);
        await screenshot(page, `verrou-${name}-${theme}`);
      }
    }

    // Par l'appareil, puis fermé de nouveau, par le mot de passe.
    await page.goto("/journal");
    await page.getByRole("button", { name: "Ouvrir avec cet appareil" }).click();
    await expect(secret).toBeVisible();
    expect((await page.request.get(photoUrl)).status()).toBe(200);
    await page.context().clearCookies({ name: "bloom-journal" });
    await page.goto("/journal");
    await page.getByRole("button", { name: "Écrire mon mot de passe" }).click();
    await screenshot(page, "verrou-mot-de-passe");
    await form(page).getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
    await form(page).getByRole("button", { name: "Ouvrir mon journal" }).click();
    await expect(secret).toBeVisible();
    expect((await page.request.get(photoUrl)).status()).toBe(200);
    expect(await (await page.request.get(review)).text()).toContain("rien que pour moi");
    // La page est prête quand elle prolonge d'elle-même l'ouverture.
    const kept = page.waitForResponse((response) => response.url().endsWith("/journal/verrou"));
    await page.reload();
    expect((await kept).status()).toBe(204);
    await expect(secret).toBeVisible();
    await leaveFor(page, 4);
    await expect(secret).toBeVisible();
    await leaveFor(page, 5);
    await expect(closed).toBeVisible();
    await expect(secret).toHaveCount(0);
    sql(`update public.profiles set journal_lock = false where id = '${id}';`);
    await page.goto("/journal");
    await expect(secret).toBeVisible();
    await page.goto("/profil");

    await automaticNight(page, id);

    // La feuille de suppression, dans les trois thèmes.
    for (const theme of THEMES) {
      await setDeviceTheme(page, id, theme);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.getByRole("button", { name: "Supprimer mon compte" }).click();
      await expect(dialog(page).getByText("Supprimer ton compte ?")).toBeVisible();
      await expectAccessible(page);
      await screenshot(page, `suppression-${theme}`);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toBeHidden();
    }

    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    const password = dialog(page).getByLabel("Mot de passe", { exact: true });
    const word = dialog(page).getByLabel("Écris SUPPRIMER pour confirmer");
    const submit = dialog(page).getByRole("button", { name: "Supprimer définitivement" });

    // Mauvais mot : refusé avant même de vérifier le mot de passe.
    await password.fill(PASSWORD);
    await word.fill("oui");
    await submit.click();
    await expect(dialog(page).getByText("Écris SUPPRIMER pour confirmer.")).toBeVisible();

    // Mauvais mot de passe : refusé sur son champ.
    await password.fill("Pas-le-bon-2026");
    await word.fill("supprimer");
    await submit.click();
    await expect(dialog(page).getByText("Ce mot de passe n'est pas le bon.")).toBeVisible();
    expect(rowsLeft(id)).toBeGreaterThanOrEqual(8);

    await password.fill(PASSWORD);
    await submit.click();
    await expect(page).toHaveURL("/au-revoir");
    await expect(page.getByRole("heading", { name: "Ton espace est refermé" })).toBeVisible();
    await expectAccessible(page);
    await screenshot(page, "au-revoir");

    expect(rowsLeft(id)).toBe(0);
    // L'appareil est vidé à l'arrivée sur la page d'adieu, faute de session.
    await expect.poll(() => page.evaluate(() => localStorage.length)).toBe(0);
    await page.goto("/profil");
    await expect(page).toHaveURL(/\/connexion/);
  } finally {
    sql(`delete from auth.users where id = '${id}';`);
  }
});

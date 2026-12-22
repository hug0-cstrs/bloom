import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import {
  createTestAccount,
  expectAccessible,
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
        + (select count(*) from public.push_subscriptions where user_id = '${id}')
        + (select count(*) from public.habits where user_id = '${id}');
    `),
  );
}

const dialog = (page: Page) => page.getByRole("dialog");

test("exporter ses données puis supprimer son compte", async ({ page }, testInfo) => {
  const email = `adieu-${testInfo.project.name}@bloom.local`;
  const id = createTestAccount(email, PASSWORD);
  addContent(id);

  try {
    await signInAs(page, "/profil", email, PASSWORD);

    // Export : un fichier lisible, sans les clés de l'appareil.
    await page.getByRole("button", { name: /Exporter mes données/ }).click();
    await dialog(page).getByRole("button", { name: "Préparer mon fichier" }).click();
    const save = dialog(page).getByRole("link", { name: "Enregistrer le fichier" });
    await expect(save).toBeVisible();
    await expectAccessible(page);
    const [download] = await Promise.all([page.waitForEvent("download"), save.click()]);
    expect(download.suggestedFilename()).toMatch(/^bloom-export-\d{4}-\d{2}-\d{2}\.json$/);
    const text = await readFile(await download.path(), "utf8");
    expect(text).not.toContain(DEVICE_KEY);
    expect(text).not.toContain("push.example");
    const data = JSON.parse(text);
    expect(data).toMatchObject({
      format: "bloom-export",
      account: { email },
      profile: { display_name: "Camille" },
      journalEntries: [{ content: "Une page rien que pour moi" }],
    });
    expect(data.notificationDevices).toHaveLength(1);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();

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
    expect(rowsLeft(id)).toBeGreaterThanOrEqual(4);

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

import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Compte de démonstration de `supabase/seed.sql`, présent en local seulement. */
export const EMAIL = "laethitia@bloom.local";
export const PASSWORD = "Bloom-local-2026";

export async function expectAccessible(page: Page) {
  // Rien ne dépasse en largeur : sur téléphone, toute la page rétrécirait.
  const overflow = () =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth;
  expect(await page.evaluate(overflow)).toBe(0);
  // Next retire parfois le titre environ 300 ms quand une action met l'écran à jour : il est
  // vérifié à part, avec une attente. Un titre perdu pour de bon échoue toujours.
  await expect(page).toHaveTitle(/Bloom/);
  const { violations } = await new AxeBuilder({ page }).disableRules("document-title").analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((n) => n.html)])).toEqual([]);
}

/** Ouvre `path` : la connexion s'intercale, puis ramène à la page demandée. */
export async function signIn(page: Page, path: string) {
  await page.goto(path);
  await page.getByLabel("Adresse e-mail").fill(EMAIL);
  await page.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(path);
}

/** Next garde les pages quittées, cachées : on ne vise que le formulaire affiché. */
export const form = (page: Page) => page.locator("form:visible");

/** Le toast couvre le bas de l'écran ; survolé, il resterait affiché. */
export async function waitForToast(page: Page, text: string) {
  await expect(page.getByText(text)).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(page.getByText(text)).toBeHidden({ timeout: 10_000 });
}

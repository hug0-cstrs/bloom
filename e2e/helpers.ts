import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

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

/** Par le bouton, comme une personne. Avant l'hydratation il ne répond pas encore : on réessaie. */
export async function pickPhotos(
  page: Page,
  files: string | string[],
  button = "Ajouter une photo",
) {
  await expect(async () => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 1000 }),
      page.getByRole("button", { name: button }).click(),
    ]);
    await chooser.setFiles(files);
  }).toPass();
}

/** Next garde les pages quittées, cachées : on ne vise que le formulaire affiché. */
export const form = (page: Page) => page.locator("form:visible");

/** Le toast couvre le bas de l'écran ; survolé, il resterait affiché. */
export async function waitForToast(page: Page, text: string | RegExp) {
  await expect(page.getByText(text)).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(page.getByText(text)).toBeHidden({ timeout: 10_000 });
}

export const THEMES = ["nuit-etoilee", "clair-de-lune", "jardin-enchante"] as const;
export type ThemeId = (typeof THEMES)[number];

/** SQL sur la base locale de Bloom (Supabase de développement ou de la CI). */
export function sql(query: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_bloom", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-tA"],
    { input: query },
  )
    .toString()
    .trim();
}

/**
 * Compte jetable créé par SQL, déjà confirmé : la démo garde ses limites de connexion
 * et n'est jamais modifiée. Un compte du même e-mail resté d'un essai précédent est
 * d'abord supprimé. Renvoie son identifiant.
 */
export function createTestAccount(email: string, password: string): string {
  const id = randomUUID();
  sql(`
    delete from auth.users where email = '${email}';
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated',
      '${email}', extensions.crypt('${password}', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}',
      jsonb_build_object('display_name', 'Camille', 'invitation_code', private.create_invitation('e2e')),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
      values ('${id}', '${id}',
        jsonb_build_object('sub', '${id}', 'email', '${email}', 'email_verified', true),
        'email', now(), now());
  `);
  return id;
}

/** Comme `signIn`, pour un autre compte que la démo. */
export async function signInAs(page: Page, path: string, email: string, password: string) {
  await page.goto(path);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(path);
}

/**
 * Thème du compte et de l'appareil : `profiles.theme`, puis le cookie qui en est la
 * copie (l'app resynchronise le cookie depuis le profil, les deux doivent concorder).
 */
export async function setDeviceTheme(page: Page, userId: string, theme: ThemeId) {
  sql(`update public.profiles set theme = '${theme}' where id = '${userId}';`);
  const url = page.url().startsWith("http")
    ? new URL(page.url()).origin
    : test.info().project.use.baseURL!;
  await page.context().addCookies([{ name: "bloom-theme", value: theme, url }]);
}

/** Capture gardée en pièce jointe par la CI (`e2e-screenshots`). */
export async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

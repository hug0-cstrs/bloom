import { expect, test, type Page } from "@playwright/test";
import {
  createTestAccount,
  expectAccessible,
  screenshot,
  setDeviceTheme,
  signInAs,
  sql,
  THEMES,
} from "./helpers";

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
  `);
}

function appPages(id: string): string[] {
  const routine = sql(
    `select id from public.routines where user_id = '${id}' order by position limit 1;`,
  );
  const habit = sql(
    `select id from public.habits where user_id = '${id}' order by position limit 1;`,
  );
  return [
    "/",
    "/planning",
    "/routines",
    "/routines/nouvelle",
    `/routines/${routine}`,
    `/routines/${routine}/lecture`,
    "/suivi",
    "/suivi/habitudes/nouvelle",
    `/suivi/habitudes/${habit}`,
    "/profil",
    "/profil/rappels",
    "/journal",
    "/univers",
    "/inspiration",
    "/grimoire",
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

/** Nom de capture lisible : `/routines/<id>/lecture` devient `routines-lecture`. */
function shotName(path: string): string {
  return (
    path
      .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "")
      .replace(/\/+/g, "-")
      .replace(/^-|-$/g, "") || "aujourdhui"
  );
}

/** Attend la fin du rendu en flux : plus de squelette, un titre de page affiché. */
async function settle(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
}

test("chaque écran, dans chaque thème", async ({ page }, testInfo) => {
  test.setTimeout(15 * 60_000);
  const email = `audit-${testInfo.project.name}@bloom.local`;
  const id = createTestAccount(email, PASSWORD);

  try {
    await signInAs(page, "/profil", email, PASSWORD);
    addToday(id);
    const pages = appPages(id);

    for (const theme of THEMES) {
      await setDeviceTheme(page, id, theme);
      for (const path of pages) {
        await test.step(`${theme} ${path}`, async () => {
          await settle(page, path);
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await expectAccessible(page);
          await screenshot(page, `${theme}-${shotName(path)}`);
        });
      }
    }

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
    for (const theme of THEMES) {
      await setDeviceTheme(page, id, theme);
      for (const path of PUBLIC_PAGES) {
        await test.step(`${theme} ${path} (sans compte)`, async () => {
          await settle(page, path);
          await expectAccessible(page);
          await screenshot(page, `${theme}-public-${shotName(path)}`);
        });
      }
    }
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
    for (const path of ["/", "/planning", "/profil", "/suivi"]) {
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

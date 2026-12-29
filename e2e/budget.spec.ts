import { gzipSync } from "node:zlib";
import { expect, test, type Browser, type BrowserContextOptions } from "@playwright/test";
import { createTestAccount, signInAs, sql } from "./helpers";

/**
 * Budget JavaScript par page (M7.1) : le poids compressé des scripts chargés à
 * l'ouverture. Mesuré en production le 2026-12-22 : de 381 à 399 Ko par page. Le
 * budget laisse une petite marge ; le dépasser demande d'alléger ou de justifier.
 */
const BUDGET_KB = 420;
const PASSWORD = "Budget-local-2026";
const PAGES = [
  "/",
  "/planning",
  "/routines",
  "/suivi",
  "/suivi/seances",
  "/maison",
  "/maison/courses",
  "/maison/menage",
  "/jardin",
  "/bilan",
  "/profil",
  "/journal",
  "/inspiration",
  "/grimoire",
  "/grimoire/lune",
  "/grimoire/rituels/pleine-lune/lecture",
  "/grimoire/pierres-cristaux/amethyste",
  "/grimoire/astrologie",
  "/grimoire/tarot",
  "/journal/3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60",
];

/** Contexte neuf à chaque page : rien ne vient du cache du navigateur ni du service worker. */
async function openFresh(browser: Browser, path: string, options: BrowserContextOptions) {
  const context = await browser.newContext({ ...options, serviceWorkers: "block" });
  const page = await context.newPage();
  const bodies: Promise<Buffer>[] = [];
  const pictures: string[] = [];
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/_next/static/") && pathname.endsWith(".js")) {
      bodies.push(response.body());
    }
    if (pathname.startsWith("/illustrations/")) pictures.push(pathname);
  });
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const sizes = await Promise.all(bodies.map(async (body) => gzipSync(await body).length));
  await context.close();
  const kb = Math.round(sizes.reduce((total, size) => total + size, 0) / 1024);
  return { kb, pictures };
}

test("chaque page reste sous le budget JavaScript", async ({ browser, page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mêmes scripts aux deux tailles.");
  const { baseURL, viewport } = testInfo.project.use;
  const options: BrowserContextOptions = { baseURL, viewport };

  const weights: Record<string, number> = {};
  const pictures: Record<string, string[]> = {};
  weights["/connexion"] = (await openFresh(browser, "/connexion", options)).kb;

  const email = `budget-${testInfo.project.name}@bloom.local`;
  const id = createTestAccount(email, PASSWORD);
  try {
    await signInAs(page, "/profil", email, PASSWORD);
    const storageState = await page.context().storageState();
    // Le Sunday Reset réunit le bilan, le planning et le journal dans le lecteur.
    const reset = sql(
      `select id from public.routines where user_id = '${id}' and moment = 'sunday_reset';`,
    );
    const universe = sql(
      `select id from public.universes where user_id = '${id}' and position = 0;`,
    );
    for (const path of [...PAGES, `/routines/${reset}/lecture`, `/univers/${universe}`]) {
      const opened = await openFresh(browser, path, { ...options, storageState });
      weights[path] = opened.kb;
      pictures[path] = opened.pictures;
    }
  } finally {
    sql(`delete from auth.users where id = '${id}';`);
  }

  await testInfo.attach("budget-js.json", {
    body: JSON.stringify(weights, null, 2),
    contentType: "application/json",
  });
  for (const [path, kb] of Object.entries(weights)) {
    expect(kb, `${path} : ${kb} Ko de JavaScript compressé`).toBeLessThanOrEqual(BUDGET_KB);
  }

  // En Clair de lune, les aquarelles des autres thèmes restent sur le serveur.
  expect(pictures["/routines"]!.join(" ")).toContain("routine-matin");
  const others = /-nuit|jardin-(nocturne|chaumiere)|entete-(jardin|nuit)/;
  expect(
    Object.values(pictures)
      .flat()
      .filter((path) => others.test(path)),
  ).toEqual([]);
});

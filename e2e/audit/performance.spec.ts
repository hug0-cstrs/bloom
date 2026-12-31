import { appendFileSync, writeFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestAccount, signInAs, sql } from "../helpers";
import { addToday } from "../pages";

/**
 * Vitesse ressentie (M19.3), sur un téléphone moyen simulé : processeur quatre fois plus lent,
 * réseau 4G, rien en cache. Le serveur est celui de la CI, pas la production : ces chiffres
 * comparent les versions entre elles, un vrai téléphone garde le dernier mot.
 */
const CPU_SLOWDOWN = 4;
const NETWORK = {
  offline: false,
  latency: 85,
  downloadThroughput: (9 * 1024 * 1024) / 8,
  uploadThroughput: (1.5 * 1024 * 1024) / 8,
};
const RUNS = 3;
/** Seuils « bon » des Core Web Vitals. Le CLS est celui de la roadmap, plus sévère. */
const LIMITS = { lcp: 2500, inp: 200, cls: 0.05 };
const PASSWORD = "Vitesse-local-2026";

test.use({
  trace: "off",
  viewport: { width: 393, height: 852 },
  hasTouch: true,
  isMobile: true,
  contextOptions: { reducedMotion: "no-preference" },
});

type Vitals = { lcp: number; element: string; cls: number; inp: number; longest: number };
/** `scroll` : la plus longue tâche pendant le défilement ; `scrolled` : les pixels parcourus. */
type Sample = Vitals & { scroll: number; scrolled: number };

/** Écoute dès le début de la page. */
function listen() {
  const vitals: Vitals = { lcp: 0, element: "", cls: 0, inp: 0, longest: 0 };
  Object.assign(window, { vitals });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & { element?: Element })[]) {
      vitals.lcp = entry.startTime;
      vitals.element = `${entry.element?.tagName.toLowerCase()} ${entry.element?.textContent?.trim().slice(0, 30)}`;
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[]) {
      if (!entry.hadRecentInput) vitals.cls += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & { interactionId: number })[]) {
      if (entry.interactionId) vitals.inp = Math.max(vitals.inp, entry.duration);
    }
  }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  new PerformanceObserver((list) => {
    for (const { duration } of list.getEntries()) {
      vitals.longest = Math.max(vitals.longest, duration);
    }
  }).observe({ type: "longtask" });
}

const read = (page: Page) =>
  page.evaluate(() => ({ ...(window as unknown as { vitals: Vitals }).vitals }));

/** Ouvre la feuille « Ajouter », présente sur tous les écrans à onglets, puis la ferme. */
async function openSheet(page: Page) {
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(500);
  await page.keyboard.press("Escape");
}

type Screen = { path: string; act: (page: Page) => Promise<void> };

async function measure(
  browser: Browser,
  { path, act }: Screen,
  storageState?: Awaited<ReturnType<ReturnType<Page["context"]>["storageState"]>>,
): Promise<Sample> {
  const { baseURL, viewport, hasTouch, isMobile, contextOptions } = test.info().project.use;
  const context = await browser.newContext({
    baseURL,
    viewport: viewport ?? { width: 393, height: 852 },
    hasTouch: hasTouch ?? true,
    isMobile: isMobile ?? true,
    ...contextOptions,
    reducedMotion: "no-preference",
    serviceWorkers: "block",
    storageState,
  });
  const page = await context.newPage();
  const devtools = await context.newCDPSession(page);
  await devtools.send("Network.enable");
  await devtools.send("Network.emulateNetworkConditions", NETWORK);
  await devtools.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await page.addInitScript(listen);

  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  // Le plus grand affichage se fige au premier geste : il est lu avant.
  const loaded = await read(page);

  await page.evaluate(() => {
    (window as unknown as { vitals: Vitals }).vitals.longest = 0;
  });
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(60);
  }
  const { longest: scroll } = await read(page);
  const scrolled = await page.evaluate(() => Math.round(window.scrollY));
  await page.evaluate(() => window.scrollTo(0, 0));

  await act(page);
  await page.waitForTimeout(500);
  const { inp, cls } = await read(page);
  await context.close();
  return { ...loaded, inp, cls, scroll, scrolled };
}

const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1]!;

test("les écrans s'ouvrent et répondent vite", async ({ browser, page }) => {
  test.setTimeout(12 * 60_000);
  const email = "vitesse@bloom.local";
  const id = createTestAccount(email, PASSWORD);
  const results: Record<string, Sample> = {};

  try {
    await signInAs(page, "/profil", email, PASSWORD);
    addToday(id);
    const storageState = await page.context().storageState();
    const routine = sql(
      `select id from public.routines where user_id = '${id}' order by position limit 1;`,
    );
    const screens: Screen[] = [
      {
        path: "/",
        act: async (screen) => {
          await screen.getByRole("radio", { name: "Éclaircie" }).click();
          await openSheet(screen);
        },
      },
      { path: "/planning", act: openSheet },
      { path: "/routines", act: openSheet },
      {
        path: `/routines/${routine}/lecture`,
        act: (screen) => screen.getByRole("button", { name: "Passer" }).click(),
      },
      { path: "/suivi", act: openSheet },
      { path: "/journal", act: openSheet },
      {
        path: "/grimoire",
        act: (screen) => screen.getByRole("searchbox").pressSequentially("lune", { delay: 120 }),
      },
      { path: "/grimoire/lune", act: openSheet },
      { path: "/grimoire/pierres-cristaux/amethyste", act: openSheet },
    ];
    const connexion: Screen = {
      path: "/connexion",
      act: (screen) =>
        screen.getByLabel("Adresse e-mail").pressSequentially("camille@", { delay: 120 }),
    };

    for (const screen of [connexion, ...screens]) {
      await test.step(screen.path, async () => {
        const samples: Sample[] = [];
        for (let run = 0; run < RUNS; run++) {
          samples.push(
            await measure(browser, screen, screen === connexion ? undefined : storageState),
          );
        }
        const middle = (key: "lcp" | "cls" | "inp" | "longest" | "scroll") =>
          median(samples.map((sample) => sample[key]));
        results[screen.path.replace(routine, "…")] = {
          lcp: Math.round(middle("lcp")),
          element: samples[0]!.element,
          cls: Number(middle("cls").toFixed(3)),
          inp: Math.round(middle("inp")),
          longest: Math.round(middle("longest")),
          scroll: Math.round(middle("scroll")),
          scrolled: samples[0]!.scrolled,
        };
      });
    }
  } finally {
    sql(`delete from auth.users where id = '${id}';`);
  }

  writeFileSync(test.info().outputPath("performance.json"), JSON.stringify(results, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = Object.entries(results).map(
      ([path, r]) => `| ${path} | ${r.lcp} | ${r.cls} | ${r.inp} | ${r.longest} | ${r.scroll} |`,
    );
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `| Page | LCP (ms) | CLS | INP (ms) | Longest task, load (ms) | Longest task, scroll (ms) |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n`,
    );
  }
  // Une mesure du défilement ne vaut que si la page a vraiment défilé.
  expect(results["/"]!.scrolled).toBeGreaterThan(500);
  for (const [path, { lcp, cls, inp }] of Object.entries(results)) {
    expect.soft(lcp, `${path} : LCP`).toBeLessThanOrEqual(LIMITS.lcp);
    expect.soft(cls, `${path} : CLS`).toBeLessThanOrEqual(LIMITS.cls);
    expect.soft(inp, `${path} : INP`).toBeLessThanOrEqual(LIMITS.inp);
  }
});

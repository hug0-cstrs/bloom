import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { createTestAccount, signInAs, sql } from "../helpers";
import { addToday, appPages, settle } from "../pages";

test.use({ trace: "off" });

const PASSWORD = "Clavier-local-2026";
/** Plus que le plus long écran : au-delà, le focus tourne en rond. */
const MAX_TABS = 160;

/** Repère chaque élément que Tab doit atteindre, une fois par groupe de boutons radio. */
function markTargets() {
  const all = document.querySelectorAll<HTMLElement>(
    "a[href], button, input, select, textarea, summary, [tabindex]",
  );
  const labels: Record<string, string> = {};
  let count = 0;
  for (const element of all) {
    const field = element as HTMLInputElement;
    if (element.tabIndex < 0 || field.disabled || field.type === "hidden") continue;
    if (field.type === "radio" && !field.checked) continue;
    if (!element.checkVisibility({ visibilityProperty: true })) continue;
    if (element.closest("[inert], [aria-hidden=true], nextjs-portal")) continue;
    const id = String(count++);
    element.dataset.audit = id;
    const name = element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40);
    labels[id] = `${element.tagName.toLowerCase()} « ${name} »`;
  }
  return labels;
}

/** L'élément qui a le focus : son repère, et ce qui empêcherait de le voir. */
function readFocus() {
  const element = document.activeElement as HTMLElement | null;
  if (!element || element === document.body) return null;
  const seen = (target: Element) => {
    const style = getComputedStyle(target);
    return (
      (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) ||
      style.boxShadow !== "none"
    );
  };
  // Certains contrôles dessinent leur anneau sur un pseudo-élément ou sur leur cadre.
  const after = getComputedStyle(element, "::after");
  const parent = element.parentElement;
  // La page du journal allume son trait de marge à la place d'un anneau.
  const paper = element.closest(".bg-ruled");
  const margin = paper !== null && getComputedStyle(paper, "::before").opacity === "1";
  const ring =
    seen(element) || after.boxShadow !== "none" || margin || Boolean(parent && seen(parent));

  const box = element.getBoundingClientRect();
  const left = Math.max(box.left, 0);
  const right = Math.min(box.right, innerWidth);
  const top = Math.max(box.top, 0);
  const bottom = Math.min(box.bottom, innerHeight);
  // WCAG 2.4.11 : au moins un point visible, pas recouvert par la barre d'onglets.
  let uncovered = false;
  for (const x of [0.1, 0.5, 0.9]) {
    for (const y of [0.1, 0.5, 0.9]) {
      const hit = document.elementFromPoint(left + (right - left) * x, top + (bottom - top) * y);
      if (hit && (element.contains(hit) || hit.contains(element) || parent?.contains(hit))) {
        uncovered = true;
      }
    }
  }
  const small = box.width <= 1 || box.height <= 1;
  return {
    id: element.dataset.audit,
    what: `${element.tagName.toLowerCase()} ${element.getAttribute("type") ?? ""} « ${element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40)} »`,
    ring,
    uncovered: small || (right > left && bottom > top && uncovered),
  };
}

/** Parcourt l'écran avec Tab et rend ce qui ne va pas. */
async function walk(page: Page): Promise<string[]> {
  const targets = await page.evaluate(markTargets);
  const problems = new Set<string>();
  const reached = new Set<string>();
  let previous: string | undefined;
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(readFocus);
    if (!focus) break;
    if (focus.id !== undefined) {
      // Un champ d'heure compte plusieurs arrêts : heures, minutes, bouton.
      if (focus.id !== previous && reached.has(focus.id)) break;
      reached.add(focus.id);
      previous = focus.id;
    }
    if (!focus.ring) problems.add(`focus invisible : ${focus.what}`);
    if (!focus.uncovered) problems.add(`focus caché : ${focus.what}`);
  }
  for (const [id, label] of Object.entries(targets)) {
    if (!reached.has(id)) problems.add(`jamais atteint : ${label}`);
  }
  return [...problems];
}

test("tout se fait au clavier, et rien ne bouge quand on le demande", async ({ page }) => {
  test.setTimeout(14 * 60_000);
  const email = "clavier@bloom.local";
  const id = createTestAccount(email, PASSWORD);
  const found: Record<string, string[]> = {};

  try {
    await signInAs(page, "/profil", email, PASSWORD);
    addToday(id);
    sql(`insert into public.recipes (id, user_id, title, ingredients, preparation)
      values (gen_random_uuid(), '${id}', 'Pâtes au citron', '2 citrons', 'Cuis les pâtes.');`);
    const paths = appPages(id);

    // Un portable, puis le même zoomé à 200 % : la moitié de la largeur et de la hauteur.
    for (const [width, height] of [
      [1280, 800],
      [640, 400],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const path of paths) {
        await test.step(`${width} px ${path}`, async () => {
          await settle(page, path);
          const problems = await walk(page);
          const { overflow, moving } = await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            moving: document
              .getAnimations()
              .filter(({ effect }) => effect?.getComputedTiming().iterations === Infinity).length,
          }));
          if (overflow > 0) problems.push(`dépasse de ${overflow} px`);
          if (moving > 0) problems.push(`${moving} animations sans fin malgré le réglage`);
          if (problems.length > 0) found[`${width} px ${path}`] = problems;
        });
      }
    }

    // Une feuille : le focus y entre, y reste, puis revient d'où il vient.
    await page.setViewportSize({ width: 640, height: 400 });
    await settle(page, "/");
    const add = page.getByRole("button", { name: "Ajouter", exact: true });
    const sheet = page.getByRole("dialog");
    await expect(async () => {
      await add.focus();
      await page.keyboard.press("Enter");
      await expect(sheet).toBeVisible({ timeout: 1000 });
    }).toPass();
    for (let i = 0; i < 20; i++) await page.keyboard.press("Tab");
    await expect(sheet.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(add).toBeFocused();
  } finally {
    sql(`delete from auth.users where id = '${id}';`);
  }

  writeFileSync(test.info().outputPath("clavier.json"), JSON.stringify(found, null, 2));
  expect(found).toEqual({});
});

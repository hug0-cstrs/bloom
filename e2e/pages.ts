import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { sql } from "./helpers";

/** Contenu du jour pour que les écrans ne soient pas vides. */
export function addToday(id: string) {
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

/** Tous les écrans de l'app, avec ce que le compte contient. */
export function appPages(id: string): string[] {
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

/**
 * Attend la fin du rendu en flux : titre affiché, plus de squelette, polices chargées.
 * Pas d'attente de silence réseau : elle coûtait au moins une demi-seconde par page.
 */
export async function settle(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

import { SectionHeader } from "@/components/bloom/layout";
import { PageList } from "./page-list";
import { getMyPages } from "./queries";

/** Fiches marquées et annotées, sous les chapitres. Rien à montrer : rien à l'écran. */
export async function MyPages() {
  const { favorites, notes } = await getMyPages();
  return (
    <>
      {favorites.length > 0 && (
        <section aria-label="Mes marque-pages" className="mt-8 space-y-4">
          <SectionHeader title="Mes marque-pages" />
          <PageList pages={favorites} heading="h3" />
        </section>
      )}
      {notes.length > 0 && (
        <section aria-label="Mes notes" className="mt-8 space-y-4">
          <SectionHeader title="Mes notes" />
          <PageList pages={notes} heading="h3" />
        </section>
      )}
    </>
  );
}

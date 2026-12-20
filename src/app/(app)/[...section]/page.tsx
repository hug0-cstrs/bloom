import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BloomCard } from "@/components/bloom/card";
import type { IllustrationName } from "@/components/bloom/illustration";
import { EmptyState, ScreenHeader } from "@/components/bloom/layout";
import { MySpace } from "@/features/profile/my-space";

type Section = { title: string; teaser: string; text: string; illustration: IllustrationName };

/**
 * Sections annoncées mais pas encore construites. Retire une entrée quand sa vraie
 * page arrive : Next.js préfère toujours une route précise à celle-ci.
 */
const SECTIONS: Record<string, Section> = {
  planning: {
    title: "Planning",
    teaser: "Tes journées se dessinent",
    text: "Tes tâches et tes rituels, jour après jour, sous le même ciel.",
    illustration: "planning-nuages",
  },
  routines: {
    title: "Mes routines",
    teaser: "Tes rituels prennent forme",
    text: "Du matin au soir, une étape après l'autre, à ton rythme.",
    illustration: "routine-matin",
  },
  suivi: {
    title: "Mon suivi",
    teaser: "Ton jardin attend ses premières graines",
    text: "Eau, sommeil, énergie : de petites attentions qui font fleurir.",
    illustration: "jardin-fleurs",
  },
  journal: {
    title: "Mon journal",
    teaser: "Ta première page t'attend",
    text: "Bientôt, un carnet rien qu'à toi pour déposer tes pensées.",
    illustration: "inspiration-tasse",
  },
  univers: {
    title: "Mes univers",
    teaser: "D'autres mondes arrivent",
    text: "Un coin à toi pour chacune de tes passions.",
    illustration: "jardin-chaumiere",
  },
  inspiration: {
    title: "Inspiration",
    teaser: "Tes images à rêver",
    text: "Bientôt, des tableaux pour rassembler tout ce qui t'inspire.",
    illustration: "inspiration-coiffeuse",
  },
  grimoire: {
    title: "Grimoire",
    teaser: "Le livre s'ouvrira bientôt",
    text: "Lune, plantes et pierres : ses pages s'écrivent encore.",
    illustration: "grimoire-livre",
  },
  parametres: {
    title: "Paramètres",
    teaser: "Tes réglages arrivent",
    text: "En attendant, ton thème se change en touchant ton avatar.",
    illustration: "bougie-eteinte",
  },
};

async function findSection({ params }: PageProps<"/[...section]">): Promise<Section | undefined> {
  const { section } = await params;
  const [slug = "", ...rest] = section;
  return rest.length === 0 && Object.hasOwn(SECTIONS, slug) ? SECTIONS[slug] : undefined;
}

export async function generateMetadata(props: PageProps<"/[...section]">): Promise<Metadata> {
  return { title: (await findSection(props))?.title ?? "Page introuvable" };
}

export default async function ComingSoonPage(props: PageProps<"/[...section]">) {
  const section = await findSection(props);
  if (!section) notFound();

  return (
    <>
      <ScreenHeader
        illustration="theme"
        overline="Bientôt"
        title={section.title}
        action={<MySpace />}
      />
      <BloomCard>
        <EmptyState
          title={section.teaser}
          description={section.text}
          illustration={section.illustration}
        />
      </BloomCard>
    </>
  );
}

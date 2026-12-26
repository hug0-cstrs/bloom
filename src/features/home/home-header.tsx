import type { ReactNode } from "react";
import { ScreenHeader } from "@/components/bloom/layout";
import { SegmentNav } from "@/components/bloom/segment-nav";
import { MySpace } from "@/features/profile/my-space";

const TABS = [
  { href: "/maison", label: "Repas", subtitle: "Une semaine qui se prépare en douceur" },
  { href: "/maison/courses", label: "Courses", subtitle: "Tout ce qu'il te faut, rayon par rayon" },
  { href: "/maison/menage", label: "Ménage", subtitle: "Ta maison, à ton rythme" },
] as const;

/** En-tête commun aux onglets de « Maison ». */
export function HomeHeader({
  current,
  overline,
}: {
  current: (typeof TABS)[number]["label"];
  overline?: ReactNode;
}) {
  return (
    <>
      <ScreenHeader
        overline={overline}
        title="Maison"
        subtitle={TABS.find(({ label }) => label === current)?.subtitle}
        action={<MySpace />}
      />
      <SegmentNav
        label="Maison"
        className="mb-6 lg:max-w-md"
        items={TABS.map(({ href, label }) => ({ href, label, current: label === current }))}
      />
    </>
  );
}

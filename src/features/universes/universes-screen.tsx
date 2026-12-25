import type { ReactNode } from "react";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getUniverses } from "./queries";
import { UniverseList } from "./universe-list";

function UniversesHeader({ overline }: { overline: ReactNode }) {
  return (
    <ScreenHeader
      overline={overline}
      title="Mes univers"
      subtitle="Un coin à toi pour chacune de tes envies"
      action={<MySpace />}
    />
  );
}

export async function UniversesScreen() {
  const universes = await getUniverses();
  const count = universes.length;
  return (
    <>
      <UniversesHeader
        overline={count > 0 && (count > 1 ? `${count} mondes intérieurs` : "1 monde intérieur")}
      />
      <UniverseList universes={universes} />
    </>
  );
}

export function UniversesSkeleton() {
  return (
    <>
      <UniversesHeader overline={<Skeleton className="h-4 w-36" />} />
      <SkeletonGroup className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2].map((card) => (
          <Skeleton key={card} className="h-80 rounded-3xl" />
        ))}
      </SkeletonGroup>
    </>
  );
}

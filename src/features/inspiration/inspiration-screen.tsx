import type { ReactNode } from "react";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { InspirationBoard } from "./inspiration-board";
import { getInspirations } from "./queries";

function InspirationHeader({ overline }: { overline: ReactNode }) {
  return (
    <ScreenHeader
      illustration="theme"
      overline={overline}
      title="Inspiration"
      subtitle="Tout ce qui te fait rêver, au même endroit"
      action={<MySpace />}
    />
  );
}

export async function InspirationScreen() {
  const { inspirations, universes } = await getInspirations();
  const count = inspirations.length;
  return (
    <>
      <InspirationHeader
        overline={count > 0 && (count > 1 ? `${count} inspirations` : "1 inspiration")}
      />
      <InspirationBoard inspirations={inspirations} universes={universes} />
    </>
  );
}

export function InspirationSkeleton() {
  return (
    <>
      <InspirationHeader overline={<Skeleton className="h-4 w-24" />} />
      <SkeletonGroup>
        <Skeleton className="mb-4 h-14 w-full max-w-md rounded-full" />
        <Skeleton className="mb-4 h-11 w-48 rounded-full" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          {["h-56", "h-40", "h-40", "h-56"].map((height, tile) => (
            <Skeleton key={tile} className={`${height} rounded-2xl`} />
          ))}
        </div>
      </SkeletonGroup>
    </>
  );
}

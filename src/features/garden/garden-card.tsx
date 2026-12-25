import { PictureCard } from "@/components/bloom/picture-card";
import { bloomsThisWeek } from "./logic";

/** Sur Aujourd'hui : le jardin en un regard. */
export function GardenCard({ blooms }: { blooms: number }) {
  return (
    <PictureCard
      href="/jardin"
      title="Mon jardin Bloom"
      detail={bloomsThisWeek(blooms)}
      illustration="jardin-fleurs"
      imageClassName="object-[50%_60%]"
    />
  );
}

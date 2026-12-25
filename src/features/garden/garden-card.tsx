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
      themes={{ garden: "jardin-chaumiere", night: "jardin-nocturne" }}
      imageClassName="object-[50%_60%]"
    />
  );
}

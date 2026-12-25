import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { bloomsThisWeek } from "./logic";

/** Sur Aujourd'hui : le jardin en un regard. Toute la carte mène au jardin. */
export function GardenCard({ blooms }: { blooms: number }) {
  return (
    <Link
      href="/jardin"
      className="block rounded-3xl transition-[scale] duration-200 ease-soft active:scale-98"
    >
      <BloomCard className="p-3 lg:flex lg:items-center lg:gap-5">
        <div className="overflow-hidden rounded-2xl lg:w-2/5">
          <Illustration name="jardin-fleurs" className="h-36 object-cover object-[50%_60%]" />
        </div>
        <div className="flex flex-1 items-center justify-between gap-4 px-1 pt-3 pb-1 lg:p-0 lg:pr-3">
          <div>
            <h2 className="type-section">Mon jardin Bloom</h2>
            <p className="text-sm text-muted-foreground">{bloomsThisWeek(blooms)}</p>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lavender text-foreground">
            <ChevronRightIcon aria-hidden="true" strokeWidth={1.5} className="size-5" />
          </span>
        </div>
      </BloomCard>
    </Link>
  );
}

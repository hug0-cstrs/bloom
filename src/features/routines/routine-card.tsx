import { cn } from "cn";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { ProgressRing } from "@/components/bloom/progress-ring";
import { buttonVariants } from "@/components/ui/button";
import { FAREWELLS } from "./logic";
import type { RoutineProgress } from "./queries";

export function RoutineCard({ routine }: { routine: RoutineProgress }) {
  const { id, name, moment, done, total, next } = routine;
  return (
    <BloomCard className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <ProgressRing value={done} max={total} label={name} className="size-12">
        {done}/{total}
      </ProgressRing>
      {/* Trop étroit pour les trois : le bouton passe dessous, en pleine largeur. */}
      <div className="min-w-0 grow-999 basis-24">
        <h2 className="type-section wrap-break-word">{name}</h2>
        <p className="text-sm text-muted-foreground">{next ?? `Accomplie. ${FAREWELLS[moment]}`}</p>
      </div>
      {next && (
        <Link href={`/routines/${id}/lecture`} className={cn(buttonVariants(), "grow")}>
          {done > 0 ? "Reprendre" : "Commencer"}
        </Link>
      )}
    </BloomCard>
  );
}

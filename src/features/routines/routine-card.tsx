import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { ProgressRing } from "@/components/bloom/progress-ring";
import { buttonVariants } from "@/components/ui/button";
import type { RoutineProgress } from "./queries";

const FAREWELL = { matin: "Belle journée à toi.", soir: "Belle nuit à toi." };

export function RoutineCard({ routine }: { routine: RoutineProgress }) {
  const { name, moment, done, total, next } = routine;
  return (
    <BloomCard className="flex items-center gap-4">
      <ProgressRing value={done} max={total} label={name} className="size-12">
        {done}/{total}
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <h2 className="type-section wrap-break-word">{name}</h2>
        <p className="text-sm text-muted-foreground">{next ?? `Accomplie. ${FAREWELL[moment]}`}</p>
      </div>
      {next && (
        <Link href="/routines" className={buttonVariants()}>
          {done > 0 ? "Reprendre" : "Commencer"}
        </Link>
      )}
    </BloomCard>
  );
}

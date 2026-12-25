import { PictureCard } from "@/components/bloom/picture-card";
import { MOMENT_ILLUSTRATIONS } from "./logic";
import type { RoutineProgress } from "./queries";

/** Sunday Reset du jour, à commencer ou à reprendre. */
export function ResetCard({ routine }: { routine: RoutineProgress }) {
  const { id, name, done, next } = routine;
  return (
    <PictureCard
      href={`/routines/${id}/lecture`}
      title={name}
      detail={done > 0 && next ? `À reprendre : ${next}` : "Prépare une semaine toute neuve"}
      illustration={MOMENT_ILLUSTRATIONS.sunday_reset}
    />
  );
}

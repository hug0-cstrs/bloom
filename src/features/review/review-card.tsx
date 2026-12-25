import { PictureCard } from "@/components/bloom/picture-card";

/** Sur Aujourd'hui, le dimanche. */
export function ReviewCard() {
  return (
    <PictureCard
      href="/bilan"
      title="Ta semaine se raconte"
      detail="Ton bilan t'attend, en douceur"
      illustration="grimoire-livre"
    />
  );
}

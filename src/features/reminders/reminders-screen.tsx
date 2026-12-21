import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { getAllReminders, type ReminderOverview } from "./queries";
import { DeviceNotifications, ReminderSwitchRow } from "./reminders-overview";
import type { SourceType } from "./schemas";

const COLUMN = "mx-auto w-full max-w-2xl";

const GROUPS: { type: SourceType | null; title: string }[] = [
  { type: "routine", title: "Routines" },
  { type: "habit", title: "Habitudes" },
  { type: "task", title: "Tâches" },
  { type: null, title: "Autres" },
];

function Header() {
  return (
    <header className="pt-safe-6 pb-6">
      <Link
        href="/profil"
        aria-label="Retour au profil"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "bg-glass shadow-soft backdrop-blur-xl",
        )}
      >
        <ChevronLeftIcon />
      </Link>
      <h1 className="mt-4 type-title">Rappels et notifications</h1>
      <p className="mt-1 text-muted-foreground">Tes petits murmures du quotidien</p>
    </header>
  );
}

export async function RemindersScreen() {
  const { timeZone } = await getProfile();
  const reminders = await getAllReminders(timeZone);
  const groups = GROUPS.map((group) => ({
    ...group,
    items: reminders.filter((reminder) => reminder.sourceType === group.type),
  })).filter((group) => group.items.length > 0);

  return (
    <div className={COLUMN}>
      <Header />
      <div className="space-y-8">
        <DeviceNotifications />
        {groups.length === 0 ? (
          <BloomCard>
            <EmptyState
              title="Aucun rappel pour l'instant"
              description="Ajoute-en un depuis une routine, une habitude ou une tâche, avec « Me le rappeler »."
              illustration="rappels-bougie-cloche"
            />
          </BloomCard>
        ) : (
          <>
            {groups.map((group) => (
              <ReminderGroup key={group.title} title={group.title} items={group.items} />
            ))}
            <p className="px-1 text-sm text-muted-foreground">
              Pour changer l&apos;heure d&apos;un rappel, ouvre la routine, l&apos;habitude ou la
              tâche concernée.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function ReminderGroup({ title, items }: { title: string; items: ReminderOverview[] }) {
  const id = `rappels-${title.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="px-1 type-overline text-muted-foreground">
        {title}
      </h2>
      <BloomCard className="overflow-hidden p-0">
        <ul className="divide-y divide-border">
          {items.map((reminder) => (
            <ReminderSwitchRow key={reminder.id} {...reminder} />
          ))}
        </ul>
      </BloomCard>
    </section>
  );
}

export function RemindersSkeleton() {
  return (
    <div className={COLUMN}>
      <Header />
      <SkeletonGroup className="space-y-8">
        <Skeleton className="h-36 rounded-3xl" />
        <Skeleton className="h-44 rounded-3xl" />
      </SkeletonGroup>
    </div>
  );
}

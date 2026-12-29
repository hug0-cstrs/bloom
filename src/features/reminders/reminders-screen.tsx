import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { comingMoons } from "@/features/moon/view";
import { getProfile } from "@/features/profile/queries";
import { formatDayMonthFr, todayLocal } from "@/lib/dates";
import { MoonReminders } from "./moon-reminders";
import { getAllReminders, getMoonReminders, type ReminderOverview } from "./queries";
import { DeviceNotifications, ReminderList } from "./reminders-overview";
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
  const [reminders, moon] = await Promise.all([getAllReminders(timeZone), getMoonReminders()]);
  const groups = GROUPS.map((group) => ({
    ...group,
    items: reminders.filter((reminder) => reminder.sourceType === group.type),
  })).filter((group) => group.items.length > 0);

  return (
    <div className={COLUMN}>
      <Header />
      <div className="space-y-8">
        <DeviceNotifications />
        <section aria-labelledby="rappels-lune" className="space-y-3">
          <h2 id="rappels-lune" className="px-1 type-overline text-muted-foreground">
            Lune
          </h2>
          <BloomCard className="overflow-hidden p-0">
            <MoonReminders
              initial={moon}
              moons={comingMoons(todayLocal(timeZone), timeZone).map(({ phase, name, date }) => ({
                phase,
                name,
                label: formatDayMonthFr(date),
              }))}
            />
          </BloomCard>
        </section>
        {groups.length === 0 ? (
          <BloomCard>
            <EmptyState
              title={moon.phases.length > 0 ? "Aucun autre rappel" : "Aucun rappel pour l'instant"}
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
              Touche un rappel pour le modifier ou le supprimer.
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
        <ReminderList
          items={items.map(({ sourceType, ...reminder }) => ({
            ...reminder,
            linked: sourceType !== null,
          }))}
        />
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
        <Skeleton className="h-40 rounded-3xl" />
        <Skeleton className="h-44 rounded-3xl" />
      </SkeletonGroup>
    </div>
  );
}

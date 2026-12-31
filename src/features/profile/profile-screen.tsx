import { BellIcon, CakeIcon, InfoIcon, ShieldIcon, TrendingUpIcon } from "lucide-react";
import { cn } from "cn";
import type { ComponentType } from "react";
import { BloomCard } from "@/components/bloom/card";
import { MoonIcon, SparkleIcon } from "@/components/bloom/icons";
import { HEADER_FADE } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { SignOutSheet } from "@/features/auth/sign-out-sheet";
import { getPasskeys } from "@/features/journal/passkeys";
import { formatClock, formatDays } from "@/features/reminders/logic";
import { formatDayMonthFr, formatMonthFr, toLocalDate, todayLocal } from "@/lib/dates";
import { version } from "../../../package.json";
import { BirthDateSheet } from "./birth-date-sheet";
import { remindersSummary, statLabel } from "./logic";
import {
  CityRow,
  DeleteAccountSheet,
  EmailSheet,
  ExportSheet,
  InstallRow,
  JournalLockSheet,
  NameSheet,
  PasswordSheet,
  ThemeSheet,
  TimeZoneSheet,
} from "./profile-sheets";
import {
  countActiveReminders,
  getAccount,
  getBirthDate,
  getProfile,
  getProfileStats,
  getRoutineTimes,
} from "./queries";
import type { ProfileStats } from "./schemas";
import { InfoRow, LinkRow, ROW, RowContent, SettingsSection } from "./settings-list";

const COLUMN = "mx-auto w-full max-w-2xl";

export async function ProfileScreen() {
  const [profile, account, passkeys, birthDate] = await Promise.all([
    getProfile(),
    getAccount(),
    getPasskeys(),
    getBirthDate(),
  ]);
  const today = todayLocal(profile.timeZone);
  const [stats, routines, activeReminders] = await Promise.all([
    getProfileStats(today),
    getRoutineTimes(),
    countActiveReminders(),
  ]);
  const initial = profile.name.trim().charAt(0).toUpperCase() || "✦";

  return (
    <div className={COLUMN}>
      <header className="relative flex flex-col items-center pt-safe-10 pb-8 text-center">
        <div
          aria-hidden="true"
          className={cn(
            "absolute -inset-x-5 top-(--header-top,0px) -bottom-6 -z-10 bg-(image:--header-image) bg-cover bg-position-(--header-position) opacity-(--header-opacity)",
            HEADER_FADE,
            "lg:-inset-x-10 lg:mask-x-from-80%",
          )}
        />
        <span
          aria-hidden="true"
          className="flex size-24 items-center justify-center rounded-full bg-lavender font-display text-4xl text-foreground shadow-soft ring-4 ring-gold/70"
        >
          {initial}
        </span>
        <h1 className="mt-5 type-title wrap-anywhere">{profile.name || "Mon profil"}</h1>
        <p className="mt-1 wrap-anywhere text-muted-foreground">{account.email}</p>
        <p className="mt-3 rounded-full bg-lavender px-4 py-1.5 text-sm text-foreground">
          Membre depuis {formatMonthFr(toLocalDate(account.memberSince, profile.timeZone))}
        </p>
      </header>

      <div className="space-y-8">
        <Journey stats={stats} />

        <SettingsSection id="mon-compte" title="Mon compte">
          <NameSheet name={profile.name} />
          <li>
            <BirthDateSheet birthDate={birthDate} today={today} triggerClassName={ROW}>
              <RowContent
                icon={CakeIcon}
                label="Date de naissance"
                value={
                  birthDate
                    ? `${formatDayMonthFr(birthDate)} ${birthDate.slice(0, 4)}`
                    : "Facultative"
                }
              />
            </BirthDateSheet>
          </li>
          <EmailSheet email={account.email} pendingEmail={account.pendingEmail} />
          <PasswordSheet email={account.email} />
        </SettingsSection>

        <SettingsSection id="mon-univers" title="Mon univers">
          <ThemeSheet choice={profile.themeChoice} />
          <LinkRow
            href="/profil/rappels"
            icon={BellIcon}
            label="Rappels et notifications"
            value={remindersSummary(activeReminders)}
          />
          <TimeZoneSheet timeZone={profile.timeZone} />
          <CityRow city={profile.city?.name ?? null} />
        </SettingsSection>

        {routines.length > 0 && (
          <SettingsSection id="horaires" title="Horaires de mes routines">
            {routines.map((routine) => (
              <LinkRow
                key={routine.id}
                href={`/routines/${routine.id}`}
                label={routine.name}
                detail={formatDays(routine.days)}
                value={routine.time ? formatClock(routine.time) : "Sans horaire"}
              />
            ))}
          </SettingsSection>
        )}

        <SettingsSection id="mes-donnees" title="Mes données">
          <JournalLockSheet
            enabled={profile.journalLock}
            email={account.email}
            passkeys={passkeys}
          />
          <ExportSheet />
          <LinkRow
            href="/confidentialite?depuis=profil"
            icon={ShieldIcon}
            label="Confidentialité"
          />
        </SettingsSection>

        <SettingsSection id="aide" title="Aide">
          <InstallRow />
          <InfoRow icon={InfoIcon} label="À propos de Bloom" value={`Version ${version}`} />
        </SettingsSection>

        <SignOutSheet />
        <DeleteAccountSheet />
      </div>
    </div>
  );
}

const JOURNEY: {
  key: keyof ProfileStats;
  icon: ComponentType<{ className?: string }>;
  tone: string;
}[] = [
  { key: "activeDays", icon: MoonIcon, tone: "text-gold" },
  { key: "streak", icon: TrendingUpIcon, tone: "text-orchid" },
  { key: "flowers", icon: SparkleIcon, tone: "text-gold" },
];

function Journey({ stats }: { stats: ProfileStats }) {
  return (
    <section aria-labelledby="mon-voyage" className="space-y-3">
      <h2 id="mon-voyage" className="px-1 type-overline text-muted-foreground">
        Mon voyage
      </h2>
      <ul className="grid grid-cols-3 gap-3">
        {JOURNEY.map(({ key, icon: Icon, tone }) => (
          <li key={key}>
            <BloomCard className="flex h-full flex-col items-center px-2 py-4 text-center">
              <Icon aria-hidden="true" className={`size-5 ${tone}`} />
              <span className="mt-2 font-display text-3xl tabular-nums">{stats[key]}</span>
              <span className="mt-1 text-sm/5 text-muted-foreground">
                {statLabel(key, stats[key])}
              </span>
            </BloomCard>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProfileSkeleton() {
  return (
    <div className={COLUMN}>
      <SkeletonGroup>
        <div className="flex flex-col items-center pt-safe-10 pb-8">
          <Skeleton className="size-24 rounded-full" />
          <Skeleton className="mt-5 h-9 w-40" />
          <Skeleton className="mt-2 h-5 w-52" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-32 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="mt-8 h-44 rounded-3xl" />
        <Skeleton className="mt-8 h-44 rounded-3xl" />
      </SkeletonGroup>
    </div>
  );
}

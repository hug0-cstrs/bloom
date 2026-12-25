import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { ScreenHeader } from "@/components/bloom/layout";
import { buttonVariants } from "@/components/ui/button";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { getJournalLock } from "./lock";
import { OpenJournal } from "./lock-forms";
import { JournalGate } from "./lock-gate";
import { LockKeeper } from "./lock-keeper";
import { getPasskeys } from "./passkeys";

/** Monté par chaque coquille de l'app, seulement quand le verrou est mis. */
export async function JournalLockKeeper() {
  const { journalLock } = await getProfile();
  return journalLock && <LockKeeper />;
}

/** Fermé, `children` n'est pas rendu : rien du journal ne part vers l'appareil. */
export async function JournalLock({
  closed: Closed,
  children,
}: {
  closed: (props: { email: string }) => ReactNode;
  children: ReactNode;
}) {
  const { enabled, open, email } = await getJournalLock();
  if (!enabled) return children;
  const closed = <Closed email={email} />;
  return open ? <JournalGate closed={closed}>{children}</JournalGate> : closed;
}

async function ClosedCard({ email, heading: Heading }: { email: string; heading: "h1" | "h2" }) {
  const { device, here } = await getPasskeys();
  return (
    <BloomCard className="mx-auto w-full max-w-md space-y-6 p-6">
      <div className="flex flex-col items-center gap-5 text-center">
        {/* Agrandie : la marge de papier de l'aquarelle reste hors du rond. */}
        <div className="size-44 overflow-hidden rounded-full shadow-soft">
          <Illustration
            name="porte-jardin-crepuscule"
            sizes="300px"
            className="size-full scale-130 object-cover"
          />
        </div>
        <div className="space-y-1">
          <Heading className="type-section">Ton journal est fermé</Heading>
          <p className="text-balance text-muted-foreground">Tes pages t&apos;attendent derrière.</p>
        </div>
      </div>
      <OpenJournal email={email} device={here ? device : null} />
    </BloomCard>
  );
}

export function ClosedJournal({ email }: { email: string }) {
  return (
    <>
      <ScreenHeader illustration="theme" title="Mon journal" action={<MySpace />} />
      <ClosedCard email={email} heading="h2" />
    </>
  );
}

export function ClosedEntry({ email }: { email: string }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-safe-4 pb-safe-8 lg:max-w-2xl">
      <Link
        href="/journal"
        aria-label="Retour au journal"
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), "bg-card shadow-soft")}
      >
        <ChevronLeftIcon />
      </Link>
      <div className="flex flex-1 items-center py-6">
        <ClosedCard email={email} heading="h1" />
      </div>
    </div>
  );
}

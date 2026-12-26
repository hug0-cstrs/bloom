import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { buttonVariants } from "@/components/ui/button";
import { OpenJournal } from "./lock-forms";
import { getPasskeys } from "./passkeys";

export async function ClosedCard({
  email,
  heading: Heading,
}: {
  email: string;
  heading: "h1" | "h2";
}) {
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

import type { Metadata } from "next";
import { Suspense } from "react";
import { Ambience } from "@/components/bloom/ambience";
import { BackLink } from "@/components/bloom/back-link";
import { MoonScreen, MoonScreenSkeleton } from "@/features/moon/moon-screen";

export const metadata: Metadata = { title: "Lune" };

export default function MoonPage({ searchParams }: PageProps<"/grimoire/lune">) {
  return (
    <>
      <div className="relative flex min-h-11 items-center pt-safe-6 type-overline">
        {/* Autour de la lune, au-dessus de son nom. */}
        <Ambience className="-inset-x-5 top-0 h-72 lg:-inset-x-10" />
        <BackLink href="/grimoire">Grimoire</BackLink>
      </div>
      <Suspense fallback={<MoonScreenSkeleton />}>
        <MoonScreen searchParams={searchParams} />
      </Suspense>
    </>
  );
}

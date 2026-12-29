import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/bloom/back-link";
import { MoonScreen, MoonScreenSkeleton } from "@/features/moon/moon-screen";

export const metadata: Metadata = { title: "Lune" };

export default function MoonPage({ searchParams }: PageProps<"/grimoire/lune">) {
  return (
    <>
      <div className="flex min-h-11 items-center pt-safe-6 type-overline">
        <BackLink href="/grimoire">Grimoire</BackLink>
      </div>
      <Suspense fallback={<MoonScreenSkeleton />}>
        <MoonScreen searchParams={searchParams} />
      </Suspense>
    </>
  );
}

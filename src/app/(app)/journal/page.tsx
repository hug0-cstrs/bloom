import type { Metadata } from "next";
import { Suspense } from "react";
import { JournalScreen, JournalSkeleton } from "@/features/journal/journal-screen";

export const metadata: Metadata = { title: "Mon journal" };

export default function JournalPage({ searchParams }: PageProps<"/journal">) {
  return (
    <Suspense fallback={<JournalSkeleton />}>
      <JournalScreen searchParams={searchParams} />
    </Suspense>
  );
}

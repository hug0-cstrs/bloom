import type { Metadata } from "next";
import { Suspense } from "react";
import { JournalScreen, JournalSkeleton } from "@/features/journal/journal-screen";
import { ClosedJournal } from "@/features/journal/closed-journal";
import { JournalLock } from "@/features/journal/lock-screen";

export const metadata: Metadata = { title: "Mon journal" };

export default function JournalPage({ searchParams }: PageProps<"/journal">) {
  return (
    <Suspense fallback={<JournalSkeleton />}>
      <JournalLock closed={ClosedJournal}>
        <JournalScreen searchParams={searchParams} />
      </JournalLock>
    </Suspense>
  );
}

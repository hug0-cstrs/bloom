import type { Metadata } from "next";
import { Suspense } from "react";
import { EntryScreen, EntrySkeleton, PaperBackdrop } from "@/features/journal/entry-screen";
import { ClosedEntry } from "@/features/journal/closed-entry";
import { JournalLock } from "@/features/journal/lock-screen";

export const metadata: Metadata = { title: "Ma page" };

export default function EntryPage({ params, searchParams }: PageProps<"/journal/[id]">) {
  return (
    <>
      <PaperBackdrop />
      <Suspense fallback={<EntrySkeleton />}>
        <JournalLock closed={ClosedEntry}>
          <EntryScreen params={params} searchParams={searchParams} />
        </JournalLock>
      </Suspense>
    </>
  );
}

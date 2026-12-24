import type { Metadata } from "next";
import { Suspense } from "react";
import { EntryScreen, EntrySkeleton, PaperBackdrop } from "@/features/journal/entry-screen";

export const metadata: Metadata = { title: "Ma page" };

export default function EntryPage({ params, searchParams }: PageProps<"/journal/[id]">) {
  return (
    <>
      <PaperBackdrop />
      <Suspense fallback={<EntrySkeleton />}>
        <EntryScreen params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { RemindersScreen, RemindersSkeleton } from "@/features/reminders/reminders-screen";

export const metadata: Metadata = { title: "Rappels et notifications" };

export default function RemindersPage() {
  return (
    <Suspense fallback={<RemindersSkeleton />}>
      <RemindersScreen />
    </Suspense>
  );
}

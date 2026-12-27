import { Suspense, type ReactNode } from "react";
import { Sidebar, TabBar } from "@/components/bloom/app-shell";
import { PageBackdrop } from "@/components/bloom/layout";
import { KeepCopies } from "@/components/pwa/keep-copies";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { Toaster } from "@/components/ui/sonner";
import { JournalLockKeeper } from "@/features/journal/lock-screen";
import { OutboxProvider } from "@/features/offline/outbox-provider";
import { OutboxSession } from "@/features/offline/outbox-session";
import { RemindersIntro } from "@/features/onboarding/reminders-intro";
import { QuickAddContent, QuickAddSkeleton } from "@/features/quick-add/content";
import { QuickAdd } from "@/features/quick-add/quick-add";
import { RefreshOnReturn } from "@/features/today/refresh-on-return";

/** Coquille de l'app. Chaque page revérifie elle-même la session avec `requireUser()`. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <OutboxProvider>
      <a
        href="#contenu"
        className="sr-only z-50 rounded-full bg-primary font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-5 focus:py-3"
      >
        Aller au contenu
      </a>
      <PageBackdrop />
      <RefreshOnReturn />
      <Suspense>
        <KeepCopies />
      </Suspense>
      <Suspense>
        <OutboxSession />
      </Suspense>
      <Suspense>
        <JournalLockKeeper />
      </Suspense>
      <Suspense>
        <Sidebar />
      </Suspense>
      <div className="lg:pl-66">
        <main
          id="contenu"
          tabIndex={-1}
          className="mx-auto min-h-dvh max-w-[480px] px-5 pb-safe-32 outline-none lg:max-w-6xl lg:px-10 lg:pb-12"
        >
          <OfflineBanner />
          {children}
        </main>
      </div>
      <Suspense>
        <TabBar
          add={
            <QuickAdd>
              <Suspense fallback={<QuickAddSkeleton />}>
                <QuickAddContent />
              </Suspense>
            </QuickAdd>
          }
        />
      </Suspense>
      <RemindersIntro />
      <Toaster />
    </OutboxProvider>
  );
}

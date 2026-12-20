import { PageBackdrop } from "@/components/bloom/layout";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 pt-safe-6 pb-safe-6 text-center">
      <PageBackdrop />
      <p className="type-overline text-muted-foreground">Installation réussie</p>
      <h1 className="text-5xl font-medium">Bloom ✨</h1>
      <p className="max-w-sm text-muted-foreground">
        Ton planner, ton journal et ton grimoire enchanté. Le design arrive bientôt.
      </p>
    </main>
  );
}

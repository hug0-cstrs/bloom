export default function Home() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden px-6 text-center">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-linear-to-b from-sky via-lavender to-background"
      />
      <div className="relative flex flex-col items-center gap-4">
        <span className="text-sm font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Installation réussie
        </span>
        <h1 className="text-5xl font-medium">Bloom ✨</h1>
        <p className="max-w-sm text-muted-foreground">
          Ton planner, ton journal et ton grimoire enchanté. Le design arrive bientôt.
        </p>
      </div>
    </main>
  );
}

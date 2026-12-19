"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import { useState, type ReactNode } from "react";
import { DEFAULT_THEME, THEMES } from "@/lib/themes";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";

export function Providers({ nonce, children }: { nonce?: string; children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, refetchOnWindowFocus: true },
        },
      }),
  );

  return (
    <ThemeProvider
      nonce={nonce}
      attribute="data-theme"
      defaultTheme={DEFAULT_THEME}
      themes={THEMES.map((t) => t.id)}
      enableSystem={false}
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user" nonce={nonce}>
          {children}
          <RegisterServiceWorker />
        </MotionConfig>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

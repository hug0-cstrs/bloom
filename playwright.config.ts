import { defineConfig } from "@playwright/test";

const PORT = 3200;
const AUDIT = "audit/**";

/** Parcours sur le build de production : `pnpm build` d'abord, avec Supabase local démarré. */
export default defineConfig({
  testDir: "e2e",
  // Les deux tailles partagent le compte de démo, donc son thème.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    actionTimeout: 8_000,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    // Sans animation, l'audit axe mesure les couleurs finales.
    contextOptions: { reducedMotion: "reduce" },
    screenshot: "only-on-failure",
    // Un échec garde tout son déroulé : une page figée ne laisse pas de capture.
    trace: { mode: "retain-on-failure", screenshots: false, sources: false },
  },
  projects: [
    {
      name: "mobile",
      testIgnore: AUDIT,
      use: { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true },
    },
    { name: "desktop", testIgnore: AUDIT, use: { viewport: { width: 1280, height: 800 } } },
    // À la demande et chaque semaine : clavier sur tous les écrans, vitesse (`pnpm test:audit`).
    { name: "audit", testMatch: AUDIT },
  ],
  webServer: {
    command: `pnpm start -p ${PORT}`,
    url: `http://localhost:${PORT}/connexion`,
    reuseExistingServer: !process.env.CI,
  },
});

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { Providers } from "@/components/providers/providers";
import "./globals.css";

// Polices auto-hébergées : aucun appel à Google Fonts, ni au build ni chez l'utilisatrice.
const inter = localFont({
  variable: "--font-inter",
  display: "swap",
  src: [
    {
      path: "../../node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/inter/files/inter-latin-opsz-italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
});

const fraunces = localFont({
  variable: "--font-fraunces",
  display: "swap",
  src: [
    {
      path: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
});

export const metadata: Metadata = {
  title: { default: "Bloom", template: "%s · Bloom" },
  description: "Ton planner, ton journal et ton grimoire enchanté.",
  applicationName: "Bloom",
  appleWebApp: {
    capable: true,
    title: "Bloom",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f8f5ee",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Le nonce de la CSP change à chaque requête : aucune page ne peut être prérendue
// (décision D20). Les navigations dans l'app gardent leurs squelettes immédiats.
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="fr"
      data-theme="clair-de-lune"
      className={`${inter.variable} ${fraunces.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans antialiased">
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}

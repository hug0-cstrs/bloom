import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { NightKeeper } from "@/components/providers/night-keeper";
import { Providers } from "@/components/providers/providers";
import { InstallGuide } from "@/features/onboarding/install-guide";
import launchScreens from "@/lib/launch-screens.json";
import { getDeviceChoice, getDeviceTheme } from "@/lib/theme-cookie";
import { themeColor } from "@/lib/themes";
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
    startupImage: launchScreens.map(({ width, height, ratio }) => ({
      url: `/icons/launch-${width * ratio}x${height * ratio}.png`,
      media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-180.png" },
  formatDetection: { telephone: false },
};

export async function generateViewport(): Promise<Viewport> {
  return {
    themeColor: themeColor(await getDeviceTheme()),
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

// Le nonce de la CSP change à chaque requête : aucune page ne peut être prérendue
// (décision D20). Les navigations dans l'app gardent leurs squelettes immédiats.
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const choice = await getDeviceChoice();

  return (
    <html
      lang="fr"
      data-theme={await getDeviceTheme()}
      className={`${inter.variable} ${fraunces.variable} h-full`}
    >
      <body className="min-h-full">
        <Providers nonce={nonce}>
          {children}
          <InstallGuide />
          {choice.autoNight && <NightKeeper {...choice} />}
        </Providers>
      </body>
    </html>
  );
}

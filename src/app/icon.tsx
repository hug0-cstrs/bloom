import { ImageResponse } from "next/og";
import { MoonMark } from "@/components/pwa/moon-mark";

export const contentType = "image/png";

export function generateImageMetadata() {
  return [
    { id: "small", contentType, size: { width: 192, height: 192 } },
    { id: "large", contentType, size: { width: 512, height: 512 } },
  ];
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const size = (await id) === "small" ? 192 : 512;
  return new ImageResponse(<MoonMark size={size} />, { width: size, height: size });
}

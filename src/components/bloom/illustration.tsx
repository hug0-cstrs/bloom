import { cn } from "cn";
import illustrations from "@/lib/illustrations.json";

export type IllustrationName = keyof typeof illustrations;

const MOBILE_WIDTH = 800;

/** Aquarelle de `public/illustrations/`, décorative par défaut (`alt=""`). */
export function Illustration({
  name,
  alt = "",
  sizes = "(min-width: 480px) 480px, 100vw",
  priority = false,
  className,
}: {
  name: IllustrationName;
  alt?: string;
  sizes?: string;
  /** Image visible dès l'ouverture de l'écran. */
  priority?: boolean;
  className?: string;
}) {
  const { width, height } = illustrations[name];
  const srcSet = (format: "avif" | "webp") => {
    const full = `/illustrations/${name}.${format} ${width}w`;
    return width > MOBILE_WIDTH
      ? `/illustrations/${name}-${MOBILE_WIDTH}.${format} ${MOBILE_WIDTH}w, ${full}`
      : full;
  };

  return (
    <picture className="contents">
      <source type="image/avif" srcSet={srcSet("avif")} sizes={sizes} />
      <img
        src={`/illustrations/${name}.webp`}
        srcSet={srcSet("webp")}
        sizes={sizes}
        width={width}
        height={height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={cn("h-auto w-full", className)}
      />
    </picture>
  );
}

import { cn } from "cn";
import { Illustration, type IllustrationName } from "@/components/bloom/illustration";
import { imageUrl } from "@/features/inspiration/images";

/** Image d'un univers : celle choisie dans Inspiration, sinon son aquarelle. */
export function UniversePicture({
  cover,
  illustration,
  priority,
  className,
}: {
  cover: string | null;
  illustration: IllustrationName;
  priority?: boolean;
  className: string;
}) {
  if (!cover) {
    return (
      <Illustration
        name={illustration}
        priority={priority}
        sizes="(min-width: 480px) 480px, 100vw"
        className={className}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session.
    <img
      src={imageUrl(cover, "photo")}
      alt=""
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={cn("bg-muted dark:brightness-90", className)}
    />
  );
}

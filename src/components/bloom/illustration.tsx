import { cn } from "cn";
import illustrations from "@/lib/illustrations.json";

type FileName = keyof typeof illustrations;

/** `<nom>-nuit` n'est jamais demandée : `Illustration` la choisit seule. */
export type IllustrationName = Exclude<FileName, `${string}-nuit`>;

/** Aquarelle propre à un thème, à la place de celle de Clair de lune. */
export type ThemeIllustrations = { garden?: IllustrationName; night?: IllustrationName };

const MOBILE_WIDTH = 800;
const THUMB_WIDTH = 200;

/** Aquarelles claires sans version de nuit : adoucies en Nuit étoilée. */
const DAYLIGHT: readonly FileName[] = ["jardin-chaumiere", "lettre"];

/** Planche du grimoire : claire, donc adoucie la nuit. */
const isPlate = (name: FileName) => "plate" in illustrations[name];
/** Aquarelle montrée en petit dans les listes du grimoire. */
const hasThumb = (name: FileName) => "thumb" in illustrations[name];

function nightVersion(name: IllustrationName): FileName | undefined {
  const night = `${name}-nuit`;
  return night in illustrations ? (night as FileName) : undefined;
}

type PictureProps = {
  alt?: string;
  sizes?: string;
  /** Image visible dès l'ouverture de l'écran. */
  priority?: boolean;
  /** `sync` : l'image s'affiche avec le reste de l'écran, jamais après lui. */
  decoding?: "async" | "sync";
  className?: string;
};

/**
 * Aquarelle de `public/illustrations/`, décorative par défaut (`alt=""`). Elle suit le thème :
 * `themes` d'abord, sinon sa version `-nuit` quand elle existe.
 */
export function Illustration({
  name,
  themes = {},
  className,
  ...props
}: PictureProps & { name: IllustrationName; themes?: ThemeIllustrations }) {
  const garden = themes.garden;
  const night = themes.night ?? nightVersion(name);
  if (!garden && !night) return <Picture name={name} className={className} {...props} />;

  // Le CSS montre la bonne image, sans attendre le JavaScript. `lazy` : celles qui restent
  // cachées ne sont pas téléchargées.
  const picture = (file: FileName, visibility: string) => (
    <Picture name={file} lazy className={cn(className, visibility)} {...props} />
  );
  return (
    <>
      {picture(name, cn(garden && "garden:hidden", night && "dark:hidden"))}
      {garden && picture(garden, "hidden garden:block")}
      {night && picture(night, "hidden dark:block")}
    </>
  );
}

function Picture({
  name,
  alt = "",
  sizes = "(min-width: 480px) 480px, 100vw",
  priority = false,
  lazy = !priority,
  decoding = "async",
  className,
}: PictureProps & { name: FileName; lazy?: boolean }) {
  const { width, height } = illustrations[name];
  const srcSet = (format: "avif" | "webp") => {
    const full = `/illustrations/${name}.${format} ${width}w`;
    const smaller = [hasThumb(name) && THUMB_WIDTH, width > MOBILE_WIDTH && MOBILE_WIDTH];
    return smaller
      .filter((size) => size !== false)
      .map((size) => `/illustrations/${name}-${size}.${format} ${size}w`)
      .concat(full)
      .join(", ");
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
        loading={lazy ? "lazy" : "eager"}
        fetchPriority={priority ? "high" : undefined}
        decoding={decoding}
        className={cn(
          "h-auto w-full",
          (DAYLIGHT.includes(name) || isPlate(name)) && "dark:brightness-75",
          className,
        )}
      />
    </picture>
  );
}

import type { WeekSummary } from "./logic";

/** Portrait 4:5, à l'aise dans une galerie comme dans une conversation. */
const WIDTH = 1080;
const HEIGHT = 1350;
const MIDDLE = WIDTH / 2;
/** Filet doré ; l'aquarelle s'arrête contre lui. */
const FRAME = { x: 36, y: 36, width: WIDTH - 72, height: HEIGHT - 72, radius: 40 };
const SKY_BOTTOM = 600;
const ROW = { x: 90, width: WIDTH - 180 };
const FLOWER = { top: 372, height: 236 };
const MOOD_SIZE = 76;

/** Cadrage de l'aquarelle, comme à l'écran. */
const SCENES = {
  light: { src: "/illustrations/jardin-semaine.webp", x: 0.5, y: 0.35 },
  dark: { src: "/illustrations/jardin-nocturne.webp", x: 0.3, y: 0.5 },
};

type Colors = Record<"paper" | "ink" | "soft" | "gold", string>;
type Block = { height: number; draw: (top: number) => void };

/**
 * L'image du bilan, dessinée sur l'appareil : rien n'est envoyé. `page` donne les fleurs et les
 * météos déjà affichées, avec les couleurs du thème.
 */
export async function drawWeek(summary: WeekSummary, page: HTMLElement): Promise<File> {
  const style = getComputedStyle(document.body);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const colors: Colors = {
    paper: read("--card"),
    ink: read("--foreground"),
    soft: read("--muted-foreground"),
    gold: read("--gold"),
  };
  const display = read("--font-fraunces") || "serif";
  const sans = read("--font-inter") || "sans-serif";
  const scene = SCENES[style.colorScheme === "dark" ? "dark" : "light"];

  const [sky, flowers, moods] = await Promise.all([
    loadImage(scene.src),
    Promise.all(
      [...page.querySelectorAll<SVGSVGElement>("[data-flowers] svg")].map((svg) =>
        copySvg(svg, FLOWER.height),
      ),
    ),
    Promise.all(
      [...page.querySelectorAll("[data-moods] li")].map((day) => {
        const icon = day.querySelector("svg");
        return icon && copySvg(icon, MOOD_SIZE);
      }),
    ),
    loadFont(500, display),
    loadFont(600, sans),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.imageSmoothingQuality = "high";
  context.textAlign = "center";

  const write = (text: string, x: number, y: number, font: string, color: string, max: number) => {
    context.font = font;
    context.fillStyle = color;
    context.fillText(text, x, y, max);
  };
  const column = (index: number, count: number) => ROW.x + ((index + 0.5) * ROW.width) / count;

  context.fillStyle = colors.paper;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  drawSky(context, sky, scene, colors.paper);

  flowers.forEach((flower, index) => {
    const x = column(index, flowers.length);
    context.drawImage(flower, x - flower.width / 2, FLOWER.top, flower.width, flower.height);
    write(summary.days[index]!, x, 646, `600 26px ${sans}`, colors.ink, 120);
  });

  const blocks: Block[] = [
    {
      height: 116,
      draw: (top) => {
        write(summary.label, MIDDLE, top + 28, `600 28px ${sans}`, colors.soft, ROW.width);
        write(summary.title, MIDDLE, top + 100, `500 62px ${display}`, colors.ink, ROW.width);
      },
    },
  ];
  if (summary.mood) {
    const mood = summary.mood;
    blocks.push({
      height: 132,
      draw: (top) => {
        moods.forEach((icon, index) => {
          const x = column(index, moods.length);
          if (icon) return context.drawImage(icon, x - icon.width / 2, top);
          context.fillStyle = colors.soft;
          context.beginPath();
          context.arc(x, top + MOOD_SIZE / 2, 5, 0, Math.PI * 2);
          context.fill();
        });
        write(mood, MIDDLE, top + 122, `400 32px ${sans}`, colors.ink, ROW.width);
      },
    });
  }
  if (summary.figures.length > 0) {
    blocks.push({
      height: 124,
      draw: (top) =>
        summary.figures.forEach(({ name, value, detail }, index, { length }) => {
          const x = column(index, length);
          const max = ROW.width / length - 24;
          write(name, x, top + 24, `600 26px ${sans}`, colors.soft, max);
          write(value, x, top + 80, `500 50px ${display}`, colors.ink, max);
          write(detail, x, top + 120, `400 28px ${sans}`, colors.soft, max);
        }),
    });
  }
  spread(blocks, flowers.length > 0 ? 664 : SKY_BOTTOM, 1240);

  write("Bloom", MIDDLE, 1282, `500 36px ${display}`, colors.ink, ROW.width);
  context.strokeStyle = colors.gold;
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(FRAME.x, FRAME.y, FRAME.width, FRAME.height, FRAME.radius);
  context.stroke();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) throw new Error("No image");
  return new File([blob], `bloom-semaine-${summary.monday}.jpg`, { type: "image/jpeg" });
}

/** La même couleur, transparente. Le build raccourcit `#ffffff` en `#fff`. */
export function transparent(hex: string): string {
  const [, short] = /^#([0-9a-f]{3})$/i.exec(hex) ?? [];
  return `${short ? `#${short.replace(/./g, "$&$&")}` : hex}00`;
}

/** L'aquarelle remplit le haut du cadre, puis se fond dans le papier. */
function drawSky(
  context: CanvasRenderingContext2D,
  sky: HTMLImageElement,
  { x, y }: { x: number; y: number },
  paper: string,
) {
  const height = SKY_BOTTOM - FRAME.y;
  const scale = Math.max(FRAME.width / sky.naturalWidth, height / sky.naturalHeight);
  const [cutWidth, cutHeight] = [FRAME.width / scale, height / scale];
  context.save();
  context.beginPath();
  context.roundRect(FRAME.x, FRAME.y, FRAME.width, FRAME.height, FRAME.radius);
  context.clip();
  context.drawImage(
    sky,
    (sky.naturalWidth - cutWidth) * x,
    (sky.naturalHeight - cutHeight) * y,
    cutWidth,
    cutHeight,
    FRAME.x,
    FRAME.y,
    FRAME.width,
    height,
  );
  const fade = context.createLinearGradient(0, FRAME.y + height * 0.45, 0, SKY_BOTTOM);
  fade.addColorStop(0, transparent(paper));
  fade.addColorStop(1, paper);
  context.fillStyle = fade;
  context.fillRect(FRAME.x, FRAME.y, FRAME.width, height + 1);
  context.restore();
}

/** Répartit les blocs entre `top` et `bottom`, avec le même espace partout. */
function spread(blocks: Block[], top: number, bottom: number) {
  const total = blocks.reduce((sum, { height }) => sum + height, 0);
  const gap = (bottom - top - total) / (blocks.length + 1);
  blocks.reduce((y, { height, draw }) => {
    draw(y);
    return y + height + gap;
  }, top + gap);
}

const INK = [
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
] as const;
/** Autour du dessin, en unités du SVG : les pétales débordent un peu. */
const MARGIN = 4;

/** Copie un SVG affiché en image, avec ses couleurs calculées : les classes n'y suivraient pas. */
function copySvg(svg: SVGSVGElement, height: number): Promise<HTMLImageElement> {
  // Une fleur en train de s'ouvrir se dessine ouverte.
  for (const animation of svg.getAnimations({ subtree: true })) {
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
  }
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const copies = [copy, ...copy.querySelectorAll("*")];
  [svg, ...svg.querySelectorAll("*")].forEach((source, index) => {
    const style = getComputedStyle(source);
    const target = copies[index]!;
    target.removeAttribute("class");
    target.removeAttribute("style");
    for (const name of INK) target.setAttribute(name, style.getPropertyValue(name));
  });
  const box = svg.viewBox.baseVal;
  const [boxWidth, boxHeight] = [box.width + MARGIN * 2, box.height + MARGIN * 2];
  copy.setAttribute("viewBox", `${box.x - MARGIN} ${box.y - MARGIN} ${boxWidth} ${boxHeight}`);
  copy.setAttribute("width", String((height * boxWidth) / boxHeight));
  copy.setAttribute("height", String(height));
  const xml = new XMLSerializer().serializeToString(copy);
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`);
}

/**
 * Sans cela, un canvas écrit avec la police de secours. Seule la première famille est demandée :
 * la suivante est `local(Arial)`, absente d'Android, et son échec ferait tout échouer.
 */
export async function loadFont(weight: number, families: string): Promise<void> {
  const [family] = families.split(",");
  await document.fonts.load(`${weight} 40px ${family}`).catch(() => undefined);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unreadable image"));
    image.src = src;
  });
}

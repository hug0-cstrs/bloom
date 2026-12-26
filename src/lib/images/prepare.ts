import { IMAGE_SIDE, MAX_IMAGE_BYTES, THUMB_SIDE } from "./limits";

export type PreparedImage = {
  photo: Blob;
  thumb: Blob;
  /** Vignette à montrer tout de suite, pendant l'envoi. */
  preview: string;
  /** Largeur divisée par hauteur. */
  ratio: number;
};

const QUALITIES = [0.82, 0.7, 0.55];

/**
 * Réduit une image sur l'appareil, avant tout envoi. La redessiner la remet dans le bon sens et
 * laisse de côté ses métadonnées, dont la position GPS. Échoue si l'image est illisible.
 */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const photo = await encode(draw(image, IMAGE_SIDE));
    const thumb = await encode(draw(image, THUMB_SIDE));
    return {
      photo,
      thumb,
      preview: await toDataUrl(thumb),
      ratio: image.naturalWidth / image.naturalHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(image: HTMLImageElement, side: number): HTMLCanvasElement {
  const { naturalWidth, naturalHeight } = image;
  const scale = Math.min(1, side / Math.max(naturalWidth, naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  // Le JPEG n'a pas de transparence : sans fond, elle deviendrait noire.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const quality of QUALITIES) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (blob && blob.size <= MAX_IMAGE_BYTES) return blob;
  }
  throw new Error("Image too heavy");
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

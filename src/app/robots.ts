import type { MetadataRoute } from "next";

/** Espace personnel et privé : rien à indexer. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}

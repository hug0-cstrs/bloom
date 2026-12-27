/** Chaque fiche décrit son contenu ; `features/grimoire/library.ts` le valide. */
declare module "*.mdx" {
  const Content: import("mdx/types").MDXContent;
  export default Content;
  export const fiche: unknown;
}

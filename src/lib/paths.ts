/** Prefix public asset paths for GitHub Pages project sites. */
export function assetPath(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  if (!path) return base || "/";
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

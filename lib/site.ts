/** Canonical origin of the site, without a trailing slash. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const preview = process.env.VERCEL_URL;
  const origin = explicit
    ? explicit
    : production
      ? `https://${production}`
      : preview
        ? `https://${preview}`
        : "http://localhost:3000";
  return origin.replace(/\/+$/, "");
}

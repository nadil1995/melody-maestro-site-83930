import type { Plugin } from "vite";
import { REGIONS, isRegionId, type RegionConfig } from "../src/config/regions";

/**
 * index.html is written for the UK site (www.lflauto.co.uk). This plugin turns
 * it into the head for the region being built:
 *
 *  - every site gets hreflang links to all sites (after the canonical link)
 *  - other regions get their own origin in every URL, their own title,
 *    description, Open Graph/Twitter text and locale, and no UK geo tags
 *
 * scripts/prerender.mjs then reads the canonical origin from the built
 * index.html, so per-page files, sitemap.xml, robots.txt and llms.txt follow.
 */

export const UK_ORIGIN = REGIONS.uk.siteUrl;

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const hreflangLinks = (): string =>
  [
    ...Object.values(REGIONS).flatMap((alt) =>
      alt.hreflang.map((lang) => `<link rel="alternate" hreflang="${lang}" href="${alt.siteUrl}/" />`),
    ),
    `<link rel="alternate" hreflang="x-default" href="${REGIONS.global.siteUrl}/" />`,
  ].join("\n    ");

const setMeta = (html: string, attr: "name" | "property", key: string, value: string) =>
  html.replace(
    new RegExp(`<meta ${attr}="${key.replace(/[.:]/g, "\\$&")}"\\s+content="[^"]*"\\s*/>`),
    `<meta ${attr}="${key}" content="${escAttr(value)}" />`,
  );

export const transformHead = (html: string, r: RegionConfig): string => {
  let out = html;

  if (r.siteUrl !== UK_ORIGIN) {
    out = out.split(UK_ORIGIN).join(r.siteUrl);
    out = out.replace(/<title>[^<]*<\/title>/, `<title>${escText(r.seo.title)}</title>`);
    out = setMeta(out, "name", "description", r.seo.description);
    out = setMeta(out, "property", "og:title", r.seo.ogTitle);
    out = setMeta(out, "property", "og:description", r.seo.ogDescription);
    out = setMeta(out, "property", "og:locale", r.seo.ogLocale);
    out = setMeta(out, "property", "twitter:title", r.seo.ogTitle);
    out = setMeta(out, "property", "twitter:description", r.seo.ogDescription);
    if (!r.seo.geo) {
      out = out.replace(/\s*<meta name="(geo\.region|geo\.placename|geo\.position|ICBM)"[^>]*\/>/g, "");
    }
  }

  out = out.replace(/(<link rel="canonical" href="[^"]*" \/>)/, `$1\n    ${hreflangLinks()}`);
  return out;
};

export const regionHtml = (regionId: string | undefined): Plugin => {
  const r = REGIONS[isRegionId(regionId) ? regionId : "uk"];
  return {
    name: "lflauto-region-html",
    transformIndexHtml: (html) => transformHead(html, r),
  };
};

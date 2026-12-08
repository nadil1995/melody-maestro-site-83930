import type { Plugin } from "vite";
import { REGIONS, isRegionId, type RegionConfig } from "../src/config/regions";

/** Routes listed in sitemap.xml. Keep in sync with src/App.tsx. */
const ROUTES = ["/", "/about", "/portfolio", "/gallery", "/contact"];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const schemaFor = (r: RegionConfig) => ({
  "@context": "https://schema.org",
  "@type": "MusicSchool",
  name: "LF Flauto - Professional Flute Lessons",
  description: r.seo.description,
  url: r.siteUrl,
  email: r.contact.email,
  ...(r.contact.phone ? { telephone: r.contact.phone } : {}),
  ...(r.id === "uk"
    ? {
        address: {
          "@type": "PostalAddress",
          addressLocality: "Croydon",
          addressRegion: "London",
          addressCountry: "GB",
        },
        geo: { "@type": "GeoCoordinates", latitude: "51.376165", longitude: "-0.098234" },
      }
    : {}),
  areaServed: r.areasServed.map((a) => ({ "@type": a.type, name: a.name })),
  instructor: {
    "@type": "Person",
    name: "Lashikala Hettiarachchi",
    jobTitle: "Professional Flautist & Music Teacher",
    description: "LTCL and Visharad qualified flautist specializing in Western and Indian classical music",
    alumniOf: [
      { "@type": "EducationalOrganization", name: "University for the Creative Arts" },
      { "@type": "EducationalOrganization", name: "University of the Visual and Performing Arts, Sri Lanka" },
    ],
  },
  offers: [
    ["Western Flute Lessons", "Professional Western classical flute instruction for all levels"],
    ["Indian Flute (Bansuri) Lessons", "Traditional Indian flute lessons in North Indian classical style"],
    ["Music Theory Lessons", "Comprehensive music theory instruction"],
    ["Online Flute Lessons", "Virtual flute lessons available worldwide"],
  ].map(([name, description]) => ({
    "@type": "Offer",
    itemOffered: { "@type": "Service", name, description },
  })),
  availableLanguage: ["English"],
  image: `${r.siteUrl}/og-image.jpg`,
});

export const headFor = (r: RegionConfig): string => {
  const s = r.seo;
  const lines = [
    `<title>${esc(s.title)}</title>`,
    `<meta name="description" content="${esc(s.description)}" />`,
    `<meta name="keywords" content="${esc(s.keywords)}" />`,
    `<meta name="author" content="Lashikala Hettiarachchi - Professional Flautist" />`,
    ...(s.geo
      ? [
          `<meta name="geo.region" content="${s.geo.region}" />`,
          `<meta name="geo.placename" content="${esc(s.geo.placename)}" />`,
          `<meta name="geo.position" content="${s.geo.position}" />`,
          `<meta name="ICBM" content="${s.geo.position.replace(";", ", ")}" />`,
        ]
      : []),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${r.siteUrl}" />`,
    `<meta property="og:title" content="${esc(s.ogTitle)}" />`,
    `<meta property="og:description" content="${esc(s.ogDescription)}" />`,
    `<meta property="og:image" content="${r.siteUrl}/og-image.jpg" />`,
    `<meta property="og:locale" content="${s.ogLocale}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(s.ogTitle)}" />`,
    `<meta name="twitter:description" content="${esc(s.ogDescription)}" />`,
    `<meta name="twitter:image" content="${r.siteUrl}/og-image.jpg" />`,
    `<link rel="canonical" href="${r.siteUrl}/" />`,
    // hreflang: every site lists all alternates, including itself.
    ...Object.values(REGIONS).flatMap((alt) =>
      alt.hreflang.map((lang) => `<link rel="alternate" hreflang="${lang}" href="${alt.siteUrl}/" />`),
    ),
    `<link rel="alternate" hreflang="x-default" href="${REGIONS.global.siteUrl}/" />`,
    `<script type="application/ld+json">${JSON.stringify(schemaFor(r))}</script>`,
  ];
  return lines.join("\n    ");
};

export const sitemapFor = (r: RegionConfig): string =>
  [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...ROUTES.map((p) => `  <url><loc>${r.siteUrl}${p}</loc></url>`),
    `</urlset>`,
    ``,
  ].join("\n");

export const robotsFor = (r: RegionConfig): string =>
  `User-agent: *\nAllow: /\n\nSitemap: ${r.siteUrl}/sitemap.xml\n`;

/** Injects the region's <head> tags and emits robots.txt + sitemap.xml. */
export const regionHtml = (regionId: string | undefined): Plugin => {
  const r = REGIONS[isRegionId(regionId) ? regionId : "uk"];
  return {
    name: "lflauto-region-html",
    transformIndexHtml: (html) => html.replace("<!--region-head-->", headFor(r)),
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapFor(r) });
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsFor(r) });
    },
  };
};

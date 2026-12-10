/**
 * Per-region settings for the two sites built from this codebase.
 *
 *   uk     -> https://www.lflauto.co.uk  (UK visitors)
 *   global -> https://www.lflauto.com    (Sri Lanka and the rest of the world)
 *
 * Edit text, contact details and SEO here. Every push to main rebuilds both sites.
 * This file must not use `import.meta.env`, because vite.config.ts imports it too.
 */

export type RegionId = "uk" | "global";

export interface RegionConfig {
  id: RegionId;
  /** Canonical origin, no trailing slash. */
  siteUrl: string;
  /** Label shown in the footer site switcher. */
  switcherLabel: string;
  /** BCP-47 language tags this site is the hreflang target for. */
  hreflang: string[];
  seo: {
    title: string;
    description: string;
    keywords: string;
    ogTitle: string;
    ogDescription: string;
    ogLocale: string;
    geo?: { region: string; placename: string; position: string };
  };
  /** Short line under the hero heading. */
  /** Gold line under the name in the hero. */
  heroSubtitle: string;
  /** Paragraph under the subtitle in the hero. */
  heroTagline: string;
  /** Hero button label (it scrolls to the contact form). */
  heroCta: string;
  /** Location line in the contact card. */
  serviceArea: string;
  /** Prefix for in-person lesson descriptions in the Services section. */
  lessonArea: string;
  contact: {
    email: string;
    /** Leave empty to hide the phone row. */
    phone: string;
    phonePlaceholder: string;
  };
  /** Areas listed in schema.org `areaServed`. */
  areasServed: { type: "City" | "County" | "Country"; name: string }[];
}

const shared = {
  email: "madhuhettiarachchi4@gmail.com",
};

export const REGIONS: Record<RegionId, RegionConfig> = {
  uk: {
    id: "uk",
    siteUrl: "https://www.lflauto.co.uk",
    switcherLabel: "UK site",
    hreflang: ["en-GB"],
    seo: {
      title:
        "Flute Lessons Croydon, London, Surrey | Western & Indian Flute Teacher | Professional Flautist",
      description:
        "Professional flautist in Croydon, London & Surrey offering Western flute and Indian flute lessons. Expert in classical music, LTCL qualified. Online and in-person flute tuition available. Book your lesson today.",
      keywords:
        "flute lessons Croydon, flute teacher London, flute lessons Surrey, Indian flute lessons, Western flute teacher, bansuri lessons, classical flute Croydon, music lessons London, flute tuition Surrey, professional flautist",
      ogTitle: "Flute Lessons Croydon, London, Surrey | Western & Indian Flute Teacher",
      ogDescription:
        "Professional flautist offering Western flute and Indian flute lessons in Croydon, London & Surrey. LTCL qualified. Online and in-person tuition available.",
      ogLocale: "en_GB",
      geo: { region: "GB-LND", placename: "Croydon, London", position: "51.376165;-0.098234" },
    },
    heroSubtitle: "Intercultural Flautist & Composer",
    heroTagline:
      "Sri Lankan flautist, holding MA, BPA, LTCL and Visharad qualifications. Available for event performances, private tuition and flute-based mindfulness sessions.",
    heroCta: "Book Me Online",
    serviceArea:
      "Serving Croydon, London, Surrey and surrounding areas. Online lessons available worldwide",
    lessonArea: "in Croydon, London & Surrey",
    contact: {
      email: shared.email,
      phone: "",
      phonePlaceholder: "+44 7XXX XXX XXX",
    },
    areasServed: [
      { type: "City", name: "Croydon" },
      { type: "City", name: "London" },
      { type: "City", name: "Caterham" },
      { type: "City", name: "Banstead" },
      { type: "County", name: "Surrey" },
    ],
  },

  // TODO(Nadil): confirm the wording, phone/WhatsApp number and any in-person
  // lessons in Sri Lanka for the global site.
  global: {
    id: "global",
    siteUrl: "https://www.lflauto.com",
    switcherLabel: "International site",
    hreflang: ["en", "en-LK"],
    seo: {
      title: "Online Flute Lessons | Western & Indian Flute (Bansuri) | Professional Flautist",
      description:
        "Online Western flute and Indian flute (bansuri) lessons with an LTCL and Visharad qualified professional flautist. Lessons for students in Sri Lanka and worldwide. Book your lesson today.",
      keywords:
        "online flute lessons, flute lessons Sri Lanka, bansuri lessons online, Indian flute lessons, Western flute teacher, flute teacher Colombo, music lessons online, professional flautist",
      ogTitle: "Online Flute Lessons | Western & Indian Flute Teacher",
      ogDescription:
        "Online Western flute and Indian flute (bansuri) lessons for students in Sri Lanka and worldwide. LTCL and Visharad qualified.",
      ogLocale: "en_US",
    },
    heroSubtitle: "Intercultural Flautist & Composer",
    heroTagline:
      "Sri Lankan flautist, holding MA, BPA, LTCL and Visharad qualifications. Available for event performances, private tuition and flute-based mindfulness sessions.",
    heroCta: "Book a Class",
    serviceArea: "Online lessons for students in Sri Lanka and worldwide",
    lessonArea: "online, for students in Sri Lanka and worldwide,",
    contact: {
      email: shared.email,
      phone: "",
      phonePlaceholder: "+94 7X XXX XXXX",
    },
    areasServed: [
      { type: "Country", name: "Sri Lanka" },
      { type: "Country", name: "Worldwide" },
    ],
  },
};

export const isRegionId = (value: unknown): value is RegionId =>
  value === "uk" || value === "global";

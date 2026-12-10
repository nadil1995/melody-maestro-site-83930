/**
 * Per-region settings for the two sites built from this codebase.
 *
 *   uk     -> https://www.lflauto.co.uk  Global site: online lessons for anyone, anywhere.
 *   global -> https://www.lflauto.com    Sri Lanka site: in-person classes and event performances
 *                                        in Sri Lanka (plus online lessons).
 *
 * The ids are historical ("uk" is the .co.uk build); what each site is for is set here.
 * Visitors in Sri Lanka are sent to .com and everyone else to .co.uk by
 * infra/cloudfront/geo-router.js.
 *
 * Edit text, contact details and SEO here. Every push to main rebuilds both sites.
 * This file must not use `import.meta.env`, because vite.config.ts imports it too.
 */

export type RegionId = "uk" | "global";

export interface RegionConfig {
  id: RegionId;
  /** Canonical origin, no trailing slash. */
  siteUrl: string;
  /** Label shown in the footer site switcher, after "Go to the". */
  switcherLabel: string;
  /** BCP-47 language tags this site is the hreflang target for. */
  hreflang: string[];
  /** This site is the hreflang x-default (the site for everyone not matched above). */
  isDefault: boolean;
  /** Show in-person services (physical classes, event performances). Only true for Sri Lanka. */
  inPerson: boolean;
  seo: {
    title: string;
    description: string;
    keywords: string;
    ogTitle: string;
    ogDescription: string;
    ogLocale: string;
    /** geo.* meta tags. Leave out for a site with no physical location. */
    geo?: { region: string; placename: string };
  };
  /** Gold line under the name in the hero. */
  heroSubtitle: string;
  /** Paragraph under the subtitle in the hero. */
  heroTagline: string;
  /** Hero button label (it scrolls to the contact form). */
  heroCta: string;
  /** Location line in the contact card. */
  serviceArea: string;
  /** Inserted into the lesson descriptions in the Services section. */
  lessonArea: string;
  /** Shown under the lesson hours in the contact section. */
  hoursNote: string;
  contact: {
    email: string;
    /** Leave empty to hide the phone row. */
    phone: string;
    phonePlaceholder: string;
  };
  /** Areas listed in schema.org `areaServed`. */
  areasServed: { type: "City" | "County" | "Country" | "Place"; name: string }[];
}

const shared = {
  email: "madhuhettiarachchi4@gmail.com",
};

export const REGIONS: Record<RegionId, RegionConfig> = {
  uk: {
    id: "uk",
    siteUrl: "https://www.lflauto.co.uk",
    switcherLabel: "online lessons site (worldwide)",
    hreflang: ["en"],
    isDefault: true,
    inPerson: false,
    seo: {
      title: "Online Flute Lessons Worldwide | Western Flute & Bansuri | LF Flauto",
      description:
        "Live online Western flute and Indian flute (bansuri) lessons with Lashikala Hettiarachchi, an MA, LTCL and Visharad qualified professional flautist. Music theory and flute-based mindfulness sessions too. Students of all ages and levels, anywhere in the world.",
      keywords:
        "online flute lessons, online flute teacher, learn flute online, online bansuri lessons, Indian flute lessons online, Western flute lessons online, flute lessons for beginners, flute lessons for adults, ABRSM flute online, Trinity flute exam preparation, Visharad exam preparation, online music theory lessons, Lashikala Hettiarachchi, LF Flauto",
      ogTitle: "Online Flute Lessons Worldwide | Lashikala Hettiarachchi",
      ogDescription:
        "Live online Western flute and bansuri lessons, music theory and mindfulness sessions, for students anywhere in the world. LTCL and Visharad qualified.",
      ogLocale: "en_GB",
    },
    heroSubtitle: "Intercultural Flautist & Composer",
    heroTagline:
      "Sri Lankan flautist, holding MA, BPA, LTCL and Visharad qualifications. Live online flute lessons, music theory and flute-based mindfulness sessions for students anywhere in the world.",
    heroCta: "Enquire About Online Lessons",
    serviceArea: "Online lessons for students anywhere in the world, taught live from Sri Lanka",
    lessonArea: "online, for students anywhere in the world,",
    hoursNote: "Times are Sri Lanka time (GMT+5:30). Other times can be arranged for your time zone.",
    contact: {
      email: shared.email,
      phone: "",
      phonePlaceholder: "Include your country code",
    },
    areasServed: [{ type: "Place", name: "Worldwide (online)" }],
  },

  // TODO(Nadil): add the city or venue for in-person classes, and a phone/WhatsApp number.
  global: {
    id: "global",
    siteUrl: "https://www.lflauto.com",
    switcherLabel: "Sri Lanka site (classes and events)",
    hreflang: ["en-LK"],
    isDefault: false,
    inPerson: true,
    seo: {
      title: "Flute Classes & Event Performances in Sri Lanka | Western Flute & Bansuri | LF Flauto",
      description:
        "Flute classes in Sri Lanka with Lashikala Hettiarachchi, an MA, LTCL and Visharad qualified professional flautist. Western flute and bansuri lessons, music theory, and live flute performances for weddings and events. Online lessons available.",
      keywords:
        "flute classes Sri Lanka, flute lessons Sri Lanka, flute teacher Sri Lanka, flute teacher Colombo, bansuri classes Sri Lanka, Indian flute lessons Sri Lanka, Western flute lessons Sri Lanka, flautist for weddings Sri Lanka, live flute music events Sri Lanka, Visharad exam preparation, Trinity flute exam Sri Lanka, Lashikala Hettiarachchi, LF Flauto",
      ogTitle: "Flute Classes & Event Performances in Sri Lanka | Lashikala Hettiarachchi",
      ogDescription:
        "Western flute and bansuri classes, music theory and live flute performances for events in Sri Lanka. LTCL and Visharad qualified.",
      ogLocale: "en_US",
      geo: { region: "LK", placename: "Sri Lanka" },
    },
    heroSubtitle: "Intercultural Flautist & Composer",
    heroTagline:
      "Sri Lankan flautist, holding MA, BPA, LTCL and Visharad qualifications. Available for event performances, private tuition and flute-based mindfulness sessions.",
    heroCta: "Book a Class",
    serviceArea: "In-person classes and event performances in Sri Lanka. Online lessons also available.",
    lessonArea: "in Sri Lanka, in person or online,",
    hoursNote: "Times are Sri Lanka time.",
    contact: {
      email: shared.email,
      phone: "",
      phonePlaceholder: "+94 7X XXX XXXX",
    },
    areasServed: [{ type: "Country", name: "Sri Lanka" }],
  },
};

export const isRegionId = (value: unknown): value is RegionId =>
  value === "uk" || value === "global";

/**
 * Repertoire showcase and student reviews.
 *
 * Both are plain JSON arrays in the content bucket, edited from the admin
 * Data tab (src/components/DataManager.tsx) like performances and awards:
 *   content/data/repertoire.json
 *   content/data/reviews.json
 */
import { useEffect, useState } from "react";
import { CONTENT_BASE } from "@/lib/contentApi";
import { region } from "@/config/region";

export const REPERTOIRE_KEY = "data/repertoire.json";
export const REVIEWS_KEY = "data/reviews.json";

export const REPERTOIRE_CATEGORIES = [
  "Western Classical",
  "Indian Classical",
  "Sri Lankan Pop",
  "Western Pop",
  "Bollywood",
] as const;

export type RepertoireCategory = (typeof REPERTOIRE_CATEGORIES)[number];

export interface RepertoireItem {
  title: string;
  /** Composer, artist or film. */
  artist: string;
  category: RepertoireCategory | string;
  /** Optional subtopic within the category, e.g. "Flute and Piano". */
  subcategory?: string;
  description: string;
  /** YouTube or other recording link. */
  link: string;
  /** No longer shown; kept for older entries. */
  image?: string;
}

/** Which site shows a review. */
export type ReviewSite = "both" | "uk" | "global";

export const REVIEW_SITE_OPTIONS: { value: ReviewSite; label: string }[] = [
  { value: "both", label: "Both sites" },
  { value: "uk", label: "lflauto.co.uk only (online lessons)" },
  { value: "global", label: "lflauto.com only (Sri Lanka)" },
];

export interface Review {
  name: string;
  /** e.g. "Bansuri student, Colombo" or "Online student, Canada". */
  detail: string;
  /** "1" to "5". */
  rating: string;
  review: string;
  date: string;
  image: string;
  site: ReviewSite | string;
  /** "hidden" keeps it off the site. Missing means published. */
  status?: "published" | "hidden" | string;
  /** "share-link" for testimonials sent through the public form. */
  source?: string;
  createdAt?: string;
}

async function fetchList<T>(key: string): Promise<T[]> {
  try {
    const res = await fetch(`${CONTENT_BASE}/${key}?t=${Date.now()}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export const fetchRepertoire = () =>
  fetchList<RepertoireItem>(REPERTOIRE_KEY).then((items) => items.filter((i) => i.title?.trim()));

/** Reviews for the site this bundle was built for. */
export const fetchReviews = () =>
  fetchList<Review>(REVIEWS_KEY).then((items) =>
    items.filter(
      (r) => r.review?.trim() && r.status !== "hidden" && (!r.site || r.site === "both" || r.site === region.id),
    ),
  );

export function reviewRating(r: Review): number {
  const n = Math.round(Number(r.rating));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : 5;
}

/** Load a list once; `null` while loading. */
export function useContentList<T>(load: () => Promise<T[]>): T[] | null {
  const [items, setItems] = useState<T[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    load().then((data) => {
      if (!cancelled) setItems(data);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return items;
}

import { REGIONS, isRegionId, type RegionConfig } from "./regions";

const requested = import.meta.env.VITE_REGION;

/** The region this bundle was built for. Set with VITE_REGION=uk|global (default: uk). */
export const region: RegionConfig = REGIONS[isRegionId(requested) ? requested : "uk"];

/** The other site, for the footer switcher. */
export const otherRegion: RegionConfig = region.id === "uk" ? REGIONS.global : REGIONS.uk;

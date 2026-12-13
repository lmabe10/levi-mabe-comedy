import excludedShowsJson from '../../../content/excluded-shows.json';
import type { ApiShow } from '@/types/shows-api';

export type ExcludedShow = {
  /** First night of the run, YYYY-MM-DD (matches Jeff API startDate). */
  startDate: string;
  /** City name only, e.g. "Ottawa" or "St. Catharines". */
  city?: string;
  /** Venue name, e.g. "Yuk Yuk's". */
  venue?: string;
};

type ExcludedShowsFile = {
  _comment?: string;
  shows?: ExcludedShow[];
};

const excludedShowsFile = excludedShowsJson as ExcludedShowsFile;

export const EXCLUDED_SHOWS: ExcludedShow[] = Array.isArray(excludedShowsFile.shows)
  ? excludedShowsFile.shows
  : [];

/** Collapse case, accents, and punctuation so "St. Catharines, On" matches "St Catharines". */
export function normalizeShowText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    // Drop apostrophes so "Yuk Yuk's" and "yuk yuks" match.
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Pull the city portion from values like "Ottawa, ON" / "St. Catharines, On".
 * Region codes are matched case-insensitively (unlike parseCityRegion).
 */
export function cityFromCityRegion(cityRegion: string | null | undefined): string {
  const value = cityRegion?.trim() ?? '';
  if (!value) return '';

  const match = value.match(/^(.*?)\s*,?\s*([A-Za-z]{2,3})$/);
  if (!match) return value;

  return match[1].replace(/,\s*$/, '').trim();
}

function cityMatches(show: ApiShow, city: string): boolean {
  const needle = normalizeShowText(city);
  if (!needle) return false;

  const fromRegion = normalizeShowText(cityFromCityRegion(show.venue.cityRegion));
  if (fromRegion === needle) return true;

  // Also allow matching the full cityRegion string (e.g. exclude city typed as "Ottawa ON").
  return normalizeShowText(show.venue.cityRegion) === needle;
}

function venueMatches(show: ApiShow, venue: string): boolean {
  const needle = normalizeShowText(venue);
  if (!needle) return false;
  return normalizeShowText(show.venue.name) === needle;
}

export function isShowExcluded(show: ApiShow, excludes: ExcludedShow[] = EXCLUDED_SHOWS): boolean {
  const startDate = show.startDate?.trim();
  if (!startDate) return false;

  return excludes.some((exclude) => {
    if (exclude.startDate?.trim() !== startDate) return false;

    const hasCity = Boolean(exclude.city?.trim());
    const hasVenue = Boolean(exclude.venue?.trim());
    if (!hasCity && !hasVenue) return false;

    if (hasCity && !cityMatches(show, exclude.city!)) return false;
    if (hasVenue && !venueMatches(show, exclude.venue!)) return false;
    return true;
  });
}

/** Drop Jeff API shows that Levi is not on. */
export function filterExcludedShows(
  shows: ApiShow[],
  excludes: ExcludedShow[] = EXCLUDED_SHOWS
): ApiShow[] {
  return shows.filter((show) => !isShowExcluded(show, excludes));
}

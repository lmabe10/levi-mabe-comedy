import { describe, expect, it } from 'vitest';
import type { ApiShow } from '@/types/shows-api';
import {
  EXCLUDED_SHOWS,
  cityFromCityRegion,
  filterExcludedShows,
  isShowExcluded,
  normalizeShowText,
} from './exclude';

function makeShow(overrides: Partial<ApiShow> = {}): ApiShow {
  return {
    sourceId: 100,
    slug: 'test-show',
    title: 'Test Show',
    showUrl: 'https://example.com/show',
    startDate: '2027-01-21',
    endDate: '2027-01-23',
    multiDay: true,
    venue: {
      name: "Yuk Yuk's",
      address: '1394 Richmond Rd',
      cityRegion: 'Ottawa, ON',
    },
    ageRestriction: null,
    soldOut: false,
    specialBanner: null,
    performances: [],
    ticketTiers: [],
    ...overrides,
  };
}

describe('normalizeShowText', () => {
  it('ignores case, punctuation, and extra spaces', () => {
    expect(normalizeShowText('St. Catharines')).toBe('st catharines');
    expect(normalizeShowText("  Yuk Yuk's  ")).toBe('yuk yuks');
  });
});

describe('cityFromCityRegion', () => {
  it('parses mixed-case province codes', () => {
    expect(cityFromCityRegion('St. Catharines, On')).toBe('St. Catharines');
    expect(cityFromCityRegion('Ottawa, ON')).toBe('Ottawa');
    expect(cityFromCityRegion('North Bay, ON')).toBe('North Bay');
  });
});

describe('isShowExcluded', () => {
  it('matches the three configured Jeff shows Levi is not on', () => {
    const ottawa = makeShow({
      startDate: '2027-01-21',
      venue: { name: "Yuk Yuk's", address: null, cityRegion: 'Ottawa, ON' },
    });
    const stCatharines = makeShow({
      startDate: '2027-01-29',
      endDate: '2027-01-30',
      venue: {
        name: 'Spotlight Comedy Club',
        address: null,
        cityRegion: 'St. Catharines, On',
      },
    });
    const northBay = makeShow({
      startDate: '2027-04-30',
      endDate: '2027-05-01',
      venue: {
        name: 'Grande Event Centre',
        address: null,
        cityRegion: 'North Bay, ON',
      },
    });

    expect(isShowExcluded(ottawa)).toBe(true);
    expect(isShowExcluded(stCatharines)).toBe(true);
    expect(isShowExcluded(northBay)).toBe(true);
  });

  it('does not exclude a different show on another date', () => {
    const newmarket = makeShow({
      startDate: '2027-01-08',
      endDate: '2027-01-08',
      venue: {
        name: 'NewRoads Performing Arts Centre',
        address: null,
        cityRegion: 'Newmarket, On',
      },
    });
    expect(isShowExcluded(newmarket)).toBe(false);
  });

  it('matches by startDate + city alone when venue is omitted', () => {
    const show = makeShow();
    expect(
      isShowExcluded(show, [{ startDate: '2027-01-21', city: 'ottawa' }])
    ).toBe(true);
  });

  it('matches by startDate + venue alone when city is omitted', () => {
    const show = makeShow({
      venue: { name: "Yuk Yuk's", address: null, cityRegion: 'Ottawa, On' },
    });
    expect(
      isShowExcluded(show, [{ startDate: '2027-01-21', venue: 'yuk yuks' }])
    ).toBe(true);
  });

  it('requires every provided field to match', () => {
    const show = makeShow();
    expect(
      isShowExcluded(show, [
        { startDate: '2027-01-21', city: 'Ottawa', venue: 'Wrong Venue' },
      ])
    ).toBe(false);
  });
});

describe('filterExcludedShows', () => {
  it('removes excluded shows and keeps the rest', () => {
    const keep = makeShow({
      sourceId: 1,
      startDate: '2027-01-08',
      endDate: '2027-01-08',
      venue: {
        name: 'NewRoads Performing Arts Centre',
        address: null,
        cityRegion: 'Newmarket, On',
      },
    });
    const drop = makeShow({ sourceId: 2 });

    expect(filterExcludedShows([keep, drop]).map((show) => show.sourceId)).toEqual([1]);
  });

  it('loads the three seeded excludes from content/excluded-shows.json', () => {
    expect(EXCLUDED_SHOWS).toHaveLength(3);
    expect(EXCLUDED_SHOWS.map((entry) => entry.startDate)).toEqual([
      '2027-01-21',
      '2027-01-29',
      '2027-04-30',
    ]);
  });
});

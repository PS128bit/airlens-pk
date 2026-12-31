import { mean, median } from "d3-array";
import raw from "../../data/air.json";

export type City = "Lahore" | "Islamabad";
export type Source = "us_diplomatic" | "community";
export type Day = { date: string; pm25: number; lowest: number; highest: number; monitors: number; source: Source };

export const CITIES: City[] = ["Lahore", "Islamabad"];
export const WHO_DAILY = 15; // WHO 2021 guideline for one day, µg/m³
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The US monitors' full span, so days with no file at all still count as missing.
const US_FIRST = "2019-05-23";
const US_LAST = "2025-03-04";

type RawDay = [string, number, number, number, number];
const daily = raw.daily as unknown as Record<City, Record<Source, RawDay[]>>;

export function days(city: City, source: Source): Day[] {
  return daily[city][source].map(([date, pm25, lowest, highest, monitors]) => ({
    date, pm25, lowest, highest, monitors, source,
  }));
}

export const allDays = (city: City) => [...days(city, "us_diplomatic"), ...days(city, "community")];

/** Whole days since 1970, so date arithmetic never depends on the reader's time zone. */
export const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 864e5;
export const fromDayNumber = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);

export function formatDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** The year a date's July-to-June season starts in, and its position in that season. */
export function season(date: string) {
  const [y, m] = date.split("-").map(Number);
  const start = m >= 7 ? y : y - 1;
  return { start, index: dayNumber(date) - dayNumber(`${start}-07-01`) };
}

export const seasonName = (start: number) => `${start}–${String(start + 1).slice(2)}`;
const isSmogSeason = (date: string) => ["11", "12", "01"].includes(date.slice(5, 7));

export function usableByYear(city: City) {
  const usable = new Map<number, number>();
  for (const d of days(city, "us_diplomatic")) {
    const y = Number(d.date.slice(0, 4));
    usable.set(y, (usable.get(y) ?? 0) + 1);
  }
  const first = dayNumber(US_FIRST), last = dayNumber(US_LAST);
  return Array.from({ length: 7 }, (_, i) => 2019 + i).map((year) => {
    const from = Math.max(first, dayNumber(`${year}-01-01`));
    const to = Math.min(last, dayNumber(`${year}-12-31`));
    const total = to - from + 1;
    const count = usable.get(year) ?? 0;
    return { year, count, total, percent: Math.round((100 * count) / total) };
  });
}

export function keyFigures(city: City) {
  const community = days(city, "community");
  const smog = community.filter((d) => isSmogSeason(d.date));
  const everyDay = allDays(city);
  const years = usableByYear(city);
  return {
    latest: community[community.length - 1],
    spread: median(smog.filter((d) => d.monitors >= 3 && d.lowest > 0), (d) => d.highest / d.lowest) ?? 0,
    typicalSmogDay: Math.round(median(smog, (d) => d.pm25) ?? 0),
    percentOverWho: Math.round((100 * everyDay.filter((d) => d.pm25 > WHO_DAILY).length) / everyDay.length),
    usablePercent: Math.round(
      (100 * years.reduce((s, y) => s + y.count, 0)) / years.reduce((s, y) => s + y.total, 0)),
    worstYear: years.reduce((a, b) => (b.percent < a.percent ? b : a)),
  };
}

/** Monthly averages over the days on which both cities have a community reading. */
export function cityComparison() {
  const islamabad = new Map(days("Islamabad", "community").map((d) => [d.date, d.pm25]));
  const shared = days("Lahore", "community").filter((d) => islamabad.has(d.date));
  // Start in July so the smog season sits together in the middle.
  return Array.from({ length: 12 }, (_, i) => (i + 6) % 12).map((month) => {
    const inMonth = shared.filter((d) => Number(d.date.slice(5, 7)) === month + 1);
    return {
      month: MONTHS[month],
      days: inMonth.length,
      Lahore: Math.round(mean(inMonth, (d) => d.pm25) ?? 0),
      Islamabad: Math.round(mean(inMonth, (d) => islamabad.get(d.date)) ?? 0),
    };
  });
}

export type Month = { index: number; year: number; month: number; pm25: number; days: number };
export const ENOUGH_DAYS = 5; // fewer usable days cannot speak for a month

/** The typical (median) day of each month, numbered so that neighbouring months are 1 apart. */
export function monthlyLevels(city: City) {
  const byMonth = new Map<number, Day[]>();
  for (const d of allDays(city)) {
    const index = Number(d.date.slice(0, 4)) * 12 + Number(d.date.slice(5, 7)) - 1;
    byMonth.set(index, [...(byMonth.get(index) ?? []), d]);
  }
  return new Map<number, Month>([...byMonth].filter(([, list]) => list.length >= ENOUGH_DAYS).map(([index, list]) => [index, {
    index, year: Math.floor(index / 12), month: index % 12, days: list.length,
    pm25: Math.round(median(list, (d) => d.pm25) ?? 0),
  }]));
}

// How strongly smog blocks light. Dry PM2.5 blocks about 5 m² per gram (https://pmc.ncbi.nlm.nih.gov/articles/PMC9861879/),
// and damp winter air swells the particles, which adds roughly 40%.
export const BLOCKING = 7; // m² per gram
/** Light lost per metre at this many µg/m³. */
export const hazePerMetre = (pm25: number) => pm25 * 1e-6 * BLOCKING;
/** The distance at which only 5% of a dark object's contrast is left: the standard definition of visibility. */
export const visibilityKm = (pm25: number) => 3 / hazePerMetre(pm25) / 1000;

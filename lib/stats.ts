import { Concert } from "@/types";
import { toIso } from "@/lib/concerts";

export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const splitArtists = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const getCity = (l: string) => l.split(",")[0].trim();
const getCountry = (l: string) => l.split(",").at(-1)!.trim();
const toDate = (d: string) => new Date(`${toIso(d)}T00:00:00`);
const DAY = 86400000;

export interface Ranked { name: string; sub?: string; count: number }
export interface Bucket { label: string; title: string; count: number }

export interface Stats {
  total: number;
  artists: number;
  cities: number;
  countries: number;
  venues: number;
  festivals: number;
  byYear: Bucket[];
  byMonth: Bucket[];
  byWeekday: Bucket[];
  seasons: { name: string; months: string; count: number; share: number }[];
  topArtists: Ranked[];
  topCities: Ranked[];
  topVenues: Ranked[];
  topCountries: Ranked[];
  facts: { label: string; value: string; note: string }[];
}

function rank(map: Map<string, Ranked>, n: number): Ranked[] {
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

function bump(map: Map<string, Ranked>, key: string, name: string, sub?: string) {
  const r = map.get(key);
  if (r) r.count++;
  else map.set(key, { name, sub, count: 1 });
}

const fmtDate = (d: string) => {
  const [dd, mm, yyyy] = d.split(".");
  return `${+dd} ${MONTHS_SHORT[+mm - 1]} ${yyyy}`;
};

/** Stats over shows that have already happened (date before `today`, YYYY-MM-DD). */
export function computeStats(concerts: Concert[], today: string, topN = 8): Stats {
  const past = concerts
    .filter((c) => toIso(c.date) < today)
    .sort((a, b) => toIso(a.date).localeCompare(toIso(b.date)));

  const artists = new Map<string, Ranked>();
  const cities = new Map<string, Ranked>();
  const venues = new Map<string, Ranked>();
  const countries = new Map<string, Ranked>();
  const months = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  const years = new Map<number, number>();
  const yearMonths = new Map<string, number>();

  for (const c of past) {
    for (const a of new Set(splitArtists(c.artist))) bump(artists, a, a);
    const city = getCity(c.location);
    const country = getCountry(c.location);
    bump(cities, city, city, country);
    bump(countries, country, country);
    if (c.venue) bump(venues, `${c.venue}|${city}`, c.venue, city);

    const [, mm, yyyy] = c.date.split(".");
    months[+mm - 1]++;
    weekdays[(toDate(c.date).getDay() + 6) % 7]++;
    years.set(+yyyy, (years.get(+yyyy) ?? 0) + 1);
    yearMonths.set(`${yyyy}-${mm}`, (yearMonths.get(`${yyyy}-${mm}`) ?? 0) + 1);
  }

  const firstYear = past.length ? +past[0].date.slice(6) : +today.slice(0, 4);
  const lastYear = +today.slice(0, 4);
  const byYear: Bucket[] = [];
  for (let y = firstYear; y <= lastYear; y++) {
    byYear.push({ label: `’${String(y).slice(2)}`, title: String(y), count: years.get(y) ?? 0 });
  }

  const seasonDefs = [
    { name: "Winter", months: "Dec – Feb", idx: [11, 0, 1] },
    { name: "Spring", months: "Mar – May", idx: [2, 3, 4] },
    { name: "Summer", months: "Jun – Aug", idx: [5, 6, 7] },
    { name: "Autumn", months: "Sep – Nov", idx: [8, 9, 10] },
  ];
  const seasons = seasonDefs.map((s) => {
    const count = s.idx.reduce((sum, i) => sum + months[i], 0);
    return { name: s.name, months: s.months, count, share: past.length ? count / past.length : 0 };
  });

  // Facts
  const facts: Stats["facts"] = [];
  if (past.length) {
    const first = past[0];
    facts.push({ label: "First show", value: fmtDate(first.date), note: splitArtists(first.artist)[0] });

    let gap = { days: 0, from: first, to: first };
    for (let i = 1; i < past.length; i++) {
      const days = Math.round((toDate(past[i].date).getTime() - toDate(past[i - 1].date).getTime()) / DAY);
      if (days > gap.days) gap = { days, from: past[i - 1], to: past[i] };
    }
    if (gap.days > 0) {
      const months = Math.round(gap.days / 30.4);
      facts.push({
        label: "Longest break",
        value: months >= 2 ? `${months} months` : `${gap.days} days`,
        note: `${fmtDate(gap.from.date)} → ${fmtDate(gap.to.date)}`,
      });
    }

    const [busyYM, busyN] = [...yearMonths.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const [by, bm] = busyYM.split("-");
    facts.push({ label: "Busiest month", value: `${MONTHS_LONG[+bm - 1]} ${by}`, note: `${busyN} shows` });

    const topYear = [...byYear].sort((a, b) => b.count - a.count)[0];
    facts.push({ label: "Busiest year", value: topYear.title, note: `${topYear.count} shows` });

    const once = [...artists.values()].filter((a) => a.count === 1).length;
    facts.push({
      label: "Seen only once",
      value: `${Math.round((once / artists.size) * 100)}%`,
      note: `${once} of ${artists.size} artists`,
    });

    const span = (toDate(past.at(-1)!.date).getTime() - toDate(first.date).getTime()) / DAY / 365.25;
    if (span >= 1) facts.push({ label: "Average pace", value: `${(past.length / span).toFixed(1)} / year`, note: `over ${Math.round(span)} years` });
  }

  return {
    total: past.length,
    artists: artists.size,
    cities: cities.size,
    countries: countries.size,
    venues: venues.size,
    festivals: past.filter((c) => c.festival).length,
    byYear,
    byMonth: months.map((count, i) => ({ label: MONTHS_SHORT[i], title: MONTHS_LONG[i], count })),
    byWeekday: weekdays.map((count, i) => ({ label: WEEKDAYS_SHORT[i], title: WEEKDAYS_SHORT[i], count })),
    seasons,
    topArtists: rank(artists, topN),
    topCities: rank(cities, topN),
    topVenues: rank(venues, topN),
    topCountries: rank(countries, topN),
    facts,
  };
}

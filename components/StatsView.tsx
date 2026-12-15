"use client";

import { useMemo } from "react";
import { Concert } from "@/types";
import { Bucket, Ranked, computeStats } from "@/lib/stats";
import { useLocalToday } from "@/lib/useLocalToday";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Vertical bars, one hue. Only the peak carries a value label; every bar has a hover tooltip. */
function Bars({ data, caption, dense }: { data: Bucket[]; caption: string; dense?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const peak = data.findIndex((d) => d.count === max);
  return (
    <figure className={`soft-bars ${dense ? "dense" : ""}`}>
      <div className="soft-bars-plot" aria-hidden>
        {data.map((d, i) => (
          <div key={d.title} className={`soft-bar ${i === peak ? "peak" : ""}`}>
            <span className="soft-bar-tip">
              {d.title} · <b>{plural(d.count, "show")}</b>
            </span>
            {i === peak && <span className="soft-bar-value">{d.count}</span>}
            <i style={{ height: `${(d.count / max) * 100}%` }} className={d.count ? "" : "zero"} />
          </div>
        ))}
      </div>
      <div className="soft-bars-axis" aria-hidden>
        {data.map((d) => <span key={d.title}>{d.label}</span>)}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => <tr key={d.title}><th scope="row">{d.title}</th><td>{d.count}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}

function TopList({ title, items }: { title: string; items: Ranked[] }) {
  const max = items[0]?.count ?? 1;
  return (
    <section className="soft-card">
      <h2 className="soft-card-title">{title}</h2>
      <ol className="soft-rank">
        {items.map((r, i) => (
          <li key={`${r.name}|${r.sub}`}>
            <span className="pos">{i + 1}</span>
            <span className="name">
              {r.name}
              {r.sub && <span className="sub">{r.sub}</span>}
            </span>
            <span className="bar" aria-hidden><i style={{ width: `${(r.count / max) * 100}%` }} /></span>
            <span className="count">{r.count}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function StatsView({ concerts, serverToday }: { concerts: Concert[]; serverToday: string }) {
  const today = useLocalToday(serverToday);
  const s = useMemo(() => computeStats(concerts, today), [concerts, today]);
  const topSeason = Math.max(...s.seasons.map((x) => x.count));

  return (
    <>
      <section className="soft-hero">
        <div className="soft-hero-text">
          <h1>Stats</h1>
          <p>{s.byYear[0]?.title} — {s.byYear.at(-1)?.title}. Who, where and when, counted from every show so far.</p>
        </div>
        <dl className="soft-stats">
          {([
            [s.total, "Shows", true],
            [s.artists, "Artists"],
            [s.venues, "Venues"],
            [s.festivals, "Festivals"],
          ] as const).map(([v, l, a]) => (
            <div key={l} className={`soft-stat ${a ? "accent" : ""}`}>
              <dd>{v}</dd>
              <dt>{l}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section className="soft-card">
        <div className="soft-card-head">
          <h2 className="soft-card-title">Shows per year</h2>
          <span>{plural(s.total, "show")} in {s.byYear.length} years</span>
        </div>
        <Bars data={s.byYear} caption="Shows per year" dense />
      </section>

      <div className="soft-grid two">
        <section className="soft-card">
          <h2 className="soft-card-title">By month</h2>
          <Bars data={s.byMonth} caption="Shows by month" />
          <ul className="soft-seasons">
            {s.seasons.map((x) => (
              <li key={x.name} className={x.count === topSeason ? "top" : ""}>
                <span className="pct">{Math.round(x.share * 100)}%</span>
                <span className="name">{x.name}</span>
                <span className="sub">{x.months}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="soft-card">
          <h2 className="soft-card-title">By day of the week</h2>
          <Bars data={s.byWeekday} caption="Shows by day of the week" />
          <dl className="soft-facts">
            {s.facts.slice(0, 3).map((f) => (
              <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd><span>{f.note}</span></div>
            ))}
          </dl>
        </section>
      </div>

      <div className="soft-grid two">
        <TopList title="Artists" items={s.topArtists} />
        <TopList title="Venues" items={s.topVenues} />
        <TopList title="Cities" items={s.topCities.slice(0, 5)} />
        <TopList title="Countries" items={s.topCountries.slice(0, 5)} />
      </div>

      {s.facts.length > 3 && (
        <section className="soft-card">
          <h2 className="soft-card-title">More numbers</h2>
          <dl className="soft-facts row">
            {s.facts.slice(3).map((f) => (
              <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd><span>{f.note}</span></div>
            ))}
            <div><dt>Cities</dt><dd>{s.cities}</dd><span>in {s.countries} {s.countries === 1 ? "country" : "countries"}</span></div>
          </dl>
        </section>
      )}
    </>
  );
}

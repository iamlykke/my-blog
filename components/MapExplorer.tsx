"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, MapPin } from "lucide-react";
import { Concert } from "@/types";
import { toIso } from "@/lib/concerts";
import { CITY_COORDS } from "@/lib/cityCoords";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface CityData {
  city: string;
  country: string;
  coords: [number, number];
  concerts: Concert[];
}

const SoftMapCanvas = dynamic(() => import("@/components/SoftMapCanvas").then((m) => m.SoftMapCanvas), {
  ssr: false,
  loading: () => <div className="soft-map-loading" />,
});

function buildCities(concerts: Concert[]): CityData[] {
  const map = new Map<string, CityData>();
  for (const c of concerts) {
    const [city, ...rest] = c.location.split(",");
    const key = city.trim();
    const coords = CITY_COORDS[key];
    if (!coords) continue;
    if (!map.has(key)) map.set(key, { city: key, country: rest.join(",").trim(), coords, concerts: [] });
    map.get(key)!.concerts.push(c);
  }
  for (const v of map.values()) v.concerts.sort((a, b) => toIso(b.date).localeCompare(toIso(a.date)));
  return [...map.values()].sort((a, b) => b.concerts.length - a.concerts.length || a.city.localeCompare(b.city));
}

export function MapExplorer({ concerts }: { concerts: Concert[] }) {
  const today = new Date().toISOString().split("T")[0];
  const cities = useMemo(() => buildCities(concerts.filter((c) => toIso(c.date) < today)), [concerts, today]);
  const countries = useMemo(() => new Set(cities.map((c) => c.country)).size, [cities]);
  const shows = cities.reduce((n, c) => n + c.concerts.length, 0);
  const max = cities[0]?.concerts.length ?? 1;

  const [selected, setSelected] = useState<string | null>(null);
  const city = cities.find((c) => c.city === selected);

  return (
    <section className="soft-map" id="map">
      <div className="soft-map-canvas">
        <SoftMapCanvas cities={cities} selected={selected} onSelect={setSelected} />
      </div>

      <aside className="soft-map-panel" aria-live="polite">
        {city ? (
          <>
            <header className="soft-map-head">
              <button className="soft-map-back" onClick={() => setSelected(null)}>
                <ArrowLeft size={16} aria-hidden />
                All cities
              </button>
              <h1>{city.city}</h1>
              <p>
                {city.country} · {city.concerts.length} show{city.concerts.length === 1 ? "" : "s"}
              </p>
            </header>
            <ul className="soft-map-list">
              {city.concerts.map((c, i) => {
                const [d, m, y] = c.date.split(".");
                return (
                  <li key={c.date + c.artist + i} className="soft-map-show">
                    <div className="soft-map-date">
                      <span className="day">{d}</span>
                      <span className="mon">{MONTHS[+m - 1]} ’{y.slice(2)}</span>
                    </div>
                    <div className="soft-map-show-info">
                      <span className="artist">{c.artist}</span>
                      {c.venue && (
                        <span className="venue">
                          <MapPin size={12} aria-hidden />
                          {c.venue}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <header className="soft-map-head">
              <h1>Map</h1>
              <p>
                {shows} shows · {cities.length} cities · {countries} countries
              </p>
            </header>
            <ul className="soft-map-list">
              {cities.map((c) => (
                <li key={c.city}>
                  <button className="soft-map-city" onClick={() => setSelected(c.city)}>
                    <span className="name">
                      {c.city}
                      <span className="country">{c.country}</span>
                    </span>
                    <span className="bar" aria-hidden>
                      <i style={{ width: `${(c.concerts.length / max) * 100}%` }} />
                    </span>
                    <span className="count">{c.concerts.length}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </section>
  );
}

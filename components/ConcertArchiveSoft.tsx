"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CalendarPlus, ChevronLeft, ChevronRight, MapPin, Search } from "lucide-react";
import { Concert } from "@/types";
import { toIso } from "@/lib/concerts";
import { getNote, getSetlist } from "@/lib/setlists";
import { SoftSelect } from "@/components/SoftSelect";
import { SoftHeader } from "@/components/SoftHeader";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const splitArtists = (s: string) => s.split(",").map((x) => x.trim());
const getCity = (l: string) => l.split(",")[0].trim();
const getCountry = (l: string) => l.split(",").at(-1)!.trim();
const isFestival = (c: Concert) => /festival/i.test(c.artist) || /festival/i.test(c.venue ?? "");
const toDate = (d: string) => new Date(`${toIso(d)}T00:00:00`);

type View = "all" | number;

const VIEW_KEY = "soft.view";
const subscribeStorage = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

function daysUntil(date: string, today: string) {
  return Math.round((toDate(date).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000);
}

function relativeLabel(days: number) {
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 45) return `in ${days} days`;
  const months = Math.round(days / 30);
  return `in ${months} month${months === 1 ? "" : "s"}`;
}

function icsHref(c: Concert) {
  const iso = toIso(c.date).replaceAll("-", "");
  const end = new Date(toDate(c.date).getTime() + 86400000).toISOString().slice(0, 10).replaceAll("-", "");
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lykke//Concerts//EN", "BEGIN:VEVENT",
    `UID:${iso}-${c.artist.replace(/\W+/g, "")}@lykke`,
    `DTSTART;VALUE=DATE:${iso}`, `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${c.artist}`, `LOCATION:${[c.venue, c.location].filter(Boolean).join(", ")}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`;
}

function ShowRow({ concert, today }: { concert: Concert; today: string }) {
  const [open, setOpen] = useState(false);
  const [d, m] = concert.date.split(".");
  const [main, ...support] = splitArtists(concert.artist);
  const upcoming = toIso(concert.date) >= today;
  const setlist = getSetlist(concert.date, concert.artist);
  const note = getNote(concert.date, concert.artist) || setlist?.note;
  const canExpand = !upcoming && !!setlist;

  const content = (
    <>
      <div className={`soft-date ${upcoming ? "up" : ""}`}>
        <span className="day">{d}</span>
        <span className="mon">{MONTHS[parseInt(m, 10) - 1]}</span>
      </div>
      <div className="soft-info">
        <div className="soft-artist">
          {main}
          {support.length > 0 && <span className="support"> + {support.join(", ")}</span>}
        </div>
        <div className="soft-meta">
          <MapPin size={14} aria-hidden />
          <span className="place">{[concert.venue, getCity(concert.location)].filter(Boolean).join(" · ")}</span>
          <span className="country">{getCountry(concert.location)}</span>
        </div>
      </div>
      {upcoming && <span className="soft-tag up">Upcoming</span>}
      {!upcoming && isFestival(concert) && <span className="soft-tag">Festival</span>}
      {canExpand && <span className="soft-tag">Setlist</span>}
      {canExpand && <ChevronRight size={20} className={`soft-chev ${open ? "open" : ""}`} aria-hidden />}
    </>
  );

  return (
    <li className={`soft-show ${open ? "expanded" : ""}`}>
      {canExpand ? (
        <button className="soft-show-row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {content}
        </button>
      ) : concert.setlistUrl ? (
        <a className="soft-show-row" href={concert.setlistUrl} target="_blank" rel="noopener noreferrer">
          {content}
          <ArrowUpRight size={18} className="soft-chev" aria-hidden />
        </a>
      ) : (
        <div className="soft-show-row">{content}</div>
      )}
      {open && setlist && (
        <div className="soft-expanded">
          <div>
            <div className="soft-label">Setlist</div>
            <ol className="soft-setlist">
              {setlist.songs.map((s, i) => <li key={i}>{s}</li>)}
              {setlist.encore.map((s, i) => <li key={`e${i}`} className="encore">{s}</li>)}
            </ol>
          </div>
          <div>
            <div className="soft-label">Note</div>
            <p className="soft-note">{note || "—"}</p>
          </div>
        </div>
      )}
    </li>
  );
}

function YearStrip({ items, active, onSelect }: { items: View[]; active: View; onSelect: (v: View) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  const place = useCallback(() => {
    const btn = ref.current?.querySelector<HTMLElement>("button.active");
    setPill(btn ? { left: btn.offsetLeft, width: btn.offsetWidth } : null);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => { place(); update(); };
    sync();
    document.fonts?.ready.then(sync);
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    const t = setTimeout(() => setAnimate(true), 50);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [items.length, place, update]);

  useEffect(() => {
    place();
    const el = ref.current;
    const btn = el?.querySelector<HTMLElement>("button.active");
    if (!el || !btn) return;
    const target = btn.offsetLeft + btn.offsetWidth / 2 - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [active, place]);

  const scrollBy = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.6, behavior: "smooth" });

  return (
    <nav className={`soft-years-wrap ${edges.left ? "fade-left" : ""} ${edges.right ? "fade-right" : ""}`} id="year-strip" aria-label="Years">
      <button className="soft-years-arrow left" onClick={() => scrollBy(-1)} aria-label="Earlier years" tabIndex={edges.left ? 0 : -1} aria-hidden={!edges.left}>
        <ChevronLeft size={18} />
      </button>
      <div className="soft-years" ref={ref} onScroll={update}>
        {pill && (
          <span
            className={`soft-years-pill ${animate ? "animate" : ""}`}
            style={{ transform: `translateX(${pill.left}px)`, width: pill.width }}
            aria-hidden
          />
        )}
        {items.map((y) => (
          <button key={y} className={active === y ? "active" : ""} aria-pressed={active === y} onClick={() => onSelect(y)}>
            {y === "all" ? "All" : y}
          </button>
        ))}
      </div>
      <button className="soft-years-arrow right" onClick={() => scrollBy(1)} aria-label="More years" tabIndex={edges.right ? 0 : -1} aria-hidden={!edges.right}>
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}

export function ConcertArchiveSoft({ concerts }: { concerts: Concert[] }) {
  const today = new Date().toISOString().split("T")[0];

  const { upcoming, byYear, years, cities, artists, stats } = useMemo(() => {
    const upcoming = concerts.filter((c) => toIso(c.date) >= today)
      .sort((a, b) => toIso(a.date).localeCompare(toIso(b.date)));
    const past = concerts.filter((c) => toIso(c.date) < today)
      .sort((a, b) => toIso(b.date).localeCompare(toIso(a.date)));
    const byYear: Record<number, Concert[]> = {};
    for (const c of past) (byYear[+c.date.slice(6)] ??= []).push(c);
    const years = Object.keys(byYear).map(Number).sort((a, b) => b - a);
    return {
      upcoming, byYear, years,
      cities: [...new Set(concerts.map((c) => getCity(c.location)))].sort(),
      artists: [...new Set(concerts.flatMap((c) => splitArtists(c.artist)))].sort(),
      stats: {
        total: past.length,
        cities: new Set(past.map((c) => getCity(c.location))).size,
        countries: new Set(past.map((c) => getCountry(c.location))).size,
        upcoming: upcoming.length,
      },
    };
  }, [concerts, today]);

  const stored = useSyncExternalStore(subscribeStorage, () => localStorage.getItem(VIEW_KEY), () => null);
  const [picked, setPicked] = useState<View | null>(null);
  const storedView: View | null =
    stored === "all" ? "all" : stored && byYear[+stored] ? +stored : null;
  const view: View = picked ?? storedView ?? years[0] ?? "all";
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [artist, setArtist] = useState("");

  const selectView = (v: View) => {
    localStorage.setItem(VIEW_KEY, String(v));
    setPicked(v);
  };

  const q = query.trim().toLowerCase();
  const filtering = !!(q || city || artist);
  const match = (c: Concert) =>
    (!q || [c.artist, c.location, c.venue ?? ""].some((s) => s.toLowerCase().includes(q))) &&
    (!city || getCity(c.location) === city) &&
    (!artist || splitArtists(c.artist).includes(artist));

  const sections: { title: string; items: Concert[] }[] = filtering
    ? (() => {
        const items = [...upcoming, ...years.flatMap((y) => byYear[y])].filter(match);
        return [{ title: "Results", items }];
      })()
    : [
        ...(upcoming.length > 1 ? [{ title: "Upcoming", items: upcoming.slice(1) }] : []),
        ...(view === "all" ? years : [view]).map((y) => ({ title: String(y), items: byYear[y] ?? [] })),
      ];

  const next = upcoming[0];
  const nextDays = next ? daysUntil(next.date, today) : 0;
  const minYear = years.at(-1) ?? new Date().getFullYear();
  const maxYear = new Date().getFullYear();

  return (
    <div className="soft">
      <SoftHeader current="/" />

      <section className="soft-hero" id="hero">
        <div className="soft-hero-text">
          {next && (
            <span className="soft-pill">
              <span className="soft-dot sm" />
              Next show {relativeLabel(nextDays)}
            </span>
          )}
          <h1>Concerts</h1>
          <p>Live-music log, {minYear} — {maxYear}. Every show I’ve been to.</p>
        </div>
        <dl className="soft-stats">
          {[
            [stats.total, "Shows", true],
            [stats.cities, "Cities"],
            [stats.countries, "Countries"],
            [stats.upcoming, "Upcoming"],
          ].map(([v, l, a]) => (
            <div key={String(l)} className={`soft-stat ${a ? "accent" : ""}`}>
              <dd>{v}</dd>
              <dt>{l}</dt>
            </div>
          ))}
        </dl>
      </section>

      {next && !filtering && (
        <section className="soft-next" id="next-show" aria-label="Next show">
          <div className="soft-next-label">
            <span className="soft-pill dark"><span className="soft-dot sm" />Next show</span>
            <span className="muted">{relativeLabel(nextDays)}</span>
          </div>
          <div className="soft-next-date">
            <span className="big">{next.date.slice(0, 5)}</span>
            <span className="muted">{next.date.slice(6)} · {WEEKDAYS[toDate(next.date).getDay()]}</span>
          </div>
          <div className="soft-next-info">
            <h2>{next.artist}</h2>
            <span className="muted">{[next.venue, next.location].filter(Boolean).join(" — ")}</span>
          </div>
          <a className="soft-next-btn" href={icsHref(next)} download={`${next.artist}.ics`}>
            <CalendarPlus size={16} aria-hidden />
            Add to calendar
          </a>
        </section>
      )}

      <div className="soft-toolbar" id="toolbar">
        <label className="soft-search">
          <Search size={18} aria-hidden />
          <span className="sr-only">Search</span>
          <input type="search" placeholder="Search artist, venue or city" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <SoftSelect label="City" placeholder="All cities" options={cities} value={city} onChange={setCity} searchable />
        <SoftSelect label="Artist" placeholder="All artists" options={artists} value={artist} onChange={setArtist} searchable />
      </div>

      {!filtering && (
        <YearStrip items={["all", ...years]} active={view} onSelect={selectView} />
      )}

      <main className="soft-shows" id="shows">
        {sections.map((s) => (
          <section key={s.title} className="soft-section">
            <header className="soft-section-head">
              <h3 className={!filtering && s.title === String(view) ? "sr-only" : ""}>{s.title}</h3>
              <span>{s.items.length} show{s.items.length === 1 ? "" : "s"}</span>
            </header>
            {s.items.length ? (
              <ul>{s.items.map((c, i) => <ShowRow key={`${c.date}|${c.artist}|${i}`} concert={c} today={today} />)}</ul>
            ) : (
              <p className="soft-empty">Nothing found.</p>
            )}
          </section>
        ))}
      </main>

      <footer className="soft-footer">
        <span>Lykke · Concert archive</span>
        <span>{stats.total} / {stats.total + stats.upcoming} logged</span>
      </footer>
    </div>
  );
}

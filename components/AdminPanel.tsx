"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, CircleAlert, Download, ListMusic, LogOut, PencilLine, Plus, Search, Tent, X } from "lucide-react";
import { SoftHeader } from "@/components/SoftHeader";
import { Combobox } from "@/components/Combobox";
import type { Concert } from "@/types";
import type { SetlistEntry } from "@/lib/setlists";

type Data = { concerts: Concert[]; setlists: Record<string, SetlistEntry> };
type Form = Required<Pick<Concert, "date" | "artist" | "location">> & {
  venue: string;
  festival: boolean;
  setlistUrl: string;
  songs: string;
  encore: string;
  note: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const keyOf = (c: Pick<Concert, "date" | "artist">) => `${c.date}|${c.artist}`;
const iso = (d: string) => d.split(".").reverse().join("-");
const empty: Form = { date: "", artist: "", location: "", venue: "", festival: false, setlistUrl: "", songs: "", encore: "", note: "" };
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const longDate = (d: string) =>
  /^\d{2}\.\d{2}\.\d{4}$/.test(d)
    ? new Date(`${iso(d)}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", weekday: "long" })
    : "";

function toForm(c: Concert, s?: SetlistEntry): Form {
  return {
    date: c.date, artist: c.artist, location: c.location,
    venue: c.venue ?? "", festival: !!c.festival, setlistUrl: c.setlistUrl ?? "",
    songs: (s?.songs ?? []).join("\n"), encore: (s?.encore ?? []).join("\n"), note: s?.note ?? "",
  };
}

export function AdminPanel({ initial, local }: { initial: Data; local: boolean }) {
  const [data, setData] = useState<Data>(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "edit">("list");
  const [form, setForm] = useState<Form>(empty);
  const [query, setQuery] = useState("");
  const [year, setYear] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string; id: number } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notify = (ok: boolean, text: string) => {
    clearTimeout(toastTimer.current);
    setToast({ ok, text, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), ok ? 2500 : 6000);
  };
  const [busy, setBusy] = useState<"save" | "import" | null>(null);

  const call = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, init);
    if (res.status === 401) window.location.reload();
    const body = await res.json().catch(() => ({ error: `Ошибка ${res.status}` }));
    return { ok: res.ok, body };
  };

  const load = async () => {
    const { ok, body } = await call("/api/admin");
    if (ok) setData(body);
  };

  const years = useMemo(() => [...new Set(data.concerts.map((c) => c.date.slice(6)))].sort().reverse(), [data]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.concerts]
      .sort((a, b) => iso(b.date).localeCompare(iso(a.date)))
      .filter((c) => !year || c.date.endsWith(year))
      .filter((c) => !q || [c.date, c.artist, c.location, c.venue].join(" ").toLowerCase().includes(q));
  }, [data, query, year]);

  const venues = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of data.concerts) if (c.venue && !m.has(c.venue)) m.set(c.venue, c.location);
    return [...m].sort(([a], [b]) => a.localeCompare(b));
  }, [data]);
  const locations = useMemo(() => [...new Set(data.concerts.map((c) => c.location))].sort(), [data]);

  const setVenue = (venue: string) => {
    const known = venues.find(([v]) => v === venue)?.[1];
    setForm((f) => ({ ...f, venue, location: f.location || known || "" }));
  };

  const pick = (c: Concert | null) => {
    setSelected(c ? keyOf(c) : null);
    setForm(c ? toForm(c, data.setlists[keyOf(c)]) : empty);
    setView("edit");
    window.scrollTo({ top: 0 });
  };

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("save");
    const { ok, body } = await call("/api/admin", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        originalKey: selected,
        concert: { date: form.date, artist: form.artist, location: form.location, venue: form.venue, festival: form.festival, setlistUrl: form.setlistUrl },
        setlist: { songs: lines(form.songs), encore: lines(form.encore), note: form.note },
      }),
    });
    setBusy(null);
    if (!ok) return notify(false, body.error);
    setSelected(body.key);
    notify(true, local ? "Сохранено" : "Опубликовано");
    load();
  };

  const remove = async () => {
    if (!selected || !confirm(`Удалить «${form.artist}» ${form.date}?`)) return;
    setBusy("save");
    const { ok, body } = await call(`/api/admin?key=${encodeURIComponent(selected)}`, { method: "DELETE" });
    setBusy(null);
    if (!ok) return notify(false, body.error);
    setSelected(null);
    setForm(empty);
    setView("list");
    load();
  };

  const importFm = async () => {
    setBusy("import");
    const { ok, body } = await call(`/api/admin/setlistfm?url=${encodeURIComponent(form.setlistUrl)}`);
    setBusy(null);
    if (!ok) return notify(false, body.error);
    setForm((f) => ({ ...f, songs: body.songs.join("\n"), encore: body.encore.join("\n") }));
    notify(true, `Загружено треков: ${body.songs.length + body.encore.length}`);
  };

  const songCount = lines(form.songs).length;

  return (
    <div className={`soft admin view-${view}`}>
      <SoftHeader current="/admin" />

      <div className="admin-bar">
        <h1>Админка</h1>
        <div className="admin-row">
          <button type="button" className="admin-btn primary" onClick={() => pick(null)}>
            <Plus size={16} aria-hidden /> Новый концерт
          </button>
          {!local && (
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="admin-btn ghost"><LogOut size={16} aria-hidden /> Выйти</button>
            </form>
          )}
        </div>
      </div>

      <div className="admin-body">
        <aside className="admin-list">
          <label className="admin-search">
            <Search size={18} aria-hidden />
            <input type="search" placeholder="Артист, площадка или город" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск" />
            {query && (
              <button type="button" className="soft-search-clear" onClick={() => setQuery("")} aria-label="Очистить поиск">
                <X size={14} aria-hidden />
              </button>
            )}
          </label>
          <div
            className="admin-years" role="group" aria-label="Год"
            onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY; }}
          >
            {[null, ...years].map((y) => (
              <button key={y ?? "all"} type="button" aria-pressed={year === y} onClick={() => setYear(y)}>
                {y ?? "Все"}
              </button>
            ))}
          </div>
          <span className="admin-count">{list.length} концертов</span>
          <ul>
            {list.map((c) => {
              const k = keyOf(c);
              const s = data.setlists[k];
              const [d, m] = c.date.split(".");
              return (
                <li key={k}>
                  <button type="button" className={k === selected && view === "edit" ? "active" : ""} onClick={() => pick(c)}>
                    <span className="date"><b>{d}</b>{MONTHS[+m - 1]}</span>
                    <span className="info">
                      <span className="artist">{c.artist}</span>
                      <span className="venue">{[c.venue, c.location.split(",")[0]].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="flags">
                      {c.festival && <Tent size={16} className="fest" aria-label="Фестиваль" />}
                      {s?.songs?.length ? <ListMusic size={16} aria-label="Сет-лист" /> : c.setlistUrl ? <ArrowUpRight size={16} className="muted" aria-label="Ссылка" /> : null}
                      {s?.note && <PencilLine size={16} aria-label="Заметка" />}
                      <ChevronRight size={18} className="chev" aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <form className="admin-form" onSubmit={save}>
          <button type="button" className="admin-back" onClick={() => setView("list")}>
            <ChevronLeft size={18} aria-hidden /> Концерты
          </button>
          <div className="admin-title">
            <span className="admin-title-date">{longDate(form.date) || "Новый концерт"}</span>
            <h2>{form.artist || (selected ? "Концерт" : "Новый концерт")}</h2>
          </div>

          <div className="admin-group admin-fields">
            <label>
              <span className="admin-field-label">Дата</span>
              <input
                type="date" required
                value={form.date ? iso(form.date) : ""}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value.split("-").reverse().join(".") }))}
              />
            </label>
            <label>
              <span className="admin-field-label">Артист · хедлайнер первым, через запятую</span>
              <input required value={form.artist} onChange={set("artist")} />
            </label>
            <Combobox
              label="Площадка"
              value={form.venue}
              onChange={setVenue}
              options={venues.map(([v, loc]) => ({ value: v, hint: loc }))}
              createLabel="Новая площадка"
            />
            <Combobox
              label="Город, страна"
              required
              placeholder="Belgrade, Serbia"
              value={form.location}
              onChange={(location) => setForm((f) => ({ ...f, location }))}
              options={locations.map((l) => ({ value: l }))}
              createLabel="Новый город"
            />
          </div>

          <label className="admin-group admin-switch">
            <span>
              <Tent size={18} aria-hidden />
              <span className="admin-switch-text">
                Фестиваль
                <small>Помечается на сайте отдельной плашкой</small>
              </span>
            </span>
            <input type="checkbox" role="switch" checked={form.festival} onChange={(e) => setForm((f) => ({ ...f, festival: e.target.checked }))} />
          </label>

          <div className="admin-group admin-link">
            <label>
              <span className="admin-field-label">Ссылка на setlist.fm</span>
              <input type="url" inputMode="url" placeholder="https://www.setlist.fm/setlist/…" value={form.setlistUrl} onChange={set("setlistUrl")} />
            </label>
            <button type="button" className="admin-btn" disabled={!form.setlistUrl || !!busy} onClick={importFm}>
              <Download size={16} aria-hidden /> {busy === "import" ? "Загружаю…" : "Загрузить треки"}
            </button>
          </div>

          <div className="admin-group admin-setlist">
            <label>
              <span className="admin-field-label admin-label-row">Сет-лист · по треку на строку <span>{songCount || ""}</span></span>
              <textarea rows={14} value={form.songs} onChange={set("songs")} />
            </label>
            <label>
              <span className="admin-field-label">Энкор</span>
              <textarea className="encore" rows={5} value={form.encore} onChange={set("encore")} />
            </label>
          </div>

          <div className="admin-group">
            <label>
              <span className="admin-field-label">Заметка</span>
              <textarea rows={4} placeholder="Как всё прошло?" value={form.note} onChange={set("note")} />
            </label>
          </div>

          <div className="admin-savebar">
            {selected && (
              <button type="button" className="admin-btn ghost danger" onClick={remove} disabled={!!busy}>Удалить концерт</button>
            )}
            <button type="submit" className="admin-btn primary big" disabled={!!busy}>
              {busy === "save" ? "Сохраняю…" : local ? "Сохранить" : "Сохранить и опубликовать"}
            </button>
          </div>
        </form>
      </div>

      <div className="admin-toast-region" role="status" aria-live="polite">
        {toast && (
          <div key={toast.id} className={`admin-toast ${toast.ok ? "" : "err"}`}>
            {toast.ok ? <Check size={16} aria-hidden /> : <CircleAlert size={16} aria-hidden />}
            {toast.text}
          </div>
        )}
      </div>
    </div>
  );
}

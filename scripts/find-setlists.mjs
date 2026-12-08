#!/usr/bin/env node
/**
 * One-off: find setlist.fm setlists for past concerts and fill
 * content/concerts.json (setlistUrl) and content/setlists.json (songs, encore).
 *
 *   npm run setlists:find               # all past concerts
 *   npm run setlists:find -- --year=2025
 *   npm run setlists:find -- --dry      # report only, write nothing
 *
 * Needs SETLISTFM_API_KEY in .env.local. Never overwrites existing links, songs or notes.
 * Matches the headliner (first artist) on the exact date; several hits are resolved by city,
 * anything unclear goes to the report for manual import in /admin.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const CONCERTS = "content/concerts.json";
const SETLISTS = "content/setlists.json";
const API = "https://api.setlist.fm/rest/1.0";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const dry = "dry" in args;

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const KEY = process.env.SETLISTFM_API_KEY;
if (!KEY) {
  console.error("SETLISTFM_API_KEY не найден. Добавь его в .env.local");
  process.exit(1);
}

const iso = (d) => d.split(".").reverse().join("-");
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let last = 0;
async function api(path) {
  const wait = 600 - (Date.now() - last); // API limit: 2 requests per second
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(API + path, { headers: { "x-api-key": KEY, Accept: "application/json", "Accept-Language": "en" } });
  if (res.status === 404) return null;
  if (res.status === 429) { await sleep(5000); return api(path); }
  if (!res.ok) throw new Error(`setlist.fm ${res.status} for ${path}`);
  return res.json();
}

function tracks(setlist) {
  const songs = [], encore = [];
  for (const set of setlist.sets?.set ?? []) {
    const names = (set.song ?? []).filter((s) => s.name && !s.tape).map((s) => s.name);
    (set.encore ? encore : songs).push(...names);
  }
  return { songs, encore };
}

const concerts = JSON.parse(readFileSync(CONCERTS, "utf8"));
const setlists = JSON.parse(readFileSync(SETLISTS, "utf8"));
const today = new Date().toISOString().slice(0, 10);
const report = { filled: [], linkOnly: [], notFound: [], ambiguous: [], skipped: 0 };

const todo = concerts.filter((c) => iso(c.date) < today && (!args.year || c.date.endsWith(args.year)));
console.log(`Проверяю ${todo.length} концертов${dry ? " (dry run)" : ""}…\n`);

for (const c of todo) {
  const key = `${c.date}|${c.artist}`;
  const entry = setlists[key] ?? {};
  const label = `${c.date}  ${c.artist}`;
  if (entry.songs?.length && c.setlistUrl) { report.skipped++; continue; }

  let found = null;
  if (c.setlistUrl) {
    const id = c.setlistUrl.match(/-([0-9a-f]{6,8})\.html/)?.[1];
    if (id) found = await api(`/setlist/${id}`);
  } else {
    const headliner = c.artist.split(",")[0].trim();
    const [dd, mm, yyyy] = c.date.split(".");
    const data = await api(`/search/setlists?artistName=${encodeURIComponent(headliner)}&date=${dd}-${mm}-${yyyy}`);
    let hits = (data?.setlist ?? []).filter((s) => norm(s.artist?.name ?? "") === norm(headliner));
    if (!hits.length) hits = data?.setlist ?? [];
    if (hits.length > 1) {
      const city = norm(c.location.split(",")[0]);
      const byCity = hits.filter((s) => norm(s.venue?.city?.name ?? "") === city);
      if (byCity.length === 1) hits = byCity;
    }
    if (hits.length === 1) found = hits[0];
    else if (hits.length > 1) {
      report.ambiguous.push(`${label}\n      ${hits.map((h) => h.url).join("\n      ")}`);
      continue;
    }
  }

  if (!found) { report.notFound.push(label); continue; }

  if (!c.setlistUrl) c.setlistUrl = found.url;
  const { songs, encore } = tracks(found);
  if (songs.length && !entry.songs?.length) {
    setlists[key] = { ...entry, songs, ...(encore.length ? { encore } : {}) };
    report.filled.push(`${label}  (${songs.length}${encore.length ? ` + ${encore.length}` : ""})`);
  } else {
    report.linkOnly.push(`${label}  ${found.url}`);
  }
}

const section = (title, items) => items.length && console.log(`${title} — ${items.length}\n  ${items.join("\n  ")}\n`);
section("✓ Сет-лист добавлен", report.filled);
section("↗ Только ссылка (на setlist.fm пока нет треков)", report.linkOnly);
section("? Несколько вариантов — выбери в админке", report.ambiguous);
section("✗ Не найдено", report.notFound);
console.log(`Пропущено (уже заполнено): ${report.skipped}`);

if (!dry && (report.filled.length || report.linkOnly.length)) {
  const byDate = (a, b) => iso(a).localeCompare(iso(b));
  const sorted = Object.fromEntries(Object.entries(setlists).sort(([a], [b]) => byDate(a.split("|")[0], b.split("|")[0])));
  writeFileSync(CONCERTS, JSON.stringify(concerts, null, 2) + "\n");
  writeFileSync(SETLISTS, JSON.stringify(sorted, null, 2) + "\n");
  console.log("\nФайлы обновлены. Проверь `git diff`, потом закоммить.");
}

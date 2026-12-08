import { promises as fs } from "fs";
import path from "path";
import type { Concert } from "@/types";
import { setlistKey, type SetlistEntry } from "@/lib/setlists";
import { toIso } from "@/lib/concerts";
import { isLocal } from "@/lib/auth";

const FILES = { concerts: "content/concerts.json", setlists: "content/setlists.json" } as const;
type FileKey = keyof typeof FILES;
type Data = { concerts: Concert[]; setlists: Record<string, SetlistEntry> };

const serialize = (data: unknown) => JSON.stringify(data, null, 2) + "\n";

/* ───────── storage: local files in dev, GitHub repo in production ───────── */

const repo = () => process.env.GITHUB_REPO ?? "iamlykke/my-blog";
const branch = () => process.env.GITHUB_BRANCH ?? "master";

async function gh<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  const res = await fetch(`https://api.github.com/repos/${repo()}${endpoint}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

async function readFile(key: FileKey): Promise<string> {
  if (isLocal()) return fs.readFile(path.join(process.cwd(), FILES[key]), "utf8");
  const { content } = await gh<{ content: string }>(`/contents/${FILES[key]}?ref=${branch()}`);
  return Buffer.from(content, "base64").toString("utf8");
}

/** Writes changed files. In production this is a single commit on the branch. */
async function writeFiles(changes: Partial<Record<FileKey, string>>, message: string) {
  const entries = Object.entries(changes) as [FileKey, string][];
  if (!entries.length) return;

  if (isLocal()) {
    await Promise.all(entries.map(([k, v]) => fs.writeFile(path.join(process.cwd(), FILES[k]), v, "utf8")));
    return;
  }

  const ref = await gh<{ object: { sha: string } }>(`/git/ref/heads/${branch()}`);
  const parent = await gh<{ tree: { sha: string } }>(`/git/commits/${ref.object.sha}`);
  const tree = await gh<{ sha: string }>(`/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: parent.tree.sha,
      tree: entries.map(([k, content]) => ({ path: FILES[k], mode: "100644", type: "blob", content })),
    }),
  });
  const commit = await gh<{ sha: string }>(`/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [ref.object.sha] }),
  });
  await gh(`/git/refs/heads/${branch()}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha }) });
}

/* ───────── data operations ───────── */

const byDate = (a: string, b: string) => toIso(a).localeCompare(toIso(b));

export async function readAll(): Promise<Data> {
  const [c, s] = await Promise.all([readFile("concerts"), readFile("setlists")]);
  return { concerts: JSON.parse(c), setlists: JSON.parse(s) };
}

function clean(entry: SetlistEntry): SetlistEntry | undefined {
  const songs = entry.songs?.map((s) => s.trim()).filter(Boolean) ?? [];
  const encore = entry.encore?.map((s) => s.trim()).filter(Boolean) ?? [];
  const note = entry.note?.trim();
  const out: SetlistEntry = {};
  if (songs.length) out.songs = songs;
  if (encore.length) out.encore = encore;
  if (note) out.note = note;
  return Object.keys(out).length ? out : undefined;
}

async function commit(before: Data, after: Data, message: string) {
  const changes: Partial<Record<FileKey, string>> = {};
  const c = serialize(after.concerts);
  const s = serialize(after.setlists);
  if (c !== serialize(before.concerts)) changes.concerts = c;
  if (s !== serialize(before.setlists)) changes.setlists = s;
  await writeFiles(changes, message);
}

export async function saveConcert(originalKey: string | null, concert: Concert, entry: SetlistEntry) {
  const before = await readAll();
  const concerts = [...before.concerts];
  const setlists = { ...before.setlists };
  const key = setlistKey(concert.date, concert.artist);
  const c: Concert = {
    date: concert.date.trim(),
    artist: concert.artist.trim(),
    location: concert.location.trim(),
    ...(concert.venue?.trim() ? { venue: concert.venue.trim() } : {}),
    ...(concert.festival ? { festival: true } : {}),
    ...(concert.setlistUrl?.trim() ? { setlistUrl: concert.setlistUrl.trim() } : {}),
  };

  const idx = originalKey ? concerts.findIndex((x) => setlistKey(x.date, x.artist) === originalKey) : -1;
  if (key !== originalKey && concerts.some((x) => setlistKey(x.date, x.artist) === key)) {
    throw new Error("Концерт с такой датой и артистом уже есть");
  }
  if (idx >= 0) concerts[idx] = c;
  else concerts.push(c);
  concerts.sort((a, b) => byDate(a.date, b.date));

  if (originalKey && originalKey !== key) delete setlists[originalKey];
  const cleaned = clean(entry);
  if (cleaned) setlists[key] = cleaned;
  else delete setlists[key];
  const sorted = Object.fromEntries(Object.entries(setlists).sort(([a], [b]) => byDate(a.split("|")[0], b.split("|")[0])));

  await commit(before, { concerts, setlists: sorted }, `admin: ${idx >= 0 ? "update" : "add"} ${c.date} ${c.artist}`);
  return key;
}

export async function deleteConcert(key: string) {
  const before = await readAll();
  const setlists = { ...before.setlists };
  delete setlists[key];
  const concerts = before.concerts.filter((x) => setlistKey(x.date, x.artist) !== key);
  await commit(before, { concerts, setlists }, `admin: delete ${key.replace("|", " ")}`);
}

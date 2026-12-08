/**
 * Сет-листы и заметки хранятся в content/setlists.json.
 * Ключ — "DD.MM.YYYY|Артист" (точно как date и artist в concerts.json).
 * Редактировать удобнее через админку: `npm run dev` → http://localhost:3000/admin
 */
import setlistsData from '@/content/setlists.json';

export interface SetlistEntry {
  songs?: string[];
  encore?: string[];
  note?: string;
}

export interface Setlist {
  songs: string[];
  encore: string[];
  note?: string;
}

export const setlistKey = (date: string, artist: string) => `${date}|${artist}`;

const entries = setlistsData as Record<string, SetlistEntry>;

export function getSetlist(date: string, artist: string): Setlist | undefined {
  const e = entries[setlistKey(date, artist)];
  if (!e?.songs?.length) return undefined;
  return { songs: e.songs, encore: e.encore ?? [], note: e.note };
}

export function getNote(date: string, artist: string): string | undefined {
  return entries[setlistKey(date, artist)]?.note || undefined;
}

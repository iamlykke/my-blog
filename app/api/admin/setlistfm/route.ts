import { isAuthorized } from "@/lib/auth";

type FmSet = { encore?: number; song?: { name: string; tape?: boolean }[] };

export async function GET(request: Request) {
  if (!(await isAuthorized())) return Response.json({ error: "Нужно войти" }, { status: 401 });
  const apiKey = process.env.SETLISTFM_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Добавь SETLISTFM_API_KEY в .env.local / Vercel (ключ бесплатно: setlist.fm → Settings → API)" },
      { status: 501 },
    );
  }
  const url = new URL(request.url).searchParams.get("url") ?? "";
  const id = url.match(/-([0-9a-f]{6,8})\.html/)?.[1];
  if (!id) return Response.json({ error: "Не похоже на ссылку setlist.fm" }, { status: 400 });

  const res = await fetch(`https://api.setlist.fm/rest/1.0/setlist/${id}`, {
    headers: { "x-api-key": apiKey, Accept: "application/json" },
  });
  if (!res.ok) return Response.json({ error: `setlist.fm ответил ${res.status}` }, { status: 502 });

  const data: { sets?: { set?: FmSet[] } } = await res.json();
  const songs: string[] = [];
  const encore: string[] = [];
  for (const set of data.sets?.set ?? []) {
    const names = (set.song ?? []).filter((s) => s.name && !s.tape).map((s) => s.name);
    (set.encore ? encore : songs).push(...names);
  }
  return Response.json({ songs, encore });
}

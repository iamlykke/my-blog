import { deleteConcert, readAll, saveConcert } from "@/lib/adminStore";
import { isAuthorized } from "@/lib/auth";

const denied = () => Response.json({ error: "Нужно войти" }, { status: 401 });

export async function GET() {
  if (!(await isAuthorized())) return denied();
  try {
    return Response.json(await readAll());
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}

export async function PUT(request: Request) {
  if (!(await isAuthorized())) return denied();
  const { originalKey, concert, setlist } = await request.json();
  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(concert?.date ?? "") || !concert?.artist?.trim() || !concert?.location?.trim()) {
    return Response.json({ error: "Нужны дата (ДД.ММ.ГГГГ), артист и город" }, { status: 400 });
  }
  try {
    const key = await saveConcert(originalKey ?? null, concert, setlist ?? {});
    return Response.json({ key });
  } catch (e) {
    const msg = (e as Error).message;
    return Response.json({ error: msg }, { status: msg.startsWith("GitHub") ? 502 : 409 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthorized())) return denied();
  const key = new URL(request.url).searchParams.get("key");
  if (!key) return Response.json({ error: "key required" }, { status: 400 });
  try {
    await deleteConcert(key);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}

import { isAuthorized, isLocal } from "@/lib/auth";
import { readAll } from "@/lib/adminStore";
import { AdminPanel } from "@/components/AdminPanel";
import { AdminLogin } from "@/components/AdminLogin";
import "../soft.css";
import "./admin.css";

export const metadata = { title: "Admin · Concerts", robots: { index: false, follow: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string; login?: string }> }) {
  const { error, login } = await searchParams;
  // `?login` previews the sign-in screen locally, where the admin is open without auth.
  if (!(await isAuthorized()) || (isLocal() && login !== undefined)) {
    return <AdminLogin error={error} />;
  }
  return <AdminPanel initial={await readAll()} local={isLocal()} />;
}

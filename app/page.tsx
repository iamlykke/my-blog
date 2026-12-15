import { getAllConcerts } from "@/lib/concerts";
import { ConcertArchiveSoft } from "@/components/ConcertArchiveSoft";
import "./soft.css";

export default function Home() {
  const concerts = getAllConcerts();
  // Only the prerendered first paint uses this; the browser switches to its own date on load.
  const serverToday = new Date().toISOString().split("T")[0];
  return <ConcertArchiveSoft concerts={concerts} serverToday={serverToday} />;
}

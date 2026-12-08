import { getAllConcerts } from "@/lib/concerts";
import { ConcertArchiveSoft } from "@/components/ConcertArchiveSoft";
import "./soft.css";

export default function Home() {
  const concerts = getAllConcerts();
  return <ConcertArchiveSoft concerts={concerts} />;
}

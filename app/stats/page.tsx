import { Metadata } from "next";
import { getAllConcerts } from "@/lib/concerts";
import { SoftHeader } from "@/components/SoftHeader";
import { StatsView } from "@/components/StatsView";
import "../soft.css";

export const metadata: Metadata = {
  title: "Stats",
};

export default function StatsPage() {
  const concerts = getAllConcerts();
  // Only the prerendered first paint uses this; the browser switches to its own date on load.
  const serverToday = new Date().toISOString().split("T")[0];

  return (
    <div className="soft">
      <SoftHeader current="/stats" />
      <StatsView concerts={concerts} serverToday={serverToday} />
      <footer className="soft-footer">
        <span>Lykke · Concert archive</span>
      </footer>
    </div>
  );
}

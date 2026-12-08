import { Metadata } from "next";
import { getAllConcerts } from "@/lib/concerts";
import { SoftHeader } from "@/components/SoftHeader";
import { MapExplorer } from "@/components/MapExplorer";
import "../soft.css";

export const metadata: Metadata = {
  title: "Map",
};

export default function MapPage() {
  const concerts = getAllConcerts();

  return (
    <div className="soft soft-map-page">
      <SoftHeader current="/map" />
      <MapExplorer concerts={concerts} />
      <footer className="soft-footer">
        <span>Lykke · Concert archive</span>
        <span>Map data © OpenStreetMap contributors</span>
      </footer>
    </div>
  );
}

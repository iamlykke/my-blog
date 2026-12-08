"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, ZoomControl, useMap } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { CityData } from "@/components/MapExplorer";

const ACCENT = "#e5402f";
const INK = "#18181b";

function Camera({ cities, selected }: { cities: CityData[]; selected: string | null }) {
  const map = useMap();

  useEffect(() => {
    const wide = map.getContainer().clientWidth > 900;
    const padTL: [number, number] = wide ? [420, 48] : [32, 32];
    const city = cities.find((c) => c.city === selected);
    if (city) {
      map.flyTo(city.coords, Math.max(map.getZoom(), 6), { duration: 0.8 });
      if (wide) map.once("moveend", () => map.panBy([-190, 0], { animate: true, duration: 0.3 }));
    } else if (cities.length) {
      const bounds = cities.map((c) => c.coords) as LatLngBoundsExpression;
      map.flyToBounds(bounds, { paddingTopLeft: padTL, paddingBottomRight: [48, 48], duration: 0.8, maxZoom: 6 });
    }
  }, [map, cities, selected]);

  return null;
}

export function SoftMapCanvas({
  cities,
  selected,
  onSelect,
}: {
  cities: CityData[];
  selected: string | null;
  onSelect: (city: string | null) => void;
}) {
  return (
    <MapContainer
      center={[50, 20]}
      zoom={4}
      minZoom={3}
      className="soft-leaflet"
      scrollWheelZoom
      zoomControl={false}
      attributionControl={false}
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <ZoomControl position="bottomright" />
      <Camera cities={cities} selected={selected} />
      {cities.map((c) => {
        const active = c.city === selected;
        return (
          <CircleMarker
            key={c.city + (active ? "-on" : "")}
            center={c.coords}
            radius={6 + Math.min(c.concerts.length * 1.4, 16)}
            pathOptions={{
              fillColor: active ? INK : ACCENT,
              color: "#ffffff",
              weight: 2,
              fillOpacity: active ? 1 : 0.85,
            }}
            eventHandlers={{ click: () => onSelect(active ? null : c.city) }}
          >
            <Tooltip direction="top" offset={[0, -8]} className="soft-map-tip">
              <strong>{c.city}</strong> · {c.concerts.length}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

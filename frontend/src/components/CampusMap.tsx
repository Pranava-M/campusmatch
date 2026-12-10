import "leaflet/dist/leaflet.css";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import type { CampusScore } from "../types";

interface Props {
  center: [number, number];
  radiusKm: number;
  results: CampusScore[];
  activeId: number | null;
  onSelect: (id: number) => void;
}

function colorFor(c: CampusScore) {
  if (c.verdict === "NO_PIPELINE") return "#8a97a8";
  if (c.verdict === "OFFER_BELOW_MARKET") return "#c8492f";
  if (c.score >= 80) return "#148f77";
  if (c.score >= 65) return "#2445a8";
  return "#6b788c";
}

export default function CampusMap({ center, radiusKm, results, activeId, onSelect }: Props) {
  const zoom = radiusKm <= 25 ? 11 : radiusKm <= 50 ? 10 : radiusKm <= 100 ? 9 : 8;
  return (
    <MapContainer key={`${center.join()}-${radiusKm}`} center={center} zoom={zoom} scrollWheelZoom={false}
      className="h-[320px] w-full rounded-[var(--radius-card)]">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Circle center={center} radius={radiusKm * 1000}
        pathOptions={{ color: "#14202e", weight: 1, dashArray: "4 6", fillOpacity: 0.03 }} />
      {results.map((c) => (
        <CircleMarker
          key={c.collegeId}
          center={[c.latitude, c.longitude]}
          radius={c.collegeId === activeId ? 11 : 8}
          pathOptions={{ color: "#ffffff", weight: 2, fillColor: colorFor(c), fillOpacity: 0.95 }}
          eventHandlers={{ click: () => onSelect(c.collegeId) }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            <strong>{c.name}</strong>
            <br />
            Score {c.score}, {c.verdictLabel.toLowerCase()}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

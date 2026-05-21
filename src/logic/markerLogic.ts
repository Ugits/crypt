import type { Marker } from "./types";

export function createMarker(
  type: Marker["type"],
  position: string
): Marker {
  return {
    id: `${type}-${crypto.randomUUID()}`,
    type,
    position,
  };
}
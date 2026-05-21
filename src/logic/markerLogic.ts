import type { Marker } from "./types";

export function createMarker(
  type: Marker["type"],
  position: string,
  count: number
): Marker {
  return {
    id: `${type}-${count}`,
    type,
    position,
  };
}
import type { Marker, MarkerType } from "./types";

export function getSetupInstruction(markers: Marker[], activeTool: MarkerType): string {
  const hasEntrance = markers.some(m => m.type === "entrance");
  const hasTreasure = markers.some(m => m.type === "treasure");
  const wallsCount = markers.filter(m => m.type === "wall").length;

  if (activeTool === "entrance") {
    return hasEntrance ? "Move or place the entrance marker" : "Place the entrance marker";
  }
  if (activeTool === "treasure") {
    return hasTreasure ? "Move or place the treasure marker" : "Place the treasure marker";
  }
  if (activeTool === "wall") {
    if (wallsCount < 15) {
      return `Place walls (${wallsCount}/15)`;
    }
    return "";
  }
  return "Setup complete!";
}
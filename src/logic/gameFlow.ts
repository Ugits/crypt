import type { GameState, MarkerType } from "./types";

export function getInstruction(
    state: GameState): string {
          if (state.phase === "finished") {
    return "Setup complete!";
  }

  if (state.phase === "confirming") {
    return `Place ${state.currentMarkerType} at ${state.pendingPosition}?`;
  }

  if (state.currentMarkerType === "wall") {
    return `Place wall ${state.wallsPlaced + 1} of 15`;
  }

  return `Place the ${state.currentMarkerType}`;
}
    
export function getNextMarkerType(
  current: MarkerType,
  wallsPlaced: number
): MarkerType | null {
  if (current === "entrance") {
    return "treasure";
  }

  if (current === "treasure") {
    return "wall";
  }

  if (current === "wall") {
    if (wallsPlaced >= 14) {
      return null;
    }

    return "wall";
  }

  return null;
}
export type MarkerType = "entrance" | "treasure" | "wall" | "path";

export interface Marker {
  id: string;
  type: MarkerType;
  position: string; 
}

export interface CellData {
    id: string;
    row: number;
    col: number;    
}

export type PlacementPhase = "placing" | "confirming" | "finished";

export interface GameState {
    markers: Marker[];

    phase: PlacementPhase;

    currentMarkerType: MarkerType;

    pendingPosition: string | null;

    wallsPlaced: number;
}
 
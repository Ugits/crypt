export type MarkerType = "entrance" | "treasure" | "wall" | "path" | "opponent-guess path" | "opponent-guess wall";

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

export type PlacementPhase = "setup" | "setup-waiting" | "playing" | "playing-waiting" | "finished";

export interface GameState {
    markers: Marker[];
    phase: PlacementPhase;
    activeTool: MarkerType;
}

 
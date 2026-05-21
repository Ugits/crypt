export type MarkerType = "entrance" | "treasure" | "wall" | "path" | "opponent-guess path" | "opponent-guess wall";

export type PathVariant = "h" | "v" | "turn-tr" | "turn-tl" | "turn-br" | "turn-bl" | "end";

export interface Marker {
  id: string;
  type: MarkerType;
  position: string;
  variant?: PathVariant;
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

 
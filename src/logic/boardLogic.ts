import type { CellData } from "./types";

const SIZE = 7;

const letters = ["A", "B", "C", "D", "E", "F", "G"];

export function createBoard(): CellData[] {
    const cells: CellData[] = [];
    
    for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
         cells.push({
            id: `${letters[row]}${col + 1}`,
            row,
            col,
         });   
        }
    }
    
    return cells;
}
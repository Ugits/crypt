export function checkPathExists(
  entrancePos: string | undefined,
  treasurePos: string | undefined,
  wallPositions: Set<string>
): boolean {
  if (!entrancePos || !treasurePos) return true;
  if (entrancePos === treasurePos) return true;

  const queue: string[] = [entrancePos];
  const visited = new Set<string>([entrancePos]);

  const letters = ["A", "B", "C", "D", "E", "F", "G"];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === treasurePos) return true;

    const rowLetter = current[0];
    const colNum = parseInt(current.slice(1));
    const r = letters.indexOf(rowLetter);
    const c = colNum - 1;

    // 4 neighbors
    const directions = [
      { r: r - 1, c },
      { r: r + 1, c },
      { r, c: c - 1 },
      { r, c: c + 1 },
    ];

    for (const dir of directions) {
      if (dir.r >= 0 && dir.r < 7 && dir.c >= 0 && dir.c < 7) {
        const neighborId = `${letters[dir.r]}${dir.c + 1}`;
        if (!visited.has(neighborId) && !wallPositions.has(neighborId)) {
          visited.add(neighborId);
          queue.push(neighborId);
        }
      }
    }
  }

  return false;
}

export function checkPlayPathConnected(
  entrancePos: string,
  treasurePos: string,
  revealedPaths: Set<string>
): boolean {
  if (entrancePos === treasurePos) return true;

  const queue: string[] = [entrancePos];
  const visited = new Set<string>([entrancePos]);

  const letters = ["A", "B", "C", "D", "E", "F", "G"];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === treasurePos) return true;

    const rowLetter = current[0];
    const colNum = parseInt(current.slice(1));
    const r = letters.indexOf(rowLetter);
    const c = colNum - 1;

    // 4 neighbors
    const directions = [
      { r: r - 1, c },
      { r: r + 1, c },
      { r, c: c - 1 },
      { r, c: c + 1 },
    ];

    for (const dir of directions) {
      if (dir.r >= 0 && dir.r < 7 && dir.c >= 0 && dir.c < 7) {
        const neighborId = `${letters[dir.r]}${dir.c + 1}`;
        const isAllowed = neighborId === treasurePos || revealedPaths.has(neighborId);
        if (!visited.has(neighborId) && isAllowed) {
          visited.add(neighborId);
          queue.push(neighborId);
        }
      }
    }
  }

  return false;
}

export function areCellsAdjacent(posA: string, posB: string): boolean {
  const letters = ["A", "B", "C", "D", "E", "F", "G"];
  const rA = letters.indexOf(posA[0]);
  const cA = parseInt(posA.slice(1)) - 1;
  const rB = letters.indexOf(posB[0]);
  const cB = parseInt(posB.slice(1)) - 1;

  if (rA === -1 || rB === -1 || isNaN(cA) || isNaN(cB)) return false;

  return Math.abs(rA - rB) + Math.abs(cA - cB) === 1;
}

import type { PathVariant } from "./types";

/**
 * Determines the footstep display variant for a path cell based on which
 * adjacent cells are connected (path cells, entrance, or treasure).
 *
 * Bitmask:  hasUp | hasDown | hasLeft | hasRight
 *   L+R only          → "h"  (horizontal straight)
 *   U+D only          → "v"  (vertical straight)
 *   U+R               → "turn-tr"
 *   U+L               → "turn-tl"
 *   D+R               → "turn-br"
 *   D+L               → "turn-bl"
 *   ≤1 connection     → "end"
 *   3+ connections    → fallback to h or v
 */
export function getPathVariant(
  cellId: string,
  pathPositions: Set<string>,
  entrancePos?: string,
  treasurePos?: string
): PathVariant {
  const LETTERS = ["A", "B", "C", "D", "E", "F", "G"];
  const letter = cellId[0];
  const num = parseInt(cellId.slice(1));
  const r = LETTERS.indexOf(letter);
  const c = num - 1;

  const upId    = r > 0 ? `${LETTERS[r - 1]}${num}` : null;
  const downId  = r < 6 ? `${LETTERS[r + 1]}${num}` : null;
  const leftId  = c > 0 ? `${letter}${num - 1}` : null;
  const rightId = c < 6 ? `${letter}${num + 1}` : null;

  // Entrance and treasure count as connected neighbors for orientation purposes
  const connected = new Set<string>(pathPositions);
  if (entrancePos) connected.add(entrancePos);
  if (treasurePos) connected.add(treasurePos);

  const hasUp    = upId    !== null && connected.has(upId);
  const hasDown  = downId  !== null && connected.has(downId);
  const hasLeft  = leftId  !== null && connected.has(leftId);
  const hasRight = rightId !== null && connected.has(rightId);

  const count = (hasUp ? 1 : 0) + (hasDown ? 1 : 0) + (hasLeft ? 1 : 0) + (hasRight ? 1 : 0);

  if (count <= 1) return "end";

  if (hasLeft  && hasRight  && !hasUp   && !hasDown)  return "h";
  if (hasUp    && hasDown   && !hasLeft && !hasRight)  return "v";
  if (hasUp    && hasRight)  return "turn-tr";
  if (hasUp    && hasLeft)   return "turn-tl";
  if (hasDown  && hasRight)  return "turn-br";
  if (hasDown  && hasLeft)   return "turn-bl";

  // 3-4 connections: pick dominant axis
  return (hasLeft || hasRight) ? "h" : "v";
}

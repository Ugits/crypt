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



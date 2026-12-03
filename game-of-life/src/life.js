// Pure Game of Life logic on a wrapping (toroidal) grid, so patterns that
// leave one edge come back on the other side.
// Each cell stores its age: 0 = dead, 1 = just born, 2+ = generations survived.

const MAX_AGE = 255;

export function createWorld(cols, rows, density = 0, random = Math.random) {
  const cells = new Uint8Array(cols * rows);
  let population = 0;
  if (density > 0) {
    for (let i = 0; i < cells.length; i += 1) {
      if (random() < density) {
        cells[i] = 1;
        population += 1;
      }
    }
  }
  return { cols, rows, cells, generation: 0, population };
}

/** Applies Conway's rules once and returns a new world. */
export function nextGeneration(world) {
  const { cols, rows, cells } = world;
  const next = new Uint8Array(cells.length);
  const alive = (index) => (cells[index] === 0 ? 0 : 1);
  let population = 0;

  for (let y = 0; y < rows; y += 1) {
    const above = ((y + rows - 1) % rows) * cols;
    const row = y * cols;
    const below = ((y + 1) % rows) * cols;

    for (let x = 0; x < cols; x += 1) {
      const left = (x + cols - 1) % cols;
      const right = (x + 1) % cols;
      const neighbours =
        alive(above + left) + alive(above + x) + alive(above + right) +
        alive(row + left) + alive(row + right) +
        alive(below + left) + alive(below + x) + alive(below + right);

      const age = cells[row + x];
      // Survive with 2 or 3 neighbours, be born with exactly 3.
      if (neighbours === 3 || (age > 0 && neighbours === 2)) {
        next[row + x] = age > 0 ? Math.min(age + 1, MAX_AGE) : 1;
        population += 1;
      }
    }
  }

  return { cols, rows, cells: next, generation: world.generation + 1, population };
}

/** Sets the given [x, y] cells alive or dead; returns the same world if nothing changed. */
export function paintCells(world, points, makeAlive) {
  let cells = null;
  let { population } = world;

  for (const [x, y] of points) {
    const index = y * world.cols + x;
    const isAlive = (cells ?? world.cells)[index] > 0;
    if (isAlive === makeAlive) continue;
    cells ??= world.cells.slice();
    cells[index] = makeAlive ? 1 : 0;
    population += makeAlive ? 1 : -1;
  }

  return cells ? { ...world, cells, population } : world;
}

/** Grid cells on the straight line between two cells (Bresenham), so fast drags leave no gaps. */
export function lineBetween(x0, y0, x1, y1) {
  const points = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const stepX = x0 < x1 ? 1 : -1;
  const stepY = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  let x = x0;
  let y = y0;

  for (;;) {
    points.push([x, y]);
    if (x === x1 && y === y1) return points;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += stepX;
    }
    if (doubled <= dx) {
      error += dx;
      y += stepY;
    }
  }
}

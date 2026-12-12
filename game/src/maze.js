// Growing the hedge: maze generation, placement of the key / motes / Moon Gate,
// breadth-first distances and click-to-walk pathfinding. Pure logic, no drawing.
//
// A maze is a grid of cells. Each cell records which of its four sides still
// have hedge standing: walls = [north, east, south, west]. The keeper walks
// the cell centres; the renderer draws hedge along every standing wall.

import { makeRng } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2 }, // north
  { dx: 1, dy: 0, wall: 1, opposite: 3 },  // east
  { dx: 0, dy: 1, wall: 2, opposite: 0 },  // south
  { dx: -1, dy: 0, wall: 3, opposite: 1 }, // west
];

const idx = (maze, x, y) => y * maze.cols + x;
export const cellAt = (maze, x, y) => maze.cells[idx(maze, x, y)];
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

/** Neighbours reachable from (x, y) without pushing through hedge. */
export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(maze, nx, ny) && !cell.walls[dir.wall]) out.push({ x: nx, y: ny });
  }
  return out;
}

const degree = (maze, x, y) => openNeighbours(maze, x, y).length;

/** Breadth-first distances from a cell; -1 where the hedge never lets you reach. */
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[idx(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    for (const n of openNeighbours(maze, x, y)) {
      const i = idx(maze, n.x, n.y);
      if (dist[i] === -1) {
        dist[i] = dist[idx(maze, x, y)] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Shortest open path between two cells, inclusive of both ends, or null. */
export function findPath(maze, sx, sy, tx, ty) {
  if (!inBounds(maze, tx, ty)) return null;
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[idx(maze, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    if (x === tx && y === ty) break;
    for (const n of openNeighbours(maze, x, y)) {
      const i = idx(maze, n.x, n.y);
      if (prev[i] === -2) {
        prev[i] = idx(maze, x, y);
        queue.push(n);
      }
    }
  }
  if (prev[idx(maze, tx, ty)] === -2) return null;
  const path = [];
  let cur = idx(maze, tx, ty);
  while (cur !== -1) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  return path.reverse();
}

/**
 * Grow one garden. Recursive-backtracker carving gives long winding walks;
 * then a few dead-end walls are knocked through (the "braid") so the keeper
 * can loop around instead of always backtracking the same corridor.
 */
export function growMaze(garden, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = garden;
  const cells = Array.from({ length: cols * rows }, () => ({ walls: [true, true, true, true] }));
  const maze = { cols, rows, cells, garden, seed };

  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[idx(maze, 0, rows - 1)] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      return inBounds(maze, nx, ny) && !visited[idx(maze, nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const nx = cur.x + dir.dx;
    const ny = cur.y + dir.dy;
    cellAt(maze, cur.x, cur.y).walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opposite] = false;
    visited[idx(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }

  // Braid: open a second way out of some dead ends.
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (degree(maze, x, y) !== 1 || !rng.chance(garden.braid)) continue;
      const closed = DIRS.filter((dir) => {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        return inBounds(maze, nx, ny) && cellAt(maze, x, y).walls[dir.wall];
      });
      if (closed.length === 0) continue;
      const dir = rng.pick(closed);
      cellAt(maze, x, y).walls[dir.wall] = false;
      cellAt(maze, x + dir.dx, y + dir.dy).walls[dir.opposite] = false;
    }
  }

  placeFeatures(maze, rng);
  return maze;
}

/**
 * Put the keeper's start in the south-west corner, the Moon Gate in the cell
 * farthest from it, the Moon Key in a far dead end that is a proper detour
 * from the gate, and scatter ember motes — favouring dead ends, where a
 * detour should pay.
 */
function placeFeatures(maze, rng) {
  const { cols, rows } = maze;
  maze.start = { x: 0, y: rows - 1 };
  const fromStart = distancesFrom(maze, maze.start.x, maze.start.y);

  let gate = maze.start;
  let gateDist = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = fromStart[idx(maze, x, y)];
      if (d > gateDist) {
        gateDist = d;
        gate = { x, y };
      }
    }
  }
  maze.gate = gate;
  maze.solutionLength = gateDist;
  const fromGate = distancesFrom(maze, gate.x, gate.y);

  // The key: a dead end that is far from the start AND far from the gate, so
  // the run is start -> key -> gate, never a straight stroll.
  let key = null;
  let keyScore = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if ((x === maze.start.x && y === maze.start.y) || (x === gate.x && y === gate.y)) continue;
      const dStart = fromStart[idx(maze, x, y)];
      const dGate = fromGate[idx(maze, x, y)];
      const deadEndBonus = degree(maze, x, y) === 1 ? 14 : 0;
      const score = Math.min(dStart, dGate) * 2 + Math.max(dStart, dGate) + deadEndBonus + rng.range(0, 6);
      if (score > keyScore) {
        keyScore = score;
        key = { x, y };
      }
    }
  }
  maze.key = key;
  // The honest shortest run: start -> key -> gate. The HUD counts steps
  // against this, not the chained gate's unreachable shortcut.
  maze.routeLength = fromStart[idx(maze, key.x, key.y)] + fromGate[idx(maze, key.x, key.y)];

  // Ember motes: shuffled candidates, dead ends first, kept a few cells apart.
  const taken = new Set([
    idx(maze, maze.start.x, maze.start.y),
    idx(maze, gate.x, gate.y),
    idx(maze, key.x, key.y),
  ]);
  const candidates = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (taken.has(idx(maze, x, y))) continue;
      if (fromStart[idx(maze, x, y)] < 4) continue;
      candidates.push({ x, y, dead: degree(maze, x, y) === 1 });
    }
  }
  rng.shuffle(candidates);
  candidates.sort((a, b) => Number(b.dead) - Number(a.dead));
  maze.motes = [];
  for (const c of candidates) {
    if (maze.motes.length >= maze.garden.motes) break;
    if (maze.motes.some((m) => Math.abs(m.x - c.x) + Math.abs(m.y - c.y) < 3)) continue;
    maze.motes.push({ x: c.x, y: c.y, taken: false, phase: rng.range(0, Math.PI * 2) });
  }
}

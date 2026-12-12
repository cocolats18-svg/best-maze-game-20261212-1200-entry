// Emberhedge — shared constants: the stage, the five gardens, and the dusk palette.
// Everything is drawn on one 1280x800 logical canvas; CSS letterboxes it to the window.

export const VIEW = { width: 1280, height: 800 };

// The maze bed: where the hedge garden itself is planted. The right rail holds the
// explored map, the run counters and the controls card.
export const BED = { x: 34, y: 92, width: 884, height: 642 };
export const RAIL = { x: 942, width: 304 };

// Five gardens, each a larger hedge than the last. `par` is the seconds a tidy
// keeper needs; beating it earns a time bonus. `braid` is the share of dead-end
// walls knocked through so the hedge loops a little instead of being one long tree.
export const GARDENS = [
  { name: 'The Front Hedge', cols: 15, rows: 11, motes: 8, par: 95, braid: 0.10 },
  { name: 'Twilight Rows', cols: 19, rows: 13, motes: 11, par: 135, braid: 0.09 },
  { name: 'The Moth Garden', cols: 23, rows: 15, motes: 14, par: 180, braid: 0.08 },
  { name: 'Nightshade Walks', cols: 27, rows: 17, motes: 17, par: 235, braid: 0.07 },
  { name: 'The Moon Gate Deep', cols: 31, rows: 19, motes: 20, par: 300, braid: 0.06 },
];

export const PLAYER = {
  radius: 0.30,        // in cell units
  speed: 3.4,          // cells per second, lantern in hand — a brisk dusk walk
  sight: 1.75,         // cells around the keeper that count as explored
};

export const SCORE = { mote: 100, key: 250, gate: 500, parSecond: 10 };

// Dusk palette. Hedges are layered greens lit from above-left; the paths are
// worn slate; embers and the lantern share the warm amber; the Moon Gate is
// the one cool silver-blue light in the garden.
export const PALETTE = {
  skyTop: '#1c2150',
  skyBottom: '#0d1029',
  bedEdge: '#2a2140',
  pathA: '#3d4066',
  pathB: '#363a5e',
  pathWarm: '#4a4470',
  hedgeDark: '#12351f',
  hedge: '#1d5c33',
  hedgeLight: '#2e8a4a',
  hedgeTip: '#57b96e',
  amber: '#ffb84d',
  amberCore: '#ffe6b0',
  moon: '#bfe3ff',
  moonDeep: '#5f9fd8',
  ink: '#f3ead2',
  inkDim: '#b9b3d6',
  panel: 'rgba(18, 20, 48, 0.88)',
  panelEdge: 'rgba(255, 184, 77, 0.35)',
};

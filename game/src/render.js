// Drawing Emberhedge: a dusk garden on one canvas. The static hedge and slate
// paths are pre-rendered once per garden; each frame adds the living parts —
// embers, the Moon Key, the gate, the keeper and her lantern, the darkness
// that lifts where she has walked, and the explorer's map filling in.

import { BED, GARDENS, PALETTE, RAIL, SCORE, VIEW } from './config.js';
import { makeRng } from './random.js';

const SERIF = 'Georgia, "Times New Roman", serif';

/** Where a maze sits inside the bed: cell size in px and the top-left corner. */
export function geomFor(maze) {
  const cell = Math.min(BED.width / maze.cols, BED.height / maze.rows);
  return {
    cell,
    ox: BED.x + (BED.width - cell * maze.cols) / 2,
    oy: BED.y + (BED.height - cell * maze.rows) / 2,
    width: cell * maze.cols,
    height: cell * maze.rows,
  };
}

export const cellCenter = (geom, x, y) => ({
  x: geom.ox + (x + 0.5) * geom.cell,
  y: geom.oy + (y + 0.5) * geom.cell,
});

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, r = 14) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, color = PALETTE.ink, align = 'left', weight = 'normal', spacing = 0, italic = false } = {}) {
  ctx.save();
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${SERIF}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- static layer

let staticCache = { maze: null, canvas: null };
let maskCache = { maze: null, count: -1, canvas: null };
let darkCanvas = null;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

/** Wall segments of the maze in pixel space, each standing hedge side once. */
function wallSegments(maze, geom) {
  const segs = [];
  const { cell, ox, oy } = geom;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const walls = maze.cells[y * maze.cols + x].walls;
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (walls[0]) segs.push([px, py, px + cell, py]);           // north
      if (walls[3]) segs.push([px, py, px, py + cell]);           // west
      if (x === maze.cols - 1 && walls[1]) segs.push([px + cell, py, px + cell, py + cell]);
      if (y === maze.rows - 1 && walls[2]) segs.push([px, py + cell, px + cell, py + cell]);
    }
  }
  return segs;
}

function buildStaticLayer(state) {
  const { maze, geom } = state;
  const { cell, ox, oy } = geom;
  const canvas = makeCanvas(VIEW.width, VIEW.height);
  const ctx = canvas.getContext('2d');
  const rng = makeRng(`${maze.seed}:decor`);

  // Slate paths: a quiet checker with worn corners.
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.pathA : PALETTE.pathB;
      ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
      // Moss creeping in from a random corner.
      if (rng.chance(0.30)) {
        const cx = px + (rng.chance(0.5) ? cell * 0.12 : cell * 0.88);
        const cy = py + (rng.chance(0.5) ? cell * 0.12 : cell * 0.88);
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.42);
        grad.addColorStop(0, 'rgba(46, 110, 66, 0.35)');
        grad.addColorStop(1, 'rgba(46, 110, 66, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, cell, cell);
      }
      // Pebbles and the odd tiny night flower, kept off the walking line.
      if (rng.chance(0.22)) {
        ctx.fillStyle = 'rgba(200, 205, 235, 0.20)';
        ctx.beginPath();
        ctx.ellipse(px + cell * rng.range(0.15, 0.85), py + cell * rng.range(0.15, 0.85),
          cell * 0.045, cell * 0.03, rng.range(0, 3), 0, Math.PI * 2);
        ctx.fill();
      }
      if (rng.chance(0.10)) {
        const fx = px + cell * (rng.chance(0.5) ? 0.14 : 0.86);
        const fy = py + cell * (rng.chance(0.5) ? 0.14 : 0.86);
        ctx.fillStyle = rng.pick(['#c9a7eb', '#f2c6de', '#a7c8eb']);
        for (let p = 0; p < 5; p += 1) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * cell * 0.045, fy + Math.sin(a) * cell * 0.045, cell * 0.038, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = PALETTE.amberCore;
        ctx.beginPath();
        ctx.arc(fx, fy, cell * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The hedge itself: three strokes per wall — shadow, body, moonlit top —
  // then leaf speckle so it reads as foliage, not piping.
  const segs = wallSegments(maze, geom);
  const strokeSegs = (width, style, dx = 0, dy = 0) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segs) {
      ctx.moveTo(x1 + dx, y1 + dy);
      ctx.lineTo(x2 + dx, y2 + dy);
    }
    ctx.stroke();
  };
  strokeSegs(cell * 0.50, 'rgba(4, 12, 8, 0.55)', 0, cell * 0.07);
  strokeSegs(cell * 0.46, PALETTE.hedgeDark);
  strokeSegs(cell * 0.38, PALETTE.hedge, 0, -cell * 0.03);
  strokeSegs(cell * 0.20, PALETTE.hedgeLight, 0, -cell * 0.08);

  for (const [x1, y1, x2, y2] of segs) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const leaves = Math.max(2, Math.round(len / (cell * 0.16)));
    for (let i = 0; i < leaves; i += 1) {
      const t = rng();
      const lx = x1 + (x2 - x1) * t + rng.range(-cell * 0.13, cell * 0.13);
      const ly = y1 + (y2 - y1) * t + rng.range(-cell * 0.16, cell * 0.08);
      ctx.fillStyle = rng.pick([PALETTE.hedgeTip, PALETTE.hedgeLight, '#3f9e57', '#256b3c']);
      ctx.globalAlpha = rng.range(0.35, 0.9);
      ctx.beginPath();
      ctx.ellipse(lx, ly, cell * rng.range(0.035, 0.075), cell * rng.range(0.025, 0.05),
        rng.range(0, Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A few berries glowing faintly in the hedge.
    if (rng.chance(0.16)) {
      const t = rng.range(0.2, 0.8);
      ctx.fillStyle = '#e56b8c';
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - cell * 0.05, cell * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

function staticLayer(state) {
  if (staticCache.maze !== state.maze) {
    staticCache = { maze: state.maze, canvas: buildStaticLayer(state) };
    maskCache = { maze: null, count: -1, canvas: null };
  }
  return staticCache.canvas;
}

// ------------------------------------------------------------- explored mask

function exploredMask(state) {
  if (maskCache.maze === state.maze && maskCache.count === state.exploredCount) {
    return maskCache.canvas;
  }
  const { maze, geom } = state;
  const canvas = makeCanvas(VIEW.width, VIEW.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.explored[y * maze.cols + x]) continue;
      const c = cellCenter(geom, x, y);
      const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, geom.cell * 0.95);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(c.x - geom.cell, c.y - geom.cell, geom.cell * 2, geom.cell * 2);
    }
  }
  maskCache = { maze: state.maze, count: state.exploredCount, canvas };
  return canvas;
}

function drawDarkness(ctx, state) {
  if (!darkCanvas) darkCanvas = makeCanvas(VIEW.width, VIEW.height);
  const dctx = darkCanvas.getContext('2d');
  const { geom, player } = state;
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, VIEW.width, VIEW.height);
  dctx.fillStyle = 'rgba(7, 8, 26, 0.60)';
  dctx.fillRect(geom.ox - geom.cell, geom.oy - geom.cell, geom.width + geom.cell * 2, geom.height + geom.cell * 2);
  dctx.globalCompositeOperation = 'destination-out';
  dctx.globalAlpha = 0.62;
  dctx.drawImage(exploredMask(state), 0, 0);
  dctx.globalAlpha = 1;
  // The lantern itself: a warm clearing in the dark.
  const px = geom.ox + player.x * geom.cell;
  const py = geom.oy + player.y * geom.cell;
  const flicker = 1 + Math.sin(state.time * 9.3) * 0.02 + Math.sin(state.time * 23.7) * 0.012;
  const radius = geom.cell * 3.1 * flicker;
  const grad = dctx.createRadialGradient(px, py, 0, px, py, radius);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.fillStyle = grad;
  dctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  // The Moon Gate glows through the hedge-dark, always findable.
  const gate = cellCenter(geom, state.maze.gate.x, state.maze.gate.y);
  const gr = geom.cell * 1.7;
  const ggrad = dctx.createRadialGradient(gate.x, gate.y, 0, gate.x, gate.y, gr);
  ggrad.addColorStop(0, 'rgba(255,255,255,0.9)');
  ggrad.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.fillStyle = ggrad;
  dctx.fillRect(gate.x - gr, gate.y - gr, gr * 2, gr * 2);
  dctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCanvas, 0, 0);
}

// ------------------------------------------------------------------- pieces

function drawGate(ctx, state) {
  const { maze, geom } = state;
  const c = cellCenter(geom, maze.gate.x, maze.gate.y);
  const s = geom.cell;
  const open = state.hasKey;
  ctx.save();
  ctx.translate(c.x, c.y);
  // Light spilling from the portal.
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.15);
  glow.addColorStop(0, open ? 'rgba(150, 210, 255, 0.55)' : 'rgba(120, 160, 220, 0.30)');
  glow.addColorStop(1, 'rgba(120, 160, 220, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-s * 1.15, -s * 1.15, s * 2.3, s * 2.3);
  // Stone posts and arch.
  ctx.fillStyle = '#565d8f';
  roundRect(ctx, -s * 0.42, -s * 0.18, s * 0.17, s * 0.62, s * 0.05); ctx.fill();
  roundRect(ctx, s * 0.25, -s * 0.18, s * 0.17, s * 0.62, s * 0.05); ctx.fill();
  ctx.fillStyle = '#6a71a6';
  roundRect(ctx, -s * 0.44, -s * 0.20, s * 0.19, s * 0.10, s * 0.04); ctx.fill();
  roundRect(ctx, s * 0.25, -s * 0.20, s * 0.19, s * 0.10, s * 0.04); ctx.fill();
  ctx.strokeStyle = '#6a71a6';
  ctx.lineWidth = s * 0.15;
  ctx.beginPath();
  ctx.arc(0, -s * 0.16, s * 0.34, Math.PI, 0);
  ctx.stroke();
  // The portal: a swirling disc of moonlight.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.30, s * 0.40, 0, 0, Math.PI * 2);
  ctx.clip();
  const portal = ctx.createRadialGradient(0, s * 0.05, 0, 0, s * 0.08, s * 0.42);
  portal.addColorStop(0, open ? '#eaf7ff' : '#9db8d8');
  portal.addColorStop(0.55, open ? '#8fd0ff' : '#5f7fae');
  portal.addColorStop(1, open ? '#3a6fd8' : '#2c4470');
  ctx.fillStyle = portal;
  ctx.fillRect(-s * 0.3, -s * 0.34, s * 0.6, s * 0.84);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1.2, s * 0.028);
  for (let i = 0; i < 3; i += 1) {
    const a = state.time * (open ? 1.6 : 0.5) + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * (0.10 + i * 0.055), s * (0.16 + i * 0.075), a * 0.35, a, a + Math.PI * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  // Crescent moon crowning the arch — the way out, marked.
  ctx.save();
  ctx.translate(0, -s * 0.62);
  ctx.fillStyle = PALETTE.moon;
  ctx.shadowColor = PALETTE.moon;
  ctx.shadowBlur = s * 0.22;
  // Crescent via even-odd: a disc with an offset disc cut out of it.
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
  ctx.arc(s * 0.07, -s * 0.035, s * 0.11, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.shadowBlur = 0;
  ctx.restore();
  if (!open) {
    // Silver chain and padlock until the Moon Key is carried here.
    ctx.strokeStyle = 'rgba(210, 220, 245, 0.9)';
    ctx.lineWidth = Math.max(1.4, s * 0.035);
    ctx.setLineDash([s * 0.07, s * 0.045]);
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.22);
    ctx.lineTo(s * 0.36, s * 0.30);
    ctx.moveTo(s * 0.36, -s * 0.22);
    ctx.lineTo(-s * 0.36, s * 0.30);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#c8d2ee';
    roundRect(ctx, -s * 0.11, s * 0.02, s * 0.22, s * 0.20, s * 0.045); ctx.fill();
    ctx.strokeStyle = '#c8d2ee';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.arc(0, s * 0.02, s * 0.085, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#2c4470';
    ctx.beginPath();
    ctx.arc(0, s * 0.11, s * 0.038, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // A small carved sign by the gate — above it when the gate hugs the bed's
  // bottom edge, and nudged in from the sides.
  const labelY = c.y + s * 0.62 > BED.y + BED.height - 6 ? c.y - s * 0.92 : c.y + s * 0.62;
  const labelX = Math.max(BED.x + 44, Math.min(BED.x + BED.width - 44, c.x));
  text(ctx, 'MOON GATE', labelX, labelY, {
    size: Math.max(9, Math.min(13, s * 0.24)), color: PALETTE.moon, align: 'center', spacing: 2, weight: 'bold',
  });
}

function drawKey(ctx, state) {
  if (state.keyTaken) return;
  const { maze, geom } = state;
  const c = cellCenter(geom, maze.key.x, maze.key.y);
  const s = geom.cell;
  const bob = Math.sin(state.time * 2.2) * s * 0.06;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.75);
  glow.addColorStop(0, 'rgba(255, 205, 90, 0.50)');
  glow.addColorStop(1, 'rgba(255, 205, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5);
  ctx.rotate(Math.sin(state.time * 1.4) * 0.35 - 0.5);
  ctx.strokeStyle = '#ffd166';
  ctx.fillStyle = '#ffd166';
  ctx.lineWidth = s * 0.085;
  ctx.shadowColor = 'rgba(255, 190, 60, 0.9)';
  ctx.shadowBlur = s * 0.18;
  ctx.beginPath();
  ctx.arc(-s * 0.16, 0, s * 0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.03, 0);
  ctx.lineTo(s * 0.34, 0);
  ctx.stroke();
  ctx.fillRect(s * 0.20, 0, s * 0.07, s * 0.16);
  ctx.fillRect(s * 0.30, 0, s * 0.07, s * 0.22);
  ctx.restore();
}

function drawMotes(ctx, state) {
  const { maze, geom } = state;
  const s = geom.cell;
  for (const mote of maze.motes) {
    if (mote.taken) continue;
    const c = cellCenter(geom, mote.x, mote.y);
    const pulse = 0.82 + Math.sin(state.time * 3 + mote.phase) * 0.18;
    const bob = Math.sin(state.time * 2 + mote.phase) * s * 0.05;
    const r = s * 0.13 * pulse;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 0, c.x, c.y + bob, s * 0.5);
    glow.addColorStop(0, 'rgba(255, 184, 77, 0.55)');
    glow.addColorStop(1, 'rgba(255, 184, 77, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - s * 0.5, c.y + bob - s * 0.5, s, s);
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.amberCore;
    ctx.beginPath();
    ctx.arc(c.x - r * 0.25, c.y + bob - r * 0.25, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawKeeper(ctx, state) {
  const { geom, player } = state;
  const s = geom.cell;
  const px = geom.ox + player.x * s;
  const py = geom.oy + player.y * s;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * s * 0.05 : Math.sin(state.time * 2) * s * 0.015;
  const face = player.facing >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(px, py);
  // Ground shadow.
  ctx.fillStyle = 'rgba(3, 4, 14, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.30, s * 0.26, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -bob);
  // Lantern arm first, behind the cloak edge.
  const swing = player.moving ? Math.sin(player.walkPhase) * 0.35 : Math.sin(state.time * 1.8) * 0.10;
  const lx = face * s * 0.34;
  const ly = s * 0.10 + Math.cos(swing) * s * 0.03;
  ctx.strokeStyle = '#4a2c5a';
  ctx.lineWidth = s * 0.10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(face * s * 0.10, -s * 0.02);
  ctx.lineTo(lx, ly - s * 0.10);
  ctx.stroke();
  // Cloak: a plum bell with a lighter hem.
  const cloak = ctx.createLinearGradient(0, -s * 0.42, 0, s * 0.32);
  cloak.addColorStop(0, '#9668c2');
  cloak.addColorStop(1, '#5d3a7a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.44);
  ctx.quadraticCurveTo(s * 0.30, -s * 0.30, s * 0.28, s * 0.26);
  ctx.quadraticCurveTo(0, s * 0.36, -s * 0.28, s * 0.26);
  ctx.quadraticCurveTo(-s * 0.30, -s * 0.30, 0, -s * 0.44);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 184, 77, 0.65)';
  ctx.lineWidth = Math.max(1.2, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, s * 0.22);
  ctx.quadraticCurveTo(0, s * 0.33, s * 0.26, s * 0.22);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#7a4fa3';
  ctx.beginPath();
  ctx.arc(0, -s * 0.30, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6d7b8';
  ctx.beginPath();
  ctx.arc(face * s * 0.03, -s * 0.28, s * 0.145, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33231f';
  const blink = Math.sin(state.time * 0.9) > 0.985 ? 0.2 : 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(face * s * 0.03 + side * s * 0.055, -s * 0.29, s * 0.018, s * 0.026 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#b5764f';
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  ctx.arc(face * s * 0.03, -s * 0.235, s * 0.045, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Scarf knot.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, -s * 0.12, s * 0.055, 0, Math.PI * 2);
  ctx.fill();
  // The lantern: brass cage, warm heart.
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(swing * 0.6);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.85);
  glow.addColorStop(0, 'rgba(255, 196, 90, 0.75)');
  glow.addColorStop(1, 'rgba(255, 196, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-s * 0.85, -s * 0.85, s * 1.7, s * 1.7);
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = Math.max(1.2, s * 0.035);
  ctx.beginPath();
  ctx.arc(0, -s * 0.13, s * 0.06, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#a87f36';
  roundRect(ctx, -s * 0.11, -s * 0.13, s * 0.22, s * 0.05, s * 0.02); ctx.fill();
  roundRect(ctx, -s * 0.11, s * 0.10, s * 0.22, s * 0.05, s * 0.02); ctx.fill();
  const flame = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.13);
  flame.addColorStop(0, '#fff3cf');
  flame.addColorStop(0.5, PALETTE.amber);
  flame.addColorStop(1, 'rgba(255, 140, 40, 0.15)');
  ctx.fillStyle = flame;
  roundRect(ctx, -s * 0.085, -s * 0.09, s * 0.17, s * 0.20, s * 0.05); ctx.fill();
  ctx.strokeStyle = 'rgba(90, 64, 24, 0.85)';
  ctx.lineWidth = Math.max(1, s * 0.022);
  for (const bx of [-0.085, 0, 0.085]) {
    ctx.beginPath();
    ctx.moveTo(bx * s, -s * 0.09);
    ctx.lineTo(bx * s, s * 0.11);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawPathHint(ctx, state) {
  const { geom } = state;
  // A faint preview follows the mouse; the marked path she is walking is
  // brighter, with a ring on its destination.
  const preview = !state.path && state.screen === 'play' && !state.paused ? state.hoverPath : null;
  if (preview && preview.length > 1) {
    ctx.save();
    ctx.fillStyle = 'rgba(191, 227, 255, 0.8)';
    for (let i = 1; i < preview.length; i += 1) {
      const c = cellCenter(geom, preview[i].x, preview[i].y);
      ctx.globalAlpha = 0.16 + 0.30 * (i / preview.length);
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(1.8, geom.cell * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const path = state.path;
  if (!path || path.length < 1) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 230, 176, 0.9)';
  for (let i = 0; i < path.length; i += 1) {
    const c = cellCenter(geom, path[i].x, path[i].y);
    ctx.globalAlpha = 0.35 + 0.55 * ((i + 1) / path.length);
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(2, geom.cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  const dest = cellCenter(geom, path[path.length - 1].x, path[path.length - 1].y);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dest.x, dest.y, geom.cell * 0.20 * (1 + Math.sin(state.time * 5) * 0.12), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Fireflies drifting over the hedge — seeded homes, wandering on sine paths. */
function drawFireflies(ctx, state) {
  const { geom } = state;
  const rng = makeRng(`${state.maze.seed}:fireflies`);
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const hx = geom.ox + rng() * geom.width;
    const hy = geom.oy + rng() * geom.height;
    const phase = rng.range(0, Math.PI * 2);
    const drift = rng.range(9, 26);
    const x = hx + Math.sin(state.time * 0.35 + phase) * drift;
    const y = hy + Math.cos(state.time * 0.27 + phase * 1.7) * drift * 0.7;
    const glow = Math.max(0, Math.sin(state.time * 1.3 + phase * 3));
    if (glow < 0.08) continue;
    ctx.globalAlpha = glow * 0.8;
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ffcf6e';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, 1 - p.t / p.life);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of state.floaters) {
    const a = Math.max(0, 1 - f.t / f.life);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, f.text, f.x, f.y - f.t * 42, {
      size: f.size, color: f.color, align: 'center', weight: 'bold',
    });
    ctx.restore();
  }
}

// ---------------------------------------------------------------------- HUD

function drawMinimap(ctx, state, x, y, w) {
  const { maze } = state;
  const cell = Math.min(w / maze.cols, 150 / maze.rows);
  const mw = cell * maze.cols;
  const mh = cell * maze.rows;
  const ox = x + (w - mw) / 2;
  const oy = y;
  roundRect(ctx, ox - 6, oy - 6, mw + 12, mh + 12, 10);
  ctx.fillStyle = '#10122e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(185, 179, 214, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      const i = cy * maze.cols + cx;
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      if (!state.explored[i]) {
        ctx.fillStyle = 'rgba(70, 76, 120, 0.16)';
        ctx.fillRect(px, py, cell, cell);
        continue;
      }
      ctx.fillStyle = '#3f4470';
      ctx.fillRect(px, py, cell, cell);
      const walls = maze.cells[i].walls;
      ctx.strokeStyle = '#2e8a4a';
      ctx.lineWidth = Math.max(1.4, cell * 0.30);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (cx === maze.cols - 1 && walls[1]) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (cy === maze.rows - 1 && walls[2]) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const mote of maze.motes) {
    if (!mote.taken && state.explored[mote.y * maze.cols + mote.x]) dot(mote.x, mote.y, PALETTE.amber, Math.max(1.6, cell * 0.16));
  }
  if (!state.keyTaken && state.explored[maze.key.y * maze.cols + maze.key.x]) {
    dot(maze.key.x, maze.key.y, '#ffd166', Math.max(2.4, cell * 0.24));
  }
  // The way out is marked from the first step: a silver moon on the map.
  const gx = ox + (maze.gate.x + 0.5) * cell;
  const gy = oy + (maze.gate.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.moon;
  ctx.shadowColor = PALETTE.moon;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(gx, gy, Math.max(3, cell * 0.30), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#10122e';
  ctx.beginPath();
  ctx.arc(gx + cell * 0.14, gy - cell * 0.08, Math.max(2.4, cell * 0.24), 0, Math.PI * 2);
  ctx.fill();
  // The keeper, pulsing.
  const pulse = 1 + Math.sin(state.time * 4) * 0.25;
  ctx.fillStyle = '#fff3cf';
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * cell, oy + state.player.y * cell, Math.max(3, cell * 0.26) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return mh + 12;
}

function button(ctx, state, id, x, y, w, h, label, { primary = false, size = 16 } = {}) {
  const hover = state.hover && state.hover.x >= x && state.hover.x <= x + w
    && state.hover.y >= y && state.hover.y <= y + h;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = primary
    ? (hover ? '#ffc46b' : PALETTE.amber)
    : (hover ? 'rgba(70, 76, 140, 0.95)' : 'rgba(38, 42, 86, 0.95)');
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffe6b0' : 'rgba(185, 179, 214, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size, align: 'center', weight: 'bold', color: primary ? '#3a2410' : PALETTE.ink,
  });
  state.buttons.push({ id, x, y, w, h });
}

function drawRail(ctx, state) {
  const x = RAIL.x;
  const w = RAIL.width;
  panel(ctx, x, BED.y, w, BED.height);
  const innerX = x + 18;
  const innerW = w - 36;
  let y = BED.y + 26;
  text(ctx, "EXPLORER'S MAP", innerX, y, { size: 15, weight: 'bold', spacing: 3, color: PALETTE.amber });
  const exploredPct = Math.round((state.exploredCount / (state.maze.cols * state.maze.rows)) * 100);
  text(ctx, exploredPct >= 100 ? 'the whole hedge' : `${exploredPct}% walked`, x + w - 18, y, { size: 14, align: 'right', color: PALETTE.inkDim, italic: true });
  y += 16;
  y += drawMinimap(ctx, state, innerX, y, innerW) + 8;
  text(ctx, 'The map fills in as you walk.  ☾ marks the Moon Gate.', innerX, y + 6, { size: 12.5, color: PALETTE.inkDim, italic: true });
  y += 26;

  // Key status chip.
  roundRect(ctx, innerX, y, innerW, 40, 10);
  ctx.fillStyle = state.hasKey ? 'rgba(255, 209, 102, 0.16)' : 'rgba(95, 159, 216, 0.12)';
  ctx.fill();
  ctx.strokeStyle = state.hasKey ? 'rgba(255, 209, 102, 0.6)' : 'rgba(95, 159, 216, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, state.hasKey ? 'Moon Key in hand — the gate will open' : 'Find the Moon Key to open the gate',
    innerX + innerW / 2, y + 21, { size: 14.5, align: 'center', color: state.hasKey ? '#ffd166' : PALETTE.moon, weight: 'bold' });
  y += 52;

  // The run, timed and counted.
  const stats = [
    ['TIME', formatTime(state.levelTime), `par ${formatTime(state.maze.garden.par)}`],
    ['STEPS', String(state.steps), `shortest route ${state.maze.routeLength}`],
    ['EMBERS', `${state.motesGot} / ${state.maze.motes.length}`, `+${SCORE.mote} each`],
    ['SCORE', String(state.score), `garden ${state.levelIndex + 1} of ${GARDENS.length}`],
  ];
  const colW = innerW / 2;
  stats.forEach(([label, value, sub], i) => {
    const cx = innerX + (i % 2) * colW;
    const cy = y + Math.floor(i / 2) * 74;
    text(ctx, label, cx, cy, { size: 12, spacing: 2.5, color: PALETTE.inkDim, weight: 'bold' });
    text(ctx, value, cx, cy + 26, { size: 30, weight: 'bold', color: PALETTE.ink });
    text(ctx, sub, cx, cy + 50, { size: 12, color: PALETTE.inkDim, italic: true });
  });
  y += 150;

  const bw = (innerW - 16) / 3;
  button(ctx, state, 'pause', innerX, y, bw, 38, state.paused ? '▶ Resume' : '❚❚ Pause', { size: 13.5 });
  button(ctx, state, 'restart', innerX + bw + 8, y, bw, 38, '↺ Restart', { size: 13.5 });
  button(ctx, state, 'mute', innerX + (bw + 8) * 2, y, bw, 38, state.muted ? '♪ Muted' : '♪ Sound', { size: 13.5 });
  y += 52;

  text(ctx, 'HOW TO WALK', innerX, y, { size: 13, weight: 'bold', spacing: 2.5, color: PALETTE.amber });
  const lines = [
    'Arrows or WASD — walk the paths',
    'Click or drag — mark a path, she follows',
    'P pause · R restart · M mute',
    'Gather embers, fetch the key,',
    'then slip out through the Moon Gate.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, innerX, y + 23 + i * 20, { size: 13.5, color: PALETTE.inkDim });
  });
}

function drawHeader(ctx, state) {
  // A small lantern flame for a logo.
  ctx.save();
  ctx.translate(52, 42);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
  glow.addColorStop(0, 'rgba(255, 196, 90, 0.55)');
  glow.addColorStop(1, 'rgba(255, 196, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-30, -30, 60, 60);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.quadraticCurveTo(9, -2, 6, 8);
  ctx.quadraticCurveTo(3, 15, 0, 15);
  ctx.quadraticCurveTo(-3, 15, -6, 8);
  ctx.quadraticCurveTo(-9, -2, 0, -15);
  ctx.fill();
  ctx.fillStyle = PALETTE.amberCore;
  ctx.beginPath();
  ctx.ellipse(0, 6, 3.4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, 'EMBERHEDGE', 78, 43, { size: 27, weight: 'bold', spacing: 4, color: PALETTE.ink });
  text(ctx, state.maze.garden.name, VIEW.width / 2 - 90, 43, { size: 21, align: 'center', italic: true, color: PALETTE.inkDim });
  // Garden pips.
  const pipX = VIEW.width - 34 - GARDENS.length * 26;
  GARDENS.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(pipX + i * 26, 36, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < state.levelIndex ? PALETTE.amber : i === state.levelIndex ? '#fff3cf' : 'rgba(185,179,214,0.35)';
    ctx.fill();
    if (i === state.levelIndex) {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
  text(ctx, `Garden ${state.levelIndex + 1} of ${GARDENS.length}`, VIEW.width - 34, 60,
    { size: 13, align: 'right', color: PALETTE.inkDim, italic: true });
}

function drawBackdrop(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars, seeded once so they hold still.
  const rng = makeRng('emberhedge-stars');
  for (let i = 0; i < 130; i += 1) {
    const sx = rng() * VIEW.width;
    const sy = rng() * VIEW.height;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * rng.range(0.4, 1.1) + i));
    ctx.fillStyle = `rgba(230, 236, 255, ${0.16 * tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, rng.range(0.6, 1.7), 0, Math.PI * 2);
    ctx.fill();
  }
  // The bed's earthen rim.
  roundRect(ctx, BED.x - 12, BED.y - 12, BED.width + 24, BED.height + 24, 20);
  ctx.fillStyle = PALETTE.bedEdge;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 184, 77, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawMessage(ctx, state) {
  const y = BED.y + BED.height + 38;
  const msg = state.message && state.time < state.message.until ? state.message.text : state.hint;
  if (msg) {
    text(ctx, msg, BED.x + BED.width / 2, y, { size: 17, align: 'center', italic: true, color: PALETTE.inkDim });
  }
  text(ctx, `run time ${formatTime(state.totalTime)} · ${state.totalSteps} steps in all`,
    RAIL.x + RAIL.width / 2, y, { size: 14, align: 'center', color: PALETTE.inkDim });
}

// ------------------------------------------------------------------ screens

function dimWorld(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(6, 7, 22, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, state) {
  dimWorld(ctx, 0.42);
  const cx = BED.x + BED.width / 2;
  text(ctx, 'EMBERHEDGE', cx, 168, { size: 84, weight: 'bold', spacing: 10, align: 'center', color: PALETTE.ink });
  text(ctx, 'a lantern-lit hedge labyrinth', cx, 224, { size: 25, italic: true, align: 'center', color: PALETTE.amber });
  panel(ctx, cx - 330, 262, 660, 252, 18);
  const lines = [
    ['☾', 'Five hedge gardens, grown fresh from a seed,', 'each one larger and darker than the last.'],
    ['◆', 'Find the Moon Key hidden in a far dead end —', 'the Moon Gate stays chained without it.'],
    ['✦', 'Gather ember motes along the way, watch', "your explorer's map fill in as you walk,"],
    ['◷', 'and beat par time. Every run is timed', 'and every step is counted.'],
  ];
  lines.forEach(([icon, a, b], i) => {
    const ly = 302 + i * 54;
    text(ctx, icon, cx - 272, ly + 11, { size: 26, align: 'center', color: PALETTE.amber });
    text(ctx, a, cx - 232, ly, { size: 19, color: PALETTE.ink });
    text(ctx, b, cx - 232, ly + 25, { size: 19, color: PALETTE.inkDim });
  });
  button(ctx, state, 'begin', cx - 150, 542, 300, 58, 'Begin the walk  →', { primary: true, size: 22 });
  text(ctx, 'Arrows / WASD to walk · click a path and she follows · P pause · R restart · M mute',
    cx, 640, { size: 16, align: 'center', color: PALETTE.inkDim });
  text(ctx, `seed ${state.seed} — add ?seed=N to the address for a different garden`,
    cx, 672, { size: 14, align: 'center', italic: true, color: 'rgba(185,179,214,0.75)' });
}

function statRows(ctx, rows, cx, y) {
  rows.forEach(([label, value], i) => {
    const ry = y + i * 34;
    text(ctx, label, cx - 190, ry, { size: 18, color: PALETTE.inkDim });
    text(ctx, value, cx + 190, ry, { size: 18, align: 'right', weight: 'bold', color: PALETTE.ink });
  });
  return y + rows.length * 34;
}

function drawLevelClear(ctx, state) {
  dimWorld(ctx, 0.5);
  const cx = BED.x + BED.width / 2;
  const c = state.lastClear;
  panel(ctx, cx - 300, 150, 600, 470, 20);
  text(ctx, '☾', cx, 205, { size: 44, align: 'center', color: PALETTE.moon });
  text(ctx, `${state.maze.garden.name} — cleared`, cx, 258, { size: 34, weight: 'bold', align: 'center', color: PALETTE.ink });
  text(ctx, 'The gate sighs shut behind you. The next hedge is taller.', cx, 292,
    { size: 17, italic: true, align: 'center', color: PALETTE.inkDim });
  const endY = statRows(ctx, [
    ['Time', `${formatTime(c.time)}  (par ${formatTime(state.maze.garden.par)})`],
    ['Steps', `${c.steps}  (shortest route ${state.maze.routeLength})`],
    ['Embers gathered', `${c.motes} / ${state.maze.motes.length}`],
    ['Map explored', `${c.exploredPct}%`],
    ['Gate bonus', `+${c.gateBonus}`],
    ['Time bonus', `+${c.timeBonus}`],
    ['Score', String(state.score)],
  ], cx, 338);
  button(ctx, state, 'next', cx - 160, endY + 22, 320, 56,
    `Into ${GARDENS[state.levelIndex + 1].name}  →`, { primary: true, size: 19 });
}

function drawGameClear(ctx, state) {
  dimWorld(ctx, 0.45);
  const cx = BED.x + BED.width / 2;
  panel(ctx, cx - 320, 128, 640, 520, 20);
  text(ctx, '☾', cx, 188, { size: 52, align: 'center', color: PALETTE.moon });
  text(ctx, 'Out under the open moon', cx, 246, { size: 40, weight: 'bold', align: 'center', color: PALETTE.ink });
  text(ctx, state.rank, cx, 288, { size: 21, italic: true, align: 'center', color: PALETTE.amber });
  const endY = statRows(ctx, [
    ['All five gardens', 'cleared'],
    ['Total time', formatTime(state.totalTime)],
    ['Total steps', String(state.totalSteps)],
    ['Embers gathered', `${state.totalMotes} / ${state.totalMotesPossible}`],
    ['Final score', String(state.score)],
  ], cx, 342);
  button(ctx, state, 'again', cx - 150, endY + 30, 300, 56, 'Walk it again  →', { primary: true, size: 20 });
  text(ctx, 'A new seed grows a new hedge: ?seed=N', cx, endY + 112,
    { size: 15, align: 'center', italic: true, color: PALETTE.inkDim });
}

function drawPaused(ctx, state) {
  dimWorld(ctx, 0.55);
  const cx = BED.x + BED.width / 2;
  panel(ctx, cx - 220, 260, 440, 250, 18);
  text(ctx, 'Paused', cx, 322, { size: 40, weight: 'bold', align: 'center', color: PALETTE.ink });
  text(ctx, 'The lantern waits. The hedge holds its breath.', cx, 362,
    { size: 16, italic: true, align: 'center', color: PALETTE.inkDim });
  button(ctx, state, 'resume', cx - 130, 398, 260, 52, 'Resume the walk', { primary: true, size: 19 });
  text(ctx, 'P or Esc to resume · R to restart the garden', cx, 482,
    { size: 14, align: 'center', color: PALETTE.inkDim });
}

/** Paint one frame. `state.buttons` is rebuilt for click handling. */
export function draw(ctx, state) {
  state.buttons = [];
  drawBackdrop(ctx, state);
  drawHeader(ctx, state);
  ctx.save();
  roundRect(ctx, BED.x - 12, BED.y - 12, BED.width + 24, BED.height + 24, 20);
  ctx.clip();
  ctx.drawImage(staticLayer(state), 0, 0);
  drawPathHint(ctx, state);
  drawMotes(ctx, state);
  drawKey(ctx, state);
  drawGate(ctx, state);
  if (state.screen !== 'title') drawDarkness(ctx, state);
  drawFireflies(ctx, state);
  drawKeeper(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();
  drawRail(ctx, state);
  drawMessage(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'levelClear') drawLevelClear(ctx, state);
  else if (state.screen === 'gameClear') drawGameClear(ctx, state);
  else if (state.paused) drawPaused(ctx, state);
}

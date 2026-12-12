// Emberhedge — game state and the walk itself.
//
// You are the lantern keeper of a hedge labyrinth at dusk. In each of five
// gardens: find the Moon Key in a far dead end, gather ember motes, and slip
// out through the chained Moon Gate. The explorer's map fills in as you
// walk; the run is timed and every step counted.
//
//   ?seed=N               grow a particular set of gardens
//   ?shot=start|play|end  stage a deterministic scene for screenshots

import { GARDENS, PLAYER, SCORE } from './config.js';
import { findPath, growMaze } from './maze.js';
import { cellCenter, draw, formatTime, geomFor } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? String(Math.floor(Math.random() * 90000) + 10000);
const shot = params.get('shot');
const audio = makeAudio();

const state = {
  screen: 'title', // title | play | levelClear | gameClear
  paused: false,
  muted: false,
  seed,
  time: 0,
  levelIndex: 0,
  maze: null,
  geom: null,
  player: { x: 0.5, y: 0.5, facing: 1, moving: false, walkPhase: 0 },
  explored: null,
  exploredCount: 0,
  hasKey: false,
  keyTaken: false,
  motesGot: 0,
  steps: 0,
  levelTime: 0,
  score: 0,
  scoreAtLevelStart: 0,
  totalTime: 0,
  totalSteps: 0,
  totalMotes: 0,
  totalMotesPossible: GARDENS.reduce((sum, g) => sum + g.motes, 0),
  path: null,
  hover: null,
  hoverPath: null,
  hoverCellKey: '',
  particles: [],
  floaters: [],
  message: null,
  hint: '',
  lastClear: null,
  rank: '',
  buttons: [],
  cellKey: '',
  stepSoundAt: 0,
  lockedHintAt: -10,
};

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

function say(text, seconds = 4) {
  state.message = { text, until: state.time + seconds };
  announce(text);
}

function startLevel(index) {
  state.levelIndex = index;
  state.maze = growMaze(GARDENS[index], `${seed}:garden-${index}`);
  state.geom = geomFor(state.maze);
  state.player.x = state.maze.start.x + 0.5;
  state.player.y = state.maze.start.y + 0.5;
  state.player.facing = 1;
  state.player.moving = false;
  state.explored = new Uint8Array(state.maze.cols * state.maze.rows);
  state.exploredCount = 0;
  state.hasKey = false;
  state.keyTaken = false;
  state.motesGot = 0;
  state.steps = 0;
  state.levelTime = 0;
  state.scoreAtLevelStart = state.score;
  state.path = null;
  state.particles = [];
  state.floaters = [];
  state.cellKey = `${state.maze.start.x},${state.maze.start.y}`;
  state.hint = 'Find the Moon Key, then reach the Moon Gate ☾.';
  markExplored();
}

function newRun() {
  state.score = 0;
  state.totalTime = 0;
  state.totalSteps = 0;
  state.totalMotes = 0;
  startLevel(0);
}

function markExplored() {
  const { maze, player } = state;
  const r = PLAYER.sight;
  const x0 = Math.max(0, Math.floor(player.x - r));
  const x1 = Math.min(maze.cols - 1, Math.ceil(player.x + r));
  const y0 = Math.max(0, Math.floor(player.y - r));
  const y1 = Math.min(maze.rows - 1, Math.ceil(player.y + r));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x + 0.5 - player.x;
      const dy = y + 0.5 - player.y;
      if (dx * dx + dy * dy > r * r) continue;
      const i = y * maze.cols + x;
      if (!state.explored[i]) {
        state.explored[i] = 1;
        state.exploredCount += 1;
      }
    }
  }
}

// --------------------------------------------------------------- collisions
// The keeper is a circle in cell units; hedge walls are the cell edges.
// Push the circle out of any wall segment it overlaps, checking the 3x3
// cells around her — that is every wall she could possibly touch.

function collide() {
  const { maze, player } = state;
  const r = PLAYER.radius;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - 1; y <= cy + 1; y += 1) {
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const walls = maze.cells[y * maze.cols + x].walls;
      const segs = [];
      if (walls[0]) segs.push([x, y, x + 1, y]);
      if (walls[1]) segs.push([x + 1, y, x + 1, y + 1]);
      if (walls[2]) segs.push([x, y + 1, x + 1, y + 1]);
      if (walls[3]) segs.push([x, y, x, y + 1]);
      for (const [x1, y1, x2, y2] of segs) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const t = Math.max(0, Math.min(1, ((player.x - x1) * dx + (player.y - y1) * dy) / (dx * dx + dy * dy)));
        const nearX = x1 + dx * t;
        const nearY = y1 + dy * t;
        const ox = player.x - nearX;
        const oy = player.y - nearY;
        const distSq = ox * ox + oy * oy;
        if (distSq < r * r && distSq > 1e-9) {
          const dist = Math.sqrt(distSq);
          player.x = nearX + (ox / dist) * r;
          player.y = nearY + (oy / dist) * r;
        }
      }
    }
  }
  player.x = Math.max(r, Math.min(maze.cols - r, player.x));
  player.y = Math.max(r, Math.min(maze.rows - r, player.y));
}

// ------------------------------------------------------------------- events

function burst(cellX, cellY, color, count = 16) {
  const c = cellCenter(state.geom, cellX, cellY);
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    state.particles.push({
      x: c.x, y: c.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 36,
      r: 2 + Math.random() * 3, color, t: 0, life: 0.7 + Math.random() * 0.6,
    });
  }
}

function floater(cellX, cellY, text, color = '#ffe6b0', size = 20) {
  const c = cellCenter(state.geom, cellX, cellY);
  state.floaters.push({ x: c.x, y: c.y - state.geom.cell * 0.4, text, color, size, t: 0, life: 1.5 });
}

function checkPickups() {
  const { maze, player } = state;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (const mote of maze.motes) {
    if (mote.taken) continue;
    const dx = mote.x + 0.5 - player.x;
    const dy = mote.y + 0.5 - player.y;
    if (dx * dx + dy * dy < 0.22) {
      mote.taken = true;
      state.motesGot += 1;
      state.totalMotes += 1;
      state.score += SCORE.mote;
      audio.mote();
      burst(mote.x, mote.y, '#ffb84d', 14);
      floater(mote.x, mote.y, `+${SCORE.mote}`);
      if (state.motesGot === maze.motes.length) say('Every ember in this garden is yours. ✦', 4);
    }
  }
  if (!state.keyTaken && cx === maze.key.x && cy === maze.key.y) {
    const dx = maze.key.x + 0.5 - player.x;
    const dy = maze.key.y + 0.5 - player.y;
    if (dx * dx + dy * dy < 0.30) {
      state.keyTaken = true;
      state.hasKey = true;
      state.score += SCORE.key;
      audio.key();
      burst(maze.key.x, maze.key.y, '#ffd166', 26);
      floater(maze.key.x, maze.key.y, `Moon Key +${SCORE.key}`, '#ffd166', 22);
      state.hint = 'The Moon Gate ☾ will open now — follow the silver moon on your map.';
      say('The Moon Key is yours. The gate will open.', 5);
    }
  }
  if (cx === maze.gate.x && cy === maze.gate.y) {
    const dx = maze.gate.x + 0.5 - player.x;
    const dy = maze.gate.y + 0.5 - player.y;
    if (dx * dx + dy * dy < 0.20) {
      if (state.hasKey) clearLevel();
      else if (state.time - state.lockedHintAt > 3) {
        state.lockedHintAt = state.time;
        audio.locked();
        say('Chained shut. The Moon Key is hidden in a far dead end.', 4);
      }
    }
  }
}

function clearLevel() {
  const garden = state.maze.garden;
  const timeBonus = Math.max(0, Math.round((garden.par - state.levelTime) * SCORE.parSecond));
  state.score += SCORE.gate + timeBonus;
  state.lastClear = {
    time: state.levelTime,
    steps: state.steps,
    motes: state.motesGot,
    exploredPct: Math.round((state.exploredCount / (state.maze.cols * state.maze.rows)) * 100),
    gateBonus: SCORE.gate,
    timeBonus,
  };
  burst(state.maze.gate.x, state.maze.gate.y, '#bfe3ff', 42);
  state.path = null;
  state.hoverPath = null;
  state.hint = '';
  if (state.levelIndex >= GARDENS.length - 1) {
    state.screen = 'gameClear';
    const ratio = state.totalMotes / state.totalMotesPossible;
    state.rank = state.score >= 6500
      ? 'Keeper of the First Lantern — a flawless dusk walk.'
      : ratio >= 0.75
        ? 'Ember Keeper — the hedge barely slowed you.'
        : 'Lantern Keeper — out before full dark, embers in hand.';
    audio.fanfare();
    announce(`All five gardens cleared in ${formatTime(state.totalTime)}. Final score ${state.score}.`);
  } else {
    state.screen = 'levelClear';
    audio.gate();
    announce(`${garden.name} cleared in ${formatTime(state.levelTime)}, ${state.steps} steps.`);
  }
}

// ------------------------------------------------------------------- update

function movePlayer(dt, input) {
  const { player } = state;
  let vx = 0;
  let vy = 0;
  const dir = input.direction();
  if (dir) {
    state.path = null; // taking the reins cancels a marked path
    vx = dir.x;
    vy = dir.y;
  } else if (state.path && state.path.length > 0) {
    const target = state.path[0];
    const dx = target.x + 0.5 - player.x;
    const dy = target.y + 0.5 - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) {
      state.path.shift();
      if (state.path.length === 0) state.path = null;
    } else {
      vx = dx / dist;
      vy = dy / dist;
    }
  }
  player.moving = vx !== 0 || vy !== 0;
  if (!player.moving) return;
  if (Math.abs(vx) > 0.1) player.facing = vx > 0 ? 1 : -1;
  const beforeX = player.x;
  const beforeY = player.y;
  player.x += vx * PLAYER.speed * dt;
  player.y += vy * PLAYER.speed * dt;
  collide();
  const moved = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.walkPhase += moved * 9;
  if (moved < PLAYER.speed * dt * 0.25 && dir && state.time - state.stepSoundAt > 0.45) {
    state.stepSoundAt = state.time;
    audio.bump();
  } else if (moved > 0 && state.time - state.stepSoundAt > 0.34) {
    state.stepSoundAt = state.time;
    audio.step();
  }
  const cellKey = `${Math.floor(player.x)},${Math.floor(player.y)}`;
  if (cellKey !== state.cellKey) {
    state.cellKey = cellKey;
    state.steps += 1;
    state.totalSteps += 1;
  }
  markExplored();
  checkPickups();
}

function update(dt, input) {
  state.time += dt;
  for (const p of state.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.vx *= 0.98;
  }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < f.life);
  if (state.screen !== 'play' || state.paused) return;
  state.levelTime += dt;
  state.totalTime += dt;
  movePlayer(dt, input);
}

// -------------------------------------------------------------------- input

function walkTo(point) {
  if (state.screen !== 'play' || state.paused) return;
  const { geom, maze, player } = state;
  const tx = Math.floor((point.x - geom.ox) / geom.cell);
  const ty = Math.floor((point.y - geom.oy) / geom.cell);
  if (tx < 0 || ty < 0 || tx >= maze.cols || ty >= maze.rows) return;
  const path = findPath(maze, Math.floor(player.x), Math.floor(player.y), tx, ty);
  if (path && path.length > 1) {
    state.path = path.slice(1);
    audio.click();
  }
}

function pressButton(id) {
  audio.unlock();
  if (id === 'begin' || id === 'again') {
    newRun();
    state.screen = 'play';
    audio.click();
    say(`${GARDENS[0].name}. Find the Moon Key.`, 4);
  } else if (id === 'next') {
    startLevel(state.levelIndex + 1);
    state.screen = 'play';
    audio.click();
    say(`${GARDENS[state.levelIndex].name}. The hedge grows taller…`, 4);
  } else if (id === 'pause' || id === 'resume') {
    if (state.screen === 'play') state.paused = !state.paused;
  } else if (id === 'restart') {
    if (state.screen === 'play' || state.screen === 'levelClear') {
      state.score = state.scoreAtLevelStart;
      state.totalMotes -= state.motesGot;
      state.totalSteps -= state.steps;
      startLevel(state.levelIndex);
      state.screen = 'play';
      state.paused = false;
      say('Back to the garden gate. The hedge regrows the same way.', 3.5);
    }
  } else if (id === 'mute') {
    state.muted = audio.toggleMute();
  }
}

const input = makeInput(canvas, {
  onAnyKey() {
    audio.unlock();
  },
  onPause() {
    if (state.screen === 'play') state.paused = !state.paused;
  },
  onRestart() {
    pressButton('restart');
  },
  onMute() {
    pressButton('mute');
  },
  onConfirm() {
    if (state.screen === 'title') pressButton('begin');
    else if (state.screen === 'levelClear') pressButton('next');
    else if (state.screen === 'gameClear') pressButton('again');
    else if (state.paused) state.paused = false;
  },
  onPointerDown(point) {
    audio.unlock();
    state.hover = point;
    const hit = [...state.buttons].reverse().find((b) =>
      point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
    if (hit) {
      pressButton(hit.id);
      return;
    }
    walkTo(point);
  },
  onPointerMove(point, dragging) {
    state.hover = point;
    if (dragging) {
      walkTo(point);
      return;
    }
    // Preview the route a click would mark, recomputed only on cell change.
    if (state.screen !== 'play' || state.paused || state.path) {
      state.hoverPath = null;
      return;
    }
    const { geom, maze, player } = state;
    const tx = Math.floor((point.x - geom.ox) / geom.cell);
    const ty = Math.floor((point.y - geom.oy) / geom.cell);
    const key = `${tx},${ty},${Math.floor(player.x)},${Math.floor(player.y)}`;
    if (key === state.hoverCellKey) return;
    state.hoverCellKey = key;
    state.hoverPath = tx >= 0 && ty >= 0 && tx < maze.cols && ty < maze.rows
      ? findPath(maze, Math.floor(player.x), Math.floor(player.y), tx, ty)
      : null;
  },
  onPointerUp() {},
});

// --------------------------------------------------------------------- loop

newRun();

if (shot) {
  // Screenshot scenes: stage a real, deterministic moment, paint it, and flag
  // readiness. No loop, no audio, no randomness beyond the seed.
  stageShot(shot, { state, startLevel, newRun, clearLevel, markExplored });
  draw(ctx, state);
  requestAnimationFrame(() => {
    draw(ctx, state);
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, input);
    draw(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

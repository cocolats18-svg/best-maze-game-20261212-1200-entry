// The screenshot scenes behind ?shot=start|play|end. Each one stages a real
// moment of the game — same rules, same renderer — walked there by an
// autopilot along true shortest paths, so the frame is what playing looks
// like and the same seed always gives the same frame.

import { findPath } from './maze.js';
import { GARDENS, PLAYER, SCORE } from './config.js';

/**
 * Walk the keeper cell by cell along a shortest path, collecting whatever
 * she passes and filling the explorer's map exactly as play would. The
 * clock and step counter advance at her real walking speed.
 */
function walkPath(game, path, maxCells = Infinity) {
  const { state } = game;
  let walked = 0;
  for (const cell of path.slice(1)) {
    if (walked >= maxCells) break;
    state.player.x = cell.x + 0.5;
    state.player.y = cell.y + 0.5;
    state.steps += 1;
    state.totalSteps += 1;
    state.levelTime += 1 / PLAYER.speed;
    state.totalTime += 1 / PLAYER.speed;
    walked += 1;
    game.markExplored();
    for (const mote of state.maze.motes) {
      if (!mote.taken && mote.x === cell.x && mote.y === cell.y) {
        mote.taken = true;
        state.motesGot += 1;
        state.totalMotes += 1;
        state.score += SCORE.mote;
      }
    }
    if (!state.keyTaken && state.maze.key.x === cell.x && state.maze.key.y === cell.y) {
      state.keyTaken = true;
      state.hasKey = true;
      state.score += SCORE.key;
    }
  }
  return walked;
}

/** Detour to the nearest few ember motes, as a real keeper would. */
function gatherMotes(game, count) {
  const { state } = game;
  for (let n = 0; n < count; n += 1) {
    let best = null;
    for (const mote of state.maze.motes) {
      if (mote.taken) continue;
      const path = pathFromKeeper(game, mote);
      if (path && (!best || path.length < best.length)) best = path;
    }
    if (!best) return;
    walkPath(game, best);
  }
}

function pathFromKeeper(game, target) {
  const { state } = game;
  return findPath(
    state.maze,
    Math.floor(state.player.x), Math.floor(state.player.y),
    target.x, target.y,
  );
}

export function stageShot(shot, game) {
  const { state } = game;
  state.time = 12.4; // a settled moment: lantern lit, gate swirling, embers pulsing
  if (shot === 'start') {
    game.newRun();
    state.screen = 'title';
    // Let the first garden show behind the title, fully grown.
    state.explored.fill(1);
    state.exploredCount = state.maze.cols * state.maze.rows;
    return;
  }
  if (shot === 'play') {
    // Mid-walk in the second garden: key fetched, embers gathered, the map
    // half-filled, on her way to the Moon Gate.
    game.newRun();
    state.score = 1450;
    game.startLevel(1);
    state.screen = 'play';
    gatherMotes(game, 3);
    walkPath(game, pathFromKeeper(game, state.maze.key));
    const toGate = pathFromKeeper(game, state.maze.gate);
    walkPath(game, toGate, Math.floor(toGate.length * 0.32));
    state.player.facing = 1;
    state.hint = 'The Moon Gate ☾ will open now — follow the silver moon on your map.';
    state.message = { text: 'The Moon Key is yours. The gate will open.', until: state.time + 60 };
    // Show the marked path she is following to the gate.
    state.path = pathFromKeeper(game, state.maze.gate)?.slice(1) ?? null;
    return;
  }
  // end: the last garden cleared, out under the open moon.
  game.newRun();
  state.score = 4900;
  state.totalMotes = 46;
  game.startLevel(GARDENS.length - 1);
  state.screen = 'play';
  gatherMotes(game, 6);
  walkPath(game, pathFromKeeper(game, state.maze.key));
  walkPath(game, pathFromKeeper(game, state.maze.gate));
  state.levelTime = 214;
  state.totalTime = 612;
  state.totalSteps = 1187;
  game.clearLevel();
  state.time = 12.4;
}

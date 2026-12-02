// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (sit
// under the lowest drone to shoot it, sidestep anything falling on the skiff, chase a salvage
// cell when the sky above it is clear), so the frame is what a short game really looks like
// and the same seed always gives the same frame. The end scene's pilot is careless on purpose:
// it never fires and never dodges, so the drift catches it, as a hurried player is caught.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const WAVE_TARGET = 3;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Seconds until staying put (or drifting `dx`) runs the skiff into a drone or an orb. */
function timeToHit(state, dx, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - 24, Math.max(24, player.x + dx * PLAYER.speed * t));
    for (const e of state.enemies) {
      const y = e.y + e.speed * t;
      if (Math.abs(y - player.y) < e.radius + PLAYER.radius && Math.abs(e.x - x) < e.radius + PLAYER.radius) return t;
    }
    for (const b of state.enemyBullets) {
      const y = b.y + b.vy * t;
      const bx = b.x + b.vx * t;
      if (Math.abs(y - player.y) < 26 && Math.abs(bx - x) < 26) return t;
    }
  }
  return Infinity;
}

/** Steer toward the lowest drone (or a nearby cell when safe), dodging what falls on us. */
function autopilot(state) {
  const player = state.player;
  let target = null;
  let lowest = -1;
  for (const e of state.enemies) {
    if (e.y > lowest) {
      lowest = e.y;
      target = e.x;
    }
  }
  let cell = null;
  for (const c of state.cells) {
    if (cell === null || c.y > cell.y) cell = c;
  }
  if (cell !== null && timeToHit(state, 0, 0.5) === Infinity) target = cell.x;
  if (target === null) target = FIELD.width / 2;
  const centre = player.x;
  const wanted = target > centre + 10 ? 1 : target < centre - 10 ? -1 : 0;
  const horizon = 0.7;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const dir of [0, -1, 1]) {
    if (dir === wanted) continue;
    const t = timeToHit(state, dir, horizon);
    if (t > bestTime) {
      bestTime = t;
      best = dir;
    }
  }
  return { x: best, y: 0 };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.attract(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A careless pilot: no fire, no dodge, so the drift takes the skiff down.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, { x: 0, y: 0 }, false, null) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'wave') {
    // Play well until wave 3 is thick with drones, so the shot shows the escalation.
    for (let i = 0; i < 240 / STEP; i += 1) {
      const steer = autopilot(world.state);
      world.step(STEP, steer, true, null);
      if (world.state.wave >= WAVE_TARGET && world.state.enemies.length >= 6) break;
      if (world.state.over) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const steer = autopilot(world.state);
    if (world.step(STEP, steer, true, null) & EVENT_OVER) break;
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by a simple autopilot
// (turn toward the nearest unsurveyed world, brake on approach, hold scan in range,
// dodge the nearest rock ahead, then fly home), so each frame is what a real game
// looks like and the same seed always gives the same frame.
import { SCAN, SHIP, STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_FAILED } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;

/** Shortest signed turn from `from` to `to`, in radians. */
function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Steer and thrust for one step: fly at `target`, brake on approach, scan in range. */
function autopilot(state) {
  const ship = state.ship;
  let target = null;
  if (state.data >= 7) {
    target = { x: state.station.x, y: state.station.y, radius: state.station.radius, isStation: true };
  } else {
    let best = Infinity;
    for (const w of state.worlds) {
      if (w.surveyed) continue;
      const d = Math.hypot(ship.x - w.x, ship.y - w.y);
      if (d < best) { best = d; target = w; }
    }
  }
  if (!target) return { steer: 0, thrust: false, brake: false, scan: false };

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  let want = Math.atan2(dy, dx);

  // Dodge the nearest rock roughly ahead: bias the heading away from it.
  let dodge = 0;
  for (const a of state.asteroids) {
    const adx = a.x - ship.x;
    const ady = a.y - ship.y;
    const ad = Math.hypot(adx, ady);
    if (ad < 150 && ad > 1) {
      const ahead = Math.cos(angleDiff(ship.angle, Math.atan2(ady, adx)));
      if (ahead > 0.55) dodge = angleDiff(Math.atan2(ady, adx), ship.angle) > 0 ? -0.9 : 0.9;
    }
  }
  want += dodge * 0.5;

  const diff = angleDiff(ship.angle, want);
  const steer = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const speed = Math.hypot(ship.vx, ship.vy);
  const closing = (ship.vx * dx + ship.vy * dy) / Math.max(1, dist);

  const inScanRange = !target.isStation && dist - target.radius < SCAN.range;
  let thrust = false;
  let brake = false;
  let scan = false;
  if (inScanRange) {
    scan = true;
    if (speed > 70) brake = true;
    else if (dist - target.radius > SCAN.range * 0.55) thrust = Math.abs(diff) < 0.5;
  } else if (target.isStation) {
    if (dist < 150) brake = closing > 60;
    else thrust = Math.abs(diff) < 0.5;
  } else if (dist < 220 && closing > 130) {
    brake = true;
  } else {
    thrust = Math.abs(diff) < 0.6;
  }
  return { steer, thrust, brake, scan };
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { steer: 0, thrust: false, brake: false, scan: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'survey') {
    // Fly until a scan completes, then hold the frame while the banner is fresh.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const before = world.state.data;
      const events = world.step(STEP, autopilot(world.state), false);
      if (world.state.data > before) {
        for (let j = 0; j < 0.5 / STEP; j += 1) world.step(STEP, { steer: 0, thrust: false, brake: true, scan: false }, false);
        return { screen: SCREEN_PLAY, best: world.state.score };
      }
      if (events & (EVENT_COMPLETE | EVENT_FAILED)) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_COMPLETE | EVENT_FAILED)) break;
  }
  const over = world.state.over;
  return {
    screen: over === 'complete' ? SCREEN_COMPLETE : over ? SCREEN_OVER : SCREEN_PLAY,
    best: world.state.score,
  };
}

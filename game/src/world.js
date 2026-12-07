// Starfall Survey — the simulation: one ship, seven worlds, a station, a star, drifting
// asteroids and resource pods, all in a fixed 3600x2400 sector. The ship flies with real
// inertia (thrust, drift, retrobrake); fuel is the route decision, and every surveyed
// world pays helium-3 back. Survey all seven, then dock at Waystation Halcyon.
import { MISSION, PALETTE, SCORE, SCAN, SHIP, STATION, WORLD, WORLDS } from './config.js';
import { range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_DISCOVERY = 4;
export const EVENT_SCAN_TICK = 8;
export const EVENT_COMPLETE = 16;
export const EVENT_FAILED = 32;

const ASTEROID_COUNT = 26;
const POD_HE3_COUNT = 14;
const POD_XENO_COUNT = 8;
const POD_RADIUS = 13;

/** Distance between two points. */
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A point inside the sector, at least `clear` away from every point in `awayFrom`. */
function scatteredPoint(random, awayFrom, clear, margin = 140) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const x = range(random, margin, WORLD.width - margin);
    const y = range(random, margin, WORLD.height - margin);
    let ok = true;
    for (const p of awayFrom) {
      if (dist(x, y, p.x, p.y) < clear + (p.r ?? 0)) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return { x: range(random, 300, WORLD.width - 300), y: range(random, 300, WORLD.height - 300) };
}

export function createWorld(random) {
  const state = {
    time: 0,
    clock: MISSION.clockSeconds,
    score: 0,
    data: 0,
    he3: 0,
    xeno: 0,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    over: null, // null | 'complete' | 'adrift' | 'hull' | 'time'
    overReason: '',
    banner: null, // { title, sub, until }
    log: [],
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invuln: 0 },
    star: { x: 3050, y: 430, radius: 150 },
    station: { x: 560, y: 1750, radius: STATION.radius },
    worlds: [],
    asteroids: [],
    pods: [],
    particles: [],
  };

  function addLog(text, kind = 'info') {
    state.log.unshift({ text, kind, t: state.time });
    if (state.log.length > 30) state.log.length = 30;
  }

  function place() {
    const placed = [{ x: state.station.x, y: state.station.y, r: 320 }, { x: state.star.x, y: state.star.y, r: 420 }];
    state.worlds = WORLDS.map((def) => {
      const p = scatteredPoint(random, placed, 260);
      placed.push({ x: p.x, y: p.y, r: def.radius + 130 });
      return {
        def, x: p.x, y: p.y, radius: def.radius,
        surveyed: false, scanProgress: 0, spin: range(random, 0.02, 0.12) * (random() < 0.5 ? -1 : 1),
        phase: range(random, 0, Math.PI * 2),
        craters: Array.from({ length: 7 }, () => ({ a: range(random, 0, Math.PI * 2), d: range(random, 0.2, 0.7), r: range(random, 0.08, 0.2) })),
      };
    });
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      const p = scatteredPoint(random, [...placed, ...state.worlds.map((w) => ({ x: w.x, y: w.y, r: w.radius + 110 }))], 60);
      state.asteroids.push({
        x: p.x, y: p.y, radius: range(random, 13, 30),
        vx: range(random, -14, 14), vy: range(random, -14, 14),
        angle: range(random, 0, Math.PI * 2), spin: range(random, -0.4, 0.4),
        bumps: Array.from({ length: 8 }, () => range(random, 0.75, 1.15)),
      });
    }
    for (let i = 0; i < POD_HE3_COUNT; i += 1) {
      const p = scatteredPoint(random, placed, 60);
      state.pods.push({ x: p.x, y: p.y, kind: 'he3', taken: false, bob: range(random, 0, Math.PI * 2) });
    }
    for (let i = 0; i < POD_XENO_COUNT; i += 1) {
      const p = scatteredPoint(random, placed, 60);
      state.pods.push({ x: p.x, y: p.y, kind: 'xeno', taken: false, bob: range(random, 0, Math.PI * 2) });
    }
  }

  function reset() {
    state.time = 0;
    state.clock = MISSION.clockSeconds;
    state.score = 0;
    state.data = 0;
    state.he3 = 0;
    state.xeno = 0;
    state.fuel = SHIP.fuelMax;
    state.hull = SHIP.hullMax;
    state.over = null;
    state.overReason = '';
    state.banner = null;
    state.log = [];
    state.particles = [];
    state.ship = { x: state.station.x + 150, y: state.station.y - 40, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invuln: 0 };
    state.worlds = [];
    state.asteroids = [];
    state.pods = [];
    place();
    addLog(`Launched from ${STATION.name}. Seven worlds to survey.`, 'info');
    addLog('Fuel is the route. Surveyed worlds pay helium-3 back.', 'info');
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = range(Math.random, 0, Math.PI * 2);
      const s = range(Math.random, 20, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: range(Math.random, 0.3, 0.8), max: 0.8, color, size: range(Math.random, 1.5, 3.5) });
    }
    if (state.particles.length > 400) state.particles.splice(0, state.particles.length - 400);
  }

  /**
   * Advance the world one fixed step. `input` is { steer, thrust, brake, scan }.
   * In `demo` the ship idles in a slow loop by the station and nothing can end.
   */
  function step(dt, input, demo = false) {
    let events = EVENT_NONE;
    state.time += dt;
    const ship = state.ship;
    if (ship.invuln > 0) ship.invuln -= dt;
    if (state.banner && state.time > state.banner.until) state.banner = null;

    // Asteroids and pods drift whether anyone is playing or not.
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < 40) { a.x = 40; a.vx = Math.abs(a.vx); }
      if (a.x > WORLD.width - 40) { a.x = WORLD.width - 40; a.vx = -Math.abs(a.vx); }
      if (a.y < 40) { a.y = 40; a.vy = Math.abs(a.vy); }
      if (a.y > WORLD.height - 40) { a.y = WORLD.height - 40; a.vy = -Math.abs(a.vy); }
    }
    for (const p of state.pods) p.bob += dt;

    if (demo) {
      // A slow, lazy loop by the station: the title screen is alive behind the words.
      const cx = state.station.x + 260;
      const cy = state.station.y - 60;
      const want = Math.atan2(cy - ship.y, cx - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-1.2 * dt, Math.min(1.2 * dt, diff));
      ship.vx += Math.cos(ship.angle) * 90 * dt;
      ship.vy += Math.sin(ship.angle) * 90 * dt;
      ship.vx *= Math.exp(-0.6 * dt);
      ship.vy *= Math.exp(-0.6 * dt);
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      ship.thrusting = true;
      return events;
    }

    if (state.over) return events;

    // Steering and thrust, with real inertia.
    ship.angle += input.steer * SHIP.turn * dt;
    ship.thrusting = false;
    if (input.thrust && state.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      ship.thrusting = true;
      const bx = ship.x - Math.cos(ship.angle) * 18;
      const by = ship.y - Math.sin(ship.angle) * 18;
      state.particles.push({ x: bx, y: by, vx: -Math.cos(ship.angle) * 120 + range(Math.random, -25, 25), vy: -Math.sin(ship.angle) * 120 + range(Math.random, -25, 25), life: 0.45, max: 0.45, color: Math.random() < 0.5 ? PALETTE.amber : PALETTE.teal, size: range(Math.random, 2, 4) });
    }
    if (input.brake) {
      const f = Math.max(0, 1 - SHIP.brake * dt);
      ship.vx *= f;
      ship.vy *= f;
    }
    const dragF = Math.exp(-SHIP.drag * dt);
    ship.vx *= dragF;
    ship.vy *= dragF;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 30) { ship.x = WORLD.width - 30; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 30) { ship.y = WORLD.height - 30; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Mission clock.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.over = 'time';
      state.overReason = 'The mission clock ran out over the Veil.';
      return EVENT_FAILED;
    }

    // Scanning: hold E inside a world's scan ring to survey it.
    let nearest = null;
    let nearestD = Infinity;
    for (const w of state.worlds) {
      if (w.surveyed) continue;
      const d = dist(ship.x, ship.y, w.x, w.y) - w.radius;
      if (d < nearestD) { nearestD = d; nearest = w; }
    }
    if (nearest && nearestD < SCAN.range && input.scan) {
      nearest.scanProgress += dt / SCAN.seconds;
      if (Math.floor(state.time * 2.5) !== Math.floor((state.time - dt) * 2.5)) events |= EVENT_SCAN_TICK;
      if (nearest.scanProgress >= 1) {
        nearest.surveyed = true;
        nearest.scanProgress = 0;
        state.data += 1;
        state.he3 += nearest.def.he3;
        state.xeno += nearest.def.xeno;
        state.score += SCORE.perWorld + nearest.def.xeno * SCORE.perXeno;
        state.fuel = Math.min(SHIP.fuelMax, state.fuel + nearest.def.he3 * 0.75);
        state.banner = { title: `Surveyed: ${nearest.def.name}`, sub: nearest.def.blurb, until: state.time + 3.2 };
        addLog(`Surveyed ${nearest.def.name} — ${nearest.def.blurb} (+${nearest.def.he3} He-3)`, 'discovery');
        burst(nearest.x, nearest.y, PALETTE.teal, 26, 160);
        events |= EVENT_DISCOVERY;
      }
    } else {
      for (const w of state.worlds) {
        if (!w.surveyed && w.scanProgress > 0) w.scanProgress = Math.max(0, w.scanProgress - dt * 0.8);
      }
    }

    // Resource pods.
    for (const p of state.pods) {
      if (p.taken) continue;
      if (dist(ship.x, ship.y, p.x, p.y) < SHIP.radius + POD_RADIUS + 8) {
        p.taken = true;
        if (p.kind === 'he3') {
          state.fuel = Math.min(SHIP.fuelMax, state.fuel + 10);
          state.he3 += 10;
          state.score += SCORE.perHe3;
          addLog('Picked up a helium-3 canister. +10 fuel.', 'pickup');
        } else {
          state.xeno += 1;
          state.score += SCORE.perXeno;
          addLog('Xenocrystal shard secured. The survey fund grows.', 'pickup');
        }
        burst(p.x, p.y, p.kind === 'he3' ? PALETTE.gold : PALETTE.teal, 12, 90);
        events |= EVENT_PICKUP;
      }
    }

    // Asteroids: a hit costs hull and throws the ship off course.
    for (const a of state.asteroids) {
      if (dist(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius) {
        if (ship.invuln <= 0) {
          state.hull -= SHIP.hitDamage;
          ship.invuln = SHIP.invulnerable;
          const nx = (ship.x - a.x) / Math.max(1, dist(ship.x, ship.y, a.x, a.y));
          const ny = (ship.y - a.y) / Math.max(1, dist(ship.x, ship.y, a.x, a.y));
          ship.vx = nx * 260 + a.vx;
          ship.vy = ny * 260 + a.vy;
          burst(ship.x, ship.y, PALETTE.coral, 18, 200);
          addLog('Hull strike in the asteroid field. −12 hull.', 'danger');
          events |= EVENT_HIT;
          if (state.hull <= 0) {
            state.hull = 0;
            state.over = 'hull';
            state.overReason = 'The Kestrel broke apart in the asteroid field.';
            return events | EVENT_FAILED;
          }
        }
      }
    }

    // Out of fuel, adrift.
    if (state.fuel <= 0) {
      state.over = 'adrift';
      state.overReason = 'Fuel dry. The Kestrel drifts, dark, in the Veil.';
      return events | EVENT_FAILED;
    }

    // Dock home once every world is surveyed.
    if (state.data >= MISSION.worldsToSurvey && dist(ship.x, ship.y, state.station.x, state.station.y) < SCAN.dockRange) {
      const bonus = Math.round(state.clock) * SCORE.perSecondLeft;
      state.score += bonus;
      state.over = 'complete';
      state.overReason = `All seven worlds surveyed. Time bonus +${bonus}.`;
      addLog(`Docked at ${STATION.name}. Survey complete.`, 'discovery');
      events |= EVENT_COMPLETE;
    }

    // Particles fade.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    return events;
  }

  reset();
  return { state, reset, step, addLog };
}

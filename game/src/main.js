// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, mission complete
// and mission failed. The mouse steers too: hold the pointer and the Kestrel flies
// toward it.
//
// ?seed=N fixes the sector. ?shot=start|play|survey|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot. window.__game exposes the live state for play-testing.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_DISCOVERY, EVENT_FAILED, EVENT_HIT, EVENT_PICKUP, EVENT_SCAN_TICK } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createHud } from './hud.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const hud = createHud();
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** For play-testing: the live state, the current screen, and the seed. */
window.__game = { state: world.state, screen: SCREEN_TITLE, seed };

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game.screen = scene.screen;
  // The camera lerps toward the ship over frames; a staged shot paints twice, so
  // snap it first or the frame shows the sector's corner instead of the ship.
  // On the title and end screens the ship docks at the station, so shift the frame
  // left: the station and ship sit clear of the centred overlay text.
  if (scene.screen === SCREEN_TITLE || scene.screen === SCREEN_COMPLETE || scene.screen === SCREEN_OVER) {
    renderer.snapTo(world.state.ship.x + 320, world.state.ship.y);
  } else {
    renderer.snapTo(world.state.ship.x, world.state.ship.y);
  }
  if (scene.screen === SCREEN_COMPLETE) hud.showComplete(world.state, scene.best);
  if (scene.screen === SCREEN_OVER) hud.showOver(world.state, scene.best);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 1 / 60);
    hud.update(world.state, scene.screen, scene.best, audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    window.__game.screen = SCREEN_PLAY;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Seven worlds to survey. Watch your fuel.');
  }

  function endGame() {
    if (world.state.over === 'complete') {
      screen = SCREEN_COMPLETE;
      audio.complete();
      hud.showComplete(world.state, best);
      announce(`Survey complete. Score ${world.state.score}.`);
    } else {
      screen = SCREEN_OVER;
      hud.showOver(world.state, best);
      announce(`Mission failed. ${world.state.overReason} Score ${world.state.score}.`);
    }
    window.__game.screen = screen;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__game.screen = screen;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      window.__game.screen = screen;
      announce('Playing.');
    }
  }

  /** Steering for one step: keyboard, or the pointer when it is held down. */
  function readSteering() {
    const pointer = input.pointer();
    if (pointer.down && screen === SCREEN_PLAY) {
      const target = renderer.worldPoint(pointer.x, pointer.y);
      const ship = world.state.ship;
      let diff = Math.atan2(target.y - ship.y, target.x - ship.x) - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return { steer: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0, thrust: Math.abs(diff) < 0.7, brake: false, scan: true };
    }
    return { steer: input.steer(), thrust: input.thrusting(), brake: input.braking(), scan: input.scanning() };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { steer: 0, thrust: false, brake: false, scan: false }, true);
      return;
    }
    const events = world.step(STEP, readSteering(), false);
    if (events & EVENT_HIT) {
      audio.alarm();
      announce(world.state.hull <= 30 ? `Hull critical. ${world.state.hull} left.` : `Hull strike. ${world.state.hull} hull left.`);
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_SCAN_TICK) audio.scanTick();
    if (events & EVENT_DISCOVERY) {
      audio.discovery();
      announce(`Surveyed a world. ${world.state.data} of 7.`);
    }
    if (events & (EVENT_COMPLETE | EVENT_FAILED)) endGame();
    audio.setThrust(world.state.ship.thrusting && screen === SCREEN_PLAY);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.setThrust(false);
    }
    renderer.draw(world.state, screen, 1 / 60);
    hud.update(world.state, screen, best, audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__game.screen = screen;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Starfall Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

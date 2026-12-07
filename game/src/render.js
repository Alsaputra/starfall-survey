// Starfall Survey — everything the eye sees, painted on one canvas: a parallax
// starfield, drifting nebulae, one amber star, seven distinct worlds, the waystation,
// asteroids, pods, particles, and the Kestrel herself with a live engine flame.
// The camera follows the ship through the 3600x2400 sector; the DOM (hud.js) owns text.
import { PALETTE, WORLD } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const VIEW = { width: 1280, height: 720 };

/** Camera zoom: subjects read ~1.3x larger on screen; the rules still run at 1:1. */
const ZOOM = 1.3;

/** A radial glow sprite, reused for the star, engine and scan pulses. */
function makeGlow(color, inner = 'rgba(255,255,255,0.9)') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.25, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const glowAmber = makeGlow('rgba(255,180,84,0.55)');
  const glowTeal = makeGlow('rgba(87,230,201,0.5)');
  const glowGold = makeGlow('rgba(242,201,76,0.55)');
  const glowCoral = makeGlow('rgba(255,122,92,0.5)');

  // The backdrop is fixed for a sector: three parallax star layers and two nebulae.
  const rng = createRandom(1337);
  const layers = [0.18, 0.42, 0.7].map((par, i) => ({
    par,
    stars: Array.from({ length: 130 - i * 30 }, () => ({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: range(rng, 0.6, i === 2 ? 2.1 : 1.4),
      a: range(rng, 0.35, 1),
      tw: range(rng, 0, Math.PI * 2),
    })),
  }));
  const nebulae = [
    { x: 900, y: 500, r: 700, hue: '87,230,201' },
    { x: 2700, y: 1800, r: 820, hue: '150,110,220' },
    { x: 1900, y: 300, r: 520, hue: '255,180,84' },
    { x: 420, y: 2050, r: 640, hue: '214,120,190' },
  ].map((n) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    grad.addColorStop(0, `rgba(${n.hue},0.45)`);
    grad.addColorStop(0.55, `rgba(${n.hue},0.18)`);
    grad.addColorStop(1, `rgba(${n.hue},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    return { ...n, sprite: c };
  });

  const cam = { x: 0, y: 0 };

  function updateCamera(ship, dt) {
    const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2 + ship.vx * 0.12));
    const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2 + ship.vy * 0.12));
    const k = 1 - Math.exp(-5 * dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
  }

  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function label(text, x, y, color, size = 13, weight = 600) {
    ctx.font = `${weight} ${size}px ${'system-ui, sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawStarfield(time) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    bg.addColorStop(0, 'rgba(28,42,84,0.55)');
    bg.addColorStop(1, 'rgba(10,14,30,0.35)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.globalCompositeOperation = 'lighter';
    for (const n of nebulae) {
      const x = n.x - cam.x * 0.25 - n.r;
      const y = n.y - cam.y * 0.25 - n.r;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(n.sprite, x, y, n.r * 2, n.r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const layer of layers) {
      for (const s of layer.stars) {
        let sx = s.x - cam.x * layer.par;
        let sy = s.y - cam.y * layer.par;
        sx = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
        sy = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
        if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
        const tw = 0.75 + 0.25 * Math.sin(time * 1.7 + s.tw);
        ctx.globalAlpha = s.a * tw;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(state, time) {
    const s = state.star;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -260 || x > VIEW.width + 260 || y < -260 || y > VIEW.height + 260) return;
    const pulse = 1 + 0.03 * Math.sin(time * 0.8);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(glowAmber, x - 260 * pulse, y - 260 * pulse, 520 * pulse, 520 * pulse);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const grad = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, s.radius);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.5, '#ffb454');
    grad.addColorStop(1, '#e8542f');
    circle(x, y, s.radius, grad);
    ctx.strokeStyle = 'rgba(255,200,110,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, s.radius + 6 + 2 * Math.sin(time * 1.3), 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawPlanet(w, time) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const r = w.radius;
    if (x < -r - 160 || x > VIEW.width + r + 160 || y < -r - 160 || y > VIEW.height + r + 160) return;
    const light = Math.atan2(w.y - 3050, w.x - 430); // lit from the sector star, roughly
    const lx = Math.cos(light);
    const ly = Math.sin(light);
    const grad = ctx.createRadialGradient(x - lx * r * 0.4, y - ly * r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, w.def.color2);
    grad.addColorStop(0.55, w.def.color);
    grad.addColorStop(1, '#0a0d18');
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.rotate(0);
    ctx.translate(x, y);
    ctx.rotate(w.phase + time * w.spin);
    ctx.translate(-x, -y);
    if (w.def.kind === 'ember') {
      ctx.strokeStyle = 'rgba(255,220,120,0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        const a0 = i * 1.7 + 0.4;
        ctx.arc(x, y, r * (0.35 + i * 0.14), a0, a0 + 1.1);
        ctx.stroke();
      }
      circle(x - r * 0.3, y + r * 0.25, r * 0.12, 'rgba(255,240,170,0.9)');
    } else if (w.def.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 5;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x, y - r * 0.4 + i * r * 0.4, r * 0.9, r * 0.16, 0.2 * i - 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (w.def.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - r, y - r * 0.6 + i * r * 0.4);
        ctx.bezierCurveTo(x - r * 0.3, y - r * 0.5 + i * r * 0.4, x + r * 0.3, y - r * 0.7 + i * r * 0.4, x + r, y - r * 0.55 + i * r * 0.4);
        ctx.stroke();
      }
    } else if (w.def.kind === 'ringed') {
      ctx.strokeStyle = 'rgba(242,201,76,0.5)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * (0.7 + i * 0.16), r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (w.def.kind === 'rock' || w.def.kind === 'moon') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (const c of w.craters) {
        const cx = x + Math.cos(c.a) * c.d * r;
        const cy = y + Math.sin(c.a) * c.d * r;
        ctx.beginPath();
        ctx.arc(cx, cy, c.r * r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      for (const c of w.craters) {
        const cx = x + Math.cos(c.a) * c.d * r;
        const cy = y + Math.sin(c.a) * c.d * r;
        ctx.beginPath();
        ctx.arc(cx, cy, c.r * r, -0.6, 1.2);
        ctx.stroke();
      }
    } else if (w.def.kind === 'artifact') {
      ctx.strokeStyle = 'rgba(255,243,176,0.9)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Atmosphere rim and survey state.
    ctx.strokeStyle = w.surveyed ? 'rgba(87,230,201,0.9)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = w.surveyed ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    if (w.def.kind === 'ringed') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(242,201,76,0.75)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
      ctx.restore();
    }
    label(w.def.name.toUpperCase(), x, y + r + 10, w.surveyed ? PALETTE.teal : PALETTE.text, 13);
    label(w.surveyed ? '✓ SURVEYED' : '◆ UNSURVEYED', x, y + r + 28, w.surveyed ? PALETTE.teal : PALETTE.muted, 10, 500);

    // Scan progress ring.
    if (!w.surveyed && w.scanProgress > 0) {
      ctx.strokeStyle = 'rgba(87,230,201,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r + 12, -Math.PI / 2, -Math.PI / 2 + w.scanProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStation(state, time) {
    const s = state.station;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    const r = s.radius;
    if (x < -r - 200 || x > VIEW.width + r + 200 || y < -r - 200 || y > VIEW.height + r + 200) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = 'rgba(87,230,201,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.teal;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      circle(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 3.5, PALETTE.teal);
    }
    ctx.restore();
    const grad = ctx.createRadialGradient(x - 8, y - 8, 4, x, y, r * 0.4);
    grad.addColorStop(0, '#dfe9f2');
    grad.addColorStop(1, '#5a6b80');
    circle(x, y, r * 0.4, grad);
    ctx.fillStyle = PALETTE.gold;
    circle(x, y, 5, PALETTE.gold);
    label('WAYSTATION HALCYON', x, y + r + 10, PALETTE.text, 13);
    label(state.data >= 7 ? '◉ DOCK HERE — SURVEY COMPLETE' : `DOCK AFTER SURVEY · ${state.data}/7`, x, y + r + 28, state.data >= 7 ? PALETTE.gold : PALETTE.muted, 10, 500);
    if (state.data >= 7) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3);
      ctx.strokeStyle = `rgba(242,201,76,${0.35 + 0.45 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 14 + 6 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPods(state, time) {
    for (const p of state.pods) {
      if (p.taken) continue;
      const x = p.x - cam.x;
      const y = p.y - cam.y + Math.sin(time * 2 + p.bob) * 3;
      if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
      const glow = p.kind === 'he3' ? glowGold : glowTeal;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.7;
      ctx.drawImage(glow, x - 26, y - 26, 52, 52);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (p.kind === 'he3') {
        ctx.fillStyle = '#2a2118';
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        label('He', x, y - 5, PALETTE.gold, 10, 700);
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 0.8 + p.bob);
        ctx.fillStyle = PALETTE.teal;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 11);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawAsteroids(state) {
    for (const a of state.asteroids) {
      const x = a.x - cam.x;
      const y = a.y - cam.y;
      if (x < -50 || x > VIEW.width + 50 || y < -50 || y > VIEW.height + 50) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a.angle);
      ctx.fillStyle = '#3a4152';
      ctx.strokeStyle = '#5a6378';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < a.bumps.length; i += 1) {
        const ang = (i / a.bumps.length) * Math.PI * 2;
        const rr = a.radius * a.bumps[i];
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    const blink = ship.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting && !blink) {
      const flick = 0.8 + 0.4 * Math.sin(time * 42) + 0.2 * Math.sin(time * 97);
      const len = 26 * flick;
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createLinearGradient(0, 12, 0, 12 + len);
      fg.addColorStop(0, 'rgba(255,240,180,0.95)');
      fg.addColorStop(0.5, 'rgba(255,180,84,0.8)');
      fg.addColorStop(1, 'rgba(255,84,47,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + len);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Hull: a swept dart the eye knows at a glance.
    const hull = ctx.createLinearGradient(0, -20, 0, 14);
    hull.addColorStop(0, '#e8f4f0');
    hull.addColorStop(0.55, '#57e6c9');
    hull.addColorStop(1, '#1d6f61');
    ctx.fillStyle = hull;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(5, -6);
    ctx.lineTo(15, 10);
    ctx.lineTo(7, 8);
    ctx.lineTo(4, 14);
    ctx.lineTo(-4, 14);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-15, 10);
    ctx.lineTo(-5, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b1020';
    ctx.beginPath();
    ctx.arc(0, -8, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const x = p.x - cam.x;
      const y = p.y - cam.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawScanBeam(state) {
    const ship = state.ship;
    let target = null;
    let best = Infinity;
    for (const w of state.worlds) {
      if (w.surveyed || w.scanProgress <= 0) continue;
      const d = Math.hypot(ship.x - w.x, ship.y - w.y);
      if (d < best) { best = d; target = w; }
    }
    if (!target) return;
    ctx.strokeStyle = 'rgba(87,230,201,0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
    ctx.lineTo(target.x - cam.x, target.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants; the DOM owns overlays. */
  function draw(state, screen, dt) {
    updateCamera(state.ship, dt);
    const time = state.time;
    // Zoom about the view centre so the ship and nearby worlds read larger.
    ctx.save();
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-VIEW.width / 2, -VIEW.height / 2);
    drawStarfield(time);
    drawSun(state, time);
    for (const w of state.worlds) drawPlanet(w, time);
    drawStation(state, time);
    drawPods(state, time);
    drawAsteroids(state);
    drawParticles(state);
    drawScanBeam(state);
    drawShip(state, time);
    ctx.restore();
    // Soft vignette so the HUD text stays readable at the edges.
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
    vg.addColorStop(0, 'rgba(4,6,13,0)');
    vg.addColorStop(1, 'rgba(4,6,13,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(4,6,13,0.35)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  /** Centre the camera on a sector point at once (screenshot staging: no drift-in). */
  function snapTo(x, y) {
    cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, x - VIEW.width / 2));
    cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, y - VIEW.height / 2));
  }

  /** Convert a pointer position in client pixels to sector coordinates. */
  function worldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW.width;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW.height;
    // Undo the zoom-about-centre before adding the camera offset.
    const wx = VIEW.width / 2 + (sx - VIEW.width / 2) / ZOOM;
    const wy = VIEW.height / 2 + (sy - VIEW.height / 2) / ZOOM;
    return { x: wx + cam.x, y: wy + cam.y };
  }

  return { draw, view: VIEW, worldPoint, snapTo };
}

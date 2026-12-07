// Starfall Survey — every tuning number, colour and world definition in one place.
// The sector is a fixed 3600x2400 logical area; the camera follows the ship, so no rule
// below depends on the screen size. All art is drawn on canvas: no image or font files.
export const STEP = 1 / 60;

export const WORLD = { width: 3600, height: 2400 };

export const SHIP = {
  radius: 14,
  accel: 300,
  turn: 3.6,
  maxSpeed: 430,
  drag: 0.28,
  brake: 0.9,
  fuelBurn: 4.5,
  fuelMax: 100,
  hullMax: 100,
  hitDamage: 12,
  invulnerable: 1.2,
};

export const SCAN = { range: 190, seconds: 1.6, dockRange: 110 };

export const MISSION = { clockSeconds: 300, worldsToSurvey: 7 };

export const SCORE = { perWorld: 100, perXeno: 25, perHe3: 2, perSecondLeft: 2 };

export const PALETTE = {
  space: '#070b16',
  spaceDeep: '#04060d',
  star: '#fff7e0',
  amber: '#ffb454',
  teal: '#57e6c9',
  tealDim: '#2a8f7d',
  coral: '#ff7a5c',
  gold: '#f2c94c',
  ice: '#a8d8f0',
  text: '#e8eef4',
  muted: '#93a3b5',
  panel: 'rgba(8, 16, 30, 0.72)',
  panelEdge: 'rgba(87, 230, 201, 0.35)',
  danger: '#ff5c5c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace';

export const BEST_KEY = 'starfall-survey.best';

/** The seven worlds of the Veil Expanse. `kind` picks the painter; `blurb` is the log line. */
export const WORLDS = [
  { id: 'cinder', name: 'Cinder', kind: 'ember', radius: 64, color: '#e8542f', color2: '#ff9a3d', he3: 18, xeno: 0, blurb: 'Volcanic plains venting helium-3. Rich ground, hot temper.' },
  { id: 'pelagia', name: 'Pelagia', kind: 'ocean', radius: 82, color: '#2f9e8f', color2: '#57e6c9', he3: 14, xeno: 1, blurb: 'A teal ocean world. Microbial mats glow along the coastlines.' },
  { id: 'boreas', name: 'Boreas', kind: 'ice', radius: 74, color: '#a8d8f0', color2: '#e8f4ff', he3: 16, xeno: 0, blurb: 'Banded ice shelves over a black sea. Fuel ice, easy to lift.' },
  { id: 'thrain', name: 'Thrain', kind: 'ringed', radius: 108, color: '#d9a05b', color2: '#f2c94c', he3: 22, xeno: 1, blurb: 'Ringed gas giant. Its shepherd moons hide crystal seams.' },
  { id: 'vesper', name: 'Vesper', kind: 'rock', radius: 56, color: '#8b93a3', color2: '#c7ccd6', he3: 12, xeno: 0, blurb: 'Cratered rock, old impacts. Quiet, and honest about it.' },
  { id: 'nyx', name: 'Nyx', kind: 'moon', radius: 44, color: '#7a6a9e', color2: '#b7a6dd', he3: 10, xeno: 2, blurb: 'A violet moon that hums on the long band. Something sleeps here.' },
  { id: 'anomaly', name: 'The Gilded Anomaly', kind: 'artifact', radius: 52, color: '#f2c94c', color2: '#fff3b0', he3: 10, xeno: 4, blurb: 'A golden artifact, older than the sector. It answers the scan.' },
];

export const STATION = { name: 'Waystation Halcyon', radius: 58 };

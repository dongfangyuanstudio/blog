// Cloudhopper Mail Run — shared tuning numbers and palette.
// All distances are metres, speeds metres per second, angles radians.

export const GAME_TITLE = 'Cloudhopper Mail Run';
export const GAME_TAGLINE = 'A little airmail plane, a big blue sea, eight rings and one runway.';

export const VIEW = {
  width: 1280,
  height: 720,
  focal: 620, // pinhole focal length in pixels for the chase camera
  horizonY: 300, // where the sea meets the sky when the camera is level
};

export const PLANE = {
  maxSpeed: 72,
  cruiseSpeed: 46,
  stallSpeed: 22,
  minSpeed: 12,
  accel: 14,
  drag: 0.22,
  climbRate: 9.5,
  sinkRate: 7.0,
  turnRate: 0.85, // radians per second at full bank
  maxBank: 0.9,
  maxPitch: 0.42,
  fuelMax: 100,
  hullMax: 100,
  // Fuel burn per second: a base trickle plus a throttle term. Tuned so a
  // cruise-throttle sortie lasts about four minutes: fuel is a budget to
  // manage, not a timer that ends the run on its own.
  fuelBaseBurn: 0.18,
  fuelThrottleBurn: 0.35,
  // Damage taken by a hard scrape, before the crash threshold.
  scrapeDamage: 22,
};

export const MISSION = {
  ringCount: 8,
  ringRadius: 26,
  ringScore: 100,
  supplyBonus: 30, // fuel restored by a green supply ring
  landingScoreBase: 400,
  timeBonusPerSecond: 2,
  parSeconds: 240,
};

export const COLOURS = {
  skyTop: '#2f6fd0',
  skyMid: '#7db6e8',
  skyLow: '#cfe8f7',
  seaDeep: '#14507e',
  seaShallow: '#2e86ab',
  seaGlint: '#9fd4e8',
  sand: '#e8d49a',
  grassLow: '#5d9b4a',
  grassHigh: '#7fb85e',
  grassTop: '#8cc06a',
  rock: '#8a7f74',
  runway: '#3c4148',
  runwayLine: '#f2e9c9',
  ringMail: '#ffcf3d',
  ringSupply: '#58d68d',
  lighthouseRed: '#d94f3d',
  lighthouseWhite: '#f7f3e8',
  planeCream: '#fdf3d8',
  planeRed: '#c8442c',
  planeTeal: '#2e7d7b',
  hudPanel: 'rgba(12, 24, 40, 0.62)',
  hudText: '#eaf6ff',
  hudAmber: '#ffc845',
  hudRed: '#ff5a4e',
  hudGreen: '#6fe08a',
};

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

// The deterministic demo scenes main.js renders for ?shot=…
export const SHOT_MODES = ['cover', 'rings', 'approach', 'landing'];
export const degToRad = (d) => (d * Math.PI) / 180;
export const radToDeg = (r) => (r * 180) / Math.PI;

// Wrap an angle into [-PI, PI].
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Deterministic tiny PRNG so the scenery is the same every load.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

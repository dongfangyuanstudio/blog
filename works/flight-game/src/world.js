// Cloudhopper Mail Run — the world: sea, islands, runway, lighthouse, clouds.
// The whole map is hand-placed, no generation at run time: the mail route
// loops past Gull Rock, Beacon Rock and the outer islets, and the runway sits
// on a flat plateau on the main island.

import { COLOURS, clamp, mulberry32 } from './config.js';

// An island: a raised bump with a flat top when plateau > 0.
function makeIsland(cx, cy, radius, height, plateau, kind) {
  return { cx, cy, radius, height, plateau, kind };
}

export const ISLANDS = [
  makeIsland(0, 1400, 620, 26, 0.42, 'home'), // Gull Rock, the home island
  makeIsland(-1050, 2900, 260, 34, 0.0, 'beacon'), // Beacon Rock, lighthouse
  makeIsland(1150, 2600, 300, 22, 0.0, 'green'),
  makeIsland(-1500, 600, 230, 16, 0.0, 'green'),
  makeIsland(1500, 700, 190, 14, 0.0, 'green'),
  makeIsland(500, 3900, 240, 18, 0.0, 'green'),
  makeIsland(-600, 4300, 200, 15, 0.0, 'green'),
];

export const RUNWAY = {
  cx: 0,
  cy: 1400,
  heading: 0, // runway runs north-south, landing heading north (0)
  length: 300,
  width: 20,
  height: 26, // the plateau height of Gull Rock
  contains(x, y) {
    const dx = x - this.cx;
    const dy = y - this.cy;
    const along = dx * Math.sin(this.heading) + dy * Math.cos(this.heading);
    const across = dx * Math.cos(this.heading) - dy * Math.sin(this.heading);
    return Math.abs(along) <= this.length / 2 && Math.abs(across) <= this.width / 2;
  },
  // The four corners, for the renderer.
  corners() {
    const s = Math.sin(this.heading);
    const c = Math.cos(this.heading);
    const hl = this.length / 2;
    const hw = this.width / 2;
    return [
      { x: this.cx - c * hw - s * hl, y: this.cy + s * hw - c * hl },
      { x: this.cx + c * hw - s * hl, y: this.cy - s * hw - c * hl },
      { x: this.cx + c * hw + s * hl, y: this.cy - s * hw + c * hl },
      { x: this.cx - c * hw + s * hl, y: this.cy + s * hw + c * hl },
    ];
  },
  // The centre line dashes, for the renderer.
  dashes() {
    const s = Math.sin(this.heading);
    const c = Math.cos(this.heading);
    const out = [];
    for (let d = -this.length / 2 + 18; d < this.length / 2 - 10; d += 36) {
      out.push({
        x1: this.cx + s * d - c * 1.2,
        y1: this.cy + c * d + s * 1.2,
        x2: this.cx + s * (d + 18) - c * 1.2,
        y2: this.cy + c * (d + 18) + s * 1.2,
      });
    }
    return out;
  },
};

// Straight-line distance from a point to the runway centre.
export function runwayDistance(x, y) {
  return Math.hypot(RUNWAY.cx - x, RUNWAY.cy - y);
}

export const LIGHTHOUSE = {
  x: -1050,
  y: 2900,
  baseHeight: 34, // island top at the tower foot
  towerHeight: 42,
  radius: 7,
  top() {
    return this.baseHeight + this.towerHeight;
  },
};

// One island's contribution to the ground height at (x, y).
function islandHeight(island, x, y) {
  const dx = x - island.cx;
  const dy = y - island.cy;
  const r = Math.sqrt(dx * dx + dy * dy) / island.radius;
  if (r >= 1) return 0;
  if (r <= island.plateau) return island.height;
  const t = (r - island.plateau) / (1 - island.plateau);
  const fall = 1 - t * t * (3 - 2 * t); // smoothstep down
  return island.height * fall;
}

export function terrainHeight(x, y) {
  let h = 0;
  for (const island of ISLANDS) h = Math.max(h, islandHeight(island, x, y));
  return h;
}

// The mail route's spawn: south of Gull Rock, heading north toward ring 1.
export const SPAWN = { x: 0, y: 250, z: 90, heading: 0, speed: 46 };

// Fixed cloud puffs, seeded so every load draws the same sky.
export const CLOUDS = (() => {
  const rand = mulberry32(20261126);
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 700 + rand() * 3200;
    clouds.push({
      x: Math.sin(angle) * dist,
      y: 1800 + Math.cos(angle) * dist,
      z: 300 + rand() * 130,
      size: 60 + rand() * 90,
      puffs: 3 + Math.floor(rand() * 3),
    });
  }
  return clouds;
})();

// Sea sparkle: a few fixed glints the renderer can shimmer.
export const SEA_GLINTS = (() => {
  const rand = mulberry32(77);
  const glints = [];
  for (let i = 0; i < 40; i++) {
    glints.push({
      x: (rand() - 0.5) * 5200,
      y: 200 + rand() * 4200,
      size: 4 + rand() * 10,
      phase: rand() * Math.PI * 2,
    });
  }
  return glints;
})();

export { COLOURS, clamp };

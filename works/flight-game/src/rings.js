// Cloudhopper Mail Run — the mail rings and the mission flow.
// Eight amber mail rings form a loop around the islands; one green supply
// ring tops the fuel back up. Passing a ring means flying through its disc:
// the plane must cross the ring's plane inside its radius.

import { MISSION, COLOURS, clamp } from './config.js';
import { LIGHTHOUSE } from './world.js';

// Ring centres are placed by hand so the route reads as a tour: out past the
// lighthouse, around the outer islets, then back home for the landing.
const RING_SPOTS = [
  { x: 0, y: 900, z: 110, heading: 0 },
  { x: -650, y: 1750, z: 150, heading: -0.6 },
  { x: -1050, y: 2900, z: 170, heading: 0.3 }, // beside the lighthouse
  { x: -300, y: 3600, z: 140, heading: 1.1 },
  { x: 700, y: 3300, z: 180, heading: 1.9 },
  { x: 1150, y: 2600, z: 150, heading: 2.6 },
  { x: 900, y: 1600, z: 120, heading: -2.4 },
  { x: 250, y: 1150, z: 100, heading: -0.5 }, // final ring, on the approach
];

export function createRings() {
  const rings = RING_SPOTS.map((spot, i) => ({
    index: i,
    x: spot.x,
    y: spot.y,
    z: spot.z,
    heading: spot.heading,
    radius: MISSION.ringRadius,
    kind: 'mail',
    passed: false,
    // The ring's normal: it faces along the route, i.e. its heading.
    nx: Math.sin(spot.heading),
    ny: Math.cos(spot.heading),
    nz: 0,
  }));
  // A green supply ring floats between ring 4 and ring 5: refuel, no score.
  const supply = {
    index: rings.length,
    x: 180,
    y: 3500,
    z: 160,
    heading: 1.5,
    radius: MISSION.ringRadius + 4,
    kind: 'supply',
    passed: false,
    nx: Math.sin(1.5),
    ny: Math.cos(1.5),
    nz: 0,
  };
  return { rings, supply };
}

export function createMission() {
  return {
    ringsDone: 0,
    score: 0,
    elapsed: 0,
    phase: 'rings', // 'rings' | 'approach' | 'done'
    message: '',
    messageTimer: 0,
    landingBonus: 0,
    landingQuality: 0,
    landedAt: 0,
  };
}

export function ringsRemaining(mission) {
  return MISSION.ringCount - mission.ringsDone;
}

export function missionComplete(mission) {
  return mission.ringsDone >= MISSION.ringCount;
}

function setMessage(mission, text, seconds = 2.6) {
  mission.message = text;
  mission.messageTimer = seconds;
}

// Check every ring against the plane's movement this step. `prev` is the
// plane's position before the step, `plane` after it. Returns events.
export function checkRings(state, prev, plane) {
  const { rings, supply } = state;
  const events = [];
  const all = [...rings, supply];
  for (const ring of all) {
    if (ring.passed) continue;
    // Signed distance of each end of the step from the ring's plane.
    // A crossing is when the two ends sit on opposite sides of it.
    const d0 = (prev.x - ring.x) * ring.nx + (prev.y - ring.y) * ring.ny + (prev.z - ring.z) * ring.nz;
    const d1 = (plane.x - ring.x) * ring.nx + (plane.y - ring.y) * ring.ny + (plane.z - ring.z) * ring.nz;
    if (Math.sign(d0) === Math.sign(d1)) continue;
    // Crossed the plane: how far from the centre at the crossing?
    const t = d0 / (d0 - d1);
    const cx = prev.x + (plane.x - prev.x) * t;
    const cy = prev.y + (plane.y - prev.y) * t;
    const cz = prev.z + (plane.z - prev.z) * t;
    const dx = cx - ring.x;
    const dy = cy - ring.y;
    const dz = cz - ring.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist <= ring.radius) {
      ring.passed = true;
      events.push({ type: ring.kind === 'supply' ? 'supply' : 'ring', ring });
    }
  }
  return events;
}

// The next ring the pilot should aim for: the first unpassed mail ring.
export function nextRing(state) {
  return state.rings.find((r) => !r.passed) ?? null;
}

// Apply a ring event to the mission and the plane. Returns nothing; the
// caller reads mission.message / mission.score for feedback.
export function applyRingEvent(mission, plane, event) {
  if (event.type === 'ring') {
    mission.ringsDone += 1;
    mission.score += MISSION.ringScore;
    if (missionComplete(mission)) {
      mission.phase = 'approach';
      setMessage(mission, 'ALL MAIL DELIVERED — TURN HOME, LAND ON THE RUNWAY', 4);
    } else {
      setMessage(mission, `RING ${mission.ringsDone} OF ${MISSION.ringCount} — +${MISSION.ringScore}`, 2.2);
    }
  } else {
    plane.fuel = clamp(plane.fuel + MISSION.supplyBonus, 0, 100);
    setMessage(mission, `SUPPLY RING — FUEL +${MISSION.supplyBonus}`, 2.4);
  }
}

export function ringColour(kind) {
  return kind === 'supply' ? COLOURS.ringSupply : COLOURS.ringMail;
}

export { LIGHTHOUSE };

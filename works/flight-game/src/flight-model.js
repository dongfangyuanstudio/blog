// Cloudhopper Mail Run — the flight model.
// A small arcade model with real trade-offs: throttle feeds speed, speed feeds
// lift, lift feeds climb; below stall speed the wing gives up and the plane
// sinks. Banking turns the plane; fuel and hull are the sortie's budget.

import { PLANE, clamp, wrapAngle } from './config.js';

export function createPlane(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    heading: spawn.heading, // radians, 0 = north (+y), clockwise
    pitch: 0, // radians, positive = nose up
    roll: 0, // radians, positive = banked right
    speed: spawn.speed ?? PLANE.cruiseSpeed,
    throttle: 0.62,
    fuel: PLANE.fuelMax,
    hull: PLANE.hullMax,
    verticalSpeed: 0,
    gearDown: true,
    onGround: false,
    crashed: false,
    landed: false,
  };
}

// One physics step. `terrainHeight(x, y)` returns the ground height in metres.
export function stepPlane(plane, control, dt, terrainHeight) {
  if (plane.crashed || plane.landed || plane.onGround) return;

  // Throttle eases toward its target so the engine feels weighty.
  plane.throttle = clamp(plane.throttle + control.throttle * dt * 0.55, 0, 1);

  // Roll follows the stick, then the bank turns the heading.
  const targetRoll = control.roll * PLANE.maxBank;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.2);
  plane.heading = wrapAngle(plane.heading + Math.sin(plane.roll) * PLANE.turnRate * dt * (0.55 + plane.speed / PLANE.maxSpeed));

  // Pitch follows the stick.
  const targetPitch = control.pitch * PLANE.maxPitch;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 3.0);

  // Speed: throttle pushes, drag pulls, climbing costs speed, diving gains it.
  const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  const climbCost = Math.sin(plane.pitch) * 26;
  plane.speed += ((targetSpeed - plane.speed) * PLANE.drag - climbCost) * dt;
  plane.speed = clamp(plane.speed, 6, PLANE.maxSpeed + 6);

  // Lift: full above stall speed, fading fast below it.
  const lift = clamp((plane.speed - PLANE.stallSpeed * 0.55) / (PLANE.stallSpeed * 0.45), 0, 1);
  const climb = Math.sin(plane.pitch) * PLANE.climbRate * lift;
  const sink = (1 - lift) * PLANE.sinkRate;
  plane.verticalSpeed = climb - sink;
  plane.z += plane.verticalSpeed * dt;

  // Move forward along the heading.
  const forward = plane.speed * Math.cos(plane.pitch) * dt;
  plane.x += Math.sin(plane.heading) * forward;
  plane.y += Math.cos(plane.heading) * forward;

  // Fuel: a trickle plus a throttle term; empty tanks mean a glider.
  plane.fuel = Math.max(0, plane.fuel - (PLANE.fuelBaseBurn + PLANE.fuelThrottleBurn * plane.throttle) * dt);
  if (plane.fuel <= 0) {
    plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
  }

  // Ground contact.
  const ground = terrainHeight(plane.x, plane.y);
  if (plane.z <= ground + 0.4) {
    plane.z = ground + 0.4;
    plane.onGround = true;
  }
}

// Called once when the plane touches terrain. Returns 'landed' | 'scraped' | 'crashed'.
export function resolveTouchdown(plane, runway, terrainHeight) {
  const ground = terrainHeight(plane.x, plane.y);
  const overRunway = runway.contains(plane.x, plane.y);
  const aligned = Math.abs(wrapAngle(plane.heading - runway.heading)) < 0.28;
  const gentle = plane.verticalSpeed > -4.5 && Math.abs(plane.roll) < 0.35;

  if (overRunway && aligned && gentle && plane.speed < 52 && plane.speed > 14) {
    plane.landed = true;
    plane.onGround = true;
    plane.z = ground + 0.4;
    plane.speed = Math.max(0, plane.speed - 18); // rollout bleed-off
    return 'landed';
  }
  if (plane.speed < 30 && plane.verticalSpeed > -6) {
    // A survivable scrape: lose hull, bounce back into the air.
    plane.hull -= PLANE.scrapeDamage;
    plane.z = ground + 6;
    plane.speed *= 0.55;
    plane.pitch = 0.08;
    plane.onGround = false;
    if (plane.hull <= 0) {
      plane.crashed = true;
      return 'crashed';
    }
    return 'scraped';
  }
  plane.crashed = true;
  return 'crashed';
}

// Landing quality 0..1, from alignment, sink rate and touchdown speed.
export function landingQuality(plane, runway) {
  const align = 1 - Math.min(1, Math.abs(wrapAngle(plane.heading - runway.heading)) / 0.28);
  const sink = 1 - Math.min(1, Math.abs(plane.verticalSpeed) / 4.5);
  const speed = 1 - Math.min(1, Math.abs(plane.speed - 30) / 22);
  const roll = 1 - Math.min(1, Math.abs(plane.roll) / 0.35);
  return clamp((align * 0.4 + sink * 0.3 + speed * 0.2 + roll * 0.1), 0, 1);
}

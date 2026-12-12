// Cloudhopper Mail Run — the pseudo-3D chase renderer.
// Everything is drawn with canvas paths: a pinhole camera sits behind the
// little mail plane, the sea and islands are projected from world space, and
// the plane itself is a hand-drawn sprite that banks with the roll. World
// polygons are clipped against the camera's near plane in camera space, so
// terrain that runs under the camera still covers the screen correctly.

import { VIEW, COLOURS, clamp, lerp } from './config.js';
import { ISLANDS, RUNWAY, LIGHTHOUSE, CLOUDS, SEA_GLINTS, terrainHeight } from './world.js';
import { ringColour } from './rings.js';

// --- camera ---------------------------------------------------------------

function cameraBasis(plane) {
  // Camera trails the plane; the look target sits ahead of it.
  const fx = Math.sin(plane.heading);
  const fy = Math.cos(plane.heading);
  const camX = plane.x - fx * 17;
  const camY = plane.y - fy * 17;
  const camZ = plane.z + 5.5;
  const tx = plane.x + fx * 60;
  const ty = plane.y + fy * 60;
  const tz = plane.z + Math.sin(plane.pitch) * 18;
  let fwdX = tx - camX;
  let fwdY = ty - camY;
  let fwdZ = tz - camZ;
  const fl = Math.sqrt(fwdX * fwdX + fwdY * fwdY + fwdZ * fwdZ) || 1;
  fwdX /= fl;
  fwdY /= fl;
  fwdZ /= fl;
  // Right = forward x world-up, normalised.
  let rX = fwdY;
  let rY = -fwdX;
  let rZ = 0;
  const rl = Math.sqrt(rX * rX + rY * rY) || 1;
  rX /= rl;
  rY /= rl;
  // Up = right x forward.
  const uX = rY * fwdZ - rZ * fwdY;
  const uY = rZ * fwdX - rX * fwdZ;
  const uZ = rX * fwdY - rY * fwdX;
  return { camX, camY, camZ, fwdX, fwdY, fwdZ, rX, rY, rZ, uX, uY, uZ };
}

function makeProjector(cam, width, height) {
  const focal = VIEW.focal;
  const horizonY = height * 0.42;
  const NEAR = 3;
  const toCamera = (x, y, z) => {
    const dx = x - cam.camX;
    const dy = y - cam.camY;
    const dz = z - cam.camZ;
    return {
      xf: dx * cam.fwdX + dy * cam.fwdY + dz * cam.fwdZ,
      xr: dx * cam.rX + dy * cam.rY + dz * cam.rZ,
      xu: dx * cam.uX + dy * cam.uY + dz * cam.uZ,
    };
  };
  const toScreen = (c) => {
    if (c.xf < NEAR) return null;
    return {
      x: width / 2 + (c.xr / c.xf) * focal,
      y: horizonY - (c.xu / c.xf) * focal,
      depth: c.xf,
    };
  };
  const project = (x, y, z) => toScreen(toCamera(x, y, z));
  // Clip a closed loop of camera-space points to the near plane.
  const clipNear = (pts) => {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const aIn = a.xf >= NEAR;
      const bIn = b.xf >= NEAR;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (NEAR - a.xf) / (b.xf - a.xf);
        out.push({
          xf: NEAR,
          xr: a.xr + (b.xr - a.xr) * t,
          xu: a.xu + (b.xu - a.xu) * t,
        });
      }
    }
    return out;
  };
  // World points ([x, y, z] triples) -> clipped, projected screen points.
  const projectLoop = (worldPts) => {
    const camPts = worldPts.map(([x, y, z]) => toCamera(x, y, z));
    return clipNear(camPts)
      .map(toScreen)
      .filter((p) => p !== null);
  };
  return { project, toCamera, toScreen, clipNear, projectLoop };
}

function traceLoop(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

// --- sky and sea ----------------------------------------------------------

function drawSky(ctx, width, height) {
  const g = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(0.55, COLOURS.skyMid);
  g.addColorStop(1, COLOURS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height * 0.62 + 2);
  // Sun with a soft halo, upper right.
  const sx = width * 0.78;
  const sy = height * 0.13;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
  halo.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
  halo.addColorStop(0.25, 'rgba(255, 236, 170, 0.55)');
  halo.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 95, sy - 95, 190, 190);
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
}

function drawSea(ctx, width, height, P, time) {
  const horizonY = height * 0.42;
  const g = ctx.createLinearGradient(0, horizonY, 0, height);
  g.addColorStop(0, COLOURS.seaShallow);
  g.addColorStop(1, COLOURS.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY, width, height - horizonY);
  // Horizon haze.
  ctx.fillStyle = 'rgba(207, 232, 247, 0.55)';
  ctx.fillRect(0, horizonY - 2, width, 4);
  // A few drifting glints on the water.
  ctx.fillStyle = COLOURS.seaGlint;
  for (const glint of SEA_GLINTS) {
    const p = P.project(glint.x, glint.y, 1);
    if (!p) continue;
    const twinkle = 0.35 + 0.3 * Math.sin(time * 1.4 + glint.phase);
    ctx.globalAlpha = twinkle;
    const s = Math.max(1, glint.size * (900 / p.depth));
    ctx.fillRect(p.x - s / 2, p.y - s / 4, s, s / 2);
  }
  ctx.globalAlpha = 1;
}

// --- islands, runway, lighthouse ------------------------------------------

function drawIsland(ctx, island, P) {
  // Terraced look: sand beach, low grass, high grass, drawn far to near by
  // projecting the contour at three heights.
  const steps = [
    { r: 1.0, z: 0.5, colour: COLOURS.sand },
    { r: 0.82, z: island.height * 0.45, colour: COLOURS.grassLow },
    { r: 0.55, z: island.height * 0.85, colour: COLOURS.grassHigh },
  ];
  if (island.plateau > 0) {
    steps.push({ r: island.plateau, z: island.height, colour: COLOURS.grassTop });
  }
  const SEGMENTS = 26;
  for (const step of steps) {
    const world = [];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      world.push([
        island.cx + Math.cos(a) * island.radius * step.r,
        island.cy + Math.sin(a) * island.radius * step.r,
        step.z,
      ]);
    }
    const pts = P.projectLoop(world);
    if (pts.length < 3) continue;
    ctx.fillStyle = step.colour;
    traceLoop(ctx, pts);
    ctx.fill();
  }
}

function drawRunway(ctx, P) {
  const corners = RUNWAY.corners().map((c) => [c.x, c.y, RUNWAY.height + 0.3]);
  const pts = P.projectLoop(corners);
  if (pts.length < 3) return;
  ctx.fillStyle = COLOURS.runway;
  traceLoop(ctx, pts);
  ctx.fill();
  // Threshold bars at both ends.
  ctx.strokeStyle = COLOURS.runwayLine;
  ctx.lineWidth = 3;
  for (const d of [-RUNWAY.length / 2 + 12, RUNWAY.length / 2 - 12]) {
    const s = Math.sin(RUNWAY.heading);
    const c = Math.cos(RUNWAY.heading);
    const a = P.project(RUNWAY.cx + s * d - c * 7, RUNWAY.cy + c * d + s * 7, RUNWAY.height + 0.4);
    const b = P.project(RUNWAY.cx + s * d + c * 7, RUNWAY.cy + c * d - s * 7, RUNWAY.height + 0.4);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Centre-line dashes.
  ctx.lineWidth = 2;
  for (const dash of RUNWAY.dashes()) {
    const a = P.project(dash.x1, dash.y1, RUNWAY.height + 0.4);
    const b = P.project(dash.x2, dash.y2, RUNWAY.height + 0.4);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
}

function drawLighthouse(ctx, P, time) {
  const widthAt = (z) => {
    const p = P.project(LIGHTHOUSE.x, LIGHTHOUSE.y, z);
    return p ? Math.max(2, (LIGHTHOUSE.radius * 2 * VIEW.focal) / p.depth) : 0;
  };
  const wBase = widthAt(LIGHTHOUSE.baseHeight);
  const wTop = widthAt(LIGHTHOUSE.top());
  if (wBase === 0 && wTop === 0) return;
  // Tower: red and white bands.
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const z0 = LIGHTHOUSE.baseHeight + (LIGHTHOUSE.towerHeight * i) / bands;
    const z1 = LIGHTHOUSE.baseHeight + (LIGHTHOUSE.towerHeight * (i + 1)) / bands;
    const p0 = P.project(LIGHTHOUSE.x, LIGHTHOUSE.y, z0);
    const p1 = P.project(LIGHTHOUSE.x, LIGHTHOUSE.y, z1);
    if (!p0 || !p1) continue;
    const t = i / bands;
    const w0 = lerp(wBase, wTop, t);
    const w1 = lerp(wBase, wTop, (i + 1) / bands);
    ctx.fillStyle = i % 2 === 0 ? COLOURS.lighthouseWhite : COLOURS.lighthouseRed;
    ctx.beginPath();
    ctx.moveTo(p0.x - w0 / 2, p0.y);
    ctx.lineTo(p0.x + w0 / 2, p0.y);
    ctx.lineTo(p1.x + w1 / 2, p1.y);
    ctx.lineTo(p1.x - w1 / 2, p1.y);
    ctx.closePath();
    ctx.fill();
  }
  // Lamp room and its rotating beam.
  const lamp = P.project(LIGHTHOUSE.x, LIGHTHOUSE.y, LIGHTHOUSE.top() + 2);
  if (lamp) {
    const beamAngle = time * 0.7;
    const beamLen = 260;
    const bx = lamp.x + Math.cos(beamAngle) * beamLen * 0.4;
    const by = lamp.y + Math.sin(beamAngle) * 14;
    const beam = ctx.createLinearGradient(lamp.x, lamp.y, bx, by);
    beam.addColorStop(0, 'rgba(255, 240, 160, 0.75)');
    beam.addColorStop(1, 'rgba(255, 240, 160, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y - 4);
    ctx.lineTo(bx, by - 16);
    ctx.lineTo(bx, by + 16);
    ctx.lineTo(lamp.x, lamp.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, Math.max(2, wTop * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- rings and clouds ------------------------------------------------------

function drawRing(ctx, ring, P, time, isNext) {
  const centre = P.project(ring.x, ring.y, ring.z);
  if (!centre) return;
  if (ring.passed && centre.depth < 150) return; // a passed ring right beside the plane is a smudge
  const SEGMENTS = 28;
  // The loop is closed by projectLoop itself, so the last sample repeats
  // the first point: keep it, the clipper treats the list as a ring.
  const world = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const a = (i / SEGMENTS) * Math.PI * 2;
    // Ring lies in a vertical plane facing along its heading.
    world.push([
      ring.x + Math.cos(ring.heading) * Math.cos(a) * ring.radius,
      ring.y - Math.sin(ring.heading) * Math.cos(a) * ring.radius,
      ring.z + Math.sin(a) * ring.radius,
    ]);
  }
  const pts = P.projectLoop(world);
  if (pts.length < 4) return;
  ctx.save();
  if (ring.passed) ctx.globalAlpha = 0.15;
  const pulse = isNext ? 1 + 0.08 * Math.sin(time * 4) : 1;
  ctx.strokeStyle = ringColour(ring.kind);
  ctx.lineWidth = Math.max(2, (6 * 900) / centre.depth) * pulse;
  ctx.lineJoin = 'round';
  traceLoop(ctx, pts);
  ctx.stroke();
  if (isNext) {
    // A floating chevron above the next ring so the eye finds it.
    const top = P.project(ring.x, ring.y, ring.z + ring.radius + 14 + Math.sin(time * 2) * 4);
    if (top) {
      ctx.fillStyle = ringColour(ring.kind);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + 8);
      ctx.lineTo(top.x - 10, top.y - 6);
      ctx.lineTo(top.x + 10, top.y - 6);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawClouds(ctx, P) {
  for (const cloud of CLOUDS) {
    const p = P.project(cloud.x, cloud.y, cloud.z);
    if (!p || p.depth < 200) continue; // a cloud on the camera is a smudge
    const scale = Math.min(1.8, (900 / p.depth) * (cloud.size / 80));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let i = 0; i < cloud.puffs; i++) {
      const ox = (i - cloud.puffs / 2) * 26 * scale;
      const oy = Math.sin(i * 2.1) * 6 * scale;
      const r = (18 + (i % 3) * 7) * scale;
      ctx.beginPath();
      ctx.arc(p.x + ox, p.y + oy, Math.max(2, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- the little mail plane -------------------------------------------------

function drawPlaneShadow(ctx, plane, P) {
  const ground = terrainHeight(plane.x, plane.y);
  const p = P.project(plane.x, plane.y, ground + 1);
  if (!p || plane.z - ground > 260) return;
  const size = clamp(90 * (1 - (plane.z - ground) / 260), 12, 90);
  ctx.fillStyle = `rgba(10, 30, 50, ${clamp(0.32 * (1 - (plane.z - ground) / 260), 0.05, 0.32)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, size, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlane(ctx, plane, width, height) {
  const cx = width / 2;
  const cy = height * 0.52 + plane.pitch * 60;
  const scale = 1.05;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.9);
  ctx.scale(scale, scale);
  // Soft drop shadow under the sprite for depth.
  ctx.fillStyle = 'rgba(8, 24, 44, 0.18)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 96, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tailplane.
  ctx.fillStyle = COLOURS.planeTeal;
  ctx.beginPath();
  ctx.moveTo(-58, -2);
  ctx.lineTo(-84, -14);
  ctx.lineTo(-84, -4);
  ctx.lineTo(-60, 6);
  ctx.closePath();
  ctx.fill();
  // Wings (seen from behind, slightly swept).
  ctx.fillStyle = COLOURS.planeCream;
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-92, -26);
  ctx.lineTo(-96, -14);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, -4);
  ctx.lineTo(92, -26);
  ctx.lineTo(96, -14);
  ctx.lineTo(8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLOURS.planeRed;
  ctx.fillRect(-92, -26, 10, 12);
  ctx.fillRect(82, -26, 10, 12);
  // Fuselage: cream body, red cheatline, teal tail band.
  ctx.fillStyle = COLOURS.planeCream;
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.planeRed;
  ctx.beginPath();
  ctx.ellipse(0, 2, 62, 6, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = COLOURS.planeTeal;
  ctx.fillRect(-62, -6, 12, 12);
  // Mail bag strapped under the belly.
  ctx.fillStyle = '#b07a3e';
  ctx.beginPath();
  ctx.ellipse(6, 15, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7d5527';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(6, 15, 16, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Cockpit canopy.
  ctx.fillStyle = '#9fd4e8';
  ctx.beginPath();
  ctx.ellipse(18, -9, 16, 9, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(14, -12, 7, 3.5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Propeller: a blurred disc and two blades, spinning with speed.
  const spin = performance.now() / 1000 * (6 + plane.throttle * 26);
  ctx.save();
  ctx.translate(64, 0);
  ctx.rotate(spin % Math.PI);
  ctx.fillStyle = 'rgba(60, 60, 70, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 40, 50, 0.55)';
  ctx.fillRect(-1.5, -26, 3, 52);
  ctx.restore();
  ctx.fillStyle = '#3c4148';
  ctx.beginPath();
  ctx.arc(64, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // "MAIL" on the fuselage, small and proud.
  ctx.fillStyle = COLOURS.planeRed;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAIL', -8, -1);
  ctx.restore();
}

// --- the frame -------------------------------------------------------------

export function renderFrame(ctx, game, width, height) {
  const { plane, time } = game;
  ctx.clearRect(0, 0, width, height);
  drawSky(ctx, width, height);
  const cam = cameraBasis(plane);
  const P = makeProjector(cam, width, height);
  drawClouds(ctx, P);
  drawSea(ctx, width, height, P, time);
  // Islands far to near.
  const sorted = [...ISLANDS].sort((a, b) => {
    const da = (a.cx - plane.x) ** 2 + (a.cy - plane.y) ** 2;
    const db = (b.cx - plane.x) ** 2 + (b.cy - plane.y) ** 2;
    return db - da;
  });
  for (const island of sorted) drawIsland(ctx, island, P);
  drawRunway(ctx, P);
  drawLighthouse(ctx, P, time);
  // Rings far to near, the next one pulsing.
  const next = game.nextRing;
  const allRings = [...game.ringState.rings, game.ringState.supply]
    .map((r) => ({ ring: r, d: (r.x - plane.x) ** 2 + (r.y - plane.y) ** 2 }))
    .sort((a, b) => b.d - a.d);
  for (const { ring } of allRings) {
    drawRing(ctx, ring, P, time, next === ring);
  }
  drawPlaneShadow(ctx, plane, P);
  if (!game.hidePlane) drawPlane(ctx, plane, width, height);
}

// Cloudhopper Mail Run — the HUD and the instruments.
// Lit dials for airspeed and altitude, a heading tape, fuel and hull bars,
// the mission tracker and the big centre messages.

import { COLOURS, clamp, radToDeg, MISSION } from './config.js';
import { runwayDistance } from './world.js';

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.fillStyle = COLOURS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function litDial(ctx, cx, cy, r, label, value, max, unit, dangerAt) {
  // Face.
  ctx.fillStyle = 'rgba(10, 20, 34, 0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Lit rim: a warm glow when the reading is in the danger band.
  const danger = value <= dangerAt;
  ctx.strokeStyle = danger ? COLOURS.hudRed : COLOURS.hudAmber;
  ctx.globalAlpha = danger ? 0.9 : 0.45;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, -Math.PI * 0.75, Math.PI * 0.75);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Ticks.
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = r - (i % 5 === 0 ? 12 : 7);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  // Needle.
  const frac = clamp(value / max, 0, 1);
  const na = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = danger ? COLOURS.hudRed : '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Label and digital readout.
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, cx, cy + r * 0.42);
  ctx.font = 'bold 17px monospace';
  ctx.fillText(`${Math.round(value)}`, cx, cy + r * 0.72);
  ctx.font = '10px sans-serif';
  ctx.fillStyle = 'rgba(234, 246, 255, 0.65)';
  ctx.fillText(unit, cx, cy + r * 0.95);
}

function headingTape(ctx, headingDeg, width) {
  const cx = width / 2;
  const y = 14;
  const w = 340;
  panel(ctx, cx - w / 2, y, w, 44);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - w / 2, y, w, 44);
  ctx.clip();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round(((headingDeg + d) % 360 + 360) % 360);
    const x = cx + d * 2.4;
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg];
    ctx.fillStyle = cardinal ? COLOURS.hudAmber : COLOURS.hudText;
    ctx.fillText(cardinal ?? String(deg).padStart(3, '0'), x, y + 22);
    ctx.strokeStyle = 'rgba(234,246,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(x, y + 36);
    ctx.lineTo(x, y + 42);
    ctx.stroke();
  }
  ctx.restore();
  // Centre caret.
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 4);
  ctx.lineTo(cx + 7, y + 4);
  ctx.lineTo(cx, y + 12);
  ctx.closePath();
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = 'rgba(10, 20, 34, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  const inner = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (inner > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, inner, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawMissionTracker(ctx, mission, width) {
  const x = width - 218;
  const y = 14;
  panel(ctx, x, y, 204, 86);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MAIL RUN', x + 12, y + 20);
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`${mission.ringsDone} / ${MISSION.ringCount} RINGS`, x + 12, y + 46);
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.fillText(`SCORE ${mission.score}`, x + 12, y + 70);
  // Ring pips.
  for (let i = 0; i < MISSION.ringCount; i++) {
    ctx.fillStyle = i < mission.ringsDone ? COLOURS.hudAmber : 'rgba(234,246,255,0.3)';
    ctx.beginPath();
    ctx.arc(x + 14 + i * 22, y + 82 - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCentreMessage(ctx, mission, width, height) {
  if (!mission.message || mission.messageTimer <= 0) return;
  const alpha = clamp(mission.messageTimer, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(mission.message).width;
  panel(ctx, width / 2 - tw / 2 - 18, height * 0.2 - 24, tw + 36, 48, 12);
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.fillText(mission.message, width / 2, height * 0.2);
  ctx.restore();
}

function drawLowWarnings(ctx, plane, width, height) {
  const warnings = [];
  if (plane.fuel < 25) warnings.push('LOW FUEL');
  if (plane.hull < 35) warnings.push('HULL DAMAGE');
  if (plane.speed < 26 && plane.z > 40) warnings.push('STALL — NOSE DOWN, ADD THROTTLE');
  if (warnings.length === 0) return;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = warnings.join('   •   ');
  const tw = ctx.measureText(text).width;
  const blink = Math.sin(performance.now() / 180) > -0.2;
  ctx.save();
  ctx.globalAlpha = blink ? 1 : 0.45;
  panel(ctx, width / 2 - tw / 2 - 16, height - 92, tw + 32, 34, 9);
  ctx.fillStyle = COLOURS.hudRed;
  ctx.fillText(text, width / 2, height - 75);
  ctx.restore();
}

export function drawHud(ctx, game, width, height) {
  const { plane, mission } = game;
  const headingDeg = ((radToDeg(plane.heading) % 360) + 360) % 360;

  headingTape(ctx, headingDeg, width);
  drawMissionTracker(ctx, mission, width);

  // Lit dials, bottom left.
  litDial(ctx, 82, height - 82, 56, 'AIRSPEED', plane.speed * 1.94, 160, 'KT', 48);
  litDial(ctx, 208, height - 82, 56, 'ALTITUDE', plane.z * 3.28, 1500, 'FT', 120);
  // Throttle, fuel and hull bars.
  bar(ctx, 290, height - 118, 210, 22, plane.throttle, COLOURS.hudAmber, `THR ${Math.round(plane.throttle * 100)}%`);
  bar(ctx, 290, height - 88, 210, 22, plane.fuel / 100, plane.fuel < 25 ? COLOURS.hudRed : COLOURS.hudGreen, `FUEL ${Math.round(plane.fuel)}%`);
  bar(ctx, 290, height - 58, 210, 22, plane.hull / 100, plane.hull < 35 ? COLOURS.hudRed : '#7db6e8', `HULL ${Math.round(plane.hull)}%`);

  // Bottom-right readout: vertical speed and distance to the next ring.
  const next = game.nextRing;
  panel(ctx, width - 218, height - 118, 204, 88);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VERT SPEED', width - 206, height - 96);
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`${plane.verticalSpeed >= 0 ? '+' : ''}${(plane.verticalSpeed * 3.28 * 60).toFixed(0)} FT/MIN`, width - 206, height - 74);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(next ? 'NEXT RING' : 'RUNWAY', width - 206, height - 52);
  ctx.font = 'bold 16px monospace';
  if (next) {
    const d = Math.hypot(next.x - plane.x, next.y - plane.y);
    ctx.fillText(`${Math.round(d)} M`, width - 206, height - 34);
  } else {
    const d = runwayDistance(plane.x, plane.y);
    ctx.fillText(`${Math.round(d)} M`, width - 206, height - 34);
  }

  drawCentreMessage(ctx, mission, width, height);
  drawLowWarnings(ctx, plane, width, height);
}

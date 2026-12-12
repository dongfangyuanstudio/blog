// Cloudhopper Mail Run — boot, main loop and the state machine.
// States: title → briefing → flying → (landed | crashed) → debrief.
// ?shot=cover|rings|approach|landing opens a frozen, deterministic demo
// frame of the flight, for screenshots, without touching normal play.

import { VIEW, MISSION, SHOT_MODES, GAME_TITLE, GAME_TAGLINE, clamp } from './config.js';
import { createInput } from './input.js';
import { createPlane, stepPlane, resolveTouchdown, landingQuality } from './flight-model.js';
import { SPAWN, RUNWAY, LIGHTHOUSE, terrainHeight } from './world.js';
import { createRings, createMission, checkRings, nextRing, applyRingEvent, missionComplete } from './rings.js';
import { renderFrame } from './render.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = createInput(canvas);
const audio = createAudio();

const game = {
  plane: null,
  ringState: null,
  mission: null,
  nextRing: null,
  state: 'title',
  time: 0,
  stateTimer: 0,
  demoFreeze: false,
  hidePlane: false,
  endReason: '',
};

function resetGame() {
  game.plane = createPlane(SPAWN);
  game.ringState = createRings();
  game.mission = createMission();
  game.nextRing = nextRing(game.ringState);
  game.state = 'flying';
  game.stateTimer = 0;
  game.demoFreeze = false;
  game.endReason = '';
}

// --- deterministic screenshot scenes --------------------------------------

function setupShot(kind) {
  resetGame();
  game.demoFreeze = true;
  const plane = game.plane;
  const mission = game.mission;
  if (kind === 'cover') {
    // Angled in from the south-west so the ring reads ahead, Gull Rock and
    // its runway sit beyond it, and the lighthouse island stays in frame.
    plane.x = -350; plane.y = 500; plane.z = 160;
    plane.heading = 0.45; plane.pitch = 0.01; plane.roll = 0.12;
    plane.speed = 48; plane.throttle = 0.66; plane.fuel = 88;
    plane.verticalSpeed = 1.5;
    mission.message = 'MAIL RUN — RING 1 OF 8 AHEAD';
    mission.messageTimer = 999;
  } else if (kind === 'rings') {
    plane.x = -760; plane.y = 1560; plane.z = 150;
    plane.heading = 0.52; plane.pitch = 0.01; plane.roll = 0.28;
    plane.speed = 50; plane.throttle = 0.7; plane.fuel = 74;
    plane.verticalSpeed = 1.0;
    game.ringState.rings[0].passed = true;
    mission.ringsDone = 1;
    mission.score = 100;
    game.nextRing = nextRing(game.ringState);
    mission.message = 'RING 2 OF 8 — THREAD THE AMBER RING';
    mission.messageTimer = 999;
  } else if (kind === 'approach') {
    plane.x = 0; plane.y = 1150; plane.z = 55;
    plane.heading = 0.0; plane.pitch = -0.05; plane.roll = 0;
    plane.speed = 38; plane.throttle = 0.42; plane.fuel = 41;
    plane.verticalSpeed = -2.5;
    for (const r of game.ringState.rings) r.passed = true;
    mission.ringsDone = MISSION.ringCount;
    mission.score = 800;
    mission.phase = 'approach';
    game.nextRing = null;
    mission.message = 'FINAL APPROACH — LINE UP WITH THE RUNWAY';
    mission.messageTimer = 999;
  } else if (kind === 'landing') {
    plane.x = 0; plane.y = 1300; plane.z = RUNWAY.height + 6;
    plane.heading = 0.0; plane.pitch = 0.04; plane.roll = 0;
    plane.speed = 31; plane.throttle = 0.3; plane.fuel = 36;
    plane.verticalSpeed = -1.2;
    for (const r of game.ringState.rings) r.passed = true;
    mission.ringsDone = MISSION.ringCount;
    mission.score = 800;
    mission.phase = 'approach';
    game.nextRing = null;
    mission.message = 'FLARE — EASY DOES IT';
    mission.messageTimer = 999;
  }
  game.state = 'flying';
}

// --- overlays ---------------------------------------------------------------

function dim(ctx, width, height, alpha = 0.45) {
  ctx.fillStyle = `rgba(6, 16, 30, ${alpha})`;
  ctx.fillRect(0, 0, width, height);
}

function centrePanel(ctx, width, height, w, h) {
  ctx.fillStyle = 'rgba(10, 22, 38, 0.82)';
  ctx.beginPath();
  ctx.roundRect(width / 2 - w / 2, height / 2 - h / 2, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 207, 61, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle() {
  const w = VIEW.width;
  const h = VIEW.height;
  dim(ctx, w, h, 0.35);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(GAME_TITLE, w / 2, h * 0.3);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '22px sans-serif';
  ctx.fillText(GAME_TAGLINE, w / 2, h * 0.3 + 48);
  centrePanel(ctx, w, h, 560, 210);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '17px sans-serif';
  const lines = [
    'W / S or ↑ / ↓ — pitch      A / D or ← / → — bank and turn',
    'SHIFT — more throttle      CTRL — less throttle',
    'Hold the mouse button and steer with it, if you like.',
    'Fly through 8 amber rings, mind the lighthouse,',
    'then land on the runway at Gull Rock. Fuel runs out —',
    'the green ring tops it back up.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 62 + i * 28));
  const blink = Math.sin(game.time * 3) > -0.4;
  ctx.globalAlpha = blink ? 1 : 0.35;
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PRESS ENTER TO FLY', w / 2, h * 0.82);
  ctx.globalAlpha = 1;
}

function drawBriefing() {
  const w = VIEW.width;
  const h = VIEW.height;
  dim(ctx, w, h, 0.5);
  centrePanel(ctx, w, h, 620, 300);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('MISSION BRIEFING', w / 2, h / 2 - 118);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '18px sans-serif';
  const lines = [
    'Eight island post offices are waiting on their mail.',
    'Thread the amber rings in order — each one is a delivery.',
    'The green ring is a fuel cache: fly through it to refuel.',
    'Watch the lighthouse on Beacon Rock and keep off the water.',
    'When all eight rings are done, come home to Gull Rock',
    'and set the little plane down gently on the runway.',
    'A smooth, straight, slow touchdown earns the big bonus.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 74 + i * 27));
  const blink = Math.sin(game.time * 3) > -0.4;
  ctx.globalAlpha = blink ? 1 : 0.35;
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS ENTER FOR TAKE-OFF', w / 2, h / 2 + 122);
  ctx.globalAlpha = 1;
}

function drawDebrief() {
  const w = VIEW.width;
  const h = VIEW.height;
  dim(ctx, w, h, 0.55);
  const mission = game.mission;
  const plane = game.plane;
  const timeBonus = Math.max(0, Math.round((MISSION.parSeconds - mission.elapsed) * MISSION.timeBonusPerSecond));
  const landingBonus = mission.landingBonus;
  const total = mission.score + landingBonus + timeBonus;
  centrePanel(ctx, w, h, 600, 340);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = plane.landed ? '#6fe08a' : '#ff5a4e';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText(plane.landed ? 'DELIVERED — WELCOME HOME!' : 'THE MAIL RUN ENDS HERE', w / 2, h / 2 - 132);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '19px monospace';
  ctx.textAlign = 'left';
  const rows = [
    ['Rings delivered', `${mission.ringsDone} / ${MISSION.ringCount}`, `+${mission.score}`],
    ['Landing bonus', plane.landed ? `${Math.round(mission.landingQuality * 100)}% smooth` : '—', `+${landingBonus}`],
    ['Time bonus', `${Math.round(mission.elapsed)}s flown`, `+${timeBonus}`],
    ['Fuel left', `${Math.round(plane.fuel)}%`, ''],
    ['Hull left', `${Math.round(plane.hull)}%`, ''],
  ];
  rows.forEach((row, i) => {
    const y = h / 2 - 82 + i * 34;
    ctx.fillText(row[0], w / 2 - 250, y);
    ctx.fillText(row[1], w / 2 - 40, y);
    ctx.fillStyle = '#ffcf3d';
    ctx.fillText(row[2], w / 2 + 170, y);
    ctx.fillStyle = '#eaf6ff';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`TOTAL  ${total}`, w / 2, h / 2 + 96);
  const blink = Math.sin(game.time * 3) > -0.4;
  ctx.globalAlpha = blink ? 1 : 0.35;
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', w / 2, h / 2 + 138);
  ctx.globalAlpha = 1;
}

// --- the loop ---------------------------------------------------------------

function stepFlying(dt) {
  const plane = game.plane;
  const mission = game.mission;
  mission.elapsed += dt;
  if (mission.messageTimer > 0) mission.messageTimer -= dt;

  const prev = { x: plane.x, y: plane.y, z: plane.z };
  const control = {
    pitch: input.pitchAxis(),
    roll: input.rollAxis(),
    throttle: input.throttleAxis(),
  };
  stepPlane(plane, control, dt, terrainHeight);

  // Lighthouse strike.
  const dxL = plane.x - LIGHTHOUSE.x;
  const dyL = plane.y - LIGHTHOUSE.y;
  if (Math.hypot(dxL, dyL) < LIGHTHOUSE.radius + 5 && plane.z < LIGHTHOUSE.top()) {
    plane.crashed = true;
    game.endReason = 'Clipped the lighthouse.';
  }

  // Ring crossings.
  if (!plane.crashed) {
    for (const event of checkRings(game.ringState, prev, plane)) {
      applyRingEvent(mission, plane, event);
      if (event.type === 'ring') audio.ring();
      else audio.supply();
    }
    game.nextRing = nextRing(game.ringState);
  }

  // Touchdown.
  if (plane.onGround && !plane.crashed && !plane.landed) {
    const result = resolveTouchdown(plane, RUNWAY, terrainHeight);
    if (result === 'landed') {
      mission.landingQuality = landingQuality(plane, RUNWAY);
      mission.landingBonus = Math.round(MISSION.landingScoreBase * mission.landingQuality);
      audio.land();
      game.state = 'landed';
      game.stateTimer = 0;
    } else if (result === 'scraped') {
      mission.message = 'HARD SCRAPE — HULL DAMAGED';
      mission.messageTimer = 2.5;
      audio.scrape();
    } else {
      audio.crash();
      game.state = 'crashed';
      game.stateTimer = 0;
      game.endReason = 'Crashed into the ground.';
    }
  }
  if (plane.crashed && game.state === 'flying') {
    audio.crash();
    game.state = 'crashed';
    game.stateTimer = 0;
    if (!game.endReason) game.endReason = 'Lost the plane.';
  }

  audio.update(plane.throttle, plane.speed);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  if (!game.demoFreeze) game.time += dt;

  if (game.state === 'title') {
    // A slow scenic drift behind the title card.
    game.plane.heading += dt * 0.045;
    game.plane.z = SPAWN.z + Math.sin(game.time * 0.3) * 6;
    if (input.consumeAction()) {
      audio.unlock();
      game.state = 'briefing';
    }
  } else if (game.state === 'briefing') {
    if (input.consumeAction()) {
      audio.unlock();
      resetGame();
    }
  } else if (game.state === 'flying') {
    if (!game.demoFreeze) stepFlying(dt);
    if (input.isDown('KeyR')) resetGame();
  } else if (game.state === 'landed' || game.state === 'crashed') {
    game.stateTimer += dt;
    if (game.stateTimer > 1.4) game.state = 'debrief';
  } else if (game.state === 'debrief') {
    if (input.isDown('KeyR') || input.isDown('Enter')) {
      resetGame();
      game.state = 'briefing';
    }
  }

  renderFrame(ctx, game, VIEW.width, VIEW.height);
  if (game.state === 'flying' || game.state === 'landed' || game.state === 'crashed') {
    drawHud(ctx, game, VIEW.width, VIEW.height);
  }
  if (game.state === 'title') drawTitle();
  if (game.state === 'briefing') drawBriefing();
  if (game.state === 'debrief') drawDebrief();
  if (game.state === 'crashed' && game.stateTimer <= 1.4) {
    ctx.fillStyle = 'rgba(120, 10, 10, 0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.endReason || 'CRASHED', VIEW.width / 2, VIEW.height * 0.42);
  }
  if (game.state === 'landed' && game.stateTimer <= 1.4) {
    ctx.fillStyle = '#6fe08a';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOUCHDOWN!', VIEW.width / 2, VIEW.height * 0.42);
  }
}

// --- boot -------------------------------------------------------------------

function boot() {
  game.plane = createPlane(SPAWN);
  game.ringState = createRings();
  game.mission = createMission();
  game.nextRing = nextRing(game.ringState);
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (SHOT_MODES.includes(shot)) {
    setupShot(shot);
  } else {
    game.state = 'title';
  }
  requestAnimationFrame(frame);
}

boot();

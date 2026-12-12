// Main: the game loop and state machine. States: 'title', 'playing',
// 'caught', 'escaped'. A `?shot=` URL parameter renders one frozen,
// deterministic scene for screenshots instead of starting the loop.
import { GAME } from './config.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { World, DEADLY } from './world.js';
import { Farmer } from './farmer.js';
import { SoundBank } from './audio.js';
import { drawHud } from './hud.js';
import { drawTitleScreen, drawEndScreen, drawVignette, restartButtonRect } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = GAME.width;
canvas.height = GAME.height;

const player = new Player();
const world = new World();
const farmer = new Farmer();
const sounds = new SoundBank();

const state = {
  mode: 'title',
  score: 0,
  best: 0,
  lives: GAME.maxLives,
  distance: 0,
  speed: GAME.baseSpeed,
  farmerGap: 150,
  flashText: '',
  flashColor: '#ff4d3d',
  flashTimer: 0,
  time: 0,
  shot: null,
};

function flash(text, color, seconds) {
  state.flashText = text;
  state.flashColor = color || '#ff4d3d';
  state.flashTimer = seconds || 1.2;
}

function startRun() {
  player.reset();
  world.reset();
  farmer.reset();
  state.mode = 'playing';
  state.score = 0;
  state.lives = GAME.maxLives;
  state.distance = 0;
  state.speed = GAME.baseSpeed;
  state.farmerGap = farmer.gap;
  state.flashText = '';
  sounds.ensure();
  sounds.startMusic();
}

function endRun(result) {
  state.mode = result;
  state.best = Math.max(state.best, state.score);
  sounds.stopMusic();
  if (result === 'caught') sounds.caught();
  else sounds.escaped();
}

function loseLife(reason) {
  state.lives -= 1;
  player.hurt(GAME.invulnerableTime);
  farmer.grab();
  sounds.hit();
  if (reason === 'farmer') flash('THE FARMER GRABBED YOU!', '#ff4d3d', 1.4);
  else flash('OUCH! THE OVEN BURNS!', '#ff4d3d', 1.4);
  if (state.lives <= 0) endRun('caught');
}

function onJump() {
  sounds.ensure();
  if (state.mode === 'playing') {
    if (player.jump()) sounds.jump();
  }
}

function onAction() {
  sounds.ensure();
  sounds.click();
  if (state.mode === 'title') {
    startRun();
  } else if (state.mode === 'caught' || state.mode === 'escaped') {
    // Clicking the restart button (or pressing any key) runs again.
    startRun();
  }
}

const input = new Input(canvas, onJump, onAction);

function update(dt) {
  state.time += dt;
  if (state.flashTimer > 0) {
    state.flashTimer -= dt;
    if (state.flashTimer <= 0) state.flashText = '';
  }

  if (state.mode === 'title') {
    player.update(dt, GAME.baseSpeed * 0.4);
    farmer.update(dt, GAME.baseSpeed * 0.4, false);
    return;
  }
  if (state.mode !== 'playing') return;

  // Pace keys nudge the speed; it decays back toward the base speed.
  if (input.paceUp) player.speedBoost += 160 * dt;
  if (input.paceDown) player.speedBoost -= 160 * dt;
  player.speedBoost = Math.max(-140, Math.min(180, player.speedBoost));

  const ramp = Math.min(1, world.distance / 1200);
  const targetSpeed = GAME.baseSpeed + ramp * (GAME.maxSpeed - GAME.baseSpeed);
  state.speed = targetSpeed + player.speedBoost;
  if (player.stumbleTimer > 0) state.speed *= 0.55;

  if (input.slidePressed) {
    if (player.slide()) sounds.slide();
  }

  player.update(dt, state.speed);
  world.update(dt, state.speed, player.x);
  farmer.update(dt, state.speed, player.stumbleTimer > 0);
  state.distance = world.distance;
  state.farmerGap = farmer.gap;

  // Corn: points, and it pushes the farmer back a step.
  const eaten = world.collectCorn(player.hitbox);
  if (eaten > 0) {
    state.score += eaten * GAME.cornScore;
    farmer.pushBack(eaten * GAME.cornStamina);
    sounds.corn();
    flash('YUM! +10', '#7ddb6a', 0.7);
  }

  // Obstacle contact.
  const hit = world.collide(player.hitbox);
  if (hit && player.invulnerable <= 0) {
    hit.hit = true;
    if (DEADLY.has(hit.kind)) {
      loseLife(hit.kind);
    } else {
      player.stumble();
      farmer.closeIn(GAME.stumbleStamina);
      sounds.stumble();
      flash('TRIPPED! RUN!', '#ffb347', 1.0);
    }
  }

  // The farmer catches up: same as a hit, but he is the danger.
  if (farmer.caughtUp && player.invulnerable <= 0) {
    loseLife('farmer');
  }

  // Distance score trickles in, and the finish line ends the run.
  state.score += Math.floor(state.speed * dt * 0.05);
  if (world.distance >= GAME.totalDistance) {
    state.score += 500;
    endRun('escaped');
  }
}

function render() {
  ctx.clearRect(0, 0, GAME.width, GAME.height);
  if (state.mode === 'title') {
    drawTitleScreen(ctx, player, farmer, world, state.time);
  } else if (state.mode === 'caught' || state.mode === 'escaped') {
    world.drawWorld(ctx, state.time);
    player.draw(ctx);
    drawEndScreen(ctx, state.mode, state.score, state.distance, state.best, state.time);
  } else {
    world.drawWorld(ctx, state.time);
    farmer.draw(ctx, GAME.groundY);
    player.draw(ctx);
    drawHud(ctx, state);
    drawVignette(ctx);
  }
}

// ---- Screenshot mode: ?shot=cover|chase|oven|escape --------------------
// Renders one fixed frame and stops, so the screenshot is identical
// every time it is taken. No animation, no randomness after setup.
function renderShot(kind) {
  state.shot = kind;
  if (kind === 'cover') {
    state.mode = 'title';
    // time 0.6 keeps the blinking start prompt visible in the still.
    state.time = 0.6;
    player.x = 920;
    render();
    return;
  }
  if (kind === 'escape') {
    state.mode = 'escaped';
    state.score = 2840;
    state.distance = GAME.totalDistance;
    state.best = 2840;
    state.time = 0.6; // keeps the restart hint visible in the still
    world.setShotScene('chase');
    render();
    return;
  }
  // chase / oven: a mid-run frame with a set obstacle layout.
  state.mode = 'playing';
  state.score = kind === 'oven' ? 1240 : 860;
  state.distance = kind === 'oven' ? 1870 : 940;
  state.lives = kind === 'oven' ? 2 : 3;
  state.time = 4.6;
  state.farmerGap = kind === 'chase' ? 42 : 150;
  farmer.gap = state.farmerGap;
  farmer.angry = kind === 'chase';
  player.y = GAME.groundY - (kind === 'oven' ? 150 : 0);
  player.onGround = kind !== 'oven';
  world.setShotScene(kind);
  render();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  input.consumeEdges();
  requestAnimationFrame(loop);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot === 'cover' || shot === 'chase' || shot === 'oven' || shot === 'escape') {
  renderShot(shot);
} else {
  requestAnimationFrame(loop);
}

// Keep the page honest about what it is: no network, no storage, no cookies.
document.title = GAME.title;

// Farmer: the chaser. He never leaves the left edge of the screen;
// instead a "gap" in pixels measures how close he is to the turkey.
// Stumbles and hits shrink the gap, corn and clean running widen it.
// When the gap hits zero he grabs the turkey: a life is lost.
import { GAME, PALETTE } from './config.js';

export class Farmer {
  constructor() {
    this.gap = 150; // pixels behind the turkey; 0 means he has caught it
    this.maxGap = 260;
    this.runPhase = 0;
    this.grabTimer = 0;
    this.angry = false;
  }

  reset() {
    this.gap = 150;
    this.runPhase = 0;
    this.grabTimer = 0;
    this.angry = false;
  }

  get x() {
    return 260 - this.gap - 70;
  }

  get caughtUp() {
    return this.gap <= 0;
  }

  // The farmer closes in when the turkey slows down, and falls behind
  // when it runs clean. `playerSpeed` is the turkey's current speed.
  update(dt, playerSpeed, playerStumbling) {
    this.runPhase += dt * (playerSpeed / 24);
    const chase = playerSpeed * 0.92;
    const drift = playerStumbling ? 46 : 0;
    // He gains a little whenever the turkey is slow, loses a little when fast.
    this.gap += (playerSpeed - chase - drift) * dt * 0.55;
    if (this.gap > this.maxGap) this.gap = this.maxGap;
    if (this.gap < 0) this.gap = 0;
    this.angry = this.gap < 70;
    if (this.grabTimer > 0) this.grabTimer -= dt;
  }

  pushBack(amount) {
    this.gap = Math.min(this.maxGap, this.gap + amount);
  }

  closeIn(amount) {
    this.gap = Math.max(0, this.gap - amount);
  }

  grab() {
    this.grabTimer = 0.8;
    this.gap = 120; // he lets go, but only just
  }

  // A lanky farmer mid-sprint: straw hat, flapping shirt, pitchfork
  // held high, boots kicking up dust. Drawn chasing from the left.
  draw(ctx, groundY) {
    const x = this.x;
    const y = groundY;
    const swing = Math.sin(this.runPhase) * 16;
    ctx.save();
    ctx.translate(x, y);

    // Dust puffs at his boots.
    ctx.fillStyle = 'rgba(201, 143, 78, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-18, -4, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs: long strides, one forward, one back.
    ctx.strokeStyle = PALETTE.farmerPants;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(-14 + swing, 0);
    ctx.moveTo(0, -78);
    ctx.lineTo(16 - swing, 0);
    ctx.stroke();

    // Shirt and overalls: leaning forward into the chase.
    ctx.fillStyle = PALETTE.farmerShirt;
    ctx.beginPath();
    ctx.ellipse(6, -108, 24, 34, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c4a63';
    ctx.fillRect(-6, -128, 26, 46);

    // Arms: one pumping, one gripping the pitchfork.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(14, -126);
    ctx.lineTo(34 - swing * 0.5, -96);
    ctx.moveTo(-2, -126);
    ctx.lineTo(22 + swing * 0.4, -152);
    ctx.stroke();

    // Pitchfork, tines up, catching the sunset.
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(22, -150);
    ctx.lineTo(52, -196);
    ctx.stroke();
    ctx.strokeStyle = '#d8dde2';
    ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(52 + i * 8, -196);
      ctx.lineTo(56 + i * 8, -214);
      ctx.stroke();
    }

    // Head with a big straw hat and a furious moustache.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(20, -158, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(20, -170, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(6, -188, 28, 18);
    // Angry eyes and moustache when he is close.
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(28, -162, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(26, -148);
    ctx.lineTo(40, -148);
    ctx.stroke();
    if (this.angry) {
      ctx.fillStyle = '#ff4d3d';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 20, -196);
    }

    ctx.restore();
  }
}

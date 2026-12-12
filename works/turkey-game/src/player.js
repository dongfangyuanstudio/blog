// Player: the turkey. Owns its physics (jump arc, slide timer, landing)
// and its own drawing, so the main loop only asks it to update and draw.
import { GAME } from './config.js';

export class Player {
  constructor() {
    this.x = 260;
    this.y = GAME.groundY;
    this.vy = 0;
    this.width = 92;
    this.height = 84;
    this.onGround = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.runPhase = 0; // drives the leg / wing flap cycle
    this.invulnerable = 0;
    this.stumbleTimer = 0;
    this.speedBoost = 0; // temporary pace from arrow keys, decays fast
  }

  reset() {
    this.y = GAME.groundY;
    this.vy = 0;
    this.onGround = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.invulnerable = 0;
    this.stumbleTimer = 0;
    this.speedBoost = 0;
  }

  get feetY() {
    return this.y;
  }

  get bodyTop() {
    return this.y - (this.sliding ? 44 : this.height);
  }

  // Collision box shrinks while sliding, so low knives can be ducked under.
  get hitbox() {
    if (this.sliding) return { x: this.x - 42, y: this.y - 42, w: 96, h: 42 };
    return { x: this.x - 40, y: this.y - this.height, w: 84, h: this.height };
  }

  jump() {
    if (!this.onGround) return false;
    this.vy = GAME.jumpVelocity;
    this.onGround = false;
    this.sliding = false;
    this.slideTimer = 0;
    return true;
  }

  slide() {
    if (!this.onGround || this.sliding) return false;
    this.sliding = true;
    this.slideTimer = GAME.slideTime;
    return true;
  }

  stumble() {
    this.stumbleTimer = 0.45;
  }

  hurt(seconds) {
    this.invulnerable = seconds;
  }

  update(dt, speed) {
    this.runPhase += dt * (speed / 28);
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.stumbleTimer > 0) this.stumbleTimer -= dt;
    if (this.speedBoost !== 0) {
      this.speedBoost *= Math.pow(0.35, dt);
      if (Math.abs(this.speedBoost) < 2) this.speedBoost = 0;
    }
    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.sliding = false;
    }
    if (!this.onGround) {
      this.vy += GAME.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= GAME.groundY) {
        this.y = GAME.groundY;
        this.vy = 0;
        this.onGround = true;
      }
    }
  }

  // A plump hand-drawn turkey: fanned tail, round body, wattle, beak,
  // and little legs that blur into a run cycle. No image files involved.
  draw(ctx) {
    const x = this.x;
    const y = this.y;
    const sliding = this.sliding;
    const blink = this.invulnerable > 0 && Math.floor(this.invulnerable * 12) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;

    const legSwing = this.onGround ? Math.sin(this.runPhase) * 14 : 6;
    ctx.save();
    ctx.translate(x, y);

    // Tail fan: five feathers fanning up behind the body.
    ctx.fillStyle = '#6b4423';
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(i * 0.38 - 0.35);
      ctx.beginPath();
      ctx.ellipse(-34, -58, 10, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a06835';
      ctx.beginPath();
      ctx.ellipse(-34, -58, 5, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4423';
      ctx.restore();
    }

    // Legs: two orange sticks with a simple two-frame run.
    ctx.strokeStyle = '#e8862a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-12 + legSwing, 0);
    ctx.moveTo(10, -8);
    ctx.lineTo(10 - legSwing, 0);
    ctx.stroke();

    // Body: a big warm-brown oval, lighter belly.
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.ellipse(0, -44, 46, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a05b';
    ctx.beginPath();
    ctx.ellipse(6, -34, 28, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wing: flaps up while jumping, tucks while running.
    const wingLift = this.onGround ? Math.sin(this.runPhase) * 4 : -18;
    ctx.fillStyle = '#6b4423';
    ctx.save();
    ctx.translate(-6, -52);
    ctx.rotate(wingLift * 0.02 - 0.15);
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head, beak and wattle at the front of the body.
    ctx.fillStyle = '#c97b4a';
    ctx.beginPath();
    ctx.arc(34, -84, 20, 0, Math.PI * 2);
    ctx.fill();
    // Wattle: the red dangler that makes it unmistakably a turkey.
    ctx.fillStyle = '#d9382b';
    ctx.beginPath();
    ctx.ellipse(44, -68, 6, 12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Beak.
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.moveTo(50, -88);
    ctx.lineTo(66, -82);
    ctx.lineTo(50, -76);
    ctx.closePath();
    ctx.fill();
    // Eye, wide with panic.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(40, -90, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(42, -90, 3, 0, Math.PI * 2);
    ctx.fill();

    if (sliding) {
      // Slide pose: body low and long, dust puff behind.
      ctx.fillStyle = 'rgba(201, 143, 78, 0.7)';
      ctx.beginPath();
      ctx.ellipse(-52, -6, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

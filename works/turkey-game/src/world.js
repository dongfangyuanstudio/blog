// World: everything the turkey runs past — obstacles, corn, pumpkins,
// falling leaves and the bonfire glow. Spawns are seeded by distance so
// a run is fair: gaps widen as speed rises, never narrower than a jump.
import { GAME, PALETTE } from './config.js';

export const OBSTACLE_KINDS = ['oven', 'knife', 'fence', 'haystack'];

// Which kinds cost a life on contact, and which only trip the turkey up.
export const DEADLY = new Set(['oven', 'knife']);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor() {
    this.obstacles = [];
    this.corns = [];
    this.leaves = [];
    this.distance = 0;
    this.spawnX = 1400;
    this.rng = mulberry32(20261128);
    this.pumpkins = [];
    for (let i = 0; i < 7; i++) {
      this.pumpkins.push({ x: 120 + i * 190 + this.rng() * 60, size: 26 + this.rng() * 18 });
    }
    for (let i = 0; i < 26; i++) {
      this.leaves.push({
        x: this.rng() * 1280,
        y: this.rng() * 420,
        size: 5 + this.rng() * 7,
        drift: 20 + this.rng() * 30,
        fall: 30 + this.rng() * 40,
        phase: this.rng() * Math.PI * 2,
        alt: this.rng() > 0.5,
      });
    }
  }

  reset() {
    this.obstacles = [];
    this.corns = [];
    this.distance = 0;
    this.spawnX = 1400;
    this.rng = mulberry32(20261128);
  }

  // Fixed layouts for the screenshot modes: the same picture every time.
  setShotScene(kind) {
    this.obstacles = [];
    this.corns = [];
    if (kind === 'chase') {
      this.obstacles.push(this.makeObstacle('fence', 820));
      this.obstacles.push(this.makeObstacle('haystack', 1050));
      this.corns.push({ x: 560, y: GAME.groundY - 130, taken: false });
      this.corns.push({ x: 620, y: GAME.groundY - 130, taken: false });
    } else if (kind === 'oven') {
      this.obstacles.push(this.makeObstacle('oven', 700));
      this.obstacles.push(this.makeObstacle('knife', 950));
      this.obstacles.push(this.makeObstacle('oven', 1120));
      this.corns.push({ x: 480, y: GAME.groundY - 170, taken: false });
    }
  }

  makeObstacle(kind, x) {
    const base = { kind, x, passed: false, hit: false };
    if (kind === 'oven') return { ...base, w: 110, h: 120 };
    if (kind === 'knife') return { ...base, w: 26, h: 150 };
    if (kind === 'fence') return { ...base, w: 90, h: 64 };
    return { ...base, w: 120, h: 78 }; // haystack
  }

  spawn(speed) {
    const gap = GAME.spawnGapMin + this.rng() * (GAME.spawnGapMax - GAME.spawnGapMin);
    this.spawnX = 1280 + gap * (speed / GAME.baseSpeed);
    const roll = this.rng();
    let kind;
    if (roll < 0.3) kind = 'oven';
    else if (roll < 0.55) kind = 'knife';
    else if (roll < 0.8) kind = 'fence';
    else kind = 'haystack';
    this.obstacles.push(this.makeObstacle(kind, this.spawnX));
    // Corn often trails an obstacle: risk a jump, get a reward.
    // High corn over a knife rewards a full jump; low corn is a free snack.
    if (this.rng() < 0.75) {
      const cornY = kind === 'knife' ? GAME.groundY - 190 : GAME.groundY - 150;
      this.corns.push({ x: this.spawnX + 40, y: cornY, taken: false });
      if (this.rng() < 0.4) this.corns.push({ x: this.spawnX + 90, y: cornY, taken: false });
    }
  }

  update(dt, speed, playerX) {
    this.distance += (speed * dt) / 12; // metres, roughly
    for (const o of this.obstacles) o.x -= speed * dt;
    for (const c of this.corns) c.x -= speed * dt;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -80);
    this.corns = this.corns.filter((c) => c.x > -40 && !c.taken);
    const last = this.obstacles[this.obstacles.length - 1];
    if (!last || last.x < 1280 - 420) this.spawn(speed);
    for (const leaf of this.leaves) {
      leaf.y += leaf.fall * dt;
      leaf.x += Math.sin(leaf.phase + leaf.y * 0.01) * leaf.drift * dt;
      if (leaf.y > 620) {
        leaf.y = -10;
        leaf.x = this.rng() * 1280;
      }
    }
  }

  // AABB test against the turkey's hitbox. Returns the obstacle or null.
  collide(hitbox) {
    for (const o of this.obstacles) {
      if (o.hit) continue;
      const top = GAME.groundY - o.h;
      if (
        hitbox.x < o.x + o.w &&
        hitbox.x + hitbox.w > o.x &&
        hitbox.y < GAME.groundY &&
        hitbox.y + hitbox.h > top
      ) {
        return o;
      }
    }
    return null;
  }

  collectCorn(hitbox) {
    let got = 0;
    for (const c of this.corns) {
      if (c.taken) continue;
      if (Math.abs(c.x - (hitbox.x + hitbox.w / 2)) < 48 && Math.abs(c.y - (hitbox.y + hitbox.h / 2)) < 60) {
        c.taken = true;
        got += 1;
      }
    }
    return got;
  }

  drawBackground(ctx, time) {
    const { width, height, groundY } = GAME;
    // Dusk gradient: purple dusk into a low orange sunset.
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, groundY + 2);
    // Low sun, half-sunk behind the hills.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1020, 480, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 122, 0.25)';
    ctx.beginPath();
    ctx.arc(1020, 480, 96, 0, Math.PI * 2);
    ctx.fill();
    // Rolling hills and the farmhouse silhouette.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.quadraticCurveTo(320, 430, 640, 510);
    ctx.quadraticCurveTo(960, 580, 1280, 490);
    ctx.lineTo(1280, groundY);
    ctx.lineTo(0, groundY);
    ctx.closePath();
    ctx.fill();
    // Farmhouse with a lit window, far left.
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(60, 430, 130, 90);
    ctx.beginPath();
    ctx.moveTo(50, 432);
    ctx.lineTo(125, 380);
    ctx.lineTo(200, 432);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(105, 465, 26, 30);
    // Bonfire glow on the right, flickering with time.
    const flicker = 0.75 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.06;
    const glow = ctx.createRadialGradient(1180, 560, 8, 1180, 560, 150 * flicker);
    glow.addColorStop(0, 'rgba(255, 154, 46, 0.55)');
    glow.addColorStop(1, 'rgba(255, 154, 46, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(1010, 390, 270, 220);
    // Ground: packed dirt with a darker strip at the horizon.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, groundY, width, height - groundY);
    ctx.fillStyle = PALETTE.groundDark;
    ctx.fillRect(0, groundY, width, 8);
    // Pumpkins dotted along the fence line.
    for (const p of this.pumpkins) {
      const px = ((p.x - this.distance * 6) % 1400 + 1400) % 1400 - 60;
      ctx.fillStyle = PALETTE.pumpkin;
      ctx.beginPath();
      ctx.ellipse(px, groundY - p.size * 0.55, p.size * 0.75, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a3a10';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, groundY - p.size * 1.05);
      ctx.lineTo(px + 6, groundY - p.size * 1.3);
      ctx.stroke();
    }
    // Drifting autumn leaves.
    for (const leaf of this.leaves) {
      ctx.fillStyle = leaf.alt ? PALETTE.leafAlt : PALETTE.leaf;
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(Math.sin(leaf.phase + leaf.y * 0.02) * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, leaf.size, leaf.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawObstacle(ctx, o) {
    const top = GAME.groundY - o.h;
    if (o.kind === 'oven') {
      // The dreaded Thanksgiving oven, door glowing, chimney smoking.
      ctx.fillStyle = PALETTE.oven;
      ctx.fillRect(o.x, top, o.w, o.h);
      ctx.fillStyle = '#33333a';
      ctx.fillRect(o.x - 8, top - 14, o.w + 16, 16);
      ctx.fillStyle = '#2c2c33';
      ctx.fillRect(o.x + 16, top - 44, 22, 32);
      ctx.fillStyle = PALETTE.ovenGlow;
      ctx.fillRect(o.x + 22, top + 34, o.w - 44, 52);
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(o.x + 22, top + 34, o.w - 44, 8);
      ctx.fillStyle = '#d8dde2';
      ctx.fillRect(o.x + 10, top + 8, o.w - 20, 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OVEN', o.x + o.w / 2, top + 26);
    } else if (o.kind === 'knife') {
      // A carving knife stuck upright in the dirt, blade catching the sun.
      const sway = Math.sin(o.x * 0.02) * 2;
      ctx.save();
      ctx.translate(o.x + o.w / 2 + sway, top);
      ctx.fillStyle = PALETTE.knife;
      ctx.beginPath();
      ctx.moveTo(-11, 118);
      ctx.lineTo(-11, 34);
      ctx.quadraticCurveTo(0, 0, 11, 34);
      ctx.lineTo(11, 118);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.knifeHandle;
      ctx.fillRect(-13, 118, 26, 32);
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.moveTo(-11, 40);
      ctx.lineTo(0, 12);
      ctx.lineTo(11, 40);
      ctx.lineTo(0, 34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (o.kind === 'fence') {
      // A low farm fence: jump it, don't trip on it.
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(o.x, top + 12, o.w, 10);
      ctx.fillRect(o.x, top + 38, o.w, 10);
      ctx.fillRect(o.x + 8, top, 12, o.h);
      ctx.fillRect(o.x + o.w - 20, top, 12, o.h);
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.moveTo(o.x + 8, top);
      ctx.lineTo(o.x + 14, top - 10);
      ctx.lineTo(o.x + 20, top);
      ctx.closePath();
      ctx.fill();
    } else {
      // Haystack: soft-looking, still trips a turkey at full sprint.
      ctx.fillStyle = PALETTE.straw;
      ctx.beginPath();
      ctx.moveTo(o.x, GAME.groundY);
      ctx.quadraticCurveTo(o.x + o.w / 2, top - 26, o.x + o.w, GAME.groundY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b98f3a';
      ctx.lineWidth = 3;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(o.x + (o.w * i) / 4, GAME.groundY - 6);
        ctx.quadraticCurveTo(o.x + (o.w * i) / 4, top + 22, o.x + o.w / 2 + (i - 2) * 8, top + 4);
        ctx.stroke();
      }
    }
  }

  drawCorn(ctx, c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.sin(c.x * 0.01) * 0.2);
    ctx.fillStyle = PALETTE.corn;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a52a';
    for (let row = -1; row <= 1; row++) {
      ctx.beginPath();
      ctx.ellipse(0, row * 12, 12, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5d8a3a';
    ctx.beginPath();
    ctx.ellipse(-12, 14, 8, 14, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawWorld(ctx, time) {
    this.drawBackground(ctx, time);
    for (const c of this.corns) this.drawCorn(ctx, c);
    for (const o of this.obstacles) this.drawObstacle(ctx, o);
  }
}

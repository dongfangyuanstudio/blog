// Render: the title and end screens, plus the vignette and letterbox
// dressing that makes a plain canvas read as a finished game. The
// in-play scene itself is drawn by world.js, player.js and farmer.js.
import { GAME, PALETTE, COPY } from './config.js';

export function drawTitleScreen(ctx, player, farmer, world, time) {
  world.drawBackground(ctx, time);
  // Big friendly turkey and farmer silhouettes facing off on the title:
  // the farmer storms in from the left, the turkey waits at the right.
  const savedX = player.x;
  player.x = 920;
  player.draw(ctx);
  player.x = savedX;
  farmer.draw(ctx, GAME.groundY);

  // Title block: warm panel, big name, tagline, controls.
  const cx = GAME.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(46, 26, 77, 0.62)';
  roundRect(ctx, cx - 460, 78, 920, 300, 26);
  ctx.fill();

  ctx.fillStyle = PALETTE.title;
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('TURKEY DASH', cx, 168);
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('Thanksgiving Escape', cx, 216);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '24px Georgia, serif';
  ctx.fillText(COPY.tagline, cx, 268);

  // Blinking start prompt.
  if (Math.floor(time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(COPY.startHint, cx, 330);
  }

  ctx.fillStyle = 'rgba(255, 233, 176, 0.85)';
  ctx.font = '19px sans-serif';
  ctx.fillText(COPY.controls, cx, 362);

  // Footer strip: what the run is about, in one line.
  ctx.fillStyle = 'rgba(46, 26, 77, 0.55)';
  ctx.fillRect(0, GAME.height - 44, GAME.width, 44);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '18px sans-serif';
  ctx.fillText(
    'Outrun the farmer • Dodge the oven and the carving knife • Eat corn to stay ahead • 3000 m to freedom',
    cx,
    GAME.height - 16,
  );
}

export function drawEndScreen(ctx, result, score, distance, best, time) {
  const cx = GAME.width / 2;
  // Dim the scene behind the panel.
  ctx.fillStyle = 'rgba(20, 10, 30, 0.55)';
  ctx.fillRect(0, 0, GAME.width, GAME.height);

  const caught = result === 'caught';
  ctx.fillStyle = 'rgba(46, 26, 77, 0.8)';
  roundRect(ctx, cx - 420, 130, 840, 420, 26);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = caught ? PALETTE.danger : '#7ddb6a';
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText(caught ? COPY.caughtTitle : COPY.escapedTitle, cx, 232);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '26px Georgia, serif';
  ctx.fillText(caught ? COPY.caughtSub : COPY.escapedSub, cx, 288);

  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE  ${score}      DISTANCE  ${Math.floor(distance)} m`, cx, 352);

  ctx.font = '22px sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`Best score this session: ${best}`, cx, 396);

  // Blinking restart hint, driven by game time so screenshots stay fixed.
  if (Math.floor((time || 0) * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(COPY.restartHint, cx, 470);
  }

  // Restart button, drawn as a real clickable rect.
  ctx.fillStyle = '#e8722a';
  roundRect(ctx, cx - 130, 500, 260, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('RUN AGAIN', cx, 537);
}

export function restartButtonRect() {
  return { x: GAME.width / 2 - 130, y: 500, w: 260, h: 56 };
}

// Soft dark corners so the bright sunset never blows out the HUD.
export function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(
    GAME.width / 2,
    GAME.height / 2,
    GAME.height * 0.45,
    GAME.width / 2,
    GAME.height / 2,
    GAME.height * 0.85,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(20, 8, 20, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, GAME.width, GAME.height);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

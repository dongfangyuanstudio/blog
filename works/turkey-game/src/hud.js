// HUD: score, distance, lives and the farmer chase bar, drawn as a
// translucent top bar so the scene stays visible underneath it.
import { GAME, PALETTE, COPY } from './config.js';
import { roundRect } from './render.js';

export function drawHud(ctx, state) {
  const { width } = GAME;
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 16, 14, width - 32, 64, 14);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(COPY.scoreLabel, 36, 36);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(state.score), 36, 66);

  // Distance: metres run so far, and a thin progress line to freedom.
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(COPY.distanceLabel, 250, 36);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.floor(state.distance)} / ${GAME.totalDistance} m`, 250, 66);
  ctx.fillStyle = 'rgba(255, 233, 176, 0.35)';
  ctx.fillRect(250, 72, 210, 4);
  ctx.fillStyle = '#7ddb6a';
  ctx.fillRect(250, 72, 210 * Math.min(1, state.distance / GAME.totalDistance), 4);

  // Lives: three little turkey hearts; a lost life is a hollow outline.
  // Hearts sit left of the chase bar so a glance reads the whole state.
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(COPY.livesLabel, 560, 36);
  for (let i = 0; i < GAME.maxLives; i++) {
    const hx = 560 + i * 36;
    const hy = 56;
    ctx.fillStyle = i < state.lives ? '#ff5a4d' : 'rgba(255, 255, 255, 0.25)';
    drawHeart(ctx, hx, hy, 12);
  }

  // Farmer chase bar: how far behind the farmer is. Red zone = danger.
  const barX = 760;
  const barW = width - barX - 36;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(COPY.chaseLabel, barX, 36);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRect(ctx, barX, 44, barW, 20, 10);
  ctx.fill();
  const gapRatio = Math.max(0, Math.min(1, state.farmerGap / 260));
  const fillW = barW * gapRatio;
  ctx.fillStyle = gapRatio < 0.27 ? '#ff4d3d' : gapRatio < 0.5 ? '#ffb347' : '#7ddb6a';
  if (fillW > 4) {
    roundRect(ctx, barX, 44, fillW, 20, 10);
    ctx.fill();
  }
  // Turkey marker at the safe end, farmer marker at the danger end.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('TURKEY', barX + barW - 4, 58);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('FARMER', barX + 6, 58);
  ctx.textAlign = 'left';

  // Flash banner when the turkey is hurt or the farmer is about to grab it.
  if (state.flashText) {
    ctx.textAlign = 'center';
    ctx.fillStyle = state.flashColor || '#ff4d3d';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(state.flashText, width / 2, 150);
    ctx.textAlign = 'left';
  }
}

function drawHeart(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.2, y, x - size * 0.5, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.5, y - size, x + size * 1.2, y, x, y + size * 0.9);
  ctx.fill();
}

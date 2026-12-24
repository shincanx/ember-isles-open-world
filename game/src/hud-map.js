// Heads-up display and cartography: quest card, compass, stamina, score,
// a live minimap whose terrain is painted from the same heightfield as the
// 3D world, and a full parchment map (M) with route, labels and legend.
import { heightAt, WATER_LEVEL } from './terrain.js';
import { questLine, distanceToTarget, currentTarget } from './quests.js';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = 'rgba(14,28,48,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawHud(ctx, state, width, height, interaction) {
  // Title + quest card, top left.
  panel(ctx, 16, 14, 392, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76e';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText('✦ EMBER ISLES', 32, 48);
  ctx.fillStyle = '#fff6df';
  ctx.font = '600 16.5px Georgia, serif';
  wrapText(ctx, questLine(state), 32, 74, 360, 20);
  const lit = state.beacons.filter((b) => b.lit).length;
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = '#ffd76e';
  const dist = distanceToTarget(state);
  ctx.fillText(
    state.won ? 'Free roam — the isles are yours' : `◆ route ${dist} m   🔥 beacons ${lit}/5   ◆ shards ${state.shardsCollected}/24`,
    32, 118,
  );
  // Score + clock, under the quest card.
  panel(ctx, 16, 142, 392, 44, 12);
  ctx.fillStyle = '#fff6df';
  ctx.font = '600 15.5px Georgia, serif';
  const mins = Math.floor(state.elapsed / 60);
  const secs = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
  const phase = state.dayT < 0.3 ? '☀ afternoon' : state.dayT < 0.62 ? '🌇 golden dusk' : '🌙 night';
  ctx.fillText(`Score ${state.score}    ⏱ ${mins}:${secs}    ${phase}    ${state.inBoat ? '⛵ sailing' : '🥾 on foot'}`, 32, 170);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(32, 176, 150, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#7fe0c3';
  ctx.beginPath();
  ctx.roundRect(32, 176, 150 * state.stamina, 6, 3);
  ctx.fill();

  drawCompass(ctx, state, width);
  drawMinimap(ctx, state, width);

  // Interaction prompt, centre low.
  if (interaction.label) {
    ctx.font = '700 19px Georgia, serif';
    const w = ctx.measureText(interaction.label).width;
    panel(ctx, width / 2 - w / 2 - 18, height - 118, w + 36, 42, 21);
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(interaction.label, width / 2, height - 91);
  }
  // Toast line above the controls.
  if (state.toast && state.time < state.toastUntil) {
    ctx.font = '600 17.5px Georgia, serif';
    const w = Math.min(width - 80, ctx.measureText(state.toast).width);
    panel(ctx, width / 2 - w / 2 - 18, height - 168, w + 36, 40, 20);
    ctx.fillStyle = '#fff6df';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, width / 2, height - 142);
  }
  // Controls bar.
  panel(ctx, width / 2 - 430, height - 52, 860, 38, 19);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '600 15.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · mouse drag look · wheel zoom · Shift sprint · Space jump · E interact / board boat · M map', width / 2, height - 28);

  if (state.won) drawWinBanner(ctx, state, width, height);
  if (state.showMap) drawFullMap(ctx, state, width, height);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      yy += lineHeight;
      line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawCompass(ctx, state, width) {
  const cx = width / 2;
  panel(ctx, cx - 190, 14, 380, 40, 20);
  const points = [
    { label: 'N', angle: Math.PI }, { label: 'NE', angle: Math.PI * 0.75 },
    { label: 'E', angle: Math.PI / 2 }, { label: 'SE', angle: Math.PI * 0.25 },
    { label: 'S', angle: 0 }, { label: 'SW', angle: -Math.PI * 0.25 },
    { label: 'W', angle: -Math.PI / 2 }, { label: 'NW', angle: -Math.PI * 0.75 },
  ];
  ctx.textAlign = 'center';
  for (const point of points) {
    let rel = point.angle - state.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.15) continue;
    const x = cx + rel * 150;
    ctx.fillStyle = point.label === 'N' ? '#ff9a6e' : '#fff6df';
    ctx.font = point.label.length === 1 ? '700 19px Georgia, serif' : '600 14px Georgia, serif';
    ctx.fillText(point.label, x, 41);
  }
  // Target diamond rides the compass.
  const target = currentTarget(state);
  if (target) {
    const bearing = Math.atan2(target.x - state.player.x, target.z - state.player.z);
    let rel = bearing - state.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const x = cx + Math.max(-172, Math.min(172, rel * 150));
    ctx.fillStyle = '#ffd76e';
    ctx.font = '17px Georgia, serif';
    ctx.fillText('◆', x, 41);
  }
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath();
  ctx.moveTo(cx - 6, 16);
  ctx.lineTo(cx + 6, 16);
  ctx.lineTo(cx, 25);
  ctx.closePath();
  ctx.fill();
}

let minimapCache = null;
function paintMinimapBase(size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const cell = 3;
  for (let py = 0; py < size; py += cell) {
    for (let px = 0; px < size; px += cell) {
      const wx = (px / size - 0.5) * 540;
      const wz = (py / size - 0.5) * 540;
      const h = heightAt(wx, wz);
      g.fillStyle = h < WATER_LEVEL ? '#2b7fae'
        : h < 0.6 ? '#eed9a4' : h < 13 ? '#6fbf73' : h < 23 ? '#3f8f5f' : h < 32 ? '#8b93a1' : '#f4f7fb';
      g.fillRect(px, py, cell, cell);
    }
  }
  return off;
}

export function drawMinimap(ctx, state, width) {
  const size = 208;
  const x0 = width - size - 16;
  const y0 = 14;
  if (!minimapCache) minimapCache = paintMinimapBase(size);
  panel(ctx, x0 - 6, y0 - 6, size + 12, size + 34, 16);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, 12);
  ctx.clip();
  ctx.drawImage(minimapCache, x0, y0);
  const toMap = (wx, wz) => [x0 + (wx / 540 + 0.5) * size, y0 + (wz / 540 + 0.5) * size];
  // Dotted route to the current beacon.
  const target = currentTarget(state);
  if (target) {
    const [px, py] = toMap(state.player.x, state.player.z);
    const [tx, ty] = toMap(target.x, target.z);
    ctx.strokeStyle = 'rgba(255,215,110,0.95)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo((px + tx) / 2 + 14, (py + ty) / 2 - 10, tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const beacon of state.beacons) {
    const [bx, by] = toMap(beacon.x, beacon.z);
    ctx.fillStyle = beacon.lit ? '#ffb347' : '#5d6675';
    ctx.strokeStyle = '#fff6df';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff6df';
    ctx.font = '10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(beacon.lit ? '🔥' : '◆', bx, by + 3.5);
  }
  for (const mark of state.landmarks) {
    const [mx, my] = toMap(mark.x, mark.z);
    ctx.fillStyle = 'rgba(255,246,223,0.9)';
    ctx.beginPath();
    ctx.arc(mx, my, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Boat + player arrow.
  const [boatX, boatY] = toMap(state.boat.x, state.boat.z);
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⛵', boatX, boatY + 5);
  const [px, py] = toMap(state.player.x, state.player.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.sin(state.yaw), -Math.cos(state.yaw)));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c75146';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffd76e';
  ctx.font = '700 14.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER ISLES · M for map', x0 + size / 2, y0 + size + 22);
}

export function drawFullMap(ctx, state, width, height) {
  ctx.fillStyle = 'rgba(10,20,38,0.66)';
  ctx.fillRect(0, 0, width, height);
  const size = Math.min(height - 120, 640);
  const x0 = width / 2 - size / 2 - 130;
  const y0 = height / 2 - size / 2;
  panel(ctx, x0 - 14, y0 - 44, size + 300, size + 62, 18);
  ctx.fillStyle = '#ffd76e';
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🗺  Map of the Ember Isles', x0, y0 - 12);
  if (!minimapCache) minimapCache = paintMinimapBase(208);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, 14);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(minimapCache, x0, y0, size, size);
  const toMap = (wx, wz) => [x0 + (wx / 540 + 0.5) * size, y0 + (wz / 540 + 0.5) * size];
  const target = currentTarget(state);
  if (target) {
    const [px, py] = toMap(state.player.x, state.player.z);
    const [tx, ty] = toMap(target.x, target.z);
    ctx.strokeStyle = '#ffd76e';
    ctx.lineWidth = 4;
    ctx.setLineDash([3, 11]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo((px + tx) / 2 + 40, (py + ty) / 2 - 26, tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.textAlign = 'left';
  for (const mark of state.landmarks) {
    const [mx, my] = toMap(mark.x, mark.z);
    ctx.fillStyle = '#fff6df';
    ctx.font = '600 15.5px Georgia, serif';
    ctx.shadowColor = 'rgba(10,20,40,0.9)';
    ctx.shadowBlur = 5;
    ctx.fillText(`${mark.icon} ${mark.name}`, mx + 8, my + 5);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(mx, my, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const beacon of state.beacons) {
    const [bx, by] = toMap(beacon.x, beacon.z);
    ctx.fillStyle = beacon.lit ? '#ffb347' : '#39445a';
    ctx.strokeStyle = '#fff6df';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(beacon.lit ? '🔥' : '◆', bx, by + 5);
    ctx.textAlign = 'left';
  }
  const [px, py] = toMap(state.player.x, state.player.z);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c75146';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff6df';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('YOU', px + 12, py + 5);
  ctx.restore();
  // Legend column.
  const lx = x0 + size + 26;
  ctx.fillStyle = '#ffd76e';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('Legend', lx, y0 + 26);
  ctx.fillStyle = '#fff6df';
  ctx.font = '600 15.5px Georgia, serif';
  const lit = state.beacons.filter((b) => b.lit).length;
  const lines = [
    '🔥 beacon lit', '◆ beacon cold', '┄ your route', '⛵ Mara’s skiff',
    '', `Beacons ${lit}/5`, `Shards ${state.shardsCollected}/24`,
    `Places found ${state.discovered.size}/8`, '',
    'Sail east for', 'Coral Cove —', 'no road crosses', 'the lagoon.', '',
    'M closes the map',
  ];
  lines.forEach((line, i) => ctx.fillText(line, lx, y0 + 58 + i * 25));
}

export function drawWinBanner(ctx, state, width, height) {
  const w = 620;
  panel(ctx, width / 2 - w / 2, height * 0.2, w, 150, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76e';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText('✦ THE ISLES ARE LIT ✦', width / 2, height * 0.2 + 58);
  ctx.fillStyle = '#fff6df';
  ctx.font = '600 19px Georgia, serif';
  const mins = Math.floor(state.winTime / 60);
  const secs = String(Math.floor(state.winTime % 60)).padStart(2, '0');
  ctx.fillText(`All five beacons burn · time ${mins}:${secs} · shards ${state.shardsCollected}/24 · score ${state.score}`, width / 2, height * 0.2 + 94);
  ctx.font = '600 16px Georgia, serif';
  ctx.fillText('Keep exploring, or press R to relight the isles again', width / 2, height * 0.2 + 122);
}

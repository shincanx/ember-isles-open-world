// Software 3D renderer on a 2D canvas: painter-sorted heightfield terrain,
// billboard trees and houses, a hooded lantern-keeper with a flowing scarf,
// a sail skiff, beacons with real flames, and a sky that turns through dusk.
// No engine, no assets — every pixel is drawn from the heightfield and code.
import { heightAt, terrainColor, fogBlend, WATER_LEVEL } from './terrain.js';

export function makeCamera(state, width, height) {
  const p = state.player;
  const dist = state.cameraDist;
  const camX = p.x - Math.sin(state.yaw) * dist;
  const camZ = p.z - Math.cos(state.yaw) * dist;
  const groundY = Math.max(heightAt(camX, camZ), WATER_LEVEL);
  const camY = Math.max(p.y + 7.5, groundY + 4.2);
  return {
    x: camX, z: camZ, y: camY, yaw: state.yaw,
    f: height * 0.92, cx: width / 2, cy: height * 0.46,
    width, height, view: 205,
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.x;
  const dz = z - cam.z;
  const fwdX = Math.sin(cam.yaw);
  const fwdZ = Math.cos(cam.yaw);
  const depth = dx * fwdX + dz * fwdZ;
  const side = dx * fwdZ - dz * fwdX;
  if (depth < 1.2) return null;
  return {
    x: cam.cx + (side / depth) * cam.f,
    y: cam.cy - ((y - cam.y) / depth) * cam.f,
    depth,
    scale: cam.f / depth,
  };
}

function skyPalette(t) {
  // t: 0 noon -> 0.5 golden dusk -> 1 deep blue night
  const stops = [
    { top: [86, 165, 235], mid: [168, 216, 248], low: [255, 243, 214], sun: [255, 244, 190] },
    { top: [74, 96, 180], mid: [240, 150, 110], low: [255, 196, 130], sun: [255, 170, 80] },
    { top: [16, 24, 64], mid: [44, 58, 110], low: [96, 90, 140], sun: [240, 240, 255] },
  ];
  const seg = t < 0.5 ? 0 : 1;
  const local = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  const a = stops[seg];
  const b = stops[seg + 1];
  const mixc = (u, v) => u.map((c, i) => Math.round(c + (v[i] - c) * local));
  return { top: mixc(a.top, b.top), mid: mixc(a.mid, b.mid), low: mixc(a.low, b.low), sun: mixc(a.sun, b.sun) };
}

const css = (c, alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;

export function drawSky(ctx, cam, state) {
  const pal = skyPalette(state.dayT);
  const grad = ctx.createLinearGradient(0, 0, 0, cam.height * 0.72);
  grad.addColorStop(0, css(pal.top));
  grad.addColorStop(0.55, css(pal.mid));
  grad.addColorStop(1, css(pal.low));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cam.width, cam.height);
  // Sun (or moon) rides across as the day turns.
  const sunAngle = state.yaw + 2.4 - state.dayT * 1.6;
  const sunX = cam.cx + Math.sin(sunAngle) * cam.width * 0.62;
  const sunY = cam.height * (0.16 + state.dayT * 0.3);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, css(pal.sun, 0.95));
  glow.addColorStop(0.18, css(pal.sun, 0.55));
  glow.addColorStop(1, css(pal.sun, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = css(pal.sun);
  ctx.beginPath();
  ctx.arc(sunX, sunY, state.dayT > 0.8 ? 20 : 30, 0, Math.PI * 2);
  ctx.fill();
  // Stars fade in at night; clouds drift always.
  if (state.dayT > 0.55) {
    ctx.fillStyle = `rgba(255,255,255,${(state.dayT - 0.55) * 1.8})`;
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3 + Math.sin(cam.yaw) * 40) % cam.width + cam.width) % cam.width;
      const sy = (i * 97.7) % (cam.height * 0.42);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 9; i++) {
    const drift = (state.time * (2.2 + i * 0.35) + i * 260 - cam.yaw * 220) % (cam.width + 420);
    const cxp = drift - 210;
    const cyp = 42 + (i % 4) * 44 + Math.sin(state.time * 0.2 + i) * 4;
    const s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cxp, cyp, 62 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cxp + 38 * s, cyp + 5 * s, 44 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cxp - 40 * s, cyp + 6 * s, 40 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds wheel over the harbour.
  ctx.strokeStyle = 'rgba(40,50,80,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = ((state.time * 26 + i * 190) % (cam.width + 200)) - 100;
    const by = 90 + Math.sin(state.time * 0.9 + i * 1.7) * 26 + i * 9;
    const flap = Math.sin(state.time * 9 + i * 2.2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx, by - 4, bx + 1, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  return pal;
}

export function drawSea(ctx, cam, state, pal) {
  // The sea fills everything below the horizon first; terrain paints over it.
  const horizon = project(cam, cam.x + Math.sin(cam.yaw) * 400, WATER_LEVEL, cam.z + Math.cos(cam.yaw) * 400);
  const hy = horizon ? horizon.y : cam.cy;
  const grad = ctx.createLinearGradient(0, hy - 6, 0, cam.height);
  const dusk = state.dayT;
  grad.addColorStop(0, dusk > 0.6 ? '#2c4a7c' : '#7fd4e8');
  grad.addColorStop(0.25, dusk > 0.6 ? '#1d3a66' : '#3aa7c9');
  grad.addColorStop(1, dusk > 0.6 ? '#12294d' : '#1d7fa8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, Math.max(0, hy - 4), cam.width, cam.height);
  // Sun glitter path on the water.
  ctx.fillStyle = css(pal.sun, 0.35);
  for (let i = 0; i < 46; i++) {
    const yy = hy + 8 + i * ((cam.height - hy) / 46);
    const wob = Math.sin(state.time * 2.4 + i * 1.9) * (10 + i * 1.4);
    const w = 14 + i * 3.4;
    ctx.fillRect(cam.cx + wob * 2.2 - w / 2, yy, w, 2.2);
  }
}

export function drawTerrain(ctx, cam, state) {
  const step = 9;
  const quads = [];
  const cx0 = Math.round(cam.x / step) * step;
  const cz0 = Math.round(cam.z / step) * step;
  for (let gx = -cam.view; gx < cam.view; gx += step) {
    for (let gz = -cam.view; gz < cam.view; gz += step) {
      const x = cx0 + gx;
      const z = cz0 + gz;
      const dx = x - cam.x;
      const dz = z - cam.z;
      const depth = dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw);
      if (depth < -step || depth > cam.view) continue;
      if (Math.hypot(dx, dz) > cam.view + step) continue;
      quads.push({ x, z, depth });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const corners = [
      [q.x, q.z], [q.x + step, q.z], [q.x + step, q.z + step], [q.x, q.z + step],
    ];
    const pts = [];
    let hSum = 0;
    let ok = true;
    for (const [x, z] of corners) {
      const h = heightAt(x, z);
      hSum += h;
      const p = project(cam, x, Math.max(h, WATER_LEVEL - 0.4), z);
      if (!p) { ok = false; break; }
      pts.push(p);
    }
    if (!ok) continue;
    const hAvg = hSum / 4;
    if (hAvg < WATER_LEVEL - 1.6) continue; // deep floor stays sea-coloured
    const slope = Math.abs(heightAt(q.x + step, q.z) - heightAt(q.x, q.z)) / step
      + Math.abs(heightAt(q.x, q.z + step) - heightAt(q.x, q.z)) / step;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = terrainColor(q.x + step / 2, q.z + step / 2, hAvg, slope);
    ctx.fill();
    const fog = fogBlend(q.depth, cam.view);
    if (fog > 0.02) {
      ctx.fillStyle = `rgba(190,216,240,${fog * (1 - state.dayT * 0.55)})`;
      ctx.fill();
    }
    // Foam lace where land meets water.
    if (hAvg > -0.7 && hAvg < 0.45) {
      ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(state.time * 2 + q.x * 0.2 + q.z * 0.17) * 0.25})`;
      ctx.lineWidth = Math.max(1, pts[0].scale * 0.14);
      ctx.stroke();
    }
  }
}

function shadow(ctx, p, radius) {
  ctx.fillStyle = 'rgba(20,40,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, radius, radius * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTree(ctx, cam, tree, state) {
  const base = project(cam, tree.x, tree.h, tree.z);
  if (!base || base.depth > cam.view || base.depth < 8) return;
  const s = base.scale * tree.size;
  if (s < 0.4) return;
  shadow(ctx, base, 1.5 * s);
  const sway = Math.sin(state.time * 1.3 + tree.x * 0.4 + tree.z * 0.3) * 0.14 * s;
  ctx.fillStyle = '#6d4c33';
  ctx.fillRect(base.x - 0.16 * s, base.y - 1.7 * s, 0.32 * s, 1.7 * s);
  if (tree.pine) {
    const greens = ['#1f6f4a', '#27855a', '#2f9e68'];
    for (let layer = 0; layer < 3; layer++) {
      const w = (2.5 - layer * 0.62) * s;
      const yBase = base.y - (1.4 + layer * 1.25) * s;
      ctx.fillStyle = greens[layer];
      ctx.beginPath();
      ctx.moveTo(base.x - w / 2 + sway * layer, yBase);
      ctx.lineTo(base.x + w / 2 + sway * layer, yBase);
      ctx.lineTo(base.x + sway * (layer + 1), yBase - 1.9 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const warm = tree.hue > 0.78;
    const blobs = warm ? ['#e8873a', '#f2a541', '#d96f32'] : ['#3d9d63', '#55b877', '#2f8a54'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = blobs[i];
      ctx.beginPath();
      ctx.arc(base.x + (i - 1) * 0.95 * s + sway, base.y - (2.7 + (i === 1 ? 0.7 : 0)) * s, 1.25 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRock(ctx, cam, rock) {
  const base = project(cam, rock.x, rock.h, rock.z);
  if (!base || base.depth > cam.view) return;
  const s = base.scale * rock.size;
  if (s < 0.35) return;
  shadow(ctx, base, 1.3 * s);
  ctx.fillStyle = rock.h > 24 ? '#aeb6c4' : '#8b93a1';
  ctx.beginPath();
  ctx.moveTo(base.x - 1.3 * s, base.y);
  ctx.lineTo(base.x - 0.5 * s, base.y - 1.25 * s);
  ctx.lineTo(base.x + 0.45 * s, base.y - 1.5 * s);
  ctx.lineTo(base.x + 1.3 * s, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(base.x - 0.5 * s, base.y - 1.25 * s);
  ctx.lineTo(base.x + 0.45 * s, base.y - 1.5 * s);
  ctx.lineTo(base.x + 0.1 * s, base.y - 0.7 * s);
  ctx.closePath();
  ctx.fill();
}

export function drawHouse(ctx, cam, house, state) {
  const base = project(cam, house.x, house.h, house.z);
  if (!base || base.depth > cam.view) return;
  const s = base.scale * house.size;
  if (s < 0.5) return;
  shadow(ctx, base, 3.4 * s);
  ctx.fillStyle = house.wall;
  ctx.fillRect(base.x - 2.6 * s, base.y - 2.9 * s, 5.2 * s, 2.9 * s);
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(base.x - 3.2 * s, base.y - 2.9 * s);
  ctx.lineTo(base.x + 3.2 * s, base.y - 2.9 * s);
  ctx.lineTo(base.x, base.y - 5.1 * s);
  ctx.closePath();
  ctx.fill();
  // Windows glow as dusk falls — the village feels lived in.
  const lit = state.dayT > 0.3;
  ctx.fillStyle = lit ? '#ffd97a' : '#9fd8ef';
  ctx.fillRect(base.x - 1.8 * s, base.y - 2.2 * s, 1.0 * s, 1.1 * s);
  ctx.fillRect(base.x + 0.9 * s, base.y - 2.2 * s, 1.0 * s, 1.1 * s);
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(base.x - 0.45 * s, base.y - 1.9 * s, 0.9 * s, 1.9 * s);
  if (lit) {
    const glow = ctx.createRadialGradient(base.x, base.y - 1.8 * s, 2, base.x, base.y - 1.8 * s, 4.5 * s);
    glow.addColorStop(0, 'rgba(255,200,90,0.35)');
    glow.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(base.x - 4.5 * s, base.y - 6.3 * s, 9 * s, 9 * s);
  }
}

export function drawWindmill(ctx, cam, state) {
  const x = 104;
  const z = -30;
  const h = heightAt(x, z);
  const base = project(cam, x, h, z);
  if (!base || base.depth > cam.view) return;
  const s = base.scale;
  shadow(ctx, base, 3 * s);
  ctx.fillStyle = '#f3ead8';
  ctx.beginPath();
  ctx.moveTo(base.x - 2.2 * s, base.y);
  ctx.lineTo(base.x - 1.3 * s, base.y - 8.5 * s);
  ctx.lineTo(base.x + 1.3 * s, base.y - 8.5 * s);
  ctx.lineTo(base.x + 2.2 * s, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c75146';
  ctx.beginPath();
  ctx.moveTo(base.x - 1.9 * s, base.y - 8.5 * s);
  ctx.lineTo(base.x + 1.9 * s, base.y - 8.5 * s);
  ctx.lineTo(base.x, base.y - 10.6 * s);
  ctx.closePath();
  ctx.fill();
  const litCount = state.beacons.filter((b) => b.lit).length;
  const spin = state.time * (0.15 + litCount * 0.35);
  ctx.strokeStyle = '#8a6a48';
  ctx.lineWidth = Math.max(1.5, 0.28 * s);
  for (let i = 0; i < 4; i++) {
    const a = spin + (i * Math.PI) / 2;
    const tipX = base.x + Math.cos(a) * 5.4 * s;
    const tipY = base.y - 8.2 * s + Math.sin(a) * 5.4 * s;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - 8.2 * s);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,250,235,0.92)';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + Math.cos(a + 1.2) * 1.7 * s, tipY + Math.sin(a + 1.2) * 1.7 * s);
    ctx.lineTo(base.x + Math.cos(a) * 3.4 * s, base.y - 8.2 * s + Math.sin(a) * 3.4 * s);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawBeaconTower(ctx, cam, beacon, state) {
  const h = heightAt(beacon.x, beacon.z);
  const base = project(cam, beacon.x, h, beacon.z);
  if (!base || base.depth > cam.view + 60) return;
  const s = base.scale;
  shadow(ctx, base, 2.6 * s);
  // Tapered stone tower with a brazier crown.
  ctx.fillStyle = '#9aa3b2';
  ctx.beginPath();
  ctx.moveTo(base.x - 1.9 * s, base.y);
  ctx.lineTo(base.x - 1.05 * s, base.y - 10.5 * s);
  ctx.lineTo(base.x + 1.05 * s, base.y - 10.5 * s);
  ctx.lineTo(base.x + 1.9 * s, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(base.x - 1.55 * s, base.y - 7.5 * s, 0.5 * s, 7.5 * s);
  ctx.fillStyle = '#5d6675';
  ctx.fillRect(base.x - 1.6 * s, base.y - 11.3 * s, 3.2 * s, 0.9 * s);
  const topY = base.y - 11.3 * s;
  if (beacon.lit) {
    const flicker = 1 + Math.sin(state.time * 11 + beacon.x) * 0.16;
    const glow = ctx.createRadialGradient(base.x, topY - 1.6 * s, 2, base.x, topY - 1.6 * s, 9 * s);
    glow.addColorStop(0, 'rgba(255,190,80,0.75)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(base.x - 9 * s, topY - 10.6 * s, 18 * s, 18 * s);
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(base.x - 1.15 * s, topY);
    ctx.quadraticCurveTo(base.x, topY - 4.4 * s * flicker, base.x + 1.15 * s, topY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(base.x - 0.6 * s, topY);
    ctx.quadraticCurveTo(base.x, topY - 2.8 * s * flicker, base.x + 0.6 * s, topY);
    ctx.closePath();
    ctx.fill();
    // A pillar of light so a lit beacon reads across the whole island.
    const beam = ctx.createLinearGradient(0, topY - 46 * s, 0, topY);
    beam.addColorStop(0, 'rgba(255,200,100,0)');
    beam.addColorStop(1, 'rgba(255,200,100,0.34)');
    ctx.fillStyle = beam;
    ctx.fillRect(base.x - 0.55 * s, topY - 46 * s, 1.1 * s, 46 * s);
  } else {
    // Cold beacon: a pulsing marker ring invites the climb.
    const pulse = 0.6 + Math.sin(state.time * 2.6) * 0.4;
    ctx.strokeStyle = `rgba(255,210,110,${pulse})`;
    ctx.lineWidth = Math.max(1.5, 0.22 * s);
    ctx.beginPath();
    ctx.ellipse(base.x, base.y - 0.3 * s, (3.4 + pulse) * s, (1.1 + pulse * 0.35) * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd76e';
    ctx.font = `bold ${Math.max(13, 2.6 * s)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('◆', base.x, topY - 2.2 * s + Math.sin(state.time * 2.6) * 0.5 * s);
  }
}

export function drawShard(ctx, cam, shard, state) {
  if (shard.taken) return;
  const bob = Math.sin(state.time * 2.2 + shard.id * 1.3) * 0.5;
  const p = project(cam, shard.x, shard.h + 2.1 + bob, shard.z);
  if (!p || p.depth > 150) return;
  const s = p.scale;
  const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 2.6 * s);
  glow.addColorStop(0, 'rgba(255,170,70,0.8)');
  glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - 2.6 * s, p.y - 2.6 * s, 5.2 * s, 5.2 * s);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 1.15 * s);
  ctx.lineTo(p.x + 0.62 * s, p.y);
  ctx.lineTo(p.x, p.y + 1.15 * s);
  ctx.lineTo(p.x - 0.62 * s, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 1.15 * s);
  ctx.lineTo(p.x + 0.62 * s, p.y);
  ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fill();
}

export function drawRouteDots(ctx, cam, state, target) {
  if (!target || target.lit) return;
  const p = state.player;
  for (let i = 1; i <= 26; i++) {
    const t = i / 26;
    const bend = Math.sin(t * Math.PI) * 14;
    const x = p.x + (target.x - p.x) * t + bend * Math.cos(state.yaw);
    const z = p.z + (target.z - p.z) * t - bend * Math.sin(state.yaw);
    const y = Math.max(heightAt(x, z), WATER_LEVEL) + 0.7 + Math.sin(state.time * 3 - i * 0.7) * 0.22;
    const pt = project(cam, x, y, z);
    if (!pt || pt.depth > 170) continue;
    ctx.fillStyle = `rgba(255,216,120,${0.92 - t * 0.45})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(2, pt.scale * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCharacter(ctx, cam, state) {
  const p = state.player;
  const ground = project(cam, p.x, Math.max(p.y - p.jumpY, WATER_LEVEL), p.z);
  const body = project(cam, p.x, p.y, p.z);
  if (!body) return;
  const s = body.scale;
  if (ground) shadow(ctx, ground, 1.15 * s);
  const run = Math.min(1, Math.abs(p.speed) / 14);
  const stride = Math.sin(state.time * (6 + run * 7)) * run;
  const bob = Math.abs(Math.sin(state.time * (6 + run * 7))) * 0.16 * s * run;
  const baseY = body.y - bob;
  // Legs and boots.
  ctx.strokeStyle = '#3d4a6b';
  ctx.lineWidth = Math.max(2, 0.34 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(body.x - 0.22 * s, baseY - 1.15 * s);
  ctx.lineTo(body.x - 0.22 * s + stride * 0.55 * s, baseY);
  ctx.moveTo(body.x + 0.22 * s, baseY - 1.15 * s);
  ctx.lineTo(body.x + 0.22 * s - stride * 0.55 * s, baseY);
  ctx.stroke();
  // Teal cloak, the lantern-keeper's uniform.
  ctx.fillStyle = '#177e89';
  ctx.beginPath();
  ctx.moveTo(body.x - 0.78 * s, baseY - 0.95 * s);
  ctx.quadraticCurveTo(body.x - 0.62 * s, baseY - 2.75 * s, body.x, baseY - 2.95 * s);
  ctx.quadraticCurveTo(body.x + 0.62 * s, baseY - 2.75 * s, body.x + 0.78 * s, baseY - 0.95 * s);
  ctx.quadraticCurveTo(body.x, baseY - 0.62 * s, body.x - 0.78 * s, baseY - 0.95 * s);
  ctx.fill();
  ctx.fillStyle = '#0f5f68';
  ctx.fillRect(body.x - 0.5 * s, baseY - 1.85 * s, 1.0 * s, 0.22 * s);
  // Arms swing opposite the legs.
  ctx.strokeStyle = '#146b75';
  ctx.lineWidth = Math.max(2, 0.3 * s);
  ctx.beginPath();
  ctx.moveTo(body.x - 0.55 * s, baseY - 2.55 * s);
  ctx.lineTo(body.x - 0.85 * s - stride * 0.4 * s, baseY - 1.55 * s);
  ctx.moveTo(body.x + 0.55 * s, baseY - 2.55 * s);
  ctx.lineTo(body.x + 0.9 * s + stride * 0.4 * s, baseY - 1.7 * s);
  ctx.stroke();
  // Head, hood and the famous orange scarf streaming behind.
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(body.x, baseY - 3.35 * s, 0.52 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#177e89';
  ctx.beginPath();
  ctx.arc(body.x, baseY - 3.5 * s, 0.6 * s, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(body.x + 0.55 * s, baseY - 3.05 * s);
  ctx.lineTo(body.x - 0.55 * s, baseY - 3.05 * s);
  ctx.closePath();
  ctx.fill();
  const scarfWave = Math.sin(state.time * 7) * 0.3 * s;
  ctx.fillStyle = '#f26430';
  ctx.beginPath();
  ctx.moveTo(body.x - 0.5 * s, baseY - 2.95 * s);
  ctx.quadraticCurveTo(body.x - 1.7 * s, baseY - 2.8 * s + scarfWave, body.x - 2.3 * s, baseY - 2.15 * s + scarfWave * 1.6);
  ctx.quadraticCurveTo(body.x - 1.5 * s, baseY - 2.35 * s, body.x - 0.45 * s, baseY - 2.55 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(body.x - 0.55 * s, baseY - 3.05 * s, 1.1 * s, 0.34 * s);
  // The lantern itself, swinging in the right hand.
  const lx = body.x + 0.95 * s + stride * 0.4 * s;
  const ly = baseY - 1.35 * s;
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 3.2 * s);
  glow.addColorStop(0, 'rgba(255,205,100,0.85)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 3.2 * s, ly - 3.2 * s, 6.4 * s, 6.4 * s);
  ctx.fillStyle = '#ffd76e';
  ctx.fillRect(lx - 0.24 * s, ly - 0.34 * s, 0.48 * s, 0.68 * s);
  ctx.strokeStyle = '#5d4326';
  ctx.lineWidth = Math.max(1, 0.1 * s);
  ctx.strokeRect(lx - 0.24 * s, ly - 0.34 * s, 0.48 * s, 0.68 * s);
}

export function drawBoat(ctx, cam, state) {
  const b = state.boat;
  const p = project(cam, b.x, WATER_LEVEL + 0.25 + Math.sin(state.time * 1.8) * 0.14, b.z);
  if (!p || p.depth > cam.view) return;
  const s = p.scale;
  shadow(ctx, p, 3.4 * s);
  // Wake foam when sailing.
  if (state.inBoat && Math.abs(state.player.speed) > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1.5, 0.18 * s);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + i * 0.5 * s, (2.6 + i * 1.5) * s, (0.7 + i * 0.4) * s, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  // Hull, mast and a cream sail with an ember sun.
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(p.x - 3.3 * s, p.y - 0.9 * s);
  ctx.lineTo(p.x + 3.3 * s, p.y - 0.9 * s);
  ctx.lineTo(p.x + 2.3 * s, p.y + 0.35 * s);
  ctx.lineTo(p.x - 2.3 * s, p.y + 0.35 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9713f';
  ctx.fillRect(p.x - 3.3 * s, p.y - 1.25 * s, 6.6 * s, 0.4 * s);
  ctx.strokeStyle = '#6d4c33';
  ctx.lineWidth = Math.max(2, 0.24 * s);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 0.9 * s);
  ctx.lineTo(p.x, p.y - 8.6 * s);
  ctx.stroke();
  const billow = Math.sin(state.time * 2.1) * 0.35 * s;
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.moveTo(p.x + 0.18 * s, p.y - 8.4 * s);
  ctx.quadraticCurveTo(p.x + 3.6 * s + billow, p.y - 5.2 * s, p.x + 0.18 * s, p.y - 1.7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f26430';
  ctx.beginPath();
  ctx.arc(p.x + 1.35 * s + billow * 0.5, p.y - 5.1 * s, 0.85 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7e8c8';
  ctx.beginPath();
  ctx.moveTo(p.x - 0.18 * s, p.y - 7.6 * s);
  ctx.quadraticCurveTo(p.x - 2.5 * s - billow, p.y - 4.8 * s, p.x - 0.18 * s, p.y - 1.7 * s);
  ctx.closePath();
  ctx.fill();
}

export function drawVillager(ctx, cam, villager, state) {
  const h = heightAt(villager.x, villager.z);
  const p = project(cam, villager.x, h, villager.z);
  if (!p || p.depth > 120) return;
  const s = p.scale;
  shadow(ctx, p, 0.95 * s);
  const bob = Math.sin(state.time * 2 + villager.x) * 0.07 * s;
  ctx.fillStyle = villager.color;
  ctx.beginPath();
  ctx.moveTo(p.x - 0.62 * s, p.y - bob);
  ctx.quadraticCurveTo(p.x, p.y - 2.9 * s - bob, p.x + 0.62 * s, p.y - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 3.05 * s - bob, 0.46 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4326';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 3.38 * s - bob, 0.72 * s, 0.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p.depth < 62) {
    ctx.font = `600 ${Math.max(11, 0.95 * s)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,30,50,0.55)';
    const w = ctx.measureText(villager.name).width;
    ctx.fillRect(p.x - w / 2 - 6, p.y - 4.55 * s - bob, w + 12, Math.max(16, 1.25 * s));
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(villager.name, p.x, p.y - 4.55 * s - bob + Math.max(12, 0.95 * s));
  }
}

export function drawAnimal(ctx, cam, animal, state) {
  const wander = state.time * 0.11 + animal.phase;
  const x = animal.x + Math.cos(wander) * animal.range * 0.55;
  const z = animal.z + Math.sin(wander * 1.3) * animal.range * 0.4;
  const h = heightAt(x, z);
  if (h < 0.4) return;
  const p = project(cam, x, h, z);
  if (!p || p.depth > 140) return;
  const s = p.scale * (animal.kind === 'fox' ? 0.72 : 1);
  shadow(ctx, p, 1.25 * s);
  const coat = animal.kind === 'deer' ? '#b07a45' : animal.kind === 'goat' ? '#e8e2d4' : '#e07b39';
  const graze = Math.sin(state.time * 0.8 + animal.phase * 3) > 0.35;
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 1.35 * s, 1.25 * s, 0.72 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = coat;
  ctx.lineWidth = Math.max(1.5, 0.22 * s);
  for (const off of [-0.8, -0.45, 0.55, 0.9]) {
    ctx.beginPath();
    ctx.moveTo(p.x + off * s, p.y - 0.95 * s);
    ctx.lineTo(p.x + off * s, p.y);
    ctx.stroke();
  }
  const headY = graze ? p.y - 1.15 * s : p.y - 2.15 * s;
  ctx.beginPath();
  ctx.moveTo(p.x + 1.0 * s, p.y - 1.6 * s);
  ctx.lineTo(p.x + 1.55 * s, headY);
  ctx.stroke();
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(p.x + 1.8 * s, headY, 0.42 * s, 0.3 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
  if (animal.kind === 'deer') {
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = Math.max(1, 0.13 * s);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(p.x + 1.7 * s, headY - 0.25 * s);
      ctx.lineTo(p.x + (1.7 + dir * 0.35) * s, headY - 1.05 * s);
      ctx.moveTo(p.x + (1.7 + dir * 0.2) * s, headY - 0.65 * s);
      ctx.lineTo(p.x + (1.7 + dir * 0.62) * s, headY - 0.9 * s);
      ctx.stroke();
    }
  }
  if (animal.kind === 'fox') {
    ctx.fillStyle = '#f4f0e6';
    ctx.beginPath();
    ctx.ellipse(p.x - 1.65 * s, p.y - 1.5 * s, 0.75 * s, 0.34 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLandmarkLabels(ctx, cam, landmarks, state) {
  ctx.textAlign = 'center';
  for (const mark of landmarks) {
    const dist = Math.hypot(mark.x - state.player.x, mark.z - state.player.z);
    if (dist > 175 || dist < 16) continue;
    const h = Math.max(heightAt(mark.x, mark.z), 1) + 15;
    const p = project(cam, mark.x, h, mark.z);
    if (!p) continue;
    const label = `${mark.icon} ${mark.name}`;
    ctx.font = '600 15px Georgia, serif';
    const w = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(18,32,54,0.52)';
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2 - 9, p.y - 13, w + 18, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#fff6df';
    ctx.fillText(label, p.x, p.y + 5);
  }
}

export function drawFireworks(ctx, cam, state) {
  if (!state.won) return;
  for (let burst = 0; burst < 5; burst++) {
    const cycle = (state.time * 0.45 + burst * 0.23) % 1;
    const bx = cam.width * (0.18 + burst * 0.16);
    const by = cam.height * (0.2 + (burst % 3) * 0.09);
    const radius = cycle * 130;
    const alpha = 1 - cycle;
    const colors = ['#ffd76e', '#f26430', '#7fe0c3', '#f49ac1', '#9fd8ef'];
    ctx.fillStyle = colors[burst];
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + burst;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * radius, by + Math.sin(a) * radius * 0.82 + cycle * cycle * 46, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

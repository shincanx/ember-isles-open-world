// Ember Isles — a small complete open world in the browser.
// You are the lantern-keeper of Port Lumen. Five beacons have gone cold
// across one island and two islets; cross it on foot and by sail skiff,
// follow the dotted route or wander, gather ember shards, talk to the
// islanders, and bring the light back before deep night. Screenshot
// staging lives behind ?shot= so the maker's pictures are real frames.
import { heightAt, WATER_LEVEL } from './terrain.js';
import {
  LANDMARKS, BEACONS, VILLAGERS, buildScatter, buildShards, buildHouses, buildAnimals,
} from './world-data.js';
import {
  makeCamera, drawSky, drawSea, drawTerrain, drawTree, drawRock, drawHouse,
  drawWindmill, drawBeaconTower, drawShard, drawRouteDots, drawCharacter,
  drawBoat, drawVillager, drawAnimal, drawLandmarkLabels, drawFireworks,
} from './render3d.js';
import { attachControls, updatePlayer } from './player-controls.js';
import {
  currentTarget, nearestInteraction, performInteraction,
  collectNearbyShards, discoverLandmarks,
} from './quests.js';
import { drawHud } from './hud-map.js';
import { createAudio } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback')?.remove();
const audio = createAudio();

function freshState() {
  const scatter = buildScatter();
  return {
    time: 0,
    elapsed: 0,
    dayT: 0.22,
    yaw: Math.PI + 0.32,
    cameraDist: 21,
    keys: new Set(),
    player: { x: 2, z: 158, y: heightAt(2, 158), vx: 0, vz: 0, vy: 0, jumpY: 0, speed: 0 },
    boat: { x: 16, z: 193 },
    inBoat: false,
    stamina: 1,
    score: 0,
    shardsCollected: 0,
    distanceTravelled: 0,
    beacons: BEACONS.map((b) => ({ ...b })),
    shards: buildShards(),
    landmarks: LANDMARKS,
    villagers: VILLAGERS,
    trees: scatter.trees,
    rocks: scatter.rocks,
    flowers: scatter.flowers,
    houses: buildHouses(),
    animals: buildAnimals(),
    discovered: new Set(),
    showMap: false,
    toast: '🏮 The beacons are cold. Light the Lumen Beacon above the village.',
    toastUntil: 7,
    interactQueued: false,
    resetQueued: false,
    won: false,
    winTime: 0,
    audioStarted: false,
  };
}

let state = freshState();
attachControls(state, canvas);
window.addEventListener('keydown', () => audio.wake(), { once: true });
window.addEventListener('pointerdown', () => audio.wake(), { once: true });

// Maker's screenshot staging: real gameplay states, posed for the camera.
function stageShot(name) {
  if (name === 'cover') {
    state.player.x = -4; state.player.z = 162;
    state.yaw = Math.PI - 0.38;
    state.cameraDist = 23;
    state.dayT = 0.34;
    state.shardsCollected = 3;
    state.score = 420;
    state.toast = '🏮 Light the five beacons — on foot, by skiff, any route you like.';
    state.toastUntil = 999;
  } else if (name === 'map') {
    state.player.x = -46; state.player.z = 66;
    state.yaw = Math.PI + 0.2;
    state.beacons[0].lit = true;
    state.shardsCollected = 7;
    state.score = 1180;
    state.dayT = 0.3;
    state.showMap = true;
    state.discovered = new Set(['Port Lumen', 'Pinewatch Forest']);
  } else if (name === 'boat') {
    state.inBoat = true;
    state.player.x = 154; state.player.z = 86;
    state.boat.x = 154; state.boat.z = 86;
    state.yaw = Math.atan2(190 - 154, 58 - 86);
    state.cameraDist = 24;
    state.dayT = 0.52;
    state.beacons[0].lit = true;
    state.beacons[1].lit = true;
    state.beacons[2].lit = true;
    state.beacons[3].lit = true;
    state.shardsCollected = 16;
    state.score = 3420;
    state.toast = '⛵ Sailing the lagoon to Coral Cove — the last cold beacon.';
    state.toastUntil = 999;
  } else if (name === 'peak') {
    state.player.x = -40; state.player.z = -92;
    state.yaw = Math.atan2(-62 + 40, -132 + 92);
    state.cameraDist = 24;
    state.dayT = 0.6;
    state.toast = '🔥 The Ember Peak Beacon burns above a sea of cloud.';
    state.toastUntil = 999;
    state.beacons.forEach((b) => { b.lit = true; });
    state.won = true;
    state.winTime = 754;
    state.elapsed = 754;
    state.shardsCollected = 19;
    state.score = 5910;
  }
  state.player.y = Math.max(heightAt(state.player.x, state.player.z), WATER_LEVEL + 1.1);
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

function resize() {
  // One logical stage, scaled to the window: the HUD composition the maker
  // framed is the composition every player (and screenshot) gets.
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
}
window.addEventListener('resize', resize);
resize();

function drawFlowers(cam) {
  const colors = ['#ff8fab', '#ffd76e', '#ffffff', '#c39bd3'];
  for (const flower of state.flowers) {
    const dx = flower.x - cam.x;
    const dz = flower.z - cam.z;
    const depth = dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw);
    if (depth < 2 || depth > 95) continue;
    const side = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw);
    const sx = cam.cx + (side / depth) * cam.f;
    const sy = cam.cy - ((flower.h + 0.5 - cam.y) / depth) * cam.f;
    ctx.fillStyle = colors[Math.floor(flower.seed * 4) % 4];
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1.4, cam.f / depth * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  const width = canvas.width;
  const height = canvas.height;
  const cam = makeCamera(state, width, height);
  const pal = drawSky(ctx, cam, state);
  drawSea(ctx, cam, state, pal);
  drawTerrain(ctx, cam, state);
  drawFlowers(cam);
  drawRouteDots(ctx, cam, state, currentTarget(state));

  // Everything standing in the world, painted far to near.
  const drawables = [];
  const add = (x, z, draw) => {
    const dx = x - cam.x;
    const dz = z - cam.z;
    const depth = dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw);
    if (depth > -4 && depth < cam.view + 70) drawables.push({ depth, draw });
  };
  for (const tree of state.trees) add(tree.x, tree.z, () => drawTree(ctx, cam, tree, state));
  for (const rock of state.rocks) add(rock.x, rock.z, () => drawRock(ctx, cam, rock));
  for (const house of state.houses) add(house.x, house.z, () => drawHouse(ctx, cam, house, state));
  add(104, -30, () => drawWindmill(ctx, cam, state));
  for (const beacon of state.beacons) add(beacon.x, beacon.z, () => drawBeaconTower(ctx, cam, beacon, state));
  for (const shard of state.shards) add(shard.x, shard.z, () => drawShard(ctx, cam, shard, state));
  for (const villager of state.villagers) add(villager.x, villager.z, () => drawVillager(ctx, cam, villager, state));
  for (const animal of state.animals) add(animal.x, animal.z, () => drawAnimal(ctx, cam, animal, state));
  add(state.boat.x, state.boat.z, () => drawBoat(ctx, cam, state));
  add(state.player.x, state.player.z, () => drawCharacter(ctx, cam, state));
  drawables.sort((a, b) => b.depth - a.depth);
  for (const item of drawables) item.draw();

  drawLandmarkLabels(ctx, cam, state.landmarks, state);
  drawFireworks(ctx, cam, state);
  drawHud(ctx, state, width, height, nearestInteraction(state));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.resetQueued) {
    const keys = state.keys;
    state = freshState();
    state.keys = keys;
    attachControls(state, canvas);
  }
  state.time += dt;
  if (!state.won && !shot) {
    state.elapsed += dt;
    state.dayT = Math.min(0.92, 0.22 + state.elapsed / 1500);
  }
  if (!shot) updatePlayer(state, dt);
  else {
    state.player.speed = state.inBoat ? 16 : 0;
    state.player.y = state.inBoat
      ? WATER_LEVEL + 1.15
      : Math.max(heightAt(state.player.x, state.player.z), WATER_LEVEL);
    if (state.inBoat) { state.boat.x = state.player.x; state.boat.z = state.player.z; }
  }
  if (state.interactQueued) {
    state.interactQueued = false;
    performInteraction(state, audio);
  }
  collectNearbyShards(state, audio);
  discoverLandmarks(state, audio);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for playtest scripts; harmless in the browser.
window.__emberIsles = { get state() { return state; } };

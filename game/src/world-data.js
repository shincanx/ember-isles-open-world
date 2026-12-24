// The named places of the Ember Isles and everything that stands in them:
// five cold beacons to relight, villages, forests, shards, villagers, animals.
// Positions are hand-placed so a route across the island tells a story:
// harbour -> pine forest -> windmill hill -> ember peak -> coral cove by boat.
import { heightAt, hashNoise } from './terrain.js';

export const LANDMARKS = [
  { name: 'Port Lumen', x: 2, z: 146, icon: '⚓', note: 'the harbour village' },
  { name: 'Pinewatch Forest', x: -104, z: 34, icon: '🌲', note: 'tall pines, old paths' },
  { name: 'Windmill Hill', x: 108, z: -38, icon: '✿', note: 'the mill turns for no one' },
  { name: 'Ember Peak', x: -62, z: -128, icon: '▲', note: 'snow above the clouds' },
  { name: 'Coral Cove', x: 188, z: 62, icon: '✦', note: 'an islet across the lagoon' },
  { name: 'Gull Rock', x: -192, z: -46, icon: '🪶', note: 'gulls, and something glinting' },
  { name: 'Sunken Arch', x: 138, z: 128, icon: '∩', note: 'a drowned doorway' },
  { name: 'Crystal Hollow', x: -38, z: -58, icon: '◆', note: 'the ground hums here' },
];

export const BEACONS = [
  { id: 'lumen', name: 'Lumen Beacon', x: 26, z: 126, landmark: 'Port Lumen', lit: false },
  { id: 'pine', name: 'Pinewatch Beacon', x: -104, z: 30, landmark: 'Pinewatch Forest', lit: false },
  { id: 'mill', name: 'Windmill Beacon', x: 112, z: -44, landmark: 'Windmill Hill', lit: false },
  { id: 'peak', name: 'Ember Peak Beacon', x: -62, z: -132, landmark: 'Ember Peak', lit: false },
  { id: 'coral', name: 'Coral Cove Beacon', x: 190, z: 58, landmark: 'Coral Cove', lit: false },
];

export const VILLAGERS = [
  { name: 'Mara the ferryman', x: 14, z: 158, color: '#e4572e', line: 'My skiff is yours, lantern-keeper. E to board, sail the lagoon east.' },
  { name: 'Old Tam', x: -8, z: 140, color: '#2e86ab', line: 'Five beacons, one dusk. Follow the dotted route, or wander — both work.' },
  { name: 'Pip', x: -96, z: 44, color: '#f2b134', line: 'Shards glow where the paths bend. Sprint with Shift, jump with Space!' },
  { name: 'Sister Wren', x: 100, z: -30, color: '#7d5ba6', line: 'The mill stopped the night the beacons went cold. Light them all.' },
  { name: 'The Gull Keeper', x: -188, z: -40, color: '#eeeeee', line: 'You sailed all this way? Take the shard on the rock. Mind the gulls.' },
];

export const QUEST_TEXT = [
  'Relight the Lumen Beacon above Port Lumen',
  'Cross the island to the Pinewatch Beacon',
  'Climb Windmill Hill and light its beacon',
  'Summit Ember Peak — light the highest beacon',
  'Sail east across the lagoon to Coral Cove',
  'All five beacons burn. The isles are lit!',
];

// Seeded scatter: identical forests every load, no assets to download.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildScatter() {
  const rand = seededRandom(20261224);
  const trees = [];
  const rocks = [];
  const flowers = [];
  let guard = 0;
  while (trees.length < 340 && guard++ < 6000) {
    const x = (rand() * 2 - 1) * 235;
    const z = (rand() * 2 - 1) * 235;
    const h = heightAt(x, z);
    if (h < 1.1 || h > 19) continue;
    if (Math.hypot(x - 2, z - 146) < 34) continue;          // keep the village clear
    if (BEACONS.some((b) => Math.hypot(x - b.x, z - b.z) < 13)) continue;
    const pineBias = Math.exp(-((x + 104) ** 2 + (z - 34) ** 2) / (70 * 70));
    trees.push({ x, z, h, size: 0.8 + rand() * 0.9, pine: rand() < 0.35 + pineBias * 0.6, hue: rand() });
  }
  guard = 0;
  while (rocks.length < 110 && guard++ < 3000) {
    const x = (rand() * 2 - 1) * 240;
    const z = (rand() * 2 - 1) * 240;
    const h = heightAt(x, z);
    if (h < -0.4 || h > 34) continue;
    rocks.push({ x, z, h, size: 0.5 + rand() * 1.6, seed: rand() });
  }
  guard = 0;
  while (flowers.length < 260 && guard++ < 3000) {
    const x = (rand() * 2 - 1) * 210;
    const z = (rand() * 2 - 1) * 210;
    const h = heightAt(x, z);
    if (h < 0.8 || h > 13) continue;
    flowers.push({ x, z, h, seed: rand() });
  }
  return { trees, rocks, flowers };
}

export function buildShards() {
  const spots = [
    [10, 132], [-30, 108], [-66, 76], [-96, 48], [-118, 12], [-84, -22],
    [-52, -52], [-60, -96], [-70, -118], [-20, -84], [28, -66], [76, -52],
    [104, -24], [128, 8], [118, 52], [140, 96], [138, 126], [84, 118],
    [44, 142], [-190, -38], [196, 70], [182, 48], [-140, -70], [150, -148],
  ];
  return spots.map(([x, z], i) => ({ id: i, x, z, h: Math.max(heightAt(x, z), 0.4), taken: false }));
}

export function buildHouses() {
  const village = [
    [-16, 138, 0.4], [-4, 152, -0.3], [10, 138, 0.9], [18, 150, 0.2],
    [-14, 156, 1.2], [4, 132, -0.8], [-22, 148, 0.1], [24, 140, -0.5],
  ];
  return village.map(([x, z, rot], i) => ({
    x, z, rot, h: heightAt(x, z),
    wall: ['#f6e3c5', '#f9dcc4', '#e8f0d8', '#fde8e0'][i % 4],
    roof: ['#c75146', '#a85751', '#7d5ba6', '#2e86ab'][i % 4],
    size: 0.9 + hashNoise(x, z) * 0.5,
  }));
}

export function buildAnimals() {
  return [
    { kind: 'deer', x: -70, z: 60, phase: 0.0, range: 26 },
    { kind: 'deer', x: 60, z: 30, phase: 2.1, range: 30 },
    { kind: 'goat', x: -48, z: -104, phase: 4.0, range: 18 },
    { kind: 'goat', x: 96, z: -60, phase: 1.2, range: 20 },
    { kind: 'fox', x: -20, z: 20, phase: 3.3, range: 34 },
  ];
}

// Ember Isles terrain: one analytic heightfield shapes the whole open world,
// so the 3D view, the minimap, the full map and the physics all agree exactly.
// A broad main island, a high northern peak, two offshore islets that need the
// boat, a sheltered southern harbour and a coral cove on the eastern shore.

export const WATER_LEVEL = 0;
export const WORLD_RADIUS = 260;

const PEAKS = [
  { x: -62, z: -128, height: 38, spread: 62 },   // Ember Peak, the tall north
  { x: 108, z: -38, height: 19, spread: 58 },    // Windmill Hill
  { x: -104, z: 34, height: 15, spread: 66 },    // Pinewatch rise
  { x: 62, z: 96, height: 11, spread: 70 },      // south-eastern downs
  { x: 188, z: 62, height: 15, spread: 34 },     // Coral Cove islet (boat only)
  { x: -192, z: -46, height: 17, spread: 36 },   // Gull Rock islet (boat only)
  { x: 150, z: -150, height: 12, spread: 40 },   // nameless north-east skerry
];

function gaussianPeak(x, z, peak) {
  const dx = x - peak.x;
  const dz = z - peak.z;
  return peak.height * Math.exp(-(dx * dx + dz * dz) / (peak.spread * peak.spread));
}

export function heightAt(x, z) {
  const radial = Math.hypot(x * 0.92, z) / 232;
  let h = 27 * Math.exp(-radial * radial * 2.15) - 6.5;
  h += 2.6 * Math.sin(x * 0.021 + 1.7) * Math.cos(z * 0.017 - 0.6);
  h += 1.5 * Math.sin((x + z) * 0.045);
  h += 0.7 * Math.sin(x * 0.11) * Math.sin(z * 0.09);
  for (const peak of PEAKS) h += gaussianPeak(x, z, peak);
  // Flatten the harbour shelf so Port Lumen sits on gentle ground.
  const harbour = Math.exp(-((x - 2) ** 2 + (z - 146) ** 2) / (46 * 46));
  h = h * (1 - harbour * 0.72) + 3.4 * harbour * 0.72;
  // A shallow lagoon bites into the eastern shore near Coral Cove.
  const lagoon = Math.exp(-((x - 152) ** 2 + (z - 74) ** 2) / (36 * 36));
  h -= lagoon * 11.5;
  return h;
}

export function isWalkable(x, z) {
  return heightAt(x, z) > -0.55 && Math.hypot(x, z) < WORLD_RADIUS;
}

export function isSailable(x, z) {
  return heightAt(x, z) < 1.15 && Math.hypot(x, z) < WORLD_RADIUS + 30;
}

// Deterministic hash noise: the same meadow freckles on every visit.
export function hashNoise(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function terrainColor(x, z, h, slope) {
  const freckle = hashNoise(Math.round(x / 9), Math.round(z / 9)) * 0.16 - 0.08;
  let c;
  if (h < 0.35) c = [238, 214, 158];                    // warm sand
  else if (h < 2.2) c = mix([238, 214, 158], [126, 196, 106], (h - 0.35) / 1.85);
  else if (h < 14) c = mix([126, 196, 106], [74, 158, 92], (h - 2.2) / 11.8);
  else if (h < 23) c = mix([74, 158, 92], [52, 116, 86], (h - 14) / 9);
  else if (h < 32) c = mix([52, 116, 86], [122, 116, 118], (h - 23) / 9);
  else c = mix([122, 116, 118], [246, 248, 252], Math.min(1, (h - 32) / 8));
  // Coral shallows tint the lagoon floor pink-orange under the water.
  const coral = Math.exp(-((x - 168) ** 2 + (z - 62) ** 2) / (42 * 42));
  if (h < 1.4) c = mix(c, [244, 150, 128], coral * 0.55);
  const shade = 1 - Math.min(0.42, slope * 0.55) + freckle;
  return `rgb(${Math.round(c[0] * shade)},${Math.round(c[1] * shade)},${Math.round(c[2] * shade)})`;
}

export function fogBlend(depth, viewDistance) {
  return Math.min(0.82, Math.max(0, (depth - viewDistance * 0.45) / (viewDistance * 0.75)));
}

// Movement with weight: acceleration, slope resistance, sprint stamina,
// jumping, swimming-depth blocking on foot and a sail skiff that crosses
// the lagoon. Keyboard drives, mouse drag orbits, wheel zooms the camera.
import { heightAt, isWalkable, isSailable, WATER_LEVEL } from './terrain.js';

export function attachControls(state, canvas) {
  const keys = state.keys;
  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if (event.code === 'KeyM') state.showMap = !state.showMap;
    if (event.code === 'KeyE') state.interactQueued = true;
    if (event.code === 'KeyR' && state.won) state.resetQueued = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    state.audioStarted = true;
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    state.yaw -= (event.clientX - lastX) * 0.0052;
    state.cameraDist = clamp(state.cameraDist + (event.clientY - lastY) * 0.05, 13, 34);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    state.cameraDist = clamp(state.cameraDist + Math.sign(event.deltaY) * 2.2, 13, 34);
  }, { passive: false });
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function inputVector(state) {
  const keys = state.keys;
  let forward = 0;
  let strafe = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) forward += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
  if (keys.has('KeyQ')) state.yaw += 0.028;
  if (keys.has('KeyE') && state.turnWithE) state.yaw -= 0.028;
  const len = Math.hypot(forward, strafe) || 1;
  return { forward: forward / len, strafe: strafe / len, active: forward !== 0 || strafe !== 0 };
}

export function updatePlayer(state, dt) {
  const p = state.player;
  const input = inputVector(state);
  const sprinting = (state.keys.has('ShiftLeft') || state.keys.has('ShiftRight')) && state.stamina > 0.02;
  const topSpeed = state.inBoat ? 30 : sprinting ? 21 : 12.5;
  if (sprinting && input.active && !state.inBoat) state.stamina = clamp(state.stamina - dt * 0.24, 0, 1);
  else state.stamina = clamp(state.stamina + dt * 0.16, 0, 1);

  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);
  const rightX = fwdZ;
  const rightZ = -fwdX;
  let wishX = fwdX * input.forward + rightX * input.strafe;
  let wishZ = fwdZ * input.forward + rightZ * input.strafe;
  // Climbing a steep face slows you; descending feels like a gift.
  if (!state.inBoat && input.active) {
    const ahead = heightAt(p.x + wishX * 3, p.z + wishZ * 3);
    const slope = ahead - heightAt(p.x, p.z);
    const factor = clamp(1 - slope * 0.16, 0.42, 1.22);
    wishX *= factor;
    wishZ *= factor;
  }
  const accel = state.inBoat ? 1.5 : 7.5;
  p.vx += (wishX * topSpeed - p.vx) * Math.min(1, accel * dt);
  p.vz += (wishZ * topSpeed - p.vz) * Math.min(1, accel * dt);
  p.speed = Math.hypot(p.vx, p.vz);

  const nextX = p.x + p.vx * dt;
  const nextZ = p.z + p.vz * dt;
  const canStand = state.inBoat ? isSailable(nextX, nextZ) : isWalkable(nextX, nextZ);
  if (canStand) {
    p.x = nextX;
    p.z = nextZ;
  } else {
    // Slide along the shoreline instead of sticking to it.
    if (state.inBoat ? isSailable(nextX, p.z) : isWalkable(nextX, p.z)) p.x = nextX;
    else if (state.inBoat ? isSailable(p.x, nextZ) : isWalkable(p.x, nextZ)) p.z = nextZ;
    p.vx *= 0.55;
    p.vz *= 0.55;
    if (state.inBoat && p.speed > 9) state.toast = 'The hull scrapes the shallows — steer for deeper water.';
  }

  if (state.inBoat) {
    state.boat.x = p.x;
    state.boat.z = p.z;
    p.y = WATER_LEVEL + 1.15;
    p.jumpY = 0;
  } else {
    const ground = Math.max(heightAt(p.x, p.z), WATER_LEVEL - 0.3);
    if (state.keys.has('Space') && p.jumpY <= 0.01) p.vy = 10.5;
    p.vy -= 30 * dt;
    p.jumpY = Math.max(0, p.jumpY + p.vy * dt);
    if (p.jumpY === 0) p.vy = 0;
    p.y = ground + p.jumpY;
  }
  state.distanceTravelled += p.speed * dt;
}

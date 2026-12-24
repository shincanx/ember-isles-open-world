// The task that pulls you across the world: five cold beacons, twenty-four
// ember shards, villagers who know things, and a skiff for the water between.
// Any beacon may be lit in any order — the route is a suggestion, not a rail.
import { QUEST_TEXT } from './world-data.js';
import { heightAt } from './terrain.js';

export function currentTarget(state) {
  return state.beacons.find((b) => !b.lit) || null;
}

export function questLine(state) {
  const lit = state.beacons.filter((b) => b.lit).length;
  if (state.won) return QUEST_TEXT[5];
  const target = currentTarget(state);
  const index = state.beacons.indexOf(target);
  return QUEST_TEXT[index] || `Relight the beacons (${lit}/5)`;
}

export function distanceToTarget(state) {
  const target = currentTarget(state);
  if (!target) return 0;
  return Math.round(Math.hypot(target.x - state.player.x, target.z - state.player.z));
}

export function nearestInteraction(state) {
  const p = state.player;
  for (const beacon of state.beacons) {
    if (!beacon.lit && Math.hypot(beacon.x - p.x, beacon.z - p.z) < 11 && !state.inBoat) {
      return { kind: 'beacon', beacon, label: `E — Light the ${beacon.name}` };
    }
  }
  const boatDist = Math.hypot(state.boat.x - p.x, state.boat.z - p.z);
  if (state.inBoat) {
    if (heightAt(p.x, p.z) > -1.4) return { kind: 'disembark', label: 'E — Step ashore' };
    return { kind: 'none', label: 'Sail to a shore to step off the skiff' };
  }
  if (boatDist < 13) return { kind: 'board', label: "E — Board Mara's skiff" };
  for (const villager of state.villagers) {
    if (Math.hypot(villager.x - p.x, villager.z - p.z) < 10) {
      return { kind: 'talk', villager, label: `E — Talk to ${villager.name}` };
    }
  }
  return { kind: 'none', label: '' };
}

export function performInteraction(state, audio) {
  const action = nearestInteraction(state);
  if (action.kind === 'beacon') {
    action.beacon.lit = true;
    state.score += 500;
    const lit = state.beacons.filter((b) => b.lit).length;
    state.toast = `🔥 ${action.beacon.name} roars back to life! (${lit}/5)`;
    state.toastUntil = state.time + 4.5;
    audio.beaconChime(lit);
    if (lit === state.beacons.length) {
      state.won = true;
      state.winTime = state.elapsed;
      state.score += Math.max(0, 3000 - Math.floor(state.elapsed) * 4) + state.shardsCollected * 40;
      state.toast = '✦ All five beacons burn — the Ember Isles are lit! Press R to play again.';
      state.toastUntil = state.time + 9;
      audio.fanfare();
    }
  } else if (action.kind === 'board') {
    state.inBoat = true;
    state.player.x = state.boat.x;
    state.player.z = state.boat.z;
    state.toast = '⛵ You push off. WASD sails, mouse steers the camera, E steps ashore.';
    state.toastUntil = state.time + 4;
    audio.splash();
  } else if (action.kind === 'disembark') {
    state.inBoat = false;
    state.toast = 'You step ashore, lantern swinging.';
    state.toastUntil = state.time + 2.6;
    audio.splash();
  } else if (action.kind === 'talk') {
    state.toast = `${action.villager.name}: “${action.villager.line}”`;
    state.toastUntil = state.time + 6;
    audio.blip();
  }
}

export function collectNearbyShards(state, audio) {
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const dist = Math.hypot(shard.x - state.player.x, shard.z - state.player.z);
    if (dist < 4.2) {
      shard.taken = true;
      state.shardsCollected += 1;
      state.score += 60;
      state.stamina = Math.min(1, state.stamina + 0.35);
      state.toast = `◆ Ember shard ${state.shardsCollected}/24 — it hums with stored daylight.`;
      state.toastUntil = state.time + 2.8;
      audio.shardChime(state.shardsCollected);
    }
  }
}

export function discoverLandmarks(state, audio) {
  for (const mark of state.landmarks) {
    if (state.discovered.has(mark.name)) continue;
    if (Math.hypot(mark.x - state.player.x, mark.z - state.player.z) < 30) {
      state.discovered.add(mark.name);
      if (state.time > 1) {
        state.toast = `${mark.icon} Discovered ${mark.name} — ${mark.note}.`;
        state.toastUntil = state.time + 3.6;
        state.score += 120;
        audio.discoverChime();
      }
    }
  }
}

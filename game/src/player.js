// player.js — movement, gathering, eating, breathing, vitals.
// The player is a large hooded survivor; vitals are the survival loop.

import { lavaDistance, nearestNode, nodeYield } from './world.js';
import { isNight, isDusk } from './daynight.js';

export function createPlayer(x, y) {
  return {
    x, y, facing: 1, moving: false, sprinting: false, walkPhase: 0,
    hp: 100, maxHp: 100,
    hunger: 100, breath: 100, heat: 100,
    pack: { obsidian: 0, sulfur: 0, wood: 0, fiber: 0, fruit: 0, charcoal: 0, stone: 0 },
    spear: false, mask: false, torch: false, beaconFuel: false,
    shelterBuilt: false,
  };
}

export function movePlayer(state, dt, input) {
  const p = state.player;
  let dx = 0, dy = 0;
  if (input.keys['KeyW'] || input.keys['ArrowUp']) dy -= 1;
  if (input.keys['KeyS'] || input.keys['ArrowDown']) dy += 1;
  if (input.keys['KeyA'] || input.keys['ArrowLeft']) dx -= 1;
  if (input.keys['KeyD'] || input.keys['ArrowRight']) dx += 1;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (!p.moving) return;
  dx /= len; dy /= len;
  p.sprinting = !!input.keys['ShiftLeft'] || !!input.keys['ShiftRight'];
  const speed = p.sprinting ? 380 : 260;
  p.x = Math.max(40, Math.min(2560, p.x + dx * speed * dt));
  p.y = Math.max(300, Math.min(1760, p.y + dy * speed * dt));
  if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
  p.walkPhase += dt * (p.sprinting ? 11 : 7);
  // Hunger burns faster while sprinting.
  p.hunger = Math.max(0, p.hunger - dt * (p.sprinting ? 0.55 : 0.28));
}

export function gatherNearest(state) {
  const p = state.player;
  const node = nearestNode(state.world, p.x, p.y, 110);
  if (!node) { state.toast('Nothing to gather here — move closer to a node', 2); return false; }
  const gain = nodeYield(node.kind);
  node.amount -= 1;
  for (const [k, v] of Object.entries(gain)) p.pack[k] = (p.pack[k] || 0) + v;
  state.stats.gathered += 1;
  state.audio.gather();
  state.toast('Gathered ' + gainText(gain), 2);
  return true;
}

function gainText(gain) {
  return Object.entries(gain).map(([k, v]) => '+' + v + ' ' + k).join(', ');
}

export function eatEmberFruit(state) {
  const p = state.player;
  if ((p.pack.fruit || 0) <= 0) { state.toast('No ember fruit — gather from the red bushes', 2); return false; }
  p.pack.fruit -= 1;
  p.hunger = Math.min(100, p.hunger + 26);
  p.hp = Math.min(p.maxHp, p.hp + 4);
  state.audio.eat();
  state.toast('Ate ember fruit  +26 Hunger', 2);
  return true;
}

export function damagePlayer(state, amount, source) {
  const p = state.player;
  if (state.gameOver || state.won) return 0;
  p.hp = Math.max(0, p.hp - amount);
  state.audio.hurt();
  state.flashRed = 0.25;
  state.log.push(source + ' -' + amount + ' HP');
  if (p.hp <= 0) {
    state.gameOver = true;
    state.gameOverReason = source;
    state.audio.gameOver();
  }
  return amount;
}

export function healPlayer(state, amount) {
  const p = state.player;
  p.hp = Math.min(p.maxHp, p.hp + amount);
}

// Per-frame vital drains: ashfall breath, lava heat, night cold, starvation.
export function drainVitals(state, dt) {
  const p = state.player;
  if (state.gameOver || state.won) return;
  const inAshfall = state.ashfall.active && state.ashfall.intensity > 0.25;
  const sheltered = p.shelterBuilt && nearShelter(state);
  // Breath: ashfall chokes; the Ash Mask slows the drain; shelter blocks it.
  if (inAshfall && !sheltered) {
    p.breath = Math.max(0, p.breath - dt * (p.mask ? 1.6 : 7.5));
  } else {
    p.breath = Math.min(100, p.breath + dt * 9);
  }
  if (p.breath <= 0) damagePlayer(state, 9 * dt, 'Suffocated in ashfall');
  // Lava: standing close to a flow burns.
  const ld = lavaDistance(p.x, p.y, state.world.lavaFlows);
  if (ld < 90) damagePlayer(state, 8 * dt, 'Lava burn');
  // Heat: night cold bites unless near fire, beacon light or a lit torch.
  const nearWarmth = nearFire(state) || p.torch;
  if (isNight(state.dayTime) && !nearWarmth) {
    p.heat = Math.max(0, p.heat - dt * 4.5);
  } else if (nearWarmth) {
    p.heat = Math.min(100, p.heat + dt * 12);
  }
  if (p.heat <= 0) damagePlayer(state, 6 * dt, 'Froze in the night cold');
  // Hunger: empty stomach eats health.
  if (p.hunger <= 0) damagePlayer(state, 3.5 * dt, 'Starvation');
  // Slow recovery when fed, warm and breathing.
  if (p.hunger > 50 && p.heat > 50 && p.breath > 50 && p.hp > 0 && p.hp < p.maxHp) {
    healPlayer(state, 1.2 * dt);
  }
  // Dusk ashfall warning flag.
  if (isDusk(state.dayTime) && state.day >= 2 && !state.ashfall.active) {
    state.ashfallWarning = true;
  }
}

export function nearShelter(state) {
  const p = state.player; const s = state.world.shelter;
  return Math.hypot(p.x - s.x, p.y - s.y) < 190;
}

export function nearFire(state) {
  const p = state.player; const f = state.world.fire;
  return f.lit && Math.hypot(p.x - f.x, p.y - f.y) < 260;
}

export function nearBeacon(state) {
  const p = state.player; const b = state.world.beacon;
  return Math.hypot(p.x - b.x, p.y - b.y) < 220;
}

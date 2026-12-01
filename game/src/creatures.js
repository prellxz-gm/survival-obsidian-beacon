// creatures.js — Ash Wolves (day/dusk hunters) and Ember Bats (night swarm).
// Creatures are an ARRAY, always iterated as an array; attacks never throw.

import { createSeededRandom } from './world.js';
import { damagePlayer } from './player.js';

export function spawnWolfPack(state, count, nearX, nearY) {
  const rand = createSeededRandom(state.seed + state.day * 101 + state.creatures.length);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 420 + rand() * 260;
    state.creatures.push({
      kind: 'wolf', x: nearX + Math.cos(a) * r, y: nearY + Math.sin(a) * r * 0.6,
      hp: 60, maxHp: 60, speed: 300, damage: 12, attackCd: 0,
      state: 'hunt', lunge: 0, phase: rand() * Math.PI * 2,
    });
  }
}

export function spawnBatSwarm(state, count, nearX, nearY) {
  const rand = createSeededRandom(state.seed + 777 + state.creatures.length);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 300 + rand() * 220;
    state.creatures.push({
      kind: 'bat', x: nearX + Math.cos(a) * r, y: nearY + Math.sin(a) * r * 0.5,
      hp: 20, maxHp: 20, speed: 340, damage: 6, attackCd: 0,
      state: 'swarm', lunge: 0, phase: rand() * Math.PI * 2,
    });
  }
}

export function updateCreatures(state, dt) {
  const p = state.player;
  for (const c of state.creatures) {
    if (c.hp <= 0) continue;
    c.attackCd = Math.max(0, c.attackCd - dt);
    c.phase += dt * 6;
    const dx = p.x - c.x, dy = p.y - c.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Wolves charge; bats circle then dive. Neither ever retreats out of range.
    if (c.kind === 'wolf') {
      if (dist > 74) {
        c.x += (dx / dist) * c.speed * dt;
        c.y += (dy / dist) * c.speed * dt * 0.9;
        c.state = 'hunt';
      } else if (c.attackCd <= 0) {
        c.lunge = 0.28; c.attackCd = 0.9; c.state = 'bite';
        damagePlayer(state, c.damage, 'Ash Wolf bite');
        state.audio.bite();
      }
    } else {
      // Bat: orbit at ~180px, dive in when the cooldown is ready.
      const orbit = 180;
      if (dist > orbit + 40) {
        c.x += (dx / dist) * c.speed * dt;
        c.y += (dy / dist) * c.speed * dt;
      } else if (c.attackCd <= 0 && dist < 200) {
        c.lunge = 0.22; c.attackCd = 1.1; c.state = 'dive';
        damagePlayer(state, c.damage, 'Ember Bat scratch');
        state.audio.bite();
      } else {
        const tx = -dy / dist, ty = dx / dist;
        c.x += tx * c.speed * 0.55 * dt;
        c.y += ty * c.speed * 0.55 * dt;
      }
    }
    c.lunge = Math.max(0, c.lunge - dt);
    c.x = Math.max(40, Math.min(2560, c.x));
    c.y = Math.max(300, Math.min(1760, c.y));
  }
  // Remove the dead; count wolves driven off.
  const before = state.creatures.length;
  state.creatures = state.creatures.filter((c) => {
    if (c.hp > 0) return true;
    if (c.kind === 'wolf') state.stats.wolvesDrivenOff += 1;
    else state.stats.batsDrivenOff += 1;
    return false;
  });
  if (state.creatures.length < before) state.audio.kill();
}

// Click attack: spear swing hits the nearest creature in range. Never crashes:
// creatures is an array, the target may be undefined, and a miss is a miss.
export function attackNearestCreature(state) {
  const p = state.player;
  if (state.gameOver || state.won) return false;
  state.audio.swing();
  const reach = p.spear ? 190 : 120;
  let best = null; let bestD = reach;
  for (const c of state.creatures) {
    if (c.hp <= 0) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) { bestD = d; best = c; }
  }
  if (!best) { state.toast('Swing — nothing in reach', 1); return false; }
  const dmg = p.spear ? 34 : 12;
  best.hp -= dmg;
  best.lunge = 0.15;
  state.log.push('Hit ' + (best.kind === 'wolf' ? 'Ash Wolf' : 'Ember Bat') + ' -' + dmg);
  if (best.hp <= 0) state.toast((best.kind === 'wolf' ? 'Ash Wolf' : 'Ember Bat') + ' driven off!', 2);
  return true;
}

export function creatureTakesHit(creature, dmg) {
  creature.hp = Math.max(0, creature.hp - dmg);
  return creature.hp <= 0;
}

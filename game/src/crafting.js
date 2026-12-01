// crafting.js — RECIPES with real tradeoffs: every craft spends a resource
// that could have saved you another way. Keys 1-7 use/craft, C opens the menu.

export const RECIPES = [
  { id: 'mask', key: '1', name: 'Ash Mask', cost: { fiber: 4, charcoal: 2 }, desc: 'Breathe in ashfall (drain 7.5 → 1.6/s)', effect: 'mask' },
  { id: 'shelter', key: '2', name: 'Stone Shelter', cost: { stone: 4, wood: 4 }, desc: 'Blocks ashfall + night cold', effect: 'shelter' },
  { id: 'spear', key: '3', name: 'Obsidian Spear', cost: { obsidian: 3, wood: 2 }, desc: 'Attack damage 12 → 34, reach 120 → 190', effect: 'spear' },
  { id: 'torch', key: '4', name: 'Lava Torch', cost: { wood: 2, sulfur: 2 }, desc: 'Light + warmth at night, no fire needed', effect: 'torch' },
  { id: 'fuel', key: '5', name: 'Beacon Fuel', cost: { charcoal: 3, sulfur: 3 }, desc: 'THE WIN ITEM — light the beacon at dawn of Day 5', effect: 'fuel' },
  { id: 'eat', key: '6', name: 'Eat Ember Fruit', cost: { fruit: 1 }, desc: '+26 Hunger, +4 Health', effect: 'eat' },
  { id: 'fire', key: '7', name: 'Stoke Campfire', cost: { wood: 2 }, desc: 'Fire fuel +40 — warmth and light radius', effect: 'fire' },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

export function recipeByKey(key) {
  return RECIPES.find((r) => r.key === key) || null;
}

export function canCraft(state, id) {
  const r = recipeById(id);
  if (!r) return false;
  if (id === 'shelter' && state.player.shelterBuilt) return false;
  if (id === 'spear' && state.player.spear) return false;
  if (id === 'mask' && state.player.mask) return false;
  if (id === 'torch' && state.player.torch) return false;
  if (id === 'fuel' && state.player.beaconFuel) return false;
  const p = state.player.pack;
  return Object.entries(r.cost).every(([k, v]) => (p[k] || 0) >= v);
}

export function missingFor(state, id) {
  const r = recipeById(id);
  if (!r) return [];
  const p = state.player.pack;
  return Object.entries(r.cost).filter(([k, v]) => (p[k] || 0) < v).map(([k, v]) => k + ' ' + (p[k] || 0) + '/' + v);
}

export function craftItem(state, id) {
  const r = recipeById(id);
  if (!r) return false;
  if (!canCraft(state, id)) {
    state.toast('Need: ' + missingFor(state, id).join(', '), 2);
    return false;
  }
  const p = state.player;
  for (const [k, v] of Object.entries(r.cost)) p.pack[k] -= v;
  state.audio.craft();
  switch (r.effect) {
    case 'mask': p.mask = true; break;
    case 'shelter':
      p.shelterBuilt = true; state.world.shelter.built = true;
      state.stats.built += 1; break;
    case 'spear': p.spear = true; break;
    case 'torch': p.torch = true; break;
    case 'fuel': p.beaconFuel = true; break;
    case 'eat':
      p.hunger = Math.min(100, p.hunger + 26);
      p.hp = Math.min(p.maxHp, p.hp + 4);
      break;
    case 'fire': state.world.fire.fuel = Math.min(100, state.world.fire.fuel + 40); break;
    default: break;
  }
  state.toast('Crafted ' + r.name + ' — ' + r.desc, 3);
  state.log.push('Crafted ' + r.name);
  return true;
}

// F — light the beacon. Only at dawn of Day 5, with Beacon Fuel, near the tower.
export function tryLightBeacon(state) {
  const p = state.player;
  if (state.world.beacon.lit) { state.toast('The beacon already burns', 2); return false; }
  if (!p.beaconFuel) { state.toast('Need Beacon Fuel — craft it (key 5)', 2); return false; }
  if (state.day < 5 || state.dayTime > 0.12) {
    state.toast('The beacon only catches at dawn of Day 5', 2);
    return false;
  }
  if (Math.hypot(p.x - state.world.beacon.x, p.y - state.world.beacon.y) > 260) {
    state.toast('Move to the beacon tower on the cliff', 2);
    return false;
  }
  p.beaconFuel = false;
  state.world.beacon.lit = true;
  state.won = true;
  state.winReason = 'Beacon lit at dawn of Day 5 — rescue is coming';
  state.banner('DAWN OF DAY 5 — BEACON LIT', 'The volcano stirs behind you. Rescue is coming.', 999);
  state.audio.win();
  return true;
}

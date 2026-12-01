// world.js — Obsidian Shore island generation, lava, regrow.
// Seeded deterministic layout: the same seed always builds the same shore.

export function createSeededRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WORLD_W = 2600;
export const WORLD_H = 1800;

const NODE_KINDS = ['obsidian', 'sulfur', 'wood', 'fiber', 'fruit'];

export function generateIsland(seed) {
  const rand = createSeededRandom(seed);
  const nodes = [];
  // Lava flows: fixed rivers so the shore reads the same in every shot.
  const lavaFlows = [
    { x: 240, y: 940, w: 1900, h: 70, kind: 'river' },
    { x: 880, y: 610, w: 280, h: 120, kind: 'pool' },
    { x: 1560, y: 1180, w: 700, h: 60, kind: 'river' },
  ];
  const vents = [
    { x: 420, y: 700 }, { x: 1330, y: 830 }, { x: 1980, y: 620 },
  ];
  // Scatter resource nodes, kept clear of lava and of the beacon cliff.
  for (let i = 0; i < 46; i++) {
    const kind = NODE_KINDS[i % NODE_KINDS.length];
    let x = 120 + rand() * (WORLD_W - 240);
    let y = 320 + rand() * (WORLD_H - 480);
    if (nearLava(x, y, lavaFlows, 110)) { x += 260; y -= 140; }
    if (Math.hypot(x - 880, y - 200) < 260) { x -= 420; }
    nodes.push({
      id: i, kind, x: Math.round(x), y: Math.round(y),
      amount: kind === 'fruit' ? 3 : 4, max: kind === 'fruit' ? 3 : 4,
      phase: rand() * Math.PI * 2, regrow: 0,
    });
  }
  return {
    seed, nodes, lavaFlows, vents,
    beacon: { x: 880, y: 200, lit: false },
    shelter: { x: 520, y: 380, built: false },
    fire: { x: 640, y: 540, lit: true, fuel: 100 },
    palisade: { x: 470, y: 470, built: false },
    volcano: { x: 1300, y: -40 },
  };
}

export function nearLava(x, y, lavaFlows, pad) {
  for (const f of lavaFlows) {
    if (x > f.x - pad && x < f.x + f.w + pad && y > f.y - pad && y < f.y + f.h + pad) return true;
  }
  return false;
}

export function lavaDistance(x, y, lavaFlows) {
  let best = 1e9;
  for (const f of lavaFlows) {
    const dx = Math.max(f.x - x, 0, x - (f.x + f.w));
    const dy = Math.max(f.y - y, 0, y - (f.y + f.h));
    best = Math.min(best, Math.hypot(dx, dy));
  }
  return best;
}

export function nearestNode(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function regrowResources(world, dt) {
  for (const n of world.nodes) {
    if (n.amount < n.max) {
      n.regrow += dt;
      if (n.regrow > 25) { n.amount++; n.regrow = 0; }
    }
  }
}

export function nodeYield(kind) {
  switch (kind) {
    case 'obsidian': return { obsidian: 2, stone: 1 };
    case 'sulfur': return { sulfur: 2 };
    case 'wood': return { wood: 3 };
    case 'fiber': return { fiber: 3, charcoal: 1 };
    case 'fruit': return { fruit: 2 };
    default: return {};
  }
}

export function nodeLabel(kind) {
  return { obsidian: 'Obsidian shard', sulfur: 'Sulfur vent', wood: 'Petrified wood', fiber: 'Ash grass', fruit: 'Ember fruit' }[kind];
}

// render.js — all world drawing: basalt shore, lava, volcano, beacon tower,
// shelter, campfire, resource nodes (shapes only, NO text labels), the big
// hooded survivor, lunging ash wolves and ember bats.

import { skyColors } from './daynight.js';
import { drawGlow, drawBeaconColumn, drawFireLight, drawLavaLight } from './light.js';

function hash2(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function drawWorld(ctx, state, cam) {
  const t = state.time;
  drawSky(ctx, state, t);
  drawGround(ctx, state, cam, t);
  drawHorizonBand(ctx, state, t);
  drawLavaFlows(ctx, state, cam, t);
  drawSulfurVents(ctx, state, cam, t);
  for (const n of state.world.nodes) drawResourceNode(ctx, state, cam, n, t);
  drawPalisade(ctx, state, cam);
  drawShelter(ctx, state, cam);
  drawCampfire(ctx, state, cam, t);
  drawBeaconTower(ctx, state, cam, t);
  drawLavaLight(ctx, cam, state.world.lavaFlows, t);
  drawFireLight(ctx, cam, state.world.fire, t);
  if (state.world.beacon.lit) drawBeaconColumn(ctx, cam, state.world.beacon, t);
  for (const c of state.creatures) {
    if (c.kind === 'wolf') drawAshWolf(ctx, state, cam, c, t);
    else drawEmberBat(ctx, state, cam, c, t);
  }
  drawPlayerFigure(ctx, state, cam, t);
  drawAshfallWall(ctx, state, cam, t);
}

export function drawSky(ctx, state, t) {
  // Base fill only; the horizon band (drawn after the ground) carries the
  // visible sky + volcano, since the ground fills the whole screen.
  const [top] = skyColors(state.dayTime);
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, 1280, 720);
}

// Distant horizon: sky gradient + the volcano cone, fixed in screen space.
export function drawHorizonBand(ctx, state, t) {
  const [top, hor] = skyColors(state.dayTime);
  const g = ctx.createLinearGradient(0, 0, 0, 175);
  g.addColorStop(0, top); g.addColorStop(1, hor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 175);
  if (state.day >= 5) {
    const eg = ctx.createLinearGradient(0, 0, 0, 175);
    eg.addColorStop(0, 'rgba(255,80,20,0.5)'); eg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, 1280, 175);
  }
  drawVolcano(ctx, state, t);
}

export function drawVolcano(ctx, state, t) {
  // Distant cone, fixed in screen space: the landmark of the island.
  ctx.fillStyle = '#241a20';
  ctx.beginPath();
  ctx.moveTo(430, 175); ctx.lineTo(640, 22); ctx.lineTo(850, 175); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5a1a';
  ctx.beginPath();
  ctx.moveTo(612, 56); ctx.lineTo(640, 22); ctx.lineTo(668, 56);
  ctx.lineTo(652, 80); ctx.lineTo(640, 62); ctx.lineTo(626, 82); ctx.closePath(); ctx.fill();
  // Smoke plume drifting.
  ctx.fillStyle = 'rgba(120,110,115,0.5)';
  for (let i = 0; i < 5; i++) {
    const sx = 640 + Math.sin(t * 0.4 + i * 1.7) * 26 + i * 14 - 30;
    const sy = 14 - i * 10 + Math.sin(t * 0.9 + i) * 4;
    ctx.beginPath(); ctx.arc(sx, sy, 14 + i * 5, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawGround(ctx, state, cam, t) {
  ctx.fillStyle = '#191411';
  ctx.fillRect(0, 0, 1280, 720);
  // Basalt slabs + speckles, deterministic per grid cell — kept subtle so
  // the ground never fights the player, the wolves or the lava.
  const cell = 90;
  const x0 = Math.floor(cam.x / cell), x1 = Math.floor((cam.x + 1280) / cell);
  const y0 = Math.floor(cam.y / cell), y1 = Math.floor((cam.y + 720) / cell);
  for (let ix = x0; ix <= x1; ix++) {
    for (let iy = y0; iy <= y1; iy++) {
      const h = hash2(ix, iy);
      const sx = ix * cell - cam.x + h * 60, sy = iy * cell - cam.y + hash2(iy, ix) * 60;
      ctx.fillStyle = h > 0.5 ? '#1e1813' : '#14100d';
      ctx.beginPath(); ctx.ellipse(sx, sy, 18 + h * 20, 10 + h * 10, h * 3, 0, Math.PI * 2); ctx.fill();
      if (h > 0.8) {
        ctx.fillStyle = '#33291f';
        ctx.beginPath(); ctx.arc(sx + 8, sy - 4, 2 + h * 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Pale ash drifts.
  ctx.fillStyle = 'rgba(190,180,165,0.06)';
  for (let ix = x0; ix <= x1; ix += 2) {
    for (let iy = y0; iy <= y1; iy += 3) {
      const h = hash2(ix * 3, iy * 7);
      ctx.beginPath(); ctx.ellipse(ix * cell - cam.x + h * 80, iy * cell - cam.y + 30, 60, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawLavaFlows(ctx, state, cam, t) {
  for (const f of state.world.lavaFlows) {
    const sx = f.x - cam.x, sy = f.y - cam.y;
    ctx.fillStyle = '#7a1e00';
    roundRect(ctx, sx - 8, sy - 8, f.w + 16, f.h + 16, 18); ctx.fill();
    ctx.fillStyle = '#ff5a14';
    roundRect(ctx, sx, sy, f.w, f.h, 14); ctx.fill();
    // Dark cooling crust patches break the flat slab into real lava.
    ctx.fillStyle = 'rgba(60,10,0,0.6)';
    for (let i = 0; i < 5; i++) {
      const px = sx + 18 + ((i * 67 + (i % 2) * 40) % (f.w - 70));
      const py = sy + 10 + ((i * 29) % (f.h - 30));
      ctx.beginPath(); ctx.ellipse(px, py, 30 + (i % 3) * 12, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Bright molten blobs instead of one flat core bar.
    for (let i = 0; i < 3; i++) {
      const pulse = 0.55 + Math.sin(t * 2.2 + f.x * 0.013 + i * 2.1) * 0.25;
      ctx.fillStyle = 'rgba(255,214,90,' + pulse.toFixed(2) + ')';
      const bx = sx + f.w * (0.25 + i * 0.25);
      ctx.beginPath(); ctx.ellipse(bx, sy + f.h / 2, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Crust plates drifting on the flow.
    ctx.fillStyle = 'rgba(60,10,0,0.55)';
    for (let i = 0; i < 3; i++) {
      const px = sx + ((t * 22 + i * 173) % (f.w - 60)) + 20;
      ctx.fillRect(px, sy + 8 + (i % 2) * (f.h - 24), 34, 10);
    }
  }
}

export function drawSulfurVents(ctx, state, cam, t) {
  for (const v of state.world.vents) {
    const sx = v.x - cam.x, sy = v.y - cam.y;
    drawGlow(ctx, cam, v.x, v.y, 90, 'rgba(230,220,60,A)', 0.25 + Math.sin(t * 3 + v.x) * 0.08);
    ctx.fillStyle = '#c8b820';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.5;
      const h = 16 + ((i * 7) % 14);
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 22, sy + 6);
      ctx.lineTo(sx + Math.cos(a) * 4, sy - h);
      ctx.lineTo(sx + Math.cos(a + 0.4) * 20, sy + 6);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawResourceNode(ctx, state, cam, n, t) {
  if (n.amount <= 0) return;
  const sx = n.x - cam.x, sy = n.y - cam.y;
  if (sx < -80 || sx > 1360 || sy < -80 || sy > 800) return;
  const bob = Math.sin(t * 1.5 + n.phase) * 2;
  if (n.kind === 'obsidian') {
    ctx.fillStyle = '#0c0a12';
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.42;
      const h = 26 + ((i * 11) % 18);
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 20, sy + 4);
      ctx.lineTo(sx + Math.cos(a) * 3, sy - h + bob);
      ctx.lineTo(sx + Math.cos(a + 0.35) * 18, sy + 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(150,90,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - 8, sy - 18); ctx.lineTo(sx + 2, sy - 34); ctx.stroke();
  } else if (n.kind === 'sulfur') {
    ctx.fillStyle = '#e8d21e';
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(sx + (i - 1.5) * 14, sy - 8 + bob * 0.5); ctx.rotate((i - 1.5) * 0.3);
      ctx.fillRect(-6, -16, 12, 22); ctx.restore();
    }
    ctx.fillStyle = '#fff6a0'; ctx.fillRect(sx - 3, sy - 20, 6, 8);
  } else if (n.kind === 'wood') {
    ctx.fillStyle = '#4a3a30';
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(0.12);
    roundRect(ctx, -34, -12, 68, 24, 10); ctx.fill();
    ctx.fillStyle = '#6b564a'; ctx.beginPath(); ctx.arc(34, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2e231c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(34, 0, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  } else if (n.kind === 'fiber') {
    ctx.strokeStyle = '#9aa58a'; ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.28;
      ctx.beginPath(); ctx.moveTo(sx + (i - 3) * 6, sy + 4);
      ctx.lineTo(sx + Math.cos(a) * 26, sy + Math.sin(a) * 26 + bob); ctx.stroke();
    }
  } else if (n.kind === 'fruit') {
    ctx.fillStyle = '#2e4a22';
    ctx.beginPath(); ctx.arc(sx, sy - 8, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx - 16, sy + 2, 18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 16, sy + 2, 18, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const fx = sx - 18 + i * 9, fy = sy - 16 + ((i * 13) % 18);
      drawGlow(ctx, cam, n.x - 18 + i * 9, n.y - 16 + ((i * 13) % 18), 16, 'rgba(255,70,30,A)', 0.5);
      ctx.fillStyle = '#ff4a22';
      ctx.beginPath(); ctx.arc(fx, fy, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawShelter(ctx, state, cam) {
  if (!state.world.shelter.built) return;
  const s = state.world.shelter;
  const sx = s.x - cam.x, sy = s.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 26, 90, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d342c';
  ctx.fillRect(sx - 62, sy - 34, 124, 58);
  ctx.fillStyle = '#5a4636';
  ctx.beginPath(); ctx.moveTo(sx - 76, sy - 30); ctx.lineTo(sx, sy - 96); ctx.lineTo(sx + 76, sy - 30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2e231a'; ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(sx + i * 26, sy - 30); ctx.lineTo(sx + i * 12, sy - 82); ctx.stroke();
  }
  ctx.fillStyle = '#120d08'; ctx.fillRect(sx - 16, sy - 6, 32, 30);
  ctx.fillStyle = 'rgba(255,180,70,0.85)'; ctx.fillRect(sx - 12, sy - 2, 24, 4);
}

export function drawPalisade(ctx, state, cam) {
  if (!state.world.palisade.built) return;
  const p = state.world.palisade;
  ctx.fillStyle = '#4a3626';
  for (let i = 0; i < 9; i++) {
    const sx = p.x + i * 26 - cam.x, sy = p.y - cam.y;
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy + 30); ctx.lineTo(sx - 9, sy - 26); ctx.lineTo(sx, sy - 44);
    ctx.lineTo(sx + 9, sy - 26); ctx.lineTo(sx + 9, sy + 30); ctx.closePath(); ctx.fill();
  }
}

export function drawCampfire(ctx, state, cam, t) {
  const f = state.world.fire;
  if (!f.lit) return;
  const sx = f.x - cam.x, sy = f.y - cam.y;
  ctx.fillStyle = '#55504a';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 26, sy + Math.sin(a) * 10, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(sx - 20, sy + 4); ctx.lineTo(sx + 20, sy - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 20, sy + 4); ctx.lineTo(sx - 20, sy - 4); ctx.stroke();
  const fl = 1.5 + Math.sin(t * 9) * 0.22 + Math.sin(t * 17) * 0.12;
  ctx.fillStyle = '#ff6a14';
  ctx.beginPath(); ctx.moveTo(sx - 22, sy); ctx.quadraticCurveTo(sx - 11, sy - 58 * fl, sx, sy - 38 * fl);
  ctx.quadraticCurveTo(sx + 11, sy - 58 * fl, sx + 22, sy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd25a';
  ctx.beginPath(); ctx.moveTo(sx - 11, sy); ctx.quadraticCurveTo(sx - 4, sy - 32 * fl, sx, sy - 20 * fl);
  ctx.quadraticCurveTo(sx + 4, sy - 32 * fl, sx + 11, sy); ctx.closePath(); ctx.fill();
}

export function drawBeaconTower(ctx, state, cam, t) {
  const b = state.world.beacon;
  const sx = b.x - cam.x, sy = b.y - cam.y;
  // Cliff mound.
  ctx.fillStyle = '#241c18';
  ctx.beginPath(); ctx.ellipse(sx, sy + 90, 150, 60, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#2e2620';
  ctx.beginPath(); ctx.ellipse(sx, sy + 84, 120, 44, 0, Math.PI, 0); ctx.fill();
  // Tower.
  ctx.fillStyle = '#4a4038';
  ctx.fillRect(sx - 34, sy - 40, 68, 130);
  ctx.fillStyle = '#5d5148';
  ctx.fillRect(sx - 40, sy - 52, 80, 16);
  for (let i = -1; i <= 1; i++) ctx.fillRect(sx + i * 26 - 9, sy - 68, 18, 16);
  ctx.fillStyle = '#241d18';
  ctx.beginPath(); ctx.arc(sx, sy + 30, 13, 0, Math.PI * 2); ctx.fill();
  // Brazier.
  ctx.fillStyle = '#33291f';
  ctx.beginPath(); ctx.moveTo(sx - 26, sy - 52); ctx.lineTo(sx + 26, sy - 52); ctx.lineTo(sx + 16, sy - 34); ctx.lineTo(sx - 16, sy - 34); ctx.closePath(); ctx.fill();
  if (b.lit) {
    const fl = 1 + Math.sin(t * 8) * 0.2;
    ctx.fillStyle = '#ff7a1e';
    ctx.beginPath(); ctx.moveTo(sx - 20, sy - 50); ctx.quadraticCurveTo(sx, sy - 110 * fl, sx + 20, sy - 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.moveTo(sx - 10, sy - 50); ctx.quadraticCurveTo(sx, sy - 84 * fl, sx + 10, sy - 50); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#17120e';
    ctx.beginPath(); ctx.ellipse(sx, sy - 52, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawPlayerFigure(ctx, state, cam, t) {
  const p = state.player;
  const sx = p.x - cam.x, sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 4 : Math.sin(t * 1.4) * 1.5;
  const H = 170; // the survivor is LARGE on screen, never lost in the glow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6, 46, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);
  ctx.scale(p.facing, 1);
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -H, 0, 0);
  cloak.addColorStop(0, '#3d4a52'); cloak.addColorStop(1, '#232c31');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-44, -H * 0.55, -26, -H * 0.82);
  ctx.lineTo(-14, -H); ctx.lineTo(16, -H); ctx.lineTo(30, -H * 0.82);
  ctx.quadraticCurveTo(46, -H * 0.55, 36, 0); ctx.closePath(); ctx.fill();
  // Warm rim light on the cloak edge — the survivor never washes out.
  ctx.strokeStyle = 'rgba(255,150,50,0.95)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(30, -H * 0.82); ctx.quadraticCurveTo(46, -H * 0.55, 36, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,110,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-44, -H * 0.55, -26, -H * 0.82); ctx.stroke();
  // Hood + face shadow.
  ctx.fillStyle = '#2c383f';
  ctx.beginPath(); ctx.arc(2, -H + 22, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d0a08';
  ctx.beginPath(); ctx.arc(6, -H + 24, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(2, -H + 22, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -H + 22, 2.6, 0, Math.PI * 2); ctx.fill();
  // Belt + pack.
  ctx.fillStyle = '#6b4a22'; ctx.fillRect(-30, -H * 0.42, 60, 10);
  ctx.fillStyle = '#4a3220'; ctx.fillRect(-44, -H * 0.62, 16, 34);
  // Spear in the right hand (obsidian tip glints).
  ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(30, -H * 0.5); ctx.lineTo(52, -H - 28); ctx.stroke();
  ctx.fillStyle = '#120e1a';
  ctx.beginPath(); ctx.moveTo(52, -H - 28); ctx.lineTo(60, -H - 52); ctx.lineTo(44, -H - 44); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(170,120,255,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(52, -H - 30); ctx.lineTo(58, -H - 48); ctx.stroke();
  // Torch glow in the off hand when lit.
  if (p.torch) {
    drawGlow(ctx, { x: 0, y: 0 }, sx - 40, sy - H * 0.5, 120, 'rgba(255,160,60,A)', 0.4);
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath(); ctx.arc(sx - 40, sy - H * 0.5 - 8, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Ash Mask strap across the lower face when crafted (below the eyes).
  if (p.mask) {
    ctx.fillStyle = '#c8b898';
    ctx.fillRect(sx - 12, sy - H + 38, 26, 9);
  }
}

export function drawAshWolf(ctx, state, cam, c, t) {
  const sx = c.x - cam.x, sy = c.y - cam.y;
  const dir = state.player.x >= c.x ? 1 : -1;
  const lunge = c.lunge > 0 ? 1 + c.lunge * 0.9 : 1;
  const L = 150; // long, menacing, mid-lunge
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 16, 62, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(dir * lunge, 1);
  const stride = Math.sin(c.phase * 2) * 10;
  // Tail.
  ctx.strokeStyle = '#2e2e38'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-L / 2 + 6, -26); ctx.quadraticCurveTo(-L / 2 - 34, -40, -L / 2 - 44, -18); ctx.stroke();
  // Legs, mid-stride.
  ctx.strokeStyle = '#26262e'; ctx.lineWidth = 10;
  const legs = [[-40, 14, -52 + stride, 0], [-24, 14, -12 - stride, 0], [26, 14, 38 - stride, 0], [42, 14, 54 + stride, 0]];
  for (const [x1, y1, x2, y2] of legs) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  // Body — lighter grey so the wolf reads against dark basalt.
  ctx.fillStyle = '#4a4a56';
  ctx.beginPath(); ctx.ellipse(0, -22, L / 2, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5e5e6c';
  ctx.beginPath(); ctx.ellipse(6, -34, L / 2 - 14, 16, 0, 0, Math.PI * 2); ctx.fill();
  // Spiky back fur.
  ctx.fillStyle = '#2c2c36';
  for (let i = 0; i < 5; i++) {
    const fx = -46 + i * 22;
    ctx.beginPath(); ctx.moveTo(fx, -40); ctx.lineTo(fx + 8, -58); ctx.lineTo(fx + 16, -40); ctx.closePath(); ctx.fill();
  }
  // Head + snout + ears.
  ctx.fillStyle = '#4a4a56';
  ctx.beginPath(); ctx.arc(L / 2 + 8, -40, 24, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(L / 2 + 30, -34); ctx.lineTo(L / 2 + 62, -28); ctx.lineTo(L / 2 + 30, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#26262e';
  ctx.beginPath(); ctx.moveTo(L / 2 - 6, -58); ctx.lineTo(L / 2 + 2, -76); ctx.lineTo(L / 2 + 12, -58); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(L / 2 + 16, -60); ctx.lineTo(L / 2 + 26, -76); ctx.lineTo(L / 2 + 32, -58); ctx.closePath(); ctx.fill();
  // Teeth + RED glowing eyes.
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath(); ctx.moveTo(L / 2 + 52, -28); ctx.lineTo(L / 2 + 58, -20); ctx.lineTo(L / 2 + 46, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff2a18';
  ctx.beginPath(); ctx.arc(L / 2 + 18, -48, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(L / 2 + 34, -48, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawGlow(ctx, { x: 0, y: 0 }, sx + dir * (L / 2 + 20), sy - 48, 34, 'rgba(255,40,20,A)', 0.5);
  drawCreatureBar(ctx, sx, sy - 96, 150, 15, c.hp, c.maxHp, 'ASH WOLF ' + Math.ceil(c.hp) + '/' + c.maxHp);
}

export function drawEmberBat(ctx, state, cam, c, t) {
  const sx = c.x - cam.x, sy = c.y - cam.y + Math.sin(c.phase) * 10;
  const flap = Math.sin(c.phase * 3) * 0.7;
  const S = 1.4; // bats are BIG at night — glowing eyes must read at 250px
  ctx.save(); ctx.translate(sx, sy); ctx.scale(S, S);
  ctx.fillStyle = '#241826';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-52, -34 - flap * 26, -72, -6 - flap * 30);
  ctx.quadraticCurveTo(-40, 6, -18, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(52, -34 - flap * 26, 72, -6 - flap * 30);
  ctx.quadraticCurveTo(40, 6, 18, -2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2430';
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb03a';
  ctx.beginPath(); ctx.arc(-6, -4, 3.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -4, 3.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawGlow(ctx, { x: 0, y: 0 }, sx, sy - 4, 30, 'rgba(255,170,50,A)', 0.45);
  drawCreatureBar(ctx, sx, sy - 62, 84, 10, c.hp, c.maxHp, null);
}

export function drawCreatureBar(ctx, x, y, w, h, hp, maxHp, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d08';
  ctx.fillRect(x - w / 2, y, w, h);
  ctx.fillStyle = hp / maxHp > 0.4 ? '#ff3a1e' : '#ff7a1e';
  ctx.fillRect(x - w / 2, y, w * Math.max(0, hp / maxHp), h);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y, w, h);
  if (label) {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 3;
    ctx.strokeText(label, x, y - 6);
    ctx.fillText(label, x, y - 6);
  }
}

export function drawAshfallWall(ctx, state, cam, t) {
  const a = state.ashfall;
  if (!a.active) return;
  const wx = a.wallX - cam.x;
  const cover = Math.min(1, a.intensity * 0.95);
  if (wx < 1280) {
    // The wall body: grey-orange mass rolling in from the right.
    const g = ctx.createLinearGradient(wx, 0, 1280, 0);
    g.addColorStop(0, 'rgba(150,115,80,0)');
    g.addColorStop(0.3, 'rgba(150,115,80,' + (cover * 0.55).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(80,66,55,' + (cover * 0.92).toFixed(2) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(Math.max(0, wx), 0, 1280 - Math.max(0, wx), 720);
    // Bright leading edge so the wall reads as a wall, not a vignette.
    if (wx > 0 && wx < 1280) {
      ctx.fillStyle = 'rgba(255,140,60,' + (cover * 0.85).toFixed(2) + ')';
      ctx.fillRect(wx - 4, 0, 8, 720);
      ctx.fillStyle = 'rgba(255,220,160,' + (cover * 0.5).toFixed(2) + ')';
      ctx.fillRect(wx + 4, 0, 26, 720);
    }
  }
  // Falling ash across the whole screen while the storm holds.
  ctx.fillStyle = 'rgba(200,190,175,0.55)';
  for (let i = 0; i < 90; i++) {
    const px = (hash2(i, 7) * 1280 + t * (30 + i % 40) * (i % 2 ? 1 : -0.4)) % 1280;
    const py = (hash2(i, 13) * 720 + t * (60 + i % 80)) % 720;
    ctx.fillRect(px, py, 3, 3);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// light.js — lava glow, campfire light, beacon column, night darkness.
// Light is the readability system: the night never goes near-black, the
// lava and the fire always hold a bright focal area.

import { daylightFactor } from './daynight.js';

export function lightLevel(state) {
  return daylightFactor(state.dayTime);
}

// Warm radial glow centred on (x, y) in world space.
export function drawGlow(ctx, cam, x, y, radius, color, alpha) {
  const sx = x - cam.x, sy = y - cam.y;
  if (sx < -radius || sx > 1280 + radius || sy < -radius || sy > 720 + radius) return;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
  g.addColorStop(0, color.replace('A', String(alpha)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
}

// The beacon's vertical light column, drawn in screen space.
export function drawBeaconColumn(ctx, cam, beacon, time) {
  const sx = beacon.x - cam.x, sy = beacon.y - cam.y;
  const w = 60 + Math.sin(time * 2) * 8;
  const g = ctx.createLinearGradient(0, sy, 0, 0);
  g.addColorStop(0, 'rgba(255,220,120,0.85)');
  g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - w / 2, 0, w, sy);
  const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 190);
  halo.addColorStop(0, 'rgba(255,230,150,0.9)');
  halo.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(sx, sy, 190, 0, Math.PI * 2); ctx.fill();
}

export function drawNightDarkness(ctx, state) {
  const f = lightLevel(state);
  // Never darker than 0.42 alpha: lava glow + fire stay readable.
  const dark = (1 - f) * 0.58;
  if (dark <= 0.01) return;
  ctx.fillStyle = 'rgba(8,6,16,' + dark.toFixed(3) + ')';
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawFireLight(ctx, cam, fire, time) {
  if (!fire.lit) return;
  const flick = 150 + Math.sin(time * 9) * 18 + Math.sin(time * 23) * 10;
  drawGlow(ctx, cam, fire.x, fire.y, flick * 2.2, 'rgba(255,140,40,A)', 0.5);
  drawGlow(ctx, cam, fire.x, fire.y, flick, 'rgba(255,210,90,A)', 0.55);
}

export function drawLavaLight(ctx, cam, lavaFlows, time) {
  for (const f of lavaFlows) {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const pulse = 0.28 + Math.sin(time * 1.7 + f.x * 0.01) * 0.06;
    drawGlow(ctx, cam, cx, cy, Math.max(f.w, f.h) * 0.9, 'rgba(255,90,20,A)', pulse);
  }
}

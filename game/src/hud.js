// hud.js — HUD bars with numbers, objective banner, pack panel, craft menu,
// warning banners, event log, help overlay, win / game-over screens.
// All text is genuine game UI: objective, toasts, craft menu.

import { phaseLabel, eruptionLabel } from './daynight.js';
import { RECIPES, canCraft } from './crafting.js';
import { ashfallWarning } from './ashfall.js';

export function drawHUD(ctx, state) {
  drawVitalBars(ctx, state);
  drawObjectivePanel(ctx, state);
  drawPackPanel(ctx, state);
  drawLogLines(ctx, state);
  drawToast(ctx, state);
  drawBanner(ctx, state);
  if (state.input.craftOpen) drawCraftMenu(ctx, state);
  if (state.input.helpOpen) drawHelpOverlay(ctx, state);
  if (state.won) drawWinScreen(ctx, state);
  if (state.gameOver) drawGameOverScreen(ctx, state);
}

function barColor(kind, v) {
  if (v <= 25) return '#ff2a18';
  return { hp: '#ff4a2a', hunger: '#ffb03a', breath: '#7ac8e8', heat: '#ff7a1e' }[kind];
}

export function drawVitalBars(ctx, state) {
  const p = state.player;
  const bars = [
    ['HEALTH', p.hp, 'hp'], ['HUNGER', p.hunger, 'hunger'],
    ['BREATH', p.breath, 'breath'], ['HEAT', p.heat, 'heat'],
  ];
  ctx.textAlign = 'left';
  bars.forEach(([label, value, kind], i) => {
    const y = 18 + i * 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(14, y, 300, 28);
    ctx.fillStyle = '#241a12';
    ctx.fillRect(96, y + 5, 196, 18);
    ctx.fillStyle = barColor(kind, value);
    ctx.fillRect(96, y + 5, 196 * Math.max(0, value) / 100, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(96, y + 5, 196, 18);
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 3;
    ctx.strokeText(label, 20, y + 21);
    ctx.fillText(label, 20, y + 21);
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'right';
    const txt = String(Math.round(value));
    ctx.strokeText(txt, 286, y + 21);
    ctx.fillText(txt, 286, y + 21);
    ctx.textAlign = 'left';
    if (value <= 25) {
      ctx.font = 'bold 15px sans-serif';
      ctx.fillStyle = '#ff5a3a';
      ctx.fillText('LOW ' + label, 316, y + 21);
    }
  });
  // Day + phase line under the bars.
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 4;
  ctx.strokeText(phaseLabel(state.day, state.dayTime), 18, 168);
  ctx.fillText(phaseLabel(state.day, state.dayTime), 18, 168);
}

export function drawObjectivePanel(ctx, state) {
  const x = 1280 - 330, y = 14, w = 316, h = 132;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,180,80,0.9)'; ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffb03a';
  ctx.textAlign = 'left';
  ctx.fillText('OBJECTIVE', x + 14, y + 24);
  ctx.font = 'bold 19px sans-serif';
  ctx.fillStyle = '#fff';
  wrapText(ctx, 'Light the beacon — dawn of Day 5', x + 14, y + 50, w - 28, 22);
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#ff8a3a';
  ctx.fillText(eruptionLabel(state.day), x + 14, y + 92);
  // Kill / build counters — proof of danger survived.
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Wolves driven off ' + state.stats.wolvesDrivenOff + '  ·  Built ' + state.stats.built, x + 14, y + 116);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy); yy += lh; line = w;
    } else line = test;
  }
  ctx.fillText(line, x, yy);
  return yy;
}

export function drawPackPanel(ctx, state) {
  const p = state.player.pack;
  const items = [
    ['Obsidian', p.obsidian, '#8a6aff'], ['Sulfur', p.sulfur, '#e8d21e'],
    ['Wood', p.wood, '#8a6a4a'], ['Fiber', p.fiber, '#9aa58a'],
    ['Fruit', p.fruit, '#ff4a22'], ['Charcoal', p.charcoal, '#555'],
    ['Stone', p.stone, '#888'],
  ];
  const x = 14, y = 720 - 118, w = 470, h = 104;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffb03a';
  ctx.fillText('PACK', x + 12, y + 20);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#fff';
  items.forEach(([name, count, color], i) => {
    const ix = x + 12 + (i % 4) * 116;
    const iy = y + 46 + Math.floor(i / 4) * 26;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ix + 6, iy - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(name + ' ' + count, ix + 16, iy);
  });
  // Gear line: what is equipped.
  const gear = [];
  if (state.player.spear) gear.push('Spear');
  if (state.player.mask) gear.push('Ash Mask');
  if (state.player.torch) gear.push('Torch');
  if (state.player.beaconFuel) gear.push('Beacon Fuel');
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#7ac8e8';
  ctx.fillText('Gear: ' + (gear.length ? gear.join(' · ') : 'none — craft with C'), x + 12, y + 92);
}

export function drawLogLines(ctx, state) {
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  const lines = state.log.slice(-3);
  if (!lines.length) return;
  // Dark pill so the log stays readable over lava and glow.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(492, 620, 330, 74);
  lines.forEach((line, i) => {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(line, 500, 644 + i * 20);
  });
}

export function drawToast(ctx, state) {
  if (!state.toastMsg || state.toastUntil < state.time) return;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(state.toastMsg).width + 36;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(640 - w / 2, 640, w, 34);
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(state.toastMsg, 640, 663);
  ctx.textAlign = 'left';
}

export function drawBanner(ctx, state) {
  let text = null, sub = null;
  if (state.bannerMsg && state.bannerUntil > state.time) {
    text = state.bannerMsg; sub = state.bannerSub;
  } else {
    const warn = ashfallWarning(state);
    if (warn) { text = warn; sub = state.ashfall.active ? 'Breath drains — shelter or Ash Mask' : 'Storm rolls in at dusk'; }
    if (state.player.breath <= 25 && !state.gameOver) { text = 'LOW BREATH'; sub = 'Get out of the ash — breathe clean air'; }
  }
  if (!text) return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 36px sans-serif';
  const w = ctx.measureText(text).width + 60;
  ctx.fillStyle = 'rgba(20,4,2,0.78)';
  ctx.fillRect(640 - w / 2, 196, w, 62);
  ctx.strokeStyle = '#ff5a1a'; ctx.lineWidth = 3;
  ctx.strokeRect(640 - w / 2, 196, w, 62);
  ctx.fillStyle = '#ffb03a';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 5;
  ctx.strokeText(text, 640, 238);
  ctx.fillText(text, 640, 238);
  if (sub) {
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeText(sub, 640, 282);
    ctx.fillText(sub, 640, 282);
  }
  ctx.textAlign = 'left';
}

export function drawCraftMenu(ctx, state) {
  const x = 1280 - 470, y = 150, w = 456;
  const h = 64 + RECIPES.length * 44;
  ctx.fillStyle = 'rgba(10,6,4,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffb03a';
  ctx.fillText('CRAFT  [C to close]', x + 16, y + 32);
  RECIPES.forEach((r, i) => {
    const ry = y + 56 + i * 44;
    const ok = canCraft(state, r.id);
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = ok ? '#7aff8a' : '#888';
    ctx.fillText('[' + r.key + '] ' + r.name, x + 16, ry);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ddd';
    const cost = Object.entries(r.cost).map(([k, v]) => v + ' ' + k).join(' + ');
    ctx.fillText(cost + '  —  ' + r.desc, x + 16, ry + 18);
  });
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#c8b898';
  ctx.fillText('Press 1-7 to craft · gathering spends nothing, crafting spends', x + 16, y + h - 14);
}

export function drawHelpOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillRect(340, 150, 600, 380);
  ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 2;
  ctx.strokeRect(340, 150, 600, 380);
  ctx.fillStyle = '#ffb03a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('HOW TO SURVIVE  [H to close]', 370, 190);
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  const lines = [
    'WASD — move · Shift — sprint · E — gather · Click — attack',
    '1-7 — craft · C — craft menu · F — light the beacon',
    '',
    'Gather obsidian, sulfur, wood, fiber and ember fruit.',
    'Craft an Ash Mask to breathe in ashfall, a Stone Shelter',
    'to block the storm, an Obsidian Spear to drive off wolves.',
    'At night, stay near fire or carry a Lava Torch — the cold',
    'bites. Hunger drains; eat ember fruit.',
    '',
    'WIN: craft Beacon Fuel, reach the tower, and light the',
    'beacon at dawn of Day 5 — before the volcano erupts.',
    'LOSE: health 0, suffocation in ashfall, or freezing at night.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 370, 224 + i * 26));
}

export function drawWinScreen(ctx, state) {
  ctx.fillStyle = 'rgba(10,20,4,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillStyle = '#ffe27a';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 6;
  ctx.strokeText('BEACON LIT — YOU SURVIVED', 640, 330);
  ctx.fillText('BEACON LIT — YOU SURVIVED', 640, 330);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(state.winReason || '', 640, 380);
  ctx.font = '20px sans-serif';
  ctx.fillText('Wolves driven off ' + state.stats.wolvesDrivenOff + ' · Days survived ' + state.day + ' · Gathered ' + state.stats.gathered, 640, 420);
  ctx.textAlign = 'left';
}

export function drawGameOverScreen(ctx, state) {
  ctx.fillStyle = 'rgba(16,2,2,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillStyle = '#ff5a3a';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 6;
  ctx.strokeText('THE SHORE CLAIMS YOU', 640, 330);
  ctx.fillText('THE SHORE CLAIMS YOU', 640, 330);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('Day ' + state.day + ' — ' + (state.gameOverReason || 'the island was stronger'), 640, 380);
  ctx.font = '20px sans-serif';
  ctx.fillText('Press R to try again', 640, 420);
  ctx.textAlign = 'left';
}

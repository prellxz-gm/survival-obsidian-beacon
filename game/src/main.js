// main.js — Obsidian Shore bootstrap, frame loop, staged scene presets.
// A volcanic survival game: gather by day, survive ashfall at dusk and
// ember bats at night, light the beacon at the dawn of Day 5.

import { generateIsland, regrowResources } from './world.js';
import { advanceClock, dayPhase, isNight } from './daynight.js';
import { createPlayer, movePlayer, gatherNearest, eatEmberFruit, drainVitals, damagePlayer, nearBeacon } from './player.js';
import { spawnWolfPack, spawnBatSwarm, updateCreatures, attackNearestCreature } from './creatures.js';
import { startAshfall, updateAshfall, endAshfall } from './ashfall.js';
import { craftItem, recipeByKey, tryLightBeacon } from './crafting.js';
import { drawWorld } from './render.js';
import { drawHUD } from './hud.js';
import { drawNightDarkness } from './light.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const W = 1280, H = 720;

export function createGameState(seed) {
  const world = generateIsland(seed);
  const state = {
    seed, world,
    day: 1, dayTime: 0.32,
    player: createPlayer(700, 470),
    creatures: [],
    ashfall: { active: false, intensity: 0, wallX: 2400, hold: 0, peakAnnounced: false },
    ashfallWarning: false,
    stats: { wolvesDrivenOff: 0, batsDrivenOff: 0, gathered: 0, built: 0 },
    log: ['Washed up on Obsidian Shore — survive to dawn of Day 5'],
    toastMsg: '', toastUntil: 0,
    bannerMsg: '', bannerSub: '', bannerUntil: 0,
    camera: { x: 60, y: 110 },
    time: 0, frames: 0,
    frozen: false, shot: null,
    gameOver: false, gameOverReason: '',
    won: false, winReason: '',
    flashRed: 0,
    input: null, audio: null,
    prevPhase: 'morning',
  };
  state.toast = function toastGame(msg, secs) {
    state.toastMsg = msg; state.toastUntil = state.time + secs;
  };
  state.banner = function bannerGame(msg, sub, secs) {
    state.bannerMsg = msg; state.bannerSub = sub || ''; state.bannerUntil = state.time + secs;
  };
  state.onNewDay = function onNewDay(day) {
    state.log.push('Day ' + day + ' begins — the volcano rumbles louder');
    if (day >= 5) state.banner('DAWN OF DAY 5 — LIGHT THE BEACON', 'Craft Beacon Fuel, reach the tower, press F', 6);
  };
  return state;
}

export function applyShotPreset(state, shot) {
  const p = state.player;
  state.shot = shot;
  state.frozen = true;
  state.creatures = [];
  if (shot === 'cover') {
    state.day = 1; state.dayTime = 0.32; state.time = 2.0;
    p.x = 700; p.y = 470;
    p.hp = 74; p.hunger = 68; p.breath = 81; p.heat = 90;
    p.pack = { obsidian: 6, sulfur: 3, wood: 8, fiber: 5, fruit: 4, charcoal: 2, stone: 4 };
    p.spear = true; p.mask = false; p.torch = false;
    state.world.shelter.built = true; p.shelterBuilt = true;
    state.world.fire.lit = true; state.world.fire.fuel = 100;
    state.stats = { wolvesDrivenOff: 2, batsDrivenOff: 0, gathered: 9, built: 2 };
    state.creatures.push(
      { kind: 'wolf', x: 880, y: 452, hp: 34, maxHp: 60, speed: 300, damage: 12, attackCd: 0.4, state: 'bite', lunge: 0.22, phase: 1.2 },
      { kind: 'wolf', x: 1060, y: 560, hp: 60, maxHp: 60, speed: 300, damage: 12, attackCd: 0, state: 'hunt', lunge: 0, phase: 2.1 },
    );
    state.camera = { x: 60, y: 110 };
    state.log = ['Gathered Obsidian +2, Stone +1', 'Built Stone Shelter', 'Ash Wolf driven off'];
  } else if (shot === 'dusk') {
    state.day = 2; state.dayTime = 0.74; state.time = 4.0;
    p.x = 700; p.y = 480;
    p.hp = 66; p.hunger = 61; p.breath = 72; p.heat = 84;
    p.pack = { obsidian: 8, sulfur: 5, wood: 10, fiber: 6, fruit: 3, charcoal: 4, stone: 6 };
    p.spear = true; p.mask = false; p.torch = false;
    state.world.shelter.built = true; p.shelterBuilt = true;
    state.world.fire.lit = true; state.world.fire.fuel = 80;
    state.stats = { wolvesDrivenOff: 2, batsDrivenOff: 0, gathered: 18, built: 2 };
    state.ashfall.active = true; state.ashfall.intensity = 0.75;
    state.ashfall.wallX = state.camera.x + 820;
    state.banner('ASHFALL COMING — GET TO SHELTER', 'Breath drains in the storm · shelter or Ash Mask', 9999);
    state.creatures.push(
      { kind: 'wolf', x: 830, y: 530, hp: 48, maxHp: 60, speed: 300, damage: 12, attackCd: 0.2, state: 'bite', lunge: 0.18, phase: 0.6 },
      { kind: 'wolf', x: 960, y: 590, hp: 60, maxHp: 60, speed: 300, damage: 12, attackCd: 0, state: 'hunt', lunge: 0, phase: 1.8 },
    );
    state.camera = { x: 60, y: 120 };
    state.log = ['Gathered Sulfur +2', 'Ashfall rolls in from the east', 'Ash Wolf bite -12 HP'];
  } else if (shot === 'night') {
    state.day = 3; state.dayTime = 0.93; state.time = 6.0;
    p.x = 700; p.y = 470;
    p.hp = 57; p.hunger = 52; p.breath = 19; p.heat = 63;
    p.pack = { obsidian: 10, sulfur: 7, wood: 12, fiber: 8, fruit: 2, charcoal: 6, stone: 8 };
    p.spear = true; p.mask = true; p.torch = false;
    state.world.shelter.built = true; p.shelterBuilt = true;
    state.world.fire.lit = true; state.world.fire.fuel = 62;
    state.stats = { wolvesDrivenOff: 3, batsDrivenOff: 0, gathered: 26, built: 3 };
    state.creatures.push(
      { kind: 'bat', x: 520, y: 470, hp: 14, maxHp: 20, speed: 340, damage: 6, attackCd: 0.3, state: 'dive', lunge: 0.15, phase: 0.9 },
      { kind: 'bat', x: 860, y: 480, hp: 20, maxHp: 20, speed: 340, damage: 6, attackCd: 0, state: 'swarm', lunge: 0, phase: 2.4 },
      { kind: 'bat', x: 760, y: 580, hp: 9, maxHp: 20, speed: 340, damage: 6, attackCd: 0.6, state: 'swarm', lunge: 0, phase: 4.1 },
    );
    state.camera = { x: 60, y: 110 };
    state.log = ['Ember Bat scratch -6 HP', 'Crafted Ash Mask', 'Fire fuel 62 — stoke it with wood'];
  } else if (shot === 'dawn') {
    state.day = 5; state.dayTime = 0.04; state.time = 8.0;
    p.x = 1080; p.y = 470;
    p.hp = 70; p.hunger = 58; p.breath = 88; p.heat = 92;
    p.pack = { obsidian: 12, sulfur: 9, wood: 14, fiber: 10, fruit: 6, charcoal: 8, stone: 10 };
    p.spear = true; p.mask = true; p.torch = true;
    state.world.shelter.built = true; p.shelterBuilt = true;
    state.world.palisade.built = true;
    state.world.fire.lit = true; state.world.fire.fuel = 90;
    state.world.beacon.lit = true;
    state.stats = { wolvesDrivenOff: 4, batsDrivenOff: 3, gathered: 34, built: 3 };
    state.banner('DAWN OF DAY 5 — BEACON LIT', 'The volcano stirs behind you. Rescue is coming.', 9999);
    state.camera = { x: 370, y: 20 };
    state.log = ['Beacon Fuel spent — the tower burns', 'Palisade raised', 'Dawn of Day 5 — the beacon is lit'];
  }
  state.prevPhase = dayPhase(state.day, state.dayTime);
  return state;
}

function updateCamera(state) {
  if (state.frozen) return;
  const p = state.player;
  const tx = Math.max(0, Math.min(2600 - W, p.x - W / 2));
  const ty = Math.max(0, Math.min(1800 - H, p.y - H / 2));
  state.camera.x += (tx - state.camera.x) * 0.12;
  state.camera.y += (ty - state.camera.y) * 0.12;
}

function updatePhaseTransitions(state) {
  const phase = dayPhase(state.day, state.dayTime);
  if (phase === state.prevPhase) return;
  const prev = state.prevPhase;
  state.prevPhase = phase;
  if (phase === 'dusk' && state.day >= 2) {
    startAshfall(state);
    spawnWolfPack(state, 2, state.player.x, state.player.y);
  }
  if (phase === 'morning') {
    spawnWolfPack(state, 2, state.player.x, state.player.y);
    state.log.push('Day ' + state.day + ' — wolves hunt at first light');
  }
  if (phase === 'night') {
    spawnBatSwarm(state, 3, state.player.x, state.player.y);
    state.banner('NIGHT — EMBER BATS AT THE FIRE', 'Stay in the light. The cold bites.', 5);
  }
  if (phase === 'dawn') {
    if (state.ashfall.active) endAshfall(state);
    if (state.day >= 5) state.banner('DAWN OF DAY 5 — LIGHT THE BEACON', 'Craft Beacon Fuel, reach the tower, press F', 6);
  }
  if (prev === 'night' && phase !== 'night') state.log.push('Survived the night');
}

function updateGame(state, dt) {
  if (state.gameOver || state.won) return;
  if (state.frozen) return; // staged scene: fixed vitals, fixed positions
  advanceClock(state, dt);
  updatePhaseTransitions(state);
  movePlayer(state, dt, state.input);
  drainVitals(state, dt);
  updateCreatures(state, dt);
  updateAshfall(state, dt);
  regrowResources(state.world, dt);
  if (state.world.fire.lit) {
    state.world.fire.fuel = Math.max(0, state.world.fire.fuel - dt * 0.55);
    if (state.world.fire.fuel <= 0) {
      state.world.fire.lit = false;
      state.toast('The campfire died — stoke it with wood (key 7)', 3);
    }
  }
  updateCamera(state);
  state.flashRed = Math.max(0, state.flashRed - dt);
}

function renderGame(ctx, state) {
  drawWorld(ctx, state, state.camera);
  drawNightDarkness(ctx, state);
  drawHUD(ctx, state);
  if (state.flashRed > 0) {
    ctx.fillStyle = 'rgba(255,30,10,' + (state.flashRed * 0.8).toFixed(2) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function restartGame(state) {
  const fresh = createGameState(state.seed);
  fresh.input = state.input;
  fresh.audio = state.audio;
  if (state.shot) applyShotPreset(fresh, state.shot);
  return fresh;
}

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shot = params.get('shot');
  let state = createGameState(seed);
  state.audio = createAudio();
  state.input = createInput(canvas);
  if (shot) applyShotPreset(state, shot);

  state.input.onKey = (code) => {
    try {
      state.audio.ensure();
      if (code === 'KeyE') gatherNearest(state);
      else if (code === 'KeyF') {
        if (nearBeacon(state)) tryLightBeacon(state);
        else state.toast('The beacon tower stands on the cliff — go to it', 2);
      } else if (code === 'KeyR' && (state.gameOver || state.won)) {
        state = restartGame(state);
      } else if (code === 'Digit6') eatEmberFruit(state);
      else if (/^Digit[1-7]$/.test(code)) {
        const r = recipeByKey(code.slice(5));
        if (r) craftItem(state, r.id);
      } else if (code === 'Space') attackNearestCreature(state);
    } catch (err) { /* a key must never freeze the game */ }
  };
  state.input.onClick = () => {
    try { state.audio.ensure(); attackNearestCreature(state); } catch (err) { /* never freeze */ }
  };

  // Headless proof handle: drives the live game for automated checks.
  window.__obsidian = {
    version: 'obsidian-1',
    get state() { return state; },
    get frames() { return state.frames; },
    vitals() { const p = state.player; return { hp: p.hp, hunger: p.hunger, breath: p.breath, heat: p.heat }; },
    pos(x, y) { state.player.x = x; state.player.y = y; },
    attack() { return attackNearestCreature(state); },
    gather() { return gatherNearest(state); },
    eat() { return eatEmberFruit(state); },
    craft(id) { return craftItem(state, id); },
    lightBeacon() { return tryLightBeacon(state); },
    damage(n, src) { return damagePlayer(state, n, src || 'proof'); },
    setAshfall(on) { if (on) startAshfall(state); else endAshfall(state); },
    spawnWolf(n) { spawnWolfPack(state, n || 1, state.player.x, state.player.y); },
    spawnBat(n) { spawnBatSwarm(state, n || 1, state.player.x, state.player.y); },
    setDay(d, t) { state.day = d; state.dayTime = t; state.prevPhase = dayPhase(d, t); },
    giveFuel() { state.player.beaconFuel = true; },
    restart() { state = restartGame(state); },
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.frozen) state.time += dt;
    state.frames += 1;
    try { updateGame(state, dt); } catch (err) { /* the loop never dies */ }
    try { renderGame(ctx, state); } catch (err) { /* the loop never dies */ }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return state;
}

if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) startGame(canvas);
}

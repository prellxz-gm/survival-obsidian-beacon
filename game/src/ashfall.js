// ashfall.js — the ashfall storm: a grey-orange wall that rolls in at dusk
// from Day 2 onward, chokes Breath, and forces the shelter decision.

export function startAshfall(state) {
  if (state.ashfall.active) return;
  state.ashfall.active = true;
  state.ashfall.intensity = 0.05;
  state.ashfall.wallX = state.camera.x + 1400;
  state.banner('ASHFALL COMING — GET TO SHELTER', 'Breath drains in the storm · shelter or Ash Mask', 5);
  state.audio.storm();
}

export function updateAshfall(state, dt) {
  const a = state.ashfall;
  if (!a.active) return;
  a.intensity = Math.min(1, a.intensity + dt * 0.12);
  a.wallX -= dt * 55; // the wall rolls in from the horizon
  a.particles = (a.particles || 0) + dt * 40;
  if (a.intensity >= 1 && !a.peakAnnounced) {
    a.peakAnnounced = true;
    state.banner('ASHFALL — BREATH DRAINING', 'Shelter blocks the storm', 4);
  }
  // The storm passes after a while; dawn clears it.
  if (a.intensity >= 1) {
    a.hold = (a.hold || 0) + dt;
    if (a.hold > 40) endAshfall(state);
  }
}

export function endAshfall(state) {
  state.ashfall.active = false;
  state.ashfall.intensity = 0;
  state.ashfall.hold = 0;
  state.ashfall.peakAnnounced = false;
  state.toast('The ashfall passes — the air clears', 3);
}

export function ashfallWarning(state) {
  if (state.day < 2) return null;
  if (state.ashfall.active) return 'ASHFALL NOW — BREATH ' + Math.round(state.player.breath);
  if (state.ashfallWarning) return 'ASHFALL AT DUSK — BUILD SHELTER';
  return null;
}

// How much of the screen the storm wall covers (0..1), for the renderer.
export function stormCover(state) {
  if (!state.ashfall.active) return 0;
  return Math.min(1, state.ashfall.intensity * 0.85);
}

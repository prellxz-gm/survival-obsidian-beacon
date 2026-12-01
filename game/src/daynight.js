// daynight.js — the 5-day cycle, eruption countdown, phase labels.
// One live day lasts DAY_SECONDS real seconds; staged shots freeze the clock.

export const DAY_SECONDS = 100;
export const TOTAL_DAYS = 5;

export function advanceClock(state, dt) {
  if (state.frozen) return;
  state.dayTime += dt / DAY_SECONDS;
  if (state.dayTime >= 1) {
    state.dayTime -= 1;
    state.day += 1;
    if (state.day > TOTAL_DAYS) state.day = TOTAL_DAYS;
    state.onNewDay(state.day);
  }
}

export function dayPhase(day, dayTime) {
  if (dayTime < 0.08) return 'dawn';
  if (dayTime < 0.45) return 'morning';
  if (dayTime < 0.68) return 'day';
  if (dayTime < 0.82) return 'dusk';
  return 'night';
}

export function phaseLabel(day, dayTime) {
  const p = dayPhase(day, dayTime);
  return 'DAY ' + day + ' — ' + p.toUpperCase();
}

export function eruptionDaysLeft(day) {
  return Math.max(0, TOTAL_DAYS - day);
}

export function eruptionLabel(day) {
  const left = eruptionDaysLeft(day);
  if (left === 0) return 'ERUPTION TODAY';
  return 'ERUPTION IN ' + left + (left === 1 ? ' DAY' : ' DAYS');
}

export function isNight(dayTime) {
  return dayTime >= 0.82 || dayTime < 0.08;
}

export function isDusk(dayTime) {
  return dayTime >= 0.68 && dayTime < 0.82;
}

// Sky palette per phase: [top, horizon] hex colours.
export function skyColors(dayTime) {
  const p = dayPhase(1, dayTime);
  if (p === 'dawn') return ['#2b1a33', '#ff9a4d'];
  if (p === 'morning') return ['#3a2a44', '#e8b48a'];
  if (p === 'day') return ['#4a3448', '#d8c49a'];
  if (p === 'dusk') return ['#241423', '#ff6a2a'];
  return ['#0d0812', '#3a1a2a'];
}

export function daylightFactor(dayTime) {
  // 1 = full daylight, 0 = deep night. Drives the darkness overlay.
  if (dayTime < 0.08) return 0.25 + (dayTime / 0.08) * 0.55;
  if (dayTime < 0.45) return 0.8 + ((dayTime - 0.08) / 0.37) * 0.2;
  if (dayTime < 0.68) return 1.0;
  if (dayTime < 0.82) return 1.0 - ((dayTime - 0.68) / 0.14) * 0.75;
  return 0.25;
}

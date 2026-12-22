// Kart physics: arcade velocity with grip, drift charging through three
// tiers, boost, a single clean spin per hit, and surface drag.
export const TOP_SPEED = 430;

export function makeKart(racer, slot, isPlayer) {
  return {
    racer, isPlayer, x: slot.x, y: slot.y, angle: slot.angle,
    vx: 0, vy: 0, sampleIdx: slot.idx, progress: -14 - Math.floor(0), lap: 1,
    totalProgress: 0, position: 8, finished: false, finishTime: 0,
    drift: 0, driftDir: 0, driftCharge: 0, boost: 0, spin: 0, spinDir: 1,
    shield: 0, glide: 0, samovar: 0, magnet: 0, item: null, roulette: 0,
    aiState: 'GRID', aiSkill: 0.9 + Math.random() * 0.14, aiOffset: 0,
    bestLap: 0, lapStart: 0, lapTimes: [], offTrack: false, surface: 'road',
    steerVis: 0, wheel: 0, hitCooldown: 0, itemTimer: 0, wrongWay: 0,
  };
}

export function speedOf(k) { return Math.hypot(k.vx, k.vy); }
export function forwardSpeed(k) { return k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle); }

// input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(k, input, dt, surface) {
  const r = k.racer;
  k.surface = surface;
  k.offTrack = surface === 'rough';
  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += k.spinDir * 11 * dt;              // exactly one full spin-out
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
    if (k.spin <= 0) { k.spin = 0; k.hitCooldown = 1.2; }  // brief grace, no chain-spin
    k.x += k.vx * dt; k.y += k.vy * dt;
    return;
  }
  if (k.hitCooldown > 0) k.hitCooldown -= dt;
  if (k.boost > 0) k.boost -= dt;
  if (k.shield > 0) k.shield -= dt;
  if (k.glide > 0) k.glide -= dt;
  if (k.samovar > 0) k.samovar -= dt;
  if (k.magnet > 0) k.magnet -= dt;

  const fwd = forwardSpeed(k);
  const spd = speedOf(k);
  // Drift: hold drift while steering at speed. Charge tiers blue→orange→violet.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwd > 150;
  if (wantDrift && k.drift === 0) { k.drift = 1; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
  if (k.drift && (!input.drift || fwd < 90)) {
    if (k.driftCharge > 0.55) k.boost = Math.max(k.boost, 0.55 + Math.min(1.15, k.driftCharge * 0.75));
    k.drift = 0; k.driftCharge = 0;
  }
  if (k.drift) k.driftCharge = Math.min(1.6, k.driftCharge + dt);

  const steerRate = (k.drift ? 3.15 : 2.35) * r.grip;
  const steerAuthority = Math.min(1, Math.abs(fwd) / 130) * (fwd < 0 ? -1 : 1);
  k.angle += input.steer * steerRate * steerAuthority * dt * (k.drift ? 1 : 0.92);
  k.steerVis = input.steer;

  let top = TOP_SPEED * r.speed;
  if (k.boost > 0) top *= 1.38;
  if (k.samovar > 0) top *= 1.24;
  if (k.glide > 0) top *= 1.16;
  if (surface === 'rough' && k.glide <= 0) top *= 0.42;
  if (surface === 'shortcut' && k.glide <= 0) top *= 0.82;

  const ax = Math.cos(k.angle), ay = Math.sin(k.angle);
  if (input.throttle > 0) {
    const power = 330 * r.accel * (k.boost > 0 ? 1.7 : 1);
    k.vx += ax * power * input.throttle * dt;
    k.vy += ay * power * input.throttle * dt;
  } else if (input.throttle < 0) {
    if (fwd > 30) { k.vx -= ax * 520 * dt; k.vy -= ay * 520 * dt; }
    else { k.vx += ax * 190 * input.throttle * dt; k.vy += ay * 190 * input.throttle * dt; }
  }
  // Grip: kill sideways velocity; drifting keeps some slide.
  const fx = ax * fwd, fy = ay * fwd;
  let lx = k.vx - fx, ly = k.vy - fy;
  const gripKeep = Math.pow(k.drift ? 0.24 : 0.0015, dt * r.grip);
  lx *= gripKeep; ly *= gripKeep;
  k.vx = fx + lx; k.vy = fy + ly;
  // Drag toward the surface/boost top speed; reverse capped.
  const now = speedOf(k);
  if (now > top && fwd > 0) { const s = Math.max(top, now - 460 * dt) / now; k.vx *= s; k.vy *= s; }
  if (fwd < -130) { k.vx *= 0.94; k.vy *= 0.94; }
  if (input.throttle === 0) { k.vx *= Math.pow(0.45, dt); k.vy *= Math.pow(0.45, dt); }
  if (surface === 'rough' && k.glide <= 0) { k.vx *= Math.pow(0.35, dt); k.vy *= Math.pow(0.35, dt); }

  k.x += k.vx * dt; k.y += k.vy * dt;
  k.wheel += fwd * dt * 0.06;
  void spd;
}

// One hit = one spin. Shield or samovar eats it; cooldown stops chain hits.
export function hitKart(k, fromX, fromY) {
  if (k.spin > 0 || k.hitCooldown > 0 || k.finished) return 'immune';
  if (k.samovar > 0) return 'immune';
  if (k.shield > 0) { k.shield = 0; k.hitCooldown = 1.0; return 'shielded'; }
  k.spin = 1.05;
  k.spinDir = (k.x - fromX) * Math.sin(k.angle) - (k.y - fromY) * Math.cos(k.angle) >= 0 ? 1 : -1;
  k.drift = 0; k.driftCharge = 0; k.boost = 0;
  return 'spun';
}

export function resetToTrack(k, sample) {
  k.x = sample.x; k.y = sample.y;
  k.angle = Math.atan2(sample.ty, sample.tx);
  k.vx = sample.tx * 60; k.vy = sample.ty * 60;
  k.spin = 0; k.drift = 0; k.driftCharge = 0; k.hitCooldown = 1;
}

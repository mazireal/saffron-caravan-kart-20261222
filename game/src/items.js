// The 9 caravan items: position-weighted rolls (comeback engine), projectiles
// that read before they hit, dropped slicks, bombs, shields and glides.
import { ITEMS } from './config.js';
import { hitKart, forwardSpeed } from './kart.js';

export function rollItem(position, rng = Math.random) {
  const pool = ITEMS.filter((it) => position >= it.from && position <= it.to);
  const weighted = [];
  for (const it of pool) {
    // Tail positions favour the big comeback items.
    const w = (it.id === 'samovar' || it.id === 'carpet' || it.id === 'magnet') ? 2 + (position - 4) : 4;
    for (let i = 0; i < Math.max(1, w); i++) weighted.push(it);
  }
  return weighted[Math.floor(rng() * weighted.length)] ?? ITEMS[0];
}

export function itemById(id) { return ITEMS.find((i) => i.id === id); }

// Returns an event string for sound/particles, or null.
export function useItem(k, world) {
  if (!k.item || k.spin > 0) return null;
  const id = k.item.id; k.item = null;
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  if (id === 'boost') { k.boost = Math.max(k.boost, 1.25); return 'boost'; }
  if (id === 'shield') { k.shield = 9; return 'shield'; }
  if (id === 'carpet') { k.glide = 4.2; k.boost = Math.max(k.boost, 0.8); return 'carpet'; }
  if (id === 'samovar') { k.samovar = 5.5; k.boost = Math.max(k.boost, 1); return 'samovar'; }
  if (id === 'magnet') { k.magnet = 3.2; return 'magnet'; }
  if (id === 'slick') {
    world.slicks.push({ x: k.x - fx * 46, y: k.y - fy * 46, life: 14, owner: k, arm: 0.6 });
    return 'slick';
  }
  if (id === 'shell' || id === 'barrage') {
    const angles = id === 'shell' ? [0] : [-0.34, 0, 0.34];
    for (const off of angles) {
      const a = k.angle + off, sp = Math.max(0, forwardSpeed(k)) + 470;
      world.projectiles.push({ kind: 'shell', x: k.x + Math.cos(a) * 40, y: k.y + Math.sin(a) * 40,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4.5, owner: k, arm: 0.25, bounces: 3 });
    }
    return 'shell';
  }
  if (id === 'bomb') {
    const sp = Math.max(0, forwardSpeed(k)) + 380;
    world.projectiles.push({ kind: 'bomb', x: k.x + fx * 42, y: k.y + fy * 42,
      vx: fx * sp, vy: fy * sp, life: 1.15, owner: k, arm: 0.3, bounces: 0 });
    return 'bomb';
  }
  return null;
}

// Advance projectiles/slicks; events pushed as {type,x,y,kart,result}.
export function stepItems(world, dt, surfaceOf) {
  const events = [];
  for (const p of world.projectiles) {
    p.life -= dt; if (p.arm > 0) p.arm -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'shell' && surfaceOf(p.x, p.y) === 'rough' && p.bounces > 0) {
      // Ricochet: reflect roughly back toward the road centre line normal.
      const s = world.nearest(p.x, p.y);
      const nx = (s.sample.x - p.x), ny = (s.sample.y - p.y), nl = Math.hypot(nx, ny) || 1;
      const dot = (p.vx * nx / nl + p.vy * ny / nl);
      if (dot < 0) { p.vx -= 2 * dot * nx / nl; p.vy -= 2 * dot * ny / nl; p.bounces--; events.push({ type: 'ricochet', x: p.x, y: p.y }); }
    }
    if (p.kind === 'bomb' && p.life <= 0) {
      events.push({ type: 'explode', x: p.x, y: p.y });
      for (const k of world.karts) {
        if (Math.hypot(k.x - p.x, k.y - p.y) < 118) {
          const res = hitKart(k, p.x, p.y);
          if (res !== 'immune') events.push({ type: res, x: k.x, y: k.y, kart: k });
        }
      }
      p.dead = true; continue;
    }
    for (const k of world.karts) {
      if (k === p.owner && p.arm > 0) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) < 34) {
        const res = hitKart(k, p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        if (res !== 'immune') { events.push({ type: res, x: k.x, y: k.y, kart: k }); p.dead = true; }
        break;
      }
    }
    if (p.life <= 0) p.dead = true;
  }
  world.projectiles = world.projectiles.filter((p) => !p.dead);
  for (const s of world.slicks) {
    s.life -= dt; if (s.arm > 0) s.arm -= dt;
    for (const k of world.karts) {
      if (k === s.owner && s.arm > 0) continue;
      if (k.glide > 0) continue;
      if (Math.hypot(k.x - s.x, k.y - s.y) < 36) {
        const res = hitKart(k, s.x, s.y + 10);
        if (res !== 'immune') events.push({ type: res, x: k.x, y: k.y, kart: k });
      }
    }
  }
  world.slicks = world.slicks.filter((s) => s.life > 0);
  return events;
}

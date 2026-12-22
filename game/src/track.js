// Track geometry: a closed Catmull-Rom spline sampled into a racing line.
// Progress, surface (road / shortcut / rough), item rows and boost pads all
// read from the same samples, so what you see is exactly what you drive on.
export const ROAD_HALF = 92;        // half the road width, world units
export const SHORTCUT_HALF = 46;    // the cut is narrower and rougher

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def) {
  // Control points are authored compact, then scaled up so a lap is a real
  // ~20 second lap at kart speed, not a 12-second loop.
  const pts = def.points.map(([x, y]) => [x * 1.55, y * 1.55]);
  const n = pts.length, per = 50, samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      samples.push({ x, y, tx: 0, ty: 0, curve: 0 });
    }
  }
  const m = samples.length;
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = samples[i], b = samples[(i + 1) % m], c = samples[(i + 8) % m];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    a.tx = dx / d; a.ty = dy / d; length += d;
    // Curvature ahead: how much the heading turns over the next samples.
    const hx = c.x - a.x, hy = c.y - a.y, hl = Math.hypot(hx, hy) || 1;
    a.curve = 1 - (a.tx * hx / hl + a.ty * hy / hl);
  }
  const at = (frac) => samples[Math.floor(frac * m) % m];
  const idx = (frac) => Math.floor(frac * m) % m;
  // Shortcut chord between two control-point neighbourhoods.
  const sA = samples[(def.shortcut[0] * per + 18) % m];
  const sB = samples[(def.shortcut[1] * per + 32) % m];
  const boxes = [];
  for (const f of def.boxes) {
    const c = at(f), i = idx(f);
    for (const off of [-52, 0, 52]) boxes.push({ x: c.x - c.ty * off, y: c.y + c.tx * off, taken: 0, row: f, idx: i });
  }
  const pads = def.pads.map((f) => { const c = at(f); return { x: c.x, y: c.y, tx: c.tx, ty: c.ty, idx: idx(f) }; });
  return { def, samples, length, boxes, pads, shortcut: { ax: sA.x, ay: sA.y, bx: sB.x, by: sB.y, name: def.shortcutName } };
}

// Nearest sample near a hint index (karts move continuously, so a window
// search is exact and cheap); falls back to a full scan after a reset.
export function nearestSample(track, x, y, hint) {
  const s = track.samples, m = s.length;
  let best = hint ?? 0, bd = Infinity;
  const scan = (i) => { const dx = s[i].x - x, dy = s[i].y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } };
  if (hint == null) { for (let i = 0; i < m; i++) scan(i); }
  else for (let k = -70; k <= 90; k++) scan((hint + k + m * 2) % m);
  return { idx: best, dist: Math.sqrt(bd), sample: s[best] };
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// 'road' | 'shortcut' | 'rough' — rough ground drags hard unless gliding.
export function surfaceAt(track, x, y, nearDist) {
  if (nearDist <= ROAD_HALF) return 'road';
  const sc = track.shortcut;
  if (distToSegment(x, y, sc.ax, sc.ay, sc.bx, sc.by) <= SHORTCUT_HALF) return 'shortcut';
  return 'rough';
}

export function gridSlot(track, place) {
  // Two columns behind the finish line (sample 0), leader at the front.
  const m = track.samples.length;
  const row = Math.floor(place / 2), col = place % 2 === 0 ? -38 : 38;
  const idx = (m - 14 - row * 16) % m, s = track.samples[idx];
  return { x: s.x - s.ty * col, y: s.y + s.tx * col, angle: Math.atan2(s.ty, s.tx), idx };
}

export function racingLinePoint(track, idx, lateral) {
  const s = track.samples[((idx % track.samples.length) + track.samples.length) % track.samples.length];
  return { x: s.x - s.ty * lateral, y: s.y + s.tx * lateral, tx: s.tx, ty: s.ty, curve: s.curve };
}

// AI racers with named, readable states. The state tag floats over each AI
// kart in the race, so you can see a rival switch to DEFEND or SHORTCUT.
// States: CRUISE · CHASE (mild rubber-band) · ITEM-HUNT · DEFEND ·
// SHORTCUT · RECOVER · FINISH.
import { racingLinePoint } from './track.js';
import { forwardSpeed } from './kart.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function aiInput(k, world, dt) {
  const track = world.track;
  if (k.finished) { k.aiState = 'FINISH'; return { throttle: 0.55, steer: steerToward(k, aheadPoint(k, world, 26, 0)), drift: false }; }
  if (k.spin > 0) { k.aiState = 'RECOVER'; return { throttle: 0, steer: 0, drift: false }; }

  const gap = world.leaderProgress - k.totalProgress;   // samples behind leader
  let state = 'CRUISE';
  if (gap > 130) state = 'CHASE';
  // Item hunt: no item and a live box row is just ahead.
  let huntBox = null;
  if (!k.item && k.roulette <= 0) {
    for (const b of track.boxes) {
      if (b.taken > 0) continue;
      const aheadBy = ((b.idx - k.sampleIdx) % track.samples.length + track.samples.length) % track.samples.length;
      const d = Math.hypot(b.x - k.x, b.y - k.y);
      if (d < 420 && aheadBy > 2 && aheadBy < 46) { huntBox = b; break; }
    }
    if (huntBox) state = 'ITEM-HUNT';
  }
  // Defend: holding a shield/slick/shell with a rival close behind.
  const rivalBehind = world.karts.some((o) => o !== k && !o.finished &&
    (k.totalProgress - o.totalProgress) > 0 && (k.totalProgress - o.totalProgress) < 42);
  if (k.item && ['shield', 'slick', 'shell'].includes(k.item.id) && rivalBehind && k.position <= 3) state = 'DEFEND';
  // Shortcut: two named rivals know the cut and take it when it is near.
  const sc = track.shortcut;
  const cutDx = sc.ax - k.x, cutDy = sc.ay - k.y, cutDist = Math.hypot(cutDx, cutDy) || 1;
  const headingToCut = (Math.cos(k.angle) * cutDx + Math.sin(k.angle) * cutDy) / cutDist;
  const nearCut = cutDist < 560 && headingToCut > 0.25;
  const knowsCut = ['SARA', 'KAVEH', 'NARENJ'].includes(k.racer.name);
  if (knowsCut && nearCut && k.surface !== 'shortcut' && world.raceTime > 4) state = 'SHORTCUT';
  if (k.surface === 'shortcut') state = 'SHORTCUT';
  k.aiState = state;

  // Target point on the racing line, offset by personality + avoidance.
  const look = 20 + Math.min(26, forwardSpeed(k) * 0.055);
  let lateral = k.aiOffset;
  for (const o of world.karts) {
    if (o === k) continue;
    const d = Math.hypot(o.x - k.x, o.y - k.y);
    if (d < 86) lateral += (k.x - o.x) * 0.35;
  }
  lateral = Math.max(-58, Math.min(58, lateral));
  let target = aheadPoint(k, world, look, lateral);
  if (state === 'ITEM-HUNT' && huntBox) target = huntBox;
  if (state === 'SHORTCUT' && k.surface !== 'shortcut') target = { x: (sc.ax + sc.bx) / 2, y: (sc.ay + sc.by) / 2 };
  if (state === 'SHORTCUT' && k.surface === 'shortcut') target = { x: sc.bx, y: sc.by };

  const steer = steerToward(k, target);
  // Brake for curvature ahead; braver karts brake later.
  const ahead = racingLinePoint(track, k.sampleIdx + 34, 0);
  const curve = Math.max(ahead.curve, racingLinePoint(track, k.sampleIdx + 18, 0).curve);
  let throttle = 1;
  const spd = forwardSpeed(k);
  const cornerSpeed = (330 - curve * 900) * k.aiSkill + 90;
  if (spd > cornerSpeed && curve > 0.06) throttle = spd > cornerSpeed + 90 ? -0.55 : 0.15;
  if (Math.abs(angleDiff(Math.atan2(target.y - k.y, target.x - k.x), k.angle)) > 1.15 && spd > 170) throttle = -0.4;
  // Rubber-band, kept honest and small: the tail gains a little, the leader
  // never slows below their own pace. CHASE is visible, not magic.
  if (state === 'CHASE') throttle = 1;
  const drift = Math.abs(steer) > 0.72 && spd > 250 && curve > 0.05;
  void dt;
  return { throttle, steer, drift };
}

function aheadPoint(k, world, look, lateral) {
  return racingLinePoint(world.track, k.sampleIdx + Math.round(look), lateral);
}
function steerToward(k, target) {
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  return Math.max(-1, Math.min(1, angleDiff(want, k.angle) * 2.1));
}

// When an AI decides to fire its item, by state and geometry.
export function aiWantsItem(k, world) {
  if (!k.item || k.spin > 0 || k.roulette > 0) return false;
  k.itemTimer -= 1 / 60;
  if (k.itemTimer > 0) return false;
  const id = k.item.id;
  const ahead = world.karts.filter((o) => o !== k && o.totalProgress > k.totalProgress && o.totalProgress - k.totalProgress < 60);
  const behind = world.karts.filter((o) => o !== k && k.totalProgress - o.totalProgress > 0 && k.totalProgress - o.totalProgress < 40);
  if (id === 'shield') return ahead.length + behind.length > 0 || k.position === 1;
  if (id === 'slick') return behind.length > 0;
  if (id === 'shell' || id === 'barrage' || id === 'bomb') return ahead.length > 0;
  if (id === 'boost' || id === 'carpet' || id === 'samovar' || id === 'magnet') {
    const straight = racingLinePoint(world.track, k.sampleIdx + 30, 0).curve < 0.05;
    return straight || k.surface === 'rough';
  }
  return true;
}

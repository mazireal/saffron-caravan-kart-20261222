// Deterministic screenshot staging (?shot=cover|grid|menu|finish&seed=1).
// Each shot is a real render of the game's own code, posed at the moment
// that proves the most: the cover is the densest mid-race frame.
import { racingLinePoint } from './track.js';
import { itemById } from './items.js';

export function parseShot() {
  const q = new URLSearchParams(location.search);
  return q.get('shot');
}

// Pose karts along the racing line around a centre sample.
function poseField(world, centreIdx, spread, lap) {
  const m = world.track.samples.length;
  world.karts.forEach((k, i) => {
    const idx = centreIdx - i * spread;
    const lateral = [-42, 38, -18, 52, -56, 14, -34, 44][i];
    const p = racingLinePoint(world.track, idx, lateral);
    const ahead = racingLinePoint(world.track, idx + 12, lateral);
    k.x = p.x; k.y = p.y;
    k.angle = Math.atan2(ahead.y - p.y, ahead.x - p.x);
    k.vx = Math.cos(k.angle) * (330 - i * 14);
    k.vy = Math.sin(k.angle) * (330 - i * 14);
    k.sampleIdx = ((idx % m) + m) % m;
    k.prevIdx = k.sampleIdx;
    k.totalProgress = (lap - 1) * m + k.sampleIdx - (k.sampleIdx > centreIdx + 200 ? m : 0);
    k.lap = lap;
    k.position = i + 1;
    k.aiState = ['CHASE', 'DEFEND', 'CRUISE', 'ITEM-HUNT', 'SHORTCUT', 'CRUISE', 'CHASE', 'RECOVER'][i];
    k.steerVis = [0.7, -0.4, 0.2, 0.6, -0.7, 0.1, 0.5, -0.2][i];
  });
  // Player sits 3rd in the thick of it, drifting with a charged boost.
  const order = [2, 0, 1, 3, 4, 5, 6, 7];
  const posed = order.map((i) => world.karts[i]);
  world.karts.forEach((k, i) => { Object.assign(k, {}); void i; });
  return posed;
}

export function stageShot(world, name, api) {
  const m = world.track.samples.length;
  if (name === 'menu') {
    api.toMenu();
    return;
  }
  if (name === 'grid') {
    api.startRace(0, null, true);
    world.state = 'countdown';
    world.countdown = 2.4;
    world.cam.zoom = 0.66;
    const s = world.track.samples[6];
    world.cam.x = s.x; world.cam.y = s.y;
    world.karts.forEach((k) => { k.aiState = 'GRID'; });
    return;
  }
  if (name === 'finish') {
    api.startRace(3, null, true);
    poseField(world, 26, 13, 3);
    world.state = 'results';
    world.raceTime = 71.4;
    const times = [63.2, 65.9, 67.1, 69.6, 70.3, 72.8, 75.2, 78.5];
    // Player crosses first.
    const order = [world.karts[0], ...world.karts.slice(1)];
    order.forEach((k, i) => {
      k.position = i + 1; k.finished = true; k.finishTime = times[i];
      k.bestLap = 19.4 + i * 0.7; k.lap = 3; k.aiState = 'FINISH';
    });
    const p = world.karts[0];
    p.x = world.track.samples[4].x; p.y = world.track.samples[4].y;
    p.angle = Math.atan2(world.track.samples[4].ty, world.track.samples[4].tx);
    world.cam.x = p.x; world.cam.y = p.y; world.cam.zoom = 0.8;
    for (let i = 0; i < 90; i++) {
      const a = i * 2.39996, r = 60 + (i % 9) * 34;
      world.particles.spawn(p.x + Math.cos(a) * r, p.y - 130 + Math.sin(a) * r * 0.6,
        Math.cos(a) * 40, 60 + (i % 5) * 26, 2.4, 6, ['#ffd23f', '#e63950', '#2ec4b6', '#f15bb5'][i % 4], 'confetti');
    }
    return;
  }
  // COVER: densest mid-race frame on the saffron fields, lap 2, item row,
  // drift boost charged, shell + slick + bomb in play, field bunched.
  api.startRace(0, null, true);
  const centre = Math.floor(m * 0.365);
  world.state = 'race';
  world.raceTime = 44.7;
  // Explicit race order along the line: leader ahead, player 3rd mid-drift,
  // the rest strung through the bend so every kart reads separately.
  const poses = [
    { off: -10, lat: -20, pos: 3, state: 'YOU' },
    { off: 24, lat: 30, pos: 1, state: 'DEFEND' },
    { off: 7, lat: 46, pos: 2, state: 'CRUISE' },
    { off: -27, lat: 34, pos: 4, state: 'ITEM-HUNT' },
    { off: -44, lat: -38, pos: 5, state: 'SHORTCUT' },
    { off: -61, lat: 26, pos: 6, state: 'CHASE' },
    { off: -78, lat: -30, pos: 7, state: 'CRUISE' },
    { off: -95, lat: 40, pos: 8, state: 'RECOVER' },
  ];
  world.karts.forEach((k, i) => {
    const pose = poses[i], idx = centre + pose.off;
    const p = racingLinePoint(world.track, idx, pose.lat);
    k.x = p.x; k.y = p.y;
    k.angle = Math.atan2(p.ty, p.tx);
    k.vx = p.tx * (356 - pose.pos * 7); k.vy = p.ty * (356 - pose.pos * 7);
    k.sampleIdx = idx; k.prevIdx = idx;
    k.totalProgress = m + idx;
    k.position = pose.pos; k.lap = 2; k.aiState = pose.state;
    k.steerVis = [0.85, -0.3, 0.2, 0.6, -0.7, 0.4, -0.2, 0.5][i];
  });
  const player = world.karts[0];
  const pp = racingLinePoint(world.track, centre - 10, -20);
  player.angle = Math.atan2(pp.ty, pp.tx) + 0.42;
  player.vx = Math.cos(player.angle - 0.3) * 392;
  player.vy = Math.sin(player.angle - 0.3) * 392;
  player.bestLap = 20.8;
  player.drift = 1; player.driftDir = 1; player.driftCharge = 1.18;
  player.item = itemById('bomb');
  world.karts[1].boost = 0.9; world.karts[1].item = itemById('shield'); world.karts[1].shield = 5;
  world.karts[2].item = itemById('shell');
  world.karts[3].item = itemById('boost');
  world.karts[5].samovar = 3;
  // Live hazards in frame, reading before they hit.
  const shellAt = racingLinePoint(world.track, centre + 20, 8);
  world.projectiles.push({ kind: 'shell', x: shellAt.x, y: shellAt.y, vx: shellAt.tx * 520, vy: shellAt.ty * 520, life: 3, owner: world.karts[2], arm: 0, bounces: 2 });
  const bombAt = racingLinePoint(world.track, centre + 52, -34);
  world.projectiles.push({ kind: 'bomb', x: bombAt.x, y: bombAt.y, vx: bombAt.tx * 300, vy: bombAt.ty * 300, life: 0.8, owner: world.karts[4], arm: 0, bounces: 0 });
  const slickAt = racingLinePoint(world.track, centre - 52, 30);
  world.slicks.push({ x: slickAt.x, y: slickAt.y, life: 10, owner: world.karts[1], arm: 0 });
  // Drift smoke + sparks + skid marks behind the player.
  for (let i = 0; i < 26; i++) {
    const back = i * 7;
    world.particles.spawn(player.x - Math.cos(player.angle) * back + Math.sin(i * 2.4) * 16,
      player.y - Math.sin(player.angle) * back + Math.cos(i * 2.1) * 16,
      -player.vx * 0.12, -player.vy * 0.12, 0.9, 9 + (i % 5) * 3, i % 3 ? '#c77dff' : '#e8eaf2', i % 3 ? 'dot' : 'smoke');
    if (i % 2 === 0) world.particles.skid(player.x - Math.cos(player.angle) * back, player.y - Math.sin(player.angle) * back + 18, player.angle);
  }
  world.banner = { text: 'LAP 2/3', sub: '', until: 1e9, color: '#ffd23f' };
  world.cam.x = pp.x + pp.tx * 30;
  world.cam.y = pp.y + pp.ty * 30 - 110;
  world.cam.zoom = 0.76;
  world.shotFreeze = true;
}

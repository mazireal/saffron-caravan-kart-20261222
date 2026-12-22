// Saffron Caravan Kart — game loop and race direction.
// States: menu → countdown (grid) → race → results, with cup progression
// across tracks. 4 tracks · 8 racers · 9 items · 3 cups · 3 laps.
import { RACERS, TRACKS, CUPS, POINTS } from './config.js';
import { buildTrack, nearestSample, surfaceAt, gridSlot } from './track.js';
import { makeKart, stepKart, hitKart, resetToTrack, forwardSpeed } from './kart.js';
import { aiInput, aiWantsItem } from './ai.js';
import { rollItem, useItem, stepItems } from './items.js';
import { Particles, driftTierColor } from './particles.js';
import { SoundBank } from './sound.js';
import { Input } from './input.js';
import { drawWorld, drawHUD, drawMenu, drawCountdown, drawResults, MENU_LAYOUT, RESULT_LAYOUT, W, H } from './render.js';
import { parseShot, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();

const world = {
  state: 'menu', track: buildTrack(TRACKS[0]), karts: [], projectiles: [], slicks: [],
  particles: new Particles(), raceTime: 0, countdown: 0, banner: null,
  cam: { x: 0, y: 0, zoom: 0.9 }, leaderProgress: 0, paused: false, shotFreeze: false,
  nearest(x, y) { return nearestSample(this.track, x, y, null); },
};
let sel = { mode: 'single', track: 0, cup: 0 };
let cupState = null;
let nowSec = 0;

function banner(text, sub, color = '#ffd23f', secs = 2.2) {
  world.banner = { text, sub, color, until: nowSec + secs };
}

function startRace(trackIndex, cup, silent = false) {
  world.track = buildTrack(TRACKS[trackIndex]);
  world.projectiles = []; world.slicks = [];
  world.particles = new Particles();
  world.raceTime = 0; world.banner = null; world.paused = false; world.shotFreeze = false;
  const m = world.track.samples.length;
  const gridPlaces = [2, 0, 1, 3, 4, 5, 6, 7];   // player starts 3rd, in the fight
  world.karts = RACERS.map((r, i) => {
    const slot = gridSlot(world.track, gridPlaces[i]);
    const k = makeKart(r, slot, i === 0);
    k.prevIdx = slot.idx;
    k.totalProgress = slot.idx - m;
    k.position = gridPlaces[i] + 1;
    k.aiOffset = [-34, 30, -12, 44, -48, 18, -26, 38][i];
    k.itemTimer = 1 + i * 0.4;
    return k;
  });
  const p = world.karts[0];
  world.cam.x = p.x; world.cam.y = p.y; world.cam.zoom = 0.92;
  world.state = 'countdown';
  world.countdown = 3.6;
  world.countBeep = 4;
  if (!silent) sound.play('count');
  void cup;
}

function toMenu() {
  world.state = 'menu';
  world.track = buildTrack(TRACKS[sel.mode === 'cup' ? CUPS[sel.cup].tracks[0] : sel.track]);
  world.karts = [];
  cupState = null;
}

function startSelected() {
  sound.ensure(); sound.play('click');
  if (sel.mode === 'cup') {
    const cup = CUPS[sel.cup];
    cupState = { name: cup.name, tracks: cup.tracks, raceIndex: 0, points: {}, done: false };
    startRace(cup.tracks[0], cupState);
  } else {
    cupState = null;
    startRace(sel.track, null);
  }
}

function finishRace() {
  world.state = 'results';
  sound.play('fanfare');
  sound.setEngine(0, false);
  const p = world.karts[0];
  world.particles.confetti(p.x, p.y - 60, 90);
  if (cupState) {
    for (const k of world.karts) {
      cupState.points[k.racer.name] = (cupState.points[k.racer.name] ?? 0) + POINTS[k.position - 1];
    }
    cupState.done = cupState.raceIndex >= cupState.tracks.length - 1;
  }
}

function updatePositions() {
  const sorted = [...world.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  world.leaderProgress = sorted[0]?.totalProgress ?? 0;
}

function stepRace(dt) {
  world.raceTime += dt;
  const track = world.track, m = track.samples.length, laps = track.def.laps;
  for (const b of track.boxes) if (b.taken > 0) b.taken -= dt;

  for (const k of world.karts) {
    let inp;
    if (k.isPlayer) {
      inp = input.kartInput(W);
      if ((input.hit('KeyE', 'Enter') || input.mouse.clicked) && k.item) fireItem(k);
      if (input.hit('KeyR')) { resetToTrack(k, track.samples[k.sampleIdx]); banner('BACK ON TRACK', '', '#ffffff', 1); }
    } else {
      inp = aiInput(k, world, dt);
      if (aiWantsItem(k, world)) fireItem(k);
    }
    const wasDrift = k.drift, wasCharge = k.driftCharge;
    const near = nearestSample(track, k.x, k.y, k.sampleIdx);
    const surface = surfaceAt(track, k.x, k.y, near.dist);
    stepKart(k, inp, dt, surface);
    if (wasDrift && !k.drift && wasCharge > 0.55 && k.isPlayer) sound.play('driftBoost');

    // Progress unwrap + laps
    const near2 = nearestSample(track, k.x, k.y, k.sampleIdx);
    let delta = near2.idx - k.prevIdx;
    if (delta < -m / 2) delta += m;
    if (delta > m / 2) delta -= m;
    k.prevIdx = near2.idx; k.sampleIdx = near2.idx;
    if (!k.finished) k.totalProgress += delta;
    const newLap = Math.max(1, Math.floor(k.totalProgress / m) + 1);
    if (newLap > k.lap && !k.finished) {
      const lapTime = world.raceTime - k.lapStart;
      if (k.lapStart > 0 && lapTime > 10) {
        k.lapTimes.push(lapTime);
        if (!k.bestLap || lapTime < k.bestLap) k.bestLap = lapTime;
      }
      k.lapStart = world.raceTime;
      k.lap = newLap;
      if (k.isPlayer) {
        if (newLap === laps) { banner('FINAL LAP!', 'cross first — the samovar is watching', '#e63950', 2.6); sound.play('finalLap'); }
        else if (newLap <= laps) { banner(`LAP ${newLap}/${laps}`, '', '#ffd23f', 1.8); sound.play('lap'); }
      }
    }
    if (!k.finished && k.totalProgress >= laps * m) {
      k.finished = true; k.finishTime = world.raceTime;
      if (k.isPlayer) {
        updatePositions();
        banner(k.position === 1 ? '🏆 FIRST!' : `FINISHED ${k.position}`, '', '#ffd23f', 3);
        setTimeout(() => { if (world.state === 'race') finishRace(); }, 1600);
      }
    }
    k.wrongWay = (forwardSpeed(k) > 60 && delta < 0) ? k.wrongWay + dt : 0;
    // Stuck recovery: an AI wedged on rough ground for 2.2s is put back on
    // the racing line (the player has R, and the same rescue after 4s).
    if (!k.finished && world.raceTime > 3 && Math.abs(forwardSpeed(k)) < 28 && k.spin <= 0) k.stuck = (k.stuck ?? 0) + dt;
    else k.stuck = 0;
    if (k.stuck > (k.isPlayer ? 4 : 2.2)) {
      resetToTrack(k, track.samples[k.sampleIdx]);
      k.stuck = 0;
      world.particles.burst(k.x, k.y, 14, '#ffffff', 150, 0.45, 5);
      if (!k.isPlayer) world.particles.callout(k.x, k.y - 66, 'RECOVER', '#ffffff');
    }

    // Item boxes
    if (!k.item && k.roulette <= 0 && k.spin <= 0) {
      for (const b of track.boxes) {
        if (b.taken > 0) continue;
        if (Math.hypot(b.x - k.x, b.y - k.y) < 40) {
          b.taken = 6; k.roulette = 0.9;
          world.particles.burst(b.x, b.y, 16, '#ffb703', 160, 0.5, 5);
          if (k.isPlayer) sound.play('pickup');
          break;
        }
      }
    }
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) {
        k.item = rollItem(k.position);
        k.itemTimer = 1.6 + Math.random() * 3.2;
        if (k.isPlayer) world.particles.callout(k.x, k.y - 70, k.item.name, k.item.color);
      }
    }
    // Boost pads
    k.padCd = Math.max(0, (k.padCd ?? 0) - dt);
    if (k.padCd <= 0) for (const pad of track.pads) {
      if (Math.hypot(pad.x - k.x, pad.y - k.y) < 74) {
        k.boost = Math.max(k.boost, 0.95); k.padCd = 1.2;
        world.particles.burst(k.x, k.y, 14, '#ffb703', 200, 0.45, 5);
        if (k.isPlayer) { sound.play('boost'); world.particles.callout(k.x, k.y - 70, 'BOOST!', '#ffb703'); }
        break;
      }
    }
    // Date magnet: pull toward the kart ahead (comeback, capped)
    if (k.magnet > 0) {
      const ahead = world.karts.filter((o) => o !== k && o.totalProgress > k.totalProgress)
        .sort((a, b) => a.totalProgress - b.totalProgress)[0];
      if (ahead) {
        const dx = ahead.x - k.x, dy = ahead.y - k.y, d = Math.hypot(dx, dy) || 1;
        if (d < 620) { k.vx += dx / d * 300 * dt; k.vy += dy / d * 300 * dt; }
      }
    }
    emitKartParticles(k, dt);
  }

  // Kart-on-kart: shove apart; a samovar kart spins what it bumps.
  for (let i = 0; i < world.karts.length; i++) for (let j = i + 1; j < world.karts.length; j++) {
    const a = world.karts[i], b = world.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 52) {
      const push = (52 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rel = Math.abs((a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
      if (rel > 130) world.particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 10, '#ffffff', 150, 0.4, 4);
      if (a.samovar > 0) onHit(b, a.x, a.y);
      if (b.samovar > 0) onHit(a, b.x, b.y);
    }
  }

  const events = stepItems(world, dt, (x, y) => surfaceAt(track, x, y, nearestSample(track, x, y, null).dist));
  for (const e of events) {
    if (e.type === 'explode') { world.particles.burst(e.x, e.y, 42, '#e63950', 320, 0.8, 7); world.particles.burst(e.x, e.y, 24, '#ffb703', 220, 0.6, 6); sound.play('explode'); world.particles.addShake(7); }
    else if (e.type === 'spun') { world.particles.burst(e.x, e.y, 22, '#ffffff', 220, 0.6, 6); world.particles.callout(e.x, e.y - 66, 'SPUN!', '#e63950'); sound.play('hit'); if (e.kart?.isPlayer) world.particles.addShake(9); }
    else if (e.type === 'shielded') { world.particles.burst(e.x, e.y, 20, '#2ec4b6', 200, 0.55, 5); world.particles.callout(e.x, e.y - 66, 'SHIELD SAVED!', '#2ec4b6'); sound.play('shieldBreak'); }
    else if (e.type === 'ricochet') world.particles.burst(e.x, e.y, 7, '#7bc950', 130, 0.35, 4);
  }
  updatePositions();
  // Race ends when the player is done and the field settles, or all finish.
  if (world.karts.every((k) => k.finished) && world.state === 'race') finishRace();
}

function onHit(k, fromX, fromY) {
  const res = hitKart(k, fromX, fromY);
  if (res === 'spun') { world.particles.callout(k.x, k.y - 66, 'BUMPED!', '#ffd23f'); sound.play('hit'); }
  if (res === 'shielded') sound.play('shieldBreak');
}

function fireItem(k) {
  const ev = useItem(k, world);
  if (!ev) return;
  if (k.isPlayer || Math.hypot(k.x - world.karts[0].x, k.y - world.karts[0].y) < 700) {
    if (ev === 'boost' || ev === 'carpet' || ev === 'samovar') sound.play('boost');
    else if (ev === 'shell') sound.play('shell');
    else if (ev === 'bomb') sound.play('shell');
  }
  if (ev === 'boost') world.particles.burst(k.x, k.y, 18, '#ffb703', 220, 0.5, 6);
  if (ev === 'samovar') world.particles.callout(k.x, k.y - 70, 'GOLDEN SAMOVAR!', '#ffd23f');
  if (ev === 'carpet') world.particles.callout(k.x, k.y - 70, 'FLYING CARPET!', '#c77dff');
  if (ev === 'magnet') world.particles.callout(k.x, k.y - 70, 'DATE MAGNET!', '#ff8c42');
  k.itemTimer = 1;
}

function emitKartParticles(k, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  if (k.drift && Math.random() < 0.85) {
    world.particles.spawn(k.x - fx * 30, k.y - fy * 30, -k.vx * 0.15, -k.vy * 0.15, 0.55, 6, driftTierColor(k.driftCharge));
    if (Math.random() < 0.5) world.particles.skid(k.x - fx * 26 - fy * 18, k.y - fy * 26 + fx * 18, k.angle);
  }
  if (k.boost > 0 && Math.random() < 0.9) {
    world.particles.spawn(k.x - fx * 44, k.y - fy * 44, -fx * 160, -fy * 160, 0.4, 8, Math.random() > 0.5 ? '#ffb703' : '#ff8c42');
  }
  if (k.offTrack && forwardSpeed(k) > 90 && Math.random() < 0.7) {
    world.particles.spawn(k.x - fx * 26, k.y - fy * 26, -k.vx * 0.2, -k.vy * 0.2, 0.8, 11, '#c9b18c', 'smoke');
  }
  if (k.spin > 0 && Math.random() < 0.8) {
    world.particles.spawn(k.x + Math.cos(nowSec * 14) * 34, k.y - 34 + Math.sin(nowSec * 14) * 10, 0, -30, 0.5, 5, '#ffd23f');
  }
  void dt;
}

function clickIn(rect) {
  return input.mouse.clicked && input.mouse.x >= rect.x && input.mouse.x <= rect.x + rect.w &&
    input.mouse.y >= rect.y && input.mouse.y <= rect.y + rect.h;
}

function stepMenu() {
  for (let i = 0; i < 4; i++) if (input.hit(`Digit${i + 1}`)) { sel = { ...sel, mode: 'single', track: i }; world.track = buildTrack(TRACKS[i]); sound.ensure(); sound.play('click'); }
  for (const card of MENU_LAYOUT.tracks) if (clickIn(card)) {
    sel = { ...sel, mode: 'single', track: card.index };
    world.track = buildTrack(TRACKS[card.index]); sound.ensure(); sound.play('click');
  }
  for (const card of MENU_LAYOUT.cups) if (clickIn(card)) {
    sel = { ...sel, mode: 'cup', cup: card.index };
    world.track = buildTrack(TRACKS[CUPS[card.index].tracks[0]]); sound.ensure(); sound.play('click');
  }
  if (clickIn(MENU_LAYOUT.start) || input.hit('Enter', 'Space')) startSelected();
}

function stepResults() {
  const next = () => {
    sound.ensure(); sound.play('click');
    if (cupState && !cupState.done) {
      cupState.raceIndex++;
      startRace(cupState.tracks[cupState.raceIndex], cupState);
    } else if (cupState && cupState.done) {
      toMenu();
    } else startRace(sel.track, null);
  };
  if (clickIn(RESULT_LAYOUT.next) || input.hit('Enter', 'Space')) next();
  if (clickIn(RESULT_LAYOUT.menu) || input.hit('Escape')) toMenu();
}

let last = performance.now();
let shotFrames = 0;
const shot = parseShot();
if (shot) {
  sel = { mode: 'single', track: shot === 'finish' ? 3 : 0, cup: 0 };
  stageShot(world, shot, { startRace, toMenu });
} else {
  toMenu();
}

function frame(t) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (t - last) / 1000);
  last = t;
  nowSec = t / 1000;
  if (input.hit('KeyM')) { sound.ensure(); banner(sound.toggleMute() ? 'MUTED' : 'SOUND ON', '', '#ffffff', 1); }

  if (!world.shotFreeze) {
    if (world.state === 'menu') stepMenu();
    else if (world.state === 'countdown') {
      world.countdown -= dt;
      const n = Math.ceil(world.countdown - 0.6);
      if (n < world.countBeep && n >= 1) { world.countBeep = n; sound.play('count'); }
      if (world.countdown <= 0.6 && world.countBeep > 0) { world.countBeep = 0; sound.play('go'); banner('GO!', 'drift corners · grab ? crates · find the shortcut', '#2ec4b6', 1.6); }
      if (world.countdown <= 0) {
        world.state = 'race';
        for (const k of world.karts) k.lapStart = 0;
      }
      // Grid revving: karts shiver, camera eases in.
      world.cam.zoom += (0.92 - world.cam.zoom) * dt * 1.4;
      const p = world.karts[0];
      world.cam.x += (p.x - world.cam.x) * dt * 2.2;
      world.cam.y += (p.y - world.cam.y) * dt * 2.2;
    } else if (world.state === 'race') {
      if (input.hit('KeyP', 'Escape')) world.paused = !world.paused;
      if (!world.paused) {
        stepRace(dt);
        const p = world.karts[0];
        const look = 0.42;
        world.cam.x += ((p.x + p.vx * look) - world.cam.x) * Math.min(1, dt * 5);
        world.cam.y += ((p.y + p.vy * look) - world.cam.y) * Math.min(1, dt * 5);
        const targetZoom = p.boost > 0 ? 0.84 : 0.92;
        world.cam.zoom += (targetZoom - world.cam.zoom) * dt * 2.4;
        sound.setEngine(Math.min(1, Math.abs(forwardSpeed(p)) / 560), true);
        sound.music(dt, true);
      }
    } else if (world.state === 'results') {
      stepResults();
      for (const k of world.karts) {
        const inp = k.isPlayer ? { throttle: 0.4, steer: 0, drift: false } : aiInput(k, world, dt);
        stepKart(k, inp, dt, 'road');
      }
    }
    world.particles.step(dt);
  }

  // ---- draw ----
  const shakeX = world.particles.shake ? (Math.random() - 0.5) * world.particles.shake : 0;
  const shakeY = world.particles.shake ? (Math.random() - 0.5) * world.particles.shake : 0;
  if (world.state === 'menu') {
    drawMenu(ctx, world, sel, nowSec);
  } else {
    const cam = { x: world.cam.x + shakeX, y: world.cam.y + shakeY, zoom: world.cam.zoom };
    drawWorld(ctx, world, cam, nowSec);
    const player = world.karts[0];
    if (player) drawHUD(ctx, world, player, nowSec);
    if (world.state === 'countdown') drawCountdown(ctx, world, Math.max(0, Math.ceil(world.countdown - 0.6)));
    if (world.state === 'results') drawResults(ctx, world, cupState, nowSec);
    if (world.paused) {
      ctx.fillStyle = 'rgba(10,10,20,0.6)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 64px system-ui';
      ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.font = '700 24px system-ui'; ctx.fillText('P to resume · M mute · R back to track', W / 2, H / 2 + 48);
    }
  }
  input.endFrame();
  if (shot && ++shotFrames === 6) window.__shotReady = true;
}
requestAnimationFrame(frame);

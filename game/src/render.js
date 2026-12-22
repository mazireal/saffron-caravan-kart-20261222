// Rendering: top-down caravan world with clear road edges, distinct karts,
// readable items, and a HUD that keeps position, lap, item, speed, standings
// and the minimap on screen without sitting on the road.
import { GAME_TITLE, GAME_COUNTS, TRACKS, CUPS, RACERS, ITEMS, CONTROLS, POINTS } from './config.js';
import { ROAD_HALF, SHORTCUT_HALF } from './track.js';
import { driftTierColor } from './particles.js';
import { itemById } from './items.js';

export const W = 1280, H = 800;
const decoCache = new Map();

export function fmtTime(sec) {
  if (!sec || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
export function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }

function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function decoPoints(track) {
  if (decoCache.has(track.def.id)) return decoCache.get(track.def.id);
  const rnd = seeded(track.def.id.length * 7919 + 13);
  const pts = [];
  for (let i = 0; i < 520 && pts.length < 240; i++) {
    const x = (rnd() - 0.5) * 1900, y = (rnd() - 0.5) * 1900;
    let ok = true;
    for (let j = 0; j < track.samples.length; j += 8) {
      const s = track.samples[j];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < (ROAD_HALF + 42) ** 2) { ok = false; break; }
    }
    if (ok) pts.push({ x, y, r: 12 + rnd() * 26, v: rnd() });
  }
  decoCache.set(track.def.id, pts);
  return pts;
}

function drawDeco(ctx, track, cam) {
  const kind = track.def.deco;
  for (const p of decoPoints(track)) {
    const sx = (p.x - cam.x) * cam.zoom + W / 2, sy = (p.y - cam.y) * cam.zoom + H / 2;
    if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) continue;
    if (kind === 'crocus') {
      ctx.fillStyle = p.v > 0.5 ? '#9b5de5' : '#c77dff';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(p.x + Math.cos(i * 1.26) * p.r * 0.6, p.y + Math.sin(i * 1.26) * p.r * 0.6, 5.5, 0, 6.29); ctx.fill(); }
      ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.29); ctx.fill();
    } else if (kind === 'citrus') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(p.x + 6, p.y + 8, p.r, 0, 6.29); ctx.fill();
      ctx.fillStyle = p.v > 0.5 ? '#14532d' : '#166534'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ff8c42';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(p.x + Math.cos(i * 2.4 + p.v * 6) * p.r * 0.62, p.y + Math.sin(i * 2.4 + p.v * 6) * p.r * 0.62, 5, 0, 6.29); ctx.fill(); }
    } else if (kind === 'adobe') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(p.x - p.r + 6, p.y - p.r * 0.7 + 8, p.r * 2, p.r * 1.4);
      ctx.fillStyle = p.v > 0.5 ? '#e8c39e' : '#d9a86c'; ctx.fillRect(p.x - p.r, p.y - p.r * 0.7, p.r * 2, p.r * 1.4);
      ctx.fillStyle = '#b07d4f'; ctx.fillRect(p.x - 7, p.y - p.r * 1.25, 14, p.r * 0.62);   // windcatcher tower
      ctx.fillStyle = '#2ec4b6'; ctx.fillRect(p.x - 7, p.y - p.r * 1.25, 14, 6);
    } else {
      ctx.strokeStyle = p.v > 0.5 ? '#ffd23f' : '#2ec4b6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = ['#e63950', '#ff8c42', '#7bc950', '#4361ee'][Math.floor(p.v * 4)];
      ctx.fillRect(p.x - p.r * 0.7, p.y + 2, p.r * 1.4, 10);   // carpet stall
    }
  }
}

function roadPath(ctx, track) {
  ctx.beginPath();
  track.samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
}

export function drawWorld(ctx, world, cam, now) {
  const track = world.track, def = track.def;
  ctx.fillStyle = def.ground; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  // Ground texture bands
  ctx.fillStyle = def.ground2;
  for (let i = -6; i < 7; i++) if (i % 2 === 0) ctx.fillRect(cam.x - 1100, i * 220, 2200, 110);
  drawDeco(ctx, track, cam);
  // Shortcut first (under main road joins)
  const sc = track.shortcut;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = SHORTCUT_HALF * 2 + 14;
  ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = SHORTCUT_HALF * 2;
  ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke();
  ctx.setLineDash([16, 14]); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke(); ctx.setLineDash([]);
  // Main road: bright edge, asphalt, centre dashes
  roadPath(ctx, track);
  ctx.strokeStyle = def.edge; ctx.lineWidth = ROAD_HALF * 2 + 20; ctx.stroke();
  roadPath(ctx, track);
  ctx.strokeStyle = def.road; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  roadPath(ctx, track);
  ctx.setLineDash([34, 30]); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 6; ctx.stroke(); ctx.setLineDash([]);
  // Kerb ticks on the outside of bends read as racing-line cues
  ctx.fillStyle = '#e63950';
  for (let i = 0; i < track.samples.length; i += 6) {
    const s = track.samples[i];
    if (s.curve < 0.045) continue;
    ctx.save(); ctx.translate(s.x - s.ty * (ROAD_HALF + 4), s.y + s.tx * (ROAD_HALF + 4));
    ctx.rotate(Math.atan2(s.ty, s.tx)); ctx.fillRect(-13, -6, 26, 12); ctx.restore();
    ctx.save(); ctx.translate(s.x + s.ty * (ROAD_HALF + 4), s.y - s.tx * (ROAD_HALF + 4));
    ctx.rotate(Math.atan2(s.ty, s.tx)); ctx.fillRect(-13, -6, 26, 12); ctx.restore();
  }
  drawFinish(ctx, track);
  // Boost pads
  for (const pad of track.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(Math.atan2(pad.ty, pad.tx));
    const pulse = 0.75 + Math.sin(now * 6) * 0.25;
    ctx.fillStyle = `rgba(255,183,3,${pulse})`;
    for (const off of [-26, 0, 26]) { ctx.beginPath(); ctx.moveTo(off - 14, -34); ctx.lineTo(off + 18, 0); ctx.lineTo(off - 14, 34); ctx.lineTo(off - 4, 0); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  // Item boxes: spinning saffron crates with a ?
  for (const b of track.boxes) {
    if (b.taken > 0) continue;
    ctx.save(); ctx.translate(b.x, b.y + Math.sin(now * 3 + b.x) * 4); ctx.rotate(Math.sin(now * 2.2 + b.y) * 0.35);
    ctx.fillStyle = 'rgba(255,183,3,0.28)'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.strokeStyle = '#7c4a00'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5b3400'; ctx.font = '900 30px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  // Slicks
  for (const s of world.slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(241,91,181,0.75)';
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 24, 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-9, -6, 13, 7, 0.4, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  world.particles.draw(ctx);
  // Projectiles read before they hit: bright shell / fused bomb with ring
  for (const p of world.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.kind === 'shell') {
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = '#7bc950'; ctx.strokeStyle = '#1e4620'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 19, 13, 0, 0, 6.29); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#35651c'; ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(-8, 11); ctx.moveTo(4, -12); ctx.lineTo(4, 12); ctx.stroke();
    } else {
      const blink = Math.sin(now * 22) > 0;
      ctx.fillStyle = blink ? '#e63950' : '#7c1226';
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(now * 10) * 5, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#2d6a4f'; ctx.fillRect(-3, -30, 6, 12);
    }
    ctx.restore();
  }
  const sorted = [...world.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, now);
  ctx.restore();
}

function drawFinish(ctx, track) {
  const s = track.samples[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.ty, s.tx));
  const cell = 23;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111118' : '#ffffff';
    ctx.fillRect(-cell / 1.4 + r * (cell / 1.4), -ROAD_HALF + c * cell, cell / 1.4, cell);
  }
  // Gantry posts + banner
  ctx.fillStyle = '#22222e';
  ctx.fillRect(-8, -ROAD_HALF - 34, 16, 34); ctx.fillRect(-8, ROAD_HALF, 16, 34);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(-10, -ROAD_HALF - 44, 20, 12); ctx.fillRect(-10, ROAD_HALF + 32, 20, 12);
  ctx.restore();
  ctx.save(); ctx.translate(s.x, s.y - ROAD_HALF - 58);
  ctx.font = '900 26px system-ui'; ctx.textAlign = 'center';
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(10,10,20,0.8)';
  ctx.strokeText('★ START · FINISH ★', 0, 0);
  ctx.fillStyle = '#ffd23f'; ctx.fillText('★ START · FINISH ★', 0, 0);
  ctx.restore();
}

export function drawKart(ctx, k, now) {
  const r = k.racer;
  ctx.save(); ctx.translate(k.x, k.y);
  // Name + AI state tag (screen-readable depth)
  ctx.font = '800 17px system-ui'; ctx.textAlign = 'center';
  const tag = k.isPlayer ? '▼ YOU' : `${k.position}. ${r.name} · ${k.aiState}`;
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,8,16,0.85)';
  ctx.strokeText(tag, 0, -52);
  ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
  ctx.fillText(tag, 0, -52);
  if (k.glide > 0) {   // flying carpet under the kart
    ctx.save(); ctx.rotate(k.angle);
    ctx.fillStyle = '#9b5de5'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-52, -34, 104, 68, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,63,0.7)';
    for (const off of [-20, 0, 20]) { ctx.beginPath(); ctx.moveTo(-46, off); ctx.lineTo(46, off); ctx.stroke(); }
    ctx.restore();
  }
  ctx.rotate(k.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 7, 40, 25, 0, 0, 6.29); ctx.fill();
  if (k.boost > 0 || k.samovar > 0) {   // boost flame reads without sound
    const fl = 34 + Math.sin(now * 40 + k.x) * 12;
    const grad = ctx.createLinearGradient(-34, 0, -34 - fl, 0);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, '#ffb703'); grad.addColorStop(1, 'rgba(230,57,80,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-32, -13); ctx.lineTo(-34 - fl, 0); ctx.lineTo(-32, 13); ctx.closePath(); ctx.fill();
  }
  // Wheels
  ctx.fillStyle = '#15151f';
  for (const [wx, wy] of [[24, -25], [24, 25], [-24, -26], [-24, 26]]) {
    ctx.save(); ctx.translate(wx, wy); if (wx > 0) ctx.rotate(k.steerVis * 0.4);
    ctx.beginPath(); ctx.roundRect(-11, -7, 22, 14, 5); ctx.fill();
    ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#15151f'; ctx.restore();
  }
  // Body: distinct colour + silhouette per racer
  ctx.fillStyle = r.color; ctx.strokeStyle = r.dark; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-36, -23, 74, 46, 15); ctx.fill(); ctx.stroke();
  ctx.fillStyle = r.dark;
  ctx.beginPath(); ctx.roundRect(14, -17, 26, 34, 10); ctx.fill();          // nose
  ctx.fillRect(-42, -27, 12, 54);                                            // spoiler
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.roundRect(-12, -13, 24, 26, 8); ctx.fill();           // cockpit
  ctx.fillStyle = r.dark; ctx.font = '900 19px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.position), 27, 1);
  // Driver + hat variant
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(-2, 0, 12, 0, 6.29); ctx.fill();
  ctx.fillStyle = r.dark;
  if (r.hat === 'turban') { ctx.beginPath(); ctx.arc(-4, 0, 13, 0, 6.29); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-4, 0, 5, 0, 6.29); ctx.fill(); }
  else if (r.hat === 'fez') { ctx.fillRect(-13, -10, 18, 20); ctx.fillStyle = '#ffd23f'; ctx.fillRect(3, -3, 7, 6); }
  else if (r.hat === 'scarf') { ctx.beginPath(); ctx.arc(-4, 0, 13, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.fillRect(-24, -5, 14, 10); }
  else if (r.hat === 'crown') { for (const o of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(-8, o - 5); ctx.lineTo(4, o); ctx.lineTo(-8, o + 5); ctx.closePath(); ctx.fill(); } }
  else { ctx.beginPath(); ctx.arc(-3, 0, 12, Math.PI * 0.55, Math.PI * 1.45); ctx.fill(); ctx.fillRect(4, -11, 10, 22); }
  if (k.drift) {   // drift charge arc around the kart
    ctx.strokeStyle = driftTierColor(k.driftCharge); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 48, -1.2, -1.2 + Math.min(1, k.driftCharge / 1.1) * 4.4); ctx.stroke();
  }
  ctx.restore();
  if (k.shield > 0) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.fillStyle = 'rgba(46,196,182,0.20)'; ctx.strokeStyle = 'rgba(46,196,182,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 52 + Math.sin(now * 5) * 3, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('◍', 0, -56);
    ctx.restore();
  }
  if (k.samovar > 0) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.strokeStyle = 'rgba(255,210,63,0.95)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 56 + Math.sin(now * 8) * 4, 0, 6.29); ctx.stroke();
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(12,12,24,${alpha})`;
  ctx.strokeStyle = 'rgba(255,210,63,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

export function drawHUD(ctx, world, player, now) {
  // Top strip: title + counts (the depth proof, always on screen)
  panel(ctx, 238, 10, 804, 46, 0.82);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f';
  ctx.font = '900 21px system-ui';
  ctx.fillText(`${GAME_TITLE} — ${GAME_COUNTS}`, W / 2, 41);
  // Position + lap, big
  panel(ctx, 14, 10, 196, 118);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px system-ui';
  ctx.fillText(ordinal(player.position), 30, 72);
  ctx.font = '800 21px system-ui'; ctx.fillStyle = '#ffd23f';
  ctx.fillText(`of 8 · LAP ${Math.min(player.lap, world.track.def.laps)}/${world.track.def.laps}`, 30, 104);
  ctx.font = '700 17px system-ui'; ctx.fillStyle = '#c9ced6';
  ctx.fillText(`${fmtTime(world.raceTime)}  best ${fmtTime(player.bestLap)}`, 30, 124);
  // Standings
  panel(ctx, 14, 140, 196, 8 * 27 + 34);
  ctx.fillStyle = '#ffd23f'; ctx.font = '900 17px system-ui';
  ctx.fillText('STANDINGS', 30, 166);
  const order = [...world.karts].sort((a, b) => a.position - b.position);
  order.forEach((k, i) => {
    const y = 192 + i * 27;
    ctx.fillStyle = k.racer.color; ctx.beginPath(); ctx.roundRect(28, y - 15, 20, 18, 5); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = `${k.isPlayer ? '900' : '700'} 17px system-ui`;
    ctx.fillText(`${k.position} ${k.racer.name}`, 56, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#c9ced6'; ctx.font = '700 15px system-ui';
    ctx.fillText(k.finished ? fmtTime(k.finishTime) : (i === 0 ? '—' : `-${((order[0].totalProgress - k.totalProgress) / 46).toFixed(1)}s`), 198, y);
    ctx.textAlign = 'left';
  });
  drawMinimap(ctx, world, 1052, 66, 214, 168);
  // Item slot
  panel(ctx, 1052, 244, 214, 104);
  ctx.textAlign = 'center';
  if (player.roulette > 0) {
    const it = ITEMS[Math.floor(now * 14) % ITEMS.length];
    ctx.font = '900 52px system-ui'; ctx.fillStyle = it.color; ctx.fillText(it.icon, 1159, 306);
    ctx.font = '800 16px system-ui'; ctx.fillStyle = '#ffffff'; ctx.fillText('ROLLING…', 1159, 334);
  } else if (player.item) {
    ctx.font = '900 52px system-ui'; ctx.fillStyle = player.item.color; ctx.fillText(player.item.icon, 1159, 306);
    ctx.font = '900 16px system-ui'; ctx.fillStyle = '#ffffff'; ctx.fillText(player.item.name, 1159, 334);
  } else {
    ctx.font = '900 40px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillText('?', 1159, 302);
    ctx.font = '700 15px system-ui'; ctx.fillText('grab a ? crate', 1159, 332);
  }
  // Speed, bottom right
  const kmh = Math.round(Math.abs(player.vx * Math.cos(player.angle) + player.vy * Math.sin(player.angle)) * 0.32);
  panel(ctx, 1036, 664, 230, 122);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px system-ui'; ctx.fillText(String(kmh), 1180, 732);
  ctx.font = '800 19px system-ui'; ctx.fillStyle = '#ffd23f'; ctx.fillText('km/h', 1250, 732);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(1056, 748, 190, 14);
  ctx.fillStyle = player.boost > 0 ? '#ffb703' : '#2ec4b6';
  ctx.fillRect(1056, 748, Math.min(190, kmh / 190 * 190), 14);
  if (player.drift) {
    ctx.textAlign = 'center'; ctx.font = '900 21px system-ui';
    ctx.fillStyle = driftTierColor(player.driftCharge);
    ctx.fillText(player.driftCharge > 1.05 ? 'DRIFT MAX — RELEASE!' : player.driftCharge > 0.55 ? 'DRIFT BOOST READY' : 'DRIFTING…', 1151, 650);
  }
  // Track name + shortcut hint, bottom left
  panel(ctx, 14, 716, 430, 70);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '900 19px system-ui';
  ctx.fillText(world.track.def.name, 30, 744);
  ctx.font = '700 16px system-ui'; ctx.fillStyle = '#ffd23f';
  ctx.fillText(`shortcut: ${world.track.shortcut.name} · drift SPACE · item E`, 30, 770);
  if (player.wrongWay > 0.6) {
    ctx.textAlign = 'center'; ctx.font = '900 44px system-ui'; ctx.fillStyle = '#e63950';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText('⚠ WRONG WAY ⚠', W / 2, 150); ctx.fillText('⚠ WRONG WAY ⚠', W / 2, 150);
  }
  if (world.banner && now < world.banner.until) {
    ctx.textAlign = 'center';
    ctx.font = '900 58px system-ui'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,10,20,0.85)';
    ctx.strokeText(world.banner.text, W / 2, 168);
    ctx.fillStyle = world.banner.color || '#ffd23f'; ctx.fillText(world.banner.text, W / 2, 168);
    if (world.banner.sub) {
      ctx.font = '800 26px system-ui'; ctx.lineWidth = 7;
      ctx.strokeText(world.banner.sub, W / 2, 204);
      ctx.fillStyle = '#ffffff'; ctx.fillText(world.banner.sub, W / 2, 204);
    }
  }
}

export function drawMinimap(ctx, world, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.82);
  const s = world.track.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of s) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sc = Math.min((w - 26) / (maxX - minX), (h - 26) / (maxY - minY));
  const px = (p) => x + w / 2 + (p.x - (minX + maxX) / 2) * sc;
  const py = (p) => y + h / 2 + (p.y - (minY + maxY) / 2) * sc;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath(); s.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); });
  ctx.closePath(); ctx.stroke();
  const cut = world.track.shortcut;
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(px({ x: cut.ax }), py({ y: cut.ay })); ctx.lineTo(px({ x: cut.bx }), py({ y: cut.by })); ctx.stroke(); ctx.setLineDash([]);
  for (const k of world.karts) {
    ctx.fillStyle = k.racer.color; ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px(k), py(k), k.isPlayer ? 7 : 5, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffd23f'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('MAP · - - shortcut', x + 10, y + 18);
}

export const MENU_LAYOUT = {
  tracks: TRACKS.map((t, i) => ({ x: 60 + (i % 2) * 330, y: 300 + Math.floor(i / 2) * 118, w: 312, h: 104, index: i })),
  cups: CUPS.map((c, i) => ({ x: 60 + i * 222, y: 552, w: 208, h: 74, index: i })),
  start: { x: 60, y: 646, w: 646, h: 64 },
};
export const RESULT_LAYOUT = {
  next: { x: 390, y: 648, w: 500, h: 62 },
  menu: { x: 390, y: 722, w: 500, h: 52 },
};

export function drawMenu(ctx, world, sel, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b1055'); g.addColorStop(0.55, '#7597de'); g.addColorStop(1, '#f7b267');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun + caravan silhouettes
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(1206, 70, 42, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(43,16,85,0.55)';
  ctx.beginPath(); ctx.moveTo(0, 800); ctx.quadraticCurveTo(320, 640, 640, 760); ctx.quadraticCurveTo(960, 860, 1280, 720); ctx.lineTo(1280, 800); ctx.closePath(); ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = '900 68px system-ui'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(20,8,40,0.9)';
  ctx.strokeText(GAME_TITLE, W / 2, 104);
  ctx.fillStyle = '#ffd23f'; ctx.fillText(GAME_TITLE, W / 2, 104);
  ctx.font = '900 30px system-ui'; ctx.lineWidth = 8;
  ctx.strokeText(GAME_COUNTS, W / 2, 152);
  ctx.fillStyle = '#ffffff'; ctx.fillText(GAME_COUNTS, W / 2, 152);
  ctx.font = '700 21px system-ui';
  ctx.fillText('Race the spice roads: drift the sweepers, roll comeback items, find every shortcut, cross first.', W / 2, 190);
  // Racer row — 8 distinct karts
  RACERS.forEach((r, i) => {
    const x = 150 + i * 140, y = 240;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = r.color; ctx.strokeStyle = r.dark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-38, -22, 76, 44, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = r.dark; ctx.fillRect(-46, -26, 12, 52);
    ctx.fillStyle = '#15151f';
    for (const [wx, wy] of [[24, -26], [24, 26], [-24, -26], [-24, 26]]) { ctx.beginPath(); ctx.roundRect(wx - 11, wy - 7, 22, 14, 5); ctx.fill(); }
    ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(-2, 0, 12, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 17px system-ui';
    ctx.fillText(r.name, x, y + 50);
  });
  // Track cards
  for (const card of MENU_LAYOUT.tracks) {
    const t = TRACKS[card.index], active = sel.mode === 'single' && sel.track === card.index;
    ctx.fillStyle = active ? 'rgba(255,210,63,0.94)' : 'rgba(12,12,24,0.78)';
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = active ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = active ? '#231303' : '#ffd23f'; ctx.font = '900 16.5px system-ui';
    ctx.fillText(t.name, card.x + 16, card.y + 32);
    ctx.fillStyle = active ? '#4a3205' : '#e8eaf2'; ctx.font = '600 15.5px system-ui';
    wrapText(ctx, t.blurb, card.x + 16, card.y + 58, card.w - 30, 20);
  }
  for (const card of MENU_LAYOUT.cups) {
    const c = CUPS[card.index], active = sel.mode === 'cup' && sel.cup === card.index;
    ctx.fillStyle = active ? 'rgba(46,196,182,0.94)' : 'rgba(12,12,24,0.78)';
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = active ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = active ? '#04231f' : '#2ec4b6'; ctx.font = '900 13.5px system-ui';
    ctx.fillText(`♛ ${c.name}`, card.x + 14, card.y + 30);
    ctx.fillStyle = active ? '#07332e' : '#e8eaf2'; ctx.font = '600 14.5px system-ui';
    ctx.fillText(`${c.tracks.length} races · points 15-12-10…`, card.x + 14, card.y + 56);
  }
  const b = MENU_LAYOUT.start;
  ctx.fillStyle = '#e63950'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 16); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 34px system-ui';
  ctx.fillText(sel.mode === 'cup' ? `▶ START ${CUPS[sel.cup].name}` : `▶ RACE ${TRACKS[sel.track].name.split('· ')[1]}`, b.x + b.w / 2, b.y + 43);
  // Right column: selected track map + items + controls
  panel(ctx, 740, 292, 480, 250, 0.85);
  drawMinimap(ctx, world, 752, 304, 456, 226);
  panel(ctx, 740, 554, 480, 156, 0.85);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 18px system-ui';
  ctx.fillText('9 ITEMS — the tail rolls comebacks', 760, 584);
  ITEMS.forEach((it, i) => {
    const x = 760 + (i % 3) * 158, y = 616 + Math.floor(i / 3) * 32;
    ctx.fillStyle = it.color; ctx.font = '900 20px system-ui'; ctx.fillText(it.icon, x, y);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 11.5px system-ui'; ctx.fillText(it.name, x + 25, y);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = '700 16px system-ui'; ctx.textAlign = 'left';
  ctx.font = '700 15px system-ui';
  ctx.fillText('↑/W accelerate · ↓/S brake · ←→/AD steer · SPACE hold = drift, release = boost · E/click item · R reset · P pause · M mute', 60, 752);
  ctx.fillText('Click a track or cup, then START (or press ENTER). 1-4 picks a track.', 60, 778);
  void now;
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += w + ' ';
  }
  ctx.fillText(line, x, yy);
}

export function drawCountdown(ctx, world, n) {
  ctx.textAlign = 'center';
  // Start lights
  panel(ctx, W / 2 - 150, 120, 300, 92, 0.88);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n > 0 && i >= n ? '#e63950' : (n === 0 ? '#2ec4b6' : 'rgba(255,255,255,0.25)');
    ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 166, 30, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.font = '900 92px system-ui'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(10,10,20,0.85)';
  const text = n > 0 ? String(n) : 'GO!';
  ctx.strokeText(text, W / 2, 322);
  ctx.fillStyle = n > 0 ? '#ffffff' : '#2ec4b6'; ctx.fillText(text, W / 2, 322);
  ctx.font = '800 24px system-ui'; ctx.lineWidth = 7;
  const sub = `${world.track.def.name} · ${world.track.def.laps} laps · 8 racers on the grid`;
  ctx.strokeText(sub, W / 2, 362); ctx.fillStyle = '#ffd23f'; ctx.fillText(sub, W / 2, 362);
}

export function drawResults(ctx, world, cupState, now) {
  ctx.fillStyle = 'rgba(10,8,24,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 56, 620, 560, 0.94);
  ctx.textAlign = 'center';
  const player = world.karts.find((k) => k.isPlayer);
  ctx.font = '900 52px system-ui'; ctx.fillStyle = '#ffd23f';
  ctx.fillText(player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(player.position)}`, W / 2, 128);
  ctx.font = '800 21px system-ui'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.track.def.name} · ${world.track.def.laps} laps · best lap ${fmtTime(player.bestLap)}`, W / 2, 162);
  const order = [...world.karts].sort((a, b) => a.position - b.position);
  order.forEach((k, i) => {
    const y = 208 + i * 46;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; ctx.beginPath(); ctx.roundRect(360, y - 32, 560, 42, 10); ctx.fill(); }
    ctx.fillStyle = k.racer.color; ctx.beginPath(); ctx.roundRect(378, y - 27, 34, 30, 8); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = '900 24px system-ui';
    ctx.fillText(`${k.position}. ${k.racer.name}`, 428, y);
    ctx.font = '600 17px system-ui'; ctx.fillStyle = '#c9ced6';
    ctx.fillText(k.racer.title, 580, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = '800 20px system-ui';
    const cupPts = cupState ? `  ·  cup ${cupState.points[k.racer.name] ?? 0}` : '';
    ctx.fillText(`${k.finishTime ? fmtTime(k.finishTime) : 'DNF'}  +${POINTS[i]} pts${cupPts}`, 900, y);
    ctx.textAlign = 'center';
  });
  if (cupState) {
    ctx.font = '800 19px system-ui'; ctx.fillStyle = '#2ec4b6';
    ctx.fillText(cupState.done ? `♛ ${cupState.name} — final standings above` : `${cupState.name}: race ${cupState.raceIndex + 1} of ${cupState.tracks.length} done`, W / 2, 596);
  }
  const nb = RESULT_LAYOUT.next, mb = RESULT_LAYOUT.menu;
  ctx.fillStyle = '#e63950'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(nb.x, nb.y, nb.w, nb.h, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 28px system-ui';
  ctx.fillText(cupState && !cupState.done ? '▶ NEXT RACE IN CUP' : '▶ RACE AGAIN', nb.x + nb.w / 2, nb.y + 41);
  ctx.fillStyle = 'rgba(12,12,24,0.9)';
  ctx.beginPath(); ctx.roundRect(mb.x, mb.y, mb.w, mb.h, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '800 22px system-ui';
  ctx.fillText('MENU', mb.x + mb.w / 2, mb.y + 35);
  void now;
}

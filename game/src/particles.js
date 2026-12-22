// Feel systems: drift smoke, boost flames, dust, confetti, skid marks,
// floating callouts and screen shake. All pooled, all cheap.
export class Particles {
  constructor() { this.list = []; this.skids = []; this.callouts = []; this.shake = 0; }
  spawn(x, y, vx, vy, life, size, color, kind = 'dot') {
    if (this.list.length > 900) this.list.shift();
    this.list.push({ x, y, vx, vy, life, maxLife: life, size, color, kind, rot: Math.random() * 6.28 });
  }
  burst(x, y, n, color, speed = 180, life = 0.6, size = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = speed * (0.3 + Math.random());
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.5 + Math.random()), size * (0.6 + Math.random()), color);
    }
  }
  confetti(x, y, n = 70) {
    const cols = ['#ffd23f', '#e63950', '#2ec4b6', '#f15bb5', '#7bc950', '#ff8c42'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, s = 220 + Math.random() * 320;
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 1.4 + Math.random(), 5 + Math.random() * 5, cols[i % cols.length], 'confetti');
    }
  }
  callout(x, y, text, color = '#ffffff') {
    this.callouts.push({ x, y, text, color, life: 1.5 });
    if (this.callouts.length > 14) this.callouts.shift();
  }
  skid(x, y, angle) {
    this.skids.push({ x, y, angle, life: 5 });
    if (this.skids.length > 700) this.skids.splice(0, 60);
  }
  addShake(amount) { this.shake = Math.min(14, this.shake + amount); }
  step(dt) {
    for (const p of this.list) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.25, dt); p.vy *= Math.pow(0.25, dt);
      if (p.kind === 'confetti') { p.vy += 420 * dt; p.rot += dt * 7; }
      if (p.kind === 'smoke') { p.size += 26 * dt; p.vy -= 30 * dt; }
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const s of this.skids) s.life -= dt;
    this.skids = this.skids.filter((s) => s.life > 0);
    for (const c of this.callouts) { c.life -= dt; c.y -= 44 * dt; }
    this.callouts = this.callouts.filter((c) => c.life > 0);
    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.05) this.shake = 0;
  }
  draw(ctx) {
    for (const s of this.skids) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
      ctx.globalAlpha = Math.min(0.4, s.life * 0.12);
      ctx.fillStyle = '#14141c'; ctx.fillRect(-14, -3, 28, 6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = p.kind === 'smoke' ? a * 0.35 : a;
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      else { ctx.beginPath(); ctx.arc(0, 0, p.size * (p.kind === 'smoke' ? 1 : a), 0, 6.29); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const c of this.callouts) {
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.font = '900 25px system-ui, sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,10,20,0.85)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color; ctx.fillText(c.text, c.x, c.y);
    }
    ctx.globalAlpha = 1;
  }
}

// Drift tier colours: blue → orange → violet, read at a glance.
export function driftTierColor(charge) {
  if (charge > 1.05) return '#c77dff';
  if (charge > 0.55) return '#ff8c42';
  return '#4cc9f0';
}

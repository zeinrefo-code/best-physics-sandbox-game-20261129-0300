// Rendering: everything is drawn in code — no image assets. The yard is a
// dusk construction site: gradient sky, skyline, sandy ground, a yellow
// crane, a launch ramp and a high platform, with the toolbar along the
// bottom and the HUD across the top.
import { CFG } from './config.js';
import { CHALLENGES, MAT_COLORS } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, world, timeMs) {
  const eng = world.engine;
  drawSky(ctx, timeMs);
  drawYard(ctx);
  drawStar(ctx, world);
  drawRamp(ctx);
  drawPlatform(ctx);
  drawCrane(ctx, eng);
  for (const b of eng.bodies) drawBody(ctx, b, timeMs);
  drawEffects(ctx, world);
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,220,120,${world.flash / 14})`;
    ctx.fillRect(0, 0, CFG.W, CFG.TOOLBAR_Y);
  }
  drawHUD(ctx, world);
  drawToolbar(ctx, world);
  if (world.bannerT > 0) drawBanner(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(10,14,24,0.55)';
    ctx.fillRect(0, 0, CFG.W, CFG.TOOLBAR_Y);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — Space to resume', CFG.W / 2, 300);
  }
}

function drawSky(ctx, timeMs) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.TOOLBAR_Y);
  g.addColorStop(0, '#1c2b4a');
  g.addColorStop(0.55, '#3a4a6b');
  g.addColorStop(1, '#7a6a55');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.TOOLBAR_Y);
  // Distant skyline.
  ctx.fillStyle = '#232f49';
  const bases = [0, 90, 210, 330, 470, 600, 760, 900, 1040, 1150];
  const heights = [120, 80, 150, 95, 130, 70, 140, 100, 160, 85];
  for (let i = 0; i < bases.length; i++) {
    ctx.fillRect(bases[i], CFG.GROUND_Y - heights[i], 78, heights[i]);
  }
  // Blinking tower lights.
  const blink = Math.floor(timeMs / 600) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ff5a5a';
    ctx.fillRect(206, CFG.GROUND_Y - 156, 5, 5);
    ctx.fillRect(1036, CFG.GROUND_Y - 166, 5, 5);
  }
  // Moon.
  ctx.fillStyle = '#f4ead0';
  ctx.beginPath();
  ctx.arc(1150, 90, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9cba6';
  ctx.beginPath();
  ctx.arc(1140, 82, 8, 0, Math.PI * 2);
  ctx.arc(1158, 98, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawYard(ctx) {
  // Ground slab with hazard striping at its top edge.
  ctx.fillStyle = '#6b5433';
  ctx.fillRect(0, CFG.GROUND_Y, CFG.W, CFG.TOOLBAR_Y - CFG.GROUND_Y);
  ctx.fillStyle = '#8a6f45';
  ctx.fillRect(0, CFG.GROUND_Y, CFG.W, 6);
  ctx.fillStyle = '#ffd34d';
  for (let x = 0; x < CFG.W; x += 56) {
    ctx.save();
    ctx.translate(x, CFG.GROUND_Y);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(18, 0); ctx.lineTo(8, 6); ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Faint grid of yard tiles.
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < CFG.W; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, CFG.GROUND_Y + 6); ctx.lineTo(x, CFG.TOOLBAR_Y); ctx.stroke();
  }
}

function drawStar(ctx, world) {
  const s = CFG.STAR;
  const reached = world.starDone;
  const pulse = 1 + Math.sin(world.engine.time / 300) * 0.12;
  const R = 26 * pulse;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = reached ? '#ffe98a' : '#ffd34d';
  ctx.strokeStyle = '#a67c00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? R : R * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKY HIGH — TOUCH THE STAR', s.x, s.y + 48);
}

function drawRamp(ctx) {
  const r = CFG.RAMP;
  ctx.strokeStyle = '#c98f2e';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r.x1, r.y1);
  ctx.lineTo(r.x2, r.y2);
  ctx.stroke();
  ctx.strokeStyle = '#8a5c14';
  ctx.lineWidth = 2;
  for (let t = 0.15; t < 1; t += 0.18) {
    const x = r.x1 + (r.x2 - r.x1) * t;
    const y = r.y1 + (r.y2 - r.y1) * t;
    ctx.beginPath(); ctx.moveTo(x - 8, y + 8); ctx.lineTo(x + 8, y - 8); ctx.stroke();
  }
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAUNCH RAMP', (r.x1 + r.x2) / 2, r.y2 - 16);
}

function drawPlatform(ctx) {
  const p = CFG.PLATFORM;
  ctx.fillStyle = '#4d5a68';
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = '#6b7b8c';
  ctx.fillRect(p.x, p.y, p.w, 5);
  ctx.fillStyle = '#2c3540';
  ctx.fillRect(p.x + 8, p.y + p.h, 8, CFG.GROUND_Y - p.y - p.h);
  ctx.fillRect(p.x + p.w - 16, p.y + p.h, 8, CFG.GROUND_Y - p.y - p.h);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HIGH PLATFORM — KNOCK THE TARGETS OFF', p.x + p.w / 2, p.y - 62);
}

function drawCrane(ctx, eng) {
  const crane = eng.bodies.find((b) => b.kind === 'crane');
  if (!crane) return;
  const a = crane.anchor;
  // Mast + jib.
  ctx.strokeStyle = '#e0a92c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x - 130, 30); ctx.lineTo(a.x, 30); ctx.lineTo(a.x + 170, 30);
  ctx.moveTo(a.x, 30); ctx.lineTo(a.x, CFG.GROUND_Y);
  ctx.stroke();
  ctx.strokeStyle = '#8a5c14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x - 130, 30); ctx.lineTo(a.x, 70); ctx.lineTo(a.x + 170, 30);
  ctx.stroke();
  // Counterweight + cab.
  ctx.fillStyle = '#3a4552';
  ctx.fillRect(a.x - 150, 22, 34, 26);
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(a.x - 14, 34, 28, 22);
  // Chain + ball.
  ctx.strokeStyle = '#d7dee6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (const p of crane.chain) ctx.lineTo(p.x, p.y);
  ctx.lineTo(crane.ball.x, crane.ball.y);
  ctx.stroke();
  const ball = crane.ball;
  const g = ctx.createRadialGradient(ball.x - 7, ball.y - 8, 3, ball.x, ball.y, ball.r + 3);
  g.addColorStop(0, '#c8d2dd');
  g.addColorStop(1, '#5d6b7a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#39434f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#39434f';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAB ME!', ball.x, ball.y + ball.r + 16);
}

function drawBody(ctx, b, timeMs) {
  if (b.kind === 'crane') return; // drawn with the yard
  const ps = b.parts;
  if (b.kind === 'box') {
    const c = MAT_COLORS[b.material];
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath();
    ctx.fillStyle = c.fill;
    ctx.fill();
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cross planks + rivets so the material reads at a glance.
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y); ctx.lineTo(ps[2].x, ps[2].y);
    ctx.moveTo(ps[1].x, ps[1].y); ctx.lineTo(ps[3].x, ps[3].y);
    ctx.stroke();
    for (const p of ps) {
      ctx.fillStyle = c.edge;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (b.target) {
      const cx = (ps[0].x + ps[2].x) / 2;
      const cy = (ps[0].y + ps[2].y) / 2;
      ctx.fillStyle = '#ff5a3c';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TARGET', cx, cy + 4);
    }
  } else if (b.kind === 'plank') {
    const c = MAT_COLORS[b.material];
    const a = ps[0];
    const d = ps[2];
    const ang = Math.atan2(d.y - a.y, d.x - a.x);
    const len = Math.hypot(d.x - a.x, d.y - a.y);
    const cx = (a.x + d.x) / 2;
    const cy = (a.y + d.y) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = c.fill;
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 2;
    roundRect(ctx, -len / 2, -CFG.PLANK_THICK / 2, len, CFG.PLANK_THICK, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(-len / 2 + 6, 0); ctx.lineTo(len / 2 - 6, 0);
    ctx.stroke();
    ctx.restore();
  } else if (b.kind === 'ball') {
    const c = MAT_COLORS[b.material];
    const p = ps[0];
    const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, CFG.BALL_R + 2);
    g.addColorStop(0, c.fill);
    g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (b.kind === 'barrel') {
    const p = ps[0];
    ctx.fillStyle = '#c23b2a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.BARREL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7e1f12';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.BARREL_R - 5, 0, Math.PI * 2);
    ctx.stroke();
    // Fuse: sparking stub while lit, plain stub while waiting.
    const lit = b.fuse >= 0;
    const fx = p.x + 10;
    const fy = p.y - CFG.BARREL_R - 2;
    ctx.strokeStyle = '#5b3a1a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x + 4, p.y - CFG.BARREL_R + 3); ctx.lineTo(fx, fy); ctx.stroke();
    if (lit) {
      const flick = Math.sin(timeMs / 40) > 0;
      ctx.fillStyle = flick ? '#ffd34d' : '#ff7a2a';
      ctx.beginPath(); ctx.arc(fx, fy, flick ? 6 : 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', p.x, p.y - CFG.BARREL_R - 12);
    } else {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CLICK TO LIGHT', p.x, p.y - CFG.BARREL_R - 10);
    }
  } else if (b.kind === 'car') {
    const ch0 = ps[0];
    const ch1 = ps[1];
    const wl = ps[2];
    const wr = ps[3];
    const cx = (ch0.x + ch1.x) / 2;
    const cy = (ch0.y + ch1.y) / 2;
    const ang = Math.atan2(ch1.y - ch0.y, ch1.x - ch0.x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#d84a2f';
    ctx.strokeStyle = '#7e1f12';
    ctx.lineWidth = 2;
    roundRect(ctx, -38, -14, 76, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7ec8e3';
    roundRect(ctx, -16, -26, 32, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    for (const w of [wl, wr]) {
      ctx.fillStyle = '#22262c';
      ctx.beginPath(); ctx.arc(w.x, w.y, CFG.WHEEL_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9aa7b5';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Spokes spin with the drive so motion reads in a still frame.
      const s = b.spin || 0;
      ctx.strokeStyle = '#d7dee6';
      ctx.beginPath();
      ctx.moveTo(w.x - Math.cos(s) * 8, w.y - Math.sin(s) * 8);
      ctx.lineTo(w.x + Math.cos(s) * 8, w.y + Math.sin(s) * 8);
      ctx.moveTo(w.x - Math.cos(s + 1.57) * 8, w.y - Math.sin(s + 1.57) * 8);
      ctx.lineTo(w.x + Math.cos(s + 1.57) * 8, w.y + Math.sin(s + 1.57) * 8);
      ctx.stroke();
    }
  }
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const a = Math.max(0, e.life / e.max);
    if (e.kind === 'smoke') {
      ctx.fillStyle = `rgba(120,116,110,${0.55 * a})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'spark') {
      ctx.fillStyle = `rgba(255,190,60,${a})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawHUD(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,22,0.55)';
  ctx.fillRect(0, 0, CFG.W, 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('WRECK YARD', 14, 34);
  ctx.fillStyle = '#d7dee6';
  ctx.font = '15px sans-serif';
  ctx.fillText('physics sandbox', 214, 33);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`Challenge: ${CHALLENGES[world.challenge]}`, CFG.W / 2, 24);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '14px sans-serif';
  const hint = world.challenge === 0
    ? 'Stack boxes & planks — touch the star!'
    : world.challenge === 1
      ? 'Knock all 3 TARGET crates off the platform!'
      : 'Free build — smash, stack, drive, explode.';
  ctx.fillText(hint, CFG.W / 2, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`SCORE ${world.score}`, CFG.W - 14, 24);
  ctx.fillStyle = '#9fe8a8';
  ctx.font = '15px sans-serif';
  ctx.fillText(
    `Tower ${world.engine.towerHeightM().toFixed(1)} m  ·  Toppled ${world.toppled}/3`,
    CFG.W - 14, 44,
  );
}

function drawToolbar(ctx, world) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, CFG.TOOLBAR_Y, CFG.W, CFG.TOOLBAR_H);
  ctx.fillStyle = '#2c3540';
  ctx.fillRect(0, CFG.TOOLBAR_Y, CFG.W, 2);
  const drawBtn = (r, active, label, sub) => {
    ctx.fillStyle = active ? '#ffd34d' : '#232f49';
    ctx.strokeStyle = active ? '#a67c00' : '#3d4a5e';
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#241a00' : '#e8edf3';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, r.x + r.w / 2, r.y + (sub ? 19 : 27));
    if (sub) {
      ctx.fillStyle = active ? '#5b4a00' : '#8fa0b5';
      ctx.font = '11px sans-serif';
      ctx.fillText(sub, r.x + r.w / 2, r.y + 35);
    }
  };
  for (const b of world.toolbar.tools) {
    drawBtn(b, world.tool === b.id, b.label, `key ${b.key}`);
  }
  for (const b of world.toolbar.materials) {
    const active = world.material === b.id;
    const swatch = MAT_COLORS[b.id].fill;
    drawBtn(b, active, b.label, '');
    ctx.fillStyle = swatch;
    ctx.beginPath();
    ctx.arc(b.x + b.w / 2, b.y + 32, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00000055';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const b of world.toolbar.actions) {
    const active = b.id === 'gravity' && !world.engine.gravityOn;
    drawBtn(b, active, b.label, b.id === 'gravity' ? (world.engine.gravityOn ? 'ON' : 'OFF') : '');
  }
}

function drawBanner(ctx, world) {
  const a = Math.min(1, world.bannerT / 40);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#241a00';
  ctx.lineWidth = 6;
  const y = 150;
  ctx.strokeText(world.banner, CFG.W / 2, y);
  ctx.fillText(world.banner, CFG.W / 2, y);
  ctx.restore();
}

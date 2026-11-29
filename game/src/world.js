// World: the yard itself — tools, spawning, the crane/ramp/platform set
// pieces, the three challenges, scoring, and transient effects (smoke,
// flashes, sparks). The physics engine owns particles; this file owns what
// the player does with them.
import { CFG } from './config.js';
import { Engine } from './physics.js';

export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1' },
  { id: 'box', label: 'Box', key: '2' },
  { id: 'plank', label: 'Plank', key: '3' },
  { id: 'ball', label: 'Ball', key: '4' },
  { id: 'car', label: 'Wheel', key: '5' },
  { id: 'barrel', label: 'Barrel', key: '6' },
  { id: 'erase', label: 'Erase', key: '7' },
];
export const MATERIALS = ['wood', 'metal', 'stone'];
export const CHALLENGES = ['Sky High', 'Knockdown', 'Free Build'];

export const MAT_COLORS = {
  wood: { fill: '#b07a3e', edge: '#7a4f22', dark: '#8a5c2a' },
  metal: { fill: '#9aa7b5', edge: '#5d6b7a', dark: '#7c8a99' },
  stone: { fill: '#8d8d94', edge: '#5b5b63', dark: '#74747c' },
};

// Toolbar geometry, shared by the renderer (draw) and input (hit test).
export function toolbarLayout() {
  const y = CFG.TOOLBAR_Y + 8;
  const h = 44;
  let x = 8;
  const tools = TOOLS.map((t) => {
    const r = { x, y, w: 64, h, id: t.id, label: t.label, key: t.key };
    x += 64 + 6;
    return r;
  });
  x += 10;
  const materials = MATERIALS.map((m) => {
    const r = { x, y, w: 70, h, id: m, label: m[0].toUpperCase() + m.slice(1) };
    x += 70 + 6;
    return r;
  });
  x += 10;
  const actions = [
    { id: 'challenge', label: 'Challenge', w: 108 },
    { id: 'gravity', label: 'Gravity', w: 86 },
    { id: 'shake', label: 'Shake!', w: 76 },
    { id: 'clear', label: 'Clear', w: 66 },
  ].map((a) => {
    const r = { x, y, w: a.w, h, id: a.id, label: a.label };
    x += a.w + 6;
    return r;
  });
  return { tools, materials, actions };
}

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export class World {
  constructor(sfx) {
    this.sfx = sfx;
    this.engine = new Engine();
    this.tool = 'box';
    this.material = 'wood';
    this.challenge = 0; // 0 Sky High, 1 Knockdown, 2 Free Build
    this.score = 0;
    this.bonus = 0;
    this.bestHeight = 0;
    this.toppled = 0;
    this.starDone = false;
    this.paused = false;
    this.banner = '';
    this.bannerT = 0;
    this.effects = []; // smoke / flash / sparks
    this.flash = 0;
    this.grabbed = null;
    this.lastMouse = { x: 0, y: 0 };
    this.lastSpawn = null;
    this.toolbar = toolbarLayout();
    this.engine.onImpact = (s) => this.sfx.thud(s);
    this.engine.onExplode = (x, y) => this.onExplosion(x, y);
    this.buildYard();
  }

  // ---- set pieces -------------------------------------------------------

  buildYard() {
    this.engine.crane();
    this.buildTargets();
    // A starter tower so the yard never opens empty: three boxes at their
    // settled heights (58 px apart), plus a couple of loose balls.
    const gx = 560;
    for (let i = 0; i < 3; i++) {
      this.engine.box(gx, CFG.GROUND_Y - 28 - i * CFG.BOX_LEVEL_DY, 'wood');
    }
    this.engine.ball(700, CFG.GROUND_Y - CFG.BALL_R, 'metal');
    this.engine.ball(180, CFG.GROUND_Y - CFG.BALL_R, 'wood');
  }

  buildTargets() {
    const p = CFG.PLATFORM;
    const cy = p.y - 28; // settled centre on the platform top
    for (let i = 0; i < 3; i++) {
      const b = this.engine.box(p.x + 40 + i * CFG.BOX_STACK_DX, cy, 'wood');
      b.target = true;
      b.homeX = p.x + 40 + i * CFG.BOX_STACK_DX;
      b.counted = false;
    }
  }

  clearPlayerBodies() {
    for (const b of [...this.engine.bodies]) {
      if (b.kind !== 'crane') this.engine.removeBody(b);
    }
    this.effects.length = 0;
    this.grabbed = null;
  }

  resetChallenge() {
    this.clearPlayerBodies();
    this.buildTargets();
    this.bonus = 0;
    this.toppled = 0;
    this.bestHeight = 0;
    this.starDone = false;
    this.banner = CHALLENGES[this.challenge] + ' — go!';
    this.bannerT = 180;
  }

  cycleChallenge() {
    this.challenge = (this.challenge + 1) % CHALLENGES.length;
    this.resetChallenge();
    this.sfx.click();
  }

  // ---- spawning ----------------------------------------------------------

  spawn(tool, x, y) {
    if (y > CFG.TOOLBAR_Y - 10) return null;
    let b = null;
    if (tool === 'box') b = this.engine.box(x, y, this.material);
    else if (tool === 'plank') b = this.engine.plank(x, y, 0, this.material);
    else if (tool === 'ball') b = this.engine.ball(x, y, this.material);
    else if (tool === 'car') b = this.engine.car(x, y);
    else if (tool === 'barrel') b = this.engine.barrel(x, y);
    if (b) this.sfx.pop();
    return b;
  }

  // ---- explosions / effects ----------------------------------------------

  onExplosion(x, y) {
    this.flash = 10;
    this.sfx.boom();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 4;
      this.effects.push({
        kind: 'smoke', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5,
        life: 50 + Math.random() * 30, max: 80, r: 8 + Math.random() * 14,
      });
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 7;
      this.effects.push({
        kind: 'spark', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 18 + Math.random() * 14, max: 32, r: 2 + Math.random() * 2,
      });
    }
  }

  lightFuse(barrel) {
    if (barrel.fuse >= 0) return;
    barrel.fuse = CFG.FUSE_MS;
    this.sfx.fuse();
    this.effects.push({
      kind: 'smoke', x: barrel.parts[0].x, y: barrel.parts[0].y - 16,
      vx: 0, vy: -0.6, life: 40, max: 40, r: 5,
    });
  }

  // ---- per-frame update ---------------------------------------------------

  update(dt, input) {
    // Keyboard shortcuts.
    for (const t of TOOLS) if (input.hit(t.key)) { this.tool = t.id; this.sfx.click(); }
    if (input.hit('g')) { this.engine.gravityOn = !this.engine.gravityOn; this.sfx.click(); }
    if (input.hit('h')) { this.engine.shakeT = 36; this.sfx.rumble(); }
    if (input.hit('c')) { this.clearPlayerBodies(); this.buildTargets(); this.sfx.click(); }
    if (input.hit('r')) this.resetChallenge();
    if (input.hit('m')) { this.sfx.muted = !this.sfx.muted; }
    if (input.hit(' ')) { this.paused = !this.paused; }

    // Toolbar clicks (completed clicks only, so dragging over it is safe).
    const click = input.takeClick();
    if (click && click.y >= CFG.TOOLBAR_Y) {
      for (const b of this.toolbar.tools) {
        if (inside(b, click.x, click.y)) { this.tool = b.id; this.sfx.click(); }
      }
      for (const b of this.toolbar.materials) {
        if (inside(b, click.x, click.y)) { this.material = b.id; this.sfx.click(); }
      }
      for (const b of this.toolbar.actions) {
        if (inside(b, click.x, click.y)) {
          if (b.id === 'challenge') this.cycleChallenge();
          else if (b.id === 'gravity') { this.engine.gravityOn = !this.engine.gravityOn; this.sfx.click(); }
          else if (b.id === 'shake') { this.engine.shakeT = 36; this.sfx.rumble(); }
          else if (b.id === 'clear') { this.clearPlayerBodies(); this.buildTargets(); this.sfx.click(); }
        }
      }
    }

    // Mouse in the playfield.
    if (input.down && input.y < CFG.TOOLBAR_Y) {
      this.handlePress(input);
    } else if (!input.down) {
      this.grabbed = null;
      this.pressHandled = false;
      this.lastSpawn = null;
    }

    // Driving: A/D pushes the wheels of every car.
    const dir = (input.held('d') ? 1 : 0) - (input.held('a') ? 1 : 0);
    if (dir !== 0) {
      for (const b of this.engine.bodies) {
        if (b.kind !== 'car') continue;
        b.drive = dir;
        b.spin += dir * 0.18;
        for (const w of [b.wheelL, b.wheelR]) {
          w.x += dir * 0.85;
          w.px = w.x - dir * 0.85;
        }
      }
    }

    // Grabbed particle follows the mouse, keeping its fling velocity.
    if (this.grabbed) {
      const p = this.grabbed;
      const dx = input.x - this.lastMouse.x;
      const dy = input.y - this.lastMouse.y;
      p.px = input.x - dx;
      p.py = input.y - dy;
      p.x = input.x;
      p.y = input.y;
    }
    this.lastMouse = { x: input.x, y: input.y };

    if (!this.paused) this.engine.step(dt);
    this.updateEffects();
    this.updateGoals();
    if (this.bannerT > 0) this.bannerT--;
    if (this.flash > 0) this.flash--;
  }

  handlePress(input) {
    // First press of a drag: light a barrel, grab a body, or erase.
    if (input.moved < 4 && !this.pressHandled) {
      this.pressHandled = true;
      const near = this.nearestParticle(input.x, input.y, 26);
      if (near) {
        const body = this.engine.bodies.find((b) => b.id === near.body);
        if (body && body.kind === 'barrel' && this.tool !== 'erase') {
          this.lightFuse(body);
          return;
        }
        if (this.tool === 'erase') {
          if (body && body.kind !== 'crane' && !body.target) {
            this.engine.removeBody(body);
            this.sfx.click();
          }
          return;
        }
        if (this.tool === 'grab') {
          const g = this.nearestParticle(input.x, input.y, 40);
          if (g) { this.grabbed = g; return; }
        }
      }
    }
    // Spawn tools: click spawns one, dragging lays a trail.
    if (this.tool === 'box' || this.tool === 'plank' || this.tool === 'ball' ||
        this.tool === 'car' || this.tool === 'barrel') {
      const spacing = this.tool === 'ball' ? 36 : this.tool === 'box' ? 58 : 46;
      if (!this.lastSpawn ||
          Math.hypot(input.x - this.lastSpawn.x, input.y - this.lastSpawn.y) > spacing) {
        this.spawn(this.tool, input.x, input.y);
        this.lastSpawn = { x: input.x, y: input.y };
      }
    }
    if (this.tool === 'erase') {
      const near = this.nearestParticle(input.x, input.y, 28);
      if (near) {
        const body = this.engine.bodies.find((b) => b.id === near.body);
        if (body && body.kind !== 'crane' && !body.target) this.engine.removeBody(body);
      }
    }
    if (this.tool === 'grab' && !this.grabbed) {
      const g = this.nearestParticle(input.x, input.y, 40);
      if (g) this.grabbed = g;
    }
  }

  nearestParticle(x, y, maxD) {
    let best = null;
    let bestD = maxD;
    for (const p of this.engine.particles) {
      if (p.invMass === 0 && p.body !== 0) {
        // The crane anchor is fixed; only its ball/chain can be grabbed.
        if (p.r === 4) continue;
      }
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  updateEffects() {
    for (const e of this.effects) {
      e.x += e.vx;
      e.y += e.vy;
      e.vy += e.kind === 'smoke' ? -0.02 : 0.12;
      e.vx *= 0.985;
      e.life--;
    }
    this.effects = this.effects.filter((e) => e.life > 0);
  }

  updateGoals() {
    const h = this.engine.towerHeightM();
    if (h > this.bestHeight) this.bestHeight = h;
    // Sky High: the tower's top touches the star.
    if (this.challenge === 0 && !this.starDone) {
      let top = CFG.GROUND_Y;
      for (const b of this.engine.bodies) {
        if (b.kind !== 'box' && b.kind !== 'plank') continue;
        for (const p of b.parts) if (p.y < top) top = p.y;
      }
      if (top <= CFG.STAR.y + 14) {
        this.starDone = true;
        this.bonus += 500;
        this.banner = 'STAR TOUCHED! +500';
        this.bannerT = 240;
        this.sfx.chime();
      }
    }
    // Knockdown: a TARGET crate counts when it leaves the platform.
    if (this.challenge === 1) {
      const p = CFG.PLATFORM;
      for (const b of this.engine.bodies) {
        if (!b.target || b.counted) continue;
        const c = this.engine.centre(b);
        if (c.x < p.x - 10 || c.x > p.x + p.w + 10 || c.y > p.y + 34) {
          b.counted = true;
          this.toppled++;
          this.bonus += 100;
          this.banner = `TARGET DOWN! +100  (${this.toppled}/3)`;
          this.bannerT = 200;
          this.sfx.chime();
        }
      }
    }
    this.score = Math.floor(this.bestHeight * 10) + this.bonus;
  }
}

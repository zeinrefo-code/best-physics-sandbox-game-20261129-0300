// Verlet position-based physics, written from scratch for this game.
// Every solid is a set of point particles held together by distance
// constraints: a box is 4 corner particles plus its 2 diagonals, a plank is
// 3 particles in a line, a ball is one heavy particle. Constraints are
// relaxed a few times per step, then particles collide with each other and
// with the static yard (ground, walls, platform, ramp).
import { CFG } from './config.js';

let nextBodyId = 1;

export function makeParticle(x, y, r, invMass) {
  return { x, y, px: x, py: y, r, invMass, body: 0, dead: false };
}

export function makeBody(kind, material, parts, links, extra = {}) {
  const id = nextBodyId++;
  for (const p of parts) p.body = id;
  return { id, kind, material, parts, links, ...extra };
}

// A distance constraint between two particles; rest is their spacing at
// build time. Stiffness 1 keeps boxes rigid.
export function link(a, b, stiff = 1) {
  return { a, b, rest: Math.hypot(a.x - b.x, a.y - b.y), stiff };
}

export class Engine {
  constructor() {
    this.particles = [];
    this.bodies = [];
    this.gravity = CFG.GRAVITY;
    this.gravityOn = true;
    this.shakeT = 0; // frames of earthquake remaining
    this.time = 0;
    this.onImpact = null; // (strength) => void, wired to audio
    this.onExplode = null; // (x, y) => void, wired to audio + flash
  }

  addBody(body) {
    this.bodies.push(body);
    for (const p of body.parts) this.particles.push(p);
    return body;
  }

  removeBody(body) {
    for (const p of body.parts) p.dead = true;
    this.bodies = this.bodies.filter((b) => b !== body);
    this.particles = this.particles.filter((p) => !p.dead);
  }

  // ---- body factories -------------------------------------------------

  box(cx, cy, material) {
    const h = CFG.BOX / 2;
    const mass = material === 'stone' ? 0.55 : material === 'metal' ? 0.75 : 1;
    const c = [
      makeParticle(cx - h, cy - h, CFG.CORNER_R, mass),
      makeParticle(cx + h, cy - h, CFG.CORNER_R, mass),
      makeParticle(cx + h, cy + h, CFG.CORNER_R, mass),
      makeParticle(cx - h, cy + h, CFG.CORNER_R, mass),
    ];
    const links = [
      link(c[0], c[1]), link(c[1], c[2]), link(c[2], c[3]), link(c[3], c[0]),
      link(c[0], c[2]), link(c[1], c[3]),
    ];
    return this.addBody(makeBody('box', material, c, links, { w: CFG.BOX, h: CFG.BOX }));
  }

  plank(cx, cy, angle, material) {
    const half = CFG.PLANK_LEN / 2;
    const dx = Math.cos(angle) * half;
    const dy = Math.sin(angle) * half;
    const mass = material === 'stone' ? 0.55 : material === 'metal' ? 0.8 : 1;
    const p = [
      makeParticle(cx - dx, cy - dy, CFG.CORNER_R, mass),
      makeParticle(cx, cy, CFG.CORNER_R, mass),
      makeParticle(cx + dx, cy + dy, CFG.CORNER_R, mass),
    ];
    const links = [link(p[0], p[1]), link(p[1], p[2]), link(p[0], p[2])];
    return this.addBody(makeBody('plank', material, p, links, { angle }));
  }

  ball(cx, cy, material) {
    const mass = material === 'stone' ? 0.45 : material === 'metal' ? 0.6 : 1;
    const p = makeParticle(cx, cy, CFG.BALL_R, mass);
    return this.addBody(makeBody('ball', material, [p], []));
  }

  barrel(cx, cy) {
    const p = makeParticle(cx, cy, CFG.BARREL_R, 0.9);
    return this.addBody(makeBody('barrel', 'powder', [p], [], { fuse: -1 }));
  }

  // A drivable car: chassis plank + two wheel balls, held by axle links.
  car(cx, cy) {
    const half = 36;
    const ch = [
      makeParticle(cx - half, cy, CFG.CORNER_R, 1),
      makeParticle(cx + half, cy, CFG.CORNER_R, 1),
    ];
    const wl = makeParticle(cx - 24, cy + 18, CFG.WHEEL_R, 0.7);
    const wr = makeParticle(cx + 24, cy + 18, CFG.WHEEL_R, 0.7);
    const links = [
      link(ch[0], ch[1]),
      link(ch[0], wl), link(ch[1], wr),
      link(ch[0], wr), link(ch[1], wl),
      link(wl, wr),
    ];
    const body = makeBody('car', 'metal', [ch[0], ch[1], wl, wr], links, {
      wheelL: wl, wheelR: wr, spin: 0, drive: 0,
    });
    return this.addBody(body);
  }

  // Crane + wrecking ball: a fixed anchor, a chain of light links, and one
  // heavy steel ball at the end. The anchor never moves (invMass 0).
  crane() {
    const anchor = makeParticle(CFG.CRANE_X, CFG.CRANE_Y, 4, 0);
    const chain = [anchor];
    for (let i = 1; i <= CFG.CHAIN_LINKS; i++) {
      chain.push(makeParticle(
        CFG.CRANE_X + i * 3, CFG.CRANE_Y + i * CFG.CHAIN_LEN, CFG.CHAIN_R, 1,
      ));
    }
    const ball = makeParticle(
      CFG.CRANE_X + CFG.CHAIN_LINKS * 3, CFG.CRANE_Y + CFG.CHAIN_LINKS * CFG.CHAIN_LEN,
      CFG.WRECK_R, 0.35,
    );
    const parts = [...chain, ball];
    const links = [];
    for (let i = 0; i < chain.length - 1; i++) links.push(link(chain[i], chain[i + 1]));
    links.push(link(chain[chain.length - 1], ball));
    const body = makeBody('crane', 'metal', parts, links, { anchor, ball, chain });
    return this.addBody(body);
  }

  // ---- simulation ------------------------------------------------------

  step(dtMs) {
    this.time += dtMs;
    // Two half-steps per frame: smaller penetrations per pass make the
    // constraint solver converge far better, which is what keeps a stack
    // of boxes standing instead of walking apart.
    for (let s = 0; s < 2; s++) this.substep(dtMs / 2);

    // Barrel fuses tick down here; an explosion is resolved by the world.
    for (const b of this.bodies) {
      if (b.kind === 'barrel' && b.fuse >= 0) {
        b.fuse -= dtMs;
        if (b.fuse <= 0) this.explode(b);
      }
    }
  }

  substep(dtMs) {
    const g = (this.gravityOn ? this.gravity : 0) / 2;

    // Verlet integration.
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const vx = (p.x - p.px) * CFG.DAMPING;
      const vy = (p.y - p.py) * CFG.DAMPING;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
      if (this.shakeT > 0) p.x += (Math.random() - 0.5) * 1.6;
    }
    if (this.shakeT > 0) this.shakeT--;

    // Relax constraints several times. Particle-particle friction runs on
    // every pass, not just the final one: the push-apart of two corner
    // particles is tilted whenever the boxes are offset by a hair, and
    // without friction on every pass that tilt walks the stack apart.
    for (let it = 0; it < CFG.ITERATIONS; it++) {
      for (const b of this.bodies) {
        for (const c of b.links) this.relax(c);
      }
      this.collideStatics(false);
      this.collideParticles(true);
    }
    // One final pass with friction, so stacked boxes grip instead of
    // sliding apart on their corner-to-corner contacts.
    this.collideStatics(true);
    this.collideParticles(true);
  }

  relax(c) {
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return;
    const diff = ((d - c.rest) / d) * 0.5 * c.stiff;
    const w = a.invMass + b.invMass;
    if (w === 0) return;
    const fa = a.invMass / w;
    const fb = b.invMass / w;
    a.x += dx * diff * 2 * fa;
    a.y += dy * diff * 2 * fa;
    b.x -= dx * diff * 2 * fb;
    b.y -= dy * diff * 2 * fb;
  }

  collideStatics(withFriction) {
    const plat = CFG.PLATFORM;
    const ramp = CFG.RAMP;
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      // Ground and walls.
      if (p.y > CFG.GROUND_Y - p.r) {
        p.y = CFG.GROUND_Y - p.r;
        if (withFriction) {
          if (p.y - p.py > 0) p.py = p.y; // rest: no sinking velocity
          p.px += (p.x - p.px) * 0.3; // ground grip
        }
      }
      if (p.x < CFG.WALL_L + p.r) { p.x = CFG.WALL_L + p.r; if (withFriction && p.x - p.px < 0) p.px = p.x; }
      if (p.x > CFG.WALL_R - p.r) { p.x = CFG.WALL_R - p.r; if (withFriction && p.x - p.px > 0) p.px = p.x; }
      if (p.y < p.r) p.y = p.r;
      // Platform: a solid slab; push the particle out of its top face (or
      // sides) by the shortest exit.
      if (p.x > plat.x - p.r && p.x < plat.x + plat.w + p.r &&
          p.y > plat.y - p.r && p.y < plat.y + plat.h + p.r) {
        const up = p.y - (plat.y - p.r);
        const down = (plat.y + plat.h + p.r) - p.y;
        const left = p.x - (plat.x - p.r);
        const right = (plat.x + plat.w + p.r) - p.x;
        const m = Math.min(up, down, left, right);
        if (m === up) {
          p.y = plat.y - p.r;
          if (withFriction) {
            if (p.y - p.py > 0) p.py = p.y; // rest on the platform
            p.px += (p.x - p.px) * 0.3; // platform grip
          }
        }
        else if (m === down) p.y = plat.y + plat.h + p.r;
        else if (m === left) p.x = plat.x - p.r;
        else p.x = plat.x + plat.w + p.r;
      }
      // Ramp: a sloped segment; keep particles above its surface.
      const rx = ramp.x2 - ramp.x1;
      const ry = ramp.y2 - ramp.y1;
      const len2 = rx * rx + ry * ry;
      let t = ((p.x - ramp.x1) * rx + (p.y - ramp.y1) * ry) / len2;
      t = Math.max(0, Math.min(1, t));
      const qx = ramp.x1 + rx * t;
      const qy = ramp.y1 + ry * t;
      const ddx = p.x - qx;
      const ddy = p.y - qy;
      const d = Math.hypot(ddx, ddy);
      if (d < p.r + 2 && d > 0.001 && p.y > qy - p.r - 2) {
        // Only push up/out when the particle is on the ramp's upper side.
        const nx = ddx / d;
        const ny = ddy / d;
        if (ny < 0.2) {
          p.x = qx + nx * (p.r + 2);
          p.y = qy + ny * (p.r + 2);
        }
      }
    }
  }

  collideParticles(withFriction) {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.body === b.body) continue; // same solid: constraints own it
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const fa = a.invMass / w;
        const fb = b.invMass / w;
        // Relative velocity and the contact frame, read BEFORE the push:
        // the push itself moves the positions, so a velocity read after it
        // would mistake the correction for motion and inject energy.
        const nx = dx / d;
        const ny = dy / d;
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const tx = -ny;
        const ty = nx;
        const vt = rvx * tx + rvy * ty;
        a.x -= dx * push * fa;
        a.y -= dy * push * fa;
        b.x += dx * push * fb;
        b.y += dy * push * fb;
        if (this.onImpact && (min - d) > 2.5) this.onImpact(min - d);
        if (withFriction) {
          // Tangential friction: damp the relative sliding velocity so
          // stacked boxes grip instead of walking off each other.
          const mu = 0.45;
          a.px -= tx * vt * mu * fa;
          a.py -= ty * vt * mu * fa;
          b.px += tx * vt * mu * fb;
          b.py += ty * vt * mu * fb;
          // Static friction: a resting contact also creeps sideways a hair
          // each step (the push-apart normal tilts with any offset), and
          // velocity damping alone never removes that drift. When the
          // contact is nearly still, cancel the tangential drift directly
          // in the positions — shifting x and px together, so no velocity
          // is created or destroyed. Fast impacts (|vt| large) are left
          // alone, so a flung ball still knocks a tower over.
          const s = 0.8 * Math.max(0, 1 - Math.abs(vt) / 2);
          if (s > 0) {
            const cx = tx * vt * s;
            const cy = ty * vt * s;
            a.x += cx * fa; a.y += cy * fa;
            a.px += cx * fa; a.py += cy * fa;
            b.x -= cx * fb; b.y -= cy * fb;
            b.px -= cx * fb; b.py -= cy * fb;
          }
        }
      }
    }
  }

  explode(barrel) {
    const p = barrel.parts[0];
    const bx = p.x;
    const by = p.y;
    for (const q of this.particles) {
      if (q.invMass === 0 || q === p) continue;
      const dx = q.x - bx;
      const dy = q.y - by;
      const d = Math.hypot(dx, dy);
      if (d < CFG.BLAST_RADIUS && d > 1) {
        const f = (1 - d / CFG.BLAST_RADIUS) * CFG.BLAST_POWER;
        q.x += (dx / d) * f;
        q.y += (dy / d) * f - f * 0.35; // a little lift
      }
    }
    this.removeBody(barrel);
    this.shakeT = 14;
    if (this.onExplode) this.onExplode(bx, by);
  }

  // Highest box/plank particle, in metres above the ground.
  towerHeightM() {
    let top = CFG.GROUND_Y;
    for (const b of this.bodies) {
      if (b.kind !== 'box' && b.kind !== 'plank') continue;
      for (const p of b.parts) if (p.y < top) top = p.y;
    }
    return Math.max(0, (CFG.GROUND_Y - top) / CFG.PX_PER_M);
  }

  centre(body) {
    let x = 0;
    let y = 0;
    for (const p of body.parts) { x += p.x; y += p.y; }
    return { x: x / body.parts.length, y: y / body.parts.length };
  }
}

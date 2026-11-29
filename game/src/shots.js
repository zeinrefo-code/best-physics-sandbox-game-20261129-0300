// Staged screenshot scenes (?shot=cover|collapse|flight|build). Each builds
// a fixed arrangement on a fresh yard, runs a fixed number of physics
// steps, and freezes — so the screenshot is a reproducible render of the
// game's own code. Boxes are always placed at their settled heights
// (58 px per level), never dropped, or the stack blows apart.
import { CFG } from './config.js';

function settledY(level) {
  return CFG.GROUND_Y - 28 - level * CFG.BOX_LEVEL_DY;
}

function tower(world, cx, levels, materials) {
  for (let i = 0; i < levels; i++) {
    world.engine.box(cx, settledY(i), materials[i % materials.length]);
  }
}

function freshScene(world, challenge) {
  world.clearPlayerBodies();
  world.buildTargets();
  world.challenge = challenge;
  world.bannerT = 0;
}

function settle(world, steps) {
  for (let i = 0; i < steps; i++) world.engine.step(16);
  world.flash = 0; // an explosion's flash is a live-play effect, not for a still
  world.updateGoals();
}

export function buildShot(world, name) {
  const eng = world.engine;
  if (name === 'cover') {
    // Standing 5-level tower, balls mid-air, wrecking ball mid-swing.
    freshScene(world, 0);
    tower(world, 620, 5, ['wood', 'metal', 'wood', 'stone', 'wood']);
    eng.ball(740, CFG.GROUND_Y - CFG.BALL_R, 'metal');
    eng.ball(500, 170, 'wood');
    eng.ball(760, 130, 'stone');
    eng.car(330, 601);
    eng.barrel(830, CFG.GROUND_Y - CFG.BARREL_R);
    // Pull the wrecking ball aside so it swings through the frame.
    const crane = eng.bodies.find((b) => b.kind === 'crane');
    const ax = crane.anchor.x;
    const ay = crane.anchor.y;
    const tx = 460;
    const ty = 262;
    crane.chain.forEach((p, i) => {
      const t = i / CFG.CHAIN_LINKS;
      p.x = ax + (tx - ax) * t;
      p.y = ay + (ty - ay) * t;
      p.px = p.x; p.py = p.y;
    });
    crane.ball.x = tx; crane.ball.y = ty;
    crane.ball.px = tx; crane.ball.py = ty;
    settle(world, 26);
  } else if (name === 'collapse') {
    // Seven-level tower with a lit barrel beside its base, caught mid-collapse.
    freshScene(world, 0);
    tower(world, 640, 7, ['wood', 'wood', 'metal', 'wood', 'stone', 'wood', 'metal']);
    const barrel = eng.barrel(692, CFG.GROUND_Y - CFG.BARREL_R);
    world.lightFuse(barrel);
    eng.ball(480, 200, 'stone');
    eng.ball(820, 160, 'wood');
    settle(world, 122); // fuse blows at ~step 94, then 28 steps of debris
  } else if (name === 'flight') {
    // Car launched off the ramp, mid-air, wheels spinning. The car is
    // posed just past the ramp's lip, nose-up, with forward velocity —
    // spawning it on the slope itself would wedge a wheel under the
    // ramp surface and flip it.
    freshScene(world, 2);
    const car = eng.car(360, 450);
    const ang = -0.2; // nose-up
    const cx = 360;
    const cy = 450;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const place = (p, lx, ly) => {
      p.x = cx + lx * ca - ly * sa;
      p.y = cy + lx * sa + ly * ca;
      p.px = p.x - 5; // forward velocity, no vertical velocity
      p.py = p.y;
    };
    place(car.parts[0], -36, 0);
    place(car.parts[1], 36, 0);
    place(car.wheelL, -24, 18);
    place(car.wheelR, 24, 18);
    tower(world, 700, 2, ['wood', 'metal']);
    eng.ball(880, 180, 'wood');
    for (let i = 0; i < 12; i++) {
      eng.step(16);
      car.spin += 0.3;
    }
    world.updateGoals();
  } else if (name === 'build') {
    // A standing tower, spare crates and the TARGET crates on the platform:
    // the visible result of construction.
    freshScene(world, 1);
    tower(world, 420, 3, ['wood', 'metal', 'wood']);
    eng.box(540, settledY(0), 'stone');
    eng.box(616, settledY(0), 'wood');
    eng.box(578, settledY(1), 'metal');
    eng.car(950, 601);
    eng.barrel(350, CFG.GROUND_Y - CFG.BARREL_R);
    settle(world, 30);
  }
}

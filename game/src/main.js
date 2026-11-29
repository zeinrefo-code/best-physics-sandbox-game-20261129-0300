// Wreck Yard — entry point. Live mode runs the game loop; ?shot=<name>
// builds a staged scene, steps it a fixed number of times, renders once
// and freezes, for screenshots.
import { CFG } from './config.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import { World } from './world.js';
import { drawWorld } from './render.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.W;
canvas.height = CFG.H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const sfx = new Sfx();
const world = new World(sfx);
const input = new Input(canvas);
input.onFirstGesture = () => sfx.ensure();

if (shot) {
  // Staged scene: deterministic, frozen after its fixed step count.
  document.title = `Wreck Yard — shot: ${shot}`;
  buildShot(world, shot);
  drawWorld(ctx, world, 0);
} else {
  // Live game.
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(33, now - last);
    last = now;
    world.update(dt, input);
    input.endFrame();
    drawWorld(ctx, world, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

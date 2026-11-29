// Mouse + keyboard state, kept in one place so world.js and main.js never
// touch DOM events directly. Coordinates are canvas pixels (the canvas is
// fixed at 1280x720, so client coords scale by its bounding box).
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.x = 0;
    this.y = 0;
    this.down = false;
    this.downX = 0;
    this.downY = 0;
    this.moved = 0; // px dragged since mousedown
    this.keys = new Set();
    this.pressed = new Set(); // keys hit since last poll (edge-triggered)
    this.clicked = null; // {x, y} of the last completed click, consumed by poll
    this.onFirstGesture = null;

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height,
      };
    };
    canvas.addEventListener('mousedown', (e) => {
      const p = pos(e);
      this.x = p.x; this.y = p.y;
      this.down = true;
      this.downX = p.x; this.downY = p.y;
      this.moved = 0;
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('mousemove', (e) => {
      const p = pos(e);
      if (this.down) this.moved += Math.hypot(p.x - this.x, p.y - this.y);
      this.x = p.x; this.y = p.y;
    });
    window.addEventListener('mouseup', (e) => {
      const p = pos(e);
      this.x = p.x; this.y = p.y;
      if (this.down) this.clicked = { x: p.x, y: p.y, dragged: this.moved };
      this.down = false;
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      this.pressed.add(e.key.toLowerCase());
      if (this.onFirstGesture) this.onFirstGesture();
      if ([' ', 'arrowup', 'arrowdown'].includes(e.key.toLowerCase())) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Was this key pressed since the last call? Consumes it.
  hit(key) {
    const k = key.toLowerCase();
    if (this.pressed.has(k)) { this.pressed.delete(k); return true; }
    return false;
  }

  held(key) { return this.keys.has(key.toLowerCase()); }

  takeClick() {
    const c = this.clicked;
    this.clicked = null;
    return c;
  }

  endFrame() { this.pressed.clear(); }
}

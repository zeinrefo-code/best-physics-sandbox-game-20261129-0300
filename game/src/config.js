// Wreck Yard — tuning constants. One place for every number the sim uses,
// so the feel can be adjusted without hunting through the engine.
export const CFG = {
  W: 1280,
  H: 720,
  // Playfield: the toolbar strip lives at the bottom of the canvas.
  TOOLBAR_Y: 656,
  TOOLBAR_H: 64,
  // Ground line and walls (particles rest against these).
  GROUND_Y: 632,
  WALL_L: 8,
  WALL_R: 1272,
  // Verlet integration.
  GRAVITY: 0.38,
  DAMPING: 0.992,
  ITERATIONS: 4,
  // Particle radii.
  CORNER_R: 6,
  BALL_R: 17,
  BARREL_R: 17,
  WHEEL_R: 13,
  CHAIN_R: 5,
  WRECK_R: 22,
  // Boxes are 44 px on a side; with 6 px corner particles they behave as
  // ~56 px tall, so settled stack levels sit 58 px apart.
  BOX: 44,
  BOX_STACK_DX: 76,
  BOX_LEVEL_DY: 58,
  PLANK_LEN: 92,
  PLANK_THICK: 10,
  // Set pieces.
  CRANE_X: 320,
  CRANE_Y: 88,
  CHAIN_LINKS: 9,
  CHAIN_LEN: 26,
  RAMP: { x1: 36, y1: 628, x2: 300, y2: 552 },
  PLATFORM: { x: 880, y: 470, w: 260, h: 18 },
  STAR: { x: 640, y: 132 },
  // 1 metre of tower = 40 px, for the HUD height readout.
  PX_PER_M: 40,
  // Explosion.
  BLAST_RADIUS: 210,
  BLAST_POWER: 15,
  FUSE_MS: 1500,
};

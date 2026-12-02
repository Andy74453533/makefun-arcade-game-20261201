// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 540,
  fireCooldown: 0.16,
  bulletSpeed: 780,
  invulnerable: 2.5,
  minY: 380,
  maxY: 690,
};

export const LIVES = 3;

/** Points per enemy kind, before the combo multiplier. */
export const POINTS = { drifter: 50, weaver: 100, bulwark: 200, goldcore: 500, cell: 25 };

export const ENEMY = {
  drifter: { radius: 18, hp: 1, speed: 95, score: 50 },
  weaver: { radius: 17, hp: 1, speed: 130, score: 100 },
  bulwark: { radius: 30, hp: 3, speed: 55, score: 200 },
  goldcore: { radius: 15, hp: 1, speed: 170, score: 500 },
};

export const CELL = { radius: 10, fallSpeed: 130, magnetRadius: 110, magnetPull: 420 };

export const COMBO = { perMultiplier: 8, maxMultiplier: 5 };

/** Seconds between wave-clear bonus and the next wave's first spawn. */
export const WAVE_GAP = 2.5;

export const PALETTE = {
  backdrop: '#05060f',
  nebulaA: '#1a1440',
  nebulaB: '#3d0f38',
  nebulaC: '#0b2b3a',
  player: '#37e6ff',
  playerCore: '#e8fbff',
  bullet: '#7df3ff',
  enemyBullet: '#ff5d7a',
  drifter: '#ff4fd8',
  weaver: '#ff9a3d',
  bulwark: '#ff3b4e',
  goldcore: '#ffd94a',
  cell: '#4affc3',
  text: '#eef4ff',
  muted: '#8b93b8',
  panel: '#0d1026',
  panelEdge: '#2c3a6e',
  danger: '#ff3b4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-drift-salvage-run.best';

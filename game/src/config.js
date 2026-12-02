// STARSHARD ARCADE — every tuning number, colour, and constant in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.

export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const PLAYER = {
  width: 44,
  height: 32,
  speed: 480,
  invulnerable: 1.0,
  shootCooldown: 0.12,
};

export const LIVES = 3;

export const SHARD = {
  baseSpeed: 140,
  speedPerWave: 18,
  speedJitter: 40,
  minSize: 20,
  maxSize: 40,
  baseInterval: 0.85,
  intervalScale: 0.92,
  minInterval: 0.18,
  baseCount: 3,
  countPerWave: 1,
  maxCount: 18,
  points: 25,
  closeRangeBonus: 2.0,
  closeRangeThreshold: 180,
  zigzagAmplitude: 60,
  zigzagFrequency: 1.8,
  spinSpeed: 2.2,
  formationSpacing: 70,
};

export const STAR_SHARD = {
  size: 36,
  speed: 90,
  points: 500,
  multiplier: 2.0,
  multiplierDuration: 10.0,
  spawnChancePerWave: 0.15,
  maxPerWave: 1,
};

export const BULLET = {
  width: 6,
  height: 22,
  speed: 720,
  maxActive: 12,
};

export const WAVE = {
  transitionDelay: 1.5,
  maxWaves: 99,
};

export const PARTICLE = {
  maxParticles: 120,
  shardExplosionCount: 14,
  starShardExplosionCount: 28,
  life: 0.6,
  speed: 180,
  size: 3,
};

export const PALETTE = {
  backdrop: '#06080c',
  space: '#0a0d14',
  spaceDeep: '#080a0f',
  player: '#00fff7',
  playerAccent: '#0088ff',
  playerGlow: '#00ffff',
  shard: '#ff6b9d',
  shardCore: '#ff2d6d',
  shardGlow: '#ff0044',
  shardZigzag: '#ff9ec7',
  shardSpin: '#ff4488',
  shardFormation: '#ff1155',
  starShard: '#ffd700',
  starShardCore: '#fff8a0',
  starShardGlow: '#ffff00',
  bullet: '#00fff7',
  bulletGlow: '#80ffff',
  particle: '#ff6b9d',
  particleStar: '#ffd700',
  text: '#e8f0ff',
  textDim: '#6a8ab0',
  hudBg: 'rgba(6,8,12,0.85)',
  panel: '#10141c',
  panelBorder: '#00fff7',
  flashRed: 'rgba(255,0,40,0.55)',
  flashGold: 'rgba(255,215,0,0.45)',
};

export const FONT = '"JetBrains Mono", "Fira Code", "Consolas", monospace';

export const BEST_KEY = 'starshard-arcade.best';

export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  OVER: 'over',
};

export const SHARD_TYPE = {
  NORMAL: 0,
  ZIGZAG: 1,
  SPIN: 2,
  FORMATION: 3,
  STAR: 4,
};

export const EVENT = {
  HIT: 1,
  STAR_SHARD: 2,
  OVER: 4,
  WAVE_COMPLETE: 8,
};
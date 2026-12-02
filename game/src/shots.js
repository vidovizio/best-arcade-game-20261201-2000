// STARSHARD ARCADE — deterministic screenshot staging via ?shot=start|play|wave|end&seed=N.
// Each scene builds a deterministic world state for that scene type.

import { FIELD, PLAYER, STEP, SHARD, STAR_SHARD, WAVE, EVENT, SHARD_TYPE, SCREEN } from './config.js';

function randForSeed(seed) {
  let a = seed >>> 0;
  return function() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) >>> 0;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

function randf(random) {
  return random() / 4294967296;
}

function randRange(random, min, max) {
  return min + randf(random) * (max - min);
}

export function stageShot(name, world, seed = 1) {
  const r = randForSeed(seed);
  world.reset();
  let screen = SCREEN.TITLE;
  let best = 0;

  if (name === 'start') {
    // Title screen — nothing to do, just fresh world
    screen = SCREEN.TITLE;
  } else if (name === 'play') {
    // Early wave 1: 3 normal shards falling, player centered, score ~50
    world.state.score = 50;
    world.state.wave = 1;
    world.state.lives = 3;
    world.state.multiplier = 1;
    world.state.player.x = FIELD.width / 2 - PLAYER.width / 2;
    world.state.player.y = FIELD.height - PLAYER.height - 20;

    // Spawn 3 shards at different heights
    const waveSpeed = SHARD.baseSpeed;
    world.spawnShardAt(FIELD.width * 0.2, 100, SHARD_TYPE.NORMAL, waveSpeed);
    world.spawnShardAt(FIELD.width * 0.5, 250, SHARD_TYPE.NORMAL, waveSpeed);
    world.spawnShardAt(FIELD.width * 0.8, 400, SHARD_TYPE.NORMAL, waveSpeed);

    screen = SCREEN.PLAY;
  } else if (name === 'wave') {
    // Later wave (wave 5): mixed types, many shards, one Star Shard
    world.state.score = 1250;
    world.state.wave = 5;
    world.state.lives = 2;
    world.state.multiplier = 2;
    world.state.multiplierTimer = 6;
    world.state.player.x = FIELD.width / 2 - PLAYER.width / 2;
    world.state.player.y = FIELD.height - PLAYER.height - 20;

    const waveSpeed = SHARD.baseSpeed + SHARD.speedPerWave * 4;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const x = 60 + (i % 4) * 280 + randRange(r, -30, 30);
      const y = 50 + Math.floor(i / 4) * 150 + randRange(r, -40, 40);
      let type = SHARD_TYPE.NORMAL;
      if (i % 3 === 1) type = SHARD_TYPE.ZIGZAG;
      else if (i % 3 === 2) type = SHARD_TYPE.SPIN;
      world.spawnShardAt(x, y, type, waveSpeed);
    }
    // Add a Star Shard
    world.spawnShardAt(FIELD.width * 0.7, 200, SHARD_TYPE.STAR, STAR_SHARD.speed);

    screen = SCREEN.PLAY;
  } else if (name === 'end') {
    // Game over screen
    world.state.score = 5430;
    world.state.wave = 7;
    world.state.lives = 0;
    world.state.gameOver = true;
    world.state.deathReason = 'Shard lolos!';
    screen = SCREEN.OVER;
  }

  best = world.state.score;
  return { screen, best };
}

export function autopilot(state, horizon) {
  const player = state.player;
  const px = player.x + player.width / 2;
  const py = player.y + player.height / 2;

  // Priority: chase Star Shard if visible
  const star = findNearestStarShard(state);
  let targetX = FIELD.width / 2;
  let targetY = py;

  if (star) {
    targetX = star.x + star.width / 2;
    targetY = star.y + star.height / 2;
  } else {
    // Otherwise avoid threats and stay centered
    let threat = null;
    let bestThreatDist = Infinity;
    for (const s of state.shards) {
      if (!s.active || s.type === SHARD_TYPE.STAR) continue;
      const sx = s.x + s.width / 2;
      const sy = s.y + s.height / 2;
      if (sy < py - 50) continue; // only care about shards ahead
      const dx = sx - px;
      const dy = sy - py;
      const d = dx * dx + dy * dy;
      if (d < bestThreatDist) {
        bestThreatDist = d;
        threat = s;
      }
    }
    if (threat) {
      // Move away from threat horizontally
      targetX = px + (px > threat.x ? 80 : -80);
    }
  }

  const wantedX = targetX > px + 10 ? 1 : targetX < px - 10 ? -1 : 0;
  const wantedY = targetY > py + 10 ? 1 : targetY < py - 10 ? -1 : 0;

  let bestX = wantedX;
  let bestY = wantedY;
  let bestTime = timeToHit(state, wantedX, wantedY, horizon);

  for (const dx of DIRECTIONS) {
    for (const dy of DIRECTIONS) {
      if (dx === wantedX && dy === wantedY) continue;
      const time = timeToHit(state, dx, dy, horizon);
      if (time > bestTime) {
        bestTime = time;
        bestX = dx;
        bestY = dy;
      }
    }
  }

  // Fire if there's any shard above the player
  let fire = false;
  for (const s of state.shards) {
    if (!s.active) continue;
    const sy = s.y + s.height / 2;
    if (sy < py) {
      fire = true;
      break;
    }
  }

  return { x: bestX, y: bestY, fire };
}

function timeToHit(state, directionX, directionY, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const nx = Math.min(FIELD.width - player.width, Math.max(0, player.x + directionX * PLAYER.speed * t));
    const ny = Math.min(FIELD.height - player.height - 8, Math.max(0, player.y + directionY * PLAYER.speed * t));
    for (const s of state.shards) {
      if (!s.active || s.type === SHARD_TYPE.STAR) continue;
      const sx = s.x + s.width / 2;
      const sy = s.y + s.height / 2 + s.speed * t;
      const dx = sx - (nx + player.width / 2);
      const dy = sy - (ny + player.height / 2);
      if (Math.abs(dx) < player.width / 2 + s.width / 2 + MARGIN &&
          Math.abs(dy) < player.height / 2 + s.height / 2 + MARGIN) return t;
    }
  }
  return Infinity;
}

function findNearestStarShard(state) {
  let nearest = null;
  let bestDist = Infinity;
  for (const s of state.shards) {
    if (!s.active || s.type !== SHARD_TYPE.STAR) continue;
    const dx = s.x + s.width / 2 - (state.player.x + state.player.width / 2);
    const dy = s.y + s.height / 2 - (state.player.y + state.player.height / 2);
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      nearest = s;
    }
  }
  return nearest;
}

const HORIZON_PLAY = 0.7;
const HORIZON_WAVE = 0.8;
const HORIZON_END = 0.25;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 14;
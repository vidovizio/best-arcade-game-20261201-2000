// STARSHARD ARCADE — the game rules and state, no drawing, no browser.
// Player ship, shards (normal, zigzag, spin, formation, star), bullets, particles.
// step() advances one fixed step and returns event flags; caller handles screens/sound.
// Nothing allocates after createWorld returns.

import {
  FIELD, STEP, PLAYER, LIVES, SHARD, STAR_SHARD, BULLET, WAVE, PARTICLE,
  SHARD_TYPE, EVENT,
} from './config.js';

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function circleOverlaps(cx, cy, cr, rx, ry, rw, rh) {
  const dx = Math.max(rx, Math.min(cx, rx + rw)) - cx;
  const dy = Math.max(ry, Math.min(cy, ry + rh)) - cy;
  return dx * dx + dy * dy <= cr * cr;
}

export function createWorld(random) {
  const player = {
    x: 0,
    y: 0,
    width: PLAYER.width,
    height: PLAYER.height,
    invulnerable: 0,
    shootTimer: 0,
  };

  const shardPoolSize = 256;
  const shards = [];
  for (let i = 0; i < shardPoolSize; i++) {
    shards.push({
      active: false,
      type: SHARD_TYPE.NORMAL,
      x: 0, y: 0,
      width: 0, height: 0,
      speed: 0,
      angle: 0,
      spin: 0,
      zigzagPhase: 0,
      zigzagOffset: 0,
      formationIndex: 0,
      formationCount: 0,
      formationPhase: 0,
      points: SHARD.points,
    });
  }

  const bulletPoolSize = BULLET.maxActive;
  const bullets = [];
  for (let i = 0; i < bulletPoolSize; i++) {
    bullets.push({
      active: false,
      x: 0, y: 0,
      width: BULLET.width,
      height: BULLET.height,
      speed: BULLET.speed,
    });
  }

  const particlePoolSize = PARTICLE.maxParticles;
  const particles = [];
  for (let i = 0; i < particlePoolSize; i++) {
    particles.push({
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      life: 0,
      maxLife: 0,
      color: '#ff6b9d',
      size: PARTICLE.size,
      isStar: false,
    });
  }

  const state = {
    player,
    shards,
    bullets,
    particles,
    score: 0,
    lives: LIVES,
    wave: 1,
    waveTimer: 0,
    shardsSpawnedThisWave: 0,
    shardsDestroyedThisWave: 0,
    shardsRequiredForWave: 0,
    waveTransition: false,
    waveTransitionTimer: 0,
    multiplier: 1.0,
    multiplierTimer: 0,
    elapsed: 0,
    gameOver: false,
    deathReason: '',
    deathFlash: 0,
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.y = FIELD.height - player.height - 24;
    player.invulnerable = 0;
    player.shootTimer = 0;

    for (const s of shards) s.active = false;
    for (const b of bullets) b.active = false;
    for (const p of particles) p.active = false;

    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.waveTimer = 0;
    state.shardsSpawnedThisWave = 0;
    state.shardsDestroyedThisWave = 0;
    state.shardsRequiredForWave = calculateShardsForWave(1);
    state.waveTransition = false;
    state.waveTransitionTimer = 0;
    state.multiplier = 1.0;
    state.multiplierTimer = 0;
    state.elapsed = 0;
    state.gameOver = false;
    state.deathReason = '';
    state.deathFlash = 0;
  }

  function calculateShardsForWave(wave) {
    const count = Math.min(SHARD.baseCount + SHARD.countPerWave * (wave - 1), SHARD.maxCount);
    return count;
  }

  function getShardSpeed(wave) {
    return SHARD.baseSpeed + SHARD.speedPerWave * (wave - 1) + random() * SHARD.speedJitter;
  }

  function getSpawnInterval(wave) {
    return Math.max(SHARD.minInterval, SHARD.baseInterval * SHARD.intervalScale ** (wave - 1));
  }

  function freeShard() {
    for (const s of shards) if (!s.active) return s;
    return null;
  }

  function freeBullet() {
    for (const b of bullets) if (!b.active) return b;
    return null;
  }

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return null;
  }

  function spawnShard(type) {
    const s = freeShard();
    if (!s) return;

    const size = SHARD.minSize + random() * (SHARD.maxSize - SHARD.minSize);
    s.active = true;
    s.type = type;
    s.width = size;
    s.height = size;
    s.x = size / 2 + random() * (FIELD.width - size);
    s.y = -size;
    s.speed = getShardSpeed(state.wave);
    s.angle = 0;
    s.spin = 0;
    s.zigzagPhase = random() * Math.PI * 2;
    s.zigzagOffset = 0;
    s.formationIndex = 0;
    s.formationCount = 0;
    s.formationPhase = 0;
    s.points = SHARD.points;

    switch (type) {
      case SHARD_TYPE.ZIGZAG:
        s.spin = 0;
        s.zigzagPhase = random() * Math.PI * 2;
        break;
      case SHARD_TYPE.SPIN:
        s.spin = (random() < 0.5 ? -1 : 1) * SHARD.spinSpeed;
        break;
      case SHARD_TYPE.FORMATION:
        s.formationPhase = random() * Math.PI * 2;
        break;
      case SHARD_TYPE.STAR:
        s.width = STAR_SHARD.size;
        s.height = STAR_SHARD.size;
        s.x = STAR_SHARD.size / 2 + random() * (FIELD.width - STAR_SHARD.size);
        s.y = -STAR_SHARD.size;
        s.speed = STAR_SHARD.speed;
        s.points = STAR_SHARD.points;
        break;
    }
  }

  function spawnShardAt(x, y, type, speed) {
    const s = freeShard();
    if (!s) return;
    const size = (type === SHARD_TYPE.STAR) ? STAR_SHARD.size : (SHARD.minSize + random() * (SHARD.maxSize - SHARD.minSize));
    s.active = true;
    s.type = type;
    s.width = size;
    s.height = size;
    s.x = x;
    s.y = y;
    s.speed = speed ?? getShardSpeed(state.wave);
    s.angle = 0;
    s.spin = 0;
    s.zigzagPhase = random() * Math.PI * 2;
    s.zigzagOffset = 0;
    s.formationIndex = 0;
    s.formationCount = 0;
    s.formationPhase = 0;
    s.points = (type === SHARD_TYPE.STAR) ? STAR_SHARD.points : SHARD.points;

    if (type === SHARD_TYPE.ZIGZAG) {
      s.spin = 0;
      s.zigzagPhase = random() * Math.PI * 2;
    } else if (type === SHARD_TYPE.SPIN) {
      s.spin = (random() < 0.5 ? -1 : 1) * SHARD.spinSpeed;
    } else if (type === SHARD_TYPE.FORMATION) {
      s.formationPhase = random() * Math.PI * 2;
    }
  }

  function spawnBullet(aimX, aimY) {
    if (player.shootTimer > 0) return;
    const b = freeBullet();
    if (!b) return;

    const dx = aimX - (player.x + player.width / 2);
    const dy = aimY - (player.y + player.height / 2);
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    b.active = true;
    b.x = player.x + player.width / 2 - b.width / 2;
    b.y = player.y - b.height;
    b.vx = ux * b.speed;
    b.vy = uy * b.speed;
    player.shootTimer = PLAYER.shootCooldown;
  }

  function spawnParticles(x, y, count, color, isStar) {
    for (let i = 0; i < count; i++) {
      const p = freeParticle();
      if (!p) break;
      const angle = random() * Math.PI * 2;
      const speed = PARTICLE.speed * (0.5 + random() * 0.5);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = PARTICLE.life * (0.6 + random() * 0.4);
      p.maxLife = p.life;
      p.color = color;
      p.size = PARTICLE.size * (0.7 + random() * 0.6);
      p.isStar = isStar;
    }
  }

  function applyScore(points) {
    state.score += Math.round(points * state.multiplier);
  }

  function activateMultiplier() {
    state.multiplier = STAR_SHARD.multiplier;
    state.multiplierTimer = STAR_SHARD.multiplierDuration;
  }

  function playerHit(reason) {
    if (player.invulnerable > 0) return;
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.deathReason = reason;
    state.deathFlash = 0.3;
    if (state.lives <= 0) {
      state.gameOver = true;
    }
  }

  /** One fixed step. directionX/Y in [-1, 0, 1]. aimX/Y in logical space. firing = is fire held. */
  function step(dt, directionX, directionY, aimX, aimY, firing) {
    if (state.gameOver) return EVENT.OVER;

    let events = 0;
    state.elapsed += dt;

    // Update timers
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.shootTimer > 0) player.shootTimer = Math.max(0, player.shootTimer - dt);
    if (state.multiplierTimer > 0) {
      state.multiplierTimer -= dt;
      if (state.multiplierTimer <= 0) state.multiplier = 1.0;
    }
    if (state.deathFlash > 0) state.deathFlash = Math.max(0, state.deathFlash - dt);

    // Player movement
    const moveSpeed = PLAYER.speed * dt;
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + directionX * moveSpeed));
    player.y = Math.min(FIELD.height - player.height - 8, Math.max(0, player.y + directionY * moveSpeed));

    // Firing
    if (firing) spawnBullet(aimX, aimY);

    // Wave transition
    if (state.waveTransition) {
      state.waveTransitionTimer -= dt;
      if (state.waveTransitionTimer <= 0) {
        state.waveTransition = false;
        state.wave += 1;
        state.shardsSpawnedThisWave = 0;
        state.shardsDestroyedThisWave = 0;
        state.shardsRequiredForWave = calculateShardsForWave(state.wave);
      }
    } else {
      // Spawn shards
      state.waveTimer -= dt;
      if (state.waveTimer <= 0 && state.shardsSpawnedThisWave < state.shardsRequiredForWave) {
        // Determine shard type based on wave
        let type = SHARD_TYPE.NORMAL;
        if (state.wave >= 3 && random() < 0.3) type = SHARD_TYPE.ZIGZAG;
        if (state.wave >= 5 && random() < 0.2) type = SHARD_TYPE.SPIN;
        if (state.wave >= 7 && random() < 0.15) type = SHARD_TYPE.FORMATION;

        spawnShard(type);
        state.shardsSpawnedThisWave += 1;
        state.waveTimer = getSpawnInterval(state.wave);
      }

      // Chance to spawn Star Shard
      if (!state.waveTransition && random() < STAR_SHARD.spawnChancePerWave * dt) {
        const starCount = shards.filter(s => s.active && s.type === SHARD_TYPE.STAR).length;
        if (starCount < STAR_SHARD.maxPerWave) {
          spawnShard(SHARD_TYPE.STAR);
        }
      }

      // Check wave completion
      if (state.shardsDestroyedThisWave >= state.shardsRequiredForWave && state.shardsSpawnedThisWave >= state.shardsRequiredForWave) {
        state.waveTransition = true;
        state.waveTransitionTimer = WAVE.transitionDelay;
        events |= EVENT.WAVE_COMPLETE;
      }
    }

    // Update shards
    for (const s of shards) {
      if (!s.active) continue;

      // Movement patterns
      switch (s.type) {
        case SHARD_TYPE.ZIGZAG:
          s.zigzagPhase += s.speed * dt * 0.008 * SHARD.zigzagFrequency;
          s.zigzagOffset = Math.sin(s.zigzagPhase) * SHARD.zigzagAmplitude;
          s.x += s.zigzagOffset * dt * 0.5;
          s.y += s.speed * dt;
          break;
        case SHARD_TYPE.SPIN:
          s.angle += s.spin * dt;
          s.y += s.speed * dt;
          break;
        case SHARD_TYPE.FORMATION:
          // Formation: shards move in a wave pattern
          s.formationPhase += dt * 1.5;
          s.x += Math.sin(s.formationPhase + s.formationIndex * 0.8) * 40 * dt;
          s.y += s.speed * dt;
          break;
        case SHARD_TYPE.STAR:
          s.y += s.speed * dt;
          // Gentle horizontal drift
          s.x += Math.sin(state.elapsed * 0.8 + s.x * 0.01) * 15 * dt;
          break;
        default:
          s.y += s.speed * dt;
      }

      // Clamp x for non-formation types
      if (s.type !== SHARD_TYPE.FORMATION) {
        s.x = Math.max(s.width / 2, Math.min(FIELD.width - s.width / 2, s.x));
      }

      // Check if shard passed bottom
      if (s.y > FIELD.height + s.height) {
        if (s.type !== SHARD_TYPE.STAR) {
          s.active = false;
          if (!state.waveTransition) {
            playerHit('Shard lolos!');
            events |= EVENT.HIT;
          }
        } else {
          s.active = false;
        }
        continue;
      }

      // Bullet collisions
      for (const b of bullets) {
        if (!b.active) continue;
        if (overlaps(b, s)) {
          b.active = false;
          s.active = false;
          state.shardsDestroyedThisWave += 1;

          // Close range bonus
          const dist = Math.hypot(
            (player.x + player.width / 2) - (s.x + s.width / 2),
            (player.y + player.height / 2) - (s.y + s.height / 2)
          );
          let points = s.points;
          let isStar = false;
          if (s.type === SHARD_TYPE.STAR) {
            points = STAR_SHARD.points;
            isStar = true;
            activateMultiplier();
            events |= EVENT.STAR_SHARD;
          } else if (dist < SHARD.closeRangeThreshold) {
            points *= SHARD.closeRangeBonus;
          }
          applyScore(points);

          // Particles
          const cx = s.x + s.width / 2;
          const cy = s.y + s.height / 2;
          if (isStar) {
            spawnParticles(cx, cy, PARTICLE.starShardExplosionCount, PARTICLE.particleStar, true);
          } else {
            spawnParticles(cx, cy, PARTICLE.shardExplosionCount, PARTICLE.particle, false);
          }
          break;
        }
      }

      // Player collision
      if (!state.waveTransition && player.invulnerable === 0 && overlaps(s, player)) {
        s.active = false;
        playerHit('Tabrakan!');
        events |= EVENT.HIT;
        const cx = s.x + s.width / 2;
        const cy = s.y + s.height / 2;
        spawnParticles(cx, cy, PARTICLE.shardExplosionCount, PARTICLE.particle, false);
        if (state.gameOver) events |= EVENT.OVER;
        continue;
      }
    }

    // Update bullets
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -b.height || b.x < -b.width || b.x > FIELD.width + b.width) {
        b.active = false;
      }
    }

    // Update particles
    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.vy += 200 * dt; // gravity
      p.vx *= 0.99; // drag
      if (p.life <= 0) p.active = false;
    }

    return events;
  }

  // For autopilot (screenshots)
  function stepAuto(dt, directionX, directionY, fire, harmless) {
    // Simplified step for autopilot: move, fire, no particles, no star shard
    if (state.gameOver) return EVENT.OVER;

    let events = 0;
    state.elapsed += dt;

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    const moveSpeed = PLAYER.speed * dt;
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + directionX * moveSpeed));

    // Autopilot firing: aim at the nearest target above the ship
    if (fire && player.shootTimer <= 0) {
      let target = null;
      let bestDist = Infinity;
      for (const s of shards) {
        if (!s.active) continue;
        const sx = s.x + s.width / 2;
        const sy = s.y + s.height / 2;
        const d = Math.abs(sx - (player.x + player.width / 2)) + (player.y - sy);
        if (sy <= player.y && d < bestDist) {
          bestDist = d;
          target = s;
        }
      }
      if (target) {
        const b = freeBullet();
        if (b) {
          const dx = target.x + target.width / 2 - (player.x + player.width / 2);
          const dy = target.y + target.height / 2 - (player.y + player.height / 2);
          const dist = Math.hypot(dx, dy) || 1;
          b.active = true;
          b.x = player.x + player.width / 2 - b.width / 2;
          b.y = player.y - b.height;
          b.vx = (dx / dist) * b.speed;
          b.vy = (dy / dist) * b.speed;
        }
        player.shootTimer = PLAYER.shootCooldown;
      }
    }
    if (player.shootTimer > 0) player.shootTimer -= dt;

    if (state.waveTransition) {
      state.waveTransitionTimer -= dt;
      if (state.waveTransitionTimer <= 0) {
        state.waveTransition = false;
        state.wave += 1;
        state.shardsSpawnedThisWave = 0;
        state.shardsDestroyedThisWave = 0;
        state.shardsRequiredForWave = calculateShardsForWave(state.wave);
      }
    } else {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0 && state.shardsSpawnedThisWave < state.shardsRequiredForWave) {
        let type = SHARD_TYPE.NORMAL;
        if (state.wave >= 3 && random() < 0.3) type = SHARD_TYPE.ZIGZAG;
        if (state.wave >= 5 && random() < 0.2) type = SHARD_TYPE.SPIN;
        if (state.wave >= 7 && random() < 0.15) type = SHARD_TYPE.FORMATION;
        spawnShard(type);
        state.shardsSpawnedThisWave += 1;
        state.waveTimer = getSpawnInterval(state.wave);
      }

      if (state.shardsDestroyedThisWave >= state.shardsRequiredForWave && state.shardsSpawnedThisWave >= state.shardsRequiredForWave) {
        state.waveTransition = true;
        state.waveTransitionTimer = WAVE.transitionDelay;
        events |= EVENT.WAVE_COMPLETE;
      }
    }

    for (const s of shards) {
      if (!s.active) continue;

      switch (s.type) {
        case SHARD_TYPE.ZIGZAG:
          s.zigzagPhase += s.speed * dt * 0.008 * SHARD.zigzagFrequency;
          s.zigzagOffset = Math.sin(s.zigzagPhase) * SHARD.zigzagAmplitude;
          s.x += s.zigzagOffset * dt * 0.5;
          s.y += s.speed * dt;
          break;
        case SHARD_TYPE.SPIN:
          s.angle += s.spin * dt;
          s.y += s.speed * dt;
          break;
        case SHARD_TYPE.FORMATION:
          s.formationPhase += dt * 1.5;
          s.x += Math.sin(s.formationPhase + s.formationIndex * 0.8) * 40 * dt;
          s.y += s.speed * dt;
          break;
        case SHARD_TYPE.STAR:
          s.y += s.speed * dt;
          s.x += Math.sin(state.elapsed * 0.8 + s.x * 0.01) * 15 * dt;
          break;
        default:
          s.y += s.speed * dt;
      }

      if (s.type !== SHARD_TYPE.FORMATION) {
        s.x = Math.max(s.width / 2, Math.min(FIELD.width - s.width / 2, s.x));
      }

      if (s.y > FIELD.height + s.height) {
        if (s.type !== SHARD_TYPE.STAR && !harmless && !state.waveTransition) {
          s.active = false;
          state.lives -= 1;
          player.invulnerable = PLAYER.invulnerable;
          if (state.lives === 0) {
            state.gameOver = true;
            events |= EVENT.OVER;
          } else {
            events |= EVENT.HIT;
          }
        } else {
          s.active = false;
        }
        continue;
      }

      if (!harmless && !state.waveTransition && overlaps(s, player)) {
        s.active = false;
        if (player.invulnerable === 0) {
          state.lives -= 1;
          player.invulnerable = PLAYER.invulnerable;
          if (state.lives === 0) {
            state.gameOver = true;
            events |= EVENT.OVER;
          } else {
            events |= EVENT.HIT;
          }
        }
      }
    }

    // Bullet movement and collision
    for (const b of bullets) {
      if (!b.active) continue;
      b.y += b.vy * dt;
      b.x += b.vx * dt;

      if (b.y < -BULLET.height) {
        b.active = false;
        continue;
      }

      for (const s of shards) {
        if (!s.active) continue;
        if (overlaps(
          {x: b.x, y: b.y, width: BULLET.width, height: BULLET.height},
          {x: s.x - s.width / 2, y: s.y, width: s.width, height: s.height}
        )) {
          b.active = false;
          s.active = false;
          if (s.type !== SHARD_TYPE.STAR) {
            state.shardsDestroyedThisWave += 1;
            state.score += Math.round(SHARD.points * state.multiplier);
          }
          events |= EVENT.DESTROY;
          break;
        }
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, stepAuto, spawnShardAt };
}
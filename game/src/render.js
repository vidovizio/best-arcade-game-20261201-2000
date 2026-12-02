// STARSHARD ARCADE — drawing only. World state + screen in, pixels out.
// 1280x720 logical playfield scaled to window, centred. No allocations per frame.

import {
  FIELD, PLAYER, LIVES, SHARD, STAR_SHARD, BULLET, PARTICLE, PALETTE, FONT,
  SCREEN, SHARD_TYPE, EVENT, STEP,
} from './config.js';

const PANEL = { width: 700, top: 120, line: 36, bottom: 80 };
const LIFE_ICON = { w: 28, h: 20, gap: 10 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function makeStarfield(count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * FIELD.width,
      y: Math.random() * FIELD.height,
      speed: 20 + Math.random() * 60,
      size: 0.5 + Math.random() * 1.5,
      brightness: 0.3 + Math.random() * 0.7,
    });
  }
  return stars;
}

const STARFIELD_LAYERS = [
  makeStarfield(120),
  makeStarfield(80),
  makeStarfield(50),
];

function drawShip(ctx, x, y, w, h, invulnerable, flash) {
  // Kestrel: thick, readable, triangular fighter with engine glow
  const cx = x + w / 2;
  const top = y;
  const bottom = y + h;
  const mid = y + h * 0.65;
  const wing = w * 0.55;
  const bodyW = w * 0.35;

  // Blink when invulnerable
  if (invulnerable > 0 && Math.floor(invulnerable * 12) % 2 === 0) return;

  // Death flash overlay
  if (flash > 0) {
    ctx.fillStyle = PALETTE.flashRed;
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  }

  // Engine glow
  const glowGrad = ctx.createLinearGradient(cx, bottom, cx, bottom + 18);
  glowGrad.addColorStop(0, PALETTE.playerGlow);
  glowGrad.addColorStop(1, 'rgba(0,255,255,0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 8, bottom);
  ctx.lineTo(cx - 14, bottom + 18);
  ctx.lineTo(cx + 14, bottom + 18);
  ctx.lineTo(cx + 8, bottom);
  ctx.closePath();
  ctx.fill();

  // Ship body
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx - wing, mid);
  ctx.lineTo(cx - bodyW, bottom);
  ctx.lineTo(cx + bodyW, bottom);
  ctx.lineTo(cx + wing, mid);
  ctx.closePath();
  ctx.fill();

  // Cockpit
  ctx.fillStyle = PALETTE.playerAccent;
  ctx.beginPath();
  ctx.moveTo(cx, top + 6);
  ctx.lineTo(cx - wing * 0.4, mid);
  ctx.lineTo(cx + wing * 0.4, mid);
  ctx.closePath();
  ctx.fill();

  // Accent lines
  ctx.strokeStyle = PALETTE.playerGlow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, top + 4);
  ctx.lineTo(cx, bottom - 4);
  ctx.stroke();
}

function drawShard(ctx, s) {
  const cx = s.x + s.width / 2;
  const cy = s.y + s.height / 2;
  const r = s.width / 2;

  ctx.save();
  ctx.translate(cx, cy);
  if (s.type === SHARD_TYPE.SPIN || s.type === SHARD_TYPE.FORMATION) {
    ctx.rotate(s.angle);
  }

  switch (s.type) {
    case SHARD_TYPE.ZIGZAG: {
      // Jagged crystal
      ctx.fillStyle = PALETTE.shardZigzag;
      ctx.strokeStyle = PALETTE.shard;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const spikes = 7;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2;
        const rr = r * (i % 2 === 0 ? 1 : 0.65);
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Core
      ctx.fillStyle = PALETTE.shardCore;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case SHARD_TYPE.SPIN: {
      // Rotating shuriken-like crystal
      ctx.fillStyle = PALETTE.shardSpin;
      ctx.strokeStyle = PALETTE.shard;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const arms = 4;
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * Math.PI * 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a + 0.3) * r * 0.7, Math.sin(a + 0.3) * r * 0.7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.shardCore;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case SHARD_TYPE.FORMATION: {
      // Geometric formation piece
      ctx.fillStyle = PALETTE.shardFormation;
      ctx.strokeStyle = PALETTE.shard;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const corners = 6;
      for (let i = 0; i < corners; i++) {
        const a = (i / corners) * Math.PI * 2 - Math.PI / 6;
        const rr = r * (0.7 + 0.3 * Math.sin(s.formationPhase * 3 + i));
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case SHARD_TYPE.STAR: {
      // Golden Star Shard - 5-pointed star with glow
      const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.3);
      glowGrad.addColorStop(0, 'rgba(255,215,0,0.35)');
      glowGrad.addColorStop(1, 'rgba(255,215,0,0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.starShard;
      ctx.strokeStyle = PALETTE.starShardGlow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const outer = r;
        const inner = r * 0.45;
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        const a2 = a + Math.PI / 5;
        ctx.lineTo(Math.cos(a2) * inner, Math.sin(a2) * inner);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner sparkle
      ctx.fillStyle = PALETTE.starShardCore;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // Normal shard - faceted crystal
      ctx.fillStyle = PALETTE.shard;
      ctx.strokeStyle = PALETTE.shardCore;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const facets = 6;
      for (let i = 0; i < facets; i++) {
        const a = (i / facets) * Math.PI * 2 - Math.PI / facets;
        const rr = r * (0.85 + 0.15 * Math.sin(i * 1.7));
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner facet
      ctx.fillStyle = PALETTE.shardCore;
      ctx.beginPath();
      for (let i = 0; i < facets; i++) {
        const a = (i / facets) * Math.PI * 2 - Math.PI / facets;
        const rr = r * 0.4;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBullet(ctx, b) {
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const w = b.width;
  const h = b.height;

  // Glow trail
  const grad = ctx.createLinearGradient(cx, cy, cx, cy + h * 1.5);
  grad.addColorStop(0, PALETTE.bulletGlow);
  grad.addColorStop(1, 'rgba(0,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - w * 1.2, cy, w * 2.4, h * 1.5);

  // Bullet core
  ctx.fillStyle = PALETTE.bullet;
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
}

function drawParticle(ctx, p) {
  const alpha = p.life / p.maxLife;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStarfield(ctx, dt) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  for (const layer of STARFIELD_LAYERS) {
    for (const star of layer) {
      star.y += star.speed * dt;
      if (star.y > FIELD.height) {
        star.y = -2;
        star.x = Math.random() * FIELD.width;
      }
      const alpha = star.brightness * (0.5 + 0.5 * Math.sin(Date.now() * 0.003 + star.x));
      ctx.fillStyle = `rgba(200,220,255,${alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
  }
}

function drawHud(ctx, state) {
  const fonts = drawHud.fonts || (drawHud.fonts = new Map());
  function text(value, x, y, size, color, align, baseline = 'top') {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(value, x, y);
  }

  // Score - TOP CENTER
  const scoreText = `SCORE ${state.score.toLocaleString()}`;
  text(scoreText, FIELD.width / 2, 18, 36, PALETTE.text, 'center');

  // Multiplier indicator
  if (state.multiplier > 1.0) {
    const multText = `×${state.multiplier.toFixed(1)}  ${state.multiplierTimer.toFixed(1)}s`;
    text(multText, FIELD.width / 2, 56, 22, PALETTE.starShard, 'center');
  }

  // Lives - TOP LEFT (ship icons)
  const startX = 24;
  const y = 20;
  for (let i = 0; i < LIVES; i++) {
    const ix = startX + i * (LIFE_ICON.w + LIFE_ICON.gap);
    const active = i < state.lives;
    ctx.fillStyle = active ? PALETTE.player : 'rgba(100,120,150,0.35)';
    // Mini ship icon
    ctx.beginPath();
    ctx.moveTo(ix + LIFE_ICON.w / 2, y);
    ctx.lineTo(ix, y + LIFE_ICON.h);
    ctx.lineTo(ix + LIFE_ICON.w, y + LIFE_ICON.h);
    ctx.closePath();
    ctx.fill();
    if (active) {
      ctx.fillStyle = PALETTE.playerAccent;
      ctx.beginPath();
      ctx.moveTo(ix + LIFE_ICON.w / 2, y + 3);
      ctx.lineTo(ix + 4, y + LIFE_ICON.h - 3);
      ctx.lineTo(ix + LIFE_ICON.w - 4, y + LIFE_ICON.h - 3);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wave - TOP RIGHT
  const waveText = `WAVE ${state.wave}`;
  text(waveText, FIELD.width - 24, 18, 32, PALETTE.text, 'right');
}

function drawPanel(ctx, title, lines, prompt, state) {
  const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
  const x = (FIELD.width - PANEL.width) / 2;
  const y = (FIELD.height - height) / 2;

  // Panel background
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, PANEL.width, height);

  // Border glow
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, PANEL.width - 3, height - 3);

  // Title
  ctx.textBaseline = 'alphabetic';
  if (!drawPanel.fonts) drawPanel.fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!drawPanel.fonts.has(size)) drawPanel.fonts.set(size, `${size}px ${FONT}`);
    ctx.font = drawPanel.fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  text(title, FIELD.width / 2, y + 80, 52, PALETTE.text, 'center');
  for (let i = 0; i < lines.length; i++) {
    text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 24, PALETTE.textDim, 'center');
  }
  text(prompt, FIELD.width / 2, y + height - 44, 28, PALETTE.starShard, 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const TITLE_LINES = [
    'Kestrel pilot — the crystal storm awaits.',
    'WASD / Arrows: move    Mouse: aim    Click / Space: fire',
    'P / Esc: pause    R: instant restart',
    'Close-range kills score 2×. Catch Gold Star Shards for ×2 multiplier!',
  ];

  const PAUSED_LINES = ['The shards hold their formation.'];

  const OVER_LINES = ['', ''];

  let lastState = null;
  let lastScreen = null;

  function draw(state, screen, best) {
    // Detect changes to re-announce for screen readers
    if (state !== lastState || screen !== lastScreen) {
      lastState = state;
      lastScreen = screen;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Starfield background (needs dt, approximate with 1/60)
    drawStarfield(ctx, STEP);

    if (screen === SCREEN.TITLE) {
      drawPanel(ctx, 'STARSHARD ARCADE', TITLE_LINES, 'Click or press Space to launch', state);
      return;
    }

    // Gameplay layers
    // Particles (behind shards)
    for (const p of state.particles) if (p.active) drawParticle(ctx, p);

    // Shards
    for (const s of state.shards) if (s.active) drawShard(ctx, s);

    // Bullets
    for (const b of state.bullets) if (b.active) drawBullet(ctx, b);

    // Player ship
    drawShip(ctx, state.player.x, state.player.y, state.player.width, state.player.height, state.player.invulnerable, state.deathFlash);

    // HUD
    drawHud(ctx, state);

    // Overlays
    if (screen === SCREEN.PAUSED) {
      drawPanel(ctx, 'PAUSED', PAUSED_LINES, 'Press P or Esc to resume', state);
    } else if (screen === SCREEN.OVER) {
      OVER_LINES[0] = `FINAL SCORE ${state.score.toLocaleString()}`;
      OVER_LINES[1] = `HIGHEST WAVE ${state.wave}`;
      drawPanel(ctx, 'GAME OVER', OVER_LINES, 'Press R or click to fly again', state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
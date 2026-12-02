// STARSHARD ARCADE — boot and main loop.
// Four screens: title, play, paused, over. Fixed-step simulation, variable render.
// ?shot=name&seed=N stages a deterministic scene for screenshots.

import { STEP, SCREEN, EVENT, BEST_KEY, LIVES } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_START, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { Audio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// DEBUG: expose for console
window.__debugWorld = world;
window.__debugRenderer = renderer;

Audio.init();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): best lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN.TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN.PLAY;
    Audio.startGame();
    announce(`Launch! Wave 1. ${LIVES} lives.`);
  }

  function endGame() {
    screen = SCREEN.OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    Audio.gameOver();
    announce(`Game over. Score ${world.state.score}. Best ${best}. Wave ${world.state.wave}. ${world.state.deathReason}`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_START && (screen === SCREEN.TITLE || screen === SCREEN.OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN.PLAY) {
      screen = SCREEN.PAUSED;
      Audio.pause();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_START) && screen === SCREEN.PAUSED) {
      screen = SCREEN.PLAY;
      Audio.resume();
      announce('Playing.');
    } else if (actions & ACTION_RESTART && screen === SCREEN.OVER) {
      startGame();
    }
  }

  function step() {
    if (screen === SCREEN.TITLE) {
      world.stepAuto(STEP, 0, 0, true);
      return;
    }
    const { aim, isFiring, moveX, moveY } = input;
    const aimPt = aim();
    const events = world.step(STEP, moveX(), moveY(), aimPt.x, aimPt.y, isFiring());

    if (events & EVENT.OVER) {
      endGame();
    } else if (events & EVENT.HIT) {
      Audio.playerHit();
      announce(world.state.lives === 1 ? 'Hit! 1 life left.' : `Hit! ${world.state.lives} lives left.`);
    } else if (events & EVENT.STAR_SHARD) {
      Audio.starShard();
      announce('STAR SHARD! ×2 multiplier!');
    } else if (events & EVENT.WAVE_COMPLETE) {
      Audio.waveComplete();
      announce(`Wave ${world.state.wave} clear! Wave ${world.state.wave + 1} incoming.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN.TITLE || screen === SCREEN.PLAY) {
      while (accumulator >= STEP && (screen === SCREEN.TITLE || screen === SCREEN.PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN.PLAY) {
      screen = SCREEN.PAUSED;
      Audio.pause();
      announce('Paused.');
    }
  });

  announce('STARSHARD ARCADE — Click or press Space to launch');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
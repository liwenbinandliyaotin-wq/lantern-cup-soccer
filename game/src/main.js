// Lantern Cup Soccer — the entry point: game loop, screens and the
// deterministic screenshot mode behind ?shot=start|play|end&seed=N.
//
// Played live, the loop runs on a fixed timestep so the match feels the
// same at any refresh rate. Opened with a ?shot= query, the game instead
// stages one scene synchronously and paints exactly one frame: that is
// what the screenshots are taken from, so each one is a real render of
// the game's own code, not a mock-up.

import { STEP, VIEW } from './config.js';
import { attachInput, createInput } from './input.js';
import { createWorld, startRun, stepWorld } from './world.js';
import { render, SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shotName = params.get('shot');
const audio = createAudio();
const input = createInput();

const world = createWorld(seed);

// Convert a point on the canvas into a pitch point.
function toWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  return { x: clientX * scaleX, y: clientY * scaleY };
}

attachInput(input, canvas, toWorld);

let screen = SCREEN_TITLE;
let lastTime = performance.now();
let accumulator = 0;
let lastScore = [0, 0];

function announce(text) {
  if (status) status.textContent = text;
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;

  if (input.startPressed) {
    input.startPressed = false;
    if (screen === SCREEN_TITLE) {
      startRun(world);
      screen = SCREEN_PLAY;
      audio.whistle();
      announce('Kick-off. Harbor Lights against Ember Rovers, two minutes.');
    }
  }
  if (input.restartPressed) {
    input.restartPressed = false;
    if (screen === SCREEN_OVER || screen === SCREEN_GOAL) {
      startRun(world);
      screen = SCREEN_PLAY;
      audio.whistle();
      announce('New match. Harbor Lights against Ember Rovers.');
    }
  }

  if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
    while (accumulator >= STEP) {
      const before = world.score[0] + world.score[1];
      stepWorld(world, STEP, input);
      if (world.score[0] + world.score[1] > before) {
        audio.goal();
        announce(`Goal! ${world.score[0]} — ${world.score[1]}.`);
      }
      accumulator -= STEP;
    }
    if (world.state === 'goal') screen = SCREEN_GOAL;
    else if (world.state === 'over') {
      screen = SCREEN_OVER;
      audio.whistle(true);
      announce(`Full time. ${world.score[0]} — ${world.score[1]}.`);
    } else screen = SCREEN_PLAY;
    void lastScore;
  } else {
    accumulator = 0;
  }

  render(ctx, world, screen);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene, paint one frame, and stop. The
  // frame is deterministic for the seed, so re-taking a screenshot
  // reproduces the same image.
  screen = stageShot(shotName, world);
  render(ctx, world, screen);
  document.title = `Lantern Cup Soccer — ${shotName}`;
} else {
  requestAnimationFrame(frame);
}

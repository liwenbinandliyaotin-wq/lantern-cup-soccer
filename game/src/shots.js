// Lantern Cup Soccer — the screenshot scenes behind
// ?shot=start|play|end&seed=N.
//
// Each scene plays the real rules forward from a fresh world, both teams
// driven by the game's own AI, so every frame is what a short game really
// looks like and the same seed always gives the same frame. The start
// scene shows the title over the teams lined up; the play scene is live
// mid-match a few seconds after the first goal, the scoreboard already
// reading 1-0; the end scene plays the whole match to full time.

import { STEP } from './config.js';
import { startRun, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const AUTO = { auto: true, move: { x: 0, y: 0 } };
const PLAY_AFTER_GOAL_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 55;
const END_LIMIT_SECONDS = 200;

// Set `world` to the named scene (start, play or end; any other name is
// start) and return the screen to draw over it.
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    // Title: teams in formation, ball on the spot, nothing played yet.
    return SCREEN_TITLE;
  }
  startRun(world);
  if (name === 'play') {
    // Play until the first goal, then six more seconds of live play, so
    // the frame shows a match already under way with a goal on the board.
    let steps = 0;
    while (world.events.length === 0 && steps < PLAY_LIMIT_SECONDS / STEP) {
      stepWorld(world, STEP, AUTO);
      steps += 1;
    }
    const extra = Math.round(PLAY_AFTER_GOAL_SECONDS / STEP);
    for (let i = 0; i < extra; i += 1) stepWorld(world, STEP, AUTO);
    return SCREEN_PLAY;
  }
  // End: the whole match, to the full-time screen.
  let steps = 0;
  while (world.state !== 'over' && steps < END_LIMIT_SECONDS / STEP) {
    stepWorld(world, STEP, AUTO);
    steps += 1;
  }
  return SCREEN_OVER;
}

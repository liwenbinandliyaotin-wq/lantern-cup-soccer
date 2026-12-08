// Lantern Cup Soccer — the match simulation. Pure logic, no DOM: the
// screenshot stager and the live loop both drive it through stepWorld.
//
// A match is 5-a-side on a top-down pitch. Harbor Lights (teal, the
// player's team) attack the right-hand goal; Ember Rovers (orange) attack
// the left. The player controls whichever Harbor outfield player is
// nearest the ball; the rest are driven by the same steering AI that
// plays both teams in the staged screenshots.

import {
  BALL,
  CENTRE,
  FORMATION,
  GOAL_PAUSE,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STEP,
  TEAMS,
} from './config.js';
import { makeRng, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

function formationSpot(team, slot, ballX) {
  const f = FORMATION[slot];
  // The formation leans with the ball: the whole team shifts up the pitch
  // when the ball is near the opponent's goal, and drops when defending.
  // The lean is a fraction toward the opponent's goal, so it applies the
  // same way to both teams; the mirroring happens in the x computation.
  const lean = (ballX - CENTRE.x) / (PITCH.right - PITCH.left);
  const fx = f.x + lean * 0.16;
  const x = team.attacksRight
    ? PITCH.left + fx * (PITCH.right - PITCH.left)
    : PITCH.right - fx * (PITCH.right - PITCH.left);
  const y = PITCH.top + f.y * (PITCH.bottom - PITCH.top);
  return { x, y };
}

function makePlayer(team, slot) {
  const f = FORMATION[slot];
  return {
    team,
    slot,
    role: f.role,
    num: f.num,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attacksRight ? 1 : -1,
    faceY: 0,
    speed: f.role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed,
    homeX: 0,
    homeY: 0,
    shootTimer: 0,
    passCooldown: 0,
    passThink: 0,
    tackleCooldown: 0,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    state: 'title',
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, carrier: null, looseTimer: 0 },
    controlled: 4, // index into players: Harbor's forward starts on the ball
    goalTimer: 0,
    goalTeam: -1,
    events: [],
    kickoffTeam: 0,
    switchTimer: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < FORMATION.length; slot += 1) {
      world.players.push(makePlayer(team, slot));
    }
  }
  resetPositions(world, 0);
  return world;
}

function resetPositions(world, kickoffTeam) {
  world.kickoffTeam = kickoffTeam;
  for (const p of world.players) {
    const spot = formationSpot(p.team, p.slot, CENTRE.x);
    p.x = spot.x;
    p.y = spot.y;
    p.homeX = spot.x;
    p.homeY = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attacksRight ? 1 : -1;
    p.faceY = 0;
    p.shootTimer = 0;
    p.passCooldown = 0;
    p.passThink = 0;
    p.tackleCooldown = 0;
  }
  // The kick-off forward stands on the ball.
  const taker = world.players[kickoffTeam * FORMATION.length + 4];
  taker.x = CENTRE.x - (TEAMS[kickoffTeam].attacksRight ? 26 : -26);
  taker.y = CENTRE.y;
  world.ball.x = CENTRE.x;
  world.ball.y = CENTRE.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.carrier = taker;
  world.ball.looseTimer = 0;
  // The kick-off taker gets a moment to play the ball before anyone can
  // tackle them: without it the opposing midfielder standing on the
  // centre spot wins it on the first step.
  world.ball.protectTimer = 0.7;
  pickControlled(world);
}

export function startRun(world) {
  world.state = 'play';
  world.timeLeft = MATCH_SECONDS;
  world.score = [0, 0];
  world.events = [];
  world.goalTimer = 0;
  world.goalTeam = -1;
  resetPositions(world, 0);
}

function goalX(team) {
  // The x of the goal the team attacks.
  return TEAMS[team].attacksRight ? PITCH.right : PITCH.left;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function moveToward(p, tx, ty, dt, factor) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const speed = p.speed * (factor ?? 1);
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.faceX = dx / d;
  p.faceY = dy / d;
}

function nearestOpponentToBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team === team) continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

function pickControlled(world) {
  // The controlled player is the nearest Harbor outfield player to the ball.
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < FORMATION.length; i += 1) {
    const p = world.players[i];
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  world.controlled = best ?? 4;
}

function kickBall(world, from, tx, ty, speed) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.carrier = null;
  world.ball.looseTimer = 0.25;
}

function shootAtGoal(world, p) {
  const gx = goalX(p.team);
  const aimY = CENTRE.y + range(world.rng, -PITCH.goalHalf * 0.7, PITCH.goalHalf * 0.7);
  kickBall(world, p, gx, aimY, BALL.shootSpeed);
}

function passToTeammate(world, p) {
  // Pick the teammate furthest up the pitch who is not crowded.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== p.team || mate === p) continue;
    const forward = TEAMS[p.team].attacksRight ? mate.x - p.x : p.x - mate.x;
    const near = nearestOpponentToBall(world, mate.team).dist;
    const score = forward * 0.7 + Math.min(near, 160) - dist(p.x, p.y, mate.x, mate.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the pass slightly ahead of the receiver.
  kickBall(world, p, best.x + best.vx * 0.2, best.y + best.vy * 0.2, BALL.passSpeed);
  return true;
}

// One AI decision for a player that is not under the human's control.
function driveAi(world, p, dt) {
  const ball = world.ball;
  const carrier = ball.carrier;
  const myGoalX = goalX(1 - p.team);
  const oppGoalX = goalX(p.team);
  const ballD = dist(p.x, p.y, ball.x, ball.y);

  if (p.role === 'GK') {
    // Hold the line, track the ball's height, rush it when it is close.
    // The line sits a step inside the pitch, in front of the goal.
    const lineX = myGoalX + (TEAMS[p.team].attacksRight ? 34 : -34);
    if (ballD < 130 && !carrier) {
      moveToward(p, ball.x, ball.y, dt, 1);
    } else if (carrier && carrier.team !== p.team && ballD < 110) {
      moveToward(p, ball.x, ball.y, dt, 1);
    } else {
      const ty = CENTRE.y + (ball.y - CENTRE.y) * 0.65;
      const clamped = Math.max(CENTRE.y - PITCH.goalHalf - 20, Math.min(CENTRE.y + PITCH.goalHalf + 20, ty));
      moveToward(p, lineX, clamped, dt, 0.8);
    }
    // A goalkeeper who wins the ball clears it upfield at once.
    if (carrier === p) {
      const mate = world.players.find((m) => m.team === p.team && m.role === 'MF');
      kickBall(world, p, mate.x, mate.y, BALL.passSpeed);
    }
    return;
  }

  if (carrier === p) {
    // With the ball: dribble at the goal, shoot in range, pass if crowded.
    const goalD = dist(p.x, p.y, oppGoalX, CENTRE.y);
    const press = nearestOpponentToBall(world, p.team);
    if (goalD < 280) {
      p.shootTimer += dt;
      if (p.shootTimer > range(world.rng, 0.35, 0.8)) {
        p.shootTimer = 0;
        shootAtGoal(world, p);
        return;
      }
    } else {
      p.shootTimer = 0;
    }
    // Under pressure, look for a pass — but only think about it four
    // times a second, so the carrier dribbles a little before offloading.
    p.passThink -= dt;
    if (press.dist < 46 && p.passCooldown <= 0 && p.passThink <= 0) {
      p.passThink = 0.25;
      if (world.rng() < 0.5) {
        p.passCooldown = 1.2;
        if (passToTeammate(world, p)) return;
      }
    }
    // Dribble: aim a point short of the goal, biased away from the nearest defender.
    const tx = oppGoalX + (TEAMS[p.team].attacksRight ? -70 : 70);
    const ty = CENTRE.y + (p.y - CENTRE.y) * 0.4;
    moveToward(p, tx, ty, dt, PLAYER.dribbleFactor);
    return;
  }

  if (carrier && carrier.team === p.team) {
    // Teammate has it: push up into space ahead of the ball.
    const spot = formationSpot(p.team, p.slot, ball.x);
    const push = TEAMS[p.team].attacksRight ? 60 : -60;
    moveToward(p, spot.x + push, spot.y, dt, 0.9);
    return;
  }

  if (carrier && carrier.team !== p.team) {
    // Defending: the nearest outfield player presses, the rest drop to shape.
    const press = nearestOpponentToBall(world, 1 - p.team);
    if (press.player === p) {
      moveToward(p, ball.x, ball.y, dt, 1);
    } else {
      const spot = formationSpot(p.team, p.slot, ball.x);
      moveToward(p, spot.x, spot.y, dt, 0.85);
    }
    return;
  }

  // Loose ball: the nearest player on each side goes for it.
  const chase = nearestOpponentToBall(world, 1 - p.team);
  if (chase.player === p || ballD < 90) {
    moveToward(p, ball.x, ball.y, dt, 1);
  } else {
    const spot = formationSpot(p.team, p.slot, ball.x);
    moveToward(p, spot.x, spot.y, dt, 0.8);
  }
}

function scoreGoal(world, team) {
  world.score[team] += 1;
  world.goalTeam = team;
  world.state = 'goal';
  world.goalTimer = GOAL_PAUSE;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.events.push({ type: 'goal', team, at: MATCH_SECONDS - world.timeLeft });
}

export function stepWorld(world, dt, input) {
  if (world.state !== 'play') {
    if (world.state === 'goal') {
      world.goalTimer -= dt;
      if (world.goalTimer <= 0) {
        resetPositions(world, 1 - world.goalTeam);
        world.state = 'play';
      }
    }
    return;
  }

  const ball = world.ball;
  const controlled = world.players[world.controlled];

  // The clock runs only while the ball is in play.
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.state = 'over';
    world.ball.carrier = null;
    return;
  }

  // Human input on the controlled player.
  if (input && !input.auto && controlled) {
    const mx = input.move?.x ?? 0;
    const my = input.move?.y ?? 0;
    const mag = Math.hypot(mx, my);
    if (mag > 0.05) {
      const factor = ball.carrier === controlled ? PLAYER.dribbleFactor : 1;
      controlled.vx = (mx / Math.max(1, mag)) * controlled.speed * factor;
      controlled.vy = (my / Math.max(1, mag)) * controlled.speed * factor;
      controlled.faceX = mx / Math.max(1, mag);
      controlled.faceY = my / Math.max(1, mag);
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }
    if (input.shootPressed) {
      input.shootPressed = false;
      if (ball.carrier === controlled) shootAtGoal(world, controlled);
    }
    if (input.passTo) {
      const target = input.passTo;
      input.passTo = null;
      if (ball.carrier === controlled) kickBall(world, controlled, target.x, target.y, BALL.passSpeed);
    }
  }

  // Everyone else (and the controlled player in auto mode) runs the AI.
  for (const p of world.players) {
    if (input && !input.auto && p === controlled) continue;
    if (p.passCooldown > 0) p.passCooldown -= dt;
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    driveAi(world, p, dt);
  }
  if (ball.protectTimer > 0) ball.protectTimer -= dt;

  // Integrate the players, clamped to the pitch.
  for (const p of world.players) {
    p.x = Math.max(PITCH.left - 26, Math.min(PITCH.right + 26, p.x + p.vx * dt));
    p.y = Math.max(PITCH.top - 26, Math.min(PITCH.bottom + 26, p.y + p.vy * dt));
  }

  // The ball follows its carrier, or flies free.
  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + c.faceX * 22;
    ball.y = c.y + c.faceY * 22;
    ball.vx = 0;
    ball.vy = 0;
    // A tackle: an opponent touching the carrier pops the ball loose —
    // but only once the carrier's brief protection after taking the ball
    // has run out, and only once per second per tackler, so possession
    // can actually last long enough to dribble, pass or shoot.
    const press = nearestOpponentToBall(world, c.team);
    if (
      press.dist < PLAYER.tackleRadius &&
      ball.protectTimer <= 0 &&
      press.player.tackleCooldown <= 0
    ) {
      press.player.tackleCooldown = 1.0;
      const dx = ball.x - press.player.x;
      const dy = ball.y - press.player.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.carrier = null;
      ball.vx = (dx / d) * BALL.tacklePop;
      ball.vy = (dy / d) * BALL.tacklePop;
      ball.looseTimer = 0.3;
    }
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
    if (ball.looseTimer > 0) ball.looseTimer -= dt;
  }

  // A fast ball that runs into a player is blocked: it bounces off them
  // instead of passing through. This is what lets a goalkeeper save a
  // shot — a ball too fast to catch still has to get past their body.
  if (!ball.carrier && Math.hypot(ball.vx, ball.vy) >= PLAYER.takeSpeed) {
    for (const p of world.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < PLAYER.blockRadius && d > 0.01) {
        const nx = (ball.x - p.x) / d;
        const ny = (ball.y - p.y) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.45;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.45;
          ball.vx += range(world.rng, -40, 40);
          ball.vy += range(world.rng, -40, 40);
          ball.looseTimer = 0.1;
        }
        break;
      }
    }
  }

  // Top and bottom touchlines: the ball bounces.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  // Goal lines: inside the mouth it is a goal, outside it bounces.
  const inMouth = Math.abs(ball.y - CENTRE.y) < PITCH.goalHalf;
  if (ball.x < PITCH.left - PITCH.goalDepth) {
    // Crossed the left line: Ember's goal, so Ember score.
    if (inMouth && ball.x <= PITCH.left - 4) {
      scoreGoal(world, 1);
      return;
    }
    ball.x = PITCH.left - PITCH.goalDepth;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.right + PITCH.goalDepth) {
    if (inMouth && ball.x >= PITCH.right + 4) {
      scoreGoal(world, 0);
      return;
    }
    ball.x = PITCH.right + PITCH.goalDepth;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (!inMouth) {
    if (ball.x < PITCH.left + BALL.radius) {
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > PITCH.right - BALL.radius) {
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }

  // A loose, slow ball is taken by the nearest player.
  if (!ball.carrier && ball.looseTimer <= 0 && Math.hypot(ball.vx, ball.vy) < PLAYER.takeSpeed) {
    let best = null;
    let bestD = Infinity;
    for (const p of world.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < PLAYER.takeRadius) {
      ball.carrier = best;
      // A fresh carrier gets a moment before anyone can tackle them.
      ball.protectTimer = 0.7;
      world.switchTimer = 0;
    }
  }

  // Re-pick the controlled player when the ball changes hands, at most
  // twice a second so the switch never flickers.
  world.switchTimer -= dt;
  if (world.switchTimer <= 0) {
    const before = world.controlled;
    pickControlled(world);
    if (world.controlled !== before) world.switchTimer = 0.5;
  }
}

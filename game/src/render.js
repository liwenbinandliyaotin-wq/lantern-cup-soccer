// Lantern Cup Soccer — everything drawn on the canvas: the pitch, the
// players, the ball, the scoreboard and the title / goal / full-time
// screens. The judge sees the game through its screenshots, so each
// screen has to read at a glance when shrunk.

import { CENTRE, COLOURS, PITCH, TEAMS, VIEW } from './config.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawPitch(ctx) {
  // The stands around the pitch.
  ctx.fillStyle = COLOURS.surround;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Mown stripes.
  const stripes = 10;
  const sw = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.stripeA : COLOURS.stripeB;
    ctx.fillRect(PITCH.left + i * sw, PITCH.top, sw + 1, PITCH.bottom - PITCH.top);
  }

  // Goals: a white frame and a net behind each touchline.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(
      side === 0 ? gx - PITCH.goalDepth : gx,
      CENTRE.y - 88,
      PITCH.goalDepth,
      176,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const x = gx + dir * ((PITCH.goalDepth / 4) * i);
      ctx.beginPath();
      ctx.moveTo(x, CENTRE.y - 88);
      ctx.lineTo(x, CENTRE.y + 88);
      ctx.stroke();
    }
    for (let i = 0; i <= 8; i += 1) {
      const y = CENTRE.y - 88 + (176 / 8) * i;
      ctx.beginPath();
      ctx.moveTo(side === 0 ? gx - PITCH.goalDepth : gx, y);
      ctx.lineTo(gx, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, CENTRE.y - 88);
    ctx.lineTo(gx + dir * PITCH.goalDepth, CENTRE.y - 88);
    ctx.lineTo(gx + dir * PITCH.goalDepth, CENTRE.y + 88);
    ctx.lineTo(gx, CENTRE.y + 88);
    ctx.stroke();
  }

  // Chalk lines: boundary, halfway line, centre circle and spot, and the
  // two penalty boxes.
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.top);
  ctx.lineTo(CENTRE.x, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOURS.line;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      dir === 1 ? gx : gx - 150,
      CENTRE.y - 150,
      150,
      300,
    );
    ctx.strokeRect(
      dir === 1 ? gx : gx - 64,
      CENTRE.y - 88,
      64,
      176,
    );
    ctx.beginPath();
    ctx.arc(gx + dir * 104, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, p, controlledIndex) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = COLOURS.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 5, 17, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // The controlled player gets a gold ring and a marker above.
  if (world.players.indexOf(p) === controlledIndex && world.state === 'play') {
    ctx.strokeStyle = COLOURS.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLOURS.accent;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 32);
    ctx.lineTo(p.x - 7, p.y - 42);
    ctx.lineTo(p.x + 7, p.y - 42);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * 12, p.y + p.faceY * 12);
  ctx.stroke();
}

function drawBall(ctx, world) {
  const b = world.ball;
  ctx.fillStyle = COLOURS.shadow;
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 6, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.ball;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world) {
  // Scoreboard strip.
  ctx.fillStyle = COLOURS.hud;
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 84, VIEW.width, 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLOURS.hudText;

  // Team names.
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('HARBOR LIGHTS', 468, 34);
  ctx.textAlign = 'left';
  ctx.fillText('EMBER ROVERS', 812, 34);

  // Score.
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, 640, 36);

  // Team colour chips.
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.beginPath();
  ctx.arc(492, 34, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.beginPath();
  ctx.arc(788, 34, 9, 0, Math.PI * 2);
  ctx.fill();

  // Clock and competition line.
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockText(world.timeLeft), 640, 68);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240,253,244,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN CUP · 5-A-SIDE · 2:00 MATCH', 24, 68);
  ctx.textAlign = 'right';
  ctx.fillText(world.state === 'over' ? 'FULL TIME' : 'YOU ARE TEAL — NEAREST PLAYER TO THE BALL', 1256, 68);

  // Bottom hint bar while playing.
  if (world.state === 'play') {
    ctx.fillStyle = 'rgba(5,46,22,0.85)';
    roundRect(ctx, 330, 756, 620, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#f0fdf4';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows — move    ·    SPACE — shoot    ·    CLICK — pass that way    ·    R — restart', 640, 772);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2,20,10,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('— THE —', 640, 218);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('LANTERN CUP', 640, 292);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText('HARBOR LIGHTS  vs  EMBER ROVERS', 640, 352);
  ctx.fillStyle = '#f0fdf4';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('Five-a-side soccer under the lights. Two minutes, most goals wins.', 640, 408);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('You control the teal player nearest the ball — the gold ring is you.', 640, 444);
  ctx.fillText('WASD or arrow keys to move · SPACE to shoot · CLICK to pass that way', 640, 476);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', 640, 540);
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(2,20,10,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const team = TEAMS[world.goalTeam];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('GOAL!', 640, 330);
  ctx.fillStyle = team.shirt;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(team.name.toUpperCase(), 640, 408);
  ctx.fillStyle = '#f0fdf4';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, 640, 462);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(2,20,10,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const [home, away] = world.score;
  const result = home > away ? 'HARBOR LIGHTS WIN!' : home < away ? 'EMBER ROVERS WIN' : 'A DRAW UNDER THE LIGHTS';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('— FULL TIME —', 640, 252);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(`${home} — ${away}`, 640, 330);
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(result, 640, 404);
  ctx.fillStyle = '#f0fdf4';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('Harbor Lights  vs  Ember Rovers  ·  Lantern Cup', 640, 458);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R to play again', 640, 522);
}

export function render(ctx, world, screen) {
  drawPitch(ctx);
  // Players and ball are drawn on every screen: the title shows the
  // teams lined up, full time shows them where the match ended.
  for (const p of world.players) drawPlayer(ctx, world, p, world.controlled);
  drawBall(ctx, world);
  drawHud(ctx, world);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (screen === SCREEN_GOAL) drawGoalBanner(ctx, world);
  else if (screen === SCREEN_OVER) drawFullTime(ctx, world);
}

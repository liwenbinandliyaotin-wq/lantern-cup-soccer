// Lantern Cup Soccer — every tuning number and colour in one place.
// The playfield is a fixed 1280x800 logical area; the renderer draws it
// 1:1, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 800 };

// The pitch sits below the scoreboard strip. Goals open on the left and
// right touchlines; the goal mouth is centred vertically.
export const PITCH = {
  left: 70,
  right: 1210,
  top: 110,
  bottom: 730,
  goalHalf: 88, // half the height of the goal mouth
  goalDepth: 26,
};

export const CENTRE = {
  x: (PITCH.left + PITCH.right) / 2,
  y: (PITCH.top + PITCH.bottom) / 2,
};

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** Seconds the GOAL banner stays up before the next kick-off. */
export const GOAL_PAUSE = 1.8;

export const BALL = {
  radius: 9,
  friction: 1.35, // exponential damping per second while free
  stopSpeed: 14,
  shootSpeed: 660,
  passSpeed: 460,
  tacklePop: 220,
};

export const PLAYER = {
  radius: 16,
  speed: 235,
  gkSpeed: 205,
  dribbleFactor: 0.86, // carrying the ball slows a player down
  takeRadius: 26, // how close a player must be to take a loose ball
  takeSpeed: 380, // a ball faster than this cannot be taken, only blocked
  blockRadius: 25, // a fast ball this close to a player is blocked
  tackleRadius: 19, // an opponent this close to the carrier wins it
};

export const TEAMS = [
  {
    key: 'home',
    name: 'Harbor Lights',
    short: 'HAR',
    shirt: '#14b8a6',
    trim: '#0f766e',
    shorts: '#134e4a',
    attacksRight: true,
  },
  {
    key: 'away',
    name: 'Ember Rovers',
    short: 'EMB',
    shirt: '#f97316',
    trim: '#9a3412',
    shorts: '#431407',
    attacksRight: false,
  },
];

// Formation anchors, as fractions of the pitch from the team's own goal
// (0 = own goal line, 1 = opponent goal line) and of the pitch height.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, num: 1 },
  { role: 'DF', x: 0.26, y: 0.28, num: 2 },
  { role: 'DF', x: 0.26, y: 0.72, num: 3 },
  { role: 'MF', x: 0.52, y: 0.5, num: 4 },
  { role: 'FW', x: 0.74, y: 0.5, num: 5 },
];

export const COLOURS = {
  surround: '#14532d',
  stripeA: '#22a355',
  stripeB: '#1d8f4b',
  line: 'rgba(255,255,255,0.85)',
  hud: '#052e16',
  hudText: '#f0fdf4',
  accent: '#fbbf24',
  ball: '#f8fafc',
  shadow: 'rgba(0,0,0,0.28)',
};

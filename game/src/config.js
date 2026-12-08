// Shared tuning and layout for Harbour Derby, a 2D canvas soccer game.
// One job: every number the sim and the renderer agree on lives here.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Pitch rectangle, in canvas pixels. The top strip holds the scoreboard,
// the stands wrap the other three sides.
export const PITCH = { x: 80, y: 120, w: 1120, h: 520 };
export const GOAL_MOUTH = { top: 310, bottom: 410 };
export const GOAL_DEPTH = 26;

// Match shape: 150 real seconds stand in for a 90 minute match.
// First to GOAL_TARGET goals also ends it early.
export const MATCH_SECONDS = 150;
export const MATCH_MINUTES = 90;
export const GOAL_TARGET = 5;
export const KICKOFF_PAUSE = 1.2;
export const GOAL_PAUSE = 3.0;

export const STEP = 1 / 60;

// Teams. Original names only, no real club or player names anywhere.
export const TEAMS = [
  {
    key: 'home',
    name: 'Harbour Rovers',
    short: 'HAR',
    kit: '#2563eb',
    trim: '#ffffff',
    attackDir: 1,
  },
  {
    key: 'away',
    name: 'Cinder Athletic',
    short: 'CIN',
    kit: '#dc2626',
    trim: '#fde68a',
    attackDir: -1,
  },
];

// Five a side: keeper, two defenders, a midfielder, a forward.
// Spots are fractions of the pitch measured from the team's own goal line.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.03, fy: 0.5 },
  { role: 'DF', num: 2, fx: 0.22, fy: 0.28 },
  { role: 'DF', num: 3, fx: 0.22, fy: 0.72 },
  { role: 'MF', num: 4, fx: 0.48, fy: 0.5 },
  { role: 'FW', num: 5, fx: 0.72, fy: 0.5 },
];

// Original player names, one set per team, no real players anywhere.
export const TEAM_NAMES = [
  ['Marlow', 'Okafor', 'Peters', 'Lindqvist', 'Adeyemi'],
  ['Voss', 'Marsh', 'Kane', 'Dube', 'Ferro'],
];

// Movement and ball tuning.
export const WALK_SPEED = 205;
export const SPRINT_MULT = 1.45;
export const PASS_SPEED = 540;
export const SHOT_SPEED = 780;
export const SHOT_LIFT = 240;
export const BALL_FRICTION = 0.4;
export const BALL_STOP = 12;
export const TRAP_RADIUS = 17;
export const STEAL_RADIUS = 15;
export const STEAL_TIME = 0.35;

// Stamina: sprinting drains it, standing still refills it fastest.
// Tired legs run slower and shoot softer, so shaping a move beats chasing.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 20;
export const STAMINA_REGEN_IDLE = 12;
export const STAMINA_REGEN_RUN = 6;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Match minute shown on the clock from real seconds played.
export function minuteOf(elapsedSeconds) {
  return Math.min(MATCH_MINUTES, Math.floor((elapsedSeconds / MATCH_SECONDS) * MATCH_MINUTES));
}

export function clockText(elapsedSeconds) {
  const m = minuteOf(elapsedSeconds);
  const secs = Math.floor(((elapsedSeconds / MATCH_SECONDS) * MATCH_MINUTES - m) * 60);
  return String(m).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
}

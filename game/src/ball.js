// Ball physics. One job: how the ball moves, bounces, rises and falls,
// and when crossing a goal line counts as a goal.
import { PITCH, GOAL_MOUTH, GOAL_DEPTH, BALL_FRICTION, BALL_STOP, clamp } from './config.js';

export function makeBall() {
  return { x: 640, y: 380, z: 0, vx: 0, vy: 0, vz: 0, owner: null, passTarget: null, lastTouch: null };
}

export function placeBallAtKickoff(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = null;
}

// Kick the ball toward a point at a speed, with lift for shots.
// lift makes the ball rise (z) so a shot visibly climbs over the keeper.
export function launchBall(ball, tx, ty, speed, lift, kicker) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
  ball.passTarget = null;
  ball.lastTouch = kicker || null;
}

// Keep the ball glued just ahead of its owner, in the direction they face.
export function glueBallToOwner(ball, owner) {
  ball.x = owner.x + owner.dirx * 14;
  ball.y = owner.y + owner.diry * 14;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

// Step a free ball one tick. Returns 'home' when Harbour score, 'away'
// when Cinder score, 'post' when it rattles the woodwork, else null.
// shortcut: throw-ins and corners are simplified to bounces off the
// touchlines, so play never stops for a restart.
export function stepFreeBall(ball, dt) {
  const drag = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 520 * dt;
    ball.z += ball.vz * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = -ball.vz * 0.35;
      if (Math.abs(ball.vz) < 40) ball.vz = 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL_STOP && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const inMouth = ball.y > GOAL_MOUTH.top && ball.y < GOAL_MOUTH.bottom;

  if (ball.x < left) {
    if (inMouth && ball.z < 26) return 'away';
    if (inMouth) {
      // Over the bar: off the woodwork and back into play, never past it.
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.35;
      ball.vz = -Math.abs(ball.vz) * 0.3;
      return 'post';
    }
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > right) {
    if (inMouth && ball.z < 26) return 'home';
    if (inMouth) {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.35;
      ball.vz = -Math.abs(ball.vz) * 0.3;
      return 'post';
    }
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Goal depth: a scored ball keeps travelling into the net a little.
  ball.x = clamp(ball.x, left - GOAL_DEPTH, right + GOAL_DEPTH);
  return null;
}

// Match flow. One job: the state machine (title, kickoff, play, goal,
// full time), the clock, the score, and every decision made once per step.
// Rendering lives in render.js, physics in ball.js, brains in teams.js.
import {
  PITCH, GOAL_MOUTH, TEAMS, MATCH_SECONDS, GOAL_TARGET, KICKOFF_PAUSE,
  GOAL_PAUSE, PASS_SPEED, SHOT_SPEED, SHOT_LIFT, STEP, clamp, dist,
} from './config.js';
import { makeBall, placeBallAtKickoff, launchBall, glueBallToOwner, stepFreeBall } from './ball.js';
import {
  makePlayers, resetPositions, currentSpeed, drainStamina, moveToward,
  keeperMove, choosePassTarget, nearestToBall, tryTrap, trySteal,
} from './teams.js';

export function makeMatch(rng) {
  const state = {
    rng,
    phase: 'title',
    phaseT: 0,
    clock: 0,
    score: [0, 0],
    ball: makeBall(),
    players: makePlayers(),
    controlled: null,
    banner: null,
    bannerT: 0,
    crowdExcite: 0.25,
    kickoffTeam: 0,
    stealGrace: 0,
    goalScorer: null,
    lastEvent: null,
    pendingSound: null,
    passCount: [0, 0],
    shotCount: [0, 0],
    resultText: '',
  };
  // Ball to the spot first so the kickoff forwards park beside the centre.
  placeBallAtKickoff(state.ball);
  resetPositions(state.players, state.ball);
  return state;
}

export function startMatch(state) {
  state.score = [0, 0];
  state.clock = 0;
  state.passCount = [0, 0];
  state.shotCount = [0, 0];
  state.resultText = '';
  state.banner = null;
  state.goalScorer = null;
  // One setup path for every kickoff, so the opening whistle always
  // gives the ball to the kickoff forward with steal grace.
  beginKickoff(state, 0);
  state.pendingSound = 'whistle1';
}

function beginKickoff(state, team) {
  state.kickoffTeam = team;
  state.ball.owner = null;
  // Ball to the spot FIRST: resetPositions parks the forwards beside it,
  // and a stale ball position would park them off the pitch.
  placeBallAtKickoff(state.ball);
  resetPositions(state.players, state.ball);
  const fw = state.players.find((p) => p.team === team && p.role === 'FW');
  if (fw) state.ball.owner = fw;
  // The kickoff carrier cannot be tackled for a beat, so the player
  // taking kickoff actually gets to play the ball.
  state.stealGrace = 1.5;
  state.phase = 'kickoff';
  state.phaseT = 0;
}

function endMatch(state) {
  const [h, a] = state.score;
  state.phase = 'fulltime';
  state.phaseT = 0;
  state.pendingSound = 'whistle3';
  if (h > a) state.resultText = 'Harbour Rovers take the derby.';
  else if (a > h) state.resultText = 'Cinder Athletic steal it away.';
  else state.resultText = 'Honours even in the derby.';
  state.banner = { text: 'FULL TIME', sub: h + ' - ' + a, t: 0 };
}

function onGoal(state, team) {
  state.score[team] += 1;
  state.goalScorer = team;
  state.crowdExcite = 1;
  state.pendingSound = 'cheer';
  const name = TEAMS[team].name;
  state.banner = { text: 'GOAL!', sub: name + ' score', t: 0 };
  state.phase = 'goal';
  state.phaseT = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = null;
}

function onSave(state, team) {
  state.lastEvent = 'save';
  state.pendingSound = 'cheer';
  state.crowdExcite = Math.min(1, state.crowdExcite + 0.4);
  state.banner = { text: 'SAVED!', sub: TEAMS[team].name + ' keeper holds on', t: 0 };
  state.bannerT = 0;
}

function doPass(state, carrier, aimX, aimY) {
  const mates = state.players.filter((p) => p.team === carrier.team);
  const target = choosePassTarget(carrier, mates, aimX, aimY);
  if (!target) return false;
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  launchBall(state.ball, leadX, leadY, PASS_SPEED, 0, carrier);
  state.ball.passTarget = target;
  state.passCount[carrier.team] += 1;
  state.pendingSound = 'kick';
  return true;
}

function doShoot(state, carrier, aimY) {
  const team = TEAMS[carrier.team];
  const goalX = team.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = clamp(aimY, GOAL_MOUTH.top + 14, GOAL_MOUTH.bottom - 14);
  const fresh = 0.7 + (0.3 * carrier.stamina) / 100;
  launchBall(state.ball, goalX, goalY, SHOT_SPEED * fresh, SHOT_LIFT * fresh, carrier);
  state.shotCount[carrier.team] += 1;
  state.pendingSound = 'kick';
}

// The human's player: the Harbour man nearest the ball, or the carrier.
function pickControlled(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 0) return ball.owner;
  const near = nearestToBall(state.players, 0, ball);
  return near;
}

// Off the ball, Harbour men hold a shape shifted toward the play.
function homeShape(state, dt) {
  const ball = state.ball;
  for (const p of state.players) {
    if (p.team !== 0 || p.controlled) continue;
    if (p.role === 'GK') {
      keeperMove(p, ball, dt);
      continue;
    }
    const dir = TEAMS[0].attackDir;
    const slotX = PITCH.x + (0.22 + 0.5 * (p.num / 5)) * PITCH.w;
    const baseY = PITCH.y + (0.2 + 0.15 * p.num) * PITCH.h;
    const tx = clamp(slotX + (ball.x - 640) * 0.25, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const ty = clamp(baseY + (ball.y - 380) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    p.sprinting = false;
    const moved = moveToward(p, tx, ty, dt, 0.55);
    drainStamina(p, dt, moved);
  }
}

// Cinder without the ball: two men press, the rest hold shape.
function awayPress(state, dt) {
  const ball = state.ball;
  const away = state.players.filter((p) => p.team === 1 && p.role !== 'GK');
  away.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  away.forEach((p, i) => {
    if (i < 2) {
      p.sprinting = dist(p.x, p.y, ball.x, ball.y) > 120;
      moveToward(p, ball.x, ball.y, dt, 0.95);
      drainStamina(p, dt, true);
    } else {
      p.sprinting = false;
      const tx = clamp(p.x + (ball.x - p.x) * 0.08, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const ty = clamp(p.y + (ball.y - p.y) * 0.08, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      const moved = moveToward(p, tx, ty, dt, 0.5);
      drainStamina(p, dt, moved);
    }
  });
  const keeper = state.players.find((p) => p.team === 1 && p.role === 'GK');
  if (keeper) keeperMove(keeper, ball, dt);
}

// Cinder with the ball: dribble at goal, pass when pressed, shoot in range.
function awayAttack(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier) return;
  const goalX = PITCH.x;
  const goalY = 380;
  const goalDist = dist(carrier.x, carrier.y, goalX, goalY);
  const presser = nearestToBall(state.players, 0, ball);
  const pressed = presser && dist(presser.x, presser.y, carrier.x, carrier.y) < 46;
  if (goalDist < 260 && state.rng() < 0.02) {
    doShoot(state, carrier, goalY + (state.rng() - 0.5) * 60);
    return;
  }
  if (pressed && state.rng() < 0.05) {
    const mates = state.players.filter((p) => p.team === 1);
    const target = choosePassTarget(carrier, mates, goalX, goalY);
    if (target) {
      doPass(state, carrier, target.x, target.y);
      return;
    }
  }
  carrier.sprinting = goalDist < 420;
  const moved = moveToward(carrier, goalX + 40, goalY + (state.rng() - 0.5) * 30, dt, 0.85);
  drainStamina(carrier, dt, moved);
  // Cinder support runners push up behind the carrier.
  for (const p of state.players) {
    if (p.team !== 1 || p === carrier || p.role === 'GK') continue;
    const tx = clamp(carrier.x - 90, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const ty = clamp(p.y + (carrier.y - p.y) * 0.1, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    moveToward(p, tx, ty, dt, 0.5);
  }
}

// One fixed step of the match. Input edges are consumed by the caller.
export function stepMatch(state, input, edges, dt) {
  state.phaseT += dt;
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > 2.6) state.banner = null;
  }
  state.crowdExcite = Math.max(0.2, state.crowdExcite - dt * 0.12);

  if (state.phase === 'title') {
    if (edges.confirm || edges.click) startMatch(state);
    return;
  }
  if (state.phase === 'fulltime') {
    if (edges.restart || edges.confirm) startMatch(state);
    return;
  }
  if (state.phase === 'kickoff') {
    if (state.phaseT >= KICKOFF_PAUSE) {
      state.phase = 'play';
      state.phaseT = 0;
      state.pendingSound = 'whistle1';
    }
    return;
  }
  if (state.phase === 'goal') {
    if (state.phaseT >= GOAL_PAUSE) {
      if (state.score[0] >= GOAL_TARGET || state.score[1] >= GOAL_TARGET) {
        endMatch(state);
      } else {
        beginKickoff(state, state.goalScorer === 0 ? 1 : 0);
      }
    }
    return;
  }

  // Playing.
  state.clock += dt;
  if (state.stealGrace > 0) state.stealGrace -= dt;
  if (state.clock >= MATCH_SECONDS) {
    endMatch(state);
    return;
  }

  const ball = state.ball;
  state.controlled = pickControlled(state);
  for (const p of state.players) p.controlled = p === state.controlled;

  // Human control.
  const me = state.controlled;
  if (me) {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      me.dirx = mx / len;
      me.diry = my / len;
      me.sprinting = input.sprint && me.stamina > 1;
      const speed = currentSpeed(me);
      me.vx = me.dirx * speed;
      me.vy = me.diry * speed;
      me.x = clamp(me.x + me.vx * dt, PITCH.x - 10, PITCH.x + PITCH.w + 10);
      me.y = clamp(me.y + me.vy * dt, PITCH.y - 10, PITCH.y + PITCH.h + 10);
      drainStamina(me, dt, true);
    } else {
      me.vx = 0;
      me.vy = 0;
      me.sprinting = false;
      drainStamina(me, dt, false);
    }
    if (ball.owner === me) {
      if (edges.click) doPass(state, me, edges.clickX, edges.clickY);
      else if (edges.pass) doPass(state, me, me.x + me.dirx * 300, me.y + me.diry * 300);
      if (edges.shoot) doShoot(state, me, input.pointer.y);
    }
  }

  homeShape(state, dt);
  if (ball.owner && ball.owner.team === 1) awayAttack(state, dt);
  else awayPress(state, dt);

  // Ball.
  if (ball.owner) {
    glueBallToOwner(ball, ball.owner);
    const thief = state.stealGrace > 0 ? null : trySteal(ball, state.players, dt);
    if (thief) {
      ball.owner = thief;
      state.pendingSound = 'kick';
    }
  } else {
    const result = stepFreeBall(ball, dt);
    if (result === 'home' || result === 'away') {
      const team = result === 'home' ? 0 : 1;
      const keeper = state.players.find((p) => p.team === 1 - team && p.role === 'GK');
      // shortcut: the save is a proximity dice roll, not a raycast of the
      // shot path. It keeps the keeper honest without a physics solver.
      const keeperClose = keeper && dist(keeper.x, keeper.y, ball.x, ball.y) < 85;
      if (keeperClose && state.rng() < 0.5) {
        ball.x = clamp(ball.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
        ball.vx = -ball.vx * 0.45 + (state.rng() - 0.5) * 120;
        ball.vy = (state.rng() - 0.5) * 320;
        ball.vz = 0;
        onSave(state, 1 - team);
      } else {
        onGoal(state, team);
      }
    } else if (result === 'post') {
      state.pendingSound = 'kick';
      state.lastEvent = 'post';
    }
    const trapper = tryTrap(ball, state.players);
    if (trapper) {
      ball.owner = trapper;
      ball.passTarget = null;
    }
  }
}

export { STEP };

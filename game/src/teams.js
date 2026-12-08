// Teams and player brains. One job: who the players are, where they run,
// and what the AI does with and without the ball.
// The human controls the Harbour player nearest the ball; everyone else,
// plus all of Cinder, runs on the simple rules in this file.
import {
  PITCH, GOAL_MOUTH, FORMATION, TEAM_NAMES, TEAMS, WALK_SPEED, SPRINT_MULT,
  STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN_IDLE, STAMINA_REGEN_RUN,
  TRAP_RADIUS, STEAL_RADIUS, STEAL_TIME, clamp, dist,
} from './config.js';

export function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    const dir = TEAMS[team].attackDir;
    FORMATION.forEach((slot, i) => {
      const fx = dir === 1 ? slot.fx : 1 - slot.fx;
      players.push({
        id: team * 10 + i,
        team,
        role: slot.role,
        num: slot.num,
        name: TEAM_NAMES[team][i],
        x: PITCH.x + fx * PITCH.w,
        y: PITCH.y + slot.fy * PITCH.h,
        vx: 0,
        vy: 0,
        dirx: dir,
        diry: 0,
        stamina: STAMINA_MAX,
        sprinting: false,
        controlled: false,
        stealClock: 0,
        home: team === 0,
      });
    });
  }
  return players;
}

// Where a player stands when play resets: their formation spot.
export function formationSpot(player) {
  const dir = TEAMS[player.team].attackDir;
  const slot = FORMATION[player.num - 1];
  const fx = dir === 1 ? slot.fx : 1 - slot.fx;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slot.fy * PITCH.h,
  };
}

export function resetPositions(players, ball) {
  for (const p of players) {
    const spot = formationSpot(p);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.dirx = TEAMS[p.team].attackDir;
    p.diry = 0;
    p.stealClock = 0;
  }
  // Forwards take the kickoff spots beside the ball.
  const homeFw = players.find((p) => p.team === 0 && p.role === 'FW');
  const awayFw = players.find((p) => p.team === 1 && p.role === 'FW');
  if (homeFw) {
    homeFw.x = ball.x - 26;
    homeFw.y = ball.y;
  }
  if (awayFw) {
    // A step back from the ball so the kickoff team gets a beat to play.
    awayFw.x = ball.x + 80;
    awayFw.y = ball.y;
  }
}

// Speed now: sprinting is fast but drains stamina, tired legs are slower.
export function currentSpeed(player) {
  const fresh = 0.72 + (0.28 * player.stamina) / STAMINA_MAX;
  return WALK_SPEED * fresh * (player.sprinting ? SPRINT_MULT : 1);
}

export function drainStamina(player, dt, moving) {
  if (player.sprinting && moving) {
    player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
  } else if (!moving) {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN_IDLE * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN_RUN * dt);
  }
}

// Steer a player toward a point at their current speed.
export function moveToward(player, tx, ty, dt, speedScale) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  const speed = currentSpeed(player) * (speedScale || 1);
  if (d < 4) {
    player.vx = 0;
    player.vy = 0;
    return false;
  }
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.dirx = dx / d;
  player.diry = dy / d;
  player.x = clamp(player.x, PITCH.x - 10, PITCH.x + PITCH.w + 10);
  player.y = clamp(player.y, PITCH.y - 10, PITCH.y + PITCH.h + 10);
  return true;
}

// Keepers shuffle along their line tracking the ball, and rush out when
// a shot is coming at them from close range.
export function keeperMove(player, ball, dt) {
  const ownGoalX = player.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const ballNear = dist(ball.x, ball.y, ownGoalX, ball.y) < 260;
  const shotComing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 420 && ballNear;
  if (shotComing) {
    moveToward(player, ball.x, ball.y, dt, 1.15);
    return;
  }
  const guardX = player.team === 0 ? ownGoalX + 26 : ownGoalX - 26;
  const guardY = clamp(ball.y, GOAL_MOUTH.top + 24, GOAL_MOUTH.bottom - 24);
  moveToward(player, guardX, guardY, dt, 0.9);
}

// Pick the best pass target: aligned with the aim, open, and forward.
// Returns the teammate, or null when nobody is a sensible pass.
export function choosePassTarget(carrier, mates, aimX, aimY) {
  let best = null;
  let bestScore = 0;
  const aimLen = Math.hypot(aimX - carrier.x, aimY - carrier.y) || 1;
  const aimDx = (aimX - carrier.x) / aimLen;
  const aimDy = (aimY - carrier.y) / aimLen;
  for (const mate of mates) {
    if (mate === carrier) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 560) continue;
    const align = (dx / d) * aimDx + (dy / d) * aimDy;
    const forward = (dx * TEAMS[carrier.team].attackDir) / d;
    const score = align * 1.6 + forward * 0.8 + (d < 320 ? 0.3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// The nearest opponent to the ball, used for pressing and switching control.
export function nearestToBall(players, team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// A loose ball is trapped by the first player close enough and low enough.
export function tryTrap(ball, players) {
  if (ball.owner || ball.z > 22) return null;
  for (const p of players) {
    if (dist(p.x, p.y, ball.x, ball.y) < TRAP_RADIUS) return p;
  }
  return null;
}

// A defender standing on the carrier for a beat wins the ball.
export function trySteal(ball, players, dt) {
  const carrier = ball.owner;
  if (!carrier) return null;
  for (const p of players) {
    if (p.team === carrier.team) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < STEAL_RADIUS) {
      p.stealClock += dt;
      if (p.stealClock >= STEAL_TIME) {
        p.stealClock = 0;
        return p;
      }
    } else {
      p.stealClock = 0;
    }
  }
  return null;
}

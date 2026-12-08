// All drawing. One job: turn match state into pixels on the canvas.
// Pitch, stands, crowd, players, ball, scoreboard, banners and screens.
import { VIEW_W, VIEW_H, PITCH, GOAL_MOUTH, GOAL_DEPTH, TEAMS, clockText, clamp } from './config.js';
import { range } from './random.js';

const CROWD_COLORS = ['#f8fafc', '#fbbf24', '#38bdf8', '#f472b6', '#a3e635', '#f97316', '#e2e8f0', '#fda4af'];

// One crowd dot per seat in the stands, placed once with the seeded rng.
export function makeCrowd(rng) {
  const dots = [];
  const addRow = (x0, y0, x1, y1, step) => {
    for (let x = x0; x <= x1; x += step) {
      for (let y = y0; y <= y1; y += step) {
        if (rng() < 0.12) continue;
        dots.push({
          x: x + range(rng, -3, 3),
          y: y + range(rng, -3, 3),
          color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
          phase: rng() * Math.PI * 2,
          size: range(rng, 2.4, 3.6),
        });
      }
    }
  };
  addRow(8, 64, 1272, 108, 13);
  addRow(8, 650, 1272, 710, 13);
  addRow(8, 128, 68, 632, 13);
  addRow(1212, 128, 1272, 632, 13);
  return dots;
}

function drawStands(ctx, crowd, excite, time) {
  ctx.fillStyle = '#17251c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const d of crowd) {
    const jump = excite > 0.5 ? Math.abs(Math.sin(time * 9 + d.phase)) * excite * 7 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(x, y, w, h);
  // Mowing stripes.
  ctx.fillStyle = '#2b8f3e';
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(x + (i * w) / 8, y, w / 8, h);
  }
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + 110, 150, h - 220);
    ctx.strokeRect(side === 0 ? x : x + w - 62, y + 190, 62, h - 380);
    ctx.beginPath();
    ctx.arc(bx, y + h / 2, 66, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner flags.
  ctx.fillStyle = '#facc15';
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.fillRect(cx - 2, cy - 16, 4, 16);
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 16);
    ctx.lineTo(cx + 16, cy - 12);
    ctx.lineTo(cx + 2, cy - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(side === 0 ? gx - GOAL_DEPTH : gx, GOAL_MOUTH.top, GOAL_DEPTH, GOAL_MOUTH.bottom - GOAL_MOUTH.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gy = GOAL_MOUTH.top; gy <= GOAL_MOUTH.bottom; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(side === 0 ? gx - GOAL_DEPTH : gx, gy);
      ctx.lineTo(gx, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_MOUTH.top);
    ctx.lineTo(gx + dir * GOAL_DEPTH, GOAL_MOUTH.top);
    ctx.lineTo(gx + dir * GOAL_DEPTH, GOAL_MOUTH.bottom);
    ctx.lineTo(gx, GOAL_MOUTH.bottom);
    ctx.stroke();
  }
}

function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 9, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player ring.
    if (p.controlled) {
      ctx.strokeStyle = '#b5e61d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.dirx * 13, p.y + p.diry * 13);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Name tag for the controlled player and the carrier.
    if (p.controlled || state.ball.owner === p) {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const label = p.name;
      const tw = ctx.measureText(label).width;
      ctx.fillRect(p.x - tw / 2 - 5, p.y - 34, tw + 10, 17);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, p.x, p.y - 25);
    }
    // Stamina bar under the controlled player.
    if (p.controlled) {
      const w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(p.x - w / 2, p.y + 20, w, 6);
      ctx.fillStyle = p.stamina > 30 ? '#b5e61d' : '#f97316';
      ctx.fillRect(p.x - w / 2, p.y + 20, (w * p.stamina) / 100, 6);
    }
  }
}

function drawBall(ctx, state, time) {
  const b = state.ball;
  const groundY = b.y;
  const lift = b.z * 0.9;
  // Shadow shrinks as the ball rises.
  const shScale = clamp(1 - b.z / 260, 0.4, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, groundY + 6, 9 * shScale, 3.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = 8 + b.z / 90;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, groundY - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, groundY - lift, r, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon spots so the ball reads at speed.
  ctx.fillStyle = '#111827';
  const spin = time * 2 + b.x * 0.05;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * r * 0.5, groundY - lift + Math.sin(a) * r * 0.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Motion trail when it travels fast.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, groundY - lift - (b.vy / speed) * 26);
    ctx.lineTo(b.x, groundY - lift);
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  // Scoreboard bar.
  ctx.fillStyle = 'rgba(10,18,12,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.fillStyle = '#b5e61d';
  ctx.fillRect(0, 56, VIEW_W, 3);
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].short, 480, 29);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(state.score[0] + ' - ' + state.score[1], 640, 29);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].kit;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(TEAMS[1].short, 800, 29);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(clockText(state.clock), 1240, 29);
  ctx.textAlign = 'left';
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#9ca3af';
  const phaseLabel =
    state.phase === 'play' ? 'LIVE' : state.phase === 'kickoff' ? 'KICK OFF' : state.phase === 'goal' ? 'GOAL' : state.phase === 'fulltime' ? 'FULL TIME' : 'DERBY DAY';
  ctx.fillText(TEAMS[0].name + ' vs ' + TEAMS[1].name + '  |  ' + phaseLabel, 24, 29);

  // Bottom hint bar with its own strip so the text reads over the crowd.
  ctx.fillStyle = 'rgba(10,18,12,0.85)';
  ctx.fillRect(0, VIEW_H - 24, VIEW_W, 24);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#d1d5db';
  ctx.textAlign = 'left';
  if (state.phase === 'play' || state.phase === 'kickoff') {
    ctx.fillText('Move: WASD / arrows   Sprint: Shift (drains stamina)   Pass: Space or click   Shoot: F or J', 24, VIEW_H - 12);
    if (state.controlled) {
      ctx.textAlign = 'right';
      ctx.fillText('Stamina ' + state.controlled.name + ': ' + Math.round(state.controlled.stamina), VIEW_W - 24, VIEW_H - 12);
    }
  }
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const pop = b.t < 0.25 ? 0.7 + (b.t / 0.25) * 0.3 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = b.text === 'GOAL!' ? '#b5e61d' : '#ffffff';
  ctx.fillText(b.text, 0, 0);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.sub || '', 0, 62);
  ctx.restore();
}

function drawOverlay(ctx, title, lines) {
  ctx.fillStyle = 'rgba(6,12,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b5e61d';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(title, 640, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, 640, 300 + i * 36);
  });
}

export function drawGame(ctx, state, crowd, time) {
  drawStands(ctx, crowd, state.crowdExcite, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state, time);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') {
    drawOverlay(ctx, 'HARBOUR DERBY', [
      TEAMS[0].name + ' vs ' + TEAMS[1].name + '  |  5-a-side, first to 5 or 90 minutes',
      'Move: WASD or arrows. Sprint: Shift. Pass: Space or click. Shoot: F or J.',
      'Pass to shape the move. Sprinting drains stamina, tired legs shoot soft.',
      'Press Enter or click to kick off.',
    ]);
  }
  if (state.phase === 'fulltime') {
    drawOverlay(ctx, 'FULL TIME', [
      TEAMS[0].name + ' ' + state.score[0] + ' - ' + state.score[1] + ' ' + TEAMS[1].name,
      state.resultText,
      'Passes: Harbour ' + state.passCount[0] + ', Cinder ' + state.passCount[1] +
        '   Shots: Harbour ' + state.shotCount[0] + ', Cinder ' + state.shotCount[1],
      'Press R to play again.',
    ]);
  }
}

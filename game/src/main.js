// Bootstrap and game loop. One job: wire input, match, render and sound
// together, run the fixed-step loop, and stage deterministic screenshots.
// Shot modes (?shot=start|play|goal|end&seed=N) put the game into a fixed
// state, paint one frame synchronously, then set window.__shotReady.
import { VIEW_W, VIEW_H, STEP, MATCH_SECONDS } from './config.js';
import { makeRng } from './random.js';
import { makeInput, consumeEdges } from './input.js';
import { makeMatch, startMatch, stepMatch } from './match.js';
import { launchBall } from './ball.js';
import { makeCrowd, drawGame } from './render.js';
import { unlockAudio, playKick, playWhistle, playCheer, playClick, setCrowdBed } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');
const rng = makeRng(seed);

const state = makeMatch(rng);
const crowd = makeCrowd(rng);
const input = makeInput(canvas);
let simTime = 0;
let last = performance.now();
let acc = 0;

window.__soccer = {
  state,
  get phase() { return state.phase; },
  get score() { return state.score.slice(); },
  get clock() { return state.clock; },
  get ball() { return { x: state.ball.x, y: state.ball.y, owner: state.ball.owner ? state.ball.owner.name : null }; },
};

function playPendingSound() {
  const s = state.pendingSound;
  state.pendingSound = null;
  if (!s) return;
  if (s === 'kick') playKick();
  else if (s === 'whistle1') playWhistle(1);
  else if (s === 'whistle3') playWhistle(3);
  else if (s === 'cheer') playCheer();
  else if (s === 'click') playClick();
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    simTime += STEP;
    const edges = consumeEdges(input);
    stepMatch(state, input, edges, STEP);
    playPendingSound();
  }
  setCrowdBed(state.crowdExcite * 0.4);
  drawGame(ctx, state, crowd, simTime);
  requestAnimationFrame(frame);
}

// Stage a fixed scene for a screenshot, then paint once and signal ready.
function stageShot() {
  if (shot === 'start') {
    // Title screen over the staged pitch.
    drawGame(ctx, state, crowd, 1.2);
  } else if (shot === 'play') {
    startMatch(state);
    state.clock = (34 / 90) * MATCH_SECONDS;
    state.score = [1, 0];
    // Scripted spell of play: drive right, pass, then shoot, so the ball
    // is travelling mid-play when the frame is taken.
    const scripted = { ...input, right: true, up: false, down: false, left: false, sprint: false };
    for (let i = 0; i < 150; i++) {
      const edges = { pass: i === 70, shoot: i === 130, confirm: false, restart: false, click: false, clickX: 0, clickY: 0 };
      stepMatch(state, scripted, edges, STEP);
      simTime += STEP;
    }
    // Guarantee a travelling ball in frame: if the scripted move ended
    // with the ball held or slow, stage a pass flying at the right goal.
    const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
    if (state.ball.owner || ballSpeed < 300) {
      state.ball.x = 700;
      state.ball.y = 400;
      launchBall(state.ball, 1150, 360, 560, 60, null);
      for (let i = 0; i < 10; i++) {
        stepMatch(state, scripted, { pass: false, shoot: false, confirm: false, restart: false, click: false, clickX: 0, clickY: 0 }, STEP);
        simTime += STEP;
      }
    }
    drawGame(ctx, state, crowd, simTime);
  } else if (shot === 'goal') {
    startMatch(state);
    state.clock = (58 / 90) * MATCH_SECONDS;
    state.score = [1, 0];
    state.phase = 'goal';
    state.phaseT = 0.4;
    state.banner = { text: 'GOAL!', sub: 'Harbour Rovers score', t: 0.4 };
    state.crowdExcite = 1;
    state.ball.x = 1180;
    state.ball.y = 360;
    state.ball.z = 0;
    state.ball.owner = null;
    // Scorers run to the corner in celebration, keeper beaten on the ground.
    const fw = state.players.find((p) => p.team === 0 && p.role === 'FW');
    const mf = state.players.find((p) => p.team === 0 && p.role === 'MF');
    if (fw) { fw.x = 1060; fw.y = 330; }
    if (mf) { mf.x = 1010; mf.y = 410; }
    for (let i = 0; i < 24; i++) {
      state.phaseT += STEP;
      simTime += STEP;
    }
    drawGame(ctx, state, crowd, simTime);
  } else if (shot === 'end') {
    startMatch(state);
    state.clock = MATCH_SECONDS;
    state.score = [3, 2];
    state.passCount = [14, 11];
    state.shotCount = [6, 4];
    state.phase = 'fulltime';
    state.phaseT = 0;
    state.resultText = 'Harbour Rovers take the derby.';
    // No banner here: the full-time overlay already carries FULL TIME.
    state.banner = null;
    drawGame(ctx, state, crowd, 2.0);
  }
  window.__shotReady = true;
}

window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

try {
  if (shot) {
    stageShot();
  } else {
    requestAnimationFrame(frame);
  }
} catch (err) {
  window.__shotError = String(err && err.message ? err.message : err);
}

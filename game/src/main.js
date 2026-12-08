// main.js — boots Striker Showdown: the frame loop, menus, pause and restart,
// and the debug hook the play-test uses to stage screenshot scenes.
// One job: wire input, sound, the Match and the renderer together.

import { Input } from './input.js';
import { Match } from './match.js';
import { SoundEngine } from './audio.js';
import { AGAIN_BUTTON, START_BUTTON, drawGame, pointInButton } from './render.js';
import { placeKickoff } from './teams.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const sound = new SoundEngine();
const input = new Input(canvas);
const match = new Match(sound);

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Global keys, whatever the phase.
  if (input.wasPressed('KeyM')) {
    sound.toggleMute();
  }
  if (input.wasPressed('KeyP') && (match.phase === 'play' || match.phase === 'kickoff')) {
    match.paused = !match.paused;
    sound.click();
  }
  if (input.wasPressed('Enter') && match.phase === 'menu') {
    sound.ensure();
    sound.click();
    match.startMatch();
  }
  if (input.wasPressed('KeyR') && match.phase === 'fulltime') {
    sound.click();
    match.startMatch();
  }

  // Mouse clicks on the menu / full-time buttons.
  if (input.clicked) {
    const { x, y } = input.mouse;
    if (match.phase === 'menu' && pointInButton(x, y, START_BUTTON)) {
      sound.ensure();
      sound.click();
      match.startMatch();
      input.consumeClick();
    } else if (match.phase === 'fulltime' && pointInButton(x, y, AGAIN_BUTTON)) {
      sound.ensure();
      sound.click();
      match.startMatch();
      input.consumeClick();
    } else if (match.phase === 'play' || match.phase === 'kickoff') {
      sound.ensure();
    }
  }

  match.update(dt, input);
  drawGame(ctx, match);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Test hook for the play-test: stages real scenes (kick-off, a shot on goal,
// full time) through the game's own code, so screenshots are true renders.
// It never ships a different game — it only drives the public Match methods.
window.__soccer = {
  match,
  start: () => match.startMatch(),
  setBall(x, y, vx = 0, vy = 0) {
    match.ball.owner = null;
    match.ball.x = x;
    match.ball.y = y;
    match.ball.z = 0;
    match.ball.vx = vx;
    match.ball.vy = vy;
    match.ball.vz = 0;
  },
  setClock(seconds) {
    match.clock = seconds;
  },
  forceGoal(team) {
    match.onGoal(team);
  },
  giveBallToNearestHome() {
    const me = match.controlled;
    if (me) {
      match.ball.owner = me;
      match.ball.x = me.x;
      match.ball.y = me.y;
    }
  },
  kickoffAtCenter() {
    placeKickoff(match.teams, match.ball, 'home');
    match.phase = 'kickoff';
    match.phaseTime = 0;
  },
};

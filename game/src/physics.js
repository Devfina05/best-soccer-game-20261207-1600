// physics.js — ball and player movement: friction, gravity for rising shots,
// dribbling, kicks, and bounces off the pitch boards. No match rules live here.

import { BALL_RADIUS, CROSSBAR_HEIGHT, GOAL_DEPTH, GOAL_HALF, PITCH, PITCH_CENTER } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The ball's ground position, its height (z) and its velocities. z rises on shots
// and falls back under gravity; the shadow stays on the ground.
export function makeBall() {
  return { x: PITCH_CENTER.x, y: PITCH_CENTER.y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null };
}

// Advance the ball one frame. Returns 'goal-home' / 'goal-away' when it crosses a
// goal line inside the mouth and below the bar, 'board' when it hits a board,
// 'over' when it flies over a bar, otherwise null.
export function stepBall(ball, dt) {
  const FRICTION = Math.pow(0.4, dt); // rolling resistance on the grass
  ball.vx *= FRICTION;
  ball.vy *= FRICTION;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: gravity pulls a rising ball back down; it lands with a small bounce.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 900 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 180 ? -ball.vz * 0.35 : 0;
    }
  }

  const cy = PITCH_CENTER.y;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;

  // Top and bottom boards: the ball bounces back into play.
  if (ball.y - BALL_RADIUS < top) {
    ball.y = top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.72;
    return 'board';
  }
  if (ball.y + BALL_RADIUS > bottom) {
    ball.y = bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.72;
    return 'board';
  }

  // Goal lines: inside the mouth and under the bar is a goal; otherwise the
  // boards behind the goal bounce the ball back (arcade boards, no throw-ins).
  if (ball.x - BALL_RADIUS < left) {
    if (Math.abs(ball.y - cy) < GOAL_HALF) {
      if (ball.z < CROSSBAR_HEIGHT) return 'goal-away';
      return 'over';
    }
    ball.x = left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.72;
    return 'board';
  }
  if (ball.x + BALL_RADIUS > right) {
    if (Math.abs(ball.y - cy) < GOAL_HALF) {
      if (ball.z < CROSSBAR_HEIGHT) return 'goal-home';
      return 'over';
    }
    ball.x = right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.72;
    return 'board';
  }

  // The net catches a ball that flew over the bar: drop it just inside the line.
  if (ball.x < left - GOAL_DEPTH || ball.x > right + GOAL_DEPTH) {
    ball.x = clamp(ball.x, left + BALL_RADIUS, right - BALL_RADIUS);
    ball.vx *= -0.3;
    ball.vz = 0;
    ball.z = Math.min(ball.z, 10);
    return 'over';
  }
  return null;
}

// Launch the ball from (x, y) along an angle with a speed and an optional lift.
export function kickBall(ball, x, y, angle, power, lift = 0) {
  ball.owner = null;
  ball.x = x;
  ball.y = y;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  if (ball.z === 0 && lift > 0) ball.z = 1;
}

// A player with the ball: the ball rides a step ahead of them, in their facing.
export function dribbleBall(player, ball, dt) {
  const targetX = player.x + Math.cos(player.facing) * 24;
  const targetY = player.y + Math.sin(player.facing) * 24;
  const k = Math.min(1, dt * 14);
  ball.x += (targetX - ball.x) * k;
  ball.y += (targetY - ball.y) * k;
  ball.z = Math.max(0, ball.z - 300 * dt);
  ball.vx = player.vx * 0.6;
  ball.vy = player.vy * 0.6;
}

// Keep a player inside the pitch (goalkeepers may step a little behind the line).
export function clampPlayerToPitch(player) {
  const margin = player.role === 'GK' ? GOAL_DEPTH : 0;
  player.x = clamp(player.x, PITCH.x - margin, PITCH.x + PITCH.width + margin);
  player.y = clamp(player.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
}

// Two players cannot occupy the same spot: push them gently apart.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export const PLAYER_RADIUS = 16;

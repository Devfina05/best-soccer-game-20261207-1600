// ai.js — the brains of every player the human is not controlling:
// chasing, pressing, holding shape, making runs, and goalkeeping.
// One job: decide where each AI player wants to go and how fast.

import { AI_SPEED, GK_SPEED, GOAL_HALF, PITCH, PITCH_CENTER, TEAMS } from './config.js';
import { clamp, distance } from './physics.js';

// Steer a player toward a target point at a given speed.
function steer(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, d * 4);
  player.vx += ((dx / d) * want - player.vx) * Math.min(1, dt * 8);
  player.vy += ((dy / d) * want - player.vy) * Math.min(1, dt * 8);
  player.facing = Math.atan2(player.vy, player.vx);
}

function teamHasBall(teamKey, ball) {
  return ball.owner !== null && ball.owner.team === teamKey;
}

// Goalkeeper: shuffle along the goal line tracking the ball, and rush out to
// smother a loose ball that comes close. Returns true when it claims the ball.
function updateGoalkeeper(player, ball, dt) {
  const team = TEAMS[player.team];
  const goalX = team.attack > 0 ? PITCH.x : PITCH.x + PITCH.width;
  const lineX = goalX + (team.attack > 0 ? -14 : 14);
  const ballComing = ball.owner === null && Math.abs(ball.vx) > 150 &&
    Math.sign(ball.vx) === team.attack * -1;

  if (ball.owner === null && distance(player.x, player.y, ball.x, ball.y) < 130 && ballComing) {
    steer(player, ball.x, ball.y, GK_SPEED * 1.15, dt);
    return;
  }
  // Track the ball's height along the line, staying a step off it.
  const targetY = clamp(
    PITCH_CENTER.y + (ball.y - PITCH_CENTER.y) * 0.45,
    PITCH_CENTER.y - GOAL_HALF + 20,
    PITCH_CENTER.y + GOAL_HALF - 20,
  );
  steer(player, lineX, targetY, GK_SPEED, dt);
}

// One outfield AI player: chase when closest to the ball, press the carrier,
// support the attack with runs, or hold formation shape.
function updateOutfield(player, mates, foes, ball, dt, time) {
  const myTeam = player.team;
  const weHaveIt = teamHasBall(myTeam, ball);
  const ballX = ball.x;
  const ballY = ball.y;

  // Who on my team is closest to the ball? Only they chase it.
  let closest = null;
  let closestD = Infinity;
  for (const m of mates) {
    if (m.role === 'GK' || m.controlled) continue;
    const d = distance(m.x, m.y, ballX, ballY);
    if (d < closestD) {
      closestD = d;
      closest = m;
    }
  }
  const iAmChaser = closest === player;

  if (ball.owner === null) {
    // Loose ball: the closest player hunts it, the rest shape up behind it.
    if (iAmChaser) {
      steer(player, ballX, ballY, AI_SPEED * 1.08, dt);
    } else {
      steer(player, player.homeX + (ballX - PITCH_CENTER.x) * 0.25, player.homeY + (ballY - PITCH_CENTER.y) * 0.2, AI_SPEED * 0.8, dt);
    }
    return;
  }

  if (weHaveIt) {
    if (ball.owner === player) {
      // I have the ball: dribble upfield toward the goal I attack.
      const attack = TEAMS[myTeam].attack;
      const goalY = PITCH_CENTER.y + Math.sin(time * 0.7 + player.runPhase) * 60;
      const goalX = attack > 0 ? PITCH.x + PITCH.width : PITCH.x;
      steer(player, goalX, goalY, AI_SPEED * 0.95, dt);
    } else if (player.role === 'FW' || player.role === 'MF') {
      // Make a run ahead of the ball, into space.
      const attack = TEAMS[myTeam].attack;
      const aheadX = clamp(ballX + attack * 170, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      const laneY = clamp(player.homeY + (ballY - PITCH_CENTER.y) * 0.35, PITCH.y + 40, PITCH.y + PITCH.height - 40);
      steer(player, aheadX, laneY, AI_SPEED * 0.9, dt);
    } else {
      // Defenders hold a line behind the ball.
      steer(player, player.homeX + (ballX - PITCH_CENTER.x) * 0.3, player.homeY, AI_SPEED * 0.75, dt);
    }
    return;
  }

  // They have it: the closest player presses the carrier, the rest drop into
  // a compact shape between the ball and our goal.
  if (iAmChaser) {
    steer(player, ball.owner.x, ball.owner.y, AI_SPEED * 1.1, dt);
  } else {
    const attack = TEAMS[myTeam].attack;
    const goalX = attack > 0 ? PITCH.x : PITCH.x + PITCH.width;
    const betweenX = ballX + (goalX - ballX) * 0.35;
    steer(player, betweenX * 0.4 + player.homeX * 0.6, player.homeY + (ballY - PITCH_CENTER.y) * 0.25, AI_SPEED * 0.85, dt);
  }
}

// Run one frame of AI for every non-controlled player on both teams.
export function updateAI(teams, ball, dt, time) {
  for (const key of ['home', 'away']) {
    const mates = teams[key];
    const foes = teams[key === 'home' ? 'away' : 'home'];
    for (const player of mates) {
      if (player.controlled) continue;
      if (player.role === 'GK') updateGoalkeeper(player, ball, dt);
      else updateOutfield(player, mates, foes, ball, dt, time);
    }
  }
}

// AI shooting: when an AI carrier gets within range of the goal, it shoots.
// Returns the shot (angle, power, lift) or null.
export function aiDecideShot(player, ball) {
  if (ball.owner !== player) return null;
  const attack = TEAMS[player.team].attack;
  const goalX = attack > 0 ? PITCH.x + PITCH.width : PITCH.x;
  const distToGoal = Math.abs(goalX - player.x);
  const inRange = distToGoal < 430 && Math.abs(player.y - PITCH_CENTER.y) < 260;
  if (!inRange) return null;
  if (player.kickCooldown > 0) return null;
  // Aim at the far corner, with a little error so keepers can save some.
  const corner = PITCH_CENTER.y + (player.y < PITCH_CENTER.y ? 1 : -1) * (GOAL_HALF - 18);
  const angle = Math.atan2(corner - player.y, goalX - player.x) + (Math.random() - 0.5) * 0.12;
  return { angle, power: 820 + Math.random() * 120, lift: 260 + Math.random() * 220 };
}

// AI passing: an AI carrier under pressure picks a teammate upfield.
export function aiDecidePass(player, mates, foes, ball) {
  if (ball.owner !== player) return null;
  if (player.kickCooldown > 0) return null;
  const nearestFoe = Math.min(...foes.map((f) => distance(f.x, f.y, player.x, player.y)));
  if (nearestFoe > 70) return null;
  const attack = TEAMS[player.team].attack;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === player || m.role === 'GK') continue;
    const forward = (m.x - player.x) * attack;
    if (forward < -20) continue;
    const foeNear = Math.min(...foes.map((f) => distance(f.x, f.y, m.x, m.y)));
    const score = forward * 0.6 + foeNear;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

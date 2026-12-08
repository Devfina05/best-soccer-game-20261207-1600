// teams.js — builds the two squads and puts them on the pitch.
// One job: rosters and kickoff placement. Tactics live in ai.js, rules in match.js.

import { FORMATION, PITCH, PITCH_CENTER, PLAYER_NAMES, TEAMS } from './config.js';

function makePlayer(teamKey, index) {
  const team = TEAMS[teamKey];
  const slot = FORMATION[index];
  const names = PLAYER_NAMES[teamKey];
  return {
    id: `${teamKey}-${index}`,
    team: teamKey,
    role: slot.role,
    name: names[index],
    number: index === 0 ? 1 : index + 1,
    x: 0,
    y: 0,
    homeX: 0, // formation anchor, used by the AI when the ball is far away
    homeY: 0,
    vx: 0,
    vy: 0,
    facing: team.attack > 0 ? 0 : Math.PI, // home faces right, away faces left
    stamina: 100,
    speed: 1,
    kickCooldown: 0,
    tackleCooldown: 0,
    controlled: false,
    runPhase: Math.random() * Math.PI * 2, // legs animate out of step
  };
}

export function createTeams() {
  const home = FORMATION.map((_, i) => makePlayer('home', i));
  const away = FORMATION.map((_, i) => makePlayer('away', i));
  return { home, away };
}

export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}

// Place both teams in formation. `kickingOff` is the team key taking the kick-off:
// its forward starts on the ball at the centre spot.
export function placeKickoff(teams, ball, kickingOff) {
  for (const key of ['home', 'away']) {
    const attack = TEAMS[key].attack;
    teams[key].forEach((player, i) => {
      const slot = FORMATION[i];
      // Mirror the formation for the team attacking left.
      const fx = attack > 0 ? slot.fx : 1 - slot.fx;
      player.homeX = PITCH.x + fx * PITCH.width;
      player.homeY = PITCH.y + slot.fy * PITCH.height;
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.facing = attack > 0 ? 0 : Math.PI;
      player.stamina = 100;
      player.kickCooldown = 0;
      player.tackleCooldown = 0;
    });
  }
  const taker = teams[kickingOff].find((p) => p.role === 'FW');
  taker.x = PITCH_CENTER.x - TEAMS[kickingOff].attack * 26;
  taker.y = PITCH_CENTER.y;
  taker.facing = TEAMS[kickingOff].attack > 0 ? 0 : Math.PI;
  // Real rule, arcade version: the other team must stay outside the centre
  // circle at kick-off, so nobody can tackle the ball before it is played.
  const other = kickingOff === 'home' ? 'away' : 'home';
  for (const p of teams[other]) {
    const dx = p.x - PITCH_CENTER.x;
    const dy = p.y - PITCH_CENTER.y;
    const d = Math.hypot(dx, dy);
    if (d < 120 && d > 0.01) {
      p.x = PITCH_CENTER.x + (dx / d) * 120;
      p.y = PITCH_CENTER.y + (dy / d) * 120;
    }
  }
  ball.x = PITCH_CENTER.x;
  ball.y = PITCH_CENTER.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = taker;
  ball.lastTouch = taker;
}

// The best player to control: the outfield teammate closest to the ball.
export function bestControlledPlayer(team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of team) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best || team[4];
}

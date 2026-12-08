// match.js — the match itself: phases, the clock, goals, tackles, switching,
// stamina and the crowd's mood. It owns the rules; physics and AI live elsewhere.

import {
  GOAL_CELEBRATION_SECONDS, GOAL_HALF, KICKOFF_PAUSE_SECONDS, MATCH_SECONDS,
  PITCH, PITCH_CENTER, PLAYER_RADIUS, SHOOT_POWER, SPRINT_SPEED, TEAMS, WALK_SPEED,
} from './config.js';
import { aiDecidePass, aiDecideShot, updateAI } from './ai.js';
import { bestControlledPlayer, createTeams, placeKickoff } from './teams.js';
import { clamp, dribbleBall, kickBall, makeBall, separatePlayers, stepBall } from './physics.js';

const CONFETTI_COLORS = ['#ffd166', '#e63946', '#2a6fdb', '#ffffff', '#06d6a0', '#f72585'];

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.teams = createTeams();
    this.ball = makeBall();
    this.phase = 'menu'; // menu | kickoff | play | goal | fulltime
    this.phaseTime = 0;
    this.clock = MATCH_SECONDS;
    this.score = { home: 0, away: 0 };
    this.stats = {
      home: { shots: 0, passes: 0 },
      away: { shots: 0, passes: 0 },
      possession: { home: 0, away: 0 },
    };
    this.controlled = null;
    this.lastScorer = null;
    this.goalBanner = '';
    this.shake = 0;
    this.crowdExcitement = 0.25;
    this.particles = [];
    this.time = 0;
    this.paused = false;
    this.message = '';
    this.messageTime = 0;
    placeKickoff(this.teams, this.ball, 'home');
    this.setControlled(bestControlledPlayer(this.teams.home, this.ball));
  }

  setControlled(player) {
    if (this.controlled) this.controlled.controlled = false;
    this.controlled = player;
    if (player) player.controlled = true;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.stats = {
      home: { shots: 0, passes: 0 },
      away: { shots: 0, passes: 0 },
      possession: { home: 0, away: 0 },
    };
    this.clock = MATCH_SECONDS;
    this.particles = [];
    this.crowdExcitement = 0.4;
    placeKickoff(this.teams, this.ball, 'home');
    this.setControlled(bestControlledPlayer(this.teams.home, this.ball));
    this.phase = 'kickoff';
    this.phaseTime = 0;
    this.sound.whistle(1);
    this.flashMessage('KICK-OFF!');
  }

  flashMessage(text) {
    this.message = text;
    this.messageTime = 1.6;
  }

  // --- scoring -------------------------------------------------------------
  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    const team = TEAMS[scoringTeam];
    this.lastScorer = scoringTeam;
    this.goalBanner = `GOAL! ${team.name}`;
    this.phase = 'goal';
    this.phaseTime = 0;
    this.shake = 16;
    this.crowdExcitement = 1;
    this.sound.cheer();
    this.spawnConfetti(scoringTeam);
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
  }

  spawnConfetti(teamKey) {
    const attack = TEAMS[teamKey].attack;
    const gx = attack > 0 ? PITCH.x + PITCH.width : PITCH.x;
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        x: gx + (Math.random() - 0.5) * 60,
        y: PITCH_CENTER.y + (Math.random() - 0.5) * (GOAL_HALF * 2),
        vx: (Math.random() - 0.5) * 260 - attack * 120,
        vy: -80 - Math.random() * 260,
        z: 0,
        life: 1.4 + Math.random() * 1.2,
        size: 3 + Math.random() * 5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        spin: Math.random() * Math.PI * 2,
      });
    }
  }

  endMatch() {
    this.phase = 'fulltime';
    this.phaseTime = 0;
    this.sound.whistle(3);
    this.crowdExcitement = 0.7;
  }

  resultText() {
    const { home, away } = this.score;
    if (home > away) return `${TEAMS.home.name} WIN!`;
    if (away > home) return `${TEAMS.away.name} WIN!`;
    return 'IT IS A DRAW!';
  }

  // --- player actions ------------------------------------------------------
  shoot(player, angle) {
    if (this.ball.owner !== player || player.kickCooldown > 0) return false;
    const attack = TEAMS[player.team].attack;
    const goalX = attack > 0 ? PITCH.x + PITCH.width : PITCH.x;
    const distToGoal = Math.abs(goalX - player.x);
    // A rising shot: further out, more lift so the ball reads at speed.
    const lift = distToGoal > 260 ? 320 + Math.random() * 160 : 120 + Math.random() * 120;
    kickBall(this.ball, player.x, player.y, angle, SHOOT_POWER, lift);
    this.ball.lastTouch = player;
    this.stats[player.team].shots += 1;
    player.kickCooldown = 0.45;
    player.facing = angle;
    this.sound.kick(1);
    return true;
  }

  pass(player, angle) {
    if (this.ball.owner !== player || player.kickCooldown > 0) return false;
    const mates = this.teams[player.team];
    const attack = TEAMS[player.team].attack;
    // Best team-mate in the cone ahead of the aim: forward, open, and reachable.
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      if (m === player || m.role === 'GK') continue;
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 30 || d > 620) continue;
      const dot = (dx * Math.cos(angle) + dy * Math.sin(angle)) / d;
      if (dot < 0.35) continue;
      const forward = dx * attack;
      const score = dot * 2 + forward / 300 + (m.role === 'FW' ? 0.4 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return false;
    // Lead the receiver so the pass travels to where they are running.
    const tx = best.x + best.vx * 0.25;
    const ty = best.y + best.vy * 0.25;
    const passAngle = Math.atan2(ty - player.y, tx - player.x);
    kickBall(this.ball, player.x, player.y, passAngle, 520, 0);
    this.ball.lastTouch = player;
    this.stats[player.team].passes += 1;
    player.kickCooldown = 0.35;
    player.facing = passAngle;
    this.sound.pass();
    return true;
  }

  // The controlled player tries to win the ball back from the carrier.
  tryTackle(player) {
    if (player.tackleCooldown > 0) return;
    const carrier = this.ball.owner;
    if (!carrier || carrier.team === player.team) return;
    const d = Math.hypot(carrier.x - player.x, carrier.y - player.y);
    if (d > 46) return;
    player.tackleCooldown = 0.9;
    if (Math.random() < 0.55) {
      // Poke it loose: the ball pops free toward the tackler's goal.
      const attack = TEAMS[player.team].attack;
      const angle = Math.atan2(player.y - carrier.y, player.x - carrier.x) + (Math.random() - 0.5) * 0.8;
      kickBall(this.ball, carrier.x, carrier.y, angle, 260, 60);
      this.ball.lastTouch = player;
      this.sound.kick(0.4);
    }
  }

  // AI defenders also poke the ball loose when they get tight on the carrier.
  aiTackles(dt) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.controlled) return;
    const foes = this.teams[carrier.team === 'home' ? 'away' : 'home'];
    for (const foe of foes) {
      if (foe.controlled || foe.role === 'GK' || foe.tackleCooldown > 0) continue;
      const d = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
      if (d < 34) {
        foe.tackleCooldown = 1.1;
        if (Math.random() < 0.4) {
          const angle = Math.atan2(foe.y - carrier.y, foe.x - carrier.x);
          kickBall(this.ball, carrier.x, carrier.y, angle, 240, 50);
          this.ball.lastTouch = foe;
          this.sound.kick(0.35);
          break;
        }
      }
    }
  }

  // --- per-frame update ----------------------------------------------------
  update(dt, input) {
    this.time += dt;
    if (this.messageTime > 0) this.messageTime -= dt;
    this.shake = Math.max(0, this.shake - dt * 22);
    this.crowdExcitement = Math.max(0.22, this.crowdExcitement - dt * 0.12);
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.spin += dt * 6;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    if (this.phase === 'menu' || this.phase === 'fulltime') return;
    if (this.paused) return;

    this.phaseTime += dt;

    if (this.phase === 'kickoff') {
      if (this.phaseTime >= KICKOFF_PAUSE_SECONDS) {
        this.phase = 'play';
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === 'goal') {
      // The ball rests in the net while the crowd celebrates, then kick-off.
      if (this.phaseTime >= GOAL_CELEBRATION_SECONDS) {
        const conceding = this.lastScorer === 'home' ? 'away' : 'home';
        placeKickoff(this.teams, this.ball, conceding);
        this.setControlled(bestControlledPlayer(this.teams.home, this.ball));
        this.phase = 'kickoff';
        this.phaseTime = 0;
        this.flashMessage('KICK-OFF!');
      }
      return;
    }

    // --- phase 'play' ------------------------------------------------------
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.endMatch();
      return;
    }

    const ball = this.ball;
    if (ball.owner) this.stats.possession[ball.owner.team] += dt;

    // Controlled player: move, sprint (drains stamina), shoot, pass, switch.
    const me = this.controlled;
    if (me) {
      const mv = input.moveVector();
      const sprinting = input.sprinting && me.stamina > 5 && (mv.x !== 0 || mv.y !== 0);
      const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
      me.stamina = clamp(me.stamina + (sprinting ? -26 * dt : 14 * dt), 0, 100);
      me.vx += (mv.x * speed - me.vx) * Math.min(1, dt * 10);
      me.vy += (mv.y * speed - me.vy) * Math.min(1, dt * 10);
      if (mv.x !== 0 || mv.y !== 0) me.facing = Math.atan2(mv.y, mv.x);
      if (input.wasPressed('Tab')) {
        const next = bestControlledPlayer(this.teams.home, ball);
        if (next !== me) this.setControlled(next);
      }
      const aimAngle = this.aimAngle(me, input);
      if (input.wasPressed('Space') || input.consumeClick()) this.shoot(me, aimAngle);
      if (input.wasPressed('KeyX')) this.pass(me, aimAngle);
      if (input.wasPressed('KeyC')) this.tryTackle(me);
    }

    // AI on both teams, then AI carriers decide to shoot or pass.
    updateAI(this.teams, ball, dt, this.time);
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key]) {
        if (p.controlled) continue;
        const shot = aiDecideShot(p, ball);
        if (shot) {
          this.shoot(p, shot.angle);
          continue;
        }
        const mate = aiDecidePass(p, this.teams[key], this.teams[key === 'home' ? 'away' : 'home'], ball);
        if (mate) {
          const angle = Math.atan2(mate.y - p.y, mate.x - p.x);
          this.pass(p, angle);
        }
      }
    }
    this.aiTackles(dt);

    // Integrate every player, keep them on the pitch, and stop overlaps.
    const everyone = [...this.teams.home, ...this.teams.away];
    for (const p of everyone) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.045;
      // Clamp to the pitch (goalkeepers may step into their net).
      const margin = p.role === 'GK' ? 30 : 0;
      p.x = clamp(p.x, PITCH.x - margin, PITCH.x + PITCH.width + margin);
      p.y = clamp(p.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
    }
    separatePlayers(everyone);

    // The ball: dribble with its owner, or roll free and look for a new owner.
    if (ball.owner) {
      dribbleBall(ball.owner, ball, dt);
      // A hard challenge can knock the ball off a dribbling carrier.
    } else {
      const event = stepBall(ball, dt);
      if (event === 'goal-home') this.onGoal('home');
      else if (event === 'goal-away') this.onGoal('away');
      else if (event === 'board') this.sound.bounce();
      else if (event === 'over') this.sound.groan();
      if (this.phase === 'play') this.collectLooseBall();
    }

    // If our team just won the ball, control jumps to the nearest outfielder.
    if (ball.owner && ball.owner.team === 'home' && !ball.owner.controlled) {
      this.setControlled(bestControlledPlayer(this.teams.home, ball));
    }
  }

  // A slow, loose ball near a player is trapped: first come, first served,
  // with the goalkeeper claiming anything that rolls into the box.
  collectLooseBall() {
    const ball = this.ball;
    if (ball.owner) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420 || ball.z > 30) return;
    const everyone = [...this.teams.home, ...this.teams.away];
    let best = null;
    let bestD = Infinity;
    for (const p of everyone) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      const reach = p.role === 'GK' ? 30 : 24;
      if (d < reach && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      ball.owner = best;
      ball.lastTouch = best;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
    }
  }

  // Where the controlled player aims: the mouse when it was used recently,
  // otherwise the way they are facing (or straight at goal when close).
  aimAngle(player, input) {
    const mouseFresh = performance.now() - input.mouse.movedAt < 4000 && input.mouse.inside;
    if (mouseFresh) {
      const dx = input.mouse.x - player.x;
      const dy = input.mouse.y - player.y;
      if (Math.hypot(dx, dy) > 20) return Math.atan2(dy, dx);
    }
    return player.facing;
  }
}

// render.js — everything the eye sees: the stadium, the pitch, the players,
// the ball, the scoreboard and every overlay. One job: draw the match state.
// No rules live here; it only reads the Match and paints it.

import {
  GOAL_DEPTH, GOAL_HALF, PITCH, PITCH_CENTER, PLAYER_RADIUS, TEAMS, VIEW,
} from './config.js';

// Deterministic crowd so every render of the same moment looks the same.
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#e63946', '#2a6fdb', '#ffd166', '#ffffff'];
const crowdDots = [];
{
  const rand = mulberry32(20261207);
  // Stands ring the pitch on all four sides, in four rows.
  for (let row = 0; row < 4; row++) {
    const inset = 14 + row * 13;
    for (let x = 30; x < VIEW.width - 30; x += 11) {
      crowdDots.push({ x, y: inset + (rand() - 0.5) * 4, top: true, color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)], phase: rand() * Math.PI * 2 });
      crowdDots.push({ x, y: VIEW.height - inset + (rand() - 0.5) * 4, top: false, color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)], phase: rand() * Math.PI * 2 });
    }
  }
  for (let row = 0; row < 3; row++) {
    const inset = 22 + row * 13;
    for (let y = PITCH.y + 20; y < PITCH.y + PITCH.height - 20; y += 11) {
      crowdDots.push({ x: inset + (rand() - 0.5) * 4, y, top: false, color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)], phase: rand() * Math.PI * 2 });
      crowdDots.push({ x: VIEW.width - inset + (rand() - 0.5) * 4, y, top: false, color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)], phase: rand() * Math.PI * 2 });
    }
  }
}

function drawCrowd(ctx, match) {
  const jump = match.crowdExcitement;
  const t = match.time;
  for (const dot of crowdDots) {
    const bounce = Math.abs(Math.sin(t * 6 + dot.phase)) * jump * 7;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2a9d4a' : '#238a40';
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 12, PITCH.y, PITCH.width / 12, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER.x, PITCH.y);
  ctx.lineTo(PITCH_CENTER.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER.x, PITCH_CENTER.y, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER.x, PITCH_CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CENTER.y - 190, 150, 380);
    ctx.strokeRect(Math.min(x0, x0 + dir * 60), PITCH_CENTER.y - 110, 60, 220);
    ctx.beginPath();
    ctx.arc(x0 + dir * 105, PITCH_CENTER.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, PITCH_CENTER.y, 70, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI], [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  // side -1: left goal (away defends it), +1: right goal (home defends it).
  const x0 = side < 0 ? PITCH.x : PITCH.x + PITCH.width;
  const top = PITCH_CENTER.y - GOAL_HALF;
  const depth = side < 0 ? -GOAL_DEPTH : GOAL_DEPTH;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(x0, x0 + depth), top, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(x0 + depth, top);
  ctx.lineTo(x0 + depth, top + GOAL_HALF * 2);
  ctx.lineTo(x0, top + GOAL_HALF * 2);
  ctx.stroke();
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + (depth * i) / 4, top);
    ctx.lineTo(x0 + (depth * i) / 4, top + GOAL_HALF * 2);
    ctx.stroke();
  }
  for (let i = 1; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(x0, top + ((GOAL_HALF * 2 * i) / 10));
    ctx.lineTo(x0 + depth, top + ((GOAL_HALF * 2 * i) / 10));
    ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0, top, 5, 0, Math.PI * 2);
  ctx.arc(x0, top + GOAL_HALF * 2, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, player, match) {
  const team = TEAMS[player.team];
  const speed = Math.hypot(player.vx, player.vy);
  const running = speed > 30;
  const legSwing = running ? Math.sin(player.runPhase) * 6 : 0;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled player: bright ring, arrow and YOU tag so the eye finds them.
  if (player.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 20);
    ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 30);
    ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 30);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', player.x, player.y - PLAYER_RADIUS - 34);
  }

  // Legs (two little boots that swing when running).
  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  const px = -fy;
  const py = fx;
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(player.x + px * 6 + fx * legSwing, player.y + py * 6 + fy * legSwing, 4.5, 0, Math.PI * 2);
  ctx.arc(player.x - px * 6 - fx * legSwing, player.y - py * 6 - fy * legSwing, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Kit: coloured body with a trim ring and the shirt number.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(player.x + fx * 3, player.y + fy * 3 - 3, 7, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 1);
  ctx.textBaseline = 'alphabetic';

  // Stamina arc under a tired sprinter.
  if (player.controlled && player.stamina < 55) {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = player.stamina < 25 ? '#ff5252' : '#ffd166';
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  // Shadow stays on the grass and shrinks as the ball rises.
  const h = ball.z;
  const shadowScale = Math.max(0.35, 1 - h / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 10 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - h;
  // The ball itself, with a pentagon so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + ball.x * 0.01;
    ctx.beginPath();
    ctx.moveTo(ball.x + Math.cos(a) * 3.2, by + Math.sin(a) * 3.2);
    ctx.lineTo(ball.x + Math.cos(a) * 8, by + Math.sin(a) * 8);
    ctx.stroke();
  }
}

function drawConfetti(ctx, match) {
  for (const p of match.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  const y = 14;
  const w = 460;
  const h = 56;
  ctx.fillStyle = 'rgba(8, 24, 14, 0.88)';
  roundRect(ctx, cx - w / 2, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - w / 2, y, w, h, 12);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home chip + score.
  ctx.fillStyle = TEAMS.home.color;
  roundRect(ctx, cx - w / 2 + 10, y + 10, 64, 36, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('CRI', cx - w / 2 + 42, y + 29);
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(match.score.home), cx - 78, y + 29);
  // Clock in the middle.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(formatClock(match.clock), cx, y + 22);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillText(match.phase === 'fulltime' ? 'FULL TIME' : 'STRIKER SHOWDOWN', cx, y + 45);
  // Away score + chip.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(match.score.away), cx + 78, y + 29);
  ctx.fillStyle = TEAMS.away.color;
  roundRect(ctx, cx + w / 2 - 74, y + 10, 64, 36, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('AZR', cx + w / 2 - 42, y + 29);
  ctx.textBaseline = 'alphabetic';
}

function drawBottomBar(ctx, match) {
  const me = match.controlled;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8, 24, 14, 0.94)';
  roundRect(ctx, 70, VIEW.height - 46, 560, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  const stamina = me ? Math.round(me.stamina) : 100;
  ctx.fillText(`STAMINA ${stamina}%   ·   SHOTS CRI ${match.stats.home.shots} – ${match.stats.away.shots} AZR   ·   P pause   ·   M mute`, 82, VIEW.height - 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(8, 24, 14, 0.94)';
  roundRect(ctx, VIEW.width - 330, VIEW.height - 46, 260, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText('SPACE shoot · X pass · C tackle', VIEW.width - 82, VIEW.height - 26);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCenterMessage(ctx, big, small) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8, 24, 14, 0.72)';
  roundRect(ctx, VIEW.width / 2 - 330, 300, 660, 130, 16);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(big, VIEW.width / 2, 348);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px "Segoe UI", Arial, sans-serif';
  ctx.fillText(small, VIEW.width / 2, 396);
  ctx.textBaseline = 'alphabetic';
}

function drawGoalBanner(ctx, match) {
  const pop = 1 + Math.sin(Math.min(1, match.phaseTime * 4) * Math.PI) * 0.06;
  ctx.save();
  ctx.translate(VIEW.width / 2, 330);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8, 24, 14, 0.78)';
  roundRect(ctx, -360, -70, 720, 140, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  roundRect(ctx, -360, -70, 720, 140, 18);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${match.goalBanner.replace('GOAL! ', '')}  ·  ${match.score.home} – ${match.score.away}`, 0, 34);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawMenu(ctx, match) {
  ctx.fillStyle = 'rgba(6, 20, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 76px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('STRIKER SHOWDOWN', VIEW.width / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Crimson Strikers  vs  Azure Rovers  ·  3-minute match', VIEW.width / 2, 268);
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText('Dribble past the Rovers, pass your mates into space, and rifle rising shots past their keeper.', VIEW.width / 2, 302);
  ctx.fillText('Sprint with SHIFT — but watch your stamina. First to the final whistle wins.', VIEW.width / 2, 330);

  // Controls card.
  ctx.fillStyle = 'rgba(8, 24, 14, 0.85)';
  roundRect(ctx, VIEW.width / 2 - 330, 370, 660, 150, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW.width / 2 - 330, 370, 660, 150, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
  ctx.fillText('HOW TO PLAY', VIEW.width / 2, 398);
  ctx.font = '17px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e8f5ec';
  ctx.fillText('WASD / Arrows — move    ·    Mouse — aim    ·    Click or SPACE — shoot', VIEW.width / 2, 432);
  ctx.fillText('X — pass to a mate    ·    C — tackle    ·    SHIFT — sprint    ·    TAB — switch player', VIEW.width / 2, 462);
  ctx.fillText('P — pause    ·    M — mute    ·    R — restart after full time', VIEW.width / 2, 492);

  // Start button.
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, VIEW.width / 2 - 140, 556, 280, 64, 32);
  ctx.fill();
  ctx.fillStyle = '#1b1b1b';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText('KICK OFF  ▶', VIEW.width / 2, 588);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('or press ENTER', VIEW.width / 2, 652);
  ctx.textBaseline = 'alphabetic';
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6, 20, 12, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', VIEW.width / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${match.score.home}  –  ${match.score.away} ${TEAMS.away.short}`, VIEW.width / 2, 292);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(match.resultText(), VIEW.width / 2, 348);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  const totalPoss = Math.max(1, match.stats.possession.home + match.stats.possession.away);
  const homePoss = Math.round((match.stats.possession.home / totalPoss) * 100);
  ctx.fillText(
    `Shots ${match.stats.home.shots} – ${match.stats.away.shots}   ·   Passes ${match.stats.home.passes} – ${match.stats.away.passes}   ·   Possession ${homePoss}% – ${100 - homePoss}%`,
    VIEW.width / 2, 396,
  );
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, VIEW.width / 2 - 150, 440, 300, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#1b1b1b';
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PLAY AGAIN  ↻', VIEW.width / 2, 472);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('or press R', VIEW.width / 2, 536);
  ctx.textBaseline = 'alphabetic';
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6, 20, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCenterMessage(ctx, 'PAUSED', 'Press P to resume');
}

// The one entry point: paint the whole frame.
export function drawGame(ctx, match) {
  ctx.save();
  if (match.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  // Stadium bowl.
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  drawCrowd(ctx, match);
  // Advertising boards between the crowd and the pitch.
  ctx.fillStyle = '#123524';
  ctx.fillRect(PITCH.x - 34, PITCH.y - 34, PITCH.width + 68, PITCH.height + 68);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★  STRIKER SHOWDOWN  ★  MAKE.FUN SOCCER  ★', VIEW.width / 2, PITCH.y - 14);
  ctx.fillText('★  CRIMSON STRIKERS  ★  AZURE ROVERS  ★', VIEW.width / 2, PITCH.y + PITCH.height + 22);

  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);

  // Players, sorted so lower ones draw on top; the ball draws above them all.
  const everyone = [...match.teams.home, ...match.teams.away].sort((a, b) => a.y - b.y);
  for (const p of everyone) drawPlayer(ctx, p, match);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);

  drawScoreboard(ctx, match);
  drawBottomBar(ctx, match);

  if (match.phase === 'goal') drawGoalBanner(ctx, match);
  if (match.phase === 'kickoff' && match.messageTime > 0) {
    drawCenterMessage(ctx, match.message, match.phase === 'kickoff' ? 'First to the final whistle wins' : '');
  } else if (match.phase === 'play' && match.messageTime > 0) {
    drawCenterMessage(ctx, match.message, '');
  }
  if (match.paused) drawPause(ctx);
  if (match.phase === 'menu') drawMenu(ctx, match);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
  ctx.restore();
}

// Button hit-boxes the main loop uses for clicks (menu start, play again).
export const START_BUTTON = { x: VIEW.width / 2 - 140, y: 556, w: 280, h: 64 };
export const AGAIN_BUTTON = { x: VIEW.width / 2 - 150, y: 440, w: 300, h: 62 };

export function pointInButton(x, y, button) {
  return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}

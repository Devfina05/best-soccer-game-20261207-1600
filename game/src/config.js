// config.js — every number that defines Striker Showdown: pitch, teams, timing.
// One job: constants. No logic lives here, so tuning the game means editing this file.

export const VIEW = { width: 1280, height: 800 };

export const PITCH = { x: 70, y: 100, width: 1140, height: 600 };
export const PITCH_CENTER = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
export const GOAL_HALF = 95; // half the height of a goal mouth, in pixels
export const GOAL_DEPTH = 30; // how deep the net sticks out past the goal line
export const CROSSBAR_HEIGHT = 46; // a ball higher than this flies over the bar

export const MATCH_SECONDS = 180; // a full match lasts 3 real minutes
export const GOAL_CELEBRATION_SECONDS = 2.8;
export const KICKOFF_PAUSE_SECONDS = 1.2;

export const PLAYER_RADIUS = 16;
export const BALL_RADIUS = 9;
export const WALK_SPEED = 200; // px per second
export const SPRINT_SPEED = 285;
export const AI_SPEED = 205;
export const GK_SPEED = 235;

export const SHOOT_POWER = 880;
export const PASS_POWER = 520;
export const DRIBBLE_OFFSET = 24; // ball sits this far ahead of its owner

// The two clubs. Home attacks to the right, away attacks to the left.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Crimson Strikers',
    short: 'CRI',
    color: '#e63946',
    dark: '#8f1d27',
    trim: '#ffd166',
    attack: 1, // +1 means attacking the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Azure Rovers',
    short: 'AZR',
    color: '#2a6fdb',
    dark: '#17457f',
    trim: '#8ecae6',
    attack: -1,
  },
};

// Formation slots as fractions of the pitch, from the defending goal.
// Away mirrors them (x becomes 1 - x). GK, two defenders, a midfielder, a forward.
export const FORMATION = [
  { role: 'GK', fx: 0.05, fy: 0.5 },
  { role: 'DF', fx: 0.3, fy: 0.26 },
  { role: 'DF', fx: 0.3, fy: 0.74 },
  { role: 'MF', fx: 0.52, fy: 0.5 },
  { role: 'FW', fx: 0.74, fy: 0.5 },
];

export const PLAYER_NAMES = {
  home: ['Rex', 'Milo', 'Juno', 'Kiko', 'Ash'],
  away: ['Finn', 'Noor', 'Theo', 'Ivy', 'Leo'],
};

// Ember Derby: every number that shapes the pitch, the teams and the match.
// One place for tuning so the game logic never hard-codes a dimension.
export const PITCH = { width: 960, height: 600, margin: 40 };
export const VIEW = { width: 1040, height: 700 };
export const GOAL = { mouth: 150, depth: 26, post: 7 };
export const MATCH_SECONDS = 120;
export const BALL = { radius: 9, friction: 0.985, bounce: 0.62, maxSpeed: 1100 };
export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 265,
  sprintMult: 1.45,
  staminaDrain: 26,
  staminaRegen: 13,
  kickPower: 620,
  passSpeed: 470,
};
export const TEAMS = [
  {
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#ff7a1a',
    trim: '#fff3e0',
    dark: '#b34d00',
    attack: 1, // attacks the right-hand goal
    scorers: ['R. Alden', 'M. Sorrel', 'K. Bram', 'T. Wren'],
  },
  {
    name: 'Harbor Gulls',
    short: 'GUL',
    kit: '#12b5a5',
    trim: '#e6fffa',
    dark: '#0a6e63',
    attack: -1, // attacks the left-hand goal
    scorers: ['J. Marlin', 'S. Kestrel', 'D. Ferry', 'L. Cobb'],
  },
];
// Formation slots as fractions of the pitch, from each team's own goal.
export const FORMATION = [
  { role: 'GK', x: 0.06, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.24 },
  { role: 'DF', x: 0.24, y: 0.76 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.64, y: 0.5 },
];
export const NUMBERS = [1, 4, 5, 8, 9];

// Ember Derby's match state machine: menu, kickoff, play, goal celebration,
// full time. Owns the players, the ball, the clock, the score and the stats,
// and stages the deterministic scenes the screenshots are taken from.
import { FORMATION, MATCH_SECONDS, NUMBERS, PITCH, PLAYER, TEAMS } from './config.js';
import { bestPassTarget, decidePlayer, tackleCheck } from './ai.js';
import { SoundKit } from './audio.js';
import { crossedGoalLine, goalCenterX, movePlayer, nearestPlayer, pitchBottom, pitchLeft, pitchRight, pitchTop, stepBall, tryPickup } from './physics.js';
import { clamp, dist, mulberry32, range } from './random.js';
import { makeCrowd } from './render.js';

const DT = 1 / 60;

export class Game {
  constructor(seed = 7) {
    this.seed = seed;
    this.random = mulberry32(seed);
    this.sounds = new SoundKit();
    this.crowd = makeCrowd(this.random);
    this.confetti = [];
    this.puffs = [];
    this.resetMatch();
  }

  resetMatch() {
    this.random = mulberry32(this.seed);
    this.players = [];
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < 5; i++) {
        const slot = FORMATION[i];
        const homeX = pitchLeft + slot.x * PITCH.width;
        const homeY = pitchTop + slot.y * PITCH.height;
        this.players.push({
          team: t,
          index: i,
          role: slot.role,
          number: NUMBERS[i],
          x: t === 0 ? homeX : pitchRight - (homeX - pitchLeft),
          y: homeY,
          vx: 0,
          vy: 0,
          facing: t === 0 ? 0 : Math.PI,
          pace: slot.role === 'GK' ? 0.92 : slot.role === 'FW' ? 1.04 : 0.97 + this.random() * 0.05,
          stamina: 100,
          pressTime: 0,
          teamAttack: TEAMS[t].attack,
        });
      }
    }
    this.ball = { x: pitchLeft + PITCH.width / 2, y: pitchTop + PITCH.height / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null };
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.time = 0;
    this.phase = 'menu';
    this.activePlayer = this.players[4];
    this.charging = 0;
    this.prevSpace = false;
    this.bannerTime = 0;
    this.lastScorer = '';
    this.lastShooter = null;
    this.scorerList = [];
    this.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
    this.excitement = 0;
    this.confetti = [];
    this.puffs = [];
    this.demo = false;
    this.clickTarget = null;
    this.clickTargetTime = 0;
  }

  kickoff(team) {
    for (const p of this.players) {
      const slot = FORMATION[p.index];
      const homeX = pitchLeft + slot.x * PITCH.width;
      const homeY = pitchTop + slot.y * PITCH.height;
      p.x = p.team === 0 ? homeX : pitchRight - (homeX - pitchLeft);
      p.y = homeY;
      p.vx = 0;
      p.vy = 0;
      p.stamina = Math.min(100, p.stamina + 25);
      p.pressTime = 0;
    }
    const fw = this.players.find((p) => p.team === team && p.role === 'FW');
    fw.x = pitchLeft + PITCH.width / 2 - 14 * TEAMS[team].attack;
    fw.y = pitchTop + PITCH.height / 2;
    fw.facing = team === 0 ? 0 : Math.PI;
    this.ball.x = pitchLeft + PITCH.width / 2;
    this.ball.y = pitchTop + PITCH.height / 2;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = fw;
    this.charging = 0;
    this.clickTarget = null;
    this.phase = 'play';
  }

  startMatch() {
    this.resetMatch();
    this.kickoff(0);
    this.sounds.unlock();
    this.sounds.whistle(1);
  }

  shoot(p, power) {
    const gx = goalCenterX(p.teamAttack);
    const gy = pitchTop + PITCH.height / 2;
    const dx0 = gx - p.x;
    const dy0 = gy - p.y;
    const d0 = Math.hypot(dx0, dy0);
    // Aim error grows with distance: long shots miss more, close ones test the keeper.
    const spread = 14 + d0 * 0.1;
    const aimY = gy + clamp((p.vy / 220) * 55, -55, 55) + range(this.random, -spread, spread);
    const dx = gx - p.x;
    const dy = aimY - p.y;
    const d = Math.hypot(dx, dy);
    const speed = 540 + power * 480;
    this.ball.owner = null;
    this.ball.vx = (dx / d) * speed;
    this.ball.vy = (dy / d) * speed;
    this.ball.vz = 120 + power * 300;
    this.ball.x = p.x + (dx / d) * 22;
    this.ball.y = p.y + (dy / d) * 22;
    this.lastShooter = p;
    this.stats.shots[p.team]++;
    this.sounds.kick(0.4 + power * 0.6);
    this.puffs.push({ x: p.x, y: p.y, life: 0.35, max: 0.35 });
    if (p.stamina > 8) p.stamina -= 6;
  }

  pass(p, tx, ty) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 12) return;
    this.ball.owner = null;
    this.ball.vx = (dx / d) * PLAYER.passSpeed;
    this.ball.vy = (dy / d) * PLAYER.passSpeed;
    this.ball.vz = 0;
    this.ball.x = p.x + (dx / d) * 22;
    this.ball.y = p.y + (dy / d) * 22;
    this.stats.passes[p.team]++;
    this.sounds.kick(0.35);
  }

  passToMate(p) {
    const mates = this.players.filter((q) => q.team === p.team);
    const target = bestPassTarget(p, mates);
    if (!target) return;
    this.pass(p, target.x + target.vx * 0.22, target.y + target.vy * 0.22);
  }

  updateActivePlayer() {
    const ball = this.ball;
    if (ball.owner && ball.owner.team === 0) {
      this.activePlayer = ball.owner;
      return;
    }
    const candidates = this.players.filter((p) => p.team === 0 && p.role !== 'GK');
    this.activePlayer = nearestPlayer(candidates, ball.x, ball.y);
  }

  goal(side) {
    const scoring = side === 'left' ? 1 : 0; // left goal is attacked by team 1
    this.score[scoring]++;
    const team = TEAMS[scoring];
    this.lastScorer = team.scorers[(this.score[scoring] - 1) % team.scorers.length] || team.scorers[0];
    this.scorerList.push(`${this.lastScorer} ${Math.max(1, Math.round(MATCH_SECONDS - this.clock))}'`);
    this.phase = 'goal';
    this.bannerTime = 0;
    this.excitement = 1;
    this.charging = 0;
    this.spawnConfetti(side);
    this.sounds.cheer();
    this.sounds.whistle(1);
  }

  spawnConfetti(side) {
    const gx = side === 'left' ? pitchLeft : pitchRight;
    const colors = ['#ffd43b', '#ff8787', '#74c0fc', '#69db7c', '#ffffff', '#ffa94d'];
    for (let i = 0; i < 170; i++) {
      this.confetti.push({
        x: gx + range(this.random, -30, 30),
        y: pitchTop + PITCH.height / 2 + range(this.random, -80, 80),
        vx: range(this.random, -140, 140) + (side === 'left' ? 120 : -120),
        vy: range(this.random, -260, -40),
        rot: range(this.random, 0, 6.28),
        vr: range(this.random, -6, 6),
        color: colors[i % colors.length],
        life: range(this.random, 1.4, 2.6),
      });
    }
  }

  update(dt, input) {
    this.time += dt;
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 420 * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < pitchBottom + 60);
    for (const pf of this.puffs) pf.life -= dt;
    this.puffs = this.puffs.filter((pf) => pf.life > 0);
    this.excitement = Math.max(0, this.excitement - dt * 0.22);

    if (this.phase === 'menu') {
      if (input.wasPressed('enter', ' ') || input.mouse.clicked) this.startMatch();
      return;
    }
    if (this.phase === 'fulltime') {
      if (input.wasPressed('r', 'enter', ' ')) this.startMatch();
      return;
    }
    if (this.phase === 'goal') {
      this.bannerTime += dt;
      if (this.bannerTime > 2.4) {
        const conceded = this.score[0] > this.score[1] ? 1 : 0;
        this.kickoff(this.score[0] === this.score[1] ? 0 : conceded);
      }
      return;
    }
    if (this.phase === 'paused') {
      if (input.wasPressed('p', 'escape')) this.phase = 'play';
      return;
    }
    if (this.phase !== 'play') return;

    // Global keys.
    if (input.wasPressed('p', 'escape')) {
      this.phase = 'paused';
      return;
    }
    if (input.wasPressed('r')) {
      this.startMatch();
      return;
    }
    if (input.wasPressed('m')) this.sounds.toggleMute();

    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.phase = 'fulltime';
      this.sounds.whistle(3);
      return;
    }

    this.updateActivePlayer();
    const me = this.activePlayer;
    const space = input.held(' ');
    const move = input.moveVector();
    const sprinting = input.held('shift') && me.stamina > 1 && (move.x !== 0 || move.y !== 0);

    // Click: pass toward the spot when in possession, else run there.
    if (input.mouse.clicked && input.mouseView) {
      const { x, y } = input.mouseView;
      if (this.ball.owner === me) {
        this.pass(me, clamp(x, pitchLeft, pitchRight), clamp(y, pitchTop, pitchBottom));
      } else {
        this.clickTarget = { x: clamp(x, pitchLeft, pitchRight), y: clamp(y, pitchTop, pitchBottom) };
        this.clickTargetTime = 1.2;
      }
    }

    // Charging a shot: hold SPACE, release to shoot.
    if (this.ball.owner === me) {
      if (space) {
        this.charging = Math.min(1, this.charging + dt / 0.7);
        if (move.x !== 0 || move.y !== 0) me.facing = Math.atan2(move.y, move.x);
      } else if (this.prevSpace && this.charging > 0.08) {
        this.shoot(me, this.charging);
        this.charging = 0;
      } else {
        this.charging = 0;
      }
      if (input.wasPressed('x')) this.passToMate(me);
    }
    this.prevSpace = space;

    // Drive every player: the user drives the active one, AI drives the rest.
    for (const p of this.players) {
      let target;
      let sprint = false;
      let action = null;
      if (p === me && !this.demo) {
        if (this.clickTarget && this.clickTargetTime > 0) {
          target = this.clickTarget;
          this.clickTargetTime -= dt;
          if (dist(p.x, p.y, target.x, target.y) < 18) this.clickTarget = null;
        } else {
          target = { x: p.x + move.x * 60, y: p.y + move.y * 60 };
        }
        sprint = sprinting;
      } else {
        const d = decidePlayer(p, this, dt);
        target = { x: d.tx, y: d.ty };
        sprint = d.sprint;
        action = d.action;
      }
      if (action === 'shoot') this.shoot(p, 0.55 + this.random() * 0.35);
      else if (action === 'pass') this.passToMate(p);
      const speed = movePlayer(p, target.x, target.y, dt, sprint);
      if (sprint && speed > 200) {
        if (p.stamina > 0) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
        if (this.random() < dt * 6) this.puffs.push({ x: p.x, y: p.y + 10, life: 0.3, max: 0.3 });
      } else {
        p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
      }
    }

    stepBall(this.ball, dt);
    tryPickup(this.ball, this.players);
    tackleCheck(this, dt);
    const side = crossedGoalLine(this.ball);
    if (side) this.goal(side);
  }

  // Advance the match with no user input (AI drives both teams): used to
  // stage the play screenshot so the frame shows a real mid-match moment.
  simulate(seconds) {
    this.demo = true;
    const idle = { held: () => false, wasPressed: () => false, moveVector: () => ({ x: 0, y: 0 }), mouse: {} };
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) this.update(DT, idle);
    this.demo = false;
  }

  // Deterministic scene setups for the screenshots (real renders of this code).
  stageShot(kind) {
    if (kind === 'menu') {
      this.resetMatch();
      this.phase = 'menu';
      return;
    }
    if (kind === 'fulltime') {
      this.resetMatch();
      this.score = [2, 1];
      this.clock = 0;
      this.scorerList = ["R. Alden 23'", "M. Sorrel 61'", "J. Marlin 74'"];
      this.stats = { shots: [11, 8], passes: [64, 57], tackles: [9, 12] };
      this.phase = 'fulltime';
      return;
    }
    if (kind === 'goal') {
      this.resetMatch();
      this.score = [2, 1];
      this.clock = 41.6;
      this.scorerList = ["R. Alden 23'", "M. Sorrel 61'"];
      this.stats = { shots: [9, 7], passes: [52, 48], tackles: [7, 10] };
      this.lastScorer = 'M. Sorrel';
      this.ball.x = pitchRight - 8;
      this.ball.y = pitchTop + PITCH.height / 2 + 12;
      this.ball.z = 0;
      this.ball.owner = null;
      this.phase = 'goal';
      this.bannerTime = 0.9;
      this.excitement = 1;
      this.spawnConfetti('right');
      return;
    }
    // play: 1-0 up, ball with the Foxes midfielder, then let the AI run
    // three seconds so the frame catches a real attack building.
    this.resetMatch();
    this.score = [1, 0];
    this.clock = 67.4;
    this.scorerList = ["R. Alden 23'"];
    this.kickoff(0);
    this.ball.owner = this.players[3];
    this.ball.owner.x = pitchLeft + PITCH.width * 0.58;
    this.ball.owner.y = pitchTop + PITCH.height * 0.42;
    this.simulate(3);
    if (this.phase !== 'play') this.kickoff(0);
  }
}

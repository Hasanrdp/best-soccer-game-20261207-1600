// Ball and player physics: friction, wall bounces, goal-mouth openings,
// dribbling (the ball sticks to its owner's feet) and tackles.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, dist } from './random.js';

export const pitchLeft = PITCH.margin;
export const pitchTop = PITCH.margin;
export const pitchRight = PITCH.margin + PITCH.width;
export const pitchBottom = PITCH.margin + PITCH.height;
export const goalTop = pitchTop + (PITCH.height - GOAL.mouth) / 2;
export const goalBottom = pitchTop + (PITCH.height + GOAL.mouth) / 2;

export function goalCenterX(teamAttack) {
  return teamAttack === 1 ? pitchRight : pitchLeft;
}

export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribble: the ball rides a step ahead of its owner's feet.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * 20;
    ball.y = o.y + Math.sin(o.facing) * 20;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 1400 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const f = Math.pow(BALL.friction, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Top and bottom walls always bounce.
  if (ball.y < pitchTop + BALL.radius) {
    ball.y = pitchTop + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  }
  if (ball.y > pitchBottom - BALL.radius) {
    ball.y = pitchBottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }
  // End walls bounce except through a goal mouth (handled by goal check).
  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  if (!inMouth) {
    if (ball.x < pitchLeft + BALL.radius) {
      ball.x = pitchLeft + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    }
    if (ball.x > pitchRight - BALL.radius) {
      ball.x = pitchRight - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
  }
}

// Returns 'left' | 'right' when the ball has fully crossed a goal line
// inside the mouth, else null. The caller awards the goal.
export function crossedGoalLine(ball) {
  if (ball.y <= goalTop || ball.y >= goalBottom) return null;
  if (ball.x < pitchLeft - GOAL.depth) return 'left';
  if (ball.x > pitchRight + GOAL.depth) return 'right';
  return null;
}

export function movePlayer(p, tx, ty, dt, sprinting) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const max = PLAYER.maxSpeed * (sprinting ? PLAYER.sprintMult : 1) * p.pace;
  if (d > 2) {
    p.vx += (dx / d) * PLAYER.accel * dt;
    p.vy += (dy / d) * PLAYER.accel * dt;
    p.facing = Math.atan2(dy, dx);
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > max) {
    p.vx = (p.vx / speed) * max;
    p.vy = (p.vy / speed) * max;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Players stay on the pitch (goalkeepers may step into their goal mouth).
  const pad = PLAYER.radius;
  const behind = p.role === 'GK' ? GOAL.depth : 0;
  p.x = clamp(p.x, pitchLeft - behind + pad * 0.4, pitchRight + behind - pad * 0.4);
  p.y = clamp(p.y, pitchTop + pad, pitchBottom - pad);
  const drag = Math.pow(0.0018, dt);
  p.vx *= drag;
  p.vy *= drag;
  return speed;
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// A loose ball is picked up by the first player close enough and low enough.
// A fast ball (a full-power shot) can only be stopped by the goalkeeper,
// and only if it is right on him: outfielders cannot trap it.
export function tryPickup(ball, players) {
  if (ball.owner || ball.z > 26) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  const reach = speed > 500 ? 20 : PLAYER.radius + BALL.radius + 3;
  for (const p of players) {
    if (speed > 500 && p.role !== 'GK') continue;
    if (speed > 500 && ball.z > 18) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < reach) {
      ball.owner = p;
      return p;
    }
  }
  return null;
}

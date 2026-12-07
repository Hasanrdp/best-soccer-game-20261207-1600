// Team brains: formation slots that slide with the ball, pressing, tackling,
// goalkeeper positioning and dives, and what a ball carrier does with it.
// The user-controlled player is skipped here; everyone else runs this.
import { FORMATION, PITCH, PLAYER } from './config.js';
import { goalBottom, goalCenterX, goalTop, pitchBottom, pitchLeft, pitchRight, pitchTop } from './physics.js';
import { angleTo, clamp, dist, range } from './random.js';

// Where a player stands when the ball is elsewhere: their formation slot,
// shifted toward the ball and toward their own half when defending.
export function formationSpot(p, ball, teamAttack) {
  const slot = FORMATION[p.index];
  const homeX = pitchLeft + slot.x * PITCH.width;
  const homeY = pitchTop + slot.y * PITCH.height;
  const fx = teamAttack === 1 ? homeX : pitchRight - (homeX - pitchLeft);
  const fy = homeY;
  const shift = p.role === 'FW' ? 0.34 : p.role === 'MF' ? 0.26 : 0.16;
  const bx = clamp(ball.x, pitchLeft, pitchRight);
  const by = clamp(ball.y, pitchTop, pitchBottom);
  return { x: fx + (bx - fx) * shift, y: fy + (by - fy) * shift };
}

function goalkeeperSpot(p, ball, teamAttack) {
  const lineX = teamAttack === 1 ? pitchLeft + 26 : pitchRight - 26;
  const centerY = pitchTop + PITCH.height / 2;
  // Shuffle across the mouth with the ball, never caught outside the posts.
  const y = clamp(centerY + (ball.y - centerY) * 0.55, goalTop + 25, goalBottom - 25);
  const x = lineX + (teamAttack === 1 ? 1 : -1) * clamp(Math.abs(ball.x - lineX) * 0.06, 0, 26);
  return { x, y };
}

// A shot is on when the carrier is close to the goal they attack, roughly
// in front of it, and not too tightly marked.
function shouldShoot(p, ball, opponents, random) {
  const gx = goalCenterX(p.teamAttack);
  const gy = pitchTop + PITCH.height / 2;
  const d = dist(p.x, p.y, gx, gy);
  if (d > 280) return false;
  const nearest = opponents.reduce((m, o) => Math.min(m, dist(o.x, o.y, p.x, p.y)), Infinity);
  if (nearest < 45 && d > 170) return false;
  return random() < clamp(0.6 - d / 400, 0.1, 0.35);
}

function bestPassTarget(carrier, mates) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === carrier) continue;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 60 || d > 520) continue;
    // Prefer mates ahead, toward the goal the team attacks.
    const ahead = (m.x - carrier.x) * carrier.teamAttack;
    const score = ahead * 1.4 - Math.abs(m.y - carrier.y) * 0.4 - d * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// Decide one AI player's move target and action for this frame.
// Returns { tx, ty, sprint, action } where action is 'shoot' | 'pass' | null.
export function decidePlayer(p, game, dt) {
  const { ball, random } = game;
  const mates = game.players.filter((q) => q.team === p.team);
  const opponents = game.players.filter((q) => q.team !== p.team);
  const myBall = ball.owner && ball.owner.team === p.team;
  const iHaveIt = ball.owner === p;

  if (p.role === 'GK') {
    if (iHaveIt) {
      return { tx: p.x + p.teamAttack * 60, ty: pitchTop + PITCH.height / 2, sprint: false, action: 'pass' };
    }
    // Dive: a fast ball heading at our goal pulls the keeper across to
    // where it will cross the line, not where it is now.
    if (!ball.owner && Math.hypot(ball.vx, ball.vy) > 320) {
      const goalX = p.teamAttack === 1 ? pitchLeft : pitchRight;
      const headingAtUs = p.teamAttack === 1 ? ball.vx < -150 : ball.vx > 150;
      const nearGoal = p.teamAttack === 1 ? ball.x < pitchLeft + 380 : ball.x > pitchRight - 380;
      if (headingAtUs && nearGoal) {
        const t = (goalX - ball.x) / ball.vx;
        const predY = clamp(ball.y + ball.vy * t, pitchTop + 60, pitchBottom - 60);
        return { tx: goalX + (p.teamAttack === 1 ? 14 : -14), ty: predY, sprint: true, action: null };
      }
    }
    const spot = goalkeeperSpot(p, ball, p.teamAttack);
    return { tx: spot.x, ty: spot.y, sprint: false, action: null };
  }

  if (iHaveIt) {
    // A carrier reconsiders shoot/pass at most about once a second, so the
    // ball is dribbled and built up instead of pinged around every frame.
    if (game.time < (p.nextDecide || 0)) {
      const gx = goalCenterX(p.teamAttack);
      const gy = pitchTop + PITCH.height / 2;
      const weave = Math.sin(game.time * 2.2 + p.index * 1.7) * 46;
      return { tx: p.x + p.teamAttack * 240, ty: clamp(gy + weave, pitchTop + 50, pitchBottom - 50), sprint: false, action: null };
    }
    p.nextDecide = game.time + 0.5 + random() * 0.6;
    const gx = goalCenterX(p.teamAttack);
    const gy = pitchTop + PITCH.height / 2;
    if (shouldShoot(p, ball, opponents, random)) return { tx: gx, ty: gy, sprint: false, action: 'shoot' };
    const nearest = opponents.reduce((m, o) => Math.min(m, dist(o.x, o.y, p.x, p.y)), Infinity);
    if (nearest < 52 && random() < 0.5) return { tx: gx, ty: gy, sprint: false, action: 'pass' };
    // Dribble upfield with a little weave so the run reads on screen.
    const weave = Math.sin(game.time * 2.2 + p.index * 1.7) * 46;
    return { tx: p.x + p.teamAttack * 240, ty: clamp(gy + weave, pitchTop + 50, pitchBottom - 50), sprint: nearest < 90, action: null };
  }

  if (myBall) {
    // Support run: push upfield into space ahead of the carrier.
    const carrier = ball.owner;
    const spot = formationSpot(p, ball, p.teamAttack);
    const push = carrier.teamAttack * 90;
    return { tx: clamp(spot.x + push, pitchLeft + 30, pitchRight - 30), ty: spot.y, sprint: false, action: null };
  }

  if (!ball.owner) {
    // Loose ball: the closest outfielder chases, the rest hold shape.
    const closest = mates.filter((m) => m.role !== 'GK')
      .reduce((best, m) => (dist(m.x, m.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? m : best));
    if (closest === p) return { tx: ball.x, ty: ball.y, sprint: true, action: null };
    const spot = formationSpot(p, ball, p.teamAttack);
    return { tx: spot.x, ty: spot.y, sprint: false, action: null };
  }

  // Defending: the two nearest press the carrier, the rest stay goal-side.
  const carrier = ball.owner;
  const ranked = [...mates].filter((m) => m.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
  if (ranked[0] === p || ranked[1] === p) {
    const press = ranked[0] === p ? 0 : 26;
    return { tx: carrier.x - carrier.teamAttack * press, ty: carrier.y, sprint: true, action: null };
  }
  const spot = formationSpot(p, ball, p.teamAttack);
  const goalSide = spot.x - p.teamAttack * 40;
  return { tx: clamp(goalSide, pitchLeft + 20, pitchRight - 20), ty: spot.y, sprint: false, action: null };
}

// A defender shoulder-to-shoulder with the carrier for a beat wins the ball.
export function tackleCheck(game, dt) {
  const { ball } = game;
  if (!ball.owner) return;
  const carrier = ball.owner;
  for (const o of game.players) {
    if (o.team === carrier.team) continue;
    if (dist(o.x, o.y, carrier.x, carrier.y) < PLAYER.radius * 2 + 2) {
      // Sustained pressure wins the ball; it eases off when the marker drops away.
      o.pressTime = (o.pressTime || 0) + dt;
      if (o.pressTime > 0.35) {
        o.pressTime = 0;
        const dir = angleTo(carrier.x, carrier.y, o.x, o.y) + range(game.random, -0.5, 0.5);
        ball.owner = null;
        ball.x = carrier.x + Math.cos(dir) * 26;
        ball.y = carrier.y + Math.sin(dir) * 26;
        ball.vx = Math.cos(dir) * 260;
        ball.vy = Math.sin(dir) * 260;
        ball.vz = 0;
        game.stats.tackles[o.team]++;
        game.sounds.kick(0.4);
        game.puffs.push({ x: ball.x, y: ball.y, life: 0.4, max: 0.4 });
        return;
      }
    } else {
      o.pressTime = Math.max(0, (o.pressTime || 0) - dt * 2);
    }
  }
}

export { bestPassTarget };

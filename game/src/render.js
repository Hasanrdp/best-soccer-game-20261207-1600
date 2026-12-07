// Everything the eye sees: floodlit stands and crowd, the striped pitch and
// its markings, both goals, the players and the ball, then the scoreboard,
// banners and screens. Draws in the 1040x700 logical view; main.js scales it.
import { GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { goalBottom, goalTop, pitchBottom, pitchLeft, pitchRight, pitchTop } from './physics.js';
import { clamp } from './random.js';

const STRIPES = ['#2f9e44', '#2b8f3e'];

export function makeCrowd(random) {
  const dots = [];
  const colors = ['#f8f9fa', '#ffd43b', '#ff8787', '#74c0fc', '#b197fc', '#63e6be', '#ffa94d'];
  for (let y = 6; y < VIEW.height; y += 13) {
    for (let x = 6; x < VIEW.width; x += 11) {
      if (x > pitchLeft - 34 && x < pitchRight + 34 && y > pitchTop - 34 && y < pitchBottom + 34) continue;
      if (random() < 0.24) continue;
      dots.push({ x: x + random() * 5, y: y + random() * 4, c: colors[Math.floor(random() * colors.length)], ph: random() * 6.28 });
    }
  }
  return dots;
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

function drawStands(ctx, game) {
  ctx.fillStyle = '#101a33';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow in the four corners.
  const glow = ctx.createRadialGradient(40, 40, 4, 40, 40, 260);
  glow.addColorStop(0, 'rgba(255,244,200,0.20)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 320);
  const glow2 = ctx.createRadialGradient(VIEW.width - 40, 40, 4, VIEW.width - 40, 40, 260);
  glow2.addColorStop(0, 'rgba(255,244,200,0.20)');
  glow2.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(VIEW.width - 320, 0, 320, 320);
  // Crowd dots, bouncing when the crowd is excited.
  for (const d of game.crowd) {
    const bounce = game.excitement * Math.abs(Math.sin(game.time * 9 + d.ph)) * 5;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - bounce, 4, 4);
  }
  // Hoardings around the pitch; the top line splits left/right of the scoreboard.
  ctx.fillStyle = '#1b2b52';
  ctx.fillRect(pitchLeft - 26, pitchTop - 26, PITCH.width + 52, 14);
  ctx.fillRect(pitchLeft - 26, pitchBottom + 12, PITCH.width + 52, 14);
  ctx.fillStyle = '#e9ecef';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR LIGHTS CUP', 10, pitchTop - 14);
  ctx.textAlign = 'right';
  ctx.fillText('EMBER DERBY', VIEW.width - 10, pitchTop - 14);
  ctx.textAlign = 'center';
  ctx.fillText('EMBER FOXES  •  HARBOR GULLS', VIEW.width / 2, pitchBottom + 23);
}

function drawPitch(ctx) {
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(pitchLeft + (i * PITCH.width) / 12, pitchTop, PITCH.width / 12 + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(pitchLeft, pitchTop, PITCH.width, PITCH.height);
  // Halfway line, centre circle and spot.
  ctx.beginPath();
  ctx.moveTo(pitchLeft + PITCH.width / 2, pitchTop);
  ctx.lineTo(pitchLeft + PITCH.width / 2, pitchBottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchLeft + PITCH.width / 2, pitchTop + PITCH.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(pitchLeft + PITCH.width / 2, pitchTop + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, goal areas, penalty spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? pitchLeft : pitchRight;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, pitchTop + 130, 130 * dir, 340);
    ctx.strokeRect(x0, pitchTop + 210, 58 * dir, 180);
    ctx.beginPath();
    ctx.arc(x0 + 92 * dir, pitchTop + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0, pitchTop, 16, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, pitchBottom, 16, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? pitchLeft - GOAL.depth : pitchRight;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x0, goalTop, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 6; gx < x0 + GOAL.depth; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, goalTop);
      ctx.lineTo(gx, goalBottom);
      ctx.stroke();
    }
    for (let gy = goalTop + 8; gy < goalBottom; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + GOAL.depth, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = GOAL.post;
    ctx.beginPath();
    ctx.moveTo(side === 0 ? pitchLeft : pitchRight, goalTop);
    ctx.lineTo(side === 0 ? pitchLeft : pitchRight, goalBottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, goalTop);
    ctx.lineTo(side === 0 ? pitchLeft : pitchRight, goalTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, goalBottom);
    ctx.lineTo(side === 0 ? pitchLeft : pitchRight, goalBottom);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  const scale = 1 + ball.z / 260;
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 9 * (1 - ball.z / 500), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 500) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - lift - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - (ball.vx / speed) * 8, ball.y - lift - (ball.vy / speed) * 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#212529';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#868e96';
  ctx.beginPath();
  ctx.arc(ball.x - 5 * scale, ball.y - lift - 4 * scale, 1.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 5 * scale, ball.y - lift + 3 * scale, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayers(ctx, game) {
  const active = game.activePlayer;
  for (const p of game.players) {
    const team = TEAMS[p.team];
    // Drop shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Active-player ring and direction arrow.
    if (p === active && game.phase === 'play') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.facing) * 27, p.y + Math.sin(p.facing) * 27);
      ctx.lineTo(p.x + Math.cos(p.facing + 2.6) * 20, p.y + Math.sin(p.facing + 2.6) * 20);
      ctx.lineTo(p.x + Math.cos(p.facing - 2.6) * 20, p.y + Math.sin(p.facing - 2.6) * 20);
      ctx.closePath();
      ctx.fill();
    }
    // Kit: circle, trim ring, number.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Stamina arc under the active player.
    if (p === active && game.phase === 'play') {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.strokeStyle = p.stamina > 30 ? '#69db7c' : '#ffa94d';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * (p.stamina / 100)));
      ctx.stroke();
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function drawParticles(ctx, game) {
  for (const c of game.confetti) {
    ctx.fillStyle = c.color;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
  for (const pf of game.puffs) {
    const a = pf.life / pf.max;
    ctx.fillStyle = `rgba(255,255,255,${0.35 * a})`;
    ctx.beginPath();
    ctx.arc(pf.x, pf.y, 6 + (1 - a) * 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, game) {
  // One row inside the top stands band: team, score, team, clock.
  const w = 560;
  const x = (VIEW.width - w) / 2;
  const y = 5;
  ctx.fillStyle = 'rgba(8,12,28,0.88)';
  roundRect(ctx, x, y, w, 32, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, 32, 9);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].name.toUpperCase(), x + 105, y + 17);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].name.toUpperCase(), x + w - 105, y + 17);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${game.score[0]}  –  ${game.score[1]}`, x + w / 2 - 34, y + 16);
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(clockText(game.clock), x + w / 2 + 62, y + 17);
  ctx.textBaseline = 'alphabetic';
}

function drawHud(ctx, game) {
  drawScoreboard(ctx, game);
  // Stamina bar, bottom left.
  const p = game.activePlayer;
  if (p && game.phase === 'play') {
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    roundRect(ctx, 12, VIEW.height - 34, 190, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#495057';
    roundRect(ctx, 20, VIEW.height - 27, 120, 8, 4);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#69db7c' : '#ffa94d';
    roundRect(ctx, 20, VIEW.height - 27, 120 * (p.stamina / 100), 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA  #${p.number}`, 148, VIEW.height - 19);
  }
  // Shot-charge meter above the ball carrier.
  if (game.charging > 0 && game.ball.owner) {
    const o = game.ball.owner;
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    roundRect(ctx, o.x - 34, o.y - 44, 68, 10, 5);
    ctx.fill();
    ctx.fillStyle = game.charging > 0.75 ? '#ff6b6b' : '#ffd43b';
    roundRect(ctx, o.x - 32, o.y - 42, 64 * game.charging, 6, 3);
    ctx.fill();
  }
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move  •  SPACE hold to shoot  •  X pass  •  SHIFT sprint  •  P pause', VIEW.width - 12, VIEW.height - 14);
}

function drawGoalBanner(ctx, game) {
  const t = game.bannerTime;
  const pop = t < 0.18 ? t / 0.18 : 1;
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(8,12,28,0.82)';
  roundRect(ctx, -230, -58, 460, 116, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 3;
  roundRect(ctx, -230, -58, 460, 116, 16);
  ctx.stroke();
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`${game.lastScorer}  •  ${TEAMS[0].short} ${game.score[0]} – ${game.score[1]} ${TEAMS[1].short}`, 0, 30);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR LIGHTS CUP  •  NIGHT MATCH', VIEW.width / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('EMBER DERBY', VIEW.width / 2, 240);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e9ecef';
  ctx.fillText('Five-a-side soccer under the lights. Outplay the Gulls before the whistle.', VIEW.width / 2, 282);
  // Team cards.
  for (let i = 0; i < 2; i++) {
    const x = VIEW.width / 2 + (i === 0 ? -330 : 30);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, 320, 300, 92, 12);
    ctx.fill();
    ctx.strokeStyle = TEAMS[i].kit;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 320, 300, 92, 12);
    ctx.stroke();
    ctx.fillStyle = TEAMS[i].kit;
    ctx.beginPath();
    ctx.arc(x + 40, 366, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[i].name, x + 68, 360);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#ced4da';
    ctx.fillText(i === 0 ? 'You  •  attack right' : 'CPU  •  attack left', x + 68, 384);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(i === 0 ? 'WASD + SPACE + X' : 'AI pressing + keeper', x + 68, 404);
  }
  const blink = Math.sin(game.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, 470);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Move WASD / arrows  •  Hold SPACE to charge a shot, release to shoot  •  X passes to a teammate  •  SHIFT sprints (uses stamina)', VIEW.width / 2, 520);
  ctx.fillText('Click the pitch to pass there  •  P pause  •  M mute  •  R restart  •  2:00 on the clock, most goals wins', VIEW.width / 2, 544);
}

function drawFullTime(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,24,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = game.score[0] === game.score[1] ? null : game.score[0] > game.score[1] ? 0 : 1;
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR LIGHTS CUP', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 212);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${game.score[0]} – ${game.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 268);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = winner === null ? '#e9ecef' : TEAMS[winner].kit;
  ctx.fillText(
    winner === null ? 'Dead level under the lights — a draw.' : `${TEAMS[winner].name} take the derby!`,
    VIEW.width / 2, 306,
  );
  // Scorers and match stats.
  ctx.fillStyle = '#e9ecef';
  ctx.font = '16px system-ui, sans-serif';
  const scorers = game.scorerList.length ? game.scorerList.join('   •   ') : 'No goals — defences on top.';
  ctx.fillText(`Goals:  ${scorers}`, VIEW.width / 2, 348);
  ctx.fillText(
    `Shots  ${game.stats.shots[0]} – ${game.stats.shots[1]}     Passes  ${game.stats.passes[0]} – ${game.stats.passes[1]}     Tackles  ${game.stats.tackles[0]} – ${game.stats.tackles[1]}`,
    VIEW.width / 2, 380,
  );
  const blink = Math.sin(game.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS R OR ENTER FOR A REMATCH', VIEW.width / 2, 440);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,24,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#e9ecef';
  ctx.fillText('Press P to resume', VIEW.width / 2, 366);
}

export function render(ctx, game) {
  drawStands(ctx, game);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, game);
  drawBall(ctx, game.ball);
  drawParticles(ctx, game);
  drawHud(ctx, game);
  if (game.phase === 'goal') drawGoalBanner(ctx, game);
  if (game.phase === 'menu') drawMenu(ctx, game);
  if (game.phase === 'fulltime') drawFullTime(ctx, game);
  if (game.phase === 'paused') drawPaused(ctx);
}

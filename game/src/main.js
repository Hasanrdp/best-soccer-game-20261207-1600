// Boot: canvas sizing, the fixed-timestep loop, mouse-to-pitch mapping and
// the ?shot= staging hook the screenshots are taken through.
import { Game } from './game.js';
import { Input } from './input.js';
import { render } from './render.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;

const game = new Game(seed);
const input = new Input(canvas);
input.onFirstGesture = () => game.sounds.unlock();

// ?shot=menu|play|goal|fulltime stages a deterministic scene; no parameter
// means the title screen, as a player sees it.
const shot = params.get('shot');
if (shot) game.stageShot(shot);

let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  offsetX = (canvas.width - VIEW.width * scale) / 2;
  offsetY = (canvas.height - VIEW.height * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

function mouseToView() {
  const r = canvas.getBoundingClientRect();
  const dpr = canvas.width / Math.max(1, r.width);
  // input.mouse is in CSS pixels relative to the canvas; convert to view units.
  return {
    x: (input.mouse.x * dpr - offsetX) / scale,
    y: (input.mouse.y * dpr - offsetY) / scale,
  };
}

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  input.mouseView = mouseToView();
  while (acc >= STEP) {
    game.update(STEP, input);
    input.endFrame();
    acc -= STEP;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  render(ctx, game);
}

requestAnimationFrame(frame);

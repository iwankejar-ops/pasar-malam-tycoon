// Pasar Malam Tycoon — game loop, screen wiring and the test hook.
import { CANVAS_W, CANVAS_H } from './config.js';
import { createState, resetIds } from './state.js';
import { step } from './sim.js';
import { draw } from './render.js';
import { handleClick, handleKey } from './input.js';
import { createShotState } from './shots.js';
import { sfx, setMuted } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');

let state;
if (shotName) {
  state = createShotState(shotName, seed);
  // Freeze the shot: no simulation advances under the screenshot.
  state.paused = true;
  state.speed = 1;
} else {
  state = createState(seed);
}
state.__reset = () => {
  resetIds();
  const fresh = createState(seed);
  fresh.__reset = state.__reset;
  return fresh;
};
setMuted(state.muted);

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (CANVAS_W / r.width);
  const y = (e.clientY - r.top) * (CANVAS_H / r.height);
  handleClick(state, x, y);
});
window.addEventListener('keydown', (e) => {
  if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  handleKey(state, e.key);
});

function drainEvents() {
  for (const ev of state.events.splice(0)) {
    if (ev === 'coin') sfx.coin();
    else if (ev === 'build') sfx.build();
    else if (ev === 'angry') sfx.angry();
    else if (ev === 'dayEnd') sfx.dayEnd();
    else if (ev === 'win') sfx.win();
    else if (ev === 'lose') sfx.lose();
  }
}

let last = performance.now();
let shotReady = false;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotName) {
    step(state, dt);
    drainEvents();
  }
  state.titleT += dt;
  draw(ctx, state);
  if (shotName && !shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: the driver reads a small summary of the live game.
window.__tycoon = {
  state: () => ({
    screen: state.screen,
    panel: state.panel,
    money: Math.round(state.money),
    day: state.day,
    dayTime: Math.round(state.dayTime),
    rep: Math.round(state.rep),
    weather: state.weather,
    customers: state.customers.length,
    served: state.stats.served,
    earned: Math.round(state.stats.earned),
    built: state.plots.filter((p) => p.building).length,
    staff: state.staff.length,
    paused: state.paused,
    speed: state.speed,
    buildChoice: state.buildChoice,
    ledgerDays: state.ledger.length,
  }),
  sim: { state },
};

// Pasar Malam Tycoon — mouse + keyboard input, hit-tested on render's layout.
import { BUILDINGS, BUILD_ORDER, STAFF_TYPES, STAFF_ORDER, money } from './config.js';
import { tryPlace, tryUpgrade, tryDemolish, hireStaff, fireStaff } from './sim.js';
import { buildingCount } from './state.js';
import {
  hudButtons, buildCards, panelRect, titleButtons, plotAt,
  ledgerCloseRect, helpCloseRect, panelCloseRect, restartRect,
} from './render.js';
import { sfx, setMuted } from './audio.js';

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
function showMessage(state, msg) {
  state.message = msg;
  state.messageT = 3;
}

function staffHireRects(state) {
  const p = panelRect();
  let y = p.y + 70;
  return STAFF_ORDER.map((kind) => {
    const r = { kind, x: p.x + p.w - 96, y: y + 50, w: 84, h: 28 };
    y += 96;
    return r;
  });
}
function staffFireRects(state) {
  const p = panelRect();
  let y = p.y + 70 + STAFF_ORDER.length * 96 + 6 + 22;
  return state.staff.map((s) => {
    const r = { id: s.id, x: p.x + p.w - 80, y: y - 12, w: 64, h: 22 };
    y += 24;
    return r;
  });
}

export function plotPanelButtons(state) {
  const p = panelRect();
  return {
    upgrade: { x: p.x + 16, y: p.y + 300, w: p.w - 32, h: 36 },
    demolish: { x: p.x + 16, y: p.y + 344, w: p.w - 32, h: 36 },
  };
}

function clickPlotPanel(state, x, y) {
  const plot = state.plots[state.selectedPlot];
  if (!plot || !plot.building) return false;
  const btns = plotPanelButtons(state);
  const close = panelCloseRect();
  if (inside(close, x, y)) { state.panel = null; state.selectedPlot = -1; sfx.click(); return true; }
  if (inside(btns.upgrade, x, y)) {
    const r = tryUpgrade(state, state.selectedPlot);
    showMessage(state, r.ok ? 'Lapak naik level!' : r.reason);
    if (r.ok) sfx.build();
    return true;
  }
  if (inside(btns.demolish, x, y)) {
    const r = tryDemolish(state, state.selectedPlot);
    showMessage(state, r.ok ? 'Lapak dibongkar, sebagian uang kembali.' : r.reason);
    state.panel = null;
    state.selectedPlot = -1;
    return true;
  }
  return false;
}

function clickStaffPanel(state, x, y) {
  const close = panelCloseRect();
  if (inside(close, x, y)) { state.panel = null; sfx.click(); return true; }
  for (const r of staffHireRects(state)) {
    if (inside(r, x, y)) {
      const res = hireStaff(state, r.kind);
      showMessage(state, res.ok ? `${STAFF_TYPES[r.kind].name} direkrut!` : res.reason);
      if (res.ok) sfx.build();
      return true;
    }
  }
  for (const r of staffFireRects(state)) {
    if (inside(r, x, y)) {
      fireStaff(state, r.id);
      showMessage(state, 'Staf dipecat.');
      return true;
    }
  }
  return false;
}

function clickCustomerPanel(state, x, y) {
  const close = panelCloseRect();
  if (inside(close, x, y)) { state.panel = null; state.selectedCustomer = null; sfx.click(); return true; }
  return false;
}

export function handleClick(state, x, y) {
  if (state.screen === 'title') {
    for (const b of titleButtons()) {
      if (inside(b, x, y)) {
        if (b.id === 'start') {
          state.screen = 'play';
          state.panel = 'build';
          showMessage(state, 'Bangun lapak pertamamu — pengunjung sudah menunggu!');
          sfx.build();
        } else if (b.id === 'how') {
          state.panel = 'help';
          state.screen = 'play';
          state.paused = true;
        }
        return;
      }
    }
    return;
  }
  if (state.screen === 'gameover' || state.screen === 'victory') {
    if (inside(restartRect(), x, y)) {
      const fresh = state.__reset();
      Object.assign(state, fresh);
      sfx.build();
    }
    return;
  }
  // Ledger overlay (end of day or opened from HUD).
  if (state.panel === 'ledger' || state.screen === 'ledger') {
    if (inside(ledgerCloseRect(), x, y)) {
      state.panel = null;
      if (state.screen === 'ledger') state.screen = 'play';
      state.paused = false;
      sfx.click();
    }
    return;
  }
  if (state.panel === 'help') {
    if (inside(helpCloseRect(), x, y)) {
      state.panel = null;
      state.paused = false;
      sfx.click();
    }
    return;
  }
  if (state.panel === 'staff' && clickStaffPanel(state, x, y)) return;
  if (state.panel === 'customer' && clickCustomerPanel(state, x, y)) return;
  if (state.panel === 'plot' && clickPlotPanel(state, x, y)) return;

  // HUD buttons.
  for (const b of hudButtons(state)) {
    if (inside(b, x, y)) {
      if (b.id === 'pause') { state.paused = !state.paused; }
      else if (b.id === 'speed1') state.speed = 1;
      else if (b.id === 'speed2') state.speed = 2;
      else if (b.id === 'speed3') state.speed = 3;
      else if (b.id === 'build') { state.panel = state.panel === 'build' ? null : 'build'; state.buildChoice = null; }
      else if (b.id === 'staff') { state.panel = state.panel === 'staff' ? null : 'staff'; }
      else if (b.id === 'ledger') { state.panel = 'ledger'; state.paused = true; }
      else if (b.id === 'help') { state.panel = 'help'; state.paused = true; }
      else if (b.id === 'sound') { state.muted = !state.muted; setMuted(state.muted); }
      sfx.click();
      return;
    }
  }

  // Build bar cards.
  if (state.panel === 'build') {
    for (const card of buildCards(state)) {
      if (inside(card, x, y)) {
        const def = BUILDINGS[card.type];
        if (state.day < def.unlockDay) { showMessage(state, `${def.name} terbuka hari ke-${def.unlockDay}.`); return; }
        state.buildChoice = state.buildChoice === card.type ? null : card.type;
        sfx.click();
        return;
      }
    }
  }

  // Plots.
  const plot = plotAt(x, y);
  if (plot) {
    const statePlot = state.plots[plot.index];
    if (state.buildChoice) {
      const res = tryPlace(state, state.buildChoice, plot.index);
      if (res.ok) {
        showMessage(state, `${BUILDINGS[state.buildChoice].name} dibangun!`);
        sfx.build();
        state.buildChoice = null;
      } else {
        showMessage(state, res.reason);
      }
      return;
    }
    if (statePlot && statePlot.building) {
      state.selectedPlot = plot.index;
      state.panel = 'plot';
      sfx.click();
      return;
    }
    state.selectedPlot = plot.index;
    return;
  }

  // Customers: click to inspect.
  let best = null;
  let bestD = 22;
  for (const c of state.customers) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) { bestD = d; best = c; }
  }
  if (best) {
    state.selectedCustomer = best.id;
    state.panel = 'customer';
    sfx.click();
    return;
  }

  // Clicked empty space: close side panels.
  if (state.panel === 'build') { state.panel = null; state.buildChoice = null; }
}

export function handleKey(state, key) {
  if (state.screen === 'title') {
    if (key === 'Enter') { state.screen = 'play'; state.panel = 'build'; }
    return;
  }
  if (state.screen === 'gameover' || state.screen === 'victory') {
    if (key === 'Enter') {
      const fresh = state.__reset();
      Object.assign(state, fresh);
    }
    return;
  }
  if (key === 'Escape') {
    if (state.panel === 'ledger') { state.panel = null; if (state.screen === 'ledger') state.screen = 'play'; state.paused = false; }
    else if (state.panel) { state.panel = null; state.buildChoice = null; state.selectedPlot = -1; }
    else state.buildChoice = null;
    return;
  }
  if (key === ' ' || key === 'Spacebar') { state.paused = !state.paused; return; }
  if (key === 'b' || key === 'B') { state.panel = state.panel === 'build' ? null : 'build'; state.buildChoice = null; return; }
  if (key === 's' || key === 'S') { state.panel = state.panel === 'staff' ? null : 'staff'; return; }
  if (key === 'l' || key === 'L') { state.panel = 'ledger'; state.paused = true; return; }
  if (key === 'm' || key === 'M') { state.muted = !state.muted; setMuted(state.muted); return; }
  if (key === '1') { state.speed = 1; return; }
  if (key === '2') { state.speed = 2; return; }
  if (key === '3') { state.speed = 3; return; }
  if (key >= '4' && key <= '6' && state.panel === 'build') {
    const type = BUILD_ORDER[Number(key) - 1];
    if (BUILDINGS[type] && state.day >= BUILDINGS[type].unlockDay) state.buildChoice = type;
  }
}

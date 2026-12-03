// Pasar Malam Tycoon — deterministic screenshot presets (?shot=<name>&seed=1).
// Each preset builds a real game state with the seeded RNG, then the page
// renders it; screenshots are real renders of this game's own code.
import { createState } from './state.js';
import { tryPlace, tryUpgrade, hireStaff, spawnCustomer } from './sim.js';
import { BUILDINGS } from './config.js';

function place(state, type, plot) {
  const r = tryPlace(state, type, plot);
  if (!r.ok) throw new Error(`shot setup: cannot place ${type} on plot ${plot}: ${r.reason}`);
}

function seedCustomers(state, n, day, money) {
  state.day = day;
  state.money = money;
  state.screen = 'play';
  for (let i = 0; i < n; i++) {
    const c = spawnCustomer(state, true);
    c.x = 120 + state.rng.range(0, 1000);
    c.y = 368 + state.rng.range(-14, 14);
    c.state = 'seek';
    const need = c.need;
    const plots = state.plots.filter((p) => p.building && BUILDINGS[p.building.type].need === need);
    if (plots.length > 0) {
      const plot = plots[0];
      c.targetPlot = plot.index;
      plot.building.queue.push(c.id);
      c.queuePos = plot.building.queue.indexOf(c.id);
      c.tx = plot.x + plot.w / 2 - 30 + c.queuePos * 26;
      c.ty = plot.y < 300 ? plot.y + plot.h + 14 : plot.y - 34;
      c.x = c.tx + state.rng.range(-60, 60);
      c.y = c.ty + state.rng.range(-8, 30);
      c.thought = c.need === 'food' ? 'Lapar! Mau sate...' : c.need === 'drink' ? 'Haus, es teh dong!' : 'Seru nih pasarnya!';
      c.thoughtT = 5;
    }
  }
}

export function applyShot(state, name) {
  if (name === 'start') {
    state.screen = 'title';
    return;
  }
  if (name === 'build') {
    // Day 3, three stalls up, build menu open with Souvenir chosen.
    state.day = 3;
    state.money = 5000;
    place(state, 'sate', 1);
    place(state, 'esteh', 2);
    place(state, 'kaleng', 7);
    tryUpgrade(state, 2);
    state.day = 3;
    state.dayTime = 38;
    state.money = 640;
    state.screen = 'play';
    state.panel = 'build';
    state.buildChoice = 'souvenir';
    state.selectedPlot = 3;
    seedCustomers(state, 5, 3, 640);
    state.money = 640;
    return;
  }
  if (name === 'crowd') {
    // Day 8, a full market: six stalls, stage, staff, a busy crowd.
    state.day = 8;
    state.money = 5000;
    place(state, 'sate', 0);
    place(state, 'sate', 6);
    place(state, 'esteh', 1);
    place(state, 'gorengan', 2);
    place(state, 'kaleng', 7);
    place(state, 'souvenir', 8);
    place(state, 'panggung', 4);
    tryUpgrade(state, 0);
    tryUpgrade(state, 1);
    hireStaff(state, 'kasir');
    hireStaff(state, 'bersih');
    state.day = 8;
    state.dayTime = 52;
    state.money = 2450;
    state.screen = 'play';
    state.today.revenue = 486;
    state.today.customers = 41;
    state.today.served = 33;
    state.stats.served = 187;
    state.stats.earned = 1240;
    seedCustomers(state, 16, 8, 2450);
    state.money = 2450;
    const first = state.customers[0];
    if (first) {
      state.selectedCustomer = first.id;
      state.panel = 'customer';
    }
    return;
  }
  if (name === 'profit') {
    // End-of-day ledger after a good week: a built-up market behind it.
    state.day = 8;
    state.money = 5000;
    place(state, 'sate', 0);
    place(state, 'sate', 6);
    place(state, 'esteh', 1);
    place(state, 'gorengan', 2);
    place(state, 'kaleng', 7);
    place(state, 'souvenir', 8);
    place(state, 'panggung', 4);
    state.stats.served = 269;
    state.stats.earned = 1953;
    state.today.revenue = 468;
    state.today.customers = 68;
    state.today.served = 62;
    state.ledger = [
      { day: 1, revenue: 96, upkeep: 5, wages: 0, rent: 15, profit: 76, customers: 18, served: 15, lost: 3 },
      { day: 2, revenue: 142, upkeep: 8, wages: 0, rent: 15, profit: 119, customers: 24, served: 21, lost: 3 },
      { day: 3, revenue: 188, upkeep: 11, wages: 25, rent: 15, profit: 137, customers: 31, served: 27, lost: 4 },
      { day: 4, revenue: 231, upkeep: 14, wages: 25, rent: 15, profit: 177, customers: 36, served: 32, lost: 4 },
      { day: 5, revenue: 296, upkeep: 14, wages: 45, rent: 15, profit: 222, customers: 44, served: 39, lost: 5 },
      { day: 6, revenue: 412, upkeep: 19, wages: 45, rent: 15, profit: 333, customers: 61, served: 55, lost: 6 },
      { day: 7, revenue: 468, upkeep: 19, wages: 45, rent: 15, profit: 389, customers: 68, served: 62, lost: 6 },
    ];
    state.day = 8;
    state.money = 1984;
    state.screen = 'ledger';
    state.panel = 'ledger';
    state.paused = true;
    return;
  }
  throw new Error(`unknown shot ${name}`);
}

export function createShotState(name, seed) {
  const state = createState(seed || 1);
  applyShot(state, name);
  return state;
}

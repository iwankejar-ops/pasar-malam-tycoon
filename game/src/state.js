// Pasar Malam Tycoon — the whole game state in one plain object.
import {
  CANVAS_W, CANVAS_H, DAY_SECONDS, START_MONEY, PLOTS,
  BUILDINGS, WEATHER, CRITIC_DAY, FESTIVAL_DAY, isWeekend,
} from './config.js';
import { createRandom } from './random.js';

let nextId = 1;

export function createState(seed) {
  const rng = createRandom(seed || 20261203);
  const state = {
    seed: seed || 20261203,
    rng,
    screen: 'title', // title | play | ledger | gameover | victory
    money: START_MONEY,
    day: 1,
    dayTime: 0,
    speed: 1,
    paused: false,
    muted: false,
    rep: 55, // reputation 0..100
    weather: 'cerah',
    weekend: false,
    festival: false,
    criticToday: false,
    criticServed: false,
    criticLeft: false,
    plots: PLOTS.map((p, i) => ({
      index: i, x: p.x, y: p.y, w: p.w, h: p.h,
      building: null, // {type, level, queue:[ids], serving:id|null, serveT, earned}
    })),
    customers: [],
    staff: [],
    litter: [],
    ledger: [],
    today: freshDayStats(),
    buildChoice: null,
    selectedPlot: -1,
    selectedCustomer: null,
    selectedStaff: null,
    panel: null, // build | staff | ledger | help | customer
    floats: [],
    sparks: [],
    events: [], // sound hooks drained by main.js: 'coin' | 'build' | 'angry' | 'dayEnd' | 'win' | 'lose'
    spawnT: 0,
    stats: { earned: 0, served: 0, lost: 0, built: 0 },
    message: '',
    messageT: 0,
    titleT: 0,
    over: null, // game over reason
    width: CANVAS_W,
    height: CANVAS_H,
  };
  rollDay(state);
  return state;
}

export function freshDayStats() {
  return { revenue: 0, upkeep: 0, wages: 0, rent: 0, customers: 0, served: 0, lost: 0 };
}

export function rollDay(state) {
  const { rng } = state;
  const r = rng.next();
  state.weather = r < 0.6 ? 'cerah' : r < 0.85 ? 'gerimis' : 'hujan';
  state.weekend = isWeekend(state.day);
  state.festival = state.day === FESTIVAL_DAY;
  state.criticToday = state.day === CRITIC_DAY;
  state.criticServed = false;
  state.criticLeft = false;
  state.today = freshDayStats();
  state.today.rent = 15;
}

export function buildingCount(state) {
  return state.plots.filter((p) => p.building).length;
}
export function stageCount(state) {
  return state.plots.filter((p) => p.building && p.building.type === 'panggung').length;
}
export function staffCount(state, kind) {
  return state.staff.filter((s) => s.kind === kind).length;
}
export function reputationStars(rep) {
  if (rep >= 85) return 5;
  if (rep >= 70) return 4;
  if (rep >= 55) return 3;
  if (rep >= 40) return 2;
  return 1;
}
export function spawnInterval(state) {
  // Seconds between visitor arrivals; faster with reputation, stage, weekend.
  let base = 2.4;
  base *= 1.6 - state.rep / 100; // rep 55 -> ~1.05x, rep 90 -> 0.7x
  base *= WEATHER[state.weather].spawn === 1 ? 1 : 1 / WEATHER[state.weather].spawn;
  if (state.weekend) base /= 1.8;
  if (state.festival) base /= 2;
  base /= 1 + 0.35 * stageCount(state);
  return Math.max(0.5, base);
}
export function makeId() {
  return nextId++;
}
export function resetIds() {
  nextId = 1;
}

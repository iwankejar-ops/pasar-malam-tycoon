// Pasar Malam Tycoon — simulation: visitors, queues, staff, money, days.
import {
  DAY_SECONDS, DAILY_RENT, MAX_DAY, BUILDINGS, NEEDS, STAFF_TYPES,
  WEATHER, CRITIC_DAY, FESTIVAL_DAY, FIRST_NAMES, LAST_NAMES,
  upgradeCost, serveTime, sellPrice, upkeepCost, isWeekend,
} from './config.js';
import {
  buildingCount, stageCount, staffCount, spawnInterval, makeId,
  rollDay, freshDayStats,
} from './state.js';

const SKINS = ['#f2c89b', '#e8b07d', '#d99a63', '#c98a52'];
const SHIRTS = ['#e2574c', '#2fa8a0', '#d99a2b', '#7b61c9', '#c94f8b', '#4da3ff', '#7bc96f', '#ff9f43'];

function randomNeed(rng) {
  const r = rng.next();
  let acc = 0;
  for (const [need, def] of Object.entries(NEEDS)) {
    acc += def.weight;
    if (r <= acc) return need;
  }
  return 'food';
}
function randomName(rng) {
  return `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
}

export function spawnCustomer(state, force) {
  const { rng } = state;
  const critic = state.criticToday && !state.criticLeft && !force;
  const need = critic ? 'food' : randomNeed(rng);
  const c = {
    id: makeId(),
    name: critic ? 'Kritikus Kuliner' : randomName(rng),
    need,
    wallet: critic ? 60 : Math.round(rng.range(6, 26)),
    patience: critic ? 70 : Math.round(rng.range(22, 38)),
    maxPatience: 0,
    happiness: 62,
    x: -20,
    y: 368,
    tx: 0,
    ty: 368,
    speed: rng.range(55, 85),
    state: 'enter',
    targetPlot: -1,
    queuePos: -1,
    waitT: 0,
    browseT: 0,
    skin: rng.pick(SKINS),
    shirt: rng.pick(SHIRTS),
    critic,
    thought: '',
    thoughtT: 0,
  };
  c.maxPatience = c.patience;
  if (critic) state.criticLeft = true;
  state.customers.push(c);
  state.today.customers++;
  return c;
}

function queueSpot(plot, pos) {
  // Queue forms in front of the stall: below top-row plots, above bottom-row.
  const front = plot.y < 300 ? plot.y + plot.h + 14 : plot.y - 34;
  return { x: plot.x + plot.w / 2 - 30 + pos * 26, y: front };
}

function findStall(state, need) {
  // Fewest people waiting wins; prefer higher level on ties.
  let best = null;
  let bestScore = Infinity;
  for (const plot of state.plots) {
    const b = plot.building;
    if (!b || BUILDINGS[b.type].need !== need) continue;
    const load = b.queue.length + (b.serving ? 1 : 0);
    const score = load * 10 - b.level;
    if (score < bestScore) {
      bestScore = score;
      best = plot;
    }
  }
  return best;
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#ffe066', t: 0 });
}

export function tryPlace(state, type, plotIndex) {
  const def = BUILDINGS[type];
  const plot = state.plots[plotIndex];
  if (!plot) return { ok: false, reason: 'Plot tidak ada.' };
  if (plot.building) return { ok: false, reason: 'Plot sudah terisi.' };
  if (state.day < def.unlockDay) return { ok: false, reason: `${def.name} terbuka hari ke-${def.unlockDay}.` };
  if (state.money < def.cost) return { ok: false, reason: `Uang kurang $${def.cost - state.money}.` };
  state.money -= def.cost;
  plot.building = { type, level: 1, queue: [], serving: null, serveT: 0, earned: 0 };
  state.stats.built++;
  state.events.push('build');
  if (buildingCount(state) === 1) {
    // Fast first dollar: the first stall pulls a crowd at once.
    state.burst = 3;
    state.spawnT = 0.3;
  }
  return { ok: true };
}

export function tryUpgrade(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.building) return { ok: false, reason: 'Tidak ada bangunan.' };
  const b = plot.building;
  if (b.level >= 3) return { ok: false, reason: 'Sudah level maksimal.' };
  const cost = upgradeCost(b.type, b.level + 1);
  if (state.money < cost) return { ok: false, reason: `Uang kurang $${cost - state.money}.` };
  state.money -= cost;
  b.level++;
  return { ok: true };
}

export function tryDemolish(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.building) return { ok: false, reason: 'Tidak ada bangunan.' };
  const b = plot.building;
  for (const id of b.queue) {
    const c = state.customers.find((x) => x.id === id);
    if (c) { c.state = 'leave'; c.thought = 'Lapaknya dibongkar!'; c.thoughtT = 2; }
  }
  if (b.serving) {
    const c = state.customers.find((x) => x.id === b.serving);
    if (c) { c.state = 'leave'; c.thought = 'Lapaknya dibongkar!'; c.thoughtT = 2; }
  }
  state.money += Math.round(BUILDINGS[b.type].cost * 0.3);
  plot.building = null;
  return { ok: true };
}

export function hireStaff(state, kind) {
  const def = STAFF_TYPES[kind];
  if (state.money < def.wage) return { ok: false, reason: `Butuh $${def.wage} untuk gaji hari pertama.` };
  if (kind === 'kasir' && staffCount(state, 'kasir') >= 2) return { ok: false, reason: 'Kasir sudah cukup (maks 2).' };
  if (kind !== 'kasir' && staffCount(state, kind) >= 1) return { ok: false, reason: `Sudah ada ${def.name}.` };
  state.money -= def.wage;
  const s = {
    id: makeId(),
    kind,
    name: randomName(state.rng),
    wage: def.wage,
    x: 60 + state.rng.range(0, 200),
    y: 368,
    tx: 300,
    ty: 368,
    speed: 70,
    state: 'walk',
    target: null,
    workT: 0,
  };
  state.staff.push(s);
  return { ok: true };
}

export function fireStaff(state, id) {
  const i = state.staff.findIndex((s) => s.id === id);
  if (i < 0) return { ok: false, reason: 'Staf tidak ditemukan.' };
  state.staff.splice(i, 1);
  return { ok: true };
}

function serveSpeed(state) {
  return 1 + 0.25 * Math.min(2, staffCount(state, 'kasir'));
}
function patienceFactor(state) {
  return 1 + 0.25 * staffCount(state, 'satpam');
}

function payCustomer(state, plot, c) {
  const b = plot.building;
  const price = sellPrice(b.type, b.level);
  let tip = 0;
  if (c.happiness >= 80) tip = 2;
  if (c.critic) tip = 25;
  const paid = Math.min(price + tip, c.wallet);
  state.money += paid;
  state.today.revenue += paid;
  state.stats.earned += paid;
  state.stats.served++;
  state.today.served++;
  b.earned += paid;
  c.happiness = Math.min(100, c.happiness + 16);
  c.thought = c.critic ? 'Luar biasa! Bintang lima!' : `Enak! +$${paid}`;
  c.thoughtT = 2.2;
  if (c.critic) state.criticServed = true;
  addFloat(state, plot.x + plot.w / 2, plot.y - 8, `+$${paid}`, '#ffe066');
  state.events.push('coin');
  state.sparks.push({ x: plot.x + plot.w / 2, y: plot.y + 10, t: 0, n: 8 });
  if (state.rng.chance(0.25)) {
    state.litter.push({ x: plot.x + state.rng.range(10, plot.w - 10), y: plot.y + plot.h + state.rng.range(4, 26) });
  }
  return paid;
}

function moveToward(c, dt) {
  const dx = c.tx - c.x;
  const dy = c.ty - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return true;
  const step = Math.min(d, c.speed * dt);
  c.x += (dx / d) * step;
  c.y += (dy / d) * step;
  return d - step < 2;
}

function stepCustomer(state, c, dt) {
  const patienceLoss = dt / patienceFactor(state);
  if (c.state === 'enter') {
    c.tx = 120 + state.rng.range(0, 40);
    c.ty = 368;
    if (moveToward(c, dt)) {
      const plot = findStall(state, c.need);
      if (plot) {
        c.targetPlot = plot.index;
        c.state = 'seek';
      } else {
        c.state = 'browse';
        c.browseT = 3;
        c.tx = 300 + state.rng.range(0, 600);
        c.ty = 368;
        c.thought = `${NEEDS[c.need].label}... tapi tidak ada lapak!`;
        c.thoughtT = 2.5;
      }
    }
    return;
  }
  if (c.state === 'browse') {
    moveToward(c, dt);
    c.browseT -= dt;
    if (c.browseT <= 0) {
      c.state = 'leave';
      c.happiness = Math.max(0, c.happiness - 6);
      state.today.lost++;
      state.stats.lost++;
    }
    return;
  }
  if (c.state === 'seek') {
    const plot = state.plots[c.targetPlot];
    if (!plot || !plot.building) { c.state = 'leave'; return; }
    const b = plot.building;
    if (!b.queue.includes(c.id) && b.serving !== c.id) b.queue.push(c.id);
    c.queuePos = b.queue.indexOf(c.id);
    const spot = queueSpot(plot, c.queuePos);
    c.tx = spot.x;
    c.ty = spot.y;
    moveToward(c, dt);
    c.patience -= patienceLoss;
    if (c.patience <= 0) {
      // Walked away angry.
      b.queue = b.queue.filter((id) => id !== c.id);
      c.state = 'leave';
      c.thought = 'Antrean kelamaan, pergi saja!';
      c.thoughtT = 2;
      c.happiness = Math.max(0, c.happiness - 22);
      state.rep = Math.max(0, state.rep - 1.5);
      state.events.push('angry');
      state.today.lost++;
      state.stats.lost++;
      return;
    }
    if (c.queuePos === 0 && !b.serving) {
      b.serving = c.id;
      b.serveT = serveTime(b.type, b.level) / serveSpeed(state);
      c.state = 'serve';
    }
    return;
  }
  if (c.state === 'serve') {
    const plot = state.plots[c.targetPlot];
    const b = plot && plot.building;
    if (!b || b.serving !== c.id) { c.state = 'leave'; return; }
    b.serveT -= dt;
    const spot = queueSpot(plot, 0);
    c.tx = spot.x;
    c.ty = spot.y;
    moveToward(c, dt);
    if (b.serveT <= 0) {
      b.serving = null;
      b.queue = b.queue.filter((id) => id !== c.id);
      payCustomer(state, plot, c);
      state.rep = Math.min(100, state.rep + 0.6);
      c.state = 'leave';
    }
    return;
  }
  if (c.state === 'leave') {
    c.tx = -30;
    c.ty = 368;
    if (moveToward(c, dt)) c.state = 'gone';
  }
}

function stepStaff(state, s, dt) {
  if (s.kind === 'bersih') {
    if (state.litter.length > 0) {
      const l = state.litter[0];
      s.tx = l.x;
      s.ty = l.y;
      if (moveToward(s, dt)) {
        s.workT += dt;
        if (s.workT > 0.8) {
          state.litter.shift();
          s.workT = 0;
          addFloat(state, l.x, l.y - 6, 'Bersih!', '#7bc96f');
        }
      }
    } else {
      s.tx = 640;
      s.ty = 368;
      moveToward(s, dt);
    }
    return;
  }
  if (s.kind === 'satpam') {
    // Patrol the lane back and forth.
    if (Math.abs(s.x - s.tx) < 4) s.tx = s.tx > 640 ? 200 : 1080;
    s.ty = 368;
    moveToward(s, dt);
    return;
  }
  // Kasir stands by the busiest stall.
  let busiest = null;
  let load = -1;
  for (const plot of state.plots) {
    const b = plot.building;
    if (!b) continue;
    const n = b.queue.length + (b.serving ? 1 : 0);
    if (n > load) { load = n; busiest = plot; }
  }
  if (busiest) {
    s.tx = busiest.x + busiest.w / 2;
    s.ty = busiest.y + busiest.h + 8;
    moveToward(s, dt);
  }
}

export function endDay(state) {
  let upkeep = 0;
  for (const plot of state.plots) {
    if (plot.building) upkeep += upkeepCost(plot.building.type, plot.building.level);
  }
  const wages = state.staff.reduce((sum, s) => sum + s.wage, 0);
  const t = state.today;
  t.upkeep = upkeep;
  t.wages = wages;
  const profit = t.revenue - upkeep - wages - DAILY_RENT;
  state.money -= upkeep + wages + DAILY_RENT;
  state.ledger.push({
    day: state.day,
    revenue: t.revenue,
    upkeep,
    wages,
    rent: DAILY_RENT,
    profit,
    customers: t.customers,
    served: t.served,
    lost: t.lost,
  });
  // Clear the field of stragglers overnight: drop every queue and serving
  // slot first, or the next day's visitors queue behind ghosts forever.
  for (const plot of state.plots) {
    if (plot.building) {
      plot.building.queue = [];
      plot.building.serving = null;
      plot.building.serveT = 0;
    }
  }
  for (const c of state.customers) if (c.state !== 'gone') c.state = 'leave';
  state.litter = [];
  if (state.money < -50) {
    state.screen = 'gameover';
    state.over = 'Bangkrut! Uangmu habis sebelum pasar sempat besar.';
    state.panel = null;
    state.events.push('lose');
    return;
  }
  if (state.day >= MAX_DAY) {
    state.screen = 'victory';
    state.panel = null;
    state.events.push('win');
    return;
  }
  state.day++;
  state.dayTime = 0;
  rollDay(state);
  state.screen = 'ledger';
  state.panel = 'ledger';
  state.paused = true;
  state.events.push('dayEnd');
}

export function step(state, dt) {
  if (state.screen !== 'play' || state.paused) return;
  const scaled = dt * state.speed;
  state.dayTime += scaled;
  state.titleT += scaled;

  // Spawning.
  state.spawnT -= scaled;
  if (state.spawnT <= 0) {
    const hasStall = buildingCount(state) > 0;
    if (hasStall) {
      spawnCustomer(state);
      if (state.burst > 0) {
        state.burst--;
        spawnCustomer(state);
        state.spawnT = 0.15;
      } else {
        state.spawnT = spawnInterval(state) * state.rng.range(0.7, 1.3);
      }
    } else {
      state.spawnT = 1;
    }
  }

  // Customers.
  for (const c of state.customers) {
    stepCustomer(state, c, scaled);
    if (c.thoughtT > 0) c.thoughtT -= scaled;
  }
  state.customers = state.customers.filter((c) => c.state !== 'gone');

  // Staff.
  for (const s of state.staff) stepStaff(state, s, scaled);

  // Floating texts and sparks.
  for (const f of state.floats) { f.t += scaled; f.y -= 28 * scaled; }
  state.floats = state.floats.filter((f) => f.t < 1.2);
  for (const s of state.sparks) s.t += scaled;
  state.sparks = state.sparks.filter((s) => s.t < 0.5);

  // Litter drags reputation down.
  if (state.litter.length > 6) state.rep = Math.max(0, state.rep - 0.02 * scaled);

  // Message timer.
  if (state.messageT > 0) state.messageT -= scaled;

  if (state.dayTime >= DAY_SECONDS) endDay(state);
}

export function thoughtFor(c) {
  if (c.thoughtT > 0) return c.thought;
  if (c.state === 'serve') return 'Sedang dilayani...';
  if (c.state === 'queue' || c.state === 'seek') {
    if (c.patience < c.maxPatience * 0.3) return 'Kok lama sekali...';
    return `${NEEDS[c.need].label}, mau ${BUILDINGS[Object.keys(BUILDINGS).find((k) => BUILDINGS[k].need === c.need)]?.short || ''}`;
  }
  return '';
}

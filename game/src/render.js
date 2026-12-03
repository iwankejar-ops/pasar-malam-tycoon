// Pasar Malam Tycoon — all canvas drawing. One screen at a time, no assets.
import {
  CANVAS_W, CANVAS_H, HUD_H, BAR_H, PLOTS, LANE, BUILDINGS, BUILD_ORDER,
  STAFF_TYPES, STAFF_ORDER, NEEDS, WEATHER, MAX_DAY, VICTORY_MONEY,
  dayOfWeek, clockLabel, money, rankFor,
  upgradeCost, sellPrice, upkeepCost,
} from './config.js';
import { buildingCount, stageCount, staffCount, reputationStars } from './state.js';

const STARS = [];
{
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 90; i++) STARS.push({ x: rnd() * CANVAS_W, y: rnd() * 200, r: rnd() * 1.4 + 0.4, p: rnd() * 6.28 });
}

// ---- shared layout (input.js hit-tests against these same rects) ----
export function hudButtons(state) {
  const y = 12;
  const btns = [];
  let x = CANVAS_W - 12;
  const add = (id, label, w) => { x -= w; btns.push({ id, x, y, w, h: 36, label }); x -= 8; };
  add('sound', 'Suara', 56);
  add('help', 'Bantuan', 68);
  add('ledger', 'Laporan', 72);
  add('staff', 'Staf', 52);
  add('build', 'Bangun', 68);
  add('speed3', '3x', 36);
  add('speed2', '2x', 36);
  add('speed1', '1x', 36);
  add('pause', state.paused ? '▶' : '❚❚', 36);
  return btns.reverse();
}

export function buildCards(state) {
  const cards = [];
  const y = CANVAS_H - BAR_H + 8;
  BUILD_ORDER.forEach((type, i) => {
    cards.push({ type, x: 12 + i * 210, y, w: 200, h: BAR_H - 16 });
  });
  return cards;
}

export function panelRect() {
  return { x: 896, y: HUD_H + 10, w: 372, h: 560 };
}

export function titleButtons() {
  return [
    { id: 'start', x: 490, y: 408, w: 300, h: 56, label: 'MULAI BERDAGANG' },
    { id: 'how', x: 540, y: 478, w: 200, h: 40, label: 'Cara Bermain' },
  ];
}

export function plotAt(x, y) {
  for (let i = 0; i < PLOTS.length; i++) {
    const p = PLOTS[i];
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return { ...p, index: i };
  }
  return null;
}

// ---- drawing helpers ----
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function button(ctx, b, active) {
  ctx.fillStyle = active ? '#e8a33d' : '#24365e';
  rr(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  ctx.strokeStyle = active ? '#ffe066' : '#3a5280';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 13, active ? '#1a1206' : '#f5eeda', 'center');
}

// ---- background ----
function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#0a1430');
  g.addColorStop(0.45, '#16224e');
  g.addColorStop(1, '#1d2f57');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const t = state.titleT;
  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + s.p));
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Moon.
  ctx.fillStyle = '#f7efc8';
  ctx.beginPath();
  ctx.arc(1150, 92, 30, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#e8dfae';
  ctx.beginPath();
  ctx.arc(1140, 86, 6, 0, 6.29);
  ctx.arc(1160, 100, 4, 0, 6.29);
  ctx.fill();
  // Field.
  ctx.fillStyle = '#1c3320';
  ctx.fillRect(0, HUD_H, CANVAS_W, CANVAS_H - HUD_H - BAR_H);
  ctx.fillStyle = '#224026';
  for (let i = 0; i < 40; i++) {
    const gx = (i * 173) % CANVAS_W;
    const gy = HUD_H + 20 + ((i * 97) % 520);
    ctx.fillRect(gx, gy, 26, 4);
  }
  // Lane.
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(LANE.x, LANE.y, LANE.w, LANE.h);
  ctx.fillStyle = '#565d6d';
  for (let x = 20; x < CANVAS_W; x += 64) ctx.fillRect(x, LANE.y + 35, 34, 5);
  // Gate arch on the left.
  ctx.fillStyle = '#8f2f26';
  ctx.fillRect(0, LANE.y - 6, 58, 10);
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(0, LANE.y - 6, 58, 3);
  text(ctx, 'GATE', 29, LANE.y + 58, 11, '#ffe08a', 'center', '700');
  // String lights across the field.
  drawLights(ctx, 0, 96, CANVAS_W, 150, t);
  drawLights(ctx, 0, 300, CANVAS_W, 352, t + 2);
}

function drawLights(ctx, x0, y0, x1, y1, t) {
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, y1, x1, y0);
  ctx.stroke();
  const cols = ['#ff5d5d', '#ffd34d', '#7fd4ff', '#9dff8a', '#ff9ecf'];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = x0 + (x1 - x0) * u;
    const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * y1 + u * u * y0;
    const glow = 0.75 + 0.25 * Math.sin(t * 2 + i);
    ctx.globalAlpha = glow;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.arc(x, y + 5, 4.5, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- buildings & people ----
function drawBuilding(ctx, plot, state) {
  const b = plot.building;
  const def = BUILDINGS[b.type];
  const { x, y, w, h } = plot;
  // Stall base.
  ctx.fillStyle = def.dark;
  rr(ctx, x + 4, y + 18, w - 8, h - 22, 8);
  ctx.fill();
  ctx.fillStyle = def.color;
  rr(ctx, x + 8, y + 34, w - 16, h - 42, 6);
  ctx.fill();
  // Awning stripes.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? def.accent : '#fff8e6';
    ctx.fillRect(x + 8 + i * ((w - 16) / 5), y + 18, (w - 16) / 5, 16);
  }
  ctx.fillStyle = def.dark;
  ctx.fillRect(x + 8, y + 34, w - 16, 3);
  if (b.type === 'panggung') {
    // Stage: curtains + music notes.
    ctx.fillStyle = '#2a1a3a';
    ctx.fillRect(x + 14, y + 40, w - 28, h - 52);
    ctx.fillStyle = def.accent;
    text(ctx, '♪ ♫ ♪', x + w / 2, y + 62, 22, def.accent, 'center');
    text(ctx, 'LIVE', x + w / 2, y + 88, 15, '#fff', 'center', '800');
  } else {
    // Counter + goods.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 14, y + h - 30, w - 28, 14);
    text(ctx, def.short, x + w / 2, y + 52, 15, '#fff', 'center', '800');
    text(ctx, `$${sellPrice(b.type, b.level)} / org`, x + w / 2, y + 72, 11, '#fff8e6', 'center');
    // Level pips.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < b.level ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(x + w / 2 - 16 + i * 16, y + h - 12, 5, 0, 6.29);
      ctx.fill();
    }
  }
  // Sign with name.
  ctx.fillStyle = 'rgba(10,14,28,0.85)';
  rr(ctx, x + 6, y - 6, w - 12, 20, 6);
  ctx.fill();
  text(ctx, def.name, x + w / 2, y + 4, 11, '#ffe08a', 'center', '700');
  // Serving progress.
  if (b.serving) {
    const total = 1;
    const frac = Math.max(0, Math.min(1, 1 - b.serveT / 6));
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + 20, y + h + 2, w - 40, 6);
    ctx.fillStyle = '#7dff8a';
    ctx.fillRect(x + 20, y + h + 2, (w - 40) * frac, 6);
    void total;
  }
  // Earned tag.
  if (b.earned > 0) text(ctx, `$${b.earned}`, x + w - 8, y + h - 34, 11, '#ffe066', 'right', '700');
}

function drawPlot(ctx, plot, state) {
  const { x, y, w, h } = plot;
  if (!plot.building) {
    const ghost = state.buildChoice && state.selectedPlot === plot.index;
    ctx.strokeStyle = ghost ? '#ffe066' : 'rgba(255,255,255,0.35)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = ghost ? 3 : 2;
    rr(ctx, x + 6, y + 6, w - 12, h - 12, 10);
    ctx.stroke();
    ctx.setLineDash([]);
    if (ghost) {
      const def = BUILDINGS[state.buildChoice];
      ctx.fillStyle = 'rgba(255,224,102,0.18)';
      rr(ctx, x + 6, y + 6, w - 12, h - 12, 10);
      ctx.fill();
      text(ctx, def.name, x + w / 2, y + h / 2 - 8, 14, '#ffe066', 'center', '800');
      text(ctx, money(def.cost), x + w / 2, y + h / 2 + 12, 13, '#fff', 'center');
    } else {
      text(ctx, '＋ Plot kosong', x + w / 2, y + h / 2, 13, 'rgba(255,255,255,0.55)', 'center');
    }
    return;
  }
  drawBuilding(ctx, plot, state);
  // Queue dots.
  const b = plot.building;
  b.queue.forEach((id, i) => {
    const c = state.customers.find((x) => x.id === id);
    if (!c || c.state === 'serve') return;
    const spot = { x: plot.x + plot.w / 2 - 30 + i * 26, y: plot.y < 300 ? plot.y + plot.h + 26 : plot.y - 22 };
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y + 12, 9, 0, 6.29);
    ctx.fill();
  });
}

function drawPerson(ctx, x, y, skin, shirt, bob, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 11, 4, 0, 0, 6.29);
  ctx.fill();
  const by = y + Math.sin(bob) * 1.5;
  ctx.fillStyle = shirt;
  rr(ctx, x - 8, by - 2, 16, 18, 6);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(x, by - 9, 8, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#26221c';
  ctx.beginPath();
  ctx.arc(x, by - 11, 8, Math.PI, 0);
  ctx.fill();
  if (label) text(ctx, label, x, by - 24, 10, '#fff', 'center', '700');
}

function drawThought(ctx, x, y, s) {
  const w = Math.min(190, 12 + s.length * 6.4);
  ctx.fillStyle = '#fffdf5';
  rr(ctx, x - w / 2, y - 52, w, 26, 9);
  ctx.fill();
  ctx.fillStyle = '#fffdf5';
  ctx.beginPath();
  ctx.arc(x - 8, y - 26, 5, 0, 6.29);
  ctx.arc(x - 14, y - 19, 3, 0, 6.29);
  ctx.fill();
  text(ctx, s, x, y - 39, 11, '#33302a', 'center');
}

function drawStaff(ctx, s, state) {
  const def = STAFF_TYPES[s.kind];
  const label = s.kind === 'kasir' ? 'Kasir' : s.kind === 'bersih' ? 'Bersih' : 'Satpam';
  drawPerson(ctx, s.x, s.y, '#e8b07d', def.color, state.titleT * 3 + s.id, null);
  // Hat.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(s.x, s.y - 11, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = def.color;
  ctx.fillRect(s.x - 8, s.y - 12, 16, 3);
  text(ctx, label, s.x, s.y - 26, 10, '#fff', 'center', '700');
}

// ---- HUD & bars ----
function drawHud(ctx, state) {
  ctx.fillStyle = '#10182e';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.fillStyle = '#2c3f66';
  ctx.fillRect(0, HUD_H - 2, CANVAS_W, 2);
  text(ctx, '🎪 Pasar Malam Tycoon', 16, 30, 19, '#ffe066', 'left', '800');
  text(ctx, money(state.money), 300, 30, 22, state.money < 0 ? '#ff7b6b' : '#7dff8a', 'left', '800');
  text(ctx, `Hari ${state.day}/${MAX_DAY} · ${dayOfWeek(state.day)}`, 540, 22, 14, '#f5eeda');
  text(ctx, `${clockLabel(state.dayTime)} · ${WEATHER[state.weather].label}${state.weekend ? ' · Akhir pekan!' : ''}${state.festival ? ' · FESTIVAL!' : ''}`, 540, 42, 12, '#b9c6e8');
  // Reputation stars.
  const stars = reputationStars(state.rep);
  for (let i = 0; i < 5; i++) {
    text(ctx, i < stars ? '★' : '☆', 400 + i * 16, 30, 16, i < stars ? '#ffe066' : '#4a5a80', 'left');
  }
  text(ctx, `Rep ${Math.round(state.rep)}`, 486, 30, 12, '#b9c6e8');
  for (const b of hudButtons(state)) {
    const active = (b.id === 'build' && state.panel === 'build') ||
      (b.id === 'staff' && state.panel === 'staff') ||
      (b.id === 'ledger' && state.panel === 'ledger') ||
      (b.id === 'pause' && state.paused) ||
      ((b.id === 'speed1' && state.speed === 1) || (b.id === 'speed2' && state.speed === 2) || (b.id === 'speed3' && state.speed === 3));
    button(ctx, b, active);
  }
  if (state.messageT > 0) {
    ctx.fillStyle = 'rgba(16,24,46,0.92)';
    rr(ctx, CANVAS_W / 2 - 220, HUD_H + 8, 440, 34, 8);
    ctx.fill();
    text(ctx, state.message, CANVAS_W / 2, HUD_H + 25, 13, '#ffe066', 'center');
  }
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#10182e';
  ctx.fillRect(0, CANVAS_H - BAR_H, CANVAS_W, BAR_H);
  ctx.fillStyle = '#2c3f66';
  ctx.fillRect(0, CANVAS_H - BAR_H, CANVAS_W, 2);
  if (state.panel === 'build') {
    for (const card of buildCards(state)) {
      const def = BUILDINGS[card.type];
      const locked = state.day < def.unlockDay;
      const afford = state.money >= def.cost;
      const chosen = state.buildChoice === card.type;
      ctx.fillStyle = chosen ? '#3d2f10' : locked ? '#1a2238' : '#1d2c50';
      rr(ctx, card.x, card.y, card.w, card.h, 8);
      ctx.fill();
      ctx.strokeStyle = chosen ? '#ffe066' : '#3a5280';
      ctx.lineWidth = chosen ? 2.5 : 1.5;
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.fillRect(card.x + 10, card.y + 10, 26, 26);
      text(ctx, def.short, card.x + 44, card.y + 16, 13, locked ? '#8a94b0' : '#fff', 'left', '800');
      text(ctx, locked ? `Buka hari ${def.unlockDay}` : money(def.cost), card.x + 44, card.y + 34, 12, afford ? '#7dff8a' : '#ff7b6b', 'left', '700');
      text(ctx, def.desc, card.x + 10, card.y + 52, 10.5, '#b9c6e8');
    }
  } else {
    const served = state.stats.served;
    const built = buildingCount(state);
    text(ctx, `Lapak: ${built}/12   ·   Pengunjung dilayani: ${served}   ·   Uang masuk hari ini: ${money(state.today.revenue)}   ·   Tekan B untuk membangun, S untuk staf, L untuk laporan`, 16, CANVAS_H - BAR_H / 2, 13, '#b9c6e8');
    text(ctx, 'Klik pengunjung untuk melihat pikirannya', CANVAS_W - 16, CANVAS_H - BAR_H / 2, 12, '#8a94b0', 'right');
  }
}

function drawPlotPanel(ctx, state) {
  const plot = state.plots[state.selectedPlot];
  const p = panelRect();
  ctx.fillStyle = 'rgba(10,14,28,0.92)';
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#3a5280';
  ctx.stroke();
  if (!plot || !plot.building) {
    text(ctx, 'Plot Kosong', p.x + 16, p.y + 22, 17, '#ffe066', 'left', '800');
    text(ctx, 'Pilih jenis lapak di menu Bangun, lalu klik plot ini.', p.x + 16, p.y + 60, 12, '#b9c6e8');
  } else {
    const b = plot.building;
    const def = BUILDINGS[b.type];
    text(ctx, def.name, p.x + 16, p.y + 22, 17, '#ffe066', 'left', '800');
    text(ctx, `Level ${b.level} / 3`, p.x + 16, p.y + 48, 13, '#fff');
    text(ctx, def.desc, p.x + 16, p.y + 72, 12, '#b9c6e8');
    text(ctx, `Harga jual: ${money(sellPrice(b.type, b.level))} per pelanggan`, p.x + 16, p.y + 104, 13, '#f5eeda');
    text(ctx, `Upkeep: ${money(upkeepCost(b.type, b.level))}/hari`, p.x + 16, p.y + 128, 13, '#f5eeda');
    text(ctx, `Uang masuk lapak ini: ${money(b.earned)}`, p.x + 16, p.y + 152, 13, '#7dff8a');
    text(ctx, `Mengantre sekarang: ${b.queue.length} orang`, p.x + 16, p.y + 176, 13, '#f5eeda');
    if (b.level < 3) {
      const cost = upgradeCost(b.type, b.level + 1);
      text(ctx, `Naik ke level ${b.level + 1}: lebih cepat 35%, harga +$1.`, p.x + 16, p.y + 216, 12, '#b9c6e8');
      const afford = state.money >= cost;
      ctx.fillStyle = afford ? '#2f7d3a' : '#333d55';
      rr(ctx, p.x + 16, p.y + 300, p.w - 32, 36, 8);
      ctx.fill();
      text(ctx, `⬆ Naik Level — ${money(cost)}`, p.x + p.w / 2, p.y + 318, 14, '#fff', 'center', '700');
    } else {
      text(ctx, 'Sudah level maksimal.', p.x + 16, p.y + 216, 12, '#b9c6e8');
      ctx.fillStyle = '#333d55';
      rr(ctx, p.x + 16, p.y + 300, p.w - 32, 36, 8);
      ctx.fill();
      text(ctx, '⬆ Level Maksimal', p.x + p.w / 2, p.y + 318, 14, '#8a94b0', 'center', '700');
    }
    ctx.fillStyle = '#8f2f26';
    rr(ctx, p.x + 16, p.y + 344, p.w - 32, 36, 8);
    ctx.fill();
    text(ctx, `Bongkar Lapak (kembali ${money(Math.round(def.cost * 0.3))})`, p.x + p.w / 2, p.y + 362, 14, '#fff', 'center', '700');
  }
  ctx.fillStyle = '#8f2f26';
  rr(ctx, p.x + p.w - 92, p.y + p.h - 40, 80, 28, 6);
  ctx.fill();
  text(ctx, 'Tutup ✕', p.x + p.w - 52, p.y + p.h - 26, 12, '#fff', 'center', '700');
}

// ---- panels ----
function drawStaffPanel(ctx, state) {
  const p = panelRect();
  ctx.fillStyle = 'rgba(10,14,28,0.92)';
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#3a5280';
  ctx.stroke();
  text(ctx, 'Staf Pasar', p.x + 16, p.y + 22, 17, '#ffe066', 'left', '800');
  text(ctx, 'Gaji dibayar tiap malam. Klik untuk merekrut / memecat.', p.x + 16, p.y + 44, 11, '#b9c6e8');
  let y = p.y + 70;
  for (const kind of STAFF_ORDER) {
    const def = STAFF_TYPES[kind];
    const n = staffCount(state, kind);
    ctx.fillStyle = '#1d2c50';
    rr(ctx, p.x + 12, y, p.w - 24, 86, 8);
    ctx.fill();
    ctx.fillStyle = def.color;
    ctx.fillRect(p.x + 22, y + 10, 22, 22);
    text(ctx, `${def.name} — ${money(def.wage)}/hari`, p.x + 54, y + 16, 13, '#fff', 'left', '800');
    text(ctx, def.desc, p.x + 22, y + 44, 11, '#b9c6e8');
    text(ctx, `Dimiliki: ${n}${kind === 'kasir' ? ' / 2' : ' / 1'}`, p.x + 22, y + 66, 11, '#ffe08a');
    const canHire = (kind === 'kasir' ? n < 2 : n < 1) && state.money >= def.wage;
    ctx.fillStyle = canHire ? '#2f7d3a' : '#333d55';
    rr(ctx, p.x + p.w - 96, y + 50, 84, 28, 6);
    ctx.fill();
    text(ctx, 'Rekrut', p.x + p.w - 54, y + 64, 12, canHire ? '#fff' : '#8a94b0', 'center', '700');
    y += 96;
  }
  y += 6;
  text(ctx, 'Staf aktif:', p.x + 16, y, 13, '#ffe066', 'left', '800');
  y += 22;
  if (state.staff.length === 0) text(ctx, 'Belum ada staf. Rekrut untuk mempercepat layanan.', p.x + 16, y, 12, '#b9c6e8');
  for (const s of state.staff) {
    text(ctx, `• ${s.name} — ${STAFF_TYPES[s.kind].name} (${money(s.wage)}/hari)`, p.x + 16, y, 12, '#f5eeda');
    ctx.fillStyle = '#8f2f26';
    rr(ctx, p.x + p.w - 80, y - 12, 64, 22, 5);
    ctx.fill();
    text(ctx, 'Pecat', p.x + p.w - 48, y - 1, 11, '#fff', 'center', '700');
    y += 24;
  }
  ctx.fillStyle = '#8f2f26';
  rr(ctx, p.x + p.w - 92, p.y + p.h - 40, 80, 28, 6);
  ctx.fill();
  text(ctx, 'Tutup ✕', p.x + p.w - 52, p.y + p.h - 26, 12, '#fff', 'center', '700');
}

function drawCustomerPanel(ctx, state) {
  const c = state.customers.find((x) => x.id === state.selectedCustomer);
  const p = panelRect();
  ctx.fillStyle = 'rgba(10,14,28,0.92)';
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#3a5280';
  ctx.stroke();
  if (!c) {
    text(ctx, 'Pengunjung', p.x + 16, p.y + 22, 17, '#ffe066', 'left', '800');
    text(ctx, 'Klik seorang pengunjung di pasar untuk melihat pikiran dan dompetnya.', p.x + 16, p.y + 60, 12, '#b9c6e8');
  } else {
    text(ctx, c.name + (c.critic ? ' ★ Kritikus' : ''), p.x + 16, p.y + 22, 17, '#ffe066', 'left', '800');
    drawPerson(ctx, p.x + 40, p.y + 80, c.skin, c.shirt, 0, null);
    const need = NEEDS[c.need];
    text(ctx, `Keinginan: ${need.label}`, p.x + 80, p.y + 66, 13, '#fff');
    text(ctx, `Dompet: ${money(c.wallet)}`, p.x + 80, p.y + 88, 13, '#7dff8a');
    text(ctx, `Kesabaran: ${Math.max(0, Math.round(c.patience))} dtk`, p.x + 80, p.y + 110, 13, c.patience < c.maxPatience * 0.3 ? '#ff7b6b' : '#f5eeda');
    const happy = c.happiness >= 70 ? 'Senang 😊' : c.happiness >= 45 ? 'Biasa saja' : 'Kesal';
    text(ctx, `Perasaan: ${happy}`, p.x + 16, p.y + 140, 13, '#f5eeda');
    text(ctx, `Status: ${c.state === 'serve' ? 'Sedang dilayani' : c.state === 'seek' ? 'Mengantre' : c.state === 'browse' ? 'Melihat-lihat' : c.state === 'leave' ? 'Pulang' : 'Masuk pasar'}`, p.x + 16, p.y + 164, 12, '#b9c6e8');
    const thought = c.thoughtT > 0 ? c.thought : '...';
    ctx.fillStyle = '#fffdf5';
    rr(ctx, p.x + 16, p.y + 186, p.w - 32, 64, 10);
    ctx.fill();
    text(ctx, `💭 "${thought}"`, p.x + 28, p.y + 218, 13, '#33302a');
    text(ctx, 'Tips: antrean panjang membuat pelanggan pergi. Tambah lapak sejenis atau rekrut Kasir.', p.x + 16, p.y + 280, 12, '#b9c6e8');
  }
  ctx.fillStyle = '#8f2f26';
  rr(ctx, p.x + p.w - 92, p.y + p.h - 40, 80, 28, 6);
  ctx.fill();
  text(ctx, 'Tutup ✕', p.x + p.w - 52, p.y + p.h - 26, 12, '#fff', 'center', '700');
}

function drawLedger(ctx, state, title) {
  const x = 330, y = 84, w = 620, h = 520;
  ctx.fillStyle = 'rgba(6,10,22,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#131c36';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#3a5280';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title || `Laporan Hari ${state.day}`, x + w / 2, y + 30, 20, '#ffe066', 'center', '800');
  const rows = state.ledger.slice(-7);
  let ry = y + 66;
  text(ctx, 'Hari', x + 24, ry, 12, '#8a94b0', 'left', '700');
  text(ctx, 'Masuk', x + 150, ry, 12, '#8a94b0', 'right', '700');
  text(ctx, 'Biaya', x + 260, ry, 12, '#8a94b0', 'right', '700');
  text(ctx, 'Untung', x + 380, ry, 12, '#8a94b0', 'right', '700');
  text(ctx, 'Dilayani', x + 500, ry, 12, '#8a94b0', 'right', '700');
  ry += 24;
  ctx.strokeStyle = '#2c3f66';
  ctx.beginPath(); ctx.moveTo(x + 20, ry); ctx.lineTo(x + w - 20, ry); ctx.stroke();
  ry += 8;
  for (const row of rows) {
    const cost = row.upkeep + row.wages + row.rent;
    text(ctx, `Hari ${row.day}`, x + 24, ry + 12, 13, '#f5eeda');
    text(ctx, money(row.revenue), x + 150, ry + 12, 13, '#7dff8a', 'right');
    text(ctx, money(cost), x + 260, ry + 12, 13, '#ff9f8a', 'right');
    text(ctx, money(row.profit), x + 380, ry + 12, 13, row.profit >= 0 ? '#7dff8a' : '#ff7b6b', 'right', '700');
    text(ctx, `${row.served}/${row.customers}`, x + 500, ry + 12, 13, '#f5eeda', 'right');
    ry += 28;
  }
  // Bar chart of profits.
  const chartY = y + h - 184;
  const maxAbs = Math.max(50, ...rows.map((r) => Math.abs(r.profit)));
  text(ctx, 'Untung per hari', x + 24, chartY - 8, 12, '#8a94b0', 'left', '700');
  rows.forEach((row, i) => {
    const bx = x + 40 + i * 78;
    const bh = (Math.abs(row.profit) / maxAbs) * 90;
    ctx.fillStyle = row.profit >= 0 ? '#3fae5a' : '#e2574c';
    if (row.profit >= 0) ctx.fillRect(bx, chartY + 90 - bh, 44, bh);
    else ctx.fillRect(bx, chartY + 90, 44, bh);
    text(ctx, `H${row.day}`, bx + 22, chartY + 106, 11, '#b9c6e8', 'center');
  });
  ctx.strokeStyle = '#3a5280';
  ctx.beginPath(); ctx.moveTo(x + 24, chartY + 90); ctx.lineTo(x + w - 24, chartY + 90); ctx.stroke();
  const total = state.ledger.reduce((s, r) => s + r.profit, 0);
  text(ctx, `Total untung sejauh ini: ${money(total)}   ·   Uang sekarang: ${money(state.money)}`, x + w / 2, y + h - 56, 14, '#ffe066', 'center', '700');
  ctx.fillStyle = '#2f7d3a';
  rr(ctx, x + w / 2 - 90, y + h - 40, 180, 30, 8);
  ctx.fill();
  text(ctx, state.screen === 'ledger' ? 'Lanjut ke Hari Berikutnya ▶' : 'Tutup ✕', x + w / 2, y + h - 25, 13, '#fff', 'center', '700');
}

function drawHelp(ctx) {
  const x = 340, y = 110, w = 600, h = 460;
  ctx.fillStyle = 'rgba(6,10,22,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#131c36';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#3a5280';
  ctx.stroke();
  text(ctx, 'Cara Bermain', x + w / 2, y + 32, 20, '#ffe066', 'center', '800');
  const lines = [
    'Bangun lapak di plot kosong (B), lalu pengunjung datang sendiri.',
    'Setiap lapak melayani satu kebutuhan: lapar, haus, ngemil, main, belanja.',
    'Klik pengunjung untuk membaca pikirannya — antrean panjang bikin mereka pergi.',
    'Naikkan level lapak (klik lapak) supaya lebih cepat dan lebih mahal.',
    'Rekrut staf (S): Kasir mempercepat layanan, Tukang Bersih menyapu sampah,',
    'Satpam membuat pelanggan lebih sabar.',
    'Setiap malam ada laporan untung-rugi. Sewa lapak $15/hari.',
    'Hujan mengurangi pengunjung; akhir pekan dan festival melipatgandakan mereka.',
    'Hari ke-5: kritikus kuliner datang. Hari ke-10: festival besar.',
    'Bertahan 30 hari dan kumpulkan $5.000 untuk jadi Raja Pasar Malam!',
    '',
    'Tombol: B bangun · S staf · L laporan · Spasi jeda · 1/2/3 kecepatan · M suara',
  ];
  lines.forEach((ln, i) => text(ctx, ln, x + 30, y + 74 + i * 26, 13, '#e8e4d8'));
  ctx.fillStyle = '#2f7d3a';
  rr(ctx, x + w / 2 - 60, y + h - 48, 120, 32, 8);
  ctx.fill();
  text(ctx, 'Tutup ✕', x + w / 2, y + h - 32, 13, '#fff', 'center', '700');
}

// ---- full screens ----
function drawTitle(ctx, state) {
  drawSky(ctx, state);
  ctx.fillStyle = 'rgba(6,10,22,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, '🎪', CANVAS_W / 2, 150, 64, '#fff', 'center');
  text(ctx, 'PASAR MALAM', CANVAS_W / 2, 230, 58, '#ffe066', 'center', '800');
  text(ctx, 'T Y C O O N', CANVAS_W / 2, 282, 30, '#7fd4ff', 'center', '800');
  text(ctx, 'Bangun lapak, layani pengunjung, dan jadilah Raja Pasar Malam dalam 30 hari.', CANVAS_W / 2, 330, 16, '#f5eeda', 'center');
  text(ctx, 'Uang awal $500 · Sewa $15/hari · Kritikus datang hari ke-5', CANVAS_W / 2, 356, 13, '#b9c6e8', 'center');
  for (const b of titleButtons()) {
    ctx.fillStyle = b.id === 'start' ? '#e8a33d' : '#24365e';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.id === 'start' ? 17 : 14, b.id === 'start' ? '#1a1206' : '#f5eeda', 'center', '800');
  }
  text(ctx, 'Game orisinal — dibuat dengan tangan untuk make.fun', CANVAS_W / 2, 560, 12, '#8a94b0', 'center');
}

function drawGameOver(ctx, state) {
  drawSky(ctx, state);
  ctx.fillStyle = 'rgba(6,10,22,0.7)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, state.screen === 'victory' ? '🏆 RAJA PASAR MALAM!' : '💸 PASAR TUTUP', CANVAS_W / 2, 220, 44, '#ffe066', 'center', '800');
  text(ctx, state.over || '', CANVAS_W / 2, 290, 17, '#f5eeda', 'center');
  const total = state.ledger.reduce((s, r) => s + r.profit, 0);
  text(ctx, `Total untung: ${money(total)} · Pengunjung dilayani: ${state.stats.served} · Lapak dibangun: ${state.stats.built}`, CANVAS_W / 2, 330, 14, '#b9c6e8', 'center');
  if (state.screen === 'victory') {
    text(ctx, `Peringkat akhir: ${rankFor(total, state.money)}`, CANVAS_W / 2, 366, 16, '#7dff8a', 'center', '700');
  }
  ctx.fillStyle = '#e8a33d';
  rr(ctx, 490, 410, 300, 52, 10);
  ctx.fill();
  text(ctx, 'MAIN LAGI', 640, 436, 17, '#1a1206', 'center', '800');
}

export function draw(ctx, state) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.screen === 'gameover' || state.screen === 'victory') {
    drawGameOver(ctx, state);
    return;
  }
  drawSky(ctx, state);
  for (const plot of state.plots) drawPlot(ctx, plot, state);
  // Litter.
  for (const l of state.litter) {
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath();
    ctx.arc(l.x, l.y, 3.5, 0, 6.29);
    ctx.fill();
  }
  // Sparks (coin burst).
  for (const s of state.sparks) {
    const a = 1 - s.t / 0.5;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe066';
    for (let i = 0; i < s.n; i++) {
      const ang = (i / s.n) * 6.28;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(ang) * s.t * 60, s.y + Math.sin(ang) * s.t * 40, 3, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const s of state.staff) drawStaff(ctx, s, state);
  for (const c of state.customers) {
    drawPerson(ctx, c.x, c.y, c.skin, c.shirt, state.titleT * 4 + c.id * 1.7, null);
    if (c.id === state.selectedCustomer) {
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 18, 0, 6.29);
      ctx.stroke();
    }
    if (c.thoughtT > 0 && c.thought) drawThought(ctx, c.x, c.y - 6, c.thought);
  }
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
    text(ctx, f.text, f.x, f.y, 15, f.color, 'center', '800');
    ctx.globalAlpha = 1;
  }
  drawHud(ctx, state);
  drawBottomBar(ctx, state);
  if (state.panel === 'staff') drawStaffPanel(ctx, state);
  if (state.panel === 'customer') drawCustomerPanel(ctx, state);
  if (state.panel === 'plot') drawPlotPanel(ctx, state);
  if (state.panel === 'help') drawHelp(ctx);
  if (state.panel === 'ledger' || state.screen === 'ledger') {
    drawLedger(ctx, state, state.screen === 'ledger' ? `Laporan Hari ${state.day - 1} — Malam Tiba` : 'Laporan Keuangan');
  }
}

export function ledgerCloseRect() {
  return { x: 330 + 310 - 90, y: 84 + 520 - 40, w: 180, h: 30 };
}
export function helpCloseRect() {
  return { x: 340 + 300 - 60, y: 110 + 460 - 48, w: 120, h: 32 };
}
export function panelCloseRect() {
  const p = panelRect();
  return { x: p.x + p.w - 92, y: p.y + p.h - 40, w: 80, h: 28 };
}
export function restartRect() {
  return { x: 490, y: 410, w: 300, h: 52 };
}

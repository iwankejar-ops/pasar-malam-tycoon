// Pasar Malam Tycoon — tuning and definitions.
// Original night-market tycoon: build stalls on a field, serve visitors,
// hire staff, watch the ledger. All names, art and sounds are our own.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const HUD_H = 60;
export const BAR_H = 80;
export const DAY_SECONDS = 75;
export const START_MONEY = 500;
export const DAILY_RENT = 15;
export const MAX_DAY = 30;
export const PLOT_W = 160;
export const PLOT_H = 118;

// Plot grid: 2 rows x 6 columns along the central lane.
export const PLOTS = [];
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 6; col++) {
    PLOTS.push({
      index: row * 6 + col,
      x: 92 + col * 186,
      y: row === 0 ? 128 : 428,
      w: PLOT_W,
      h: PLOT_H,
    });
  }
}
export const LANE = { x: 0, y: 330, w: CANVAS_W, h: 76 };
export const GATE = { x: 0, y: 330, w: 64, h: 76 };

// Building types. serve = seconds to serve one customer at level 1.
// appeal = how strongly the stall pulls wandering visitors.
export const BUILDINGS = {
  sate: {
    name: 'Warung Sate',
    short: 'Sate',
    cost: 120,
    price: 6,
    serve: 4,
    upkeep: 3,
    need: 'food',
    color: '#e2574c',
    dark: '#8f2f26',
    accent: '#ffb347',
    desc: 'Sate ayam & kambing. Laris!',
    unlockDay: 1,
  },
  esteh: {
    name: 'Es Teh Manis',
    short: 'Es Teh',
    cost: 80,
    price: 3,
    serve: 2,
    upkeep: 2,
    need: 'drink',
    color: '#2fa8a0',
    dark: '#17655f',
    accent: '#ffe08a',
    desc: 'Segar dan cepat. Haus? Beli!',
    unlockDay: 1,
  },
  gorengan: {
    name: 'Gorengan Mak Yah',
    short: 'Gorengan',
    cost: 100,
    price: 4,
    serve: 3,
    upkeep: 2,
    need: 'snack',
    color: '#d99a2b',
    dark: '#8a5c10',
    accent: '#fff1c4',
    desc: 'Bakwan & pisang goreng.',
    unlockDay: 1,
  },
  kaleng: {
    name: 'Lempar Kaleng',
    short: 'Kaleng',
    cost: 150,
    price: 5,
    serve: 5,
    upkeep: 4,
    need: 'game',
    color: '#7b61c9',
    dark: '#46347f',
    accent: '#c9b8ff',
    desc: 'Lempar kaleng, bikin betah.',
    unlockDay: 2,
  },
  souvenir: {
    name: 'Kios Souvenir',
    short: 'Souvenir',
    cost: 200,
    price: 9,
    serve: 6,
    upkeep: 5,
    need: 'goods',
    color: '#c94f8b',
    dark: '#7c2a52',
    accent: '#ffd3e8',
    desc: 'Souvenir mahal, untung besar.',
    unlockDay: 3,
  },
  panggung: {
    name: 'Panggung Musik',
    short: 'Panggung',
    cost: 350,
    price: 0,
    serve: 0,
    upkeep: 8,
    need: null,
    color: '#3f7d4e',
    dark: '#234d2c',
    accent: '#ffe066',
    desc: 'Musik live, pengunjung ramai.',
    unlockDay: 4,
  },
};
export const BUILD_ORDER = ['sate', 'esteh', 'gorengan', 'kaleng', 'souvenir', 'panggung'];

// Upgrade: cost is a share of base cost; speed +35% and price +$1 per level.
export function upgradeCost(type, level) {
  const base = BUILDINGS[type].cost;
  return Math.round(base * (level === 2 ? 0.6 : 1.2));
}
export function serveTime(type, level) {
  return BUILDINGS[type].serve / (1 + 0.35 * (level - 1));
}
export function sellPrice(type, level) {
  return BUILDINGS[type].price + (level - 1);
}
export function upkeepCost(type, level) {
  return BUILDINGS[type].upkeep + (level - 1);
}

export const NEEDS = {
  food: { label: 'lapar', weight: 0.3, color: '#ffb347' },
  drink: { label: 'haus', weight: 0.25, color: '#7fd4ff' },
  snack: { label: 'ngemil', weight: 0.2, color: '#ffd34d' },
  game: { label: 'main', weight: 0.15, color: '#c9b8ff' },
  goods: { label: 'belanja', weight: 0.1, color: '#ff9ecf' },
};

export const STAFF_TYPES = {
  kasir: {
    name: 'Kasir',
    wage: 25,
    desc: 'Layanan 25% lebih cepat di semua lapak.',
    color: '#4da3ff',
  },
  bersih: {
    name: 'Tukang Bersih',
    wage: 20,
    desc: 'Menyapu sampah. Pasar bersih, pengunjung senang.',
    color: '#7bc96f',
  },
  satpam: {
    name: 'Satpam',
    wage: 30,
    desc: 'Antrean tertib: pelanggan 25% lebih sabar.',
    color: '#ff9f43',
  },
};
export const STAFF_ORDER = ['kasir', 'bersih', 'satpam'];

export const FIRST_NAMES = [
  'Budi', 'Sari', 'Dewi', 'Agus', 'Rani', 'Joko', 'Putri', 'Bambang',
  'Lestari', 'Dedi', 'Maya', 'Rizky', 'Nina', 'Fajar', 'Wulan', 'Eko',
  'Ratna', 'Hendra', 'Tania', 'Yusuf', 'Ayu', 'Dian', 'Slamet', 'Intan',
];
export const LAST_NAMES = [
  'Santoso', 'Wijaya', 'Pratama', 'Kusuma', 'Rahmawati', 'Saputra',
  'Nugroho', 'Setiawan', 'Hidayat', 'Lestari', 'Gunawan', 'Puspita',
];

export const WEATHER = {
  cerah: { label: 'Cerah', spawn: 1.0, desc: 'Langit cerah, pasar ramai.' },
  gerimis: { label: 'Gerimis', spawn: 0.8, desc: 'Gerimis tipis, sebagian berteduh.' },
  hujan: { label: 'Hujan', spawn: 0.6, desc: 'Hujan deras! Minuman hangat laris.' },
};

export const CRITIC_DAY = 5;
export const FESTIVAL_DAY = 10;
export const VICTORY_MONEY = 5000;

export function dayOfWeek(day) {
  // Day 1 is a Monday.
  return ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'][(day - 1) % 7];
}
export function isWeekend(day) {
  const d = (day - 1) % 7;
  return d === 5 || d === 6;
}
export function clockLabel(dayTime) {
  // Market opens 18:00, closes 24:00.
  const total = 18 * 60 + (dayTime / DAY_SECONDS) * 360;
  const h = Math.floor(total / 60) % 24;
  const m = Math.floor(total % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
export function money(n) {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
}
export function rankFor(totalProfit, moneyNow) {
  if (moneyNow >= VICTORY_MONEY) return 'Raja Pasar Malam';
  if (totalProfit >= 2500) return 'Juragan Pasar';
  if (totalProfit >= 1000) return 'Pedagang Sukses';
  if (totalProfit >= 0) return 'Pedagang Keliling';
  return 'Pedagang Pemula';
}

'use strict';
/* ============================================================================
   MTB Garage 2.0 — мобильная веб-версия (HTML5 Canvas, без зависимостей)
   Работает офлайн (PWA), устанавливается ярлыком на экран телефона.
   ========================================================================== */

const W = 1200, H = 700, RIDE_H = 42, GRAV = 0.56, COMBO_TIME = 300, SPIN_FRAMES = 26;
const HOSPITAL_SECONDS = 2.0, HOSPITAL_FRAMES = 120;
const FIXED_DT = 1000 / 60;

/* ------------------------------- утилиты -------------------------------- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const mod = (t, p) => ((t % p) + p) % p;

function hexToRgb(h) {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
function rgbToHex(r, g, b) {
  const f = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + f(r) + f(g) + f(b);
}
function lerpColor(c1, c2, t) {
  t = clamp(t, 0, 1);
  const a = hexToRgb(c1), b = hexToRgb(c2);
  return rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}
function rnd(a, b = 0) {
  const v = Math.sin(a * 12.9898 + b * 78.233 + 0.123) * 43758.5453;
  return v - Math.floor(v);
}
function rot(px, py, ang) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  return [px * ca - py * sa, px * sa + py * ca];
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* ------------------------------ рельеф трасс ----------------------------- */
function terrainDirt(t) {
  const u = mod(t, 2400);
  let h = 470 + 50 * Math.sin(u / 2400 * 4 * Math.PI) + 20 * Math.sin(u / 2400 * 10 * Math.PI + 0.6);
  if (u >= 260 && u < 520) h -= 105 * Math.pow((u - 260) / 260, 1.8);
  else if (u >= 520 && u < 545) h -= 105;
  else if (u >= 545 && u < 820) h -= 105 * (1 - smoothstep((u - 545) / 275));
  if (u >= 1380 && u < 1630) h -= 130 * Math.pow((u - 1380) / 250, 2);
  else if (u >= 1630 && u < 1660) h -= 130;
  else if (u >= 1660 && u < 1960) h -= 130 * (1 - smoothstep((u - 1660) / 300));
  return h;
}
function terrainStreet(t) {
  const u = mod(t, 2600);
  if (u < 380) return 470;
  if (u < 580) return 470 + Math.min(4, Math.floor((u - 380) / 50)) * 22;
  if (u < 900) return 558;
  if (u < 1080) return 558 - 165 * Math.pow((u - 900) / 180, 1.9);
  if (u < 1100) return 393;
  if (u < 1280) return 393 + 127 * smoothstep((u - 1100) / 180);
  if (u < 1700) return 520;
  if (u < 2400) return 520 - 70 * Math.pow(Math.sin((u - 1700) / 700 * Math.PI), 2);
  return 520 - 50 * smoothstep((u - 2400) / 200);
}
function terrainAlpine(t) {
  const u = mod(t, 2800);
  if (u < 400) return 520 + 40 * smoothstep(u / 400);
  if (u < 700) return 560 - 230 * Math.pow((u - 400) / 300, 1.8);
  if (u < 725) return 330;
  if (u < 1050) return 330 + 240 * smoothstep((u - 725) / 325);
  if (u < 1450) return 570 - 32 * Math.pow(Math.sin((u - 1050) / 400 * 3 * Math.PI), 2);
  if (u < 1830) return 570 - 150 * smoothstep((u - 1450) / 380);
  if (u < 1860) return 420;
  if (u < 2150) return 420 + 160 * smoothstep((u - 1860) / 290);
  if (u < 2500) return 580 - 26 * Math.pow(Math.sin((u - 2150) / 350 * 3 * Math.PI), 2);
  return 580 - 60 * smoothstep((u - 2500) / 300);
}
function terrainCanyon(t) {
  const u = mod(t, 3000);
  if (u < 200) return 560 + 22 * Math.sin(u / 200 * Math.PI);
  if (u < 520) return 560 - 300 * Math.pow((u - 200) / 320, 1.8);
  if (u < 555) return 260;
  if (u < 950) return 260 + 330 * smoothstep((u - 555) / 395);
  if (u < 1400) return 590 - 34 * Math.pow(Math.sin((u - 950) / 450 * 3 * Math.PI), 2);
  if (u < 1720) return 590 - 290 * Math.pow((u - 1400) / 320, 1.8);
  if (u < 1750) return 300;
  if (u < 2100) return 300 + 280 * smoothstep((u - 1750) / 350);
  if (u < 2500) return 580 - 34 * Math.pow(Math.sin((u - 2100) / 400 * 3 * Math.PI), 2);
  if (u < 2800) return 580 - 60 * smoothstep((u - 2500) / 300);
  return 520 + 40 * smoothstep((u - 2800) / 200);
}
function terrainNight(t) {
  const u = mod(t, 2400);
  let h = 470 + 58 * Math.sin(u / 600 * 2 * Math.PI) + 22 * Math.sin(u / 200 * 2 * Math.PI + 0.5);
  if (u >= 900 && u < 1140) h -= 140 * Math.pow((u - 900) / 240, 1.9);
  else if (u >= 1140 && u < 1170) h -= 140;
  else if (u >= 1170 && u < 1460) h -= 140 * (1 - smoothstep((u - 1170) / 290));
  return h;
}
function terrainIce(t) {
  const u = mod(t, 2800);
  if (u < 500) return 460 + 100 * smoothstep(u / 500);
  if (u < 760) return 560 - 180 * Math.pow((u - 500) / 260, 1.8);
  if (u < 785) return 380;
  if (u < 1070) return 380 + 190 * smoothstep((u - 785) / 285);
  if (u < 1460) return 570 - 26 * Math.pow(Math.sin((u - 1070) / 390 * 3 * Math.PI), 2);
  if (u < 1760) return 570 - 170 * Math.pow((u - 1460) / 300, 1.8);
  if (u < 1790) return 400;
  if (u < 2070) return 400 + 175 * smoothstep((u - 1790) / 280);
  if (u < 2430) return 575 - 26 * Math.pow(Math.sin((u - 2070) / 360 * 3 * Math.PI), 2);
  return 575 - 115 * smoothstep((u - 2430) / 370);
}
function terrainVolcano(t) {
  const u = mod(t, 3000);
  if (u < 200) return 520 + 16 * Math.sin(u / 200 * Math.PI);
  if (u < 560) return 520 - 250 * Math.pow((u - 200) / 360, 1.85);
  if (u < 590) return 270;
  if (u < 920) return 270 + 320 * smoothstep((u - 590) / 330);
  if (u < 1300) return 590 - 30 * Math.pow(Math.sin((u - 920) / 380 * 3 * Math.PI), 2);
  if (u < 1650) return 590 - 210 * Math.pow((u - 1300) / 350, 1.8);
  if (u < 1680) return 380;
  if (u < 1980) return 380 + 205 * smoothstep((u - 1680) / 300);
  if (u < 2350) return 585 - 26 * Math.pow(Math.sin((u - 1980) / 370 * 3 * Math.PI), 2);
  if (u < 2700) return 585 - 85 * smoothstep((u - 2350) / 350);
  return 500 + 20 * smoothstep((u - 2700) / 300);
}
function terrainDesert(t) {
  const u = mod(t, 2800);
  if (u < 250) return 540 + 18 * Math.sin(u / 250 * Math.PI);
  if (u < 520) return 540 - 190 * Math.pow((u - 250) / 270, 1.8);
  if (u < 550) return 350;
  if (u < 900) return 350 + 220 * smoothstep((u - 550) / 350);
  if (u < 1250) return 570 - 30 * Math.pow(Math.sin((u - 900) / 350 * Math.PI), 2);
  if (u < 1600) return 570 - 170 * Math.pow((u - 1250) / 350, 1.8);
  if (u < 1630) return 400;
  if (u < 1900) return 400 + 180 * smoothstep((u - 1630) / 270);
  if (u < 2300) return 580 - 30 * Math.pow(Math.sin((u - 1900) / 400 * 3 * Math.PI), 2);
  if (u < 2600) return 580 - 80 * smoothstep((u - 2300) / 300);
  return 500 + 40 * smoothstep((u - 2600) / 200);
}
function terrainFactory(t) {
  const u = mod(t, 2600);
  if (u < 300) return 450;
  if (u < 420) return 450 - 70 * Math.pow((u - 300) / 120, 1.6);
  if (u < 460) return 380;
  if (u < 900) return 520;
  if (u < 1050) return 520 - 140 * Math.pow((u - 900) / 150, 1.7);
  if (u < 1070) return 380;
  if (u < 1230) return 380 + 140 * smoothstep((u - 1070) / 160);
  if (u < 1600) return 520;
  if (u < 1850) return 520 - 120 * Math.pow((u - 1600) / 250, 1.7);
  if (u < 1870) return 400;
  if (u < 2050) return 400 + 120 * smoothstep((u - 1870) / 180);
  if (u < 2400) return 520;
  return 520 - 70 * smoothstep((u - 2400) / 200);
}
function terrainBikepark(t) {
  const u = mod(t, 3200);
  if (u < 300) return 420 + 80 * smoothstep(u / 300);
  if (u < 620) return 500 - 170 * Math.pow((u - 300) / 320, 1.8);
  if (u < 650) return 330;
  if (u < 980) return 330 + 190 * smoothstep((u - 650) / 330);
  if (u < 1350) return 520 - 26 * Math.pow(Math.sin((u - 980) / 370 * 3 * Math.PI), 2);
  if (u < 1650) return 520 - 200 * Math.pow((u - 1350) / 300, 1.8);
  if (u < 1685) return 320;
  if (u < 2000) return 320 + 210 * smoothstep((u - 1685) / 315);
  if (u < 2350) return 530 - 26 * Math.pow(Math.sin((u - 2000) / 350 * 3 * Math.PI), 2);
  if (u < 2650) return 530 - 170 * Math.pow((u - 2350) / 300, 1.8);
  if (u < 2680) return 360;
  if (u < 2950) return 360 + 160 * smoothstep((u - 2680) / 270);
  return 520 - 100 * smoothstep((u - 2950) / 250);
}
function terrainFlat(t) {
  return 470;
}
function terrainExtreme(t) {
  const u = mod(t, 18000);
  if (u < 500) return 520;
  if (u < 1600) return 520 - 400 * smoothstep((u - 500) / 1100);
  if (u < 1900) return 120 - 260 * Math.pow((u - 1600) / 300, 1.35);
  if (u < 2100) return -140 + 520 * Math.pow((u - 1900) / 200, 0.85);
  if (u < 3000) return 380 + 240 * smoothstep((u - 2100) / 900);
  if (u < 4200) return 620;
  if (u < 5300) return 620 - 600 * smoothstep((u - 4200) / 1100);
  if (u < 5560) return 20 - 180 * Math.pow((u - 5300) / 260, 1.35);
  if (u < 5760) return -160 + 490 * Math.pow((u - 5560) / 200, 0.85);
  if (u < 6800) return 330 + 310 * smoothstep((u - 5760) / 1040);
  if (u < 8000) return 640;
  if (u < 9100) return 640 - 600 * smoothstep((u - 8000) / 1100);
  if (u < 9400) return 40 - 170 * Math.pow((u - 9100) / 300, 1.35);
  if (u < 9600) return -130 + 530 * Math.pow((u - 9400) / 200, 0.85);
  if (u < 10400) return 400 + 240 * smoothstep((u - 9600) / 800);
  if (u < 11600) return 640;
  if (u < 12700) return 640 - 580 * smoothstep((u - 11600) / 1100);
  if (u < 13000) return 60 - 230 * Math.pow((u - 12700) / 300, 1.35);
  if (u < 13200) return -170 + 510 * Math.pow((u - 13000) / 200, 0.85);
  if (u < 14300) return 340 + 280 * smoothstep((u - 13200) / 1100);
  if (u < 15500) return 620;
  if (u < 16800) return 620 - 480 * smoothstep((u - 15500) / 1300);
  if (u < 17100) return 140 - 230 * Math.pow((u - 16800) / 300, 1.35);
  if (u < 17300) return -90 + 430 * Math.pow((u - 17100) / 200, 0.85);
  return 340 + 180 * smoothstep((u - 17300) / 700);
}

/* ----------------------------- велосипеды --------------------------------- */
const RANKS = [
  { code: 'F', name: 'ДУРАЦКИЙ', color: '#94a3b8' },
  { code: 'E', name: 'СМЕШНОЙ', color: '#a3e635' },
  { code: 'D', name: 'СЛАБЫЙ', color: '#38bdf8' },
  { code: 'C', name: 'ТАК СЕБЕ', color: '#60a5fa' },
  { code: 'B', name: 'ОБЫЧНЫЙ', color: '#22c55e' },
  { code: 'A', name: 'КРЕПКИЙ', color: '#f59e0b' },
  { code: 'A+', name: 'КРУТОЙ', color: '#fb923c' },
  { code: 'S', name: 'ТОП', color: '#f43f5e' },
  { code: 'SS', name: 'ЛЕГЕНДА', color: '#e879f9' },
  { code: 'IMBA', name: 'ИМБОВЫЙ', color: '#facc15' },
];
const BIKES = [
  { id: 'trike', name: 'Детский трёхколёсный «Малыш»', short: 'МАЛЫШ', type: 'Трицикл (детский / 0 мм)', color: '#38bdf8', fork_color: '#f472b6', full_sus: false, dual_crown: false, ebike: false, style: 'trike', wb: 52.0, wr: 13.5, tire: 2.6, travel: 0, ha: 72, stanchion: '#94a3b8', accel: 0.34, jump: -10.5, spin: 0.035, max_impact: 0.55, max_vy: 8.0, vmax: 10.5, rank: 0, price: 0, desc: 'Трёхколёсный малыш с розовыми колёсами: разгон как у черепахи, прыжок с бордюра — уже подвиг, а любой дроп отправляет в больницу. Зато бесплатно и очень смешно!' },
  { id: 'grandma', name: 'Бабушкин «Ашан-байк»', short: 'АШАН-БАЙК', type: 'Городской хардтейл (корзина / 0 мм)', color: '#65a30d', fork_color: '#57534e', full_sus: false, dual_crown: false, ebike: false, style: 'city', basket: true, wb: 70.0, wr: 22.0, tire: 2.6, travel: 0, ha: 71, stanchion: '#a8a29e', accel: 0.38, jump: -11.8, spin: 0.021, max_impact: 0.65, max_vy: 11.5, vmax: 14.0, rank: 0, price: 0, desc: 'Тяжёлый стальной байк с корзиной для картошки и скрипящей цепью. Едет небыстро, прыгает еле-еле, зато бесплатный и с характером.' },
  { id: 'folder', name: 'Складной «Чемодан»', short: 'ЧЕМОДАН', type: 'Складной хардтейл (маленькие колёса / 40 мм)', color: '#ec4899', fork_color: '#1f2937', full_sus: false, dual_crown: false, ebike: false, style: 'folder', wb: 58.0, wr: 17.5, tire: 2.6, travel: 40, ha: 71, stanchion: '#cbd5e1', accel: 0.42, jump: -12.2, spin: 0.034, max_impact: 0.78, max_vy: 13.0, vmax: 17.5, rank: 1, price: 120, desc: 'Компактный складник: маленькие колёса быстро крутятся и дают хорошую крутку, но короткая база и слабая вилка прощают мало ошибок.' },
  { id: 'tandem', name: 'Тандем «Двое на скорости»', short: 'ТАНДЕМ', type: 'Тандем (двухместный / 60 мм)', color: '#f59e0b', fork_color: '#374151', full_sus: false, dual_crown: false, ebike: false, style: 'tandem', wb: 96.0, wr: 21.5, tire: 2.8, travel: 60, ha: 69, stanchion: '#cbd5e1', accel: 0.40, jump: -12.0, spin: 0.018, max_impact: 0.80, max_vy: 14.0, vmax: 19.5, rank: 1, price: 180, desc: 'Огромная база, второй руль и место для пассажира. Медленно разгоняется и неохотно крутится в воздухе, но на прямой держит приличную скорость.' },
  { id: 'bmx', name: 'BMX «Школьник»', short: 'ШКОЛЬНИК', type: 'BMX (жёсткий / 0 мм)', color: '#ef4444', fork_color: '#111827', full_sus: false, dual_crown: false, ebike: false, style: 'bmx', wb: 64.0, wr: 17.5, tire: 3.0, travel: 0, ha: 72, stanchion: '#94a3b8', accel: 0.50, jump: -14.8, spin: 0.036, max_impact: 0.86, max_vy: 12.5, vmax: 17.0, rank: 2, price: 260, desc: 'Лёгкий школьный BMX: бешеная крутка и высокий прыжок, но жёсткая рама и маленькие колёса не любят больших дропов.' },
  { id: 'auchan', name: 'Ашан-маунтин «Сосед-Спорт 300»', short: 'СОСЕД-300', type: 'Хардтейл (псевдо-МТБ / 80 мм)', color: '#0ea5e9', fork_color: '#1f2937', full_sus: false, dual_crown: false, ebike: false, style: 'xc', wb: 70.0, wr: 22.0, tire: 3.0, travel: 80, ha: 69, stanchion: '#94a3b8', accel: 0.45, jump: -12.8, spin: 0.023, max_impact: 0.95, max_vy: 14.8, vmax: 18.5, rank: 2, price: 340, desc: 'Дешёвый «горный» велосипед из супермаркета: тяжёлый, скрипучий, с 80 мм вилки. На асфальте ещё ничего, но на серьёзных дропах вилка сдаётся.' },
  { id: 'metropolis', name: 'NS Metropolis', short: 'METROPOLIS', type: 'Хардтейл (Street / Park)', color: '#a855f7', fork_color: '#111111', full_sus: false, dual_crown: false, ebike: false, style: 'street', wb: 72.0, wr: 22.3, tire: 3.1, travel: 80, ha: 70, stanchion: '#b6c2cf', accel: 0.56, jump: -14.8, spin: 0.032, max_impact: 0.98, max_vy: 16.5, vmax: 21.0, rank: 3, price: 450, desc: 'Городской хардтейл с заниженной посадкой и 80 мм вилкой. Максимальный разгон и безумная крутка, но большие дропы — не его стихия.' },
  { id: 'p3', name: 'Specialized P.3', short: 'P.3', type: 'Хардтейл (Dirt Jump / 100 мм)', color: '#f59e0b', fork_color: '#222222', full_sus: false, dual_crown: false, ebike: false, style: 'dj', wb: 73.0, wr: 22.5, tire: 3.2, travel: 100, ha: 69, stanchion: '#cbd5e1', accel: 0.54, jump: -14.6, spin: 0.029, max_impact: 1.05, max_vy: 17.5, vmax: 20.0, rank: 3, price: 550, desc: '100 мм спереди, жёсткий зад и заниженное седло. Высокий прыжок и быстрые флипы, но жёсткие приземления ломают вилку.' },
  { id: 'moonlander', name: 'Surly Moonlander', short: 'MOONLANDER', type: 'Фэтбайк (Rigid / шины 4.8")', color: '#f97316', fork_color: '#111827', full_sus: false, dual_crown: false, ebike: false, style: 'fat', wb: 79.0, wr: 25.0, tire: 8.0, travel: 0, ha: 68, stanchion: '#94a3b8', accel: 0.45, jump: -13.3, spin: 0.024, max_impact: 1.08, max_vy: 18.5, vmax: 21.2, rank: 4, price: 700, desc: 'Фэтбайк с шинами 4.8 дюйма: огромные колёса и толстая резина мягко глотают неровности, но жёсткая вилка и рама не любят высоких дропов.' },
  { id: 'epic', name: 'Specialized S-Works Epic', short: 'S-WORKS EPIC', type: 'Двухподвес (XC Race / 100 мм)', color: '#f8fafc', fork_color: '#0f172a', full_sus: true, dual_crown: false, ebike: false, style: 'xc', wb: 73.0, wr: 23.0, tire: 3.0, travel: 100, ha: 68, stanchion: '#cbd5e1', accel: 0.55, jump: -14.2, spin: 0.028, max_impact: 1.15, max_vy: 20.0, vmax: 23.6, rank: 4, price: 850, desc: 'Кросс-кантрийный карбоновый снаряд: 100 мм хода, крутой рулевой стакан и самая высокая максималка. Очень лёгкий — на жёстких дропах ломается первым.' },
  { id: 'stumpy', name: 'Specialized Stumpjumper EVO', short: 'STUMPY EVO', type: 'Двухподвес (Trail / 150 мм)', color: '#22c55e', fork_color: '#1e293b', full_sus: true, dual_crown: false, ebike: false, style: 'trail', wb: 76.5, wr: 23.0, tire: 3.4, travel: 150, ha: 65.5, stanchion: '#cbd5e1', accel: 0.50, jump: -14.0, spin: 0.026, max_impact: 1.26, max_vy: 22.0, vmax: 22.0, rank: 5, price: 1200, desc: 'Универсальный трейловый велосипед с 150 мм хода и лёгкой рамой. Отлично балансирует скорость, прыжок и мягкость подвески на любых трассах.' },
  { id: 'cargo', name: 'Карго-байк «Переезд»', short: 'ПЕРЕЕЗД', type: 'Грузовой хардтейл (короб / 60 мм)', color: '#d97706', fork_color: '#3f3f46', full_sus: false, dual_crown: false, ebike: false, style: 'cargo', wb: 90.0, wr: 22.0, tire: 3.8, travel: 60, ha: 68, stanchion: '#cbd5e1', accel: 0.50, jump: -13.4, spin: 0.016, max_impact: 1.18, max_vy: 21.8, vmax: 21.0, rank: 5, price: 1400, desc: 'Грузовой байк с огромным деревянным коробом на корме. Тяжёлый и неповоротливый, зато толстые шины и крепкая рама неожиданно хорошо держат дропы.' },
  { id: 'nomad', name: 'Santa Cruz Nomad', short: 'NOMAD', type: 'Двухподвес (Enduro / 170 мм)', color: '#06b6d4', fork_color: '#1e293b', full_sus: true, dual_crown: false, ebike: false, style: 'enduro', wb: 78.0, wr: 23.2, tire: 3.4, travel: 170, ha: 65, stanchion: '#eab308', accel: 0.49, jump: -13.8, spin: 0.025, max_impact: 1.28, max_vy: 23.5, vmax: 22.0, rank: 6, price: 1800, desc: '170 мм хода, современная длинная геометрия и низкий рулевой стакан. Золотая середина: быстрая, прыгучая и мягкая на дропах.' },
  { id: 'levo', name: 'Turbo Levo E-MTB', short: 'TURBO LEVO', type: 'Электро-эндуро (E-Bike 700Wh)', color: '#10b981', fork_color: '#0f172a', full_sus: true, dual_crown: false, ebike: true, style: 'ebike', wb: 79.0, wr: 23.5, tire: 3.6, travel: 160, ha: 65, stanchion: '#eab308', accel: 0.42, jump: -13.2, spin: 0.020, max_impact: 1.36, max_vy: 23.0, vmax: 22.0, rank: 6, price: 2200, desc: 'Режимы ECO / TRAIL / TURBO (клавиша V). Мотор и батарея в раме, зарядка при торможении, 160 мм хода и тяжёлый уверенный ход.' },
  { id: 'slash', name: 'Trek Slash 9.9', short: 'SLASH', type: 'Двухподвес (Enduro / 170 мм)', color: '#ef4444', fork_color: '#111827', full_sus: true, dual_crown: false, ebike: false, style: 'enduro', wb: 78.5, wr: 23.3, tire: 3.5, travel: 170, ha: 65, stanchion: '#eab308', accel: 0.46, jump: -13.7, spin: 0.024, max_impact: 1.35, max_vy: 24.0, vmax: 22.4, rank: 7, price: 2800, desc: 'Эндуро-ракета с 170 мм хода и настройкой под агрессивный спуск. Очень быстрая и стабильная, но на огромных дропах требует аккуратности.' },
  { id: 'demo8', name: 'Specialized Demo 8', short: 'DEMO 8', type: 'Двухподвес (Downhill / 200 мм)', color: '#e31b23', fork_color: '#111111', full_sus: true, dual_crown: true, ebike: false, style: 'dh', wb: 80.0, wr: 23.5, tire: 3.6, travel: 200, ha: 63, stanchion: '#f59e0b', accel: 0.44, jump: -13.2, spin: 0.022, max_impact: 1.42, max_vy: 26.5, vmax: 21.0, rank: 7, price: 3400, desc: 'Легенда даунхилла: 200 мм хода, двойная корона и длинная база. Прощает большие дропы, но на огромных горах при кривом приземлении подвеску можно пробить.' },
  { id: 'v10', name: 'Santa Cruz V10', short: 'V10', type: 'Двухподвес (Downhill / 215 мм)', color: '#facc15', fork_color: '#0f172a', full_sus: true, dual_crown: true, ebike: false, style: 'dh', wb: 81.0, wr: 23.6, tire: 3.8, travel: 215, ha: 62.5, stanchion: '#f59e0b', accel: 0.41, jump: -13.0, spin: 0.020, max_impact: 1.46, max_vy: 28.0, vmax: 22.0, rank: 8, price: 4500, desc: 'Флагманский даунхилльщик: 215 мм хода, двойная корона, самая длинная база и уверенная посадка. Держит гигантские дропы, но требует точного выравнивания в воздухе.' },
  { id: 'mastodon', name: 'ДХ-танк «Мастодонт»', short: 'МАСТОДОНТ', type: 'Двухподвес (Downhill / 230 мм)', color: '#7c3aed', fork_color: '#111827', full_sus: true, dual_crown: true, ebike: false, style: 'dh', wb: 83.0, wr: 24.2, tire: 4.0, travel: 230, ha: 62, stanchion: '#f59e0b', accel: 0.44, jump: -13.4, spin: 0.021, max_impact: 1.50, max_vy: 30.0, vmax: 23.0, rank: 8, price: 5200, desc: 'Тяжёлый даунхильный танк: 230 мм хода, широченные шины и бронебойная подвеска. Уверенно переваривает дропы, после которых обычный двухподвес едет в больницу.' },
  { id: 'photon', name: 'Имба «Фотон-X»', short: 'ФОТОН-X', type: 'Гипер-байк (IMBA / 260 мм)', color: '#22d3ee', fork_color: '#0f172a', full_sus: true, dual_crown: true, ebike: false, style: 'imba', glow: '#22d3ee', wb: 84.5, wr: 24.5, tire: 4.2, travel: 260, ha: 61, stanchion: '#fde047', accel: 0.60, jump: -15.6, spin: 0.033, max_impact: 1.70, max_vy: 34.0, vmax: 28.0, rank: 9, price: 9000, desc: 'Абсолютная имба: 260 мм хода, неоновое свечение и разгон, от которого сносит крышу. Огромный прыжок, безумная крутка и максималка, которой позавидует спорткар.' },
  { id: 'titan', name: 'Имба «Титан-Разрушитель»', short: 'ТИТАН', type: 'Гипер-байк (IMBA / 280 мм)', color: '#e5e7eb', fork_color: '#0f172a', full_sus: true, dual_crown: true, ebike: false, style: 'imba', glow: '#f97316', wb: 86.0, wr: 25.0, tire: 4.5, travel: 280, ha: 60.5, stanchion: '#fb923c', accel: 0.58, jump: -15.0, spin: 0.028, max_impact: 1.75, max_vy: 36.0, vmax: 27.0, rank: 9, price: 12000, desc: 'Самая дорогая и живучая имба: 280 мм хода, огненное свечение и титановая рама. Прощает почти любые приземления и превращает «Гигантские горы» в детскую площадку.' },
];
const E_MODES = [
  ['ECO', 0.14, 0.03, '#10b981'],
  ['TRAIL', 0.28, 0.08, '#3b82f6'],
  ['TURBO', 0.48, 0.18, '#f43f5e'],
];

/* -------------------------------- трассы ---------------------------------- */
const MAPS = [
  { name: 'Лесной дерт-парк', tag: 'Dirt Jump • лес', period: 2400, terrain: terrainDirt, bg: 'forest', weather: 'leaves', accent: '#84cc16', friction: 0.994, sky_top: '#0b1f33', sky_bottom: '#5b8fa8', ground: '#3a5a40', ground_far: '#6b8f7a', ground_dark: '#22382a', trail: '#8a5a36', trail_dark: '#7a4d2c', surface: '#d9b27c', dirt: ['#8a5a36', '#6b4423', '#c08a52'], desc: 'Мягкие дерты и трамплины среди сосен. Лучшее место, чтобы поймать первый бэкфлип.' },
  { name: 'Городской стрит-парк', tag: 'Street / Park • бетон', period: 2600, terrain: terrainStreet, bg: 'city', weather: null, accent: '#38bdf8', friction: 0.9935, sky_top: '#1b1035', sky_bottom: '#f08a5d', ground: '#3a3f4b', ground_far: '#6b7280', ground_dark: '#23262e', trail: '#7a7f87', trail_dark: '#6a6f77', surface: '#e2e8f0', dirt: ['#9ca3af', '#6b7280', '#e5e7eb'], desc: 'Лестницы, перила и кикеры в закатном городе. Держи скорость на плоскаче и гринди.' },
  { name: 'Горный фрирайд', tag: 'Freeride • альпы', period: 2800, terrain: terrainAlpine, bg: 'alpine', weather: 'snow', accent: '#93c5fd', friction: 0.994, sky_top: '#0f2a4a', sky_bottom: '#9fc5e8', ground: '#4b5563', ground_far: '#8a9bb0', ground_dark: '#2f3640', trail: '#6b6f78', trail_dark: '#5d6169', surface: '#e2e8f0', dirt: ['#6b7280', '#4b5563', '#cbd5e1'], desc: 'Длинные спуски, трамплины и каменные полки. Успевай довернуть байк до вката.' },
  { name: 'Каньон Rampage', tag: 'Big Air • каньон', period: 3000, terrain: terrainCanyon, bg: 'canyon', weather: 'dust', accent: '#f97316', friction: 0.994, sky_top: '#3b1a12', sky_bottom: '#f0a35e', ground: '#a8552f', ground_far: '#d98c5f', ground_dark: '#6e3620', trail: '#c2703a', trail_dark: '#a85e2e', surface: '#ffd9a0', dirt: ['#c2703a', '#8f4a22', '#f0b07a'], desc: 'Гигантские кикеры и провалы. Разгоняйся на спуске — наверх без скорости не заехать.' },
  { name: 'Ночной мега-парк', tag: 'Night Park • неон', period: 2400, terrain: terrainNight, bg: 'night', weather: 'fireflies', accent: '#22d3ee', friction: 0.994, sky_top: '#05060f', sky_bottom: '#1e1b4b', ground: '#1f2238', ground_far: '#3b3f6b', ground_dark: '#121426', trail: '#3b3f6b', trail_dark: '#2c2f55', surface: '#00f0ff', dirt: ['#4f46e5', '#a21caf', '#22d3ee'], desc: 'Волны и трамплины под неоном. Ночью особенно красиво лететь в светлячках.' },
  { name: 'Ледяной перевал', tag: 'Ice • скользко!', period: 2800, terrain: terrainIce, bg: 'ice', weather: 'snow', accent: '#7dd3fc', friction: 0.9972, sky_top: '#0c2340', sky_bottom: '#bfe3ff', ground: '#7f9cc0', ground_far: '#cfe6ff', ground_dark: '#4f6b8f', trail: '#9ec5e8', trail_dark: '#86b0d6', surface: '#ffffff', dirt: ['#e0f2fe', '#bae6fd', '#ffffff'], desc: 'Скользкий лёд: байк тормозит хуже и дольше катится. Тормози заранее!' },
  { name: 'Вулкан Адреналин', tag: 'Volcano • жара', period: 3000, terrain: terrainVolcano, bg: 'volcano', weather: 'embers', accent: '#ef4444', friction: 0.994, sky_top: '#1a0705', sky_bottom: '#7c1d12', ground: '#2a2022', ground_far: '#4a2a24', ground_dark: '#181214', trail: '#3b2f33', trail_dark: '#2a2226', surface: '#ff6b35', dirt: ['#ff6b35', '#7c2d12', '#fbbf24'], desc: 'Чёрный базальт и высокие кикеры над лавой. В воздухе летят искры.' },
  { name: 'Пустынные бэдленды', tag: 'Desert • длинные гепы', period: 2800, terrain: terrainDesert, bg: 'desert', weather: 'dust', accent: '#fbbf24', friction: 0.9938, sky_top: '#1f5e8f', sky_bottom: '#f7d08a', ground: '#b07a45', ground_far: '#e0b27a', ground_dark: '#7a5129', trail: '#c98e55', trail_dark: '#b17a45', surface: '#ffe2a8', dirt: ['#c98e55', '#8f5e2e', '#f5d08a'], desc: 'Столовые горы, кактусы и длинные пролёты. Ветер гонит пыль по трассе.' },
  { name: 'Индустриальный завод', tag: 'Factory • крыши и контейнеры', period: 2600, terrain: terrainFactory, bg: 'factory', weather: 'ash', accent: '#fb923c', friction: 0.9935, sky_top: '#1f2933', sky_bottom: '#6b7280', ground: '#4b4f57', ground_far: '#7b8088', ground_dark: '#2f3238', trail: '#6b7078', trail_dark: '#5c6168', surface: '#f59e0b', dirt: ['#9ca3af', '#6b7280', '#f59e0b'], desc: 'Ровные крыши, резкие обрывы и металлические трамплины. Идеально для гриндов.' },
  { name: 'Олимпийский байк-парк', tag: 'Bike Park • флоу', period: 3200, terrain: terrainBikepark, bg: 'bikepark', weather: 'leaves', accent: '#34d399', friction: 0.994, sky_top: '#0e3a5c', sky_bottom: '#9ad9f0', ground: '#3f7d4e', ground_far: '#7fc59a', ground_dark: '#254d30', trail: '#a9764a', trail_dark: '#96683f', surface: '#f0d59a', dirt: ['#a9764a', '#7c5433', '#e0b27a'], desc: 'Большие плавные трамплины и длинные полки. Трасса для красивых связок и комбо.' },
  { name: 'Пустая прямая', tag: 'Empty • ровная дорога без препятствий', period: 8000, terrain: terrainFlat, bg: 'empty', weather: null, accent: '#e2e8f0', friction: 0.994, sky_top: '#173a61', sky_bottom: '#a9d3ee', ground: '#3f4650', ground_far: '#8a97a8', ground_dark: '#252a32', trail: '#667080', trail_dark: '#525b68', surface: '#e2e8f0', dirt: ['#9ca3af', '#6b7280', '#e5e7eb'], desc: 'Полностью пустая трасса-полигон: только бесконечная прямая дорога, ровный асфальт и чистое небо. Никаких горок, трамплинов и декораций — разгоняйся и тренируй трюки.' },
  { name: 'Гигантские горы', tag: 'Extreme • очень высоко и круто', period: 18000, terrain: terrainExtreme, bg: 'extreme', weather: 'snow', accent: '#f97316', friction: 0.9942, sky_top: '#07182b', sky_bottom: '#6aa6c9', ground: '#3d434c', ground_far: '#8795a5', ground_dark: '#262b33', trail: '#5d6470', trail_dark: '#4c525c', surface: '#f1f5f9', dirt: ['#6b7280', '#4b5563', '#e2e8f0'], desc: 'Огромная трасса с высоченными крутыми горами и гигантскими дропами. На неправильном приземлении можно пробить и сломать подвеску даже у даунхильного двухподвеса!' },
];
for (const mm of MAPS) {
  if (['night', 'ice', 'volcano', 'city'].includes(mm.bg)) {
    const r = rng(mm.name.length * 97 + 13);
    mm.stars = [];
    for (let i = 0; i < 90; i++) mm.stars.push([r() * W, 8 + r() * 232, 0.8 + r() * 1.4]);
  } else mm.stars = null;
}

/* --------------------- прогресс, монеты, магазин и миссии ------------------ */
const SAVE_KEY = 'mtb_garage_progress_v1';
const START_COINS = 150;
const AD_REWARD = 50;
const STARTER_BIKES = ['trike', 'grandma'];
let progress = createDefaultProgress();
let progressDirty = false, saveTimer = null, lastSaveTime = 0;
let lastTrackedScore = 0, runDist = 0;

function createDefaultProgress() {
  return {
    coins: START_COINS,
    owned: STARTER_BIKES.slice(),
    selectedId: STARTER_BIKES[0],
    missions: { hourly: null, daily: null },
  };
}
function bikeIndexById(id) {
  for (let i = 0; i < BIKES.length; i++) if (BIKES[i].id === id) return i;
  return -1;
}
function isBikeOwned(i) {
  const b = BIKES[i];
  return !!b && progress.owned.indexOf(b.id) >= 0;
}
function formatCoins(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function dayKeyOf(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function hourKeyOf(d) { return dayKeyOf(d) + '-' + pad2(d.getHours()); }
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

const MISSION_UNITS = {
  score: 'очк.', distance: 'м', tricks: 'шт.', flips: 'шт.', safedist: 'м',
  topspeed: 'км/ч', air: 'с', landings: 'раз', map: '', maps: 'трасс',
};
function missionTitle(m) {
  const t = m.target;
  if (m.type === 'score') return 'Заработай ' + formatCoins(t) + ' очков';
  if (m.type === 'distance') return 'Проедь ' + formatCoins(t) + ' м';
  if (m.type === 'tricks') return 'Сделай ' + t + ' трюков';
  if (m.type === 'flips') return 'Сделай ' + t + ' флипов';
  if (m.type === 'safedist') return 'Проедь ' + formatCoins(t) + ' м без падения';
  if (m.type === 'topspeed') return 'Разгонись до ' + t + ' км/ч';
  if (m.type === 'air') return 'Проведи в воздухе ' + t + ' с';
  if (m.type === 'landings') return 'Успешно приземлись ' + t + ' раз';
  if (m.type === 'map') {
    const mm = MAPS[m.param] || MAPS[0];
    return 'Прокатись по трассе «' + mm.name + '»';
  }
  if (m.type === 'maps') return 'Прокатись по ' + t + ' разным трассам';
  return 'Испытание';
}
function missionProgressText(m) {
  const unit = MISSION_UNITS[m.type] || '';
  if (m.type === 'air') return m.progress.toFixed(1) + ' / ' + m.target + ' с';
  const cur = Math.floor(m.progress + 1e-6);
  return formatCoins(cur) + ' / ' + formatCoins(m.target) + (unit ? ' ' + unit : '');
}

function buildMissions(period, key) {
  const r = rng(hashStr(period + ':' + key));
  const pick = (arr) => arr[Math.floor(r() * arr.length) % arr.length];
  const list = [];
  const add = (type, target, reward, param) => {
    list.push({
      id: period.charAt(0) + '_' + list.length,
      type, target, reward, param: param === undefined ? 0 : param, progress: 0, claimed: false,
    });
  };
  if (period === 'hourly') {
    const s = pick([{ target: 1500, reward: 30 }, { target: 2500, reward: 40 }, { target: 4000, reward: 55 }]);
    add('score', s.target, s.reward);
    const d = pick([{ target: 1000, reward: 25 }, { target: 1500, reward: 35 }, { target: 2200, reward: 45 }]);
    add('distance', d.target, d.reward);
    const sp = pick(['tricks', 'flips', 'safedist', 'topspeed', 'air', 'landings', 'map']);
    if (sp === 'tricks') { const v = pick([{ target: 8, reward: 35 }, { target: 12, reward: 45 }, { target: 16, reward: 55 }]); add('tricks', v.target, v.reward); }
    else if (sp === 'flips') { const v = pick([{ target: 3, reward: 40 }, { target: 5, reward: 50 }, { target: 7, reward: 60 }]); add('flips', v.target, v.reward); }
    else if (sp === 'safedist') { const v = pick([{ target: 300, reward: 35 }, { target: 450, reward: 45 }, { target: 600, reward: 60 }]); add('safedist', v.target, v.reward); }
    else if (sp === 'topspeed') { const v = pick([{ target: 45, reward: 30 }, { target: 55, reward: 40 }, { target: 65, reward: 50 }]); add('topspeed', v.target, v.reward); }
    else if (sp === 'air') { const v = pick([{ target: 4, reward: 35 }, { target: 6, reward: 45 }, { target: 8, reward: 55 }]); add('air', v.target, v.reward); }
    else if (sp === 'landings') { const v = pick([{ target: 6, reward: 35 }, { target: 10, reward: 45 }, { target: 14, reward: 55 }]); add('landings', v.target, v.reward); }
    else { const mi = Math.floor(r() * MAPS.length) % MAPS.length; add('map', 1, 40, mi); }
  } else {
    const s = pick([{ target: 12000, reward: 150 }, { target: 18000, reward: 200 }, { target: 26000, reward: 250 }]);
    add('score', s.target, s.reward);
    const d = pick([{ target: 5000, reward: 140 }, { target: 7500, reward: 180 }, { target: 10000, reward: 230 }]);
    add('distance', d.target, d.reward);
    const sp = pick(['flips', 'tricks', 'safedist', 'air']);
    if (sp === 'flips') { const v = pick([{ target: 10, reward: 180 }, { target: 15, reward: 220 }, { target: 20, reward: 260 }]); add('flips', v.target, v.reward); }
    else if (sp === 'tricks') { const v = pick([{ target: 30, reward: 160 }, { target: 40, reward: 200 }, { target: 55, reward: 250 }]); add('tricks', v.target, v.reward); }
    else if (sp === 'safedist') { const v = pick([{ target: 1000, reward: 170 }, { target: 1500, reward: 220 }, { target: 2200, reward: 280 }]); add('safedist', v.target, v.reward); }
    else { const v = pick([{ target: 15, reward: 150 }, { target: 20, reward: 200 }, { target: 30, reward: 250 }]); add('air', v.target, v.reward); }
    const va = pick(['maps', 'map', 'topspeed']);
    if (va === 'maps') { const v = pick([{ target: 3, reward: 120 }, { target: 4, reward: 160 }, { target: 5, reward: 200 }]); add('maps', v.target, v.reward); }
    else if (va === 'map') { const mi = Math.floor(r() * MAPS.length) % MAPS.length; add('map', 1, 110, mi); }
    else { const v = pick([{ target: 75, reward: 120 }, { target: 90, reward: 150 }, { target: 100, reward: 180 }]); add('topspeed', v.target, v.reward); }
  }
  return { key, missions: list, mapsVisited: [] };
}
function sanitizeMissionBlock(period, block, key) {
  if (!block || block.key !== key || !Array.isArray(block.missions) || !block.missions.length) return buildMissions(period, key);
  const ok = block.missions.every((m) => m && typeof m.type === 'string' && typeof m.target === 'number' && typeof m.reward === 'number' && m.target > 0);
  if (!ok) return buildMissions(period, key);
  if (!Array.isArray(block.mapsVisited)) block.mapsVisited = [];
  for (let i = 0; i < block.missions.length; i++) {
    const m = block.missions[i];
    if (typeof m.progress !== 'number' || !isFinite(m.progress)) m.progress = 0;
    m.progress = clamp(m.progress, 0, m.target);
    if (typeof m.param !== 'number' || m.type === 'map' && (m.param < 0 || m.param >= MAPS.length)) m.param = 0;
    if (typeof m.claimed !== 'boolean') m.claimed = false;
    if (!m.id) m.id = period.charAt(0) + '_' + i;
  }
  return block;
}
function ensureMissions() {
  const now = new Date();
  const hKey = hourKeyOf(now), dKey = dayKeyOf(now);
  let changed = false;
  if (!progress.missions || typeof progress.missions !== 'object') progress.missions = { hourly: null, daily: null };
  const h = sanitizeMissionBlock('hourly', progress.missions.hourly, hKey);
  if (h !== progress.missions.hourly) { progress.missions.hourly = h; changed = true; }
  const d = sanitizeMissionBlock('daily', progress.missions.daily, dKey);
  if (d !== progress.missions.daily) { progress.missions.daily = d; changed = true; }
  if (changed) saveProgress();
  return changed;
}
function saveProgress() {
  progressDirty = false;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  lastSaveTime = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (err) { /* ignore */ }
}
function saveProgressSoon() {
  progressDirty = true;
  const now = Date.now();
  if (now - lastSaveTime > 1200) { saveProgress(); return; }
  if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; if (progressDirty) saveProgress(); }, 1400);
}
function loadProgress() {
  progress = createDefaultProgress();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        if (typeof o.coins === 'number' && isFinite(o.coins) && o.coins >= 0) progress.coins = Math.floor(o.coins);
        if (Array.isArray(o.owned)) {
          const filtered = o.owned.filter((id) => bikeIndexById(id) >= 0);
          if (filtered.length) progress.owned = Array.from(new Set(filtered));
        }
        if (typeof o.selectedId === 'string' && bikeIndexById(o.selectedId) >= 0) progress.selectedId = o.selectedId;
        if (o.missions && typeof o.missions === 'object') progress.missions = o.missions;
      }
    }
  } catch (err) { /* ignore */ }
  for (const b of BIKES) if (b.price === 0 && progress.owned.indexOf(b.id) < 0) progress.owned.push(b.id);
  if (progress.owned.indexOf(progress.selectedId) < 0) progress.selectedId = progress.owned[0] || STARTER_BIKES[0];
  ensureMissions();
  const idx = bikeIndexById(progress.selectedId);
  if (idx >= 0) selectedBike = idx;
  saveProgress();
}
function isAdminLink() {
  try {
    const q = new URLSearchParams(location.search || '');
    if (q.has('admin')) {
      const v = (q.get('admin') || '').trim().toLowerCase();
      return v !== '0' && v !== 'false' && v !== 'off';
    }
    return (location.hash || '').toLowerCase() === '#admin';
  } catch (err) { return false; }
}
function unlockAllBikes() {
  let changed = false;
  for (const b of BIKES) {
    if (progress.owned.indexOf(b.id) < 0) { progress.owned.push(b.id); changed = true; }
  }
  if (changed) saveProgress();
  return changed;
}
function applyAdminLink() {
  if (!isAdminLink()) return false;
  try {
    const q = new URLSearchParams(location.search || '');
    const av = (q.get('admin') || '').trim();
    const explicitBike = (q.get('bike') || '').trim().toLowerCase();
    const wanted = explicitBike || (av && !['1', 'true', 'on', 'yes', ''].includes(av.toLowerCase()) ? av.toLowerCase() : '');
    const changed = unlockAllBikes();
    let wantedIdx = -1;
    if (wanted) {
      for (let i = 0; i < BIKES.length; i++) if (String(BIKES[i].id).toLowerCase() === wanted) { wantedIdx = i; break; }
    }
    if (wantedIdx >= 0) {
      selectedBike = wantedIdx;
      progress.selectedId = BIKES[wantedIdx].id;
      saveProgress();
    } else {
      selectedBike = findOwnedIndexOrFirst();
    }
    window.__mtbAdminLink = true;
    if (changed || wantedIdx >= 0) saveProgress();
    return true;
  } catch (err) { return false; }
}
function bumpMissions(type, amount) {
  if (!progress || !progress.missions || !(amount > 0)) return;
  let changed = false;
  for (const period of ['hourly', 'daily']) {
    const block = progress.missions[period];
    if (!block || !Array.isArray(block.missions)) continue;
    const isMax = (type === 'safedist' || type === 'topspeed');
    for (const m of block.missions) {
      if (m.claimed || m.type !== type) continue;
      const next = Math.min(m.target, isMax ? Math.max(m.progress, amount) : m.progress + amount);
      if (next > m.progress + 1e-9) { m.progress = next; changed = true; }
    }
  }
  if (changed) saveProgressSoon();
}
function markMapVisited(idx) {
  ensureMissions();
  let changed = false;
  for (const period of ['hourly', 'daily']) {
    const block = progress.missions[period];
    if (!block) continue;
    if (!Array.isArray(block.mapsVisited)) block.mapsVisited = [];
    if (block.mapsVisited.indexOf(idx) < 0) { block.mapsVisited.push(idx); changed = true; }
    for (const m of block.missions) {
      if (m.claimed) continue;
      if (m.type === 'maps') {
        const np = Math.min(m.target, block.mapsVisited.length);
        if (np > m.progress) { m.progress = np; changed = true; }
      } else if (m.type === 'map' && m.param === idx && m.progress < 1) {
        m.progress = 1; changed = true;
      }
    }
  }
  if (changed) saveProgressSoon();
}
function claimMission(period, idx) {
  ensureMissions();
  const block = progress.missions[period];
  if (!block || !Array.isArray(block.missions)) return false;
  const m = block.missions[idx];
  if (!m || m.claimed || m.progress < m.target - 1e-6) return false;
  m.claimed = true;
  progress.coins += m.reward;
  saveProgress();
  showToast('НАГРАДА: +' + formatCoins(m.reward) + ' МОНЕТ');
  refreshOverlayPanels();
  syncUI();
  return true;
}
function findOwnedIndexOrFirst() {
  return isBikeOwned(selectedBike) ? selectedBike : Math.max(0, bikeIndexById(progress.selectedId));
}
function selectBikeIndex(idx) {
  if (idx < 0 || idx >= BIKES.length || !isBikeOwned(idx)) return false;
  selectedBike = idx;
  progress.selectedId = BIKES[idx].id;
  saveProgressSoon();
  return true;
}
function browseBike(delta) {
  selectedBike = (selectedBike + delta + BIKES.length) % BIKES.length;
  if (isBikeOwned(selectedBike)) {
    progress.selectedId = BIKES[selectedBike].id;
    saveProgressSoon();
  }
}
function buyBike(idx) {
  const bike = BIKES[idx];
  if (!bike) return { ok: false, reason: 'bad' };
  if (isBikeOwned(idx)) { selectBikeIndex(idx); return { ok: true, already: true }; }
  if (progress.coins < bike.price) return { ok: false, reason: 'coins', need: bike.price - progress.coins };
  progress.coins -= bike.price;
  progress.owned.push(bike.id);
  progress.selectedId = bike.id;
  selectedBike = idx;
  saveProgress();
  showToast('КУПЛЕНО: ' + bike.name.toUpperCase());
  refreshOverlayPanels();
  syncUI();
  return { ok: true };
}
function tryStartGame() {
  if (!isBikeOwned(selectedBike)) {
    const res = buyBike(selectedBike);
    if (!res.ok) {
      const need = res.need || BIKES[selectedBike].price;
      showToast('НЕ ХВАТАЕТ ' + formatCoins(need) + ' МОНЕТ', true);
    }
    return;
  }
  startGame();
}

/* ------------------------- интеграция Yandex Games SDK ---------------------- */
let ysdk = null, yandexGameplayActive = false, yandexReadySent = false, autoPausedByPlatform = false;

function initYandexSDK() {
  if (typeof YaGames === 'undefined' || !YaGames || typeof YaGames.init !== 'function') return;
  if (window.__yandexSdkStarting) return;
  window.__yandexSdkStarting = true;
  YaGames.init()
    .then((sdk) => {
      ysdk = sdk;
      window.ysdk = sdk;
      try {
        if (sdk.environment && sdk.environment.i18n && sdk.environment.i18n.lang) {
          document.documentElement.lang = 'ru';
        }
      } catch (err) { /* ignore */ }
      try {
        if (typeof sdk.on === 'function') {
          sdk.on('game_api_pause', () => {
            if (gameState === 'PLAY') {
              autoPausedByPlatform = true;
              gameState = 'PAUSE';
              keys.clear();
              syncUI();
            }
            yandexGameplayActive = false;
          });
          sdk.on('game_api_resume', () => {
            if (autoPausedByPlatform && gameState === 'PAUSE' && !document.hidden) {
              autoPausedByPlatform = false;
              gameState = 'PLAY';
              keys.clear();
              syncUI();
              yandexGameplayActive = true;
            }
          });
        }
      } catch (err) { /* ignore */ }
      if (!yandexReadySent && sdk.features && sdk.features.LoadingAPI && typeof sdk.features.LoadingAPI.ready === 'function') {
        try { sdk.features.LoadingAPI.ready(); yandexReadySent = true; } catch (err) { /* ignore */ }
      }
      const adRow = document.getElementById('rewardAdRow');
      if (adRow && sdk.adv && typeof sdk.adv.showRewardedVideo === 'function') adRow.classList.remove('hidden');
      if (gameState === 'PLAY' && !document.hidden) yandexGameplayStart();
    })
    .catch((err) => {
      window.__yandexSdkError = String(err);
    });
}
function yandexGameplayStart() {
  if (!ysdk || yandexGameplayActive) return;
  try {
    if (ysdk.features && ysdk.features.GameplayAPI && typeof ysdk.features.GameplayAPI.start === 'function') {
      ysdk.features.GameplayAPI.start();
      yandexGameplayActive = true;
    }
  } catch (err) { /* ignore */ }
}
function yandexGameplayStop() {
  if (!ysdk || !yandexGameplayActive) return;
  try {
    if (ysdk.features && ysdk.features.GameplayAPI && typeof ysdk.features.GameplayAPI.stop === 'function') {
      ysdk.features.GameplayAPI.stop();
    }
  } catch (err) { /* ignore */ }
  yandexGameplayActive = false;
}
function pauseForFocus() {
  if (editControls) return;
  if (gameState === 'PLAY') {
    gameState = 'PAUSE';
    keys.clear();
    if (typeof syncUI === 'function') syncUI();
  }
}
function watchRewardAd() {
  if (!ysdk || !ysdk.adv || typeof ysdk.adv.showRewardedVideo !== 'function') {
    showToast('РЕКЛАМА ДОСТУПНА ТОЛЬКО НА ЯНДЕКС ИГРАХ', true);
    return;
  }
  let rewarded = false, finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (gameState === 'PLAY') yandexGameplayStart();
  };
  try {
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => { yandexGameplayStop(); },
        onRewarded: () => {
          rewarded = true;
          progress.coins += AD_REWARD;
          saveProgress();
          updatePanelCoins();
          if (elMissionsPanel && !elMissionsPanel.classList.contains('hidden')) renderMissionsPanel();
          syncUI();
          showToast('БОНУС: +' + AD_REWARD + ' МОНЕТ');
        },
        onClose: () => {
          if (!rewarded) showToast('НАГРАДА НЕ ПОЛУЧЕНА', true);
          finish();
        },
        onError: () => {
          showToast('РЕКЛАМА ВРЕМЕННО НЕДОСТУПНА', true);
          finish();
        },
      },
    });
  } catch (err) {
    showToast('РЕКЛАМА ВРЕМЕННО НЕДОСТУПНА', true);
    finish();
  }
}

const HOLD_TRICKS = [
  ['e', 'SUPERMAN', 4, '#f87171', 'СУПЕРМЕН!'],
  ['r', 'NO-HANDER', 3, '#facc15', 'НОУ-ХЕНДЕР!'],
  ['f', 'TABLETOP', 3, '#fbbf24', 'ТЕЙБЛТОП!'],
  ['z', 'CAN-CAN', 3, '#a3e635', 'КЭН-КЭН!'],
  ['b', 'INDIAN', 4, '#38bdf8', 'ИНДИАН-ЭЙР!'],
  ['y', 'TUCK', 4, '#c084fc', 'ТАК-НОУ-ХЕНДЕР!'],
  ['n', 'NOTHING', 5, '#f472b6', 'НОТИНГ!'],
  ['j', 'SEATGRAB', 4, '#fb923c', 'СИТ-ГРАБ!'],
];
const RISKY_TRICKS = ['SUPERMAN', 'CAN-CAN', 'INDIAN', 'TUCK', 'NOTHING', 'SEATGRAB'];
const TRICK_LABELS = {};
for (const t of HOLD_TRICKS) TRICK_LABELS[t[1]] = [t[4], t[3]];
const HOSPITAL_INJURIES = [
  ['ТЫ УМЕР!', 'Врачи успели откачать... почти'],
  ['ТЫ СЛОМАЛ НОГУ!', 'Гипс на 6 недель, но ты выпишешься через 2 секунды'],
  ['ТЫ СЛОМАЛ РУКУ!', 'Рука в гипсе, зато есть время подумать о технике'],
  ['ТЫ СЛОМАЛ РЁБРА!', 'Дышать больно, но жить будешь'],
  ['ТЫ СЛОМАЛ ПОЗВОНОЧНИК!', 'Спина в корсете — береги её'],
  ['ТЫ РАЗБИЛ ГОЛОВУ!', 'Голова забинтована, шлем бы не помешал'],
  ['ТЫ СЛОМАЛ ПОДВЕСКУ!', 'Амортизатор пробит, но через 2 секунды тебя уже выпишут'],
  ['ТЫ РАЗБИЛ ВЕЛОСИПЕД!', 'Вилка и рама не выдержали — байк в ремонт, ты в гипс'],
];
const HAND_POSE = { 'NO-HANDER': [-50, -95], 'TUCK': [-150, 130], 'NOTHING': [170, -70], 'INDIAN': [95, 20], 'SEATGRAB': [-60, 170] };
const LEFT_RELEASED = ['NO-HANDER', 'TUCK', 'NOTHING', 'SEATGRAB'];
const RIGHT_RELEASED = ['NO-HANDER', 'TUCK', 'NOTHING', 'INDIAN'];
const KEYMAP = { Left: 'a', Right: 'd', Up: 'w', Down: 's', ' ': 'space', Spacebar: 'space', Enter: 'return', Shift: 'shift', Tab: 'tab', Escape: 'esc' };

/* --------------------------- canvas и примитивы --------------------------- */
const canvas = document.getElementById('game') || (() => {
  const c = document.createElement('canvas'); c.id = 'game'; c.width = W; c.height = H; document.body.appendChild(c); return c;
})();
const ctx = canvas.getContext('2d');

function R(x, y, w, h, fill, stroke, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.strokeRect(x, y, w, h); }
}
function RC(x0, y0, x1, y1, fill, stroke, lw) { R(x0, y0, x1 - x0, y1 - y0, fill, stroke, lw); }
function P(flat, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(flat[0], flat[1]);
  for (let i = 2; i < flat.length; i += 2) ctx.lineTo(flat[i], flat[i + 1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function L(flat, color, lw, cap) {
  if (flat.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(flat[0], flat[1]);
  for (let i = 2; i < flat.length; i += 2) ctx.lineTo(flat[i], flat[i + 1]);
  ctx.strokeStyle = color; ctx.lineWidth = lw || 1; ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round';
  ctx.stroke();
}
function O(cx, cy, rx, ry, fill, stroke, lw) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
function OV(x0, y0, x1, y1, fill, stroke, lw) { O((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, fill, stroke, lw); }
function T(text, x, y, color, size, opts) {
  opts = opts || {};
  ctx.font = (opts.bold ? 'bold ' : '') + (size || 12) + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = opts.align || 'center';
  ctx.textBaseline = opts.baseline || 'middle';
  ctx.fillText(text, x, y);
}

/* ------------------------------ фоны (параллакс) -------------------------- */
function bgRidge(camX, horizon, baseOff, amp, freq, color, speed, seed) {
  ctx.beginPath(); ctx.moveTo(0, H + 500);
  for (let sx = 0; sx <= W + 20; sx += 20) {
    const wx = sx + camX * speed;
    const s = 0.5 + 0.5 * Math.sin(wx * freq + seed);
    const y = horizon + baseOff - amp * s - amp * 0.30 * Math.sin(wx * freq * 2.7 + seed * 2.1);
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(W, H + 500); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function bgPeaks(camX, horizon, baseOff, amp, freq, color, speed, seed) {
  ctx.beginPath(); ctx.moveTo(0, H + 500);
  for (let sx = 0; sx <= W + 20; sx += 20) {
    const wx = sx + camX * speed;
    const s = 1 - Math.abs(Math.sin(wx * freq + seed));
    const s2 = 1 - Math.abs(Math.sin(wx * freq * 2.3 + seed * 1.7));
    const y = horizon + baseOff - amp * (0.25 + 0.75 * s) - amp * 0.22 * s2;
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(W, H + 500); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function bgTowers(camX, horizon, baseOff, step, hmin, hmax, color, speed, seed, win, chimney) {
  const off = camX * speed;
  const i0 = Math.floor((off - 120) / step);
  const n = Math.floor(W / step) + 4;
  for (let idx = i0; idx < i0 + n; idx++) {
    const bx = idx * step - off;
    const w = step * (0.62 + 0.30 * rnd(idx, seed));
    const h = hmin + (hmax - hmin) * rnd(idx, seed + 1.0);
    const top = horizon + baseOff - h;
    RC(bx, top, bx + w, H + 500, color);
    if (chimney && rnd(idx, seed + 3.0) > 0.45) {
      const cw = 10 + 8 * rnd(idx, seed + 4.0);
      const cxx = bx + w * (0.25 + 0.5 * rnd(idx, seed + 5.0));
      RC(cxx, top - 72, cxx + cw, top + 2, color);
      RC(cxx - 2, top - 78, cxx + cw + 2, top - 70, lerpColor(color, '#000000', 0.3));
    }
    if (win) {
      let row = 0, yy = top + 10;
      const limit = Math.min(top + 140, horizon + baseOff - 10);
      while (yy < limit && row < 7) {
        let xx = bx + 7, colI = 0;
        while (xx < bx + w - 8 && colI < 6) {
          if (rnd(xx * 0.31 + yy * 0.73 + idx, seed + 6.0) > 0.62) RC(xx, yy, xx + 5, yy + 7, win);
          xx += 12; colI++;
        }
        yy += 16; row++;
      }
    }
  }
}
function drawBackground(m, camX, horizon) {
  const bands = 14;
  for (let i = 0; i < bands; i++) {
    RC(0, H * i / bands - 1, W, H * (i + 1) / bands + 1, lerpColor(m.sky_top, m.sky_bottom, i / (bands - 1)));
  }
  if (m.stars) {
    const shift = (horizon - 350) * 0.5;
    for (const st of m.stars) {
      const x = mod(st[0] - camX * 0.02, W), y = st[1] + shift;
      if (y > 4) OV(x - st[2], y - st[2], x + st[2], y + st[2], '#e2e8f0');
    }
  }
  const bg = m.bg;
  let sun = null;
  if (bg === 'forest' || bg === 'bikepark') sun = [0.78, 0.30, 34, '#fde68a', '#fef3c7'];
  else if (bg === 'desert') sun = [0.78, 0.30, 42, '#fff3bf', '#fde68a'];
  else if (bg === 'city' || bg === 'canyon') sun = [0.72, 0.44, 46, '#fb923c', '#fdba74'];
  else if (bg === 'night') sun = [0.80, 0.26, 30, '#e2e8f0', '#94a3b8'];
  else if (bg === 'ice') sun = [0.80, 0.26, 28, '#f0f9ff', '#bae6fd'];
  else if (bg === 'volcano') sun = [0.78, 0.40, 36, '#ef4444', '#7c2d12'];
  else if (bg === 'factory') sun = [0.78, 0.36, 26, '#fca5a5', '#9ca3af'];
  else if (bg === 'alpine') sun = [0.80, 0.26, 30, '#fef9c3', '#e0f2fe'];
  else if (bg === 'extreme') sun = [0.80, 0.24, 36, '#fef9c3', '#e0f2fe'];
  if (sun) {
    const px = W * sun[0], py = horizon * sun[1], r = sun[2];
    OV(px - r * 2.4, py - r * 2.4, px + r * 2.4, py + r * 2.4, lerpColor(m.sky_top, sun[4], 0.28));
    OV(px - r * 1.5, py - r * 1.5, px + r * 1.5, py + r * 1.5, lerpColor(m.sky_bottom, sun[4], 0.55));
    OV(px - r, py - r, px + r, py + r, sun[3]);
  }
  if (['forest', 'alpine', 'bikepark', 'desert', 'ice', 'extreme'].includes(bg)) {
    const ccol = lerpColor(m.sky_bottom, '#ffffff', 0.45);
    for (let i = 0; i < 5; i++) {
      const cx0 = mod(i * 317 + 90 - camX * 0.1, W + 400) - 200;
      const cy0 = horizon * 0.22 + (i * 53 % 110);
      for (const q of [[0, 0, 60, 20], [34, -10, 46, 18], [-38, 6, 44, 16]]) {
        OV(cx0 + q[0] - q[2], cy0 + q[1] - q[3], cx0 + q[0] + q[2], cy0 + q[1] + q[3], ccol);
      }
    }
  }
  if (bg === 'forest') {
    bgPeaks(camX, horizon, 40, 150, 0.0028, lerpColor(m.sky_bottom, '#1e3a44', 0.45), 0.08, 1.3);
    bgRidge(camX, horizon, 70, 70, 0.006, '#243f3a', 0.16, 2.1);
    bgRidge(camX, horizon, 95, 38, 0.011, '#1d332c', 0.30, 0.7);
  } else if (bg === 'city') {
    bgTowers(camX, horizon, 50, 150, 80, 210, lerpColor(m.sky_bottom, '#2a1e4a', 0.6), 0.08, 11.0);
    bgTowers(camX, horizon, 70, 130, 60, 170, '#171226', 0.22, 23.0, '#fbbf24');
  } else if (bg === 'alpine') {
    bgPeaks(camX, horizon, 40, 230, 0.0022, lerpColor(m.sky_bottom, '#3b5a80', 0.55), 0.06, 0.9);
    bgPeaks(camX, horizon, 80, 160, 0.0035, '#2f4560', 0.14, 2.7);
    bgRidge(camX, horizon, 100, 46, 0.008, '#243447', 0.26, 1.2);
  } else if (bg === 'canyon') {
    bgPeaks(camX, horizon, 50, 130, 0.0025, lerpColor(m.sky_bottom, '#8f4a2a', 0.5), 0.06, 0.4);
    const off = camX * 0.14;
    const i0 = Math.floor((off - 320) / 320);
    for (let idx = i0; idx < i0 + 7; idx++) {
      const bx = idx * 320 - off, w = 190 + 90 * rnd(idx, 31.0), h = 70 + 90 * rnd(idx, 32.0), top = horizon + 80 - h;
      P([bx, H + 500, bx + 18, top, bx + w - 18, top, bx + w, H + 500], '#9a4e28');
    }
    bgRidge(camX, horizon, 120, 40, 0.008, '#7a3a1e', 0.30, 2.4);
  } else if (bg === 'night') {
    bgTowers(camX, horizon, 50, 160, 90, 230, '#0d0f22', 0.07, 41.0, '#22d3ee');
    bgTowers(camX, horizon, 75, 130, 60, 150, '#12142b', 0.20, 53.0, '#f472b6');
  } else if (bg === 'ice') {
    bgPeaks(camX, horizon, 40, 240, 0.0020, lerpColor(m.sky_bottom, '#5b83b0', 0.5), 0.06, 1.1);
    bgPeaks(camX, horizon, 70, 200, 0.0031, '#e8f4ff', 0.10, 3.3);
    bgPeaks(camX, horizon, 95, 150, 0.0045, '#b7d6f0', 0.18, 0.5);
  } else if (bg === 'volcano') {
    const vx = W * 0.62 - mod(camX * 0.05, W * 0.6);
    const base = horizon + 130;
    P([vx - 330, base + 200, vx - 80, base - 170, vx - 44, base - 188, vx + 44, base - 188, vx + 80, base - 170, vx + 330, base + 200], '#241617');
    OV(vx - 62, base - 206, vx + 62, base - 158, '#7c2d12');
    OV(vx - 36, base - 198, vx + 36, base - 166, '#f97316');
    for (let k = 0; k < 4; k++) {
      const lx = vx - 30 + k * 20;
      L([lx, base - 164, lx + (k - 1.5) * 26, base - 40, lx + (k - 1.5) * 40, base + 60], '#f97316', 4);
    }
    bgRidge(camX, horizon, 120, 36, 0.009, '#1c1214', 0.30, 4.2);
  } else if (bg === 'desert') {
    bgRidge(camX, horizon, 60, 90, 0.004, lerpColor(m.sky_bottom, '#c98a52', 0.5), 0.08, 0.8);
    const off = camX * 0.16;
    const i0 = Math.floor((off - 300) / 360);
    for (let idx = i0; idx < i0 + 6; idx++) {
      const bx = idx * 360 - off, w = 200 + 100 * rnd(idx, 51.0), h = 70 + 80 * rnd(idx, 52.0), top = horizon + 92 - h;
      P([bx, H + 500, bx + 22, top, bx + w - 22, top, bx + w, H + 500], '#b5713c');
    }
    bgRidge(camX, horizon, 120, 44, 0.009, '#c98a52', 0.28, 2.2);
  } else if (bg === 'factory') {
    bgTowers(camX, horizon, 60, 170, 90, 200, lerpColor(m.sky_bottom, '#374151', 0.55), 0.08, 61.0, null, true);
    bgTowers(camX, horizon, 85, 150, 70, 150, '#33373f', 0.20, 71.0, '#f59e0b', true);
    for (let i = 0; i < 5; i++) {
      const sx0 = mod(i * 271 + 60 - camX * 0.1, W + 300) - 100;
      const sy0 = horizon * 0.35 + (i * 41 % 80);
      for (let j = 0; j < 3; j++) {
        const rr = 26 + j * 14;
        OV(sx0 + j * 22 - rr, sy0 - j * 16 - rr, sx0 + j * 22 + rr, sy0 - j * 16 + rr, lerpColor(m.sky_top, m.sky_bottom, 0.5 + j * 0.15));
      }
    }
  } else if (bg === 'bikepark') {
    bgPeaks(camX, horizon, 40, 160, 0.0024, lerpColor(m.sky_bottom, '#2f6b5a', 0.45), 0.07, 1.9);
    bgRidge(camX, horizon, 70, 80, 0.005, '#2f6a4c', 0.15, 3.1);
    bgRidge(camX, horizon, 95, 44, 0.010, '#28583f', 0.28, 0.3);
  } else if (bg === 'extreme') {
    bgPeaks(camX, horizon, 10, 360, 0.0013, lerpColor(m.sky_bottom, '#1f3f5c', 0.55), 0.05, 0.6);
    bgPeaks(camX, horizon, 70, 310, 0.0021, '#2b4f6b', 0.12, 2.4);
    bgPeaks(camX, horizon, 120, 250, 0.0029, '#e6f2ff', 0.19, 1.1);
    bgPeaks(camX, horizon, 160, 190, 0.0040, '#4b6d8a', 0.27, 0.3);
    bgRidge(camX, horizon, 180, 56, 0.008, '#1f2d3d', 0.34, 0.9);
  }
}

/* --------------------------- декорации трасс ------------------------------ */
function decorObject(kind, sx, baseY, r1, r2, r3, s, m) {
  if (kind === 'pine' || kind === 'snowpine') {
    const h = (62 + r2 * 55) * s, w = h * 0.44;
    const col = kind === 'pine' ? (r1 < 0.5 ? '#1d3b2a' : '#2a5637') : (r1 < 0.5 ? '#3f6178' : '#4a7089');
    const trunk = kind === 'pine' ? '#3f2a1a' : '#2b3a45';
    RC(sx - 3 * s, baseY - h * 0.25, sx + 3 * s, baseY + 3 * s, trunk);
    for (let j = 0; j < 3; j++) {
      const ty = baseY - h * (0.24 + j * 0.24), ww = w * (1.0 - j * 0.24);
      P([sx - ww, ty, sx + ww, ty, sx, ty - h * 0.36], col);
      if (kind === 'snowpine') P([sx - ww * 0.45, ty - h * 0.16, sx + ww * 0.45, ty - h * 0.16, sx, ty - h * 0.36], '#eef6ff');
    }
  } else if (kind === 'rock') {
    const h = (18 + r2 * 22) * s, w = h * (1.1 + r1 * 0.5);
    P([sx - w, baseY, sx - w * 0.7, baseY - h * 0.9, sx - w * 0.1, baseY - h * 1.25, sx + w * 0.55, baseY - h * 0.95, sx + w, baseY],
      r1 < 0.5 ? '#6b7280' : '#565e69');
  } else if (kind === 'spire') {
    const h = (90 + r2 * 80) * s, w = (22 + r1 * 16) * s;
    P([sx - w, baseY, sx - w * 0.45, baseY - h * 0.75, sx - w * 0.25, baseY - h, sx + w * 0.25, baseY - h, sx + w * 0.45, baseY - h * 0.75, sx + w, baseY],
      r1 < 0.5 ? '#9a4e28' : '#7a3a1e');
    L([sx - w * 0.25, baseY - h, sx + w * 0.25, baseY - h], '#d98c5f', Math.max(1, 3 * s));
  } else if (kind === 'cactus') {
    const h = (52 + r2 * 35) * s, w = 7 * s, col = '#2f855a';
    RC(sx - w, baseY - h, sx + w, baseY + 2 * s, col);
    OV(sx - w, baseY - h - w, sx + w, baseY - h + w, col);
    const ay = baseY - h * 0.55;
    L([sx - w, ay, sx - w * 3.2, ay, sx - w * 3.2, ay - h * 0.25], col, Math.max(3, 6 * s));
    L([sx + w, ay + 6 * s, sx + w * 2.8, ay + 6 * s, sx + w * 2.8, ay + 6 * s - h * 0.22], col, Math.max(3, 6 * s));
  } else if (kind === 'crystal') {
    const h = (50 + r2 * 50) * s, w = (9 + r1 * 8) * s;
    P([sx, baseY - h, sx + w, baseY - h * 0.55, sx + w * 0.7, baseY, sx - w * 0.7, baseY, sx - w, baseY - h * 0.55], r1 < 0.5 ? '#bae6fd' : '#7dd3fc', '#ffffff', 1);
    L([sx, baseY - h, sx, baseY - h * 0.1], '#ffffff', Math.max(1, 2 * s));
  } else if (kind === 'lamp') {
    const h = 120 * s;
    L([sx, baseY, sx, baseY - h], '#111827', Math.max(2, 4 * s));
    L([sx, baseY - h, sx + 18 * s, baseY - h - 4 * s], '#111827', Math.max(2, 3 * s));
    const lx = sx + 18 * s, ly = baseY - h - 2 * s;
    OV(lx - 14 * s, ly - 10 * s, lx + 14 * s, ly + 10 * s, lerpColor(m.sky_bottom, '#fde68a', 0.5));
    OV(lx - 6 * s, ly - 5 * s, lx + 6 * s, ly + 5 * s, '#fef3c7');
  } else if (kind === 'lamp_neon') {
    const h = 110 * s, col = r1 < 0.5 ? '#22d3ee' : '#f472b6';
    L([sx, baseY, sx, baseY - h], '#0f172a', Math.max(2, 4 * s));
    OV(sx - 20 * s, baseY - h - 20 * s, sx + 20 * s, baseY - h + 20 * s, lerpColor(m.sky_top, col, 0.45));
    OV(sx - 8 * s, baseY - h - 8 * s, sx + 8 * s, baseY - h + 8 * s, col);
  } else if (kind === 'pillar') {
    const h = (80 + r2 * 60) * s, w = (15 + r1 * 8) * s;
    RC(sx - w, baseY - h, sx + w, baseY + 2 * s, '#2b2225');
    L([sx - w, baseY - h, sx + w, baseY - h], '#ff6b35', Math.max(2, 3 * s));
    L([sx, baseY - h * 0.9, sx, baseY - h * 0.2], '#ff6b35', Math.max(1, 1.5 * s));
  } else if (kind === 'deadtree') {
    const h = (70 + r2 * 40) * s, col = '#1e1b1e';
    L([sx, baseY, sx, baseY - h], col, Math.max(3, 5 * s));
    L([sx, baseY - h * 0.6, sx - 22 * s, baseY - h * 0.85], col, Math.max(2, 3 * s));
    L([sx, baseY - h * 0.75, sx + 20 * s, baseY - h], col, Math.max(2, 3 * s));
  } else if (kind === 'bush') {
    for (const q of [[-10, 0, 12], [8, -2, 13], [0, -9, 11]]) {
      OV(sx + (q[0] - q[2]) * s, baseY + (q[1] - q[2]) * s, sx + (q[0] + q[2]) * s, baseY + (q[1] + q[2]) * s, q[0] < 0 ? '#2a5637' : '#31633f');
    }
  } else if (kind === 'barrier') {
    RC(sx - 26 * s, baseY - 16 * s, sx + 26 * s, baseY + 2 * s, '#9ca3af', '#4b5563', 1);
    L([sx - 18 * s, baseY - 8 * s, sx + 18 * s, baseY - 8 * s], '#374151', Math.max(1, 3 * s));
  } else if (kind === 'barrel') {
    RC(sx - 13 * s, baseY - 32 * s, sx + 13 * s, baseY + 2 * s, r1 < 0.5 ? '#f59e0b' : '#dc2626', '#7c2d12', Math.max(1, 2 * s));
    L([sx - 13 * s, baseY - 20 * s, sx + 13 * s, baseY - 20 * s], '#111827', Math.max(1, 2 * s));
    L([sx - 13 * s, baseY - 9 * s, sx + 13 * s, baseY - 9 * s], '#111827', Math.max(1, 2 * s));
  } else if (kind === 'container') {
    const cols = ['#b45309', '#1d4ed8', '#374151', '#0f766e'];
    const col = cols[Math.floor(r1 * 4) % 4];
    const w2 = 44 * s, h2 = 26 * s;
    RC(sx - w2, baseY - h2, sx + w2, baseY + 2 * s, col, '#0b0d10', 1);
    for (let k = 1; k < 5; k++) {
      const xx = sx - w2 + k * (2 * w2 / 5);
      L([xx, baseY - h2 + 2 * s, xx, baseY], lerpColor(col, '#000000', 0.35), Math.max(1, 2 * s));
    }
  } else if (kind === 'flag') {
    const h = 74 * s;
    L([sx, baseY, sx, baseY - h], '#e2e8f0', Math.max(2, 3 * s));
    const fcol = ['#34d399', '#f97316', '#38bdf8', '#e11d48'][Math.floor(r3 * 4) % 4];
    P([sx, baseY - h, sx + 30 * s, baseY - h + 10 * s, sx, baseY - h + 20 * s], fcol);
  }
}
function decorKindFor(bg, k, r1, ox) {
  const kk = Math.floor(ox / 74);
  switch (bg) {
    case 'forest': return r1 < 0.6 ? 'pine' : (r1 < 0.85 ? 'bush' : 'rock');
    case 'city': return (k % 2 === 0) ? 'lamp' : (r1 < 0.55 ? 'barrier' : 'bush');
    case 'alpine': return r1 < 0.45 ? 'snowpine' : (r1 < 0.75 ? 'rock' : 'pine');
    case 'canyon': return r1 < 0.4 ? 'spire' : (r1 < 0.7 ? 'cactus' : 'rock');
    case 'night': return (k % 2 === 0) ? 'lamp_neon' : (r1 < 0.5 ? 'pine' : 'rock');
    case 'ice': return r1 < 0.42 ? 'crystal' : (r1 < 0.8 ? 'snowpine' : 'rock');
    case 'volcano': return r1 < 0.45 ? 'pillar' : (r1 < 0.75 ? 'deadtree' : 'rock');
    case 'desert': return r1 < 0.55 ? 'cactus' : (r1 < 0.85 ? 'rock' : 'spire');
    case 'factory': return r1 < 0.35 ? 'container' : (r1 < 0.6 ? 'barrel' : 'barrier');
    case 'extreme': return r1 < 0.42 ? 'snowpine' : (r1 < 0.72 ? 'rock' : 'spire');
    default: return (k % 3 === 0) ? 'flag' : (r1 < 0.6 ? 'pine' : 'bush');
  }
}
function fpObjectKind(bg, r1, ox) {
  const k = Math.floor(ox / 74);
  switch (bg) {
    case 'forest': return r1 < 0.65 ? 'pine' : (r1 < 0.85 ? 'bush' : 'rock');
    case 'city': return (k % 2 === 0) ? 'lamp' : (r1 < 0.5 ? 'barrier' : 'bush');
    case 'alpine': return r1 < 0.45 ? 'snowpine' : (r1 < 0.75 ? 'rock' : 'pine');
    case 'canyon': return r1 < 0.45 ? 'spire' : (r1 < 0.72 ? 'cactus' : 'rock');
    case 'night': return (k % 2 === 0) ? 'lamp_neon' : (r1 < 0.5 ? 'pine' : 'rock');
    case 'ice': return r1 < 0.45 ? 'crystal' : (r1 < 0.8 ? 'snowpine' : 'rock');
    case 'volcano': return r1 < 0.45 ? 'pillar' : (r1 < 0.75 ? 'deadtree' : 'rock');
    case 'desert': return r1 < 0.55 ? 'cactus' : (r1 < 0.82 ? 'rock' : 'spire');
    case 'factory': return r1 < 0.35 ? 'container' : (r1 < 0.6 ? 'barrel' : 'barrier');
    case 'extreme': return r1 < 0.42 ? 'snowpine' : (r1 < 0.72 ? 'rock' : 'spire');
    default: return (k % 3 === 0) ? 'flag' : (r1 < 0.6 ? 'pine' : 'bush');
  }
}
function drawSideDecor(m, camX, offY) {
  if (m.bg === 'empty') return;
  const step = 92;
  const k0 = Math.floor((camX - 100) / step), k1 = Math.ceil((camX + W + 100) / step);
  for (let k = k0; k <= k1; k++) {
    const wx = k * step, sx = wx - camX, baseY = getTerrainHeight(wx) + offY + 4;
    const kind = decorKindFor(m.bg, k, rnd(k, 1.0), wx);
    decorObject(kind, sx, baseY, rnd(k, 1.0), rnd(k, 2.0), rnd(k, 3.0), 1.0, m);
  }
}
function drawFrontDecor(m, camX, offY) {
  if (m.bg === 'city' || m.bg === 'factory' || m.bg === 'empty') return;
  const step = 74;
  const k0 = Math.floor((camX - 40) / step), k1 = Math.ceil((camX + W + 40) / step);
  for (let k = k0; k <= k1; k++) {
    const wx = k * step + rnd(k, 9.0) * 30, sx = wx - camX, gy = getTerrainHeight(wx) + offY;
    if (m.bg === 'ice' || m.bg === 'volcano') {
      L([sx, gy, sx - 5, gy - 9], m.surface, 2); L([sx, gy, sx + 4, gy - 11], m.surface, 2);
    } else {
      const c = lerpColor(m.surface, m.ground, 0.35);
      L([sx, gy, sx - 6, gy - 9], c, 2); L([sx, gy, sx, gy - 12], c, 2); L([sx, gy, sx + 6, gy - 8], c, 2);
    }
  }
}

/* ------------------------- велосипед и райдер ----------------------------- */
function drawBikeModel(sx, sy, angle, spec, fSusp, rSusp, whipScale, squish, showRider, wheelRot, scale, pedalPhase, activeTrick, barTimer, eModeIdx, pedaling, yawScale) {
  whipScale = whipScale === undefined ? 1 : whipScale;
  squish = squish === undefined ? 1 : squish;
  showRider = showRider === undefined ? true : showRider;
  wheelRot = wheelRot || 0; scale = scale || 1; pedalPhase = pedalPhase || 0;
  barTimer = barTimer || 0; eModeIdx = eModeIdx || 0;
  yawScale = yawScale === undefined ? 1 : yawScale;
  const p = (px, py) => {
    const rr = rot(px * scale * yawScale, py * squish * scale, angle);
    return [sx + rr[0], sy + rr[1]];
  };
  const seg = (a, b, color, w) => {
    const pa = p(a[0], a[1]), pb = p(b[0], b[1]);
    L([pa[0], pa[1], pb[0], pb[1]], color, Math.max(0.9, w * scale));
  };
  const poly = (pts, fill, stroke, lw) => {
    const flat = [];
    for (const q of pts) { const t = p(q[0], q[1]); flat.push(t[0], t[1]); }
    P(flat, fill, stroke, lw ? Math.max(0.8, lw * scale) : 1);
  };
  const circ = (cx0, cy0, r, fill, stroke, lw) => {
    const c = p(cx0, cy0);
    O(c[0], c[1], Math.max(0.4, r * scale), Math.max(0.4, r * scale), fill,
      stroke, lw ? Math.max(0.7, lw * scale) : 1);
  };

  const wr = spec.wr || 23;
  const wb = spec.wb || 76;
  const tireW = spec.tire || 3.3;
  const style = spec.style || (spec.dual_crown ? 'dh' : spec.ebike ? 'ebike' : spec.full_sus ? 'trail' : 'dj');
  const haDeg = spec.ha || ({ dh: 63, enduro: 65, trail: 66, xc: 68, dj: 69, street: 70, ebike: 65, fat: 68 }[style] || 66);
  const ha = haDeg * Math.PI / 180;
  const compF = Math.min(24, Math.max(0, fSusp)) * 0.55;
  const compR = spec.full_sus ? Math.min(24, Math.max(0, rSusp)) * 0.55 : 0;
  const frameDrop = compF * 0.62 + compR * 0.38;

  // Геометрия рамы в локальных координатах: земля на y = 42.
  const yA = 42 - wr;
  const half = wb / 2;
  const rearX = -half * whipScale;
  const rearY = yA - compR * 0.18;
  const frontX = half;
  const frontY = yA;
  const bbX = (-half + wb * 0.37) * whipScale;
  const bbY = 42 - wr * 0.88 + frameDrop;
  const stLen = wb * 0.34;
  const seatX = bbX - stLen * 0.27;
  const seatY = bbY - stLen * 0.96;
  const forkLen = wb * 0.44 + (spec.travel || 120) * 0.012;
  const crownX = frontX - Math.cos(ha) * forkLen;
  const crownY = frontY - Math.sin(ha) * forkLen + frameDrop;
  const htLen = Math.max(7, wb * 0.105);
  const axisX = -Math.cos(ha), axisY = -Math.sin(ha);
  const perpX = -axisY, perpY = axisX;
  const htBotX = crownX + axisX * 0.5, htBotY = crownY + axisY * 0.5;
  const htTopX = crownX + axisX * htLen, htTopY = crownY + axisY * htLen;
  const ttHeadX = crownX + axisX * (htLen * 0.78);
  const ttHeadY = crownY + axisY * (htLen * 0.78);
  const dtHeadX = crownX + axisX * (htLen * 0.18);
  const dtHeadY = crownY + axisY * (htLen * 0.18);
  const ttSeatX = bbX + (seatX - bbX) * 0.90;
  const ttSeatY = bbY + (seatY - bbY) * 0.90;
  const postLen = ({ xc: 12, trail: 10, enduro: 8, dh: 4, dj: 1.5, street: 1.5, fat: 8, ebike: 8, trike: 3, city: 10, folder: 4, tandem: 8, bmx: 1.5, cargo: 6, imba: 4 }[style] || 8);
  const sadX = seatX - postLen * 0.38, sadY = seatY - postLen * 0.95;

  const col = spec.color;
  const dark = lerpColor(col, '#000000', 0.42);
  const lightCol = lerpColor(col, '#ffffff', 0.30);
  const darkMetal = '#475569';
  const stanchion = spec.stanchion || '#eab308';
  const eCol = E_MODES[eModeIdx % E_MODES.length][3];

  // Колёса: толщина покрышки, протектор, обод, спицы, тормозной диск, кассета.
  function wheelLocal(cx0, cy0, isRear) {
    const cp = p(cx0, cy0);
    const rimR = Math.max(4, wr - tireW * 0.5 - 1.7);
    const knobs = style === 'fat' ? 24 : 18;
    for (let k = 0; k < knobs; k++) {
      const a = wheelRot + k * (Math.PI * 2 / knobs);
      const q1 = p(cx0 + Math.cos(a) * (wr - 1.2), cy0 + Math.sin(a) * (wr - 1.2));
      const q2 = p(cx0 + Math.cos(a) * (wr - 0.15), cy0 + Math.sin(a) * (wr - 0.15));
      L([q1[0], q1[1], q2[0], q2[1]], '#1f2937', Math.max(1, 1.05 * scale));
    }
    O(cp[0], cp[1], Math.max(1, (wr - tireW * 0.5) * scale), Math.max(1, (wr - tireW * 0.5) * scale),
      null, '#05070a', Math.max(2.2, tireW * scale));
    O(cp[0], cp[1], Math.max(1, rimR * scale), Math.max(1, rimR * scale), null, '#94a3b8', Math.max(1, 1.25 * scale));
    O(cp[0], cp[1], Math.max(0.5, (rimR - 1.0) * scale), Math.max(0.5, (rimR - 1.0) * scale), null, '#64748b', Math.max(0.7, 0.75 * scale));
    for (let j = 0; j < 10; j++) {
      const a = wheelRot + j * Math.PI / 5;
      const e = p(cx0 + Math.cos(a) * (rimR - 0.6), cy0 + Math.sin(a) * (rimR - 0.6));
      L([cp[0], cp[1], e[0], e[1]], '#64748b', Math.max(0.7, 0.85 * scale));
    }
    O(cp[0], cp[1], Math.max(1.2, 4.6 * scale), Math.max(1.2, 4.6 * scale), null, '#cbd5e1', Math.max(0.7, 0.85 * scale));
    if (isRear) {
      O(cp[0], cp[1], Math.max(1, 2.6 * scale), Math.max(1, 2.6 * scale), '#334155', '#0f172a', Math.max(0.6, 0.7 * scale));
      O(cp[0], cp[1], Math.max(0.7, 1.1 * scale), Math.max(0.7, 1.1 * scale), '#94a3b8');
    }
    if (spec.glow) {
      const gr = Math.max(1.4, (wr + 1.8) * scale);
      O(cp[0], cp[1], gr, gr, null, spec.glow, Math.max(1.6, 2.2 * scale));
    }
    O(cp[0], cp[1], Math.max(1.5, 2.9 * scale), Math.max(1.5, 2.9 * scale), '#e2e8f0', '#334155', Math.max(0.7, 0.8 * scale));
    O(cp[0], cp[1], Math.max(0.7, 1.1 * scale), Math.max(0.7, 1.1 * scale), '#0f172a');
  }
  wheelLocal(rearX, rearY, true);
  wheelLocal(frontX, frontY, false);
  if (style === 'trike') {
    const tw = 8.0;
    const c = p(rearX - 11, 42 - tw);
    O(c[0], c[1], Math.max(0.8, tw * scale), Math.max(0.8, tw * scale), '#111827', '#f472b6', Math.max(1, 1.6 * scale));
    O(c[0], c[1], Math.max(0.4, 1.8 * scale), Math.max(0.4, 1.8 * scale), '#e2e8f0');
  }

  // Задний треугольник и подвеска.
  seg([bbX, bbY], [rearX, rearY], dark, 4.0);
  seg([seatX, seatY - 0.5], [rearX, rearY], col, 3.4);
  seg([bbX - 0.4, bbY - 0.4], [rearX + 0.6, rearY - 0.4], lightCol, 1.0);
  circ(rearX, rearY, 1.6, '#0f172a');
  circ(rearX, rearY, 0.8, '#94a3b8');

  // Амортизатор (пружинный/воздушный).
  function drawShock(a, b) {
    seg(a, b, '#0f172a', 3.8);
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const pts = [];
    const turns = 6;
    for (let k = 0; k <= turns; k++) {
      const tt = 0.15 + 0.70 * (k / turns);
      const side = (k === 0 || k === turns) ? 0 : ((k % 2 === 0 ? 1 : -1) * 2.1);
      const lx = a[0] + dx * tt + nx * side, ly = a[1] + dy * tt + ny * side;
      const q = p(lx, ly);
      pts.push(q[0], q[1]);
    }
    L(pts, '#fbbf24', Math.max(1.1, 1.5 * scale));
    seg([a[0] + ux * 0.06 * len, a[1] + uy * 0.06 * len], [a[0] + ux * 0.94 * len, a[1] + uy * 0.94 * len], '#94a3b8', 1.0);
    circ(a[0], a[1], 1.5, '#0f172a');
    circ(b[0], b[1], 1.5, '#0f172a');
  }
  if (spec.full_sus) {
    if (style === 'dh' || style === 'imba') {
      const t1 = 0.26, t2 = 0.72;
      const ax = ttSeatX + (ttHeadX - ttSeatX) * t1, ay = ttSeatY + (ttHeadY - ttSeatY) * t1 + 4.8;
      const bx = ttSeatX + (ttHeadX - ttSeatX) * t2, by = ttSeatY + (ttHeadY - ttSeatY) * t2 + 4.8;
      drawShock([ax, ay], [bx, by]);
    } else {
      const a = [bbX + (seatX - bbX) * 0.62, bbY + (seatY - bbY) * 0.62];
      const bx = ttSeatX + (ttHeadX - ttSeatX) * 0.30, by = ttSeatY + (ttHeadY - ttSeatY) * 0.30;
      drawShock([a[0] + 2.2, a[1] - 1.5], [bx, by + 4.2]);
    }
  }

  // Основные трубы рамы.
  seg([bbX, bbY], [seatX, seatY], col, 4.6);
  seg([bbX - 0.7, bbY - 0.2], [seatX - 0.7, seatY], lightCol, 1.0);
  if (spec.ebike) {
    seg([bbX, bbY], [dtHeadX, dtHeadY], '#0f172a', 8.2);
    seg([bbX + 1.0, bbY - 0.4], [dtHeadX - 1.0, dtHeadY + 0.2], eCol, 2.6);
    seg([bbX + 1.0, bbY - 2.0], [dtHeadX - 1.0, dtHeadY - 1.8], '#334155', 0.8);
  } else {
    seg([bbX, bbY], [dtHeadX, dtHeadY], col, 6.4);
    seg([bbX - 0.9, bbY - 0.2], [dtHeadX - 0.8, dtHeadY], lightCol, 1.6);
  }
  seg([ttSeatX, ttSeatY], [ttHeadX, ttHeadY], col, 4.4);
  seg([ttSeatX, ttSeatY - 0.8], [ttHeadX, ttHeadY - 0.8], lightCol, 1.1);
  seg([htBotX, htBotY], [htTopX, htTopY], col, 6.0);
  seg([htBotX + 0.8, htBotY], [htTopX + 0.8, htTopY], lightCol, 1.2);

  // Вилка: корона, ноги (stanchions), lowers, пыльники.
  const lowerMidX = crownX + (frontX - crownX) * 0.44;
  const lowerMidY = crownY + (frontY - crownY) * 0.44;
  const crownBar = (cx0, cy0, hl, colr, w) => {
    seg([cx0 - perpX * hl, cy0 - perpY * hl], [cx0 + perpX * hl, cy0 + perpY * hl], colr, w);
  };
  if (spec.dual_crown) {
    const ucX = htTopX + axisX * 1.6, ucY = htTopY + axisY * 1.6;
    crownBar(ucX, ucY, 3.6, darkMetal, 3.0);
    crownBar(crownX, crownY, 3.4, darkMetal, 3.0);
    seg([ucX, ucY], [lowerMidX, lowerMidY], stanchion, 3.2);
    seg([ucX + 0.6, ucY], [lowerMidX + 0.4, lowerMidY], '#fde68a', 0.8);
    seg([lowerMidX, lowerMidY], [frontX, frontY], spec.fork_color, 4.4);
    seg([lowerMidX + 0.8, lowerMidY], [frontX + 0.8, frontY], '#334155', 1.0);
  } else {
    crownBar(crownX, crownY, 3.4, darkMetal, 2.8);
    seg([crownX, crownY], [lowerMidX, lowerMidY], stanchion, 3.0);
    seg([crownX + 0.6, crownY], [lowerMidX + 0.4, lowerMidY], '#fde68a', 0.7);
    seg([lowerMidX, lowerMidY], [frontX, frontY], spec.fork_color, 4.2);
    seg([lowerMidX + 0.8, lowerMidY], [frontX + 0.8, frontY], '#334155', 1.0);
  }
  seg([lowerMidX - 2.0, lowerMidY], [lowerMidX + 2.0, lowerMidY], '#94a3b8', 3.0);

  // Седло и подседельный штырь.
  seg([seatX, seatY], [sadX, sadY], '#111827', 2.8);
  seg([seatX - perpX * 2.2, seatY - perpY * 2.2], [seatX + perpX * 2.2, seatY + perpY * 2.2], darkMetal, 2.6);
  poly([[sadX - 7.2, sadY - 1.4], [sadX + 4.5, sadY - 2.2], [sadX + 8.2, sadY - 0.4],
        [sadX + 4.2, sadY + 1.3], [sadX - 5.2, sadY + 1.8]], '#111827', '#334155', 0.7);
  seg([sadX - 5.0, sadY - 1.1], [sadX + 4.0, sadY - 1.8], '#475569', 0.8);

  // Рулевая стойка, руль, грипсы и тормозная ручка.
  const stemEndX = htTopX + axisX * 1.4 + 4.2, stemEndY = htTopY + axisY * 1.4 - 4.0;
  seg([htTopX + axisX * 0.8, htTopY + axisY * 0.8], [stemEndX, stemEndY], '#111827', 3.2);
  seg([stemEndX - 0.6, stemEndY - 0.2], [stemEndX + 0.6, stemEndY + 0.2], darkMetal, 2.4);
  const barX = stemEndX + 1.2, barY = stemEndY - 2.4;
  seg([barX - 5.2, barY - 2.6], [barX + 6.0, barY - 1.4], '#0f172a', 3.0);
  seg([barX - 4.8, barY - 2.4], [barX - 5.8, barY - 1.6], '#334155', 4.2);
  seg([barX + 5.4, barY - 1.6], [barX + 6.4, barY - 0.8], '#334155', 4.2);
  seg([barX + 5.8, barY - 1.0], [barX + 9.4, barY + 2.2], '#cbd5e1', 1.2);

  // Трансмиссия: цепь, звезда, кассета, переключатель, шатуны и педали.
  const crankAng = pedaling ? pedalPhase : 0.45;
  const crankR = 9.5;
  const ped1 = [bbX + Math.cos(crankAng) * crankR, bbY + Math.sin(crankAng) * crankR];
  const ped2 = [bbX - Math.cos(crankAng) * crankR, bbY - Math.sin(crankAng) * crankR];
  seg([bbX, bbY - 4.8], [rearX, rearY - 2.6], '#1f2937', 1.3);
  seg([bbX, bbY + 4.8], [rearX, rearY + 2.6], '#1f2937', 1.3);
  seg([rearX - 0.8, rearY + 3.2], [rearX + 2.4, rearY + 5.4], '#1f2937', 2.0);
  circ(rearX + 2.6, rearY + 5.6, 1.2, '#64748b');
  if (spec.ebike) circ(bbX, bbY, 6.6, '#0f172a', eCol, 1.4);
  circ(bbX, bbY, 5.4, '#1f2937', '#94a3b8', 0.9);
  circ(bbX, bbY, 1.9, '#0f172a');
  seg([bbX, bbY], ped1, darkMetal, 2.4);
  seg([bbX, bbY], ped2, '#64748b', 2.0);
  seg([ped1[0] - 2.6, ped1[1] + 1.5], [ped1[0] + 2.6, ped1[1] + 1.5], '#0f172a', 2.6);
  seg([ped2[0] - 2.6, ped2[1] + 1.5], [ped2[0] + 2.6, ped2[1] + 1.5], '#0f172a', 2.6);

  // Тормозные суппорты.
  seg([frontX - 4.3, frontY - 2.6], [frontX - 4.3, frontY + 2.6], '#0f172a', 2.0);
  seg([rearX + 4.0, rearY - 2.4], [rearX + 4.0, rearY + 2.4], '#0f172a', 2.0);

  // Дополнительные детали необычных байков.
  if (spec.basket) {
    const bx0 = frontX - 3, bx1 = frontX + 15, by1 = 42 - wr * 2 - 4, by0 = by1 - 12;
    poly([[bx0, by0], [bx1, by0], [bx1 - 2, by1], [bx0 + 2, by1]], '#d97706', '#78350f', 1.0);
    for (let k = 1; k < 4; k++) { const xx = bx0 + (bx1 - bx0) * k / 4; seg([xx, by0 + 1], [xx + 0.5, by1 - 1], '#92400e', 0.7); }
    seg([bx0 + 1, (by0 + by1) / 2], [bx1 - 1, (by0 + by1) / 2], '#92400e', 0.7);
  }
  if (style === 'tandem') {
    const tk = 0.50, m1x = ttSeatX + (ttHeadX - ttSeatX) * tk, m1y = ttSeatY + (ttHeadY - ttSeatY) * tk;
    seg([m1x, m1y], [m1x - 0.8, m1y - 9], '#111827', 2.4);
    poly([[m1x - 8, m1y - 10.4], [m1x + 4.5, m1y - 11.2], [m1x + 8, m1y - 9.4], [m1x + 4, m1y - 7.8], [m1x - 6, m1y - 7.2]], '#111827', '#334155', 0.7);
    const k2 = 0.68, m2x = ttSeatX + (ttHeadX - ttSeatX) * k2, m2y = ttSeatY + (ttHeadY - ttSeatY) * k2;
    seg([m2x, m2y], [m2x + 1.0, m2y - 10], '#111827', 2.4);
    seg([m2x - 5.2, m2y - 12.4], [m2x + 6.0, m2y - 10.6], '#0f172a', 2.8);
  }
  if (style === 'cargo') {
    const cw0 = rearX - 12, cw1 = rearX + 30;
    const cb1 = rearY - wr - 1, cb0 = cb1 - 20;
    poly([[cw0, cb0], [cw1, cb0], [cw1, cb1], [cw0, cb1]], '#b45309', '#78350f', 1.1);
    for (let k = 1; k < 4; k++) { const yy = cb0 + (cb1 - cb0) * k / 4; seg([cw0 + 1, yy], [cw1 - 1, yy], '#92400e', 0.7); }
    seg([cw0 + (cw1 - cw0) * 0.5, cb0], [cw0 + (cw1 - cw0) * 0.5, cb1], '#92400e', 0.8);
  }
  if (style === 'folder') {
    const fx0 = (bbX + dtHeadX) / 2, fy0 = (bbY + dtHeadY) / 2;
    circ(fx0, fy0, 2.2, '#0f172a', '#cbd5e1', 0.8);
  }
  if (spec.glow) {
    const g1 = spec.glow, g2 = lerpColor(spec.glow, '#ffffff', 0.45);
    seg([bbX, bbY + 2.2], [dtHeadX, dtHeadY + 2.0], g1, 1.8);
    seg([ttSeatX, ttSeatY - 1.8], [ttHeadX, ttHeadY - 1.8], g2, 1.4);
    const flameBack = rearX - 26;
    poly([[rearX - 4, rearY + 1.5], [flameBack - 10, rearY - 5], [flameBack, rearY + 1.2], [flameBack - 13, rearY + 7]], g1, null, 1);
    poly([[rearX - 4, rearY + 2.8], [flameBack - 1, rearY - 1.8], [flameBack + 3, rearY + 2.0], [flameBack - 5, rearY + 5.2]], g2, null, 1);
  }

  if (!showRider) return p(bbX, bbY);

  // Райдер: посадка зависит от геометрии и стиля велосипеда.
  const hip = p(sadX - 1.5, sadY - 13);
  const shoulder = p(sadX + 20, sadY - 35);
  const handBar = p(barX + 1.0, barY - 1.0);
  let extraArm = null, hands;
  if (activeTrick === 'NO-HANDER') hands = p(-10, -64 + frameDrop);
  else if (activeTrick === 'TUCK') hands = p(-2, -54 + frameDrop);
  else if (activeTrick === 'NOTHING') { hands = p(48, -68 + frameDrop); extraArm = p(-50, -52 + frameDrop); }
  else if (activeTrick === 'INDIAN') { hands = handBar; extraArm = p(-42, 2 + frameDrop); }
  else if (activeTrick === 'SEATGRAB') { hands = handBar; extraArm = p(-32, -8 + frameDrop); }
  else if (barTimer > 0) {
    const k = 1.0 - Math.abs((barTimer % 11) - 5.5) / 5.5;
    hands = p(barX - 1 - 8 * k, barY - 6 * k);
  } else hands = handBar;

  let feet;
  if (activeTrick === 'SUPERMAN') feet = [p(-72, -40 + frameDrop), p(-64, -46 + frameDrop)];
  else if (activeTrick === 'CAN-CAN') feet = [p(20, 2 + frameDrop), p(-10, 10 + frameDrop)];
  else if (activeTrick === 'INDIAN') feet = [p(-68, 0 + frameDrop), p(-56, -10 + frameDrop)];
  else if (activeTrick === 'NOTHING') feet = [p(-54, 2 + frameDrop), p(24, -6 + frameDrop)];
  else feet = [p(ped1[0], ped1[1]), p(ped2[0], ped2[1])];

  for (const foot of feet) {
    const kx = (hip[0] + foot[0]) / 2 + 8 * scale, ky = (hip[1] + foot[1]) / 2 - 2 * scale;
    L([hip[0], hip[1], kx, ky, foot[0], foot[1]], '#e2e8f0', Math.max(3, 5.6 * scale));
  }
  L([hip[0], hip[1], shoulder[0], shoulder[1]], '#f8fafc', Math.max(4, 8 * scale));
  L([shoulder[0], shoulder[1], hands[0], hands[1]], '#f8fafc', Math.max(3, 5 * scale));
  if (extraArm) L([shoulder[0], shoulder[1], extraArm[0], extraArm[1]], '#e2e8f0', Math.max(3, 5 * scale));
  const headLocal = [sadX + 26, sadY - 44];
  const head = p(headLocal[0], headLocal[1]);
  const hr = 9.5 * scale;
  O(head[0], head[1], hr, hr, col, '#0f172a', Math.max(1, 1.5 * scale));
  const v0 = p(headLocal[0] + 3.5, headLocal[1] - 5.2), v1 = p(headLocal[0] + 12.5, headLocal[1] - 4.2);
  L([v0[0], v0[1], v1[0], v1[1]], col, Math.max(2, 3 * scale));
  const g0 = p(headLocal[0] + 5.0, headLocal[1] + 1.0), g1 = p(headLocal[0] + 10.5, headLocal[1] + 1.0);
  L([g0[0], g0[1], g1[0], g1[1]], '#0f172a', Math.max(1.5, 2.2 * scale));
  return p(bbX, bbY);
}

/* ------------------------------- состояние -------------------------------- */
let gameState = 'MENU';
let selectedBike = 0, mapIdx = 0, firstPerson = false, showHelp = true;
let score = 0, combo = 1, combo_timer = 0, frameCounter = 0;
let trickText = '', trickColor = '#ffd700', trickTimer = 0;
let crashTimer = 0, shake = 0, camYOff = 0, camPitch = 0;
let hospitalTimer = 0, hospitalUntil = 0, hospitalTitle = '', hospitalNote = '', hospitalCause = '';
const keys = new Set();
let particles = [], weather = [], floaters = [];
const nowSec = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

function newBikeState() {
  return {
    x: 180, y: 300, vx: 0, vy: 0, angle: 0, v_angle: 0, grounded: false,
    air_rotation: 0, f_susp: 0, r_susp: 0, whip_angle: 0, whipping: false, bar_timer: 0,
    active_trick: null, manual_time: 0, grinding: false, air_time: 0, battery: 100, e_mode: 2,
    wheel_rot: 0, pedal_phase: 0, pedaling: false, braking: false,
    spin_t: -1, spin_dir: 1, spin_ang: 0, hold_frames: 0, hold_name: '',
  };
}
let bike = newBikeState();

function getTerrainHeight(x) { return MAPS[mapIdx].terrain(x); }

function addText(text, frames, color) {
  trickText = text; trickTimer = frames === undefined ? 60 : frames; trickColor = color || '#ffd700';
}
function addScore(text, pts, color) {
  score += pts * combo;
  addText(text + '  +' + Math.round(pts * combo), 70, color || '#ffd700');
  combo_timer = COMBO_TIME;
  bumpMissions('tricks', 1);
}
function spawnParticle(x, y, vx, vy, life, color, size, grav) {
  if (particles.length >= 260) return;
  particles.push({ x, y, vx, vy, life, col: color, size, g: grav === undefined ? 0.2 : grav });
}
function updateParticles() {
  for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life -= 1; }
  particles = particles.filter((p) => p.life > 0);
  for (const f of floaters) { f.y -= 1.0; f.life -= 1; }
  floaters = floaters.filter((f) => f.life > 0);
}
function spawnWeather(kind) {
  const R = Math.random;
  if (kind === 'leaves') return { kind: 'leaf', x: R() * (W + 80) - 40, y: R() * 55 - 60, vx: 1 + R() * 2.2, vy: 0.9 + R() * 1.1, size: 3 + R() * 3, col: ['#f59e0b', '#d97706', '#84cc16', '#ef4444', '#fbbf24'][Math.floor(R() * 5)], ph: R() * 6.28 };
  if (kind === 'snow') return { kind: 'snow', x: R() * (W + 40) - 20, y: R() * 35 - 40, vx: -0.5 + R() * 1.3, vy: 1 + R() * 2.0, size: 1.3 + R() * 2.1, col: ['#ffffff', '#e0f2fe', '#bae6fd'][Math.floor(R() * 3)], ph: R() * 6.28 };
  if (kind === 'dust') return { kind: 'dust', x: R() * (W + 60) - 60, y: 240 + R() * (H - 360), vx: 2 + R() * 3.5, vy: -0.6 + R(), size: 1.2 + R() * 2.0, col: ['#e0b27a', '#f5d08a', '#c98e55'][Math.floor(R() * 3)], ph: R() * 6.28 };
  if (kind === 'embers') return { kind: 'ember', x: R() * W, y: H + 5 + R() * 55, vx: -1.2 + R() * 2.4, vy: -(1 + R() * 2.2), size: 1.5 + R() * 2.0, col: ['#f97316', '#ef4444', '#fbbf24'][Math.floor(R() * 3)], ph: R() * 6.28 };
  if (kind === 'ash') return { kind: 'ash', x: R() * (W + 40) - 20, y: R() * 25 - 30, vx: -0.8 + R() * 2.2, vy: 0.6 + R() * 1.3, size: 1.2 + R() * 1.4, col: ['#9ca3af', '#6b7280', '#d1d5db'][Math.floor(R() * 3)], ph: R() * 6.28 };
  return { kind: 'firefly', x: 20 + R() * (W - 40), y: 120 + R() * (H - 240), vx: 0, vy: 0, size: 1.8 + R() * 1.4, col: ['#fef08a', '#a3e635', '#fde047'][Math.floor(R() * 3)], ph: R() * 6.28 };
}
function resetWeather() {
  weather = [];
  const kind = MAPS[mapIdx].weather;
  if (!kind) return;
  for (let i = 0; i < 55; i++) {
    const p = spawnWeather(kind);
    if (p.kind === 'firefly') p.y = 60 + Math.random() * (H - 140);
    else if (p.kind === 'ember') p.y = Math.random() * H;
    else if (p.kind === 'dust') { p.x = Math.random() * W; p.y = 240 + Math.random() * (H - 360); }
    else p.y = Math.random() * H;
    weather.push(p);
  }
}
function updateWeather() {
  const m = MAPS[mapIdx];
  const kind = m.weather;
  if (!kind) { if (weather.length) weather = []; return; }
  if (weather.length < 55 && frameCounter % 2 === 0) {
    const p = spawnWeather(kind);
    if (p.kind === 'firefly') p.y = 60 + Math.random() * (H - 140);
    weather.push(p);
  }
  for (const p of weather) {
    if (p.kind === 'firefly') {
      p.vx = Math.sin(frameCounter * 0.02 + p.ph) * 0.7;
      p.vy = Math.cos(frameCounter * 0.017 + p.ph * 1.7) * 0.5;
      p.x = clamp(p.x + p.vx, 10, W - 10);
      p.y = clamp(p.y + p.vy, 30, H - 30);
    } else {
      p.x += p.vx + ((p.kind === 'leaf' || p.kind === 'snow' || p.kind === 'ash') ? Math.sin(frameCounter * 0.04 + p.ph) * 0.5 : 0);
      p.y += p.vy;
    }
  }
  weather = weather.filter((p) => p.x > -80 && p.x < W + 80 && p.y > -80 && p.y < H + 40);
}

/* ----------------------------- запуск / падения ---------------------------- */
function teleportToStart(x) {
  const b = bike;
  b.x = x === undefined ? 220 : x;
  b.y = getTerrainHeight(b.x) - RIDE_H - 40;
  b.vx = 7; b.vy = 0; b.angle = 0; b.v_angle = 0; b.grounded = false;
  b.air_rotation = 0; b.f_susp = 0; b.r_susp = 0; b.whip_angle = 0; b.whipping = false;
  b.bar_timer = 0; b.active_trick = null; b.manual_time = 0; b.grinding = false; b.air_time = 0;
  b.spin_t = -1; b.spin_ang = 0; b.hold_frames = 0; b.hold_name = '';
  camYOff = 0; camPitch = 0;
  particles = []; floaters = [];
  resetWeather();
}
function startGame() {
  closeOverlayPanels();
  autoPausedByPlatform = false;
  gameState = 'PLAY';
  yandexGameplayStart();
  score = 0; lastTrackedScore = 0; runDist = 0; combo = 1; combo_timer = 0;
  trickText = ''; trickTimer = 0; crashTimer = 0; shake = 0;
  camYOff = 0; camPitch = 0; hospitalTimer = 0;
  keys.clear();
  bike = newBikeState();
  bike.x = 220; bike.y = getTerrainHeight(220) - RIDE_H - 60; bike.vx = 6;
  particles = []; floaters = [];
  resetWeather();
  ensureMissions();
  if (isBikeOwned(selectedBike)) progress.selectedId = BIKES[selectedBike].id;
  markMapVisited(mapIdx);
  saveProgressSoon();
  syncUI();
}
function doCrash(cause) {
  const b = bike;
  b.vx = 0; b.vy = 0; b.v_angle = 0; b.whipping = false; b.whip_angle = 0; b.bar_timer = 0;
  b.spin_t = -1; b.spin_ang = 0; b.hold_frames = 0; b.hold_name = ''; b.grounded = true;
  combo = 1; combo_timer = 0; crashTimer = 45; shake = 14; runDist = 0;
  const inj = HOSPITAL_INJURIES[Math.floor(Math.random() * HOSPITAL_INJURIES.length)];
  hospitalTitle = inj[0]; hospitalNote = inj[1];
  hospitalCause = cause || 'Кривое приземление';
  hospitalTimer = HOSPITAL_FRAMES;
  hospitalUntil = nowSec() + HOSPITAL_SECONDS;
  gameState = 'HOSPITAL';
  yandexGameplayStop();
  syncUI();
  if (typeof keys.clear === 'function') keys.clear();
}
function tickHospital() {
  const rem = hospitalUntil - nowSec();
  hospitalTimer = Math.floor(Math.max(0, rem) / HOSPITAL_SECONDS * HOSPITAL_FRAMES);
  if (rem <= 0) { hospitalTimer = 0; respawnAfterHospital(); }
}
function respawnAfterHospital() {
  const m = MAPS[mapIdx], P = m.period, b = bike;
  const lapStart = Math.floor(b.x / P) * P;
  b.x = lapStart + 220;
  b.y = getTerrainHeight(b.x) - RIDE_H - 40;
  b.vx = 6; b.vy = 0; b.angle = 0; b.v_angle = 0; b.grounded = false;
  b.air_rotation = 0; b.f_susp = 0; b.r_susp = 0; b.whip_angle = 0; b.whipping = false;
  b.bar_timer = 0; b.active_trick = null; b.manual_time = 0; b.grinding = false; b.air_time = 0;
  b.spin_t = -1; b.spin_ang = 0; b.hold_frames = 0; b.hold_name = '';
  combo = 1; combo_timer = 0; camYOff = 0; camPitch = 0; crashTimer = 0; shake = 0;
  runDist = 0; lastTrackedScore = score;
  keys.clear(); trickTimer = 0; trickText = '';
  autoPausedByPlatform = false;
  gameState = 'PLAY';
  yandexGameplayStart();
  addText('ВЫПИСАН ИЗ БОЛЬНИЦЫ! ПОЕХАЛИ!', 75, '#4ade80');
  syncUI();
}

/* ------------------------------ физика заезда ------------------------------ */
function updateGame() {
  const spec = BIKES[selectedBike], m = MAPS[mapIdx], b = bike, vmax = spec.vmax;

  b.pedaling = false; b.braking = false;
  if (keys.has('w') && b.grounded) {
    let boost = 0;
    if (spec.ebike && b.battery > 0.5) { boost = E_MODES[b.e_mode][1]; b.battery = Math.max(0, b.battery - E_MODES[b.e_mode][2]); }
    b.vx += spec.accel + boost;
    b.pedaling = true;
    b.pedal_phase += 0.28;
  }
  if (keys.has('s') && b.grounded) {
    if (spec.ebike && b.vx > 2 && b.battery < 100) b.battery = Math.min(100, b.battery + 0.14);
    b.vx *= 0.88; b.braking = true;
  }
  if (keys.has('a')) b.v_angle -= b.grounded ? 0.006 : spec.spin;
  if (keys.has('d')) b.v_angle += b.grounded ? 0.006 : spec.spin;

  b.active_trick = null;
  if (!b.grounded) {
    let held = false;
    for (const hk of HOLD_TRICKS) {
      if (keys.has(hk[0])) {
        b.active_trick = hk[1];
        score += hk[2] * combo;
        combo_timer = COMBO_TIME;
        if (b.hold_name !== hk[1]) { b.hold_name = hk[1]; b.hold_frames = 0; }
        b.hold_frames += 1;
        if (b.hold_frames === 12) { addText(hk[4], 45, hk[3]); bumpMissions('tricks', 1); }
        held = true;
        break;
      }
    }
    if (!held) { b.hold_name = ''; b.hold_frames = 0; }
    if (b.spin_t >= 0) {
      b.spin_t += 1;
      if (b.spin_t >= SPIN_FRAMES) {
        b.spin_t = -1;
        b.spin_ang = b.spin_dir * Math.PI * 2;
        addScore('360 СПИН!', 450, '#22d3ee');
        combo += 1; combo_timer = COMBO_TIME;
      } else {
        b.spin_ang = b.spin_dir * Math.PI * 2 * (b.spin_t / SPIN_FRAMES);
      }
    }
  } else { b.hold_frames = 0; b.hold_name = ''; }

  if (b.bar_timer > 0) b.bar_timer -= 1;
  if (b.whipping) {
    b.whip_angle += 0.25;
    if (b.whip_angle >= Math.PI * 2) {
      b.whipping = false; b.whip_angle = 0;
      if (!b.grounded) { addScore('TAILWHIP!', 350, '#a3e635'); combo += 1; }
    }
  }

  b.vy += GRAV;
  b.vx *= m.friction;
  if (b.vx > vmax) b.vx = vmax;
  if (b.vx < 0) b.vx = 0;
  b.x += b.vx; b.y += b.vy;
  b.angle += b.v_angle; b.v_angle *= 0.87;
  b.wheel_rot += b.vx * 0.05;

  const wheelbase = (spec.wb || 76) / 2;
  const rxWorld = b.x - Math.cos(b.angle) * wheelbase;
  const fxWorld = b.x + Math.cos(b.angle) * wheelbase;
  const rGround = getTerrainHeight(rxWorld), fGround = getTerrainHeight(fxWorld);
  const targetSlope = Math.atan2(fGround - rGround, wheelbase * 2);
  const centerGround = (rGround + fGround) / 2;
  const bxScreen = W * 0.28;

  if (b.y >= centerGround - RIDE_H) {
    if (!b.grounded) {
      const impact = b.vy;
      const maxVy = spec.max_vy || (spec.full_sus ? 22.0 : 16.5);
      b.r_susp = spec.full_sus ? Math.min(24, impact * 1.5) : 0;
      b.f_susp = Math.min(24, impact * 1.5);
      const rawDiff = mod(b.angle - targetSlope + Math.PI, Math.PI * 2) - Math.PI;
      const angleDiff = Math.abs(rawDiff);
      b.angle = targetSlope + rawDiff;
      const hardCrash = (!spec.full_sus && impact > maxVy && angleDiff > 0.20);
      const susBreak = (impact > maxVy && (angleDiff > 0.10 || impact > maxVy + 4.5));
      const spinUnfinished = (b.spin_t >= 0 && b.spin_t < SPIN_FRAMES);
      const bad = (angleDiff > spec.max_impact || hardCrash || susBreak || b.whipping || RISKY_TRICKS.includes(b.active_trick) || spinUnfinished);
      if (bad) {
        let cTxt;
        if (spinUnfinished) cTxt = 'Недокрут 360 — приземление на бок';
        else if (b.whipping) cTxt = 'Тейлвип на приземлении';
        else if (RISKY_TRICKS.includes(b.active_trick)) cTxt = 'Не отпустил трюк: ' + (TRICK_LABELS[b.active_trick] ? TRICK_LABELS[b.active_trick][0] : b.active_trick);
        else if (susBreak && (spec.full_sus || spec.dual_crown)) {
          if (spec.dual_crown) cTxt = 'Сломал подвеску на огромном дропе: вилка не выдержала удар';
          else if (spec.ebike) cTxt = 'Пробил амортизатор и батарею на приземлении';
          else cTxt = 'Пробил амортизатор — подвеска сломана!';
        } else if (susBreak || hardCrash) cTxt = 'Сломал вилку и раму на жёстком приземлении';
        else if (rawDiff < 0) cTxt = 'Приземление на спину';
        else cTxt = 'Кувырок через руль';
        doCrash(cTxt);
        b.angle = targetSlope;
      } else {
        if (angleDiff < 0.22 && b.air_time > 30) {
          b.vx = Math.min(vmax, b.vx + 2.5);
          addScore('ИДЕАЛЬНЫЙ ВКАТ!', 300, '#4ade80');
          combo += 1; combo_timer = COMBO_TIME;
        }
        if (b.air_time > 75) { addScore('МЕГА-ДРОП!', 600, '#f97316'); combo += 1; combo_timer = COMBO_TIME; }
        if (b.air_time > 15) bumpMissions('landings', 1);
        const flips = Math.floor(Math.abs(b.air_rotation) / 5.2);
        if (flips > 0) {
          const fname = b.air_rotation < 0 ? 'БЭКФЛИП' : 'ФРОНТФЛИП';
          addScore(fname + ' x' + flips + '!', flips * 500 + 200, '#facc15');
          bumpMissions('flips', flips);
          combo += flips; combo_timer = COMBO_TIME;
        }
        if (impact > 9) {
          const gy = firstPerson ? H - 30 : getTerrainHeight(b.x) + camYOff;
          const n = Math.min(14, Math.floor(impact * 0.7));
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.6;
            spawnParticle(bxScreen + (Math.random() * 72 - 36), gy, Math.cos(a) * sp, Math.sin(a) * sp - 1.2,
              Math.floor(16 + Math.random() * 18), m.dirt[Math.floor(Math.random() * m.dirt.length)], 2 + Math.random() * 3, 0.14);
          }
          shake = Math.max(shake, Math.floor(Math.min(10, impact * 0.45)));
        }
      }
    }
    b.y = centerGround - RIDE_H; b.vy = 0; b.grounded = true;
    b.air_rotation = 0; b.air_time = 0; b.spin_t = -1; b.spin_ang = 0;
    b.vx += Math.sin(targetSlope) * 0.30;

    if ((keys.has('shift') || keys.has('c')) && b.vx > 2.2) {
      if (keys.has('shift') && m.bg === 'city' && Math.abs(targetSlope) < 0.05 && b.vx > 12) {
        b.grinding = true; b.angle = targetSlope; score += 5 * combo;
      } else if (keys.has('c')) {
        b.grinding = false; b.angle = targetSlope + 0.36; b.f_susp = 10; score += 3 * combo;
      } else if (keys.has('shift')) {
        b.grinding = false; b.angle = targetSlope - 0.38; b.r_susp = spec.full_sus ? 10 : 0; score += 2 * combo;
      }
      b.manual_time += 1;
      combo_timer = COMBO_TIME;
      if (b.manual_time === 45) {
        const tName = b.grinding ? 'ГРИНД!' : (keys.has('c') ? 'НОУЗ-МАНУАЛ!' : 'МАНУАЛ!');
        addScore(tName, 250, '#38bdf8');
        combo += 1;
      } else if (b.manual_time > 45 && b.manual_time % 30 === 0) score += 15 * combo;
    } else {
      b.manual_time = 0; b.grinding = false;
      b.angle += (targetSlope - b.angle) * 0.4;
    }
    if (b.vx < 1.0 && !b.pedaling) combo = 1;
  } else {
    b.grounded = false; b.grinding = false; b.manual_time = 0;
    b.air_rotation += b.v_angle; b.air_time += 1;
  }

  b.f_susp *= 0.82; b.r_susp *= 0.82;
  if (b.f_susp < 0.05) b.f_susp = 0;
  if (b.r_susp < 0.05) b.r_susp = 0;

  if (b.grounded) {
    const dm = b.vx * 0.0185;
    runDist += dm;
    bumpMissions('distance', dm);
    bumpMissions('safedist', runDist);
  } else {
    bumpMissions('air', 1 / 60);
  }
  bumpMissions('topspeed', b.vx * 4);

  if (combo > 1) {
    combo_timer -= 1;
    if (combo_timer <= 0 && b.grounded) { addText('КОМБО СБРОШЕНО', 45, '#94a3b8'); combo = 1; }
  }

  let targetOff = 0;
  if (b.y < 190) targetOff = 190 - b.y;
  else if (b.y > 470) targetOff = 470 - b.y;
  camYOff += (targetOff - camYOff) * 0.12;
  camPitch += (clamp(b.angle, -0.5, 0.5) - camPitch) * 0.2;

  const scrX = firstPerson ? W * 0.5 : bxScreen;
  if (b.grounded && b.vx > 4 && (b.pedaling || b.braking) && frameCounter % 2 === 0) {
    const gy = firstPerson ? H - 24 : getTerrainHeight(b.x) + camYOff;
    spawnParticle(firstPerson ? scrX + (Math.random() * 240 - 120) : bxScreen - 46, gy,
      -b.vx * 0.22 + Math.random() * 2 - 1.5, -0.4 - Math.random() * 2, Math.floor(14 + Math.random() * 14),
      m.dirt[Math.floor(Math.random() * m.dirt.length)], 1.5 + Math.random() * 2.5, 0.18);
  }
  if (b.grinding) {
    const gy = firstPerson ? H - 40 : getTerrainHeight(b.x) + camYOff;
    for (let i = 0; i < 2; i++) {
      spawnParticle(firstPerson ? W * 0.5 + (Math.random() * 120 - 60) : bxScreen + (Math.random() * 30 - 20), gy,
        -b.vx * 0.35 + Math.random() * 2.5 - 2, -1 - Math.random() * 3, Math.floor(10 + Math.random() * 14),
        ['#ffd700', '#ffffff', '#fb923c'][Math.floor(Math.random() * 3)], 1.5 + Math.random() * 2, 0.3);
    }
  }
  if (shake > 0) shake -= 1;
  if (crashTimer > 0) crashTimer -= 1;
  if (trickTimer > 0) trickTimer -= 1;
  updateParticles();
  updateWeather();
}

/* --------------------------- вспомогательные штуки ------------------------- */
function stripPolygon(top, y0, y1) {
  const pts = [];
  for (const q of top) pts.push(q[0], q[1] + y0);
  for (let i = top.length - 1; i >= 0; i--) pts.push(top[i][0], top[i][1] + y1);
  return pts;
}
function wrapText(text, x, y, maxWidth, lh, color, size, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, x, yy); line = w; yy += lh; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
function drawParticles() {
  for (const p of particles) O(p.x, p.y, p.size, p.size, p.col);
  for (const f of floaters) T(f.text, f.x, f.y, f.col, 13, { bold: true });
}
function drawWeather() {
  for (const p of weather) {
    const x = p.x, y = p.y, s = p.size;
    if (p.kind === 'snow' || p.kind === 'ash' || p.kind === 'dust') O(x, y, s, s, p.col);
    else if (p.kind === 'leaf') O(x, y, s, s * 0.55, p.col);
    else if (p.kind === 'ember') O(x, y, s, s, p.col);
    else if (p.kind === 'firefly') {
      const pulse = 0.5 + 0.5 * Math.sin(frameCounter * 0.09 + p.ph);
      const r = s + pulse * 3;
      O(x, y, r * 2, r * 2, lerpColor('#0f1020', p.col, 0.28));
      O(x, y, r, r, p.col);
    }
  }
}

/* ------------------------------ вид сбоку ---------------------------------- */
function drawGameSide() {
  const spec = BIKES[selectedBike], m = MAPS[mapIdx], b = bike;
  ctx.clearRect(0, 0, W, H);
  const shx = shake > 0 ? Math.floor(Math.random() * (shake * 2 + 1)) - shake : 0;
  const shy = shake > 5 ? Math.floor(Math.random() * (shake * 2 + 1)) - shake : 0;
  const bxScreen = W * 0.28;
  const camX = b.x - bxScreen + shx;
  const offY = camYOff + shy;

  drawBackground(m, camX, 350);
  drawSideDecor(m, camX, offY);

  const top = [];
  let xw = camX - 20;
  while (xw <= camX + W + 20) { top.push([xw - camX, getTerrainHeight(xw) + offY]); xw += 10; }
  const flat = [];
  for (const pt of top) flat.push(pt[0], pt[1]);
  const polyPts = [top[0][0], H + 400];
  for (const v of flat) polyPts.push(v);
  polyPts.push(top[top.length - 1][0], H + 400);
  P(polyPts, m.ground);
  P(stripPolygon(top, 18, 44), lerpColor(m.ground, '#000000', 0.22));
  P(stripPolygon(top, 56, 92), lerpColor(m.ground, '#000000', 0.32));
  P(stripPolygon(top, 130, 190), lerpColor(m.ground, '#000000', 0.40));
  L(flat, m.surface, 4);

  drawFrontDecor(m, camX, offY);

  const gy = getTerrainHeight(b.x) + offY;
  const gap = gy - RIDE_H - (b.y + offY);
  const airH = clamp(gap / 140, 0, 1);
  const sw = ((spec.wb || 76) / 2) * (1 - airH * 0.55);
  if (gy < H + 50) O(bxScreen, gy, sw, 6, lerpColor(m.ground, '#000000', 0.45));

  let squish = b.active_trick === 'TABLETOP' ? 0.45 : 1.0;
  if (['INDIAN', 'SEATGRAB', 'NOTHING'].includes(b.active_trick)) squish = 0.82;
  const whipScale = b.whipping ? Math.cos(b.whip_angle) : 1.0;
  let yawScale = Math.cos(b.spin_ang);
  if (Math.abs(yawScale) < 0.14) yawScale = yawScale >= 0 ? 0.14 : -0.14;
  drawBikeModel(bxScreen, b.y + offY, b.angle, spec, b.f_susp, b.r_susp, whipScale, squish, true,
    b.wheel_rot, 1.0, b.pedal_phase, b.active_trick, b.bar_timer, b.e_mode, b.pedaling, yawScale);

  drawParticles();
  drawWeather();
  drawHud(spec, m);
}

/* ------------------------ вид от первого лица ------------------------------ */
function drawCockpit(spec, m) {
  const b = bike, at = b.active_trick;
  const bob = b.pedaling ? Math.sin(b.pedal_phase) * 3.0 : 0.0;
  const susp = b.f_susp * 1.6;
  let steer = 0;
  if (keys.has('a')) steer = -1; else if (keys.has('d')) steer = 1;
  const cx = W / 2 + steer * 26.0;
  const base = H + 26.0 + bob + susp;

  let roll = 0, dx = 0, dy = 0;
  if (at === 'TABLETOP') { roll = 0.52; dx = -30; dy = 12; }
  else if (at === 'CAN-CAN') { roll = -0.22; dx = 22; dy = -4; }
  else if (at === 'SUPERMAN') { roll = 0.06; dx = 0; dy = 46; }
  else if (at === 'TUCK') { dy = -18; }
  else if (at === 'INDIAN') { roll = 0.28; dx = 26; dy = 8; }
  else if (at === 'SEATGRAB') { roll = -0.15; dx = -18; dy = 30; }
  else if (at === 'NOTHING') { dy = -12; roll = 0.10 * Math.sin(frameCounter * 0.35); }

  const whip = b.whipping ? b.whip_angle : 0;
  const sw = Math.sin(whip) * 190.0;
  let wig = Math.abs(Math.cos(whip)); if (wig < 0.12) wig = 0.12;
  const frameVis = Math.cos(whip);

  const wcx = cx + dx + sw, ww = 250 * wig;
  const wy0 = base - 120 + dy, wy1 = base + 300 + dy;
  O(wcx, (wy0 + wy1) / 2, ww, (wy1 - wy0) / 2, null, '#0b0d10', Math.max(10, 44 * wig));
  O(wcx, (wy0 + 45 + wy1 - 50) / 2, ww * 0.76, ((wy1 - 50) - (wy0 + 45)) / 2, null, '#334155', 4);
  const cxy = base + 90 + dy;
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI * 0.9 + k * Math.PI * 0.3 + b.wheel_rot * 0.6;
    L([wcx, cxy, wcx + Math.cos(a) * 230 * wig, cxy + Math.sin(a) * 230 * wig], '#475569', 4);
  }

  const fcol = spec.fork_color;
  const fxTop = cx + dx, fxBot = cx + dx + sw * 0.8;
  L([fxTop - 96, base - 140 + dy, fxBot - 40, base + 110 + dy], fcol, Math.max(8, 22 * wig));
  L([fxTop + 96, base - 140 + dy, fxBot + 40, base + 110 + dy], fcol, Math.max(8, 22 * wig));
  L([fxTop - 92, base - 130 + dy, fxBot - 52, base + 20 + dy], '#94a3b8', 8);
  L([fxTop + 92, base - 130 + dy, fxBot + 52, base + 20 + dy], '#94a3b8', 8);

  if (frameVis > 0.05) {
    L([W / 2 + dx, H + 80 + dy, cx + dx + sw * 0.2, base - 190 + dy], spec.color, 30);
    if (spec.ebike) {
      const mcol = E_MODES[b.e_mode][3];
      L([cx + dx - 130, base - 40 + dy, cx + dx + 130, base - 40 + dy], '#0f172a', 54);
      L([cx + dx - 96, base - 52 + dy, cx + dx + 96, base - 52 + dy], mcol, 10);
      const bat = Math.floor(b.battery);
      R(cx + dx - 100, base - 34 + dy, 200 * bat / 100, 10, mcol);
    }
  }

  const barY = base - 196 + dy;
  let half = 300;
  if (b.bar_timer > 0) {
    const k = Math.abs(Math.cos((1 - b.bar_timer / 22) * Math.PI));
    half = 300 * (0.2 + 0.8 * k);
  }
  if (at === 'TUCK') half = 240;
  const barCx = cx + dx;
  const rp = (px, py) => {
    const rr = rot(px - barCx, py - barY, roll);
    return [barCx + rr[0], barY + rr[1]];
  };
  const poly = (pts) => {
    const out = [];
    for (const [px, py] of pts) { const q = rp(px, py); out.push(q[0], q[1]); }
    return out;
  };
  const barPts = [[barCx - half, barY + 16], [barCx - half * 0.45, barY - 8], [barCx, barY - 14], [barCx + half * 0.45, barY - 8], [barCx + half, barY + 16]];
  L(poly(barPts), '#0f172a', 20);
  L(poly(barPts), spec.color, 7);

  const hp = HAND_POSE[at] || [0, 0];
  const leftOff = LEFT_RELEASED.includes(at), rightOff = RIGHT_RELEASED.includes(at);
  const sway = Math.sin(frameCounter * 0.25) * 8;
  for (const sgn of [-1, 1]) {
    const gx = barCx + sgn * half, gy = barY + 16;
    L(poly([[gx - sgn * 46, gy - 8], [gx, gy]]), '#1f2937', 30);
    L(poly([[gx + sgn * 10, gy + 22], [gx + sgn * 80, gy + 34]]), '#94a3b8', 7);
    const released = (leftOff && sgn < 0) || (rightOff && sgn > 0);
    let hxp, hyp;
    if (released) {
      const hx = gx + sgn * hp[0], hy = gy + hp[1] + sgn * sway;
      const q = rp(hx, hy); hxp = q[0]; hyp = q[1];
      L([hxp - sgn * 14, H + 60, hxp, hyp], '#cbd5e1', 30);
    } else {
      const q = rp(gx, gy); hxp = q[0]; hyp = q[1];
    }
    OV(hxp - 42, hyp - 30, hxp + 30, hyp + 26, '#f8fafc', '#0f172a', 3);
    OV(hxp - 30, hyp - 18, hxp + 14, hyp + 18, spec.color);
  }
  P(poly([[barCx - 22, barY - 16], [barCx + 22, barY - 16], [barCx + 22, barY + 36], [barCx - 22, barY + 36]]), '#1f2937');
}
function drawGameFirst() {
  const spec = BIKES[selectedBike], m = MAPS[mapIdx], b = bike;
  ctx.clearRect(0, 0, W, H);
  const shy = shake > 5 ? Math.floor(Math.random() * (shake * 2 + 1)) - shake : 0;
  const cx = b.x, cy = b.y - 58, f = W * 0.95;
  let horizon = H * 0.40 - camPitch * 180 + shy;
  const at = b.active_trick, psi = b.spin_ang;
  if (at === 'TABLETOP') horizon += 55; else if (at === 'CAN-CAN') horizon -= 22; else if (at === 'SUPERMAN') horizon -= 34;
  else if (at === 'TUCK') horizon += 26; else if (at === 'INDIAN') horizon += 14;
  else if (at === 'NOTHING') horizon += 10 * Math.sin(frameCounter * 0.35);
  if (psi) horizon += Math.sin(psi) * 24;
  const hw = 64, half = W / 2;
  const cpsi = Math.cos(psi);
  let shift = null, cosk = 0;
  if (Math.abs(cpsi) >= 0.18) { shift = f * (Math.sin(psi) / cpsi); cosk = cpsi; }

  drawBackground(m, cx + psi * 1100, horizon);

  const n = 64, depths = [];
  let d = 14;
  const ratio = Math.pow(1500 / d, 1 / n);
  for (let i = 0; i <= n; i++) { depths.push(d); d *= ratio; }
  const ang = [], ys = [];
  for (const dd of depths) { const a = (getTerrainHeight(cx + dd) - cy) / dd; ang.push(a); ys.push(horizon + f * a); }
  const skyline = Math.min.apply(null, ang);
  const skyY = clamp(horizon + f * skyline, -300, H + 200);

  if (skyY < H) {
    const gb = 12, span = H - skyY, nearGround = lerpColor(m.ground, '#000000', 0.16);
    for (let i = 0; i < gb; i++) {
      const col = lerpColor(m.ground_far, nearGround, i / (gb - 1));
      RC(0, skyY + span * i / gb - 1, W, skyY + span * (i + 1) / gb + 1, col);
    }
    L([0, skyY, W, skyY], lerpColor(m.ground_far, m.surface, 0.4), 2);
  }

  if (shift !== null) {
    const hx = half + shift, wk = Math.abs(cosk);
    for (let i = n - 1; i >= 0; i--) {
      const d0 = depths[i], d1 = depths[i + 1], y0 = ys[i], y1 = ys[i + 1];
      if ((y0 > H + 300 && y1 > H + 300) || (y0 < -300 && y1 < -300)) continue;
      const w0 = hw * f / d0 * wk, w1 = hw * f / d1 * wk;
      const haze = clamp(d0 / 1100, 0, 0.72);
      const baseCol = (i % 4 < 2) ? lerpColor(m.trail, m.surface, 0.22) : m.trail_dark;
      P([hx - w0, y0, hx + w0, y0, hx + w1, y1, hx - w1, y1], lerpColor(baseCol, m.ground_far, haze));
      if (i % 4 < 2 && d0 < 480) L([hx, y0, hx, y1], lerpColor(m.surface, m.ground_far, haze), d0 < 180 ? 3 : 1);
    }
    const leftPts = [], rightPts = [];
    for (let i = 0; i <= n; i++) {
      if (depths[i] > 520) break;
      const w = hw * f / depths[i] * wk;
      leftPts.push(hx - w, ys[i]); rightPts.push(hx + w, ys[i]);
    }
    const edgeCol = lerpColor(m.surface, m.ground_far, 0.3);
    if (leftPts.length >= 4) { L(leftPts, edgeCol, 2); L(rightPts, edgeCol, 2); }
  }

  // объекты по бокам
  const prefixMin = [];
  let cur = 1e9;
  for (const a of ang) { if (a < cur) cur = a; prefixMin.push(cur); }
  const objs = [];
  if (shift !== null && m.bg !== 'empty') {
    const stepO = 74;
    let ox = Math.floor((cx + 24) / stepO) * stepO;
    while (ox < cx + 1350) {
      const depth = ox - cx;
      if (depth > 30) {
        const r1 = rnd(ox * 0.01, 1.0), r2 = rnd(ox * 0.01, 2.0), r3 = rnd(ox * 0.01, 3.0);
        const kind = fpObjectKind(m.bg, r1, ox);
        const tall = ['pine', 'snowpine', 'spire', 'pillar', 'deadtree'].includes(kind);
        const objH = (tall ? 150 : 90) + r2 * 60;
        const scEst = f / depth;
        if ((tall ? 120 : 46) * scEst <= 1050) {
          let j = 0;
          while (j < depths.length && depths[j] < depth) j++;
          const block = j > 0 ? prefixMin[j - 1] : 1e9;
          const aBase = (getTerrainHeight(ox) - cy) / depth;
          const aTop = aBase - objH / depth;
          if (aTop < block) {
            for (const side of [-1, 1]) {
              const lat = side * (hw + 26 + r3 * 70);
              const sxObj = half + shift + lat * f / depth * cosk;
              if (sxObj > -250 && sxObj < W + 250) objs.push([depth, kind, sxObj, horizon + f * aBase, r1, r2, r3, scEst]);
            }
          }
        }
      }
      ox += stepO;
    }
  }
  for (let i = objs.length - 1; i >= 0; i--) {
    const o = objs[i];
    decorObject(o[1], o[2], o[3] + 4 * o[7], o[4], o[5], o[6], o[7], m);
  }

  // линии скорости
  const spd = b.vx / spec.vmax;
  if (spd > 0.78 || b.spin_t >= 0) {
    const lineCol = lerpColor(m.surface, '#ffffff', 0.45);
    for (let k = 0; k < 14; k++) {
      const angL = rnd(frameCounter * 0.37 + k, 3.0) * 6.2832;
      const r0 = 420 + rnd(frameCounter * 0.19 + k, 5.0) * 130;
      const r1 = r0 + 50 + spd * 60;
      L([half + Math.cos(angL) * r0, H * 0.46 + Math.sin(angL) * r0, half + Math.cos(angL) * r1, H * 0.46 + Math.sin(angL) * r1], lineCol, 2);
    }
  }

  drawParticles();
  drawCockpit(spec, m);
  drawWeather();
  drawHud(spec, m);
}

/* ---------------------------------- HUD ------------------------------------ */
function drawHud(spec, m) {
  const b = bike;
  T(m.name.toUpperCase(), 20, 22, m.accent, 15, { align: 'left', bold: true });
  T(spec.name + '  •  вид: ' + (firstPerson ? 'от 1 лица' : 'сбоку'), 20, 44, '#e2e8f0', 10, { align: 'left', bold: true });
  const camTxt = firstPerson ? 'T — вид сбоку' : 'T — вид от 1 лица';
  T('W/S газ-тормоз • A/D наклон-флипы • ПРОБЕЛ прыжок • ' + camTxt + ' • P пауза • M гараж', 20, 64, '#94a3b8', 9, { align: 'left' });
  if (showHelp) {
    T('Воздух: Q тейлвип • X барспин • G 360 спин • E супермен • R ноу-хендер • F тейблтоп • Z кэн-кэн • B индиан • Y так-ноу-хендер • N нотинг • J сит-граб', 20, 82, '#cbd5e1', 9, { align: 'left' });
    T('На земле: SHIFT мануал/гринд • C ноуз-мануал        (в воздухе удерживай A или D для флипа; на приземлении отпусти опасный трюк)', 20, 100, '#94a3b8', 8, { align: 'left' });
    if (spec.ebike) T('V / TAB — переключить режим мотора', 20, 116, '#34d399', 9, { align: 'left', bold: true });
  }
  T('ОЧКИ: ' + Math.floor(score), W - 20, 26, '#ffd700', 20, { align: 'right', bold: true });
  T('КОМБО x' + combo, W - 20, 56, combo > 1 ? '#fb923c' : '#94a3b8', 14, { align: 'right', bold: true });
  if (combo > 1) {
    const frac = clamp(combo_timer / COMBO_TIME, 0, 1);
    R(W - 170, 70, 150, 8, '#111827', '#374151', 1);
    if (frac > 0) R(W - 170, 70, 150 * frac, 8, '#fb923c');
  }
  T('МОНЕТЫ: ' + formatCoins(progress.coins), W - 20, 98, '#fbbf24', 13, { align: 'right', bold: true });
  if (spec.ebike) {
    const mName = E_MODES[b.e_mode][0], mCol = E_MODES[b.e_mode][3], bat = Math.floor(b.battery), y = 118;
    T(mName + '   ' + bat + '%', W - 20, y, mCol, 13, { align: 'right', bold: true });
    R(W - 170, y + 12, 150, 12, '#111827', '#4b5563', 1);
    R(W - 168, y + 14, 146 * bat / 100, 8, bat > 20 ? mCol : '#ef4444');
  }
  if (trickTimer > 0) T(trickText, W / 2, 150, trickColor, 24, { bold: true });

  // мини-карта
  const P0 = m.period, mx0 = W / 2 - 200, my0 = H - 36, mw = 400, mh = 22;
  RC(mx0 - 6, my0 - 20, mx0 + mw + 6, my0 + 6, '#0b0f17', '#2a3345', 1);
  T('ТРАССА', mx0 - 4, my0 - 10, '#64748b', 8, { align: 'left', bold: true });
  const mpts = [];
  const mhs = [];
  for (let k = 0; k <= 120; k++) mhs.push(m.terrain(P0 * k / 120));
  const mmin = Math.min.apply(null, mhs), mmax = Math.max.apply(null, mhs);
  const mspan = Math.max(1, mmax - mmin);
  for (let k = 0; k <= 120; k++) {
    mpts.push(mx0 + mw * k / 120, my0 + 3 + (mh - 6) * (mhs[k] - mmin) / mspan);
  }
  L(mpts, m.accent, 2);
  const px0 = mx0 + mw * mod(b.x, P0) / P0;
  const pcy = my0 + 3 + (mh - 6) * (m.terrain(b.x) - mmin) / mspan;
  L([px0, my0 - 2, px0, my0 + mh + 2], '#ffffff', 1);
  O(px0, pcy, 5, 5, m.accent, '#ffffff', 1);

  // спидометр
  const spd = Math.floor(b.vx * 4), sxp = W - 178, syp = H - 76, r = 58;
  O(sxp, syp, r, r, '#0b0f17', '#2a3345', 2);
  const frac = clamp(b.vx / spec.vmax, 0, 1);
  ctx.beginPath();
  ctx.arc(sxp, syp, r - 9, -210 * Math.PI / 180, (-210 + 240 * frac) * Math.PI / 180);
  ctx.strokeStyle = m.accent; ctx.lineWidth = 8; ctx.lineCap = 'butt'; ctx.stroke();
  T(String(spd), sxp, syp - 6, '#ffffff', 20, { bold: true });
  T('км/ч', sxp, syp + 22, '#94a3b8', 9, { bold: true });

  if (!b.grounded && b.air_time > 6) T('ВОЗДУХ ' + (b.air_time / 60).toFixed(1) + ' с', W / 2, H - 64, '#e2e8f0', 12, { bold: true });
  if (crashTimer > 20 && frameCounter % 6 < 3) RC(4, 4, W - 4, H - 4, null, '#ef4444', 10);
}

/* -------------------------------- больница --------------------------------- */
function drawHospital() {
  ctx.clearRect(0, 0, W, H);
  const fr = frameCounter;
  for (let i = 0; i < 10; i++) RC(0, H * i / 10 - 1, W, H * (i + 1) / 10 + 1, lerpColor('#eef4fa', '#c6d8e6', i / 9));
  RC(0, 560, W, H, '#a9b9c7');
  RC(0, 560, W, 572, '#8ea3b5');
  for (let x = 0; x < W; x += 120) L([x, 572, x - 60, H], '#9db0c0', 2);

  // окно
  RC(70, 140, 330, 360, '#ffffff', '#8ea3b5', 8);
  RC(84, 154, 316, 346, '#8ec9ff');
  for (let i = 0; i < 5; i++) RC(84, 154 + i * 38, 316, 154 + (i + 1) * 38, lerpColor('#6fb5f5', '#cfe9ff', i / 4));
  OV(240, 175, 286, 221, '#fff3b0', '#fde68a', 3);
  for (const q of [[120, 250, 26], [150, 238, 30], [184, 250, 22]]) OV(q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2], '#ffffff');
  L([200, 154, 200, 346], '#ffffff', 8);
  L([84, 250, 316, 250], '#ffffff', 8);
  RC(100, 334, 138, 364, '#c2703a', '#8f4a22', 2);
  L([119, 334, 119, 302], '#2f855a', 3);
  OV(104, 294, 134, 320, '#3c9d5c');

  // красный крест
  RC(420, 150, 500, 230, '#ffffff', '#b6c7d6', 3);
  RC(452, 162, 468, 218, '#e11d48');
  RC(430, 182, 490, 198, '#e11d48');

  // кардиомонитор
  const mx0 = 830, my0 = 105, mx1 = 1135, my1 = 245;
  RC(mx0, my0, mx1, my1, '#0f1b2b', '#64748b', 5);
  RC(mx0 + 14, my0 + 34, mx1 - 14, my1 - 26, '#04220f', '#1e3a2f', 1);
  const mid = (my0 + 34 + my1 - 26) / 2;
  const scroll = (fr % 55) / 55;
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60.0, u = (t + scroll) % 1;
    let dy = 0;
    if (u < 0.05) dy = -24 * Math.sin(u / 0.05 * Math.PI);
    else if (u < 0.12) dy = 12 * Math.sin((u - 0.05) / 0.07 * Math.PI);
    pts.push(mx0 + 20 + (mx1 - mx0 - 40) * t, mid + dy);
  }
  L(pts, '#4ade80', 3);
  const blip = (fr % 30) < 15;
  T('♥ ПУЛЬС 62', mx0 + 18, my0 + 17, blip ? '#fb7185' : '#fda4af', 12, { align: 'left', bold: true });
  T('НОРМА', mx1 - 18, my0 + 17, '#4ade80', 10, { align: 'right', bold: true });

  // капельница
  const ix = 352;
  L([ix, 150, ix, 600], '#94a3b8', 6);
  L([ix - 42, 150, ix + 42, 150], '#94a3b8', 6);
  L([ix - 42, 150, ix - 42, 166], '#94a3b8', 4);
  L([ix + 42, 150, ix + 42, 166], '#94a3b8', 4);
  for (const dxx of [-46, 0, 46]) L([ix, 598, ix + dxx, 640], '#94a3b8', 6);
  L([ix - 58, 640, ix + 58, 640], '#94a3b8', 6);
  const bx = ix - 42;
  RC(bx - 28, 168, bx + 28, 268, '#e0f2fe', '#94a3b8', 3);
  RC(bx - 24, 200, bx + 24, 264, '#93c5fd');
  const dropY = 268 + (fr * 3) % 60;
  OV(bx - 5, dropY - 7, bx + 5, dropY + 7, '#60a5fa');
  L([bx, 268, bx, 540, bx + 60, 520, bx + 110, 470, 640, 452], '#94a3b8', 3);

  // койка
  RC(432, 502, 932, 522, '#8ea3b5', '#64748b', 2);
  L([450, 522, 450, 620], '#64748b', 8);
  L([915, 522, 915, 620], '#64748b', 8);
  RC(430, 330, 452, 600, '#7f8fa3', '#5b6b7c', 2);
  RC(915, 380, 937, 600, '#7f8fa3', '#5b6b7c', 2);
  RC(454, 430, 920, 502, '#f8fafc', '#94a3b8', 3);
  RC(466, 402, 612, 452, '#ffffff', '#cbd5e1', 2);

  // дыхание и тело под одеялом
  const br = Math.sin(fr * 0.07) * 3;
  P([566, 460, 610, 428 - br, 700, 416 - br, 800, 424 - br, 902, 444, 912, 500, 915, 512, 560, 512, 556, 470], '#5b8fc7', '#3c6a9c', 3);
  L([640, 430 - br, 636, 498], '#4a7bb0', 2);
  L([740, 424 - br, 742, 498], '#4a7bb0', 2);
  L([830, 436 - br, 828, 490], '#4a7bb0', 2);
  // нога в гипсе
  L([800, 430 - br, 884, 408 - br], '#e2e8f0', 34);
  L([800, 430 - br, 884, 408 - br], '#ffffff', 28);
  OV(884, 396 - br, 908, 420 - br, '#f6c9a0', '#b98a63', 2);
  // рука в гипсе
  L([608, 446 - br, 672, 462], '#e2e8f0', 30);
  L([608, 446 - br, 672, 462], '#ffffff', 24);
  OV(670, 450, 692, 472, '#f6c9a0', '#b98a63', 2);

  // голова на подушке
  const hx = 540, hy = 410;
  OV(hx - 32, hy - 32, hx + 32, hy + 32, '#f6c9a0', '#b98a63', 3);
  P([hx - 28, hy - 14, hx + 30, hy - 12, hx + 30, hy, hx - 27, hy - 2], '#ffffff', '#cbd5e1', 1);
  L([hx - 20, hy - 8, hx + 20, hy - 6], '#e2e8f0', 2);
  OV(hx + 18, hy - 32, hx + 32, hy - 18, '#ef4444', '#b91c1c', 1);
  for (const ex of [hx - 12, hx + 12]) {
    L([ex - 4, hy + 2, ex + 4, hy + 10], '#3b2f2f', 2);
    L([ex - 4, hy + 10, ex + 4, hy + 2], '#3b2f2f', 2);
  }
  OV(hx - 5, hy + 16, hx + 5, hy + 25, '#7c2d12');

  // сломанный шлем
  OV(360, 596, 440, 650, '#e2e8f0', '#64748b', 3);
  L([392, 604, 404, 624, 390, 634, 406, 646], '#64748b', 2);
  T('шлем', 400, 668, '#64748b', 8);

  // доктор
  const dx0 = 1010;
  L([dx0 - 12, 480, dx0 - 14, 610], '#3b5b8c', 14);
  L([dx0 + 12, 480, dx0 + 14, 610], '#3b5b8c', 14);
  P([dx0 - 38, 360, dx0 + 38, 360, dx0 + 54, 490, dx0 - 54, 490], '#ffffff', '#94a3b8', 3);
  L([dx0, 372, dx0, 486], '#94a3b8', 2);
  OV(dx0 - 22, 318, dx0 + 22, 362, '#f6c9a0', '#b98a63', 2);
  RC(dx0 - 24, 300, dx0 + 24, 322, '#ffffff', '#94a3b8', 2);
  RC(dx0 - 3, 302, dx0 + 3, 320, '#e11d48');
  RC(dx0 - 11, 308, dx0 + 11, 314, '#e11d48');
  L([dx0 - 14, 352, dx0 - 16, 420, dx0 + 6, 440], '#334155', 2);
  OV(dx0 + 2, 434, dx0 + 14, 446, '#94a3b8', '#334155', 1);
  RC(dx0 + 38, 400, dx0 + 82, 458, '#fde68a', '#b45309', 2);
  L([dx0 + 46, 414, dx0 + 74, 414], '#92400e', 2);
  L([dx0 + 46, 424, dx0 + 70, 424], '#92400e', 2);
  T('Д-р ШЛЕМ', dx0, 286, '#334155', 9, { bold: true });

  // заголовок
  T(hospitalTitle, W / 2 + 3, 58, '#ffffff', 42, { bold: true });
  T(hospitalTitle, W / 2, 55, '#dc2626', 42, { bold: true });
  T(hospitalNote, W / 2, 96, '#334155', 14, { bold: true });
  T('Причина: ' + hospitalCause, W / 2, 120, '#b91c1c', 12);
  T('СЧЁТ СОХРАНЁН: ' + Math.floor(score), W - 24, 26, '#334155', 12, { align: 'right', bold: true });
  T('ГОРОДСКАЯ БОЛЬНИЦА №2', 24, 26, '#64748b', 11, { align: 'left', bold: true });

  // таймер выписки
  const frac = clamp(hospitalTimer / HOSPITAL_FRAMES, 0, 1);
  const rem = HOSPITAL_SECONDS * frac;
  const bx0 = W / 2 - 260, bx1 = W / 2 + 260, by0 = 626, by1 = 682;
  RC(bx0, by0, bx1, by1, '#0f1b2b', '#64748b', 2);
  T('ВЫПИСКА ИЗ БОЛЬНИЦЫ ЧЕРЕЗ ' + rem.toFixed(1) + ' с', W / 2, by0 + 20, '#f8fafc', 15, { bold: true });
  RC(bx0 + 20, by0 + 36, bx1 - 20, by0 + 48, '#334155');
  RC(bx0 + 20, by0 + 36, bx0 + 20 + (bx1 - bx0 - 40) * frac, by0 + 48, '#4ade80');
}

/* ------------------------------ пауза и меню -------------------------------- */
function drawPause() {
  ctx.clearRect(0, 0, W, H);
  RC(0, 0, W, H, '#0b0e15');
  const m = MAPS[mapIdx], spec = BIKES[selectedBike];
  T('ПАУЗА', W / 2, 250, '#ffffff', 46, { bold: true });
  T(m.name + '  •  ' + spec.name, W / 2, 310, m.accent, 16, { bold: true });
  T('P — продолжить заезд     •     M — в гараж', W / 2, 370, '#cbd5e1', 14);
  T('T — переключить вид от первого лица', W / 2, 410, '#94a3b8', 12);
}
function drawMenu() {
  const spec = BIKES[selectedBike], m = MAPS[mapIdx];
  const rk = RANKS[spec.rank] || RANKS[0];
  const owned = isBikeOwned(selectedBike);
  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) RC(0, H * i / 10 - 1, W, H * (i + 1) / 10 + 1, lerpColor('#0a0d14', '#182033', i / 9));
  T('MTB GARAGE 2.0  //  ГАРАЖ И ТРАССЫ', W / 2, 20, '#ffffff', 20, { bold: true });
  T('МОНЕТЫ: ' + formatCoins(progress.coins), W - 30, 20, '#fbbf24', 16, { align: 'right', bold: true });
  T('A / D — велосипед   •   W / S — трасса   •   ENTER / ПРОБЕЛ — старт или покупка   •   на телефоне — кнопки внизу', W / 2, 40, '#94a3b8', 10);

  // Сетка всех 20 велосипедов 5×4: слева сверху «дурацкие», справа снизу «имбовые».
  const cardW = 208, gap = 12, startX = Math.floor((W - (cardW * 5 + gap * 4)) / 2);
  const cardH = 24, cardGap = 4, bikesTop = 52;
  for (let i = 0; i < BIKES.length; i++) {
    const bb = BIKES[i], rkI = RANKS[bb.rank] || RANKS[0];
    const row = Math.floor(i / 5), col = i % 5;
    const cx = startX + col * (cardW + gap), cy = bikesTop + row * (cardH + cardGap);
    const sel = i === selectedBike, own = isBikeOwned(i);
    RC(cx, cy, cx + cardW, cy + cardH, sel ? '#222a3d' : (own ? '#141a29' : '#0f1420'), sel ? (bb.glow || bb.color) : '#2a3345', sel ? 2 : 1);
    RC(cx + 1, cy + 1, cx + 5, cy + cardH - 1, rkI.color);
    T(bb.short, cx + 11, cy + cardH / 2, sel ? '#ffffff' : (own ? '#cbd5e1' : '#7b879c'), 9, { align: 'left', bold: sel });
    const rightTxt = own ? rkI.code : formatCoins(bb.price) + ' М';
    T(rightTxt, cx + cardW - 7, cy + cardH / 2, own ? rkI.color : '#fbbf24', 9, { align: 'right', bold: true });
  }

  // Панель выбранного байка и трассы
  RC(56, 168, W - 56, 548, '#101624', '#26304a', 2);
  const pvScale = 1.9 * clamp(80 / Math.max(58, spec.wb), 0.78, 1.45);
  const pvGround = 414;
  const pvY = pvGround - 42 * pvScale;
  L([92, 418, 434, 418], '#475569', 4);
  drawBikeModel(263, pvY, 0, spec, 0, 0, 1, 1, false, 0, pvScale, 0, null, 0, 2);
  T('ПРЕВЬЮ  •  ' + spec.name, 263, 438, '#64748b', 9, { bold: true });
  T('РАНГ: ' + rk.code + ' — ' + rk.name, 263, 462, rk.color, 13, { bold: true });
  if (owned) T('ВЫБРАН ДЛЯ ЗАЕЗДА', 263, 486, '#4ade80', 11, { bold: true });
  else T('НЕ КУПЛЕН • ЦЕНА: ' + formatCoins(spec.price) + ' МОНЕТ', 263, 486, '#fbbf24', 11, { bold: true });

  const ix = 470, iw = W - 56 - ix - 26;
  T(spec.name, ix, 190, spec.color, 19, { align: 'left', bold: true });
  T(spec.type, ix, 210, '#cbd5e1', 11, { align: 'left', bold: true });
  T('РАНГ: ' + rk.code + ' — ' + rk.name, ix, 230, rk.color, 12, { align: 'left', bold: true });
  if (owned) T('КУПЛЕН', W - 82, 230, '#4ade80', 12, { align: 'right', bold: true });
  else T('ЦЕНА: ' + formatCoins(spec.price) + ' МОНЕТ', W - 82, 230, '#fbbf24', 12, { align: 'right', bold: true });
  wrapText(spec.desc, ix, 250, iw, 12, '#94a3b8', 10, false);

  const maxAcc = spec.ebike ? spec.accel + 0.48 : spec.accel;
  const stats = [
    ['Подвеска / Ударопрочность', (spec.max_vy || 20) / 36],
    ['Разгон / Тяга', maxAcc / 0.90],
    ['Высота прыжка', Math.abs(spec.jump) / 16.0],
    ['Скорость крутки', spec.spin / 0.036],
  ];
  for (let idx = 0; idx < stats.length; idx++) {
    const sy = 302 + idx * 20;
    T(stats[idx][0], ix, sy, '#94a3b8', 10, { align: 'left' });
    RC(ix + 230, sy - 7, ix + 590, sy + 7, '#0b0f17');
    RC(ix + 230, sy - 7, ix + 230 + Math.floor(360 * clamp(stats[idx][1], 0, 1)), sy + 7, spec.color);
  }

  T('ТРАССА ' + (mapIdx + 1) + ' / ' + MAPS.length + ': ' + m.name.toUpperCase(), ix, 392, m.accent, 13, { align: 'left', bold: true });
  T(m.tag, ix, 410, '#cbd5e1', 9, { align: 'left', bold: true });
  wrapText(m.desc, ix, 426, iw, 11, '#94a3b8', 9, false);

  const px0 = ix, py0 = 470, pw = iw, ph = 22;
  RC(px0, py0, px0 + pw, py0 + ph, '#0b0f17', '#2a3345', 1);
  const prof = [], hs = [], P0 = m.period;
  for (let k = 0; k <= 80; k++) hs.push(m.terrain(P0 * k / 80));
  const hmin = Math.min.apply(null, hs), hmax = Math.max.apply(null, hs);
  const span = Math.max(1, hmax - hmin);
  for (let k = 0; k <= 80; k++) {
    prof.push(px0 + 3 + (pw - 6) * k / 80, py0 + 3 + (ph - 6) * (hs[k] - hmin) / span);
  }
  L(prof, m.accent, 2);
  T('ПРОФИЛЬ ТРАССЫ', px0 + 6, py0 - 8, '#64748b', 8, { align: 'left', bold: true });

  const chipW = 176, chipH = 26, chipGap = 8, chipCols = 6;
  const sx0 = Math.floor((W - (chipW * chipCols + chipGap * (chipCols - 1))) / 2);
  for (let i = 0; i < MAPS.length; i++) {
    const mm = MAPS[i], row = Math.floor(i / chipCols), col = i % chipCols;
    const x = sx0 + col * (chipW + chipGap), y = 556 + row * 30, sel = i === mapIdx;
    RC(x, y, x + chipW, y + chipH, sel ? '#22304a' : '#131a29', sel ? mm.accent : '#2a3345', sel ? 2 : 1);
    T((i + 1) + '. ' + mm.name, x + 8, y + chipH / 2, sel ? '#ffffff' : '#94a3b8', 9, { align: 'left', bold: sel });
  }
  T('Стрелки / W A S D — выбор   •   ENTER / ПРОБЕЛ — старт или покупка   •   T — вид   •   P — пауза   •   M — гараж', W / 2, 632, '#cbd5e1', 9);
  T('20 байков от «Дурацких» до «Имбовых»! Собирай награды в «МИССИЯХ» и покупай велики в «МАГАЗИНЕ».', W / 2, 652, '#fbbf24', 9);
}

/* -------------------------- ввод: клавиатура и тач -------------------------- */
const elMenu = document.getElementById('menu-ui');
const elTouch = document.getElementById('touch');
const elTricks = document.getElementById('tricks');
const elStartBtn = document.getElementById('startBtn');
const elMissionsPanel = document.getElementById('missions-panel');
const elShopPanel = document.getElementById('shop-panel');
const elMissionsBody = document.getElementById('missionsBody');
const elShopBody = document.getElementById('shopBody');
const elMissionsCoins = document.getElementById('missionsCoins');
const elShopCoins = document.getElementById('shopCoins');
const elToast = document.getElementById('toast');
let toastTimer = null;

function updateStartButton() {
  if (!elStartBtn) return;
  const owned = isBikeOwned(selectedBike);
  elStartBtn.classList.toggle('buy', !owned);
  elStartBtn.textContent = owned ? 'СТАРТ ▶' : 'КУПИТЬ: ' + formatCoins(BIKES[selectedBike].price);
}
function updatePanelCoins() {
  if (elMissionsCoins) elMissionsCoins.textContent = 'МОНЕТЫ: ' + formatCoins(progress.coins);
  if (elShopCoins) elShopCoins.textContent = 'МОНЕТЫ: ' + formatCoins(progress.coins);
}
function syncUI() {
  if (elMenu) elMenu.classList.toggle('hidden', gameState !== 'MENU' || editControls);
  if (elTouch) elTouch.classList.toggle('hidden', !(editControls || (gameState !== 'MENU' && gameState !== 'HOSPITAL')));
  if (elTricks && (editControls || (gameState !== 'PLAY' && gameState !== 'PAUSE'))) elTricks.classList.add('hidden');
  updateStartButton();
  updatePanelCoins();
}

function showToast(text, isError) {
  if (!elToast) return;
  elToast.textContent = text;
  elToast.classList.remove('hidden');
  elToast.classList.toggle('error', !!isError);
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { elToast.classList.add('hidden'); toastTimer = null; }, 2400);
}
function fmtCountdown(ms, withHours) {
  if (ms < 0) ms = 0;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  if (withHours || h > 0) return h + ':' + pad2(m) + ':' + pad2(s);
  return pad2(m) + ':' + pad2(s);
}
function periodRemaining() {
  const now = new Date();
  const nextH = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 0, 0, 0);
  const nextD = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return { hourly: Math.max(0, nextH.getTime() - now.getTime()), daily: Math.max(0, nextD.getTime() - now.getTime()) };
}
function missionItemHtml(period, m, idx) {
  const done = m.progress >= m.target - 1e-6;
  const pct = clamp(m.progress / m.target * 100, 0, 100);
  const cls = m.claimed ? ' claimed' : (done ? ' done' : '');
  const btnTxt = m.claimed ? 'ПОЛУЧЕНО' : done ? 'ПОЛУЧИТЬ' : 'В ПРОЦЕССЕ';
  const ready = (!m.claimed && done) ? ' ready' : '';
  const dis = (m.claimed || !done) ? ' disabled' : '';
  return '<div class="ms-item' + cls + '">' +
    '<div class="ms-info"><div class="ms-name">' + missionTitle(m) + '</div>' +
    '<div class="ms-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
    '<div class="ms-meta"><span>' + missionProgressText(m) + '</span><span class="ms-reward">НАГРАДА: ' + formatCoins(m.reward) + ' МОНЕТ</span></div></div>' +
    '<button class="ms-claim' + ready + '" data-period="' + period + '" data-idx="' + idx + '"' + dis + '>' + btnTxt + '</button></div>';
}
function renderMissionsPanel() {
  ensureMissions();
  updatePanelCoins();
  if (!elMissionsBody) return;
  const rem = periodRemaining();
  const blocks = [
    { key: 'hourly', title: 'ЕЖЕЧАСНЫЕ МИССИИ', until: fmtCountdown(rem.hourly, false) },
    { key: 'daily', title: 'ЕЖЕДНЕВНЫЕ МИССИИ', until: fmtCountdown(rem.daily, true) },
  ];
  let html = '';
  for (const b of blocks) {
    const block = progress.missions[b.key];
    if (!block) continue;
    html += '<div class="ms-section"><div class="ms-section-head"><span>' + b.title + '</span><span class="ms-timer" data-period="' + b.key + '">СБРОС ЧЕРЕЗ ' + b.until + '</span></div>';
    for (let i = 0; i < block.missions.length; i++) html += missionItemHtml(b.key, block.missions[i], i);
    html += '</div>';
  }
  elMissionsBody.innerHTML = html;
}
function updateMissionTimers() {
  if (!elMissionsPanel || elMissionsPanel.classList.contains('hidden')) return;
  const rem = periodRemaining();
  elMissionsPanel.querySelectorAll('.ms-timer[data-period]').forEach((el) => {
    const p = el.dataset.period;
    const ms = p === 'hourly' ? rem.hourly : rem.daily;
    el.textContent = 'СБРОС ЧЕРЕЗ ' + fmtCountdown(ms, p === 'daily');
  });
  updatePanelCoins();
}
function renderShopPanel() {
  updatePanelCoins();
  if (!elShopBody) return;
  let html = '';
  for (let i = 0; i < BIKES.length; i++) {
    const b = BIKES[i], rk = RANKS[b.rank] || RANKS[0], own = isBikeOwned(i), sel = i === selectedBike;
    const cls = (own ? ' owned' : ' locked') + (sel ? ' selected' : '');
    const btnCls = own ? (sel ? 'select current' : 'select') : 'buy';
    const btnTxt = own ? (sel ? 'ВЫБРАН' : 'ВЫБРАТЬ') : 'КУПИТЬ';
    const disabled = (own && sel) ? ' disabled' : '';
    html += '<div class="shop-item' + cls + '" style="--rk:' + rk.color + '">' +
      '<div class="shop-rank">' + rk.code + '</div>' +
      '<div class="shop-info"><div class="shop-name">' + b.name + (sel ? '<span class="shop-selected">ВЫБРАН</span>' : '') + '</div>' +
      '<div class="shop-type">' + rk.name + ' • ' + b.type + '</div></div>' +
      '<div class="shop-price">' + (own ? 'КУПЛЕН' : formatCoins(b.price) + ' МОНЕТ') + '</div>' +
      '<button class="shop-btn ' + btnCls + '" data-shop="' + i + '"' + disabled + '>' + btnTxt + '</button></div>';
  }
  elShopBody.innerHTML = html;
}
function closeOverlayPanels(except) {
  if (except !== 'missions' && elMissionsPanel) elMissionsPanel.classList.add('hidden');
  if (except !== 'shop' && elShopPanel) elShopPanel.classList.add('hidden');
}
function openMissionsPanel() {
  closeControlsPanel();
  closeOverlayPanels('missions');
  renderMissionsPanel();
  if (elMissionsPanel) elMissionsPanel.classList.remove('hidden');
}
function openShopPanel() {
  closeControlsPanel();
  closeOverlayPanels('shop');
  renderShopPanel();
  if (elShopPanel) elShopPanel.classList.remove('hidden');
}
function refreshOverlayPanels() {
  if (elMissionsPanel && !elMissionsPanel.classList.contains('hidden')) renderMissionsPanel();
  if (elShopPanel && !elShopPanel.classList.contains('hidden')) renderShopPanel();
  updatePanelCoins();
}
function initOverlayUI() {
  const mc = document.getElementById('missionsClose');
  if (mc) mc.addEventListener('click', () => closeOverlayPanels());
  const sc = document.getElementById('shopClose');
  if (sc) sc.addEventListener('click', () => closeOverlayPanels());
  const adBtn = document.getElementById('rewardAdBtn');
  if (adBtn) adBtn.addEventListener('click', watchRewardAd);
  if (elMissionsPanel) elMissionsPanel.addEventListener('click', (e) => { if (e.target === elMissionsPanel) closeOverlayPanels(); });
  if (elShopPanel) elShopPanel.addEventListener('click', (e) => { if (e.target === elShopPanel) closeOverlayPanels(); });
  if (elMissionsBody) {
    elMissionsBody.addEventListener('click', (e) => {
      const btn = e.target.closest('.ms-claim.ready');
      if (!btn) return;
      e.preventDefault();
      claimMission(btn.dataset.period, parseInt(btn.dataset.idx, 10));
    });
  }
  if (elShopBody) {
    elShopBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-shop]');
      if (!btn || btn.disabled) return;
      e.preventDefault();
      const idx = parseInt(btn.dataset.shop, 10);
      if (isBikeOwned(idx)) {
        if (selectBikeIndex(idx)) { renderShopPanel(); syncUI(); }
      } else {
        const res = buyBike(idx);
        if (!res.ok && res.reason === 'coins') showToast('НЕ ХВАТАЕТ ' + formatCoins(res.need) + ' МОНЕТ', true);
        renderShopPanel();
      }
    });
  }
  window.addEventListener('beforeunload', () => { if (progressDirty) saveProgress(); });
  setInterval(() => {
    const changed = ensureMissions();
    if (elMissionsPanel && !elMissionsPanel.classList.contains('hidden')) {
      if (changed) renderMissionsPanel(); else updateMissionTimers();
    }
    if (elShopPanel && !elShopPanel.classList.contains('hidden')) updatePanelCoins();
    updateStartButton();
  }, 1000);
}

/* ------------------------------ панель команд ------------------------------ */
function openCmdPanel() {
  closeControlsPanel();
  closeOverlayPanels();
  const panel = document.getElementById('cmd-panel');
  if (!panel) return;
  panel.classList.remove('hidden');
  setCmdResult('', '');
  const input = document.getElementById('cmdInput');
  if (input) { input.value = ''; setTimeout(() => { try { input.focus(); } catch (err) { /* ignore */ } }, 30); }
}
function closeCmdPanel() {
  const panel = document.getElementById('cmd-panel');
  if (panel) panel.classList.add('hidden');
}
function setCmdResult(text, cls) {
  const el = document.getElementById('cmdResult');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'cmd-result' + (cls ? ' ' + cls : '');
}
function runCommand(raw) {
  const cmd = String(raw || '').replace(/^\s+|\s+$/g, '').toUpperCase();
  if (!cmd) { setCmdResult('Введи команду. Например: WSDT', 'err'); return false; }
  if (cmd === 'WSDT') {
    const before = progress.owned.length;
    unlockAllBikes();
    refreshOverlayPanels();
    syncUI();
    const msg = 'WSDT: ВСЕ ' + BIKES.length + ' ВЕЛИКОВ ОТКРЫТЫ' + (before < BIKES.length ? ' (+' + (BIKES.length - before) + ')' : ' (УЖЕ БЫЛИ ОТКРЫТЫ)');
    setCmdResult(msg, 'ok');
    showToast(msg);
    return true;
  }
  setCmdResult('НЕИЗВЕСТНАЯ КОМАНДА: ' + cmd, 'err');
  return false;
}
function initCmdUI() {
  const btn = document.getElementById('cmdBtn');
  const panel = document.getElementById('cmd-panel');
  const close = document.getElementById('cmdClose');
  const run = document.getElementById('cmdRun');
  const input = document.getElementById('cmdInput');
  if (btn && panel) btn.addEventListener('click', () => {
    if (panel.classList.contains('hidden')) openCmdPanel(); else closeCmdPanel();
  });
  if (close) close.addEventListener('click', closeCmdPanel);
  if (panel) panel.addEventListener('click', (e) => { if (e.target === panel) closeCmdPanel(); });
  if (run) run.addEventListener('click', () => runCommand(input ? input.value : ''));
  if (input) input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); runCommand(input.value); }
    else if (e.key === 'Escape') { e.preventDefault(); closeCmdPanel(); }
  });
  if (input) input.addEventListener('keyup', (e) => e.stopPropagation());
}

/* ----------------------- раскладка сенсорного управления ----------------------- */
const CTL_KEY = 'mtb_controls_v1';
const CTL_SCHEMES = ['std', 'gastop', 'jumptop', 'custom'];
const CTL_DEFAULT = 'jumptop';
let editControls = false;
let controlsCfg = { scheme: CTL_DEFAULT, pos: null };
let dragState = null;

function loadControls() {
  try {
    const raw = localStorage.getItem(CTL_KEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    if (!o || CTL_SCHEMES.indexOf(o.scheme) < 0) return;
    controlsCfg.scheme = o.scheme;
    controlsCfg.pos = (o.pos && typeof o.pos === 'object') ? o.pos : null;
    if (controlsCfg.scheme === 'custom' && !controlsCfg.pos) controlsCfg.scheme = CTL_DEFAULT;
  } catch (err) { /* ignore */ }
}

function saveControls() {
  try { localStorage.setItem(CTL_KEY, JSON.stringify(controlsCfg)); } catch (err) { /* ignore */ }
}

function ctlButtons() {
  return ['w', 'space', 'a', 'd']
    .map((k) => document.querySelector('#touch .tbtn.movable[data-key="' + k + '"]'))
    .filter(Boolean);
}

function ctlSizeClass(btn) {
  if (btn.classList.contains('wide')) return 'wide';
  if (btn.classList.contains('steer')) return 'steer';
  return 'big';
}

function applyCustomPositions() {
  const vw = window.innerWidth || 1, vh = window.innerHeight || 1;
  const pos = controlsCfg.pos || {};
  ctlButtons().forEach((btn) => {
    const p = pos[btn.dataset.key];
    if (!p) return;
    btn.classList.remove('big', 'wide');
    if (p.c === 'wide') btn.classList.add('wide');
    else if (p.c === 'steer') btn.classList.add('steer');
    else btn.classList.add('big');
    btn.classList.add('abs');
    const w = btn.offsetWidth || 0, h = btn.offsetHeight || 0;
    let x = Math.round(p.x * vw), y = Math.round(p.y * vh);
    x = Math.max(0, Math.min(vw - w, x));
    y = Math.max(0, Math.min(vh - h, y));
    btn.style.position = 'fixed';
    btn.style.left = x + 'px';
    btn.style.top = y + 'px';
    btn.style.zIndex = 34;
  });
}

function applyLayout() {
  const elTouchEl = document.getElementById('touch');
  if (!elTouchEl) return;
  const scheme = CTL_SCHEMES.indexOf(controlsCfg.scheme) >= 0 ? controlsCfg.scheme : CTL_DEFAULT;
  elTouchEl.classList.remove('scheme-std', 'scheme-gastop', 'scheme-jumptop', 'scheme-custom');
  elTouchEl.classList.add('scheme-' + scheme);
  const top = elTouchEl.querySelector('.pad-left-top');
  const right = elTouchEl.querySelector('.pad-right');
  const gas = elTouchEl.querySelector('.tbtn[data-key="w"]');
  const jump = elTouchEl.querySelector('.tbtn[data-key="space"]');
  const steerA = elTouchEl.querySelector('.tbtn[data-key="a"]');
  const steerD = elTouchEl.querySelector('.tbtn[data-key="d"]');
  if (!top || !right || !gas || !jump || !steerA || !steerD) return;
  ctlButtons().forEach((b) => {
    b.classList.remove('abs', 'big', 'wide');
    b.removeAttribute('style');
  });
  gas.classList.add('big');
  jump.classList.add('big');
  if (scheme === 'custom') {
    steerA.classList.add('steer');
    steerD.classList.add('steer');
    applyCustomPositions();
    return;
  }
  if (scheme === 'std') {
    right.appendChild(gas);
    right.appendChild(jump);
  } else if (scheme === 'gastop') {
    gas.classList.remove('big');
    gas.classList.add('wide');
    top.appendChild(gas);
    right.appendChild(jump);
  } else {
    jump.classList.remove('big');
    jump.classList.add('wide');
    top.appendChild(jump);
    right.appendChild(gas);
  }
}

function refreshControlsPanel() {
  document.querySelectorAll('#controls-panel .cp-btn[data-scheme]').forEach((b) => {
    b.classList.toggle('selected', b.dataset.scheme === controlsCfg.scheme);
  });
  const hint = document.getElementById('cpHint');
  if (hint) {
    hint.textContent = controlsCfg.scheme === 'custom'
      ? 'Сейчас: своя раскладка. Её можно поменять, нажав «РАССТАВИТЬ КНОПКИ САМОМУ».'
      : 'Выбери схему или расставь кнопки под себя — настройка сохранится на этом устройстве.';
  }
}

function openControlsPanel() {
  if (editControls) return;
  if (gameState === 'PLAY') { gameState = 'PAUSE'; keys.clear(); yandexGameplayStop(); syncUI(); }
  const panel = document.getElementById('controls-panel');
  if (panel) panel.classList.remove('hidden');
  refreshControlsPanel();
}

function closeControlsPanel() {
  const panel = document.getElementById('controls-panel');
  if (panel) panel.classList.add('hidden');
}

function setScheme(scheme) {
  if (scheme !== 'custom' && CTL_SCHEMES.indexOf(scheme) < 0) scheme = CTL_DEFAULT;
  controlsCfg.scheme = scheme;
  if (scheme !== 'custom') controlsCfg.pos = null;
  applyLayout();
  saveControls();
  refreshControlsPanel();
}

function enterCustomLayout() {
  closeControlsPanel();
  editControls = true;
  syncUI();
  const elTouchEl = document.getElementById('touch');
  if (elTouchEl) elTouchEl.classList.add('editing');
  const vw = window.innerWidth || 1, vh = window.innerHeight || 1;
  const pos = {};
  ctlButtons().forEach((btn) => {
    const r = btn.getBoundingClientRect();
    pos[btn.dataset.key] = { x: r.left / vw, y: r.top / vh, c: ctlSizeClass(btn) };
  });
  controlsCfg.pos = pos;
  controlsCfg.scheme = 'custom';
  saveControls();
  applyLayout();
  const bar = document.getElementById('layout-bar');
  if (bar) bar.classList.remove('hidden');
}

function finishEditControls() {
  editControls = false;
  const elTouchEl = document.getElementById('touch');
  if (elTouchEl) elTouchEl.classList.remove('editing');
  const bar = document.getElementById('layout-bar');
  if (bar) bar.classList.add('hidden');
  if (dragState) { dragState.btn.classList.remove('dragging'); dragState = null; }
  if (controlsCfg.scheme === 'custom' && controlsCfg.pos) applyLayout();
  saveControls();
  syncUI();
}

function startDrag(btn, e) {
  const r = btn.getBoundingClientRect();
  dragState = { btn, id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height };
  btn.classList.add('dragging');
  try { if (btn.setPointerCapture && e.pointerId !== undefined) btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
}

function moveDrag(e) {
  if (!dragState || e.pointerId !== dragState.id) return;
  if (e.cancelable) e.preventDefault();
  const vw = window.innerWidth, vh = window.innerHeight;
  let x = e.clientX - dragState.dx, y = e.clientY - dragState.dy;
  x = Math.max(0, Math.min(vw - dragState.w, x));
  y = Math.max(0, Math.min(vh - dragState.h, y));
  dragState.btn.style.left = Math.round(x) + 'px';
  dragState.btn.style.top = Math.round(y) + 'px';
}

function endDrag(e) {
  if (!dragState) return;
  if (e && e.pointerId !== undefined && e.pointerId !== dragState.id) return;
  const btn = dragState.btn;
  btn.classList.remove('dragging');
  const r = btn.getBoundingClientRect();
  if (controlsCfg.pos) {
    controlsCfg.pos[btn.dataset.key] = {
      x: r.left / (window.innerWidth || 1),
      y: r.top / (window.innerHeight || 1),
      c: ctlSizeClass(btn),
    };
    saveControls();
  }
  dragState = null;
}

function initControlsUI() {
  const ctrlBtnEl = document.getElementById('ctrlBtn');
  if (ctrlBtnEl) ctrlBtnEl.addEventListener('click', openControlsPanel);
  const panel = document.getElementById('controls-panel');
  if (panel) {
    panel.addEventListener('click', (e) => {
      if (e.target === panel) { closeControlsPanel(); return; }
      const schemeBtn = e.target.closest('[data-scheme]');
      if (schemeBtn) { setScheme(schemeBtn.dataset.scheme); }
    });
  }
  const moveBtn = document.getElementById('cpMoveBtn');
  if (moveBtn) moveBtn.addEventListener('click', enterCustomLayout);
  const resetBtn = document.getElementById('cpResetBtn');
  if (resetBtn) resetBtn.addEventListener('click', () => setScheme(CTL_DEFAULT));
  const doneBtn = document.getElementById('cpDoneBtn');
  if (doneBtn) doneBtn.addEventListener('click', closeControlsPanel);
  const layoutDone = document.getElementById('layoutDone');
  if (layoutDone) layoutDone.addEventListener('click', finishEditControls);
  document.addEventListener('pointermove', moveDrag, { passive: false });
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => { if (controlsCfg.scheme === 'custom') applyCustomPositions(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { if (controlsCfg.scheme === 'custom') applyCustomPositions(); }, 250));
}

function keyFromEvent(e) {
  const code = e.code || '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
  const m = {
    ArrowLeft: 'a', ArrowRight: 'd', ArrowUp: 'w', ArrowDown: 's', Space: 'space', Enter: 'return', NumpadEnter: 'return',
    ShiftLeft: 'shift', ShiftRight: 'shift', Tab: 'tab', Escape: 'esc',
  };
  return m[code] || null;
}

function onKeyDown(name) {
  if (!name) return;
  keys.add(name);
  if (gameState === 'MENU') {
    if (name === 'a') browseBike(-1);
    else if (name === 'd') browseBike(1);
    else if (name === 'w') mapIdx = (mapIdx - 1 + MAPS.length) % MAPS.length;
    else if (name === 's') mapIdx = (mapIdx + 1) % MAPS.length;
    else if (/^[0-9]$/.test(name)) mapIdx = (parseInt(name, 10) - 1 + MAPS.length) % MAPS.length;
    else if (name === 'esc') { closeOverlayPanels(); return; }
    else if (name === 'return' || name === 'space') { tryStartGame(); return; }
    syncUI();
    return;
  }
  if (gameState === 'PAUSE') {
    if (['p', 'esc', 'return', 'space'].includes(name)) { autoPausedByPlatform = false; gameState = 'PLAY'; keys.clear(); yandexGameplayStart(); syncUI(); }
    else if (name === 'm') { autoPausedByPlatform = false; gameState = 'MENU'; keys.clear(); yandexGameplayStop(); syncUI(); }
    else if (name === 't') firstPerson = !firstPerson;
    return;
  }
  if (gameState === 'HOSPITAL') {
    keys.clear();
    if (name === 'm' || name === 'esc') { gameState = 'MENU'; yandexGameplayStop(); syncUI(); }
    return;
  }
  // PLAY
  if (name === 'm' || name === 'esc') { gameState = 'MENU'; keys.clear(); yandexGameplayStop(); syncUI(); return; }
  if (name === 'p') { gameState = 'PAUSE'; keys.clear(); yandexGameplayStop(); syncUI(); return; }
  if (name === 't') { firstPerson = !firstPerson; addText(firstPerson ? 'ВИД ОТ ПЕРВОГО ЛИЦА' : 'ВИД СБОКУ', 45, '#e2e8f0'); return; }
  if (name === 'h') { showHelp = !showHelp; return; }
  const spec = BIKES[selectedBike];
  if ((name === 'v' || name === 'tab') && spec.ebike) {
    bike.e_mode = (bike.e_mode + 1) % E_MODES.length;
    addText('РЕЖИМ МОТОРА: ' + E_MODES[bike.e_mode][0], 45, E_MODES[bike.e_mode][3]);
    return;
  }
  if (/^[0-9]$/.test(name)) {
    const idx = (parseInt(name, 10) - 1 + MAPS.length) % MAPS.length;
    if (idx !== mapIdx) {
      mapIdx = idx; teleportToStart();
      addText('ТРАССА: ' + MAPS[mapIdx].name.toUpperCase(), 60, MAPS[mapIdx].accent);
    }
    return;
  }
  if (name === 'space' && bike.grounded) {
    bike.vy = spec.jump; bike.v_angle -= 0.04; bike.grounded = false;
    bike.f_susp = 12; bike.r_susp = spec.full_sus ? 14 : 0; bike.grinding = false; bike.air_time = 0;
  }
  if (name === 'q' && !bike.grounded && !bike.whipping && bike.bar_timer === 0) { bike.whipping = true; bike.whip_angle = 0; }
  if (name === 'x' && !bike.grounded && bike.bar_timer === 0 && !bike.whipping) { bike.bar_timer = 22; addScore('BARSPIN!', 250, '#38bdf8'); }
  if (name === 'g' && !bike.grounded && bike.spin_t < 0 && bike.bar_timer === 0 && !bike.whipping) {
    bike.spin_t = 0; bike.spin_dir = keys.has('a') ? -1 : 1; bike.spin_ang = 0;
  }
}
function onKeyUp(name) { keys.delete(name); }

/* --------------------------- DOM-кнопки и события --------------------------- */
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    try { if (e.target && e.target.id === 'cmdInput') return; } catch (err) { /* ignore */ }
    const name = keyFromEvent(e);
    if (!name) return;
    if (['space', 'tab', 'return'].includes(name)) e.preventDefault();
    if (e.repeat) return;
    onKeyDown(name);
  });
  window.addEventListener('keyup', (e) => { const name = keyFromEvent(e); if (name) onKeyUp(name); });
  window.addEventListener('blur', () => { keys.clear(); if (!ysdk) pauseForFocus(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !ysdk) { keys.clear(); pauseForFocus(); } });

  document.querySelectorAll('.tbtn[data-key]').forEach((btn) => {
    const k = btn.dataset.key;
    const down = (e) => {
      e.preventDefault();
      if (editControls && btn.classList.contains('movable')) { startDrag(btn, e); return; }
      btn.classList.add('on');
      onKeyDown(k);
      try { if (btn.setPointerCapture && e.pointerId !== undefined) btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    const up = (e) => {
      e.preventDefault();
      if (editControls && btn.classList.contains('movable')) return;
      btn.classList.remove('on');
      onKeyUp(k);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  if (elMenu) {
    elMenu.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('[data-menu]');
      if (!btn) return;
      e.preventDefault();
      const act = btn.dataset.menu;
      if (act === 'bike-prev') browseBike(-1);
      else if (act === 'bike-next') browseBike(1);
      else if (act === 'map-prev') mapIdx = (mapIdx - 1 + MAPS.length) % MAPS.length;
      else if (act === 'map-next') mapIdx = (mapIdx + 1) % MAPS.length;
      else if (act === 'missions') { openMissionsPanel(); return; }
      else if (act === 'shop') { openShopPanel(); return; }
      else if (act === 'controls') { openControlsPanel(); return; }
      else if (act === 'start') { tryStartGame(); return; }
      syncUI();
    });
  }
  const btnTricks = document.getElementById('btnTricks');
  if (btnTricks && elTricks) {
    btnTricks.addEventListener('pointerdown', (e) => { e.preventDefault(); elTricks.classList.toggle('hidden'); });
  }

  // смена и настройка управления
  initControlsUI();

  // панель команд
  initCmdUI();

  // полноэкранный режим
  const fsBtn = document.getElementById('fsBtn');
  if (fsBtn) {
    fsBtn.classList.remove('hidden');
    fsBtn.addEventListener('click', () => {
      const el = document.documentElement;
      if (!document.fullscreenElement) { if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); }
      else if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    });
  }

  // установка как приложение (PWA)
  let deferredPrompt = null;
  const installBtn = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.classList.remove('hidden');
  });
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (err) { /* ignore */ }
      deferredPrompt = null;
      installBtn.classList.add('hidden');
    });
  }
  window.addEventListener('appinstalled', () => { if (installBtn) installBtn.classList.add('hidden'); });

  // Service Worker для офлайн-работы (сеть в приоритете, автообновление)
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 && window.self === window.top && typeof YaGames === 'undefined') {
    const hadController = !!navigator.serviceWorker.controller;
    let reloadedBySw = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloadedBySw) { reloadedBySw = true; location.reload(); }
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden && reg.active) reg.update().catch(() => {});
        });
      }).catch(() => {});
    });
  }

  // подгонка холста под экран (16:9 вписывается в окно)
  function fitCanvas() {
    const vw = window.innerWidth || W, vh = window.innerHeight || H;
    const scale = Math.min(vw / W, vh / H);
    canvas.style.width = Math.max(1, Math.floor(W * scale)) + 'px';
    canvas.style.height = Math.max(1, Math.floor(H * scale)) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 250));
  fitCanvas();

  if ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0) showHelp = false;
}

/* ------------------------------ главный цикл ------------------------------- */
function render() {
  if (gameState === 'MENU') drawMenu();
  else if (gameState === 'PAUSE') drawPause();
  else if (gameState === 'HOSPITAL') drawHospital();
  else if (firstPerson) drawGameFirst();
  else drawGameSide();
}
function tick() {
  frameCounter += 1;
  if (frameCounter % 60 === 0) ensureMissions();
  if (gameState === 'MENU' || gameState === 'PAUSE') return;
  if (gameState === 'HOSPITAL') { tickHospital(); return; }
  updateGame();
  if (score < lastTrackedScore) lastTrackedScore = score;
  else if (score > lastTrackedScore) {
    bumpMissions('score', score - lastTrackedScore);
    lastTrackedScore = score;
  }
}

let __lastTs = 0, __acc = 0;
function loop(ts) {
  if (!__lastTs) __lastTs = ts;
  let delta = ts - __lastTs;
  __lastTs = ts;
  if (delta > 120) delta = 120;
  __acc += delta;
  let steps = 0;
  while (__acc >= FIXED_DT && steps < 6) { tick(); __acc -= FIXED_DT; steps++; }
  if (steps === 6) __acc = 0;
  render();
  requestAnimationFrame(loop);
}

/* ------------------------------ старт и API -------------------------------- */
if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
  loadProgress();
  const adminLinkActive = applyAdminLink();
  loadControls();
  applyLayout();
  initOverlayUI();
  syncUI();
  drawMenu();
  if (adminLinkActive) {
    showToast('АДМИН-ССЫЛКА: ВСЕ ' + BIKES.length + ' ВЕЛИКОВ ОТКРЫТЫ');
    refreshOverlayPanels();
  }
  initYandexSDK();
  requestAnimationFrame(loop);
}

window.MTB = {
  get state() { return gameState; }, set state(v) { gameState = v; },
  get bike() { return bike; },
  get score() { return score; }, set score(v) { score = v; },
  get combo() { return combo; },
  get mapIdx() { return mapIdx; }, set mapIdx(v) { mapIdx = v; },
  get selectedBike() { return selectedBike; }, set selectedBike(v) { selectedBike = v; },
  get firstPerson() { return firstPerson; }, set firstPerson(v) { firstPerson = v; },
  get hospitalTitle() { return hospitalTitle; },
  get hospitalCause() { return hospitalCause; },
  get hospitalTimer() { return hospitalTimer; },
  get frameCounter() { return frameCounter; },
  get trickText() { return trickText; },
  get progress() { return progress; },
  get missions() { return progress.missions; },
  get runDist() { return runDist; },
  get ysdk() { return ysdk; },
  get yandexGameplayActive() { return yandexGameplayActive; },
  get yandexReadySent() { return yandexReadySent; },
  keys, MAPS, BIKES, RANKS, HOLD_TRICKS, HOSPITAL_INJURIES, HOSPITAL_FRAMES, HOSPITAL_SECONDS, HAND_POSE, SAVE_KEY, START_COINS, AD_REWARD,
  onKeyDown, onKeyUp, tick, render, updateGame, startGame, doCrash, tickHospital, respawnAfterHospital,
  drawMenu, drawGameSide, drawGameFirst, drawHospital, drawPause, drawHud, drawBikeModel, drawCockpit,
  getTerrainHeight, teleportToStart, syncUI,
  loadProgress, saveProgress, ensureMissions, bumpMissions, markMapVisited, claimMission, buyBike,
  selectBikeIndex, browseBike, tryStartGame, missionTitle, missionProgressText, buildMissions,
  openMissionsPanel, openShopPanel, closeOverlayPanels, renderMissionsPanel, renderShopPanel, showToast,
  isAdminLink, unlockAllBikes, applyAdminLink,
  openCmdPanel, closeCmdPanel, runCommand,
  initYandexSDK, yandexGameplayStart, yandexGameplayStop, watchRewardAd, pauseForFocus,
};

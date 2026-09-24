// Clove & Hollow · Game state, save/load, weather data, icons and sound.
// Plain scripts loaded in order by index.html; they share one global scope.

const $ = s => document.querySelector(s);
if (!window.THREE) { $('#loading').textContent = 'Couldn’t load the 3D engine. Check your connection and reload.'; throw new Error('three.js did not load'); }

// ================= STATE =================
const SAVE_KEY = 'clove-hollow-v2';
const GRID = 4, SPACING = 1.9;
const PLOTS = GRID * GRID + 4;
const WATER_MAX = 10;                                    // waterings per full can                        // 16 field beds + 4 greenhouse beds
const PER_BED = 4;                   // cloves per bed = bulbs per harvest
const PRICE = { clear: 15, crackYield: 6, packSize: 4 };
const SEASONS = ['Summer', 'Autumn', 'Winter', 'Spring'];   // the year opens in summer
const SEASON_LEN = 12;
// nights = watered nights to mature · pack = coins for 4 cloves · sell = coins per bulb · unlock = bulbs harvested
const VARIETIES = [
  { id: 'white',     name: 'Silver White',  skin: '#f6f1e7', stripe: '#ddd2bf', leaf: '#86c25e', nights: 3, pack: 3,  sell: 4,  size: 1,    unlock: 0,  note: 'Mild softneck. Quick and forgiving.' },
  { id: 'purple',    name: 'Purple Stripe', skin: '#f2e6f1', stripe: '#9a5fb4', leaf: '#6cae4c', nights: 4, pack: 5,  sell: 7,  size: 1,    unlock: 0,  note: 'Hardneck with bold violet streaks.' },
  { id: 'rocambole', name: 'Rocambole',     skin: '#eddccf', stripe: '#a4563f', leaf: '#5f9f45', nights: 5, pack: 8,  sell: 10, size: 1.05, unlock: 12, note: 'Rich and nutty. Easy-peel cloves.' },
  { id: 'creole',    name: 'Rose Creole',   skin: '#f5e1e6', stripe: '#d0708d', leaf: '#74b457', nights: 5, pack: 10, sell: 13, size: .95,  unlock: 28, note: 'Pink-skinned, sweet heat, loves sun.' },
  { id: 'elephant',  name: 'Elephant',      skin: '#f8f3e6', stripe: '#d9ceb0', leaf: '#7bb85a', nights: 6, pack: 16, sell: 22, size: 1.55, unlock: 48, note: 'Huge, gentle bulbs. Worth the wait.' }
];
const V = Object.fromEntries(VARIETIES.map(v => [v.id, v]));
// count = bugs when they arrive · grow = extra bugs each night · max = cap · hp = taps to kill
const PESTS = {
  aphid:  { name: 'Aphids',    col: '#86c24f', count: [7, 11], grow: 3, max: 18, hp: 1, swipe: true,
            where: 'Clusters low on the leaves, close to the stem.', signs: 'Pale, curling leaves with a sticky shine.', how: 'Tap them, or swipe along a cluster to brush it away.' },
  thrips: { name: 'Thrips',    col: '#d6ba6c', count: [4, 6], grow: 2, max: 10, hp: 1,
            where: 'Dart across the soil and duck behind the plants.', signs: 'Silvery streaks, then yellow spotted leaves.', how: 'Wait for one to dart out, then tap it quickly.' },
  fly:    { name: 'Onion fly', col: '#4a4f55', count: [2, 3], grow: 1, max: 6, hp: 1,
            where: 'Buzz in loops above the bed.', signs: 'Wilting, flopping leaves as maggots eat the bulb.', how: 'Tap them in mid-air.' },
  slug:   { name: 'Slug',      col: '#a07a55', count: [1, 2], grow: 1, max: 4, hp: 2, rainy: true,
            where: 'Creep slowly over the soil, mostly after rain.', signs: 'Ragged holes chewed in the leaves.', how: 'Tap each slug twice. They\u2019re tough.' },
  whitefly: { name: 'Whitefly', col: '#f4f4ee', like: 'fly', scale: .7, count: [3, 5], grow: 2, max: 9, hp: 1, indoor: true,
            where: 'Flutter in little clouds around greenhouse garlic.', signs: 'Yellowing leaves with a sticky shine.', how: 'Tap them in the air.' },
  mite:   { name: 'Spider mite', col: '#d0443a', like: 'aphid', scale: .6, count: [8, 12], grow: 4, max: 20, hp: 1, swipe: true, indoor: true,
            where: 'Tiny red dots on the leaves, under fine webbing.', signs: 'Speckled, dusty-looking leaves.', how: 'Swipe them off the leaves, or tap them.' }
};
const GH_PESTS = ['aphid', 'whitefly', 'mite'];                 // what finds its way into the greenhouse
// which pests each garlic attracts, and the nightly chance of an infestation
const PEST_OF = { white: [['aphid'], .06], purple: [['aphid', 'thrips'], .09], rocambole: [['thrips', 'fly'], .12], creole: [['thrips', 'slug'], .12], elephant: [['fly', 'slug', 'aphid'], .16] };
VARIETIES.forEach(v => { [v.pests, v.risk] = PEST_OF[v.id]; });
// farm level that unlocks each garlic, and XP needed to reach the next level
const LEVEL_OF = { white: 1, purple: 1, rocambole: 2, creole: 4, elephant: 6 };
VARIETIES.forEach(v => { v.level = LEVEL_OF[v.id]; });
const xpNeed = lv => 40 + (lv - 1) * 30;
// rare critters: ok(ctx) says when one can appear; w = how likely among those that can
const CRITTERS = {
  ladybug:     { name: 'Ladybug',              rarity: 1, kind: 'crawl', col: '#d23b2f', col2: '#1f1a17', w: 10, when: 'Sunny days, any season', ok: c => !c.rain, perk: 'Aphids show up less often.' },
  cabbage:     { name: 'Cabbage White',        rarity: 1, kind: 'fly',   col: '#f6f3ea', col2: '#3d302a', w: 9,  when: 'Spring and summer', ok: c => c.warm },
  snail:       { name: 'Garden Snail',         rarity: 2, kind: 'crawl', col: '#b98a5a', col2: '#e2cfa8', w: 8,  when: 'Rainy days', ok: c => c.rain },
  stag:        { name: 'Stag Beetle',          rarity: 2, kind: 'crawl', col: '#4a2e22', col2: '#8a5a3a', w: 6,  when: 'Summer', ok: c => c.season === 'Summer' },
  swallowtail: { name: 'Swallowtail',          rarity: 3, kind: 'fly',   col: '#f2cf4a', col2: '#2b2522', w: 4,  when: 'Warm days, on perfectly healthy garlic', ok: c => c.warm && c.healthy },
  dragonfly:   { name: 'Dragonfly',            rarity: 3, kind: 'fly',   col: '#3a9fb0', col2: '#dff1f4', w: 12, when: 'The day of, or after, a hailstorm', ok: c => c.afterStorm, perk: 'Onion flies show up less often.' },
  firefly:     { name: 'Firefly',              rarity: 3, kind: 'fly',   col: '#3d3a33', col2: '#f6e26b', w: 6,  when: 'Rainy autumn days', ok: c => c.rain && c.season === 'Autumn', perk: 'Its glow lights up the terrarium.' },
  luna:        { name: 'Luna Moth',            rarity: 4, kind: 'fly',   col: '#bfe3b0', col2: '#e8c25a', w: 2,  when: 'Autumn, very rarely', ok: c => c.season === 'Autumn' },
  golden:      { name: 'Golden Garlic Beetle', rarity: 5, kind: 'crawl', col: '#e8b84a', col2: '#fff1b0', w: 6,  when: 'Only on ready Elephant garlic', ok: c => c.ready && c.v === 'elephant', perk: 'Every bulb sells for 1 extra coin.' }
};
const RARITY = ['', 'Common', 'Uncommon', 'Rare', 'Very rare', 'Legendary'];
const terraCap = () => S.buildings && S.buildings.dome ? 12 : 6;     // critters the terrarium can show at once
const shown = id => S.display[id] || 0;
const stored = id => (S.bugbook[id] || 0) - shown(id);
const shownTotal = () => Object.keys(CRITTERS).reduce((a, id) => a + shown(id), 0);
// bulbs are kept by quality: S.bulbs[id][stars], 1–3 stars
const STAR_MULT = [0, .75, 1, 1.5];
const bulbPrice = (v, q = 2) => Math.max(1, Math.round((v.sell + (S.bugbook.golden ? 1 : 0)) * STAR_MULT[q]));
const bulbN = (id, min = 1) => S.bulbs[id].slice(min).reduce((a, b) => a + b, 0);
function takeBulbs(id, n, min = 1) { for (let q = min; q <= 3 && n > 0; q++) { const k = Math.min(n, S.bulbs[id][q]); S.bulbs[id][q] -= k; n -= k; } }
const bulbTotal = () => VARIETIES.reduce((a, v) => a + bulbN(v.id), 0);
const fxAmount = () => S.fx.weather === 'off' ? 0 : S.fx.weather === 'low' ? .35 : 1;   // weather particle density setting
const soilWord = x => x >= 75 ? 'Rich' : x >= 50 ? 'Good' : x >= 25 ? 'Tired' : 'Poor';
const perVar = n => Object.fromEntries(VARIETIES.map(v => [v.id, n]));

function freshState() {
  const cloves = perVar(0); cloves.white = 8; cloves.purple = 4;
  return {
    day: 1, coins: 12, cloves, bulbs: Object.fromEntries(VARIETIES.map(v => [v.id, [0, 0, 0, 0]])), harvested: 0,
    xp: 0, level: 1, orders: [], orderSeq: 0, scraps: 0, compost: 0, buildings: { compost: false, greenhouse: false, dome: false }, rain: false, seed: 'white', tool: 'plant', sound: true, ghDirt: 0, water: 10, fx: { wind: true, weather: 'high' }, stickers: {}, stormDay: 0, seasonOrder: 2, bugbook: {}, display: {}, lastStorm: 0,
    forecast: null, upgrades: { tower: false, nets: false, hedge: false },
    plots: Array.from({ length: PLOTS }, (_, i) => ({ locked: i < 8 || i >= 16, gh: i >= 16, stage: -1, watered: false, v: 'white', planted: 1, pest: null, pestN: 0, sick: 0, dead: false, clearedN: 9, soil: 80, qual: 2, ripeN: 0, lastV: null }))
  };
}
let S = freshState();
try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (saved && Array.isArray(saved.plots) && (saved.plots.length === GRID * GRID || saved.plots.length === PLOTS)) {
    S = Object.assign(freshState(), saved);
    S.cloves = Object.assign(perVar(0), saved.cloves); S.bulbs = Object.fromEntries(VARIETIES.map(v => { const b = (saved.bulbs || {})[v.id]; return [v.id, Array.isArray(b) ? b : [0, 0, b || 0, 0]]; }));
    while (S.plots.length < PLOTS) S.plots.push(freshState().plots[S.plots.length]);
    if (saved.level == null) { S.xp = (saved.harvested || 0) * 3; S.level = 1; while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; } }
    S.upgrades = Object.assign({ tower: false, nets: false, hedge: false }, saved.upgrades);
    S.fx = Object.assign({ wind: true, weather: 'high' }, saved.fx);
    if (!saved.display) {            // older saves showed one of each species: keep that, up to the terrarium's space
      S.display = {}; let n = 0;
      Object.keys(CRITTERS).forEach(id => { if (S.bugbook[id] && n < terraCap()) { S.display[id] = 1; n++; } });
    }
    S.plots.forEach(p => Object.assign(p, Object.assign({ planted: S.day, pest: null, pestN: 0, sick: 0, dead: false, clearedN: 9, soil: 80, qual: 2, ripeN: 0, lastV: null, gh: false }, p)));
    S.plots.forEach(p => { if (p.gh) { p.pest = null; p.pestN = 0; } });     // the greenhouse is pest-free now
    if (!saved.seasonOrder) {         // the year now opens in summer: shift older saves 12 days so they stay in the same season
      const k = SEASON_LEN; S.day += k;
      S.plots.forEach(p => { if (p.planted) p.planted += k; if (p.critterDay) p.critterDay += k; });
      S.orders.forEach(o => { o.due += k; });
      if (S.stormDay) S.stormDay += k; if (S.lastStorm) S.lastStorm += k;
    }
    S.seasonOrder = 2;
  }
} catch (e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const unlocked = v => S.level >= v.level;

// ================= WILD WEATHER DATA =================
// A risk is forecast the morning before, so there's a day to buy protection.
const EVENTS = {
  fire:    { name: 'Wildfire',  up: 'tower', warn: 'Dry winds tonight: wildfire risk!' },
  storm:   { name: 'Hailstorm', up: 'nets',  warn: 'Dark clouds gathering: hailstorm risk!' },
  tornado: { name: 'Tornado',   up: 'hedge', warn: 'Strange winds rising: tornado risk!' }
};
const UPGRADES = {
  tower: { name: 'Water tower',              price: 40, stops: 'fire',    note: 'Douses wildfires before they reach the beds.' },
  nets:  { name: 'Hail nets & lightning rod', price: 30, stops: 'storm',   note: 'Shields growing garlic from hail and lightning.' },
  hedge: { name: 'Windbreak hedge',          price: 50, stops: 'tornado', note: 'Turns tornadoes away from the field.' }
};

// ================= ICONS =================
const svgI = (body, cls) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" stroke="#3d302a" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const ICON = {
  aphid: (cls = 'i') => svgI('<ellipse cx="12" cy="13" rx="5" ry="6.5" fill="#86c24f"/><circle cx="12" cy="6" r="2.4" fill="#86c24f"/><path d="M7 11l-3-2M7 15l-3 1M17 11l3-2M17 15l3 1M11 4l-2-2M13 4l2-2" fill="none" stroke-width="1.4"/>', cls),
  thrips: (cls = 'i') => svgI('<path d="M12 3c1.5 0 2 2 2 4v11c0 2-1 3-2 3s-2-1-2-3V7c0-2 .5-4 2-4z" fill="#d6ba6c"/><path d="M10 9l-5 2M14 9l5 2M10 13l-5 3M14 13l5 3" fill="none" stroke-width="1.3"/>', cls),
  fly: (cls = 'i') => svgI('<ellipse cx="7" cy="9" rx="5" ry="3" fill="#dfe8ee" transform="rotate(-25 7 9)"/><ellipse cx="17" cy="9" rx="5" ry="3" fill="#dfe8ee" transform="rotate(25 17 9)"/><ellipse cx="12" cy="14" rx="3.5" ry="5.5" fill="#4a4f55"/><circle cx="12" cy="8" r="2.4" fill="#8b2f2f"/>', cls),
  slug: (cls = 'i') => svgI('<path d="M3 18c0-4 5-6 10-6 3 0 5-3 7-3s2 3 0 5c-1 2-2 5-7 5H4c-1 0-1-1-1-1z" fill="#a07a55"/><path d="M17 9l-1-4M20 9l1-4" fill="none"/><circle cx="16" cy="5" r="1" fill="#3d302a"/><circle cx="21" cy="5" r="1" fill="#3d302a"/>', cls),
  star: (cls = 'i') => svgI('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="#f2cf6b"/>', cls),
  scraps: (cls = 'i') => svgI('<path d="M4 16c2-5 5-8 9-9-1 4-3 8-9 9z" fill="#86b25c"/><circle cx="16" cy="15" r="3.5" fill="#d98c3a"/><path d="M9 20l3-5 3 5z" fill="#c9b27a"/>', cls),
  compost: (cls = 'i') => svgI('<path d="M5 9h14l-1.5 11a2 2 0 0 1-2 1.7h-7a2 2 0 0 1-2-1.7z" fill="#c9a77a"/><path d="M6 9c1-3 4-5 6-5s5 2 6 5" fill="#4a3526"/>', cls),
  gh: (cls = 'i') => svgI('<path d="M3 11l9-7 9 7v10H3z" fill="#dff3ee"/><path d="M12 4v17M3 15h18M7.5 8v13M16.5 8v13" fill="none" stroke-width="1.2"/><path d="M10 21v-4h4v4" fill="#6fae55"/>', cls),
  whitefly: (cls = 'i') => svgI('<path d="M12 12C7 4 2 6 4 11s6 2 8 1zM12 12c5-8 10-6 8-1s-6 2-8 1z" fill="#f4f4ee"/><ellipse cx="12" cy="14" rx="2.2" ry="4.5" fill="#e6e0c8"/>', cls),
  mite: (cls = 'i') => svgI('<ellipse cx="12" cy="13" rx="5.5" ry="6" fill="#d0443a"/><path d="M7 10l-4-2M7 13H2.5M7 16l-4 2M17 10l4-2M17 13h4.5M17 16l4 2" fill="none" stroke-width="1.4"/><circle cx="10" cy="11" r="1" fill="#fff"/><circle cx="14" cy="11" r="1" fill="#fff"/>', cls),
  jar: (cls = 'i') => svgI('<rect x="5" y="6" width="14" height="15" rx="3" fill="#dff1f4"/><rect x="4" y="3" width="16" height="3.5" rx="1" fill="#9c7650"/><path d="M5.5 18c2-1.5 4 0 6.5-1s4-1 6.5 0v1.5a2.5 2.5 0 0 1-2.5 2.5H8a2.5 2.5 0 0 1-2.5-2.5z" fill="#6f9e58"/>', cls),
  hand: (cls = 'i') => svgI('<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 5-3 8-7 8-3 0-5-2-6-5l-1.5-3a1.5 1.5 0 0 1 2.6-1.5L8 14z" fill="#f3d6b8"/>', cls),
  net: (cls = 'i') => svgI('<path d="M3 21l7-7" stroke="#9c7650" stroke-width="2.8"/><ellipse cx="15" cy="9" rx="6.5" ry="6" fill="#fbf6ea"/><path d="M10 6l10 6M9.5 10l9-5M13 3.5l-1 11M17 3.5v11" fill="none" stroke-width="1"/>', cls),
  lens: (cls = 'i') => svgI('<circle cx="10" cy="10" r="6.5" fill="#dff1f4" stroke-width="2.4"/><path d="M15 15l6 6" stroke-width="3.4"/><path d="M7 8a3.5 3.5 0 0 1 3-2" fill="none" stroke="#fff" stroke-width="1.6"/>', cls),
  book: (cls = 'i') => svgI('<path d="M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1z" fill="#8a5fa0"/><path d="M20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z" fill="#a47bb8"/>', cls),
  fire: (cls = 'i') => svgI('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="#f28b30"/><path d="M12 13c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill="#f6c445"/>', cls),
  storm: (cls = 'i') => svgI('<path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 1.5A3.5 3.5 0 0 1 17 15z" fill="#8b98a3"/><path d="M12 14l-2 4h3l-2 4" fill="none" stroke="#e8b84a" stroke-width="2.2"/>', cls),
  tornado: (cls = 'i') => svgI('<path d="M3 4h18M5 8h14M7 12h10M9 16h6M11 20h3" stroke="#6e7d88" stroke-width="2.4"/>', cls),
  tower: (cls = 'i') => svgI('<path d="M6 4h12v7H6z" fill="#b08a61"/><path d="M5 4l7-2 7 2" fill="#6b4a3d"/><path d="M7 11l-2 11M17 11l2 11M8 16h8" fill="none"/>', cls),
  nets: (cls = 'i') => svgI('<path d="M3 10q9-7 18 0" fill="none"/><path d="M5 9v12M19 9v12M12 5v16M3 14h18M3 18h18" fill="none" stroke-width="1.3"/>', cls),
  hedge: (cls = 'i') => svgI('<circle cx="6" cy="14" r="4" fill="#5f9a4a"/><circle cx="12" cy="11" r="5" fill="#6fae55"/><circle cx="18" cy="14" r="4" fill="#5f9a4a"/><path d="M3 18h18" />', cls),
  bulb: (v, cls = 'i') => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4v10" stroke="#6f9a52" stroke-width="3.2" stroke-linecap="round"/><path d="M24 13c-10 1-16 8-16 16 0 8 7 13 16 13s16-5 16-13c0-8-6-15-16-16z" fill="${v.skin}" stroke="#3d302a" stroke-width="2.4"/><path d="M24 15v26M17 18c-4 6-4 15 0 22M31 18c4 6 4 15 0 22" stroke="${v.stripe}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M19 43l-1 3M24 43v3M29 43l1 3" stroke="#b39c80" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  clove: (v, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 3 6 7 6 11a6 6 0 0 1-12 0c0-4 3-8 6-11z" fill="${v.skin}" stroke="#3d302a" stroke-width="2" stroke-linejoin="round"/><path d="M12 7c-1 3-1.5 7 0 12" stroke="${v.stripe}" stroke-width="1.8" fill="none"/></svg>`,
  coin: (cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#e8b84a" stroke="#3d302a" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="#b5862a" stroke-width="1.6"/></svg>`,
  moon: (cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="#f2cf6b" stroke="#3d302a" stroke-width="1.6"/></svg>`,
  lock: (cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="#c9a15a" stroke="#3d302a" stroke-width="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#3d302a" stroke-width="2"/></svg>`
};

function critterSVG(id, known, cls = 'i') {
  const C = CRITTERS[id], a = known ? C.col : '#5b524b', b = known ? C.col2 : '#4a423c';
  let body;
  if (id === 'dragonfly') body = `<path d="M12 4v17" stroke="${a}" stroke-width="2.6"/>` + [[6.5, 8, 5.5], [17.5, 8, 5.5], [6.5, 11, 5], [17.5, 11, 5]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="1.6" fill="${b}" opacity=".9"/>`).join('') + `<circle cx="12" cy="4" r="2" fill="${a}"/>`;
  else if (C.kind === 'fly') {
    const w = id === 'firefly' ? (known ? '#cfc8b6' : a) : a;
    body = `<path d="M12 12C8 3 2 4 3 9s5 4 9 3zM12 12c4-9 10-8 9-3s-5 4-9 3z" fill="${w}"/><path d="M12 12c-4 1-7 4-5 7s4-1 5-4zM12 12c4 1 7 4 5 7s-4-1-5-4z" fill="${w}"/>` +
      (id === 'firefly' ? `<circle cx="12" cy="17" r="2.6" fill="${b}"/>` : `<circle cx="7" cy="8" r="1.6" fill="${b}"/><circle cx="17" cy="8" r="1.6" fill="${b}"/>`) +
      (id === 'luna' ? `<path d="M8 19l-1.5 4M16 19l1.5 4" stroke="${a}" stroke-width="1.8"/>` : '') + `<path d="M12 6v12" stroke-width="1.8"/>`;
  } else if (id === 'snail') body = `<path d="M3 19h15c2 0 3-1 3-3" fill="none" stroke="${known ? '#cdb899' : a}" stroke-width="3.4"/><circle cx="11" cy="13" r="6" fill="${a}"/><path d="M8 13a3 3 0 1 0 3-3" fill="none" stroke="${b}" stroke-width="1.6"/>`;
  else body = `<ellipse cx="12" cy="13.5" rx="6.5" ry="7.5" fill="${a}"/><circle cx="12" cy="5.5" r="3" fill="${id === 'golden' && known ? '#8a6220' : b}"/>` +
    (id === 'ladybug' && known ? '<circle cx="9" cy="11" r="1.4" fill="#1f1a17"/><circle cx="15" cy="11" r="1.4" fill="#1f1a17"/><circle cx="9.5" cy="16" r="1.4" fill="#1f1a17"/><circle cx="14.5" cy="16" r="1.4" fill="#1f1a17"/>' : '') +
    (id === 'stag' ? `<path d="M10 4l-2-3M14 4l2-3" stroke="${b}" stroke-width="1.8"/>` : '') + '<path d="M12 7v13" stroke-width="1"/>';
  return svgI(body, cls);
}

// ================= AUDIO =================
let ac = null;
function audio() {
  if (!S.sound) return null;
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur, type = 'sine', vol = .15, slideTo, delay = 0) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol, freq, q = 1) {
  const a = audio(); if (!a) return;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start();
}
const sfx = {
  tap() { tone(620, .05, 'triangle', .05); },
  nope() { tone(240, .14, 'triangle', .07, 180); },
  plant() { tone(150, .18, 'sine', .25, 70); noise(.12, .25, 500); },
  water() { noise(.6, .18, 2400, .7); tone(900, .08, 'sine', .03, 1400, .1); },
  pop() { tone(260, .12, 'sine', .25, 950); tone(760, .12, 'triangle', .08, 1300, .07); },
  coin() { tone(880, .09, 'triangle', .1); tone(1320, .18, 'triangle', .1, null, .07); },
  crack() { noise(.08, .35, 1800, 2); noise(.08, .3, 1400, 2); tone(420, .1, 'triangle', .06, 300, .05); },
  meow() {
    const a = audio(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(480, t); o.frequency.linearRampToValueAtTime(760, t + .15);
    o.frequency.exponentialRampToValueAtTime(420, t + .5);
    f.type = 'lowpass'; f.frequency.value = 1400; g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(.07, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .55);
    o.connect(f).connect(g).connect(a.destination); o.start(t); o.stop(t + .6);
  },
  squish() { noise(.09, .4, 650, 1.5); tone(170, .12, 'sine', .15, 80); },
  thunder() { noise(1.8, .7, 90, .4); noise(.3, .4, 900, .6); },
  wind() { noise(5.5, .35, 320, .35); noise(5.5, .15, 900, .8); },
  fire() { for (let k = 0; k < 14; k++) setTimeout(() => noise(.06, .25, 1500 + Math.random() * 1500, 3), k * 160 + Math.random() * 90); noise(3, .12, 400, .5); },
  lullaby() { [523, 659, 784, 659].forEach((f, i) => tone(f, .5, 'sine', .07, null, i * .22)); },
  morning() { [587, 740, 880].forEach((f, i) => tone(f, .35, 'triangle', .06, null, i * .12)); }
};

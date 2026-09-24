// Clove & Hollow · HUD and panels.
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= HUD =================
function seasonInfo(day = S.day) {
  const d = day - 1;
  return { season: SEASONS[Math.floor(d / SEASON_LEN) % 4], day: (d % SEASON_LEN) + 1, year: Math.floor(d / (SEASON_LEN * 4)) + 1 };
}
const dayLabel = day => { const s = seasonInfo(day); return `${s.season} ${s.day}`; };
const bedsWhere = fn => S.plots.map((p, i) => [p, i]).filter(([p]) => !p.locked && fn(p));
const isReady = p => p.stage >= 0 && !p.dead && p.stage >= V[p.v].nights - 1e-6;
// The hint line only teaches; it never tells you which bed is ready or sick.
function nextStep() {
  if (S.forecast && !S.upgrades[EVENTS[S.forecast].up]) return `${EVENTS[S.forecast].warn} Build a ${UPGRADES[EVENTS[S.forecast].up].name.toLowerCase()} at the barn.`;
  if (!S.tool) return 'Pick a garlic to plant, or choose Water, Harvest or Inspect.';
  if (S.tool === 'plant') return S.cloves[S.seed] >= PER_BED ? `Tap an empty bed to plant ${V[S.seed].name} (${PER_BED} cloves).` : `Out of ${V[S.seed].name} cloves. Buy more at the market stall.`;
  if (S.tool === 'compost') return `Tap a bed to spread compost and enrich its soil (${S.compost} left).`;
  if (S.tool === 'water') return S.water < 1 ? 'Your watering can is empty. Press and hold the well to refill it.' : `Tap beds with pale, dry soil to water them. Can: ${S.water}/${WATER_MAX}.`;
  if (S.tool === 'harvest') return 'Ready garlic has yellowing, drooping leaves and a bulb peeking out. Tap to pull it up.';
  return 'Tap a bed for a close look. Bugs hide until you check.';
}
function renderSeeds() {
  $('#seeds').innerHTML = VARIETIES.map(v => {
    const open = unlocked(v), n = S.cloves[v.id];
    return `<button class="seed${open ? '' : ' locked'}" data-seed="${v.id}" aria-pressed="${S.tool === 'plant' && S.seed === v.id}" title="Plant ${v.name}">
      ${ICON.bulb(v, '')}<span class="nm">${v.name}</span>
      ${open ? `<span class="ct${n < PER_BED ? ' zero' : ''}">${n}</span>` : `<span class="ct lockb">${ICON.lock('')}</span>`}</button>`;
  }).join('');
}
function updateHUD() {
  const s = seasonInfo();
  $('#season').textContent = s.season;
  $('#day').textContent = `Day ${s.day}` + (s.year > 1 ? `, Year ${s.year}` : '');
  const f = S.forecast && EVENTS[S.forecast];
  $('#todayStk').innerHTML = S.stickers[S.day] ? STICKERS[S.stickers[S.day]][1]('i') : '';
  $('#weather').innerHTML = f ? (S.upgrades[f.up] ? `${ICON[S.forecast]()} ${f.name} risk <span class="done">(safe)</span>` : `<span class="warn">${ICON[S.forecast]()} ${f.name} risk</span>`) : (S.rain ? 'Rainy' : 'Sunny');
  [['#coins', S.coins], ['#cloves', sum(S.cloves)], ['#bulbs', bulbTotal()]].forEach(([id, v]) => {
    const el = $(id), chip = el.parentNode;
    if (el.dataset.seen && el.textContent !== String(v)) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
    el.textContent = v; el.dataset.seen = 1;
  });
  $('#lv').textContent = 'Lv ' + S.level; $('#xpfill').style.width = Math.min(100, S.xp / xpNeed(S.level) * 100) + '%';
  $('#xptxt').textContent = `${S.xp}/${xpNeed(S.level)} XP`; $('#compostCt').textContent = S.compost;
  $('#wfill').style.height = (S.water / WATER_MAX * 100) + '%'; $('#wfill').parentNode.classList.toggle('empty', S.water < 1);
  $('#hint').textContent = nextStep();
  renderSeeds();
  document.querySelectorAll('.act.tool').forEach(b => b.setAttribute('aria-pressed', S.tool === b.dataset.tool));
}
function setTool(t, keep) {
  S.tool = S.tool === t && !keep ? null : t; sfx.tap(); updateHUD(); save();
  const on = document.querySelector('.seed[aria-pressed="true"], .act.tool[aria-pressed="true"]');
  if (on) { on.classList.remove('pop'); void on.offsetWidth; on.classList.add('pop'); }
}
$('#seeds').addEventListener('click', e => {
  const b = e.target.closest('[data-seed]'); if (!b) return;
  const v = V[b.dataset.seed];
  if (!unlocked(v)) return hint(`${v.name} unlocks at farm level ${v.level}.`);
  if (S.tool === 'plant' && S.seed === v.id) return setTool('plant');     // tap again to put the seeds away
  S.seed = v.id; setTool('plant', true);
  if (S.cloves[v.id] < PER_BED) toast(`Out of ${v.name} cloves. Buy some at the market stall.`);
});
document.querySelectorAll('.act.tool').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

// ================= PANELS =================
const backdrop = $('#backdrop'), panel = $('#panel');
let panelRender = null;
function openPanel(render, wide) {
  panelRender = render; panel.classList.toggle('wide', !!wide); renderPanel(); backdrop.hidden = false; tipEl.hidden = true;
  setTimeout(() => panel.querySelector('button:not(.close):not([disabled])')?.focus(), 30);
}
// every menu: a fixed header (title, tabs, close) over a scrolling body that keeps its place between updates
function renderPanel() {
  if (!panelRender) return;
  const oldBody = panel.querySelector('.pbody'), keep = oldBody ? oldBody.scrollTop : 0;
  const tmp = document.createElement('div'); tmp.innerHTML = panelRender();
  const h2 = tmp.querySelector('h2'), tabs = tmp.querySelector('.tabs');
  const head = document.createElement('div'); head.className = 'phead';
  const title = document.createElement('div'); title.className = 'ptitle';
  if (h2) title.appendChild(h2);
  head.appendChild(title);
  head.insertAdjacentHTML('beforeend', '<button class="close" aria-label="Close">×</button>');
  if (tabs) head.appendChild(tabs);
  const body = document.createElement('div'); body.className = 'pbody';
  while (tmp.firstChild) body.appendChild(tmp.firstChild);
  panel.replaceChildren(head, body);
  body.scrollTop = keep;
  body.addEventListener('scroll', () => head.classList.toggle('lifted', body.scrollTop > 2), { passive: true });
}
function closePanel() { backdrop.hidden = true; panelRender = null; canvas.focus(); }
backdrop.addEventListener('click', e => { if (e.target === backdrop || e.target.closest('.close')) closePanel(); });
panel.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  actions[b.dataset.act]?.(b.dataset.arg); save(); updateHUD(); renderPanel();
});
const coinChip = () => `<div class="have"><span class="chip">${ICON.coin()} <b>${S.coins}</b> coins</span></div>`;
const facts = v => `${ICON.moon()} ${v.nights} nights · ${ICON.coin()} ${v.sell} per bulb`;

const marketHTML = () => {
  const lots = []; VARIETIES.forEach(v => [3, 2, 1].forEach(q => { if (S.bulbs[v.id][q] > 0) lots.push([v, q]); }));
  const sellRows = lots.length ? lots.map(([v, q]) => `
    <div class="row">${ICON.bulb(v, 'i lg')}<div class="what"><b>${v.name} <span class="stars">${starTxt(q)}</span> \u00d7${S.bulbs[v.id][q]}</b><small>${ICON.coin()} ${bulbPrice(v, q)} each${S.bugbook.golden ? ' (golden beetle bonus)' : ''}</small></div>
      <div class="acts"><button class="btn" data-act="sell" data-arg="${v.id}:${q}">Sell 1</button><button class="btn primary" data-act="sellAll" data-arg="${v.id}:${q}">Sell all \u00b7 ${bulbPrice(v, q) * S.bulbs[v.id][q]}</button></div></div>`).join('')
    : `<div class="row"><div class="what"><small>No bulbs to sell yet. Harvest some garlic first.</small></div></div>`;
  const buyRows = VARIETIES.map(v => unlocked(v) ? `
    <div class="row">${ICON.clove(v, 'i lg')}<div class="what"><b>${v.name} cloves ×${PRICE.packSize}</b><small>${facts(v)}</small></div>
      <div class="acts"><button class="btn primary" data-act="buy" data-arg="${v.id}" ${S.coins < v.pack ? 'disabled' : ''}>${ICON.coin()} ${v.pack}</button></div></div>`
    : `<div class="row">${ICON.lock('i lg')}<div class="what"><b>${v.name}</b><small>Unlocks at farm level ${v.level}</small></div></div>`).join('');
  return `<h2>Market stall</h2>${coinChip()}<h3 class="sub">Sell</h3>${sellRows}<h3 class="sub">Seed cloves</h3>${buyRows}`;
};
const barnHTML = () => {
  const owned = VARIETIES.filter(v => bulbN(v.id) > 0);
  return `<h2>The barn</h2>${coinChip()}<h3 class="sub">Seed saving</h3><p>Crack a bulb to save your own seed: 1 bulb gives ${PRICE.crackYield} cloves.</p>` +
    (owned.length ? owned.map(v => `
    <div class="row">${ICON.bulb(v, 'i lg')}<div class="what"><b>${v.name} \u00d7${bulbN(v.id)}</b><small>\u2192 lowest-quality bulb first \u00b7 ${ICON.clove(v)} ×${PRICE.crackYield}</small></div>
      <div class="acts"><button class="btn primary" data-act="crack" data-arg="${v.id}">Crack 1</button></div></div>`).join('')
    : `<div class="row"><div class="what"><small>No bulbs in the barn yet.</small></div></div>`) +
    `<h3 class="sub">Protect the farm</h3>` + Object.entries(UPGRADES).map(([id, u]) => `
    <div class="row">${ICON[id]('i lg')}<div class="what"><b>${u.name}</b><small>${ICON[u.stops]()} ${u.note}</small></div>
      <div class="acts">${S.upgrades[id] ? '<span class="done">Built</span>' : `<button class="btn primary" data-act="upgrade" data-arg="${id}" ${S.coins < u.price ? 'disabled' : ''}>${ICON.coin()} ${u.price}</button>`}</div></div>`).join('') + buildingsHTML();
};
const clearHTML = i => `<h2>An overgrown bed</h2><p>Weeds and a stubborn rock. Clear it and it’s ready to plant.</p>${coinChip()}
  <div class="row">${ICON.coin('i lg')}<div class="what"><b>Clear this bed</b><small>${S.coins < PRICE.clear ? `You need ${PRICE.clear - S.coins} more coins` : PRICE.clear + ' coins'}</small></div>
    <div class="acts"><button class="btn primary" data-act="clear" data-arg="${i}" ${S.coins < PRICE.clear ? 'disabled' : ''}>Clear bed</button></div></div>`;
let resetArmed = false;
const seg = (act, cur, opts) => `<div class="segs" role="group">${opts.map(([v, l]) => `<button class="seg${cur === v ? ' on' : ''}" data-act="${act}" data-arg="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
const helpHTML = () => `<div class="help"><h2>Settings &amp; help</h2>
  <h3 class="sub">Settings</h3>
  <div class="setrow"><span>Sound</span>${seg('setSound', S.sound ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}</div>
  <div class="setrow"><span>Wind trails &amp; drifting leaves</span>${seg('setWind', S.fx.wind ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}</div>
  <div class="setrow"><span>Weather effects<small>rain, snow, splashes, hail</small></span>${seg('setWeather', S.fx.weather, [['high', 'Full'], ['low', 'Low'], ['off', 'Off']])}</div>
  <h3 class="sub">How to farm</h3><ul>
  <li><b>Watering can:</b> each bed you water uses one splash (the blue bar on the Water button). Press and hold the well to refill it.</li>
  <li><b>Pick a tool</b> at the bottom, then <b>tap a bed</b>: a garlic card plants it, the can waters, the basket harvests, the magnifying glass inspects.</li>
  <li>There are no labels on the beds. <b>Read the plants:</b> dark soil is watered, bigger plants have grown, yellow drooping leaves with a bulb showing mean it’s ready.</li>
  <li>Garlic grows a full step each watered night, and a little (0.4) on dry nights. Rain waters everything.</li>
  <li><b>Bugs hide.</b> Inspect beds to find and squish them. A bed with pests can\u2019t be harvested. Left alone they make the garlic sick (spotted, yellow), then very sick (brown, drooping), and finally it withers. Sick garlic grows slower and gives fewer bulbs.</li>
  <li><b>Rare critters</b> sometimes visit a bed while you inspect it. Switch to the net to catch them for the <b>terrarium</b> by the barn.</li>
  <li><b>Level up</b> by harvesting, clearing pests, catching critters and filling orders. Levels unlock garlic and buildings.</li>
  <li><b>Order board</b> (by the path): deliver what villagers ask for before the due day.</li>
  <li><b>Seasons:</b> autumn planting makes the best bulbs, winter frost stops outdoor growth, and in summer dry beds don\u2019t grow at all. The <b>greenhouse</b> grows in every season with no pests, but its glass gets dusty: click the cleaning tools beside it every 4 days or so.</li>
  <li><b>Quality stars:</b> water on time, keep pests away, keep the soil rich, and harvest soon after it ripens. Ripe garlic left too long splits and loses stars.</li>
  <li><b>Soil</b> tires with every harvest, and more if you grow the same garlic twice in a row. Rest beds or add compost from the compost bin.</li>
  <li>The <b>handbook</b> (book button) shows every garlic’s stages and the pests that attack it.</li>
  <li><b>Wild weather</b> is forecast a day ahead. Build protection at the barn.</li>
  <li><b>Calendar:</b> tap the date card at the top to open it, and put stickers on days to plan ahead.</li>
  <li><b>Camera:</b> double-tap the ground to zoom in on that spot (again to zoom out), drag to move, right-drag (or Shift+drag) to turn, scroll to zoom. On touch: one finger moves, two fingers pinch and twist. Keys: WASD move, Q/E turn, Z/X zoom, F whole island, R reset, 1 to 5 pick a garlic.</li></ul>
  <div class="settings">
  <button class="btn" data-act="reset">${resetArmed ? 'Click again to erase this farm' : 'Start a new farm'}</button></div></div>`;

// ----- handbook -----
let hbTab = 'garlic';
const STAGE_NAMES = ['Clove', 'Sprout', 'Leafy', 'Tall', 'Ready'];
function stageSVG(v, st, sick) {
  const leafC = sick ? '#b9a044' : st === 4 ? '#b2ad57' : v.leaf;
  const L = [[], [[-4, 12], [4, 10]], [[-8, 18], [0, 22], [7, 17]], [[-11, 24], [-3, 30], [4, 29], [11, 23]], [[-15, 12], [-6, 19], [6, 18], [16, 11]]][st];
  let s = `<svg class="stage" viewBox="0 0 40 46" aria-hidden="true"><rect x="1" y="37" width="38" height="8" rx="3" fill="#94694a"/>`;
  if (st === 0) s += `<path d="M20 29c3 3 4 6 4 8h-8c0-2 1-5 4-8z" fill="${v.skin}" stroke="#3d302a" stroke-width="1.4"/>`;
  if (st === 4) s += `<ellipse cx="20" cy="35" rx="7.5" ry="5.5" fill="${v.skin}" stroke="#3d302a" stroke-width="1.4"/><path d="M20 30v10M16.5 31.5q-1.5 3.5 0 7M23.5 31.5q1.5 3.5 0 7" stroke="${v.stripe}" stroke-width="1.3" fill="none"/>`;
  L.forEach(([dx, h]) => {
    const x2 = 20 + dx * (sick ? 1.35 : 1), y2 = 37 - h * (sick ? .75 : 1);
    s += `<path d="M20 37Q${20 + dx * .15} ${37 - h * .7} ${x2} ${y2}" fill="none" stroke="${leafC}" stroke-width="3" stroke-linecap="round"/>`;
    if (sick) s += `<circle cx="${(20 + x2) / 2 + dx * .1}" cy="${(37 + y2) / 2}" r="1.5" fill="#6b4a2a"/><circle cx="${x2}" cy="${y2 + 1}" r="1.2" fill="#6b4a2a"/>`;
  });
  return s + '</svg>';
}
const riskWord = r => r < .08 ? 'low' : r < .11 ? 'medium' : r < .14 ? 'high' : 'very high';
const handbookHTML = () => {
  const tabs = `<div class="tabs" role="tablist">${[['garlic', 'Garlic'], ['pests', 'Pests'], ['critters', 'Critters']].map(([id, l]) =>
    `<button class="tab" role="tab" aria-selected="${hbTab === id}" data-act="hb" data-arg="${id}">${l}</button>`).join('')}</div>`;
  let body;
  if (hbTab === 'garlic') body = GROW_NOTE + VARIETIES.map(v => `<article class="entry">
      <header>${ICON.bulb(v, 'i xl')}<div><h3>${v.name}${unlocked(v) ? '' : ` ${ICON.lock()}`}</h3><small>${v.note}</small></div></header>
      <div class="stages">${[0, 1, 2, 3, 4].map(st => `<figure>${stageSVG(v, st)}<figcaption>${STAGE_NAMES[st]}</figcaption></figure>`).join('')}<figure class="sick">${stageSVG(v, 3, true)}<figcaption>Sick</figcaption></figure></div>
      <dl class="facts">
        <div><dt>Grows in</dt><dd>${ICON.moon()} ${v.nights} watered nights</dd></div>
        <div><dt>Seed pack</dt><dd>${ICON.coin()} ${v.pack} for ${PRICE.packSize} cloves</dd></div>
        <div><dt>Sells for</dt><dd>${ICON.coin()} ${v.sell} a bulb</dd></div>
        <div><dt>Unlock</dt><dd>${v.level <= 1 ? 'From the start' : unlocked(v) ? 'Unlocked' : `Reach farm level ${v.level}`}</dd></div>
      </dl>
      <div class="pline"><span class="lbl">Pests</span>${v.pests.map(x => `<span class="pchip">${ICON[x]()} ${PESTS[x].name}</span>`).join('')}<small>Risk: ${riskWord(v.risk)}</small></div>
    </article>`).join('');
  else if (hbTab === 'pests') body = `<p class="note">Pests are invisible from outside. After about 2 nights the garlic looks <b>sick</b> (spotted, yellowing). Then it turns <b>very sick</b> (brown, drooping) and gets worse faster every night until it <b>withers</b>. Sick garlic grows slower and gives fewer bulbs. Squish every bug to stop it. The leaves perk up in 1–2 nights, but growth stays slow until it’s fully cured.</p>` +
    Object.entries(PESTS).filter(([, P]) => !P.indoor).map(([id, P]) => `<article class="entry">
      <header>${ICON[id]('i xl')}<div><h3>${P.name}</h3><small>${P.indoor ? 'Greenhouse only \u00b7 attacks any garlic indoors' : 'Attacks ' + VARIETIES.filter(v => v.pests.includes(id)).map(v => v.name).join(', ')}</small></div></header>
      <dl class="facts one"><div><dt>Where to look</dt><dd>${P.where}</dd></div><div><dt>Damage signs</dt><dd>${P.signs}</dd></div><div><dt>How to kill</dt><dd>${P.how}</dd></div></dl>
    </article>`).join('');
  else body = `<p class="note">Rare critters sometimes visit a bed while you inspect it. Switch to the <b>net</b> and tap them before they leave. Swatting scares them off. Everything you catch lives in the terrarium by the barn, and some give your farm a bonus.</p><div class="crit-grid">` +
    Object.entries(CRITTERS).map(([id, C]) => { const n = S.bugbook[id] || 0; return `<article class="entry crit${n ? '' : ' unknown'}">
      <header>${critterSVG(id, !!n, 'i xl')}<div><h3>${n ? C.name : '???'}</h3><span class="rar r${C.rarity}">${RARITY[C.rarity]}</span></div></header>
      <dl class="facts one"><div><dt>Where and when</dt><dd>${C.when}</dd></div>${n ? `<div><dt>Caught</dt><dd>${n} \u00b7 ${shown(id)} in the terrarium, ${stored(id)} in storage</dd></div>` : ''}${C.perk ? `<div><dt>Bonus</dt><dd>${n ? C.perk : 'Catch it to find out.'}</dd></div>` : ''}</dl></article>`; }).join('') + '</div>';
  return `<h2>Farmer’s handbook</h2>${tabs}<div class="hb">${body}</div>`;
};

const actions = {
  hb(tab) { hbTab = tab; sfx.tap(); },
  sell(a) { const [id, q] = a.split(':'); if (V[id]) sellN(id, Math.min(1, S.bulbs[id][+q]), +q); },
  sellAll(a) { const [id, q] = a.split(':'); if (V[id]) sellN(id, S.bulbs[id][+q], +q); },
  deliver(id) { deliver(id); },
  build(id) { if (BUILDINGS[id]) build(id); },
  buy(id) {
    const v = V[id]; if (S.coins < v.pack) return;
    S.coins -= v.pack; S.cloves[id] += PRICE.packSize; S.seed = id; S.tool = 'plant'; sfx.coin();
  },
  crack(id) {
    if (bulbN(id) < 1) return; takeBulbs(id, 1); S.cloves[id] += PRICE.crackYield; sfx.crack();
    burst(barn.position.clone().add(new THREE.Vector3(0, 1.5, 0)), V[id].skin, 12);
  },
  clear(arg) {
    const i = +arg; if (S.coins < PRICE.clear || !S.plots[i].locked) return;
    S.coins -= PRICE.clear; S.plots[i].locked = false; S.scraps += 3; refreshPlot(i); sfx.pop(); gainXP(8);
    burst(plotViews[i].g.position.clone().add(new THREE.Vector3(0, .4, 0)), '#86ad66', 18);
    closePanel(); toast('Bed cleared. Ready for cloves.');
  },
  upgrade(id) {
    const u = UPGRADES[id]; if (S.upgrades[id] || S.coins < u.price) return;
    S.coins -= u.price; S.upgrades[id] = true; showUpgrades(id); sfx.pop(); sfx.morning();
    toast(`${u.name} built! Your farm is safe from ${EVENTS[u.stops].name.toLowerCase()}s.`);
  },
  adm(arg) { adminDo(arg); },
  calYear(d) { const now = seasonInfo().year; calYear = Math.max(1, Math.min(now + 2, (calYear ?? now) + (+d))); calSel = null; sfx.tap(); },
  calDay(a) { calSel = +a === calSel ? null : +a; freshSticker = null; sfx.tap(); },
  calStick(k) { if (!calSel) return; if (k === 'none') delete S.stickers[calSel]; else if (STICKERS[k]) { S.stickers[calSel] = k; freshSticker = calSel; } sfx.pop(); },
  sound() { S.sound = !S.sound; if (S.sound) sfx.tap(); },
  setSound(v) { S.sound = v === 'on'; if (S.sound) sfx.tap(); },
  setWind(v) { S.fx.wind = v === 'on'; sfx.tap(); },
  setWeather(v) { if (['high', 'low', 'off'].includes(v)) { S.fx.weather = v; sfx.tap(); } },
  reset() {
    if (!resetArmed) { resetArmed = true; setTimeout(() => { resetArmed = false; renderPanel(); }, 4000); return; }
    resetArmed = false; S = freshState(); S.plots.forEach((_, i) => refreshPlot(i)); showUpgrades(); buildTerrarium(); showBuildings(); refreshOrders(false); closePanel(); toast('A fresh start. Welcome to the farm.');
  }
};
function sellN(id, n, q = 2) {
  if (!n) return;
  const v = V[id], each = bulbPrice(v, q); S.bulbs[id][q] -= n; S.coins += n * each; sfx.coin();
  floatText(stall.position.clone().add(new THREE.Vector3(0, 2.4, 0)), `${ICON.coin()} +${n * each}`);
}

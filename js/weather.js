// Clove & Hollow · Wind effects, sleeping through the night and wild weather.
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= WIND FX =================
// Stylised wind: white ribbons that sweep across the island (some curl into a loop), and leaves tumbling on the breeze.
const WIND_DIR = new THREE.Vector3(1, 0, .35).normalize(), WIND_SIDE = new THREE.Vector3(-WIND_DIR.z, 0, WIND_DIR.x), UPV = new THREE.Vector3(0, 1, 0);
const TRAIL_N = 64, trails = [];
for (let k = 0; k < 7; k++) {
  const geo = new THREE.BufferGeometry(), along = new Float32Array(TRAIL_N * 2), idx = [];
  for (let i = 0; i < TRAIL_N; i++) { along[i * 2] = along[i * 2 + 1] = i / (TRAIL_N - 1); if (i < TRAIL_N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3));
  geo.setAttribute('along', new THREE.BufferAttribute(along, 1)); geo.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uOpacity: { value: .75 } },
    vertexShader: 'attribute float along; varying float vA; void main() { vA = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uHead, uTail, uOpacity; varying float vA;
      void main() {
        if (vA > uHead || vA < uTail) discard;
        float k = (vA - uTail) / max(.001, uHead - uTail);
        gl_FragColor = vec4(1., 1., 1., smoothstep(0., .4, k) * smoothstep(1., .8, k) * uOpacity);
      }`
  });
  const mesh2 = new THREE.Mesh(geo, m); mesh2.frustumCulled = false; mesh2.visible = false; mesh2.renderOrder = 4; scene.add(mesh2);
  trails.push({ mesh: mesh2, active: false, t: 0, dur: 2.6, pts: [] });
}
function spawnTrail(tr) {
  const a0 = Math.random() * Math.PI * 2, r0 = Math.sqrt(Math.random()) * 9.5;          // anywhere over the island
  const start = new THREE.Vector3(Math.cos(a0) * r0, 0, Math.sin(a0) * r0).addScaledVector(WIND_DIR, -3);
  start.y = 1.2 + Math.random() * 1.8;
  const len = 5 + Math.random() * 3, ph = Math.random() * 6, ph2 = Math.random() * 6;
  const loop = Math.random() < .6, at = .35 + Math.random() * .3, w = .18, R = .3 + Math.random() * .22;
  tr.pts = [];
  for (let i = 0; i < TRAIL_N; i++) {
    const u = i / (TRAIL_N - 1), p = start.clone().addScaledVector(WIND_DIR, u * len)
      .addScaledVector(UPV, Math.sin(u * Math.PI * 2 + ph) * .22).addScaledVector(WIND_SIDE, Math.sin(u * Math.PI * 1.3 + ph2) * .45);
    if (loop && Math.abs(u - at) < w / 2) {                          // a little loop-de-loop partway along
      const th = (u - (at - w / 2)) / w * Math.PI * 2;
      p.addScaledVector(WIND_DIR, -Math.sin(th) * R).addScaledVector(UPV, (1 - Math.cos(th)) * R);
    }
    tr.pts.push(p);
  }
  tr.t = 0; tr.dur = 2.2 + Math.random() * .9; tr.active = true; tr.mesh.visible = true;
}
const tangent = new THREE.Vector3(), toCam = new THREE.Vector3(), sideV = new THREE.Vector3();
function drawTrail(tr) {                                               // camera-facing ribbon along the path
  const pos = tr.mesh.geometry.attributes.position, P = tr.pts;
  for (let i = 0; i < TRAIL_N; i++) {
    tangent.subVectors(P[Math.min(TRAIL_N - 1, i + 1)], P[Math.max(0, i - 1)]);
    toCam.subVectors(camera.position, P[i]);
    sideV.crossVectors(tangent, toCam).normalize().multiplyScalar(.055 * (.4 + .6 * Math.sin(Math.PI * i / (TRAIL_N - 1))));
    pos.setXYZ(i * 2, P[i].x + sideV.x, P[i].y + sideV.y, P[i].z + sideV.z);
    pos.setXYZ(i * 2 + 1, P[i].x - sideV.x, P[i].y - sideV.y, P[i].z - sideV.z);
  }
  pos.needsUpdate = true;
}
// drifting leaves
const driftTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 44; const x = cv.getContext('2d');
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(3, 22); x.bezierCurveTo(16, 2, 48, 2, 61, 22); x.bezierCurveTo(48, 42, 16, 42, 3, 22); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; x.beginPath(); x.moveTo(6, 22); x.lineTo(58, 22); x.stroke();
  return new THREE.CanvasTexture(cv);
})();
const DRIFT = {
  Summer: { every: 4, cols: ['#7fb856', '#94c664', '#6aa653'] },
  Autumn: { every: 1.3, cols: ['#e0913a', '#d8642e', '#e8c050', '#b7462b', '#f0a84a'] },
  Spring: { every: 2.2, cols: ['#f7c6d6', '#fbe3ea', '#ffffff', '#f2a8c0'] },
  Winter: { every: 0, cols: [] }
};
const drifters = [];
for (let k = 0; k < 40; k++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.15, .1), new THREE.MeshStandardMaterial({ map: driftTex, transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .8 }));
  m.visible = false; m.castShadow = true; scene.add(m);
  drifters.push({ m, active: false, life: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3(), ph: 0 });
}
let trailClock = 1, leafClock = 0;
function updateWindFX(dt, t) {
  if (!S.fx.wind) {                                                    // wind effects switched off in settings
    trails.forEach(tr => { tr.active = false; tr.mesh.visible = false; });
    drifters.forEach(lf => { lf.active = false; lf.m.visible = false; });
    return;
  }
  const gust = WIND.uWind.value, season = lookSeason || 'Summer';
  // wind trails: more often when it's windier
  trailClock -= dt * gust;
  if (trailClock <= 0) { const free = trails.find(q => !q.active); if (free) spawnTrail(free); trailClock = 1.3 + Math.random() * 1.8; }
  trails.forEach(tr => {
    if (!tr.active) return;
    tr.t += dt; const k = tr.t / tr.dur * 1.35, u = tr.mesh.material.uniforms;
    u.uHead.value = Math.min(1, k); u.uTail.value = Math.max(0, k - .5); u.uOpacity.value = .38 * (season === 'Winter' ? .8 : 1);
    if (u.uTail.value >= 1) { tr.active = false; tr.mesh.visible = false; return; }
    drawTrail(tr);
  });
  // leaves riding the breeze
  const D = DRIFT[season];
  if (D.every) {
    leafClock -= dt * (.6 + gust * .4);
    if (leafClock <= 0) {
      leafClock = D.every * (.75 + Math.random() * .6);                // spaced out, never a burst
      const lf = drifters.find(q => !q.active);
      if (lf) {
        lf.active = true; lf.life = 0; lf.m.visible = true; lf.ph = Math.random() * 6;
        lf.m.material.color.set(D.cols[Math.floor(Math.random() * D.cols.length)]); lf.m.material.opacity = 1;
        { const a1 = Math.random() * Math.PI * 2, r1 = Math.sqrt(Math.random()) * 9.5; lf.m.position.set(Math.cos(a1) * r1, 0, Math.sin(a1) * r1).addScaledVector(WIND_DIR, -2); }
        lf.m.position.y = .8 + Math.random() * 2.2;
        lf.vel.copy(WIND_DIR).multiplyScalar(1.1 + Math.random() * .8);
        lf.spin.set(Math.random() * 4 - 2, Math.random() * 4 - 2, Math.random() * 4 - 2);
      }
    }
  }
  drifters.forEach(lf => {
    if (!lf.active) return;
    lf.life += dt;
    const p = lf.m.position;
    p.addScaledVector(lf.vel, dt * (.7 + gust * .3));
    p.y += (Math.sin(t * 2.2 + lf.ph) * .35 - .12) * dt;                // flutter up and down, slowly sinking
    p.addScaledVector(WIND_SIDE, Math.cos(t * 1.6 + lf.ph) * .25 * dt);
    lf.m.rotation.x += lf.spin.x * dt; lf.m.rotation.y += lf.spin.y * dt; lf.m.rotation.z += lf.spin.z * dt;
    const fade = Math.min(1, lf.life / .4) * Math.min(1, Math.max(0, 7 - lf.life));
    lf.m.material.opacity = fade;
    if (lf.life > 7 || p.y < .03) { lf.active = false; lf.m.visible = false; }
  });
}

// ================= SLEEP =================
let sleeping = false;
let evt = null;
function sleep() {
  if (sleeping) return; exitInspect(); sleeping = true; closePanel(); sfx.lullaby();
  if (upModels.nets.userData.netPiv.scale.z > .5) setTimeout(() => setNet(false), 900);   // roll the net back up overnight
  const prevSeason = seasonInfo().season;
  $('#nightTitle').textContent = 'Goodnight';
  $('#nightText').textContent = 'The farm rests under the stars.';
  $('#night').classList.add('show');
  setTimeout(() => {
    const grown = []; let died = 0;
    const sm = { Spring: 1.4, Summer: 1.4, Autumn: 1, Winter: .4 }[prevSeason], winter = prevSeason === 'Winter', summer = prevSeason === 'Summer';
    // greenhouse glass gathers dust; after 4 nights it cuts the light, after 5 it's grimy
    const ghMult = S.ghDirt >= 5 ? .5 : S.ghDirt >= 4 ? .8 : 1;
    S.plots.forEach((p, i) => {
      p.burnt = false;
      if (p.locked) { p.watered = false; return; }
      if (p.stage < 0) { p.soil = Math.min(100, (p.soil ?? 80) + 4); p.watered = false; return; }     // a resting bed recovers
      if (p.dead) { p.watered = false; return; }
      const lvl = sickLevel(p.sick), wet = p.watered || (S.rain && !p.gh);
      // growth: full step when watered, 0.4 when dry (none in summer heat), none outdoors in winter frost,
      // slowed by sickness and tired soil. Ripe garlic left in the ground starts to split.
      if (isReady(p)) p.ripeN = (p.ripeN || 0) + 1;
      else {
        const frozen = !p.gh && winter;                       // the greenhouse grows in every season
        const inc = frozen ? 0 : (wet ? 1 : summer && !p.gh ? 0 : .4) * GROW_MULT[lvl] * (.6 + .4 * (p.soil ?? 80) / 100) * (p.gh ? ghMult : 1);
        if (p.gh && S.ghDirt >= 5) p.qual = (p.qual ?? 2) - .25;
        if (!wet && !frozen) p.qual = (p.qual ?? 2) - (summer && !p.gh ? .5 : .25);
        if (inc > 0) { p.stage = Math.min(V[p.v].nights, p.stage + inc); grown.push(i); if (isReady(p)) p.ripeN = 0; }
      }
      // sickness: worsens faster each night the pests stay; cures slowly once they're gone
      if (p.pest) {
        p.sick += 1 + lvl;
        p.pestN = Math.min(PESTS[p.pest].max, p.pestN + PESTS[p.pest].grow);
        if (p.sick >= 12) { p.dead = true; p.pest = null; p.pestN = 0; died++; }
      } else {
        p.sick = Math.max(0, p.sick - 2); p.clearedN = (p.clearedN || 0) + 1;
      }
      // new pests sneak in (never on the first day)
      if (!p.gh && !p.pest && !p.dead && S.day >= 2 && Math.random() < V[p.v].risk * (p.gh ? 1 : sm)) {
        const v = V[p.v], pool = p.gh ? GH_PESTS : v.pests;
        let opts = pool.filter(x => !PESTS[x].rainy || S.rain); if (!opts.length) opts = pool;
        p.pest = opts[Math.floor(Math.random() * opts.length)];
        // critter bonuses: ladybugs keep aphids down, dragonflies keep onion flies down
        if (((p.pest === 'aphid' || p.pest === 'mite') && S.bugbook.ladybug) || (p.pest === 'fly' && S.bugbook.dragonfly)) { if (Math.random() < .4) p.pest = null; }
        if (p.pest) { const [a, b] = PESTS[p.pest].count; p.pestN = a + Math.floor(Math.random() * (b - a + 1)); }
      }
      p.watered = false;
    });
    S.day++;
    // last night's forecast may come true; then maybe forecast trouble for tonight
    evt = S.forecast && Math.random() < .75 ? S.forecast : null;
    if (evt === 'storm') S.lastStorm = S.day;
    const keys = Object.keys(EVENTS);
    S.forecast = S.day >= 3 && Math.random() < .2 ? keys[Math.floor(Math.random() * keys.length)] : null;
    S.rain = evt === 'storm' || Math.random() < .25;
    if (S.rain) S.plots.forEach(p => { if (!p.locked && !p.gh && p.stage >= 0 && !p.dead) p.watered = true; });
    if (S.buildings.compost) { const make = Math.min(2, Math.floor(S.scraps / 3)); S.scraps -= make * 3; S.compost += make; }
    refreshOrders(true);
    applySeason(seasonInfo().season);
    if (S.buildings.greenhouse) { S.ghDirt++; updateGhLook(); }
    S.plots.forEach((_, i) => refreshPlot(i));
    grown.forEach(i => plotViews[i].holder.scale.setScalar(.01));   // hidden until the morning reveal
    const s = seasonInfo();
    const unwell = S.plots.some(p => !p.locked && p.stage >= 0 && !p.dead && lookLevel(p) >= 1);
    $('#nightTitle').textContent = (s.season !== prevSeason ? s.season + ' arrives · ' : '') + `Day ${s.day}`;
    $('#nightText').textContent = [
      died ? `A bed of garlic withered away overnight.` : unwell ? 'Some of the garlic looks unwell.' : '',
      S.rain ? 'Rain on the roof. The garlic gets watered for free today.' : 'A clear, bright morning.',
      S.buildings.greenhouse && S.ghDirt === 4 ? 'The greenhouse glass is getting dusty. Time for a clean.' : S.buildings.greenhouse && S.ghDirt >= 5 ? 'The greenhouse is grimy, so its garlic is growing slowly. Grab the broom!' : '',
      s.season !== prevSeason && s.season === 'Winter' ? 'Frost settles in. Outdoor garlic rests until spring.' : '',
      s.season !== prevSeason && s.season === 'Summer' ? 'Summer heat: dry beds won\u2019t grow, so keep watering.' : '',
      evt ? 'But something stirs on the horizon\u2026' : ''].filter(Boolean).join(' ');
    save(); updateHUD();
    setTimeout(() => {
      $('#night').classList.remove('show'); sfx.morning(); sleeping = !!evt;
      if (S.stickers[S.day]) setTimeout(() => toast(`Today is marked on your calendar with a ${STICKERS[S.stickers[S.day]][0]} sticker.`), 1200);
      const after = 700 + grown.length * 160 + 500;
      if (evt) setTimeout(() => runEvent(evt, () => { sleeping = false; announceForecast(); }), after);
      else setTimeout(announceForecast, after);
      // morning reveal: each bed that grew stretches up in turn
      grown.forEach((i, k) => setTimeout(() => {
        plotViews[i].holder.scale.setScalar(1); refreshPlot(i, 'grow');
        burst(bedTop(i).add(new THREE.Vector3(0, .3, 0)), '#a8d67c', 6, { up: 1.8, size: .04 });
        tone(520 + k * 40, .12, 'triangle', .04);
      }, 700 + k * 160));
    }, 1500);
  }, 1300);
}

// ================= WILD WEATHER =================
let alertTimer, stormOn = false;
function alertCard(icon, title, text, ms = 3200) {
  const a = $('#alert'); a.innerHTML = `${icon('')}<div><b>${title}</b><span>${text}</span></div>`; a.classList.add('show');
  clearTimeout(alertTimer); alertTimer = setTimeout(() => a.classList.remove('show'), ms);
}
function announceForecast() {
  if (!S.forecast) return;
  const f = EVENTS[S.forecast], safe = S.upgrades[f.up];
  alertCard(ICON[S.forecast], 'Forecast', safe ? `${f.warn} Your ${UPGRADES[f.up].name.toLowerCase()} has it covered.` : `${f.warn} Build a ${UPGRADES[f.up].name.toLowerCase()} at the barn to protect your beds.`, 4200);
  if (!safe) sfx.nope();
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const now = () => performance.now() / 1000;
function flamesAt(pos, dur, size = 1) {
  const g = new THREE.Group(); g.position.copy(pos);
  const cols = ['#f28b30', '#f6c445', '#e0552b'];
  for (let k = 0; k < 7; k++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(.2 * size, .8 * size, 5), new THREE.MeshBasicMaterial({ color: cols[k % 3], transparent: true, opacity: .92 }));
    c.position.set((Math.random() - .5) * .9 * size, 0, (Math.random() - .5) * .9 * size); c.userData.x = c.position.x; g.add(c);
  }
  scene.add(g);
  tween(dur, t => {
    const fade = t > .8 ? (1 - t) * 5 : Math.min(1, t * 6);
    g.children.forEach((c, k) => { const f = (.55 + .5 * Math.abs(Math.sin(now() * 11 + k * 1.7))) * fade; c.scale.set(fade, Math.max(.01, f), fade); c.position.y = .4 * size * f + .15; });
    if (Math.random() < .12) burst(pos.clone().add(new THREE.Vector3(0, 1.1 * size, 0)), '#7d7873', 1, { up: 1.2, grav: -.6, spread: .5, size: .2, life: 1.6 });
  }, () => scene.remove(g));
}
function strike(target) {
  const pts = [], top = target.clone().add(new THREE.Vector3((Math.random() - .5) * 4, 16, (Math.random() - .5) * 4));
  for (let k = 0; k <= 8; k++) {
    const q = top.clone().lerp(target, k / 8);
    if (k > 0 && k < 8) { q.x += (Math.random() - .5) * 1.2; q.z += (Math.random() - .5) * 1.2; }
    pts.push(q);
  }
  const bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#fff7c2' }));
  scene.add(bolt); setTimeout(() => scene.remove(bolt), 180);
  const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  sfx.thunder(); burst(target.clone().add(new THREE.Vector3(0, .3, 0)), '#fff2a8', 12, { up: 2.5, size: .05 });
}
function fling(i, dir) {
  const v = plotViews[i], plants = v.holder.children.slice(); if (!plants.length) return;
  const ghost = new THREE.Group(); ghost.position.copy(v.holder.getWorldPosition(new THREE.Vector3()));
  plants.forEach(pl => ghost.add(pl)); scene.add(ghost);
  const from = ghost.position.clone();
  tween(1.4, k => { ghost.position.set(from.x + dir.x * k * 6, from.y + Math.sin(k * Math.PI * .8) * 6, from.z + dir.z * k * 6); ghost.rotation.y += .4; ghost.scale.setScalar(1 - k); }, () => scene.remove(ghost));
}
function loseBed(i) { resetBed(S.plots[i]); }

function runEvent(type, done) {
  const safe = S.upgrades[EVENTS[type].up];
  const finish = (title, text) => { alertCard(ICON[type], title, text, 4000); S.plots.forEach((_, i) => refreshPlot(i)); save(); updateHUD(); setTimeout(done, 1200); };
  if (type === 'fire') {
    alertCard(ICON.fire, 'Wildfire!', 'Flames are sweeping in from the hills.');
    sfx.fire();
    const edge = [];
    for (let k = 0; k < 5; k++) { const a = 2.6 + k * .18; edge.push(new THREE.Vector3(Math.cos(a) * 10.5, 0, Math.sin(a) * 10.5)); }
    edge.forEach((e, k) => setTimeout(() => flamesAt(e, safe ? 2.2 : 3.6, 1.4), k * 150));
    if (safe) {
      const tw = upModels.tower.position;
      for (let k = 0; k < 12; k++) setTimeout(() => {
        const e = edge[k % edge.length];
        burst(tw.clone().add(new THREE.Vector3(0, 4, 0)).lerp(e, .5).add(new THREE.Vector3(0, 2, 0)), '#7fc3d6', 10, { up: 1, spread: 2, grav: 8, life: .7 });
        burst(e.clone().add(new THREE.Vector3(0, .8, 0)), '#dfe6e6', 3, { up: 1.4, grav: -.8, size: .22, life: 1.4 });
      }, 700 + k * 120);
      setTimeout(() => { sfx.water(); }, 700);
      setTimeout(() => finish('Fire out!', 'The water tower doused the flames. Not a single bed was touched.'), 2600);
      return;
    }
    const beds = shuffle(bedsWhere(p => p.stage >= 0 && !p.gh).map(([, i]) => i)).slice(0, 2 + Math.floor(Math.random() * 3));
    beds.forEach((i, k) => setTimeout(() => {
      flamesAt(bedTop(i).add(new THREE.Vector3(0, -.2, 0)), 2.6);
      setTimeout(() => { loseBed(i); S.plots[i].burnt = true; refreshPlot(i); }, 1600);
    }, 1200 + k * 450));
    setTimeout(() => finish('The fire has passed', beds.length ? `${beds.length} bed${beds.length > 1 ? 's' : ''} burned. A water tower would stop the next one.` : 'Nothing was planted, so nothing was lost this time.'),
      1200 + beds.length * 450 + 2600);
  } else if (type === 'storm') {
    if (safe) setNet(true);
    alertCard(ICON.storm, 'Hailstorm!', 'Thunder rolls over the valley.');
    S.stormDay = S.day; save();                          // hail keeps falling until tonight
    const targets = safe ? [0, 1, 2].map(() => upModels.nets.userData.rod.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .8, 0)))
      : [0, 1, 2].map(() => new THREE.Vector3((Math.random() - .5) * 18, 0, (Math.random() - .5) * 18));
    targets.forEach((t, k) => setTimeout(() => strike(t), 500 + k * 900));
    for (let k = 0; k < 28; k++) setTimeout(() => {
      const at = new THREE.Vector3(FIELD.x + (Math.random() - .5) * 8, safe ? 2.8 : 6, FIELD.z + (Math.random() - .5) * 8);
      burst(at, '#ffffff', 6, { up: -3, spread: .6, grav: 14, size: .06, life: safe ? .12 : .8 });
    }, 300 + k * 100);
    setTimeout(() => {
      if (safe) return finish('Storm passed', 'The hail nets caught every stone, and the rod took the lightning.');
      let hit = 0;
      S.plots.forEach((p, i) => { if (!p.locked && !p.gh && p.stage > 0 && !p.dead) { p.stage = Math.max(0, Math.min(p.stage, V[p.v].nights) - 1); hit++; } });
      finish('Storm passed', hit ? `Hail knocked ${hit} bed${hit > 1 ? 's' : ''} back a night of growth. Hail nets would shield them.` : 'Nothing was growing, so the hail did no harm.');
    }, 3600);
  } else {
    alertCard(ICON.tornado, 'Tornado!', 'A twister is crossing the island.');
    sfx.wind();
    const funnel = new THREE.Group(), fm = new THREE.MeshStandardMaterial({ color: '#8d9399', transparent: true, opacity: .55, side: THREE.DoubleSide, flatShading: true });
    for (let k = 0; k < 8; k++) { const r = mesh(new THREE.CylinderGeometry(.55 + k * .38, .38 + k * .38, .95, 10, 1, true), fm, 0, .45 + k * .9, 0); r.castShadow = false; funnel.add(r); }
    scene.add(funnel);
    const a = Math.random() * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), perp = new THREE.Vector3(-dir.z, 0, dir.x);
    const center = FIELD.clone().addScaledVector(perp, safe ? 7.5 : (Math.random() - .5) * 2.5);
    const from = center.clone().addScaledVector(dir, -19), to = center.clone().addScaledVector(dir, 19);
    const hit = new Set();
    tween(6, t => {
      funnel.position.copy(from).lerp(to, t); funnel.position.x += Math.sin(t * 20) * .3;
      funnel.children.forEach((r, k) => { r.rotation.y += .3 + k * .02; r.position.x = Math.sin(now() * 3 + k * .6) * .12 * k; });
      if (Math.random() < .4) burst(funnel.position.clone().add(new THREE.Vector3(0, .3, 0)), Math.random() < .5 ? '#8b6a4b' : '#86ad66', 2, { up: 4, spread: 3, size: .07, life: 1 });
      trees.forEach(tr => { const d = tr.position.distanceTo(funnel.position); if (d < 5) tr.rotation.z = Math.sin(now() * 18) * .08 * (5 - d) / 5; });
      if (safe && upModels.hedge.visible) upModels.hedge.children.forEach((b, k) => { b.rotation.z = Math.sin(now() * 14 + k) * .12; });
      if (!safe) S.plots.forEach((p, i) => {
        if (hit.has(i) || p.locked || p.gh || p.stage < 0) return;
        const bp = plotViews[i].g.position;
        if (Math.hypot(bp.x - funnel.position.x, bp.z - funnel.position.z) < 1.7) { hit.add(i); fling(i, dir); loseBed(i); refreshPlot(i); sfx.pop(); }
      });
    }, () => {
      scene.remove(funnel);
      finish('The winds calm down', safe ? 'The windbreak hedge turned the tornado away from the field.'
        : hit.size ? `The tornado swept up ${hit.size} bed${hit.size > 1 ? 's' : ''}. A windbreak hedge would turn it away.` : 'It missed every planted bed. Lucky!');
    });
  }
}

$('#sleepBtn').addEventListener('click', sleep);
$('#helpBtn').addEventListener('click', () => { sfx.tap(); openPanel(helpHTML); });
$('#bookBtn').addEventListener('click', () => { sfx.tap(); openPanel(handbookHTML, true); });

// Clove & Hollow · Seasons, plant health, garlic models and small visual effects.
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= SEASONS =================
const SEASON_LOOK = {
  Spring: { grass: '#a8d77e', side: '#8b6a4b', sky: '#cfe8e8', trees: ['#7cc15e', '#8fcf6a', '#6fb455'], bloom: .45, flowers: 1, shallow: '#a6dcd6', deep: '#4f9fae' },
  Summer: { grass: '#8cbf58', side: '#8b6a4b', sky: '#c4e5ec', trees: ['#4f8f3f', '#5d9c46', '#467f39'], bloom: 0, flowers: .7, shallow: '#9ad9d2', deep: '#3f95a8' },
  Autumn: { grass: '#9d9a5e', side: '#8b6a4b', sky: '#dde4d6', trees: ['#e0913a', '#d8642e', '#e8c050', '#b7462b'], bloom: 0, flowers: .3, shallow: '#a9d6cf', deep: '#56979f' },
  Winter: { grass: '#eef3f5', side: '#9b8570', sky: '#dfe9ee', trees: ['#7f9a86', '#8aa391', '#76917e'], bloom: 0, flowers: 0, shallow: '#d3ecf0', deep: '#6fa6b6' }
};
const SEA = { shallow: new THREE.Color('#a6dcd6'), deep: new THREE.Color('#4f9fae') };
let lookSeason = null;
function applySeason(season) {
  if (season === lookSeason) return; lookSeason = season;
  const L = SEASON_LOOK[season], winter = season === 'Winter';
  island.material[1].color.set(L.grass); grassBase.set(L.grass); island.material[0].color.set(L.side);
  SKY_SUN.set(L.sky);
  trees.forEach((t, j) => {
    const u = t.userData; u.lm.color.set(L.trees[j % L.trees.length]);
    u.snow.visible = winter; u.bloom.visible = hash(j + 33) < L.bloom;
  });
  flowers.forEach(f => { f.visible = hash(f.userData.k + 811) < L.flowers; });
  brambleLeafMat.color.set({ Spring: '#6aa24c', Summer: '#4f7f3a', Autumn: '#94562e', Winter: '#6b7a66' }[season]);
  bramBerries.forEach(b => { b.visible = season === 'Summer' || season === 'Autumn'; });
  bramRocks.forEach(r => { r.snow.visible = winter; r.moss.visible = !winter; });
  tintGrass(season);
  if (upModels.hedge && upModels.hedge.userData.snow) upModels.hedge.userData.snow.visible = winter;
  rocks.forEach(r => { r.userData.snowCap.visible = winter; r.userData.moss.visible = !winter && r.userData.mossy && season !== 'Autumn'; });
  floaters.forEach(f => { f.visible = !winter; });
  barn.userData.snow.visible = winter; if (wellG.userData_snow) wellG.userData_snow.visible = winter;
  leafLitter.visible = season === 'Autumn';
  SEA.shallow.set(L.shallow); SEA.deep.set(L.deep); waterMat.uniforms.shallow.value.copy(SEA.shallow);
}

// ----- hover highlight -----
const hoverPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.72),
  new THREE.MeshBasicMaterial({ color: '#fff7df', transparent: true, opacity: .3, depthWrite: false }));
hoverPlane.rotation.x = -Math.PI / 2; hoverPlane.visible = false; scene.add(hoverPlane);

// ================= PLANT HEALTH =================
// Hidden pests make garlic sick. Sickness points climb faster every night (+1, +1, +2, +2, +3, +4…),
// so an untreated bed is sick after 2 nights and withers after about 6.
const sickLevel = pts => pts >= 12 ? 4 : pts >= 8 ? 3 : pts >= 5 ? 2 : pts >= 2 ? 1 : 0;
const GROW_MULT = [1, .6, .4, .2, 0];                  // growth speed at each sickness level
const HEALTH_NAME = ['Healthy', 'Sick', 'Very sick', 'Critical', 'Withered'];
// How sick it LOOKS: once the bugs are gone the leaves perk up within 1–2 nights, even while it's still curing.
function lookLevel(p) {
  if (p.dead) return 4;
  const l = sickLevel(p.sick);
  return p.pest ? l : Math.max(0, l - (p.clearedN || 0) * 2);
}
function resetBed(p) { Object.assign(p, { stage: -1, watered: false, pest: null, pestN: 0, sick: 0, dead: false, clearedN: 9, qual: 2, ripeN: 0 }); }

// ================= GARLIC MODELS =================
const leafFade = '#a9ad55';
const SICK_TINT = ['', '#c9b24a', '#ad873a', '#86663a'];
const tintCache = {};
function leafColor(base, look) {
  if (!look) return base;
  const k = base + look;
  return tintCache[k] || (tintCache[k] = '#' + new THREE.Color(base).lerp(new THREE.Color(SICK_TINT[look]), .35 + look * .2).getHexString());
}
const spotMat = mat('#5e4128');
// 0 = clove in the ground, 1 sprout, 2 leafy, 3 tall, 4 ready (yellowing leaves + bulb showing)
function visStage(p) {
  const n = V[p.v].nights, s = p.stage;
  if (s >= n) return 4;
  if (s < .5) return 0;
  return Math.min(3, 1 + Math.floor((s - .5) / (n - .5) * 3));
}
function makeGarlic(stage, seed, v, look, over) {
  const g = new THREE.Group(), skin = mat(v.skin), stripe = mat(v.stripe);
  if (look === 4) {   // withered: flat brown leaves and a shrivelled bulb
    for (let k = 0; k < 4; k++) {
      const geo = new THREE.BoxGeometry(.06, .34, .012); geo.translate(0, .17, 0);
      const l = mesh(geo, mat('#7a5a3a')); l.rotation.set(0, k * 1.6 + hash(seed) * 3, 0); l.rotateX(1.35); g.add(l);
    }
    const b = mesh(new THREE.SphereGeometry(.08, 7, 5), mat('#9b8b74')); b.scale.y = .6; g.add(b);
    return g;
  }
  if (stage === 0) {
    g.add(mesh(new THREE.SphereGeometry(.13, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat('#6a4a35')));
    g.add(mesh(new THREE.ConeGeometry(.04, .1, 5), skin, 0, .15, 0));
    return g;
  }
  const h = [0, .28, .55, .85, .8][stage] * (1 - look * .12), n = [0, 2, 4, 5, 5][stage];
  const lm = mat(over ? '#9a8448' : leafColor(stage === 4 ? leafFade : v.leaf, look));
  for (let k = 0; k < n; k++) {
    const len = h * (.75 + hash(seed + k) * .35);
    const geo = new THREE.BoxGeometry(.07, len, .014); geo.translate(0, len / 2, 0);
    const leaf = mesh(geo, lm);
    const a = (k / n) * Math.PI * 2 + hash(seed) * 3, tilt = (stage === 4 ? .75 : .18 + stage * .07) + look * .28 + (over ? .45 : 0);
    leaf.rotation.set(0, a, 0); leaf.rotateX(tilt * (k % 2 ? 1 : .6));
    for (let s2 = 0; s2 < look * 2; s2++) {       // brown blotches on sick leaves
      const sp = mesh(new THREE.BoxGeometry(.04, .035, .02), spotMat, (hash(seed + k * 7 + s2) - .5) * .03, len * (.25 + hash(seed + k * 3 + s2) * .65), 0);
      sp.castShadow = false; leaf.add(sp);
    }
    g.add(leaf);
  }
  if (stage === 2 || stage === 3) {   // the bulb swelling just under the soil line
    const b = mesh(new THREE.SphereGeometry(.1 + stage * .02, 8, 6), skin, 0, -.06, 0); b.scale.y = .8; g.add(b);
  }
  if (stage >= 3) g.add(mesh(new THREE.CylinderGeometry(.03, .04, .18, 5), mat('#8fbf6a'), 0, .09, 0));
  if (stage === 4) {
    const bulb = mesh(new THREE.SphereGeometry(.18, 10, 7), skin, 0, .02, 0); bulb.scale.y = .8; g.add(bulb);
    for (let k = 0; k < 3; k++) {
      const st = mesh(new THREE.SphereGeometry(.183, 10, 7, k * 2.1, .3), stripe, 0, .02, 0); st.scale.y = .8; g.add(st);
    }
    if (over) for (let k = 0; k < 4; k++) {        // left too long: the bulb splits and cloves push apart
      const c = mesh(new THREE.SphereGeometry(.08, 7, 5), skin, Math.cos(k * 1.57 + .4) * .15, .02, Math.sin(k * 1.57 + .4) * .15); c.scale.set(.8, 1, .8); g.add(c);
    }
  }
  return g;
}

const SOIL_POOR = new THREE.Color('#bda684'), SOIL_RICH = new THREE.Color('#7a5034'), FROST = new THREE.Color('#9fc4dc'), soilTmp = new THREE.Color();
function soilColor(p) {
  soilTmp.copy(SOIL_POOR).lerp(SOIL_RICH, (p.soil ?? 80) / 100);
  if (p.watered) soilTmp.multiplyScalar(.62);
  if (!p.gh && seasonInfo().season === 'Winter') soilTmp.lerp(FROST, .6);
  return soilTmp;
}
// anim: 'plant' drops cloves in, 'grow' stretches the plants up to their new size
const iceMat = new THREE.MeshStandardMaterial({ color: '#d4eefa', transparent: true, opacity: .5, roughness: .05, metalness: .35, emissive: '#8cc8e6', emissiveIntensity: .25, flatShading: true, depthWrite: false });
const frostMat = new THREE.MeshStandardMaterial({ color: '#f4fbff', emissive: '#bfe3f5', emissiveIntensity: .4, flatShading: true });
// winter: each outdoor plant sits in a faceted shell of ice with frost crystals round its base
function iceShell(ox, oz, vs, size, seed) {
  const g = new THREE.Group(); g.position.set(ox, 0, oz); g.userData.ice = true;
  const h = (.12 + [0, .28, .55, .85, .8][vs] * .95) * size, r = .12 * size + h * .45;
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * 6.28 + hash(seed + k), c = new THREE.Mesh(new THREE.ConeGeometry(.018, .07 + hash(seed * 3 + k) * .06, 4), frostMat);
    c.position.set(Math.cos(a) * r * 1.05, .03, Math.sin(a) * r * 1.05); c.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); g.add(c);
  }
  return g;
}
// wrap every part of a plant in its own glassy ice sleeve, and hang icicles off the leaf tips
const icicleGeo = new THREE.ConeGeometry(.012, .07, 5);
function encaseInIce(plant) {
  plant.children.slice().forEach(m => {
    if (!m.isMesh || !m.geometry) return;
    const ice = new THREE.Mesh(m.geometry, iceMat); ice.renderOrder = 3;
    if (m.geometry.type === 'BoxGeometry') {
      const pr = m.geometry.parameters; ice.scale.set(1.7, 1.06, 3.4);          // thin leaf: thicken the ice across it
      const tip = new THREE.Mesh(icicleGeo, iceMat); tip.rotation.x = Math.PI; tip.position.set(0, pr.height * .96, .02); m.add(tip);
    } else ice.scale.setScalar(1.22);
    m.add(ice);
  });
}
function refreshPlot(i, anim) {
  const p = S.plots[i], v = plotViews[i], vr = V[p.v];
  v.frozen = false;
  v.deco.visible = p.locked;
  v.ridges.visible = !p.locked && p.stage < 0;
  v.soilMat.color.set(p.locked ? OVERGROWN : p.burnt ? '#3a2f2a' : soilColor(p));
  while (v.holder.children.length) v.holder.remove(v.holder.children[0]);
  if (p.locked || p.stage < 0) return;
  const vs = visStage(p), look = lookLevel(p);
  const size = vr.size * (vs >= 1 && vs <= 3 ? .7 + .3 * p.stage / vr.nights : 1);
  if (inspecting === i) setTimeout(() => bugs.forEach((b, k) => { if (b.userData.type === 'aphid') placeBug(b, k, bugs.length); }));
  OFFS.forEach(([ox, oz], k) => {
    const m = makeGarlic(vs, i * 10 + k, vr, look, p.ripeN >= 2);
    m.position.set(ox, 0, oz); m.rotation.y = hash(i * 4 + k) * 6; m.scale.setScalar(size);
    v.holder.add(m);
    if (anim === 'plant') {
      m.position.y = 1.4;
      setTimeout(() => tween(.45, t => { m.position.y = 1.4 * (1 - t * t); },
        () => burst(v.g.position.clone().add(new THREE.Vector3(ox, .35, oz)), '#6a4a35', 4, { up: 1.2, spread: .8, size: .045 })), k * 90);
    } else if (anim === 'grow') {
      m.scale.set(size * .85, size * .3, size * .85);
      setTimeout(() => tween(.9, t => { const e = easeOutBack(t); m.scale.set(size * (.85 + .15 * e), size * (.3 + .7 * e), size * (.85 + .15 * e)); }), k * 110);
    }
  });
  v.frozen = !p.gh && !p.dead && seasonInfo().season === 'Winter';
  if (v.frozen) {
    OFFS.forEach(([ox, oz], k) => v.holder.add(iceShell(ox, oz, vs, size, i * 10 + k)));      // frost crystals on the soil
    v.holder.children.forEach(plant => { if (!plant.isGroup || plant.userData.ice) return; plant.userData.ice = true; encaseInIce(plant); });
  }
}

// ================= FX =================
const tweens = [];
const tween = (dur, update, done) => tweens.push({ t: 0, dur, update, done });
const easeOutBack = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);

const parts = [], partGeo = new THREE.SphereGeometry(1, 5, 4);
function burst(pos, color, count = 10, { up = 2.2, spread = 1.4, size = .07, life = .8, grav = 7 } = {}) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true });
  for (let k = 0; k < count; k++) {
    const p = new THREE.Mesh(partGeo, m); p.scale.setScalar(size * (.6 + Math.random() * .8));
    p.position.copy(pos);
    p.userData = { v: new THREE.Vector3((Math.random() - .5) * spread, up * (.6 + Math.random() * .6), (Math.random() - .5) * spread), life, max: life, grav };
    scene.add(p); parts.push(p);
  }
}
function screenPos(world) {
  const v = world.clone().project(camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
}
function floatText(world, text, cls = '') {
  const [x, y] = screenPos(world), el = document.createElement('div');
  el.className = 'float ' + cls; el.innerHTML = text; el.style.left = x + 'px'; el.style.top = y + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1400);
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
const hint = msg => { toast(msg); sfx.nope(); };

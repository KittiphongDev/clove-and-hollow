// Clove & Hollow · Farm actions and the bed close-up (inspect, swat, net).
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= FARM ACTIONS =================
const bedTop = i => plotViews[i].g.position.clone().add(new THREE.Vector3(0, .5, 0));
function splash(i) { burst(bedTop(i).add(new THREE.Vector3(0, 1, 0)), '#7fc3d6', 18, { up: -.5, spread: 1.6, grav: 9, life: .6 }); }
function pullUp(i) {
  const v = plotViews[i], plants = v.holder.children.slice();
  const ghost = new THREE.Group(); ghost.position.copy(v.holder.getWorldPosition(new THREE.Vector3()));
  plants.forEach(pl => ghost.add(pl)); scene.add(ghost);
  tween(.7, k => { ghost.position.y = .27 + Math.sin(k * Math.PI) * .9 + k * .3; ghost.scale.setScalar(1 - k * k); }, () => scene.remove(ghost));
}
// Very sick garlic gives a random, smaller harvest; pulling early gives tiny bulbs.
function harvestYield(p, early) {
  const lvl = sickLevel(p.sick), r = n => Math.floor(Math.random() * n);
  let n = [PER_BED, 3 + r(2), 1 + r(3), 1][Math.min(lvl, 3)];
  if (early) n = Math.min(n, Math.floor(PER_BED * Math.pow(p.stage / V[p.v].nights, 2)));
  return n;
}
// quality: care while growing, soil, sickness, and harvesting on time (split bulbs lose stars)
function bulbStars(p, early) {
  if (early) return 1;
  let q = (p.qual ?? 2) + ((p.soil ?? 80) - 60) / 80 - sickLevel(p.sick) * .5;
  const r = p.ripeN || 0; q += r === 0 ? .3 : r === 1 ? 0 : -(r - 1) * .6;
  return Math.max(1, Math.min(3, Math.round(q)));
}
function harvest(i, early) {
  const p = S.plots[i], vr = V[p.v];
  const n = harvestYield(p, early), q = bulbStars(p, early);
  S.bulbs[p.v][q] += n; S.harvested += n;
  p.soil = Math.max(5, (p.soil ?? 80) - (p.lastV === p.v ? 25 : 12)); p.lastV = p.v; S.scraps += 1;
  sfx.pop(); floatText(bedTop(i), n ? `${ICON.bulb(vr)} +${n} <span class="stars">${'\u2605'.repeat(q)}</span>` : 'Too small\u2026');
  if (n) setTimeout(() => gainXP(n * (1 + q), bedTop(i).add(new THREE.Vector3(0, .7, 0))), 350);
  burst(bedTop(i), vr.skin, 10, { size: .05 }); burst(bedTop(i), '#a3c46a', 8, { size: .04 });
  pullUp(i); resetBed(p); refreshPlot(i); save(); updateHUD();
  if (n < PER_BED && !early && n) setTimeout(() => toast(`Only ${n} bulb${n > 1 ? 's' : ''}. Sickness shrank this harvest.`), 700);
  if (S.harvested && S.harvested === n) setTimeout(() => toast('Your first harvest! Sell it at the stall, or crack a bulb in the barn.'), 900);
}
let earlyTap = null;
function onPlot(i) {
  const p = S.plots[i], top = bedTop(i);
  if (p.locked) return openPanel(() => clearHTML(i));
  if (!S.tool) return hint('Pick a garlic to plant, or a tool, first.');
  if (S.tool === 'inspect') return enterInspect(i);
  if (S.tool === 'plant') {
    if (p.stage >= 0) return hint(p.dead ? 'Withered plants are in the way. Pull them up with the basket.' : 'Garlic is already growing here.');
    const sd = V[S.seed];
    if (S.cloves[S.seed] < PER_BED) {
      const alt = VARIETIES.find(v => unlocked(v) && S.cloves[v.id] >= PER_BED);
      if (alt) { S.seed = alt.id; toast(`Out of ${sd.name}. Switched to ${alt.name}.`); }
      else { hint(`You need ${PER_BED} cloves. Visit the market stall or the barn.`); return; }
    }
    const v = V[S.seed];
    S.cloves[v.id] -= PER_BED; resetBed(p);
    const season = seasonInfo().season;
    Object.assign(p, { v: v.id, stage: 0, watered: S.rain && !p.gh, burnt: false, planted: S.day, ripeN: 0,
      qual: 2 + (p.gh ? 0 : ({ Autumn: .5, Summer: -.3 }[season] || 0)) });     // autumn planting makes the best bulbs
    if (!p.gh && season === 'Winter') setTimeout(() => toast('It\u2019s frosty: outdoor garlic won\u2019t grow until spring.'), 700);
    sfx.plant(); floatText(top, `${ICON.clove(v)} −${PER_BED}`);
    refreshPlot(i, 'plant');
  } else if (S.tool === 'water') {
    if (p.stage < 0) return hint('Nothing is planted here.');
    if (p.dead) return hint('These plants have withered. Water won’t bring them back.');
    if (p.watered) return hint(S.rain && !p.gh ? 'The rain already watered this bed.' : 'Already watered today.');
    if (S.water < 1) return hint('Your watering can is empty. Press and hold the well to refill it.');
    S.water--; p.watered = true; sfx.water(); splash(i); refreshPlot(i);
  } else if (S.tool === 'compost') {
    if (S.compost < 1) return hint('No compost yet. Scraps in the bin rot into compost overnight.');
    if ((p.soil ?? 80) >= 98) return hint('This soil is already rich.');
    S.compost--; p.soil = Math.min(100, (p.soil ?? 80) + 35); sfx.plant();
    burst(top, '#4a3526', 16, { up: 1.4 }); floatText(top, `Soil: ${soilWord(p.soil)}`); refreshPlot(i);
  } else {
    if (p.stage < 0) return hint('Nothing to harvest here.');
    if (p.pest && !p.dead) return hint('Something is crawling on these plants. Inspect the bed and clear the pests before harvesting.');
    if (p.dead) { sfx.pop(); pullUp(i); resetBed(p); S.scraps += 2; refreshPlot(i); toast('You pull up the withered plants. The bed is ready again.'); }
    else if (isReady(p) || earlyTap === i) { earlyTap = null; harvest(i, !isReady(p)); return; }
    else {
      earlyTap = i; setTimeout(() => { if (earlyTap === i) earlyTap = null; }, 3000);
      return hint('These bulbs still look small. Tap again to pull them up early.');
    }
  }
  save(); updateHUD();
}

function onCat() {
  sfx.meow();
  for (let k = 0; k < 3; k++) setTimeout(() => floatText(cat.position.clone().add(new THREE.Vector3((k - 1) * .3, .9, 0)), '♥', 'heart'), k * 140);
  tween(.5, k => { cat.scale.y = 1 + Math.sin(k * Math.PI) * .15; });
}

// ================= INSPECT =================
// A close-up of one bed. Pests only exist as models while you're looking.
let inspecting = null, savedCam = null, viewLock = null;
const bugs = [];
// ----- cartoon critter kit: cel shading, ink outlines, googly eyes, walking legs -----
const toonGrad = (() => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 1; const x = c.getContext('2d');
  ['#6a6a6a', '#a8a8a8', '#e2e2e2', '#ffffff'].forEach((col, i) => { x.fillStyle = col; x.fillRect(i, 0, 1, 1); });
  const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter; return t;
})();
const toonCache = {};
const toon = (c, o = {}) => { const k = c + JSON.stringify(o); return toonCache[k] || (toonCache[k] = seeThrough(new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: toonGrad }, o)))); };
const inkMat = new THREE.MeshBasicMaterial({ color: '#2e2420', side: THREE.BackSide });
// a cel-shaded mesh with an ink outline (inverted hull)
function tm(geo, c, x = 0, y = 0, z = 0, line = 1.14, o) {
  const m = new THREE.Mesh(geo, typeof c === 'string' ? toon(c, o) : c); m.position.set(x, y, z); m.castShadow = true;
  if (line) { const ol = new THREE.Mesh(geo, inkMat); ol.scale.setScalar(line); m.add(ol); }
  return m;
}
const S3 = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' }), pupilMat = new THREE.MeshBasicMaterial({ color: '#1d1714' });
function addEyes(parent, d, x, y, z, r, look = 1) {
  const eyes = new THREE.Group(); eyes.position.set(0, y, z);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(S3(r, 10, 8), whiteMat); e.position.x = s * x;
    const ol = new THREE.Mesh(S3(r, 10, 8), inkMat); ol.scale.setScalar(1.18); e.add(ol);
    const pu = new THREE.Mesh(S3(r * .55, 8, 6), pupilMat); pu.position.set(s * r * .1, r * .1, r * .6 * look); e.add(pu);
    const hl = new THREE.Mesh(S3(r * .18, 6, 4), whiteMat); hl.position.set(r * .25, r * .35, r * .95); e.add(hl);
    eyes.add(e);
  }
  parent.add(eyes); d.eyes = eyes; d.blink = 2 + Math.random() * 3;
}
function addLegs(parent, d, pairs, len, col, spread, y = 0, thick = .006) {
  d.legs = d.legs || [];
  const geo = new THREE.CylinderGeometry(thick, thick * .7, len, 4); geo.translate(0, -len / 2, 0);
  for (let k = 0; k < pairs; k++) for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * spread * .5, y, (k - (pairs - 1) / 2) * spread * .9);
    const leg = new THREE.Mesh(geo, toon(col)); leg.rotation.z = s * 1.05; piv.add(leg);
    piv.userData = { s, k }; parent.add(piv); d.legs.push(piv);
  }
}
function addAntennae(parent, d, len, col, y, z, club) {
  d.ant = [];
  const geo = new THREE.CylinderGeometry(.003, .004, len, 4); geo.translate(0, len / 2, 0);
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * .008, y, z);
    const a = new THREE.Mesh(geo, toon(col)); piv.add(a); piv.rotation.set(.9, 0, s * -.45);
    if (club) { const c = new THREE.Mesh(S3(club, 6, 5), toon(col)); c.position.y = len; piv.add(c); }
    parent.add(piv); d.ant.push(piv);
  }
}
function animLegs(d, t, speed, amt = .55) {
  (d.legs || []).forEach(l => { l.rotation.x = Math.sin(t * speed + l.userData.k * 2.1 + (l.userData.s > 0 ? Math.PI : 0)) * amt; });
}
function animFace(d, t, dt) {
  if (d.eyes) {
    d.blink -= dt;
    d.eyes.scale.y = d.blink < .12 ? .15 : 1;
    if (d.blink < 0) d.blink = 2 + Math.random() * 4;
  }
  (d.ant || []).forEach((a, k) => { a.rotation.x = .9 + Math.sin(t * 3 + k * 1.3 + d.ph) * .18; });
}
const hitGeo = new THREE.SphereGeometry(.14, 6, 4), hitMat = new THREE.MeshBasicMaterial({ visible: false });
function wingTex(draw, w = 128, h = 128) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  draw(x, w, h); const t = new THREE.CanvasTexture(cv); return t;
}
const flyWingMat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: .05,
  map: wingTex((x, w, h) => {
    x.beginPath(); x.ellipse(w * .5, h * .5, w * .46, h * .3, 0, 0, Math.PI * 2);
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(210,235,245,.75)'); g.addColorStop(1, 'rgba(235,225,250,.55)');
    x.fillStyle = g; x.fill(); x.strokeStyle = 'rgba(60,70,80,.8)'; x.lineWidth = 4; x.stroke();
    x.lineWidth = 2; x.beginPath(); x.moveTo(8, h * .5); x.lineTo(w - 10, h * .45); x.moveTo(20, h * .5); x.lineTo(w * .7, h * .28); x.moveTo(20, h * .5); x.lineTo(w * .75, h * .7); x.stroke();
  }) });
const thripsWingMat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false,
  map: wingTex((x, w, h) => { x.strokeStyle = 'rgba(90,70,40,.9)'; x.lineWidth = 3; x.beginPath(); x.moveTo(4, h / 2); x.lineTo(w - 4, h / 2); x.stroke();
    x.lineWidth = 1.5; for (let i = 10; i < w - 6; i += 6) { x.beginPath(); x.moveTo(i, h / 2 - 22); x.lineTo(i + 3, h / 2 + 22); x.stroke(); } }, 128, 64) });

// ----- pests -----
function makeBug(type) {
  const g = new THREE.Group(), P = PESTS[type], body = new THREE.Group();
  const kind = P.like || type;
  const d = { type, kind, hp: P.hp, ph: Math.random() * 6, wings: [], body };
  const shrink = new THREE.Group(); shrink.scale.setScalar((P.scale || 1) / 3); shrink.add(body); g.add(shrink);
  if (kind === 'aphid') {
    const b = tm(S3(.045), type === 'mite' ? P.col : '#9ad35a'); b.scale.set(1, .85, 1.2); body.add(b);
    body.add(tm(S3(.012, 6, 5), '#c7ec8e', 0, .03, -.01, 0));                         // shiny highlight blob
    const head = tm(S3(.026), type === 'mite' ? '#a8322b' : '#86c24f', 0, .005, .055); body.add(head);
    addEyes(head, d, .011, .008, .018, .008);
    for (const s of [-1, 1]) { const c = tm(new THREE.CylinderGeometry(.005, .007, .03, 5), '#6fa83e', s * .018, .03, -.045); c.rotation.x = -.8; body.add(c); }
    addLegs(body, d, 3, .04, '#6fa83e', .05, -.01);
    addAntennae(head, d, .05, '#6fa83e', .015, .012);
  } else if (kind === 'thrips') {
    const tan = '#d6ba6c', dark = '#8a6a33';
    const abd = tm(S3(.022), tan, 0, 0, -.05); abd.scale.set(.9, .8, 2.6); body.add(abd);
    for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.019, .004, 5, 12), toon(dark)); r.position.z = -.03 - k * .022; body.add(r); }
    body.add(tm(S3(.02), tan, 0, .002, .005));
    const head = tm(S3(.016), dark, 0, .004, .03); body.add(head);
    addEyes(head, d, .008, .006, .01, .006);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.11, .04), thripsWingMat); w.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + s * .12); w.position.set(s * .008, .022, -.04); body.add(w); }
    addLegs(body, d, 3, .035, dark, .035, -.005, .004);
    addAntennae(head, d, .04, dark, .01, .012);
  } else if (kind === 'fly') {
    const grey = type === 'whitefly' ? '#f4f4ee' : '#565c63';
    const b = tm(S3(.05), grey); b.scale.set(.95, .9, 1.25); body.add(b);
    for (const z of [-.02, -.045]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.043, .006, 5, 14), toon('#8d949b')); r.position.z = z; r.scale.setScalar(z < -.03 ? .8 : 1); body.add(r); }
    const head = tm(S3(.032), '#3d4146', 0, .01, .06); body.add(head);
    for (const s of [-1, 1]) { const e = tm(S3(.022), '#c0392b', s * .022, .012, .012, 1.12); head.add(e); e.add(tm(S3(.006, 5, 4), '#ffd9d0', .006, .01, .015, 0)); }
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * .02, .045, 0);
      const geo = new THREE.PlaneGeometry(.12, .06); geo.translate(.06, 0, 0);
      const w = new THREE.Mesh(geo, flyWingMat); w.rotation.x = -Math.PI / 2; w.rotation.z = -.35; if (s < 0) w.scale.x = -1;
      piv.add(w); piv.userData.s = s; body.add(piv); d.wings.push(piv);
    }
    addLegs(body, d, 3, .045, '#2e2420', .05, -.03, .004);
  } else {
    const skin = '#b58a5e', belly = '#dcbb8c';
    const foot = tm(S3(.1, 14, 8), belly, 0, -.005, 0, 1.08); foot.scale.set(.62, .28, 1.6); body.add(foot);
    const back = tm(S3(.1, 14, 10), skin, 0, .025, -.01, 1.08); back.scale.set(.55, .45, 1.35); body.add(back);
    const mantle = tm(S3(.07, 12, 8), '#9c7248', 0, .06, .03, 1.1); mantle.scale.set(.75, .55, 1); body.add(mantle);
    for (let k = 0; k < 5; k++) body.add(tm(S3(.012, 6, 4), '#8a6440', (hash(k + 3) - .5) * .06, .07, -.02 - k * .03, 0));
    d.stalks = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * .025, .06, .12); piv.rotation.set(-.4, 0, s * -.25);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.006, .009, .09, 5).translate(0, .045, 0), toon(skin)); piv.add(st);
      const eye = new THREE.Mesh(S3(.017), whiteMat); eye.position.y = .095; eye.add(new THREE.Mesh(S3(.02), inkMat));
      const pu = new THREE.Mesh(S3(.009, 6, 5), pupilMat); pu.position.set(0, .002, .012); eye.add(pu); piv.add(eye);
      body.add(piv); d.stalks.push(piv);
    }
    d.trailT = 0;
  }
  const hit = new THREE.Mesh(hitGeo, hitMat); hit.scale.setScalar(kind === 'slug' ? .8 : kind === 'aphid' ? .45 : .6); g.add(hit);
  g.userData = d;
  return g;
}
// keep crawling pests on open soil, out of the garlic
const plantClear = (x, z, r = .17) => OFFS.every(([ox, oz]) => Math.hypot(x - ox, z - oz) > r);
function soilSpot(r = .17) {
  for (let n = 0; n < 40; n++) { const x = (Math.random() - .5) * 1.3, z = (Math.random() - .5) * 1.3; if (plantClear(x, z, r)) return [x, z]; }
  return [0, 0];
}
// flies weave through open air: around the bed and through the gaps between plants, never through leaves
const airClear = (d, v) => v.y > d.top || OFFS.every(([ox, oz]) => Math.hypot(v.x - ox, v.z - oz) > d.reach);
function pathClear(d, a, b) { for (let k = 1; k <= 8; k++) if (!airClear(d, a.clone().lerp(b, k / 8))) return false; return true; }
function flySpot(d, from) {
  const v = new THREE.Vector3();
  for (let n = 0; n < 60; n++) {
    v.set((Math.random() - .5) * 2.1, .34 + Math.random() * Math.max(.1, Math.min(d.top, .95) - .34), (Math.random() - .5) * 2.1);
    if (airClear(d, v) && (!from || (v.distanceTo(from) > .25 && pathClear(d, from, v)))) return v;
  }
  return v.set(from && from.x > 0 ? -1 : 1, .5, 0);      // fall back to open air beside the bed
}
const leafOf = m => m.isMesh && m.geometry.type === 'BoxGeometry' && m.geometry.parameters.width === .07;
function placeBug(b, k, total) {
  const d = b.userData, p = S.plots[inspecting], v = plotViews[inspecting];
  if (d.kind === 'aphid') {
    // sit on the surface of a leaf, facing out from it
    v.g.updateMatrixWorld(true);
    const plant = v.holder.children[k % 2 ? 1 : 2] || v.holder.children[0];
    const leaves = plant ? plant.children.filter(leafOf) : [];
    if (leaves.length) {
      const leaf = leaves[Math.floor(k / 2) % leaves.length], len = leaf.geometry.parameters.height;
      const sc = leaf.getWorldScale(new THREE.Vector3()).x || 1;
      const f = .15 + ((k * 37) % 10) / 10 * .6, side = (k >> 2) % 2 ? -1 : 1;
      leaf.add(b);                                                   // rides the leaf as it sways
      b.scale.setScalar(1 / sc);                                     // …but keeps its own size
      b.position.set((((k * 13) % 5) / 5 - .4) * .045, len * f, side * (.007 + .016 / sc));   // resting on the surface, not inside it
      b.rotation.set(side * Math.PI / 2, 0, 0); b.rotateY(((k * 7) % 6) - 3);
    } else {
      if (b.parent !== v.g) v.g.add(b);
      const [cx, cz] = OFFS[k % 4], a = Math.random() * 6.28;
      b.scale.setScalar(1); b.position.set(cx + Math.cos(a) * .16, .23, cz + Math.sin(a) * .16); b.rotation.set(0, a, 0);
    }
  } else if (d.kind === 'thrips') {
    const [x, z] = soilSpot(); b.position.set(x, .232, z);
    d.tx = x; d.tz = z; d.hidden = Math.random() < .5; d.timer = Math.random() * 1.5; b.visible = !d.hidden;
  } else if (d.kind === 'fly') {
    // leafy zone around each plant: a column the fly's route must stay out of
    const vs = p.stage >= 0 && !p.dead ? visStage(p) : 0, h = [0, .28, .55, .85, .8][vs] * V[p.v].size;
    d.reach = .1 + h * .55; d.top = .27 + h + .06; d.hover = 0;
    b.position.copy(flySpot(d)); d.tgt = flySpot(d, b.position);
  } else { const [x, z] = soilSpot(.2); b.position.set(x, .225, z); d.h = Math.random() * 6.28; }
}
const trailGeo = new THREE.CircleGeometry(.013, 8);
function updateBugs(dt, t) {
  bugs.forEach(b => {
    const d = b.userData;
    animFace(d, t, dt);
    if (d.kind === 'aphid') {
      d.body.rotation.y = Math.sin(t * 2.5 + d.ph) * .25;
      d.body.scale.set(1 + Math.sin(t * 4 + d.ph) * .04, 1 - Math.sin(t * 4 + d.ph) * .04, 1);
      animLegs(d, t, 6, .25);
    } else if (d.kind === 'thrips') {
      d.timer -= dt;
      if (d.timer <= 0) {          // dart out from behind a plant, then hide again
        d.hidden = !d.hidden; b.visible = !d.hidden;
        d.timer = d.hidden ? .7 + Math.random() * 1.3 : 1.1 + Math.random() * 1.4;
        if (!d.hidden) { const [x, z] = soilSpot(); b.position.set(x, .232, z); [d.tx, d.tz] = soilSpot(); d.pause = 0; }
      }
      if (!d.hidden) {
        const dx = d.tx - b.position.x, dz = d.tz - b.position.z, dist = Math.hypot(dx, dz);
        d.pause -= dt;
        if (dist < .03) { [d.tx, d.tz] = soilSpot(); d.pause = .25 + Math.random() * .4; }
        else if (d.pause <= 0) {
          const st = Math.min(dist, .5 * dt), nx = b.position.x + dx / dist * st, nz = b.position.z + dz / dist * st;
          if (plantClear(nx, nz, .15)) { b.position.x = nx; b.position.z = nz; } else [d.tx, d.tz] = soilSpot();
          b.rotation.y = Math.atan2(dx, dz);
          d.body.rotation.y = Math.sin(t * 30) * .12; animLegs(d, t, 40, .7);
        } else animLegs(d, t, 0, 0);
      }
    } else if (d.kind === 'fly') {
      d.hover -= dt;
      if (d.hover < -2 - Math.random() * 3) d.hover = .5 + Math.random() * .7;
      const dir = d.tgt.clone().sub(b.position), dist = dir.length();
      const spd = d.hover > 0 ? 0 : .9 + Math.sin(t * 1.3 + d.ph) * .3;
      const next = b.position.clone().addScaledVector(dir.normalize(), Math.min(dist, spd * dt));
      if (dist < .03 || !airClear(d, next)) d.tgt = flySpot(d, b.position);
      else b.position.copy(next);
      b.position.y += Math.sin(t * 7 + d.ph) * .0015;
      const yaw = Math.atan2(dir.x, dir.z), turnAmt = ((yaw - (d.yaw ?? yaw) + 9.42) % 6.28) - 3.14;
      d.yaw = lerpAngle(d.yaw ?? yaw, yaw, dt * 6);
      b.rotation.set(0, d.yaw, d.hover > 0 ? 0 : Math.max(-.5, Math.min(.5, -turnAmt * .8)));
      d.wings.forEach(w => { w.rotation.z = w.userData.s * (.25 + Math.sin(t * 90) * .45); });
      animLegs(d, t, 3, .2);
    } else {
      const creep = (Math.sin(t * 2.2 + d.ph) + 1) / 2;                  // inch-worm rhythm
      const nx = b.position.x + Math.sin(d.h) * .025 * creep * dt, nz = b.position.z + Math.cos(d.h) * .025 * creep * dt;
      if (Math.abs(nx) > .7 || Math.abs(nz) > .7 || !plantClear(nx, nz, .19)) d.h += Math.PI * (.5 + Math.random() * .5);
      else { b.position.x = nx; b.position.z = nz; }
      b.rotation.y = d.h;
      d.body.scale.set(1 - creep * .06, 1 - creep * .08, 1 + creep * .12);
      d.stalks.forEach((s, k) => { s.rotation.x = -.4 + Math.sin(t * 1.7 + k * 1.4) * .2; s.rotation.z = (k ? -1 : 1) * .25 + Math.sin(t * 1.3 + k) * .12; });
      d.trailT -= dt;
      if (d.trailT <= 0 && b.parent) {          // glistening slime trail
        d.trailT = .5;
        const tr = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: '#eaf6f4', transparent: true, opacity: .55, depthWrite: false }));
        tr.rotation.x = -Math.PI / 2; tr.position.set(b.position.x, .222, b.position.z); b.parent.add(tr);
        tween(3, k => { tr.material.opacity = .55 * (1 - k); }, () => tr.parent && tr.parent.remove(tr));
      }
    }
  });
}

function bugAt(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(bugs.filter(b => b.visible), true);
  let o = hits[0] && hits[0].object;
  while (o && !o.userData.type) o = o.parent;
  return o || null;
}
function squash(b) {
  const d = b.userData, wp = b.getWorldPosition(new THREE.Vector3());
  if (--d.hp > 0) { sfx.tap(); tween(.3, k => b.scale.set(1 + .35 * Math.sin(k * Math.PI), 1 - .4 * Math.sin(k * Math.PI), 1)); return; }
  sfx.squish();
  burst(wp, PESTS[d.type].col, 8, { up: 1.2, spread: .8, size: .025, life: .5 });
  burst(wp, '#ffffff', 5, { up: .8, spread: .5, size: .04, life: .4 });
  b.parent.remove(b); bugs.splice(bugs.indexOf(b), 1);
  const p = S.plots[inspecting]; p.pestN = bugs.length;
  if (!bugs.length) {
    p.pest = null; p.clearedN = 0; gainXP(5);
    sfx.morning(); toast(p.sick >= 2 ? 'All clear! The garlic will recover, but it needs a few nights to fully cure.' : 'All clear! You caught them early.');
  }
  renderInspect(); save();
}
function tapBug(x, y) {
  const c = critterAt(x, y);
  if (c) return onCritterTap(c);
  if (inspecting === 'terra') return;
  const b = bugAt(x, y); if (!b) return;
  if (!insMode) { toast('Pick Swat pests to squish bugs.'); return; }
  if (insMode === 'net') { if (Date.now() - netWarned > 4000) { netWarned = Date.now(); toast('The net is for critters. Switch to Swat for pests.'); } return; }
  squash(b);
}
const swipeAt = (x, y) => { if (insMode !== 'swat' || inspecting === 'terra') return; const b = bugAt(x, y); if (b && PESTS[b.userData.type].swipe) squash(b); };

function renderInspect() {
  if (inspecting === 'terra') return renderTerra();
  const i = inspecting, p = S.plots[i], el = $('#inspect'); el.hidden = false;
  const done = `<button class="btn primary" data-ins="done">Done</button>`;
  if (p.stage < 0) { el.innerHTML = `<header><div class="t"><b>Empty bed</b><small>Nothing planted here yet \u00b7 Soil: ${soilWord(p.soil ?? 80)}</small></div>${done}</header>`; return; }
  const v = V[p.v], ago = S.day - p.planted, look = lookLevel(p);
  const health = p.dead ? 'Withered' : bugs.length ? HEALTH_NAME[look] : p.sick > 0 ? (look ? HEALTH_NAME[look] : 'Recovering') : 'Healthy';
  const tone = p.dead || look >= 2 ? 'bad' : look === 1 || bugs.length || p.sick > 0 ? 'meh' : 'good';
  el.innerHTML = `<header>${ICON.bulb(v, 'i lg')}<div class="t"><b>${v.name}</b><small>${p.gh ? 'Greenhouse bed ' + (i - 15) : 'Bed ' + (i + 1)}</small></div>${done}</header>
    <dl class="stat">
      <div><dt>Planted</dt><dd>${ago === 0 ? 'Today' : `${ago} day${ago > 1 ? 's' : ''} ago`}<small>${dayLabel(p.planted)}</small></dd></div>
      <div><dt>Watered today</dt><dd>${p.watered ? 'Yes' : 'No'}${!p.watered && !p.dead ? ' <button class="btn mini" data-ins="water">Water</button>' : ''}</dd></div>
      <div><dt>Health</dt><dd><span class="pill ${tone}">${health}</span></dd></div>
      <div><dt>Bugs</dt><dd>${bugs.length ? `${ICON[p.pest]()} ${PESTS[p.pest].name} ×${bugs.length}` : 'None found'}</dd></div>
      ${p.gh ? `<div><dt>Greenhouse</dt><dd>${ghWord()}</dd></div>` : ''}<div><dt>Soil</dt><dd><span class="soilbar"><i style="width:${p.soil ?? 80}%"></i></span>${soilWord(p.soil ?? 80)}</dd></div>
    </dl>
    <div class="modes" role="group" aria-label="Hand tool">
      <button class="mode" data-ins="swat" aria-pressed="${insMode === 'swat'}">${ICON.hand()} Swat pests</button>
      <button class="mode" data-ins="net" aria-pressed="${insMode === 'net'}">${ICON.net()} Net critters</button>
    </div>
    ${bugs.length ? `<p class="how">${PESTS[p.pest].how}</p>` : ''}`;
}
$('#inspect').addEventListener('click', e => {
  const b = e.target.closest('[data-ins]'); if (!b) return;
  const act = b.dataset.ins;
  if (act === 'done') return exitInspect();
  if (act === 'book') { hbTab = 'critters'; sfx.tap(); return openPanel(handbookHTML, true); }
  if (act === 'swat' || act === 'net') { insMode = insMode === act ? null : act; sfx.tap(); return renderInspect(); }
  if (act === 'tmin') { terraMin = !terraMin; sfx.tap(); return renderTerra(); }
  if (act === 'ttab') { terraTab = b.dataset.id === 'store' ? 'store' : 'show'; sfx.tap(); return renderTerra(); }
  if (act === 'store' || act === 'show') {
    const id = b.dataset.id; if (!CRITTERS[id]) return;
    if (act === 'store' && shown(id) > 0) { S.display[id] = shown(id) - 1; toast(`The ${CRITTERS[id].name} is resting in a storage jar.`); }
    else if (act === 'show' && stored(id) > 0 && shownTotal() < terraCap()) { S.display[id] = shown(id) + 1; toast(`The ${CRITTERS[id].name} is back in the terrarium.`); }
    else return;
    sfx.pop(); save(); buildTerrarium(); return renderTerra();
  }
  const p = S.plots[inspecting];
  if (act === 'water' && !p.watered) { if (S.water < 1) return hint('Your watering can is empty. Press and hold the well to refill it.'); S.water--; p.watered = true; sfx.water(); splash(inspecting); refreshPlot(inspecting); save(); renderInspect(); }
});
function enterInspect(i) {
  if (inspecting !== null) return;
  const p = S.plots[i];
  inspecting = i; savedCam = { az: cam.az, el: cam.el, r: cam.r, target: cam.target.clone() };
  ZOOM.min = 3; cam.target.copy(plotViews[i].g.position).setY(.8); cam.r = 6.2; cam.el = .92;   // close, with a little room around the bed
  viewLock = { az: cam.az, target: cam.target.clone() };
  document.body.classList.add('inspecting'); hoverPlane.visible = false; tipEl.hidden = true; sfx.tap();
  if (p.pest && !p.dead && p.stage >= 0) {
    for (let k = 0; k < p.pestN; k++) { const b = makeBug(p.pest); plotViews[i].g.add(b); bugs.push(b); placeBug(b, k, p.pestN); }
    setTimeout(() => { if (inspecting === i && bugs.length) toast(`${PESTS[p.pest].name}! ${PESTS[p.pest].how}`); }, 700);
  }
  renderInspect();
  rollCritter(i);
}
function exitInspect() {
  if (inspecting === null) return;
  bugs.forEach(b => b.parent && b.parent.remove(b)); bugs.length = 0;
  bedCritters.forEach(c => c.parent && c.parent.remove(c)); bedCritters.length = 0;
  cam.az = savedCam.az; cam.el = savedCam.el; cam.r = savedCam.r; cam.target.copy(savedCam.target); ZOOM.min = 9;
  inspecting = null; viewLock = null; showUpgrades(); document.body.classList.remove('inspecting'); $('#inspect').hidden = true; sfx.tap(); updateHUD();
}

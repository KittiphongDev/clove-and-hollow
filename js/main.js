// Clove & Hollow · Input and the render loop. Loaded last: it starts the game.
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= INPUT =================
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tipEl = $('#tip');
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(clickables, true).find(h => !h.object.isSprite || h.object.visible);
  let o = hit && hit.object;
  while (o && !o.userData.kind) o = o.parent;
  return o ? o.userData : null;
}
function describe(t) {
  if (t.kind === 'barn') return 'Barn: seed saving and farm protection';
  if (t.kind === 'market') return 'Market stall: sell and buy';
  if (t.kind === 'cat') return 'Pickle the cat';
  if (t.kind === 'terrarium') return 'Terrarium: your critter collection';
  if (t.kind === 'well') return `Well \u00b7 press and hold to refill the can (${S.water}/${WATER_MAX})`;
  if (t.kind === 'orders') return `Order board \u00b7 ${S.orders.length} request${S.orders.length === 1 ? '' : 's'}`;
  if (t.kind === 'clean') return `Cleaning tools \u00b7 the greenhouse is ${ghWord().toLowerCase()}`;
  if (t.kind === 'compost') return `Compost bin \u00b7 ${S.compost} compost, ${S.scraps} scraps`;
  const p = S.plots[t.i];
  if (p.locked) return `Overgrown bed \u00b7 tap to clear for ${PRICE.clear} coins`;
  return (p.gh ? 'Greenhouse \u00b7 ' : '') + (p.stage < 0 ? 'Empty bed' : `${V[p.v].name} bed`);
}
function setHover(t, x, y) {
  if (t && t.kind === 'plot') {
    hoverPlane.visible = true; hoverPlane.position.copy(plotViews[t.i].g.position); hoverPlane.position.y = .3;
  } else hoverPlane.visible = false;
  canvas.style.cursor = t ? 'pointer' : 'grab';
  if (t && x != null) { tipEl.hidden = false; tipEl.textContent = describe(t); tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px'; }
  else tipEl.hidden = true;
}
// squash-and-stretch on whatever you tap, and a ripple ring on the ground
const boinging = new Set();
function boing(obj, amt = .07) {
  if (!obj || boinging.has(obj) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  boinging.add(obj); const b = obj.scale.clone();
  tween(.5, k => { const w = Math.sin(k * Math.PI * 3) * (1 - k) * amt; obj.scale.set(b.x * (1 + w * .6), b.y * (1 - w), b.z * (1 + w * .6)); },
    () => { obj.scale.copy(b); boinging.delete(obj); });
}
const rippleGeo = new THREE.RingGeometry(.16, .21, 28);
function tapRipple(x, y, t) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera);
  const h = t && t.kind === 'plot' ? .27 : .02, pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -h), at = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(pl, at)) return;
  const r = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }));
  r.rotation.x = -Math.PI / 2; r.position.set(at.x, h + .01, at.z); r.renderOrder = 6; scene.add(r);
  tween(.5, k => { r.scale.setScalar(1 + k * 2.4); r.material.opacity = .85 * (1 - k); }, () => scene.remove(r));
}
function activate(t) {
  if (t) boing({ plot: t.kind === 'plot' && plotViews[t.i].g, market: stall, barn, terrarium: terra, orders: board, compost: compostBin, well: wellG, clean: cleanKit }[t.kind], t.kind === 'plot' ? .09 : .045);
  if (!t) return;
  if (t.kind === 'plot') onPlot(t.i);
  else if (t.kind === 'market') { sfx.tap(); openPanel(marketHTML); }
  else if (t.kind === 'barn') { sfx.tap(); openPanel(barnHTML); }
  else if (t.kind === 'cat') onCat();
  else if (t.kind === 'terrarium') enterTerra();
  else if (t.kind === 'orders') { sfx.tap(); openPanel(ordersHTML); }
  else if (t.kind === 'well') toast(`Press and hold the well to refill your watering can (${S.water}/${WATER_MAX}).`);
  else if (t.kind === 'compost') { sfx.tap(); openPanel(compostHTML); }
  else if (t.kind === 'clean') cleanGreenhouse();
}

// Mouse: left-drag moves around, right-drag (or Shift+drag) turns, wheel zooms.
// Touch: one finger moves around, two fingers pinch to zoom and twist to turn.
const pointers = new Map(); let drag = null, two = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function pan(dx, dy) {
  const k = view.r * .0017, s = Math.sin(cam.az), c = Math.cos(cam.az);
  cam.target.x += (-c * dx - s * dy) * k;
  cam.target.z += (s * dx - c * dy) * k;
  const d = Math.hypot(cam.target.x, cam.target.z);
  if (d > ROAM) cam.target.multiplyScalar(ROAM / d);
}
const zoomBy = f => { cam.r = clamp(cam.r * f, ZOOM.min, ZOOM.max); };
const turn = (dx, dy) => { cam.az -= dx * .006; cam.el = clamp(cam.el + dy * .004, inspecting !== null ? .06 : .3, 1.52); };
const twoInfo = () => {
  const [a, b] = [...pointers.values()];
  return { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
};
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  audio();
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, rotate: e.button === 2 || e.button === 1 || e.shiftKey };
  if (pointers.size === 1 && inspecting === null && e.button === 0) {       // press and hold the well to refill
    const t = pick(e.clientX, e.clientY);
    if (t && t.kind === 'well') { drag.well = true; drag.wellT = setTimeout(() => { if (drag && drag.well && !drag.moved) drag.refilling = startRefill(); }, 180); }
  }
  // in a close-up, dragging turns the view, unless the drag starts on aphids (swipe them away)
  if (drag && pointers.size === 1 && inspecting !== null) {
    const b = inspecting !== 'terra' && insMode === 'swat' && bugAt(e.clientX, e.clientY);
    drag.rotate = !(b && PESTS[b.userData.type].swipe);
  }
  else if (pointers.size === 2) { if (drag) drag.moved = true; two = twoInfo(); }
});
canvas.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2 && two) {
    const n = twoInfo();
    zoomBy(two.d / n.d);
    let da = n.ang - two.ang; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    cam.az += da;   // island turns the same way the fingers twist
    pan(n.mx - two.mx, n.my - two.my);
    two = n; return;
  }
  if (drag) {
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 7 && !drag.refilling) { drag.moved = true; canvas.style.cursor = 'grabbing'; tipEl.hidden = true; }
    if (drag.moved && pointers.size === 1) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.rotate || e.shiftKey) turn(dx, dy); else if (inspecting !== null) swipeAt(e.clientX, e.clientY); else pan(dx, dy);
    }
    drag.x = e.clientX; drag.y = e.clientY;
  } else if (e.pointerType === 'mouse' && inspecting === null) setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY);
});
let lastTap = { t: 0, x: 0, y: 0 };
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tapHit = new THREE.Vector3();
function tapZoom(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(groundPlane, tapHit)) return;
  const d = Math.hypot(tapHit.x, tapHit.z); if (d > ROAM) tapHit.multiplyScalar(ROAM / d);
  if (cam.r > 15) { cam.target.set(tapHit.x, 0, tapHit.z); cam.r = Math.max(ZOOM.min, 11); }       // swoop in on the spot
  else { cam.target.set(tapHit.x, 0, tapHit.z); cam.r = innerWidth / innerHeight < .8 ? 40 : HOME.r; }   // and back out around it
  sfx.tap();
}
function endPointer(e, cancelled) {
  pointers.delete(e.pointerId);
  if (drag && drag.well) { clearTimeout(drag.wellT); if (drag.refilling) { stopRefill(); drag = null; return; } }
  if (pointers.size < 2) two = null;
  if (drag && !drag.moved && !cancelled && pointers.size === 0 && e.button !== 2) {
    if (inspecting !== null) tapBug(e.clientX, e.clientY);
    else {
      const t = pick(e.clientX, e.clientY);
      if (e.pointerType !== 'mouse') setHover(t);
      // double-tap on open ground zooms in on that spot, or back out if already close
      const now = performance.now(), dbl = now - lastTap.t < 330 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 32;
      lastTap = { t: dbl ? 0 : now, x: e.clientX, y: e.clientY };
      tapRipple(e.clientX, e.clientY, t);
      if (dbl && !t) tapZoom(e.clientX, e.clientY); else activate(t);
    }
  }
  if (pointers.size === 0) { drag = null; if (e.pointerType === 'mouse' && inspecting === null) setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY); }
  else if (drag) { const [p] = pointers.values(); drag.x = p.x; drag.y = p.y; }
}
canvas.addEventListener('pointerup', e => endPointer(e, false));
canvas.addEventListener('pointercancel', e => endPointer(e, true));
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) setHover(null); });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(1 + Math.sign(e.deltaY) * .1); }, { passive: false });

// camera buttons
function camHome() { cam.az = HOME.az; cam.el = HOME.el; cam.r = innerWidth / innerHeight < .8 ? 40 : HOME.r; cam.target.copy(HOME.target); }
function camOverview() { cam.target.set(0, 0, 0); cam.r = innerWidth / innerHeight < .8 ? ZOOM.max : 56; cam.el = 1.05; }
$('#camL').addEventListener('click', () => { cam.az -= Math.PI / 4; sfx.tap(); });
$('#camR').addEventListener('click', () => { cam.az += Math.PI / 4; sfx.tap(); });
$('#camIn').addEventListener('click', () => { zoomBy(.75); sfx.tap(); });
$('#camOut').addEventListener('click', () => { zoomBy(1.33); sfx.tap(); });
$('#camAll').addEventListener('click', () => { camOverview(); sfx.tap(); });
$('#camHome').addEventListener('click', () => { camHome(); sfx.tap(); });

// held keys: WASD / arrows move, Q E turn, Z X zoom
const held = new Set();
window.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => held.clear());
function keyCamera(dt) {
  if (!held.size) return;
  const px = 420 * dt, h = k => held.has(k);
  if (h('a') || h('arrowleft')) pan(px, 0);
  if (h('d') || h('arrowright')) pan(-px, 0);
  if (h('w') || h('arrowup')) pan(0, px);
  if (h('s') || h('arrowdown')) pan(0, -px);
  if (h('q')) cam.az -= 1.6 * dt;
  if (h('e')) cam.az += 1.6 * dt;
  if (h('z') || h('=') || h('+')) zoomBy(1 - 1.2 * dt);
  if (h('x') || h('-')) zoomBy(1 + 1.2 * dt);
}
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !backdrop.hidden) return closePanel();
  if (e.key === 'Escape' && inspecting !== null) return exitInspect();
  if (!backdrop.hidden || e.target.tagName === 'INPUT') return;
  const v = VARIETIES[+e.key - 1];
  if (v) return $('#seeds').querySelector('[data-seed="' + v.id + '"]').click();
  const k = e.key.toLowerCase();
  if (k === 'r' || k === 'home') return camHome();
  if (k === 'f') return camOverview();
  if (/^(w|a|s|d|q|e|z|x|arrow\w+|=|\+|-)$/.test(k)) { held.add(k); if (k.startsWith('arrow')) e.preventDefault(); }
});

// ================= LOOP =================
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const db = renderer.getDrawingBufferSize(new THREE.Vector2());
  depthTarget.setSize(db.x, db.y); waterMat.uniforms.resolution.value.copy(db);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
if (innerWidth / innerHeight < .8) { cam.r = view.r = 40; }

S.plots.forEach((_, i) => refreshPlot(i));
showUpgrades();
buildTerrarium();
showBuildings();
applySeason(seasonInfo().season);
if (S.stormDay === S.day && S.upgrades.nets) upModels.nets.userData.netPiv.scale.z = 1;   // still mid-storm after a reload
if (!S.orders.length) refreshOrders(false); else updateBoard();
updateHUD();
if (document.fonts) document.fonts.ready.then(() => { signMesh.material.map = labelTexture('GARLIC', 'fresh from the field'); signMesh.material.needsUpdate = true; });
$('#loading').remove();
if (S.day === 1 && S.harvested === 0 && S.plots.every(p => p.stage < 0)) setTimeout(() => toast('Welcome to Clove & Hollow. Plant your first cloves in the front beds.'), 600);

let viewLift = 0;
const clock = new THREE.Clock(); let rainMix = S.rain ? 1 : 0, stormMix = 0;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  // weather blend
  rainMix += ((S.rain ? 1 : 0) - rainMix) * Math.min(1, dt * 1.5);
  stormMix += ((stormOn ? 1 : 0) - stormMix) * Math.min(1, dt * 2);
  scene.background.copy(SKY_SUN).lerp(SKY_RAIN, rainMix).lerp(SKY_STORM, stormMix); scene.fog.color.copy(scene.background);
  sun.intensity = .85 - rainMix * .45 - stormMix * .2; hemi.intensity = .78 - rainMix * .15 - stormMix * .2;
  snowfall.visible = lookSeason === 'Winter' && fxAmount() > 0; snowGeo.setDrawRange(0, Math.floor(FLAKES * fxAmount()));
  if (snowfall.visible) {
    for (let k = 0; k < FLAKES; k++) {
      const o = k * 3; snowPos[o + 1] -= dt * (.9 + (k % 5) * .15); snowPos[o] += Math.sin(t * .7 + k) * dt * .25;
      if (snowPos[o + 1] < -1) snowPos[o + 1] += 17;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }
  updateRainFX(dt);
  updateWindFX(dt, t);
  WIND.uTime.value = t; WIND.uWind.value += ((1 + rainMix * .8 + stormMix * 1.6) - WIND.uWind.value) * Math.min(1, dt);
  rainGeo.setDrawRange(0, Math.floor(DROPS * 2 * fxAmount()));
  rain.visible = rainMix > .05 && lookSeason !== 'Winter' && fxAmount() > 0; rain.material.opacity = .6 * rainMix;
  if (rain.visible) {
    for (let k = 0; k < DROPS; k++) {
      const o = k * 6; rainPos[o + 1] -= dt * 16; rainPos[o + 4] -= dt * 16;
      if (rainPos[o + 1] < -1) { rainPos[o + 1] += 19; rainPos[o + 4] += 19; }
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  clouds.forEach(c => {
    c.position.x += c.userData.speed * dt; if (c.position.x > 34) c.position.x = -34;
    c.userData.mat.color.setScalar(1 - rainMix * .3);
  });
  if (!reduced) {
    plotViews.forEach((v, i) => {
      v.holder.rotation.z = v.frozen ? 0 : Math.sin(t * 1.3 + i) * .025;     // frozen plants hold still
    });
    trees.forEach((tr, i) => { tr.rotation.z = Math.sin(t * .8 + i) * .015; });
    catTail.rotation.z = .6 + Math.sin(t * 2.2) * .35;
    floaters.forEach(f => {
      f.position.y = -1.05 + waveH(f.position.x, f.position.z, waterTime) + .03;
      f.rotation.x = Math.sin(t * 1.1 + f.userData.ph) * .05; f.rotation.z = Math.cos(t * .9 + f.userData.ph) * .05;
    });
  }
  for (let k = tweens.length - 1; k >= 0; k--) {
    const tw = tweens[k]; tw.t += dt; const p = Math.min(1, tw.t / tw.dur);
    tw.update(p); if (p >= 1) { tweens.splice(k, 1); tw.done && tw.done(); }
  }
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k], u = p.userData; u.life -= dt;
    u.v.y -= u.grav * dt; p.position.addScaledVector(u.v, dt);
    if (p.position.y < .2 && u.v.y < 0) { p.position.y = .2; u.v.multiplyScalar(.3); }
    p.material.opacity = Math.max(0, u.life / u.max);
    if (u.life <= 0) { scene.remove(p); parts.splice(k, 1); }
  }
  updateBugs(dt, t); updateCritters(dt, t); updateRefill(dt); keyCamera(dt); placeCamera(dt);
  const sheet = inspecting !== null ? $('#inspect') : null;
  const lift = sheet && !sheet.hidden ? Math.min(sheet.offsetHeight * .55, innerHeight * .3) : 0;
  viewLift += (lift - viewLift) * Math.min(1, dt * 8);
  if (viewLift > .5) camera.setViewOffset(innerWidth, innerHeight, 0, viewLift, innerWidth, innerHeight);
  else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  // an all-day hailstorm: steady hail over the field and thunder now and then
  stormOn = S.stormDay === S.day;
  if (stormOn && !sleeping) {
    if (Math.random() < dt * 7 * fxAmount()) {
      const at = new THREE.Vector3(FIELD.x + (Math.random() - .5) * 8, S.upgrades.nets ? 2.8 : 6, FIELD.z + (Math.random() - .5) * 8);
      burst(at, '#ffffff', 5, { up: -3, spread: .6, grav: 14, size: .05, life: S.upgrades.nets ? .12 : .8 });
    }
    if (Math.random() < dt / 9) strike(S.upgrades.nets ? upModels.nets.userData.rod.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .8, 0))
      : new THREE.Vector3((Math.random() - .5) * 18, 0, (Math.random() - .5) * 18));
  }
  // frost twinkles on frozen beds
  if (Math.random() < dt * 3 * fxAmount()) {
    const fr = plotViews.filter(v => v.frozen);
    if (fr.length) { const v = fr[Math.floor(Math.random() * fr.length)]; burst(v.g.position.clone().add(new THREE.Vector3((Math.random() - .5) * 1.1, .35 + Math.random() * .45, (Math.random() - .5) * 1.1)), '#ffffff', 1, { up: .2, size: .022, life: .6, grav: 0 }); }
  }
  // see-through circle around the bed being inspected
  CUT.uCut.value += ((inspecting !== null ? 1 : 0) - CUT.uCut.value) * Math.min(1, dt * 5);
  if (CUT.uCut.value > .001 && viewLock) {
    const pv = viewLock.target.clone().project(camera); renderer.getDrawingBufferSize(cutV);
    CUT.uCenter.value.set((pv.x + 1) / 2 * cutV.x, (pv.y + 1) / 2 * cutV.y);
    // size the hole to the bed as it appears right now: project its corners and plant tops, take the widest
    let reach = 0;
    for (const [dx, dy, dz] of CUT_PTS) {
      const ps = inspecting === 'terra' && S.buildings.dome ? 1.7 : 1;
      cutP.set(viewLock.target.x + dx * ps, viewLock.target.y + dy * ps, viewLock.target.z + dz * ps).project(camera);
      if (cutP.z < 1) reach = Math.max(reach, Math.hypot((cutP.x - pv.x) / 2 * cutV.x, (cutP.y - pv.y) / 2 * cutV.y));
    }
    CUT.uRadius.value = Math.min(Math.max(cutV.x, cutV.y) * 1.2, Math.max(Math.min(cutV.x, cutV.y) * .25, reach * 1.25));
    // depth line: anything nearer the camera than a point just in front of the subject may dissolve
    cutP.copy(camera.position).sub(viewLock.target).normalize().multiplyScalar(inspecting === 'terra' ? (S.buildings.dome ? 1.3 : .55) : 1.15).add(viewLock.target).project(camera);
    CUT.uDepth.value = cutP.z * .5 + .5;
  }
  waterTime += dt * (1 + rainMix * .8);
  const u = waterMat.uniforms;
  u.time.value = waterTime; u.fogColor.value.copy(scene.fog.color); u.fogNear.value = scene.fog.near; u.fogFar.value = scene.fog.far;
  u.dim.value = Math.max(rainMix * .7, stormMix); u.uRain.value = lookSeason === 'Winter' ? 0 : rainMix;
  u.deep.value.copy(SEA.deep).lerp(SKY_STORM, stormMix * .4);
  horizon.material.color.copy(u.deep.value).lerp(scene.fog.color, .85);
  // depth pass without the water (shadows reused), then the real frame
  water.visible = horizon.visible = false; rain.visible && (rain.userData.was = true, rain.visible = false);
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(depthTarget); renderer.render(scene, camera); renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = true;
  water.visible = horizon.visible = true; if (rain.userData.was) { rain.visible = true; rain.userData.was = false; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

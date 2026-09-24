// Clove & Hollow · Rare critters, the terrarium and the butterfly house.
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= RARE CRITTERS =================
// Sometimes a rare critter visits a bed while you inspect it. Net it before it leaves; swatting scares it off.
let insMode = 'swat', netWarned = 0;
const bedCritters = [], terraCritters = [];
function critterCtx(p) {
  const s = seasonInfo();
  return { rain: S.rain, season: s.season, warm: s.season === 'Spring' || s.season === 'Summer', healthy: !p.pest && p.sick === 0,
    afterStorm: !!S.lastStorm && S.day - S.lastStorm <= 1, ready: isReady(p), v: p.v };
}
// painted wing textures: the canvas top points forward, the root is on the left edge
const critterWingCache = {};
function critterWing(id, hind) {
  const key = id + (hind ? 'h' : 'f');
  if (critterWingCache[key]) return critterWingCache[key];
  const C = CRITTERS[id];
  const tex = wingTex((x, w, h) => {
    x.lineJoin = 'round';
    const path = () => {
      x.beginPath();
      if (id === 'dragonfly') { x.moveTo(2, h * .5); x.bezierCurveTo(w * .3, h * .3, w * .9, h * .32, w - 4, h * .45); x.bezierCurveTo(w * .9, h * .62, w * .3, h * .66, 2, h * .5); }
      else if (!hind) { x.moveTo(4, h * .62); x.bezierCurveTo(w * .15, h * .12, w * .7, h * .02, w - 6, h * .12); x.bezierCurveTo(w - 2, h * .45, w * .65, h * .78, 4, h * .7); }
      else {
        x.moveTo(4, h * .3); x.bezierCurveTo(w * .4, h * .15, w * .88, h * .3, w * .82, h * .6);
        if (id === 'swallowtail' || id === 'luna') { x.quadraticCurveTo(w * .78, h * .8, w * .74, h * .98); x.quadraticCurveTo(w * .6, h * .82, w * .56, h * .72); }
        x.bezierCurveTo(w * .4, h * .9, w * .15, h * .6, 4, h * .45);
      }
      x.closePath();
    };
    path(); x.save(); x.clip();
    if (id === 'dragonfly') {
      x.fillStyle = 'rgba(220,242,250,.5)'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(40,90,110,.55)'; x.lineWidth = 1.2;
      for (let i = 6; i < w; i += 9) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 4, h); x.stroke(); }
      x.beginPath(); x.moveTo(0, h * .45); x.lineTo(w, h * .44); x.stroke();
      x.fillStyle = 'rgba(40,80,100,.7)'; x.fillRect(w * .78, h * .36, 7, 6);
    } else {
      const g = x.createLinearGradient(0, 0, w, h);
      const base = id === 'firefly' ? ['#4a3f35', '#6b5a48'] : id === 'luna' ? ['#d6f0c4', '#a9d98f'] : id === 'swallowtail' ? ['#ffe27a', '#f2c23a'] : ['#ffffff', '#efe9dc'];
      g.addColorStop(0, base[0]); g.addColorStop(1, base[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = C.col2;
      if (id === 'cabbage' && !hind) { x.beginPath(); x.arc(w, 0, w * .32, 0, 7); x.fill(); x.beginPath(); x.arc(w * .6, h * .42, 7, 0, 7); x.fill(); }
      if (id === 'cabbage' && hind) { x.fillStyle = 'rgba(240,215,120,.35)'; x.fillRect(0, 0, w, h); }
      if (id === 'swallowtail') {
        x.fillStyle = '#2b2522';
        for (let i = 0; i < 4; i++) { x.save(); x.translate(w * (.2 + i * .2), 0); x.rotate(.25); x.fillRect(0, 0, 9, h); x.restore(); }
        x.fillRect(0, hind ? h * .55 : 0, w, 14);
        if (hind) { x.fillStyle = '#5b8fd6'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(w * (.3 + i * .14), h * .63, 5, 0, 7); x.fill(); } x.fillStyle = '#e8743a'; x.beginPath(); x.arc(w * .68, h * .74, 7, 0, 7); x.fill(); }
      }
      if (id === 'luna') {
        x.strokeStyle = '#8e5b9c'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, hind ? h * .3 : h * .62); x.bezierCurveTo(w * .2, h * .1, w * .6, h * .02, w, h * .1); x.stroke();
        x.fillStyle = '#f2d36b'; x.beginPath(); x.arc(w * .55, h * (hind ? .5 : .4), 12, 0, 7); x.fill();
        x.fillStyle = '#6b4a5e'; x.beginPath(); x.arc(w * .55, h * (hind ? .5 : .4), 6, 0, 7); x.fill();
      }
      if (id === 'firefly') { x.fillStyle = '#e8c25a'; x.fillRect(0, h * .6, w, 10); }
      x.strokeStyle = 'rgba(46,36,32,.35)'; x.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(2, h * .5); x.quadraticCurveTo(w * .5, h * (.2 + i * .15), w, h * (.1 + i * .22)); x.stroke(); }
    }
    x.restore(); path(); x.strokeStyle = '#2e2420'; x.lineWidth = 4; x.stroke();
  });
  return (critterWingCache[key] = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: .05 }));
}
const haloTex = wingTex((x, w, h) => {
  const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,240,150,1)'); g.addColorStop(.35, 'rgba(255,220,90,.5)'); g.addColorStop(1, 'rgba(255,200,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}, 64, 64);
function wingPair(g, d, id, size, z, hind, w, h) {
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * .012, .012, z);
    const geo = new THREE.PlaneGeometry(w * size, h * size); geo.translate(w * size / 2, 0, 0);
    const m = new THREE.Mesh(geo, critterWing(id, hind)); m.rotation.x = Math.PI / 2; m.rotation.z = hind ? .15 : -.12;
    if (s < 0) m.scale.x = -1;
    piv.add(m); piv.userData = { s, hind }; g.add(piv); d.wings.push(piv);
  }
}
function beetleShell(parent, d, r, col, o) {
  const halves = [];
  for (const [s, phi] of [[1, Math.PI / 2], [-1, -Math.PI / 2]]) {
    const piv = new THREE.Group(); piv.position.set(0, .004, 0);
    const geo = new THREE.SphereGeometry(r, 12, 8, phi, Math.PI, 0, Math.PI / 2);
    const half = new THREE.Mesh(geo, o || toon(col)); half.scale.set(1, .85, 1.25); half.castShadow = true;
    const ol = new THREE.Mesh(geo, inkMat); ol.scale.setScalar(1.08); half.add(ol);
    piv.add(half); piv.userData.s = s; parent.add(piv); halves.push(piv);
  }
  d.shell = halves; return halves;
}
function makeCritter(id) {
  const C = CRITTERS[id], g = new THREE.Group(), body = new THREE.Group();
  const d = { id, wings: [], ph: Math.random() * 6, body, open: 0 };
  g.add(body);
  if (id === 'dragonfly') {
    const head = new THREE.Group(); head.position.z = .075; body.add(head);
    for (const s of [-1, 1]) { const e = tm(S3(.024), C.col, s * .018, .008, 0); head.add(e); e.add(tm(S3(.007, 5, 4), '#ffffff', .006, .012, .014, 0)); }
    body.add(tm(S3(.026), C.col, 0, 0, .035));
    for (let k = 0; k < 8; k++) {
      const seg = tm(new THREE.CylinderGeometry(.011 - k * .0006, .011 - k * .0007, .03, 6).rotateX(Math.PI / 2), k % 2 ? '#1e5f6b' : C.col, 0, 0, .005 - k * .03, 1.12);
      body.add(seg);
    }
    wingPair(body, d, id, 1, .045, false, .24, .07); wingPair(body, d, id, 1, .02, true, .22, .07);
  } else if (C.kind === 'fly') {
    const big = id === 'luna' ? 1.3 : 1, bodyCol = id === 'luna' ? '#f3efe2' : id === 'cabbage' ? '#e3ddcd' : '#3d3a33';
    const thorax = tm(S3(.02 * big), id === 'firefly' ? '#e0823a' : bodyCol); thorax.scale.set(1, 1, 1.3); body.add(thorax);
    const abd = tm(S3(.016 * big), bodyCol, 0, -.003, -.045 * big); abd.scale.set(1, 1, 2.3); body.add(abd);
    const head = tm(S3(.016 * big), id === 'firefly' ? '#2e2420' : bodyCol, 0, .004, .032 * big); body.add(head);
    addEyes(head, d, .009 * big, .004, .01 * big, .007 * big);
    addAntennae(head, d, (id === 'luna' ? .05 : .07) * big, id === 'luna' ? '#c9a36b' : '#2e2420', .01, .005, id === 'luna' ? 0 : .007);
    if (id === 'luna') for (let k = 0; k < 6; k++) body.add(tm(S3(.009, 5, 4), '#fbf8ef', Math.cos(k) * .018, .012, Math.sin(k) * .02, 0));
    if (id === 'firefly') {
      const gm = new THREE.MeshBasicMaterial({ color: C.col2 }); d.glow = gm;
      const lamp = new THREE.Mesh(S3(.02), gm); lamp.position.set(0, -.005, -.075); lamp.scale.set(1, .9, 1.3); body.add(lamp);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(.2); halo.position.copy(lamp.position); body.add(halo); d.halo = halo;
      wingPair(body, d, id, 1, .005, false, .08, .07);
    } else { wingPair(body, d, id, big, .012, false, .15, .14); wingPair(body, d, id, big, -.012, true, .13, .14); }
  } else if (id === 'snail') {
    const skin = '#d9c39a';
    const foot = tm(S3(.05, 12, 8), skin, 0, .012, 0, 1.1); foot.scale.set(.7, .45, 2.2); body.add(foot);
    const head = tm(S3(.03), skin, 0, .03, .09); body.add(head);
    d.stalks = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * .012, .045, .1); piv.rotation.set(-.35, 0, s * -.3);
      piv.add(new THREE.Mesh(new THREE.CylinderGeometry(.004, .006, .06, 5).translate(0, .03, 0), toon(skin)));
      const eye = new THREE.Mesh(S3(.011), whiteMat); eye.position.y = .064; eye.add(new THREE.Mesh(S3(.013), inkMat));
      const pu = new THREE.Mesh(S3(.006, 6, 5), pupilMat); pu.position.set(0, .002, .008); eye.add(pu); piv.add(eye);
      body.add(piv); d.stalks.push(piv);
    }
    const shell = new THREE.Group(); shell.position.set(0, .075, -.02); body.add(shell); d.shellG = shell;
    const ball = tm(S3(.06, 14, 10), C.col); ball.scale.set(.75, 1, 1); shell.add(ball);
    class Spiral extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const a = t * Math.PI * 4.4, r = .055 * (1 - t * .9); return v.set(0, Math.sin(a) * r, Math.cos(a) * r); } }
    for (const s of [-1, 1]) { const tube = new THREE.Mesh(new THREE.TubeGeometry(new Spiral(), 60, .007, 5), toon(C.col2)); tube.position.x = s * .042; shell.add(tube); }
  } else {
    // beetles: ladybug, stag beetle, golden garlic beetle
    const gold = id === 'golden', stag = id === 'stag';
    const r = stag ? .05 : gold ? .052 : .045;
    const shellMat = gold ? new THREE.MeshStandardMaterial({ color: C.col, metalness: .85, roughness: .25, emissive: '#7a5410', emissiveIntensity: .45 }) : null;
    body.position.y = r * .55;
    const halves = beetleShell(body, d, r, C.col, shellMat);
    if (id === 'ladybug') {
      const spots = [[.6, .9], [1.05, .55], [1.0, 1.6], [.7, 2.3], [1.2, 2.6]];   // [down from top, around from the front]
      halves.forEach(h => spots.forEach(([th, a]) => {
        const p = new THREE.Vector3().setFromSphericalCoords(r * 1.02, th, h.userData.s > 0 ? a : -a);
        const sp = new THREE.Mesh(S3(.009, 6, 4), pupilMat); sp.position.set(p.x, p.y * .85, p.z * 1.25); sp.scale.set(1, .5, 1); h.children[0].parent.add(sp);
      }));
    }
    if (gold) d.sparkT = 1;
    const hidden = new THREE.Group(); hidden.visible = false; body.add(hidden); d.hiddenWings = hidden;
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.1, .05).translate(.05, 0, 0), flyWingMat); w.rotation.x = -Math.PI / 2; w.position.set(0, .03, -.01); if (s < 0) w.scale.x = -1; w.userData.s = s; hidden.add(w); }
    const pron = tm(S3(r * .6), gold ? '#8a6220' : stag ? '#3a2219' : '#1f1a17', 0, .01, r * 1.05); pron.scale.set(1.2, .7, .8); body.add(pron);
    const head = tm(S3(r * .42), gold ? '#6b4a10' : '#1f1a17', 0, .008, r * 1.5); body.add(head);
    if (id === 'ladybug') for (const s of [-1, 1]) pron.add(tm(S3(r * .18, 6, 4), '#fbf6ea', s * r * .35, .01, r * .25, 0));
    addEyes(head, d, r * .22, r * .12, r * .3, r * .14);
    addAntennae(head, d, r * .9, '#2e2420', r * .2, r * .2, r * .08);
    if (stag) {
      d.jaws = [];
      for (const s of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(s * r * .22, 0, r * 1.75);
        const jaw = new THREE.Mesh(new THREE.TorusGeometry(.035, .007, 5, 10, Math.PI * .7), toon(C.col2)); jaw.rotation.set(Math.PI / 2, 0, s > 0 ? -.4 : Math.PI - 1.8);
        const jol = new THREE.Mesh(jaw.geometry, inkMat); jol.scale.setScalar(1.15); jaw.add(jol);
        piv.add(jaw); piv.userData.s = s; body.add(piv); d.jaws.push(piv);
      }
    }
    addLegs(body, d, 3, r * .9, '#2e2420', r * 1.1, 0, .005);
  }
  const hit = new THREE.Mesh(hitGeo, hitMat); hit.scale.setScalar(1.4); g.add(hit);
  g.userData = d;
  return g;
}
const lerpAngle = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };
// one animation for critters on beds and in the terrarium; `box` limits where they roam
function animCritter(c, t, dt, box) {
  const d = c.userData, C = CRITTERS[d.id];
  if (d.leaving) return;
  animFace(d, t, dt);
  if (C.kind === 'fly') {
    const dragon = d.id === 'dragonfly';
    if (!d.tgt || c.position.distanceTo(d.tgt) < .04) {
      d.tgt = new THREE.Vector3((Math.random() * 2 - 1) * box.x, box.y + (Math.random() * 2 - 1) * box.h, (Math.random() * 2 - 1) * box.z);
      if (dragon) d.hold = .8 + Math.random() * 1.4;
    }
    d.hold = (d.hold || 0) - dt;
    const pace = box.pace || 1, spd = (dragon ? (d.hold > 0 ? 0 : 1.6) : d.id === 'luna' ? .22 : .32) * pace;
    const dir = d.tgt.clone().sub(c.position), dist = dir.length();
    if (spd > 0 && dist > .001) c.position.addScaledVector(dir.normalize(), Math.min(dist, spd * dt));
    c.position.y += Math.sin(t * (dragon ? 6 : 9) * pace + d.ph) * (dragon ? .0015 : .004) * pace;
    if (dist > .001) d.yaw = lerpAngle(d.yaw ?? 0, Math.atan2(dir.x, dir.z), dt * 3);
    c.rotation.set(dragon ? 0 : -.15, d.yaw || 0, Math.sin(t * 1.3 + d.ph) * .12);
    // flap in bursts, then glide with wings raised
    let ang;
    if (dragon) ang = .08 + Math.sin(t * 75) * .22;
    else if (d.id === 'firefly') ang = .4 + Math.sin(t * 38) * .5;
    else { const cyc = (t * .9 * pace + d.ph) % 3.2; ang = cyc < (pace < 1 ? 1.4 : 2.2) ? .25 + Math.sin(t * (d.id === 'luna' ? 9 : 14) * (pace < 1 ? .6 : 1) + d.ph) * .95 : .75; }
    d.wings.forEach(w => { w.rotation.z = w.userData.s * (w.userData.hind ? ang * .9 : ang); });
    if (d.glow) { const k = .6 + .4 * Math.max(0, Math.sin(t * 2.2 + d.ph)); d.glow.color.setRGB(1, .85 + k * .1, .25 + k * .45); d.halo.scale.setScalar(.12 + k * .16); d.halo.material.opacity = k; }
  } else {
    d.h = d.h ?? Math.random() * 6.28;
    d.walkT = (d.walkT ?? 0) - dt;
    if (d.walkT <= 0) { d.walking = !d.walking; d.walkT = d.walking ? 1.5 + Math.random() * 2.5 : .8 + Math.random() * 1.6; if (d.walking) d.h += (Math.random() - .5) * 2.2; }
    const snail = d.id === 'snail';
    const spd = snail ? .045 : .13;
    if (d.walking || snail) {
      const k = snail ? (Math.sin(t * 2 + d.ph) + 1) / 2 : 1;
      c.position.x += Math.sin(d.h) * spd * k * dt; c.position.z += Math.cos(d.h) * spd * k * dt;
      if (snail) d.body.scale.set(1, 1 - k * .06, 1 + k * .12);
    }
    if (Math.abs(c.position.x) > box.x || Math.abs(c.position.z) > box.z) {
      d.h += Math.PI * (.6 + Math.random() * .6);
      c.position.x = Math.max(-box.x, Math.min(box.x, c.position.x)); c.position.z = Math.max(-box.z, Math.min(box.z, c.position.z));
    }
    c.position.y = box.floor; c.rotation.y = lerpAngle(c.rotation.y, d.h, dt * 5);
    animLegs(d, t, d.walking ? 22 : 0, d.walking ? .5 : 0);
    if (d.stalks) d.stalks.forEach((s, k) => { s.rotation.x = -.35 + Math.sin(t * 1.5 + k * 1.7) * .22; });
    // idle tricks: ladybugs and golden beetles pop their shell and buzz; stag beetles snap their jaws
    if (d.shell && !d.walking && d.id !== 'stag') d.open = Math.min(1, d.open + dt * 3); else d.open = Math.max(0, d.open - dt * 4);
    if (d.shell) d.shell.forEach(h => { h.rotation.z = h.userData.s * d.open * .7; h.rotation.x = -d.open * .25; });
    if (d.hiddenWings) { d.hiddenWings.visible = d.open > .5; d.hiddenWings.children.forEach(w => { w.rotation.z = w.userData.s * Math.sin(t * 60) * .5; }); }
    if (d.jaws) d.jaws.forEach(j => { j.rotation.y = j.userData.s * (d.walking ? .1 : .1 + Math.abs(Math.sin(t * 4)) * .35); });
    if (d.sparkT !== undefined) {
      d.sparkT -= dt;
      if (d.sparkT < 0) { d.sparkT = .5 + Math.random() * .8; burst(c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .06, 0)), '#fff1b0', 2, { up: .6, spread: .2, size: .012, life: .6, grav: 0 }); }
    }
  }
}
// stored critters doze: wings folded, eyes shut, slow breathing, the odd drifting "z"
const zTex = wingTex((x, w, h) => { x.fillStyle = '#fbf6ea'; x.strokeStyle = '#3d302a'; x.lineWidth = 6; x.font = '700 44px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('z', w / 2, h / 2); x.fillText('z', w / 2, h / 2); }, 64, 64);
function sleepCritter(c, t, dt) {
  const d = c.userData;
  if (!d.asleep) {
    d.asleep = true;
    c.position.set(0, JAR_BOX.floor, 0); c.rotation.set(0, d.ph, 0);
    d.wings.forEach(w => { w.rotation.z = w.userData.s * 1.3; });
    (d.legs || []).forEach(l => { l.rotation.x = 0; });
    if (d.eyes) d.eyes.scale.y = .12;
    if (d.shell) d.shell.forEach(h => { h.rotation.set(0, 0, 0); });
    if (d.hiddenWings) d.hiddenWings.visible = false;
    d.zT = Math.random() * 3;
  }
  d.body.scale.set(1 + Math.sin(t * 1.4 + d.ph) * .03, 1 + Math.sin(t * 1.4 + d.ph) * .05, 1);
  if (d.glow) { const k = .3 + .15 * Math.sin(t * .8 + d.ph); d.glow.color.setRGB(1, .8, .3 + k * .3); d.halo.material.opacity = k; d.halo.scale.setScalar(.1); }
  d.zT -= dt;
  if (d.zT < 0) {
    d.zT = 2.6 + Math.random() * 2.4;
    const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false }));
    z.position.copy(c.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(.03, .06, 0)); z.scale.setScalar(.035); scene.add(z);
    const y0 = z.position.y, x0 = z.position.x;
    tween(1.8, k => { z.position.y = y0 + k * .16; z.position.x = x0 + Math.sin(k * 6) * .015; z.scale.setScalar(.035 + k * .03); z.material.opacity = 1 - k; }, () => scene.remove(z));
  }
}
const BED_BOX = { x: .6, z: .6, y: .95, h: .2, floor: .25 };
const TERRA_BOX = { x: .5, z: .2, y: .48, h: .14, floor: .13, pace: .35 };      // indoors they drift slowly
function updateCritters(dt, t) {
  for (let k = bedCritters.length - 1; k >= 0; k--) {
    const c = bedCritters[k], d = c.userData;
    animCritter(c, t, dt, BED_BOX);
    d.life -= dt;
    if (d.life <= 0 && !d.leaving) critterLeaves(c, `The ${CRITTERS[d.id].name} wandered off.`);
  }
  terraCritters.forEach(c => animCritter(c, t, dt, TERRA_BOX));
  jarCritters.forEach(c => sleepCritter(c, t, dt));
  if (terra.userData.vane) terra.userData.vane.rotation.y = Math.sin(t * .4) * 1.2;
  terraSway.forEach((s, k) => { s.rotation.z = Math.sin(t * 1.2 + k * 1.7) * .06; s.rotation.x = Math.cos(t * .9 + k) * .04; });
  motes.forEach((m, k) => {
    m.position.y += dt * .03; m.position.x += Math.sin(t * .6 + k) * dt * .02;
    if (m.position.y > .7) m.position.y = .15;
    m.material.opacity = .35 + Math.sin(t * 2 + k * 1.3) * .3;
  });
}

function critterLeaves(c, msg) {
  const d = c.userData; d.leaving = true;
  const i = bedCritters.indexOf(c); if (i >= 0) bedCritters.splice(i, 1);
  const from = c.position.clone(), fly = CRITTERS[d.id].kind === 'fly';
  tween(1, k => { if (fly) c.position.set(from.x + k * 2, from.y + k * 3, from.z - k * 1.5); c.scale.setScalar(Math.max(.01, 1 - k)); }, () => c.parent && c.parent.remove(c));
  if (msg && inspecting !== null) toast(msg);
}
function rollCritter(i) {
  const p = S.plots[i];
  if (p.gh || p.stage < 0 || p.dead || p.critterDay === S.day) return;
  p.critterDay = S.day;
  if (Math.random() > .25) return;
  const ctx = critterCtx(p);
  const pool = Object.entries(CRITTERS).filter(([id, C]) => C.ok(ctx) && (id !== 'golden' || Math.random() < .5));
  if (!pool.length) return;
  let r = Math.random() * pool.reduce((a, [, C]) => a + C.w, 0), id = pool[0][0];
  for (const [k, C] of pool) { if ((r -= C.w) <= 0) { id = k; break; } }
  setTimeout(() => {
    if (inspecting !== i) return;
    const c = makeCritter(id); c.userData.life = 9; plotViews[i].g.add(c); bedCritters.push(c);
    c.position.set(0, BED_BOX.floor, 0);
    burst(c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .3, 0)), '#fff2a8', 10, { up: 1, size: .03, life: .8 });
    tone(880, .15, 'sine', .06); tone(1175, .25, 'sine', .06, null, .12);
    toast(`A ${CRITTERS[id].name}! ${insMode === 'net' ? 'Catch it with the net!' : 'Switch to the net to catch it.'}`);
  }, 1200 + Math.random() * 1500);
}
function critterAt(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const list = inspecting === 'terra' ? terraCritters : bedCritters;
  const hits = raycaster.intersectObjects(list.filter(c => !c.userData.leaving), true);
  let o = hits[0] && hits[0].object;
  while (o && !o.userData.id) o = o.parent;
  return o || null;
}
function onCritterTap(c) {
  const d = c.userData, C = CRITTERS[d.id], wp = c.getWorldPosition(new THREE.Vector3());
  if (inspecting === 'terra') { toast(`${C.name} · ${RARITY[C.rarity]}`); tween(.4, k => { c.position.y += Math.sin(k * Math.PI) * .01; }); tone(700, .1, 'triangle', .05); return; }
  if (!insMode) { toast(`Pick Net critters to catch the ${C.name}.`); return; }
  if (insMode !== 'net') { sfx.nope(); critterLeaves(c); toast(`Oops! You scared the ${C.name} away. Use the net for critters.`); return; }
  // swoosh of the net, then off to the terrarium
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.16, .012, 6, 20), new THREE.MeshBasicMaterial({ color: '#fbf6ea', transparent: true }));
  ring.position.copy(wp); ring.lookAt(camera.position); scene.add(ring);
  tween(.45, k => { ring.scale.setScalar(1.6 - k); ring.material.opacity = 1 - k * .6; }, () => scene.remove(ring));
  d.leaving = true; bedCritters.splice(bedCritters.indexOf(c), 1);
  tween(.45, k => c.scale.setScalar(Math.max(.01, 1 - k)), () => c.parent && c.parent.remove(c));
  burst(wp, '#fff2a8', 14, { up: 1.4, size: .035, life: .9 });
  const first = !S.bugbook[d.id];
  S.bugbook[d.id] = (S.bugbook[d.id] || 0) + 1; gainXP(10 + C.rarity * 5);
  const toTerra = shownTotal() < terraCap();
  if (toTerra) S.display[d.id] = shown(d.id) + 1;
  save(); buildTerrarium();
  const home = toTerra ? 'It\u2019s living in the terrarium now.' : 'The terrarium is full, so it\u2019s resting in a storage jar.';
  sfx.morning();
  alertCard(() => critterSVG(d.id, true, ''), first ? `New critter: ${C.name}!` : `Caught another ${C.name}`,
    `${RARITY[C.rarity]}. ${first && C.perk ? 'Bonus: ' + C.perk + ' ' : ''}${home}`, 3800);
}

// ----- terrarium by the barn: a little glass greenhouse on a potting table -----
const terra = new THREE.Group(), terraInside = new THREE.Group(), terraSway = [], motes = [];
const jarShelf = new THREE.Group(), jarCritters = [];
(function buildTerraModel() {
  const wood = '#b08a5e', woodDk = '#7a5a3e';
  // potting table
  terra.add(box(1.75, .09, 1.05, wood, 0, .8, 0));
  terra.add(box(1.62, .1, .92, woodDk, 0, .71, 0));
  for (const [x, z] of [[-.75, -.42], [.75, -.42], [-.75, .42], [.75, .42]]) {
    terra.add(mesh(new THREE.CylinderGeometry(.045, .035, .7, 8), mat(woodDk), x, .35, z));
    terra.add(mesh(new THREE.SphereGeometry(.05, 8, 6), mat(woodDk), x, .03, z));
  }
  terra.add(box(1.5, .04, .8, wood, 0, .2, 0));                 // lower shelf with a watering can and pots
  terra.add(mesh(new THREE.CylinderGeometry(.09, .09, .14, 10), mat('#8fbfc6'), .6, .29, -.15));
  terra.add(jarShelf);
  // everything built so far is the potting table; it and the case give way to the butterfly house when upgraded
  const tableG = new THREE.Group(); while (terra.children.length) tableG.add(terra.children[0]); terra.add(tableG); terra.userData.tableG = tableG;
  // the case
  const caseG = new THREE.Group(); terra.add(caseG); terra.userData.caseG = caseG;
  const W = 1.36, H = .78, D = .7, Y = .85;
  caseG.add(box(W + .1, .08, D + .1, woodDk, 0, Y + .04, 0));
  const glassMat = new THREE.MeshStandardMaterial({ color: '#e4f6f5', transparent: true, opacity: .13, roughness: .05, metalness: .3, depthWrite: false, side: THREE.DoubleSide });
  const pane = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat); m.position.set(x, y, z); m.rotation.y = ry; caseG.add(m); return m; };
  const front = pane(W, H, 0, Y + .08 + H / 2, D / 2, 0); pane(W, H, 0, Y + .08 + H / 2, -D / 2, 0);
  pane(D, H, W / 2, Y + .08 + H / 2, 0, Math.PI / 2); pane(D, H, -W / 2, Y + .08 + H / 2, 0, Math.PI / 2);
  // glints on the glass
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .4, depthWrite: false });
  for (const [x, w] of [[-.35, .05], [-.25, .02], [.4, .04]]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, H * .8), glint); g.position.set(x, 0, .002); g.rotation.z = .5; front.add(g); }
  // gabled glass roof
  const top = Y + .08 + H;
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(W, D * .6), glassMat); r.position.set(0, top + .1, s * D * .24); r.rotation.x = -Math.PI / 2 + s * .55; r.renderOrder = 2; caseG.add(r);
  }
  const gable = new THREE.Shape(); gable.moveTo(-D / 2, 0); gable.lineTo(D / 2, 0); gable.lineTo(0, .2); gable.closePath();
  for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.ShapeGeometry(gable), glassMat); g.rotation.y = Math.PI / 2; g.position.set(s * W / 2, top, 0); caseG.add(g); }
  // wooden frame
  const post = (x, z) => caseG.add(box(.045, H, .045, wood, x, Y + .08 + H / 2, z));
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) post(x, z);
  post(0, D / 2); post(0, -D / 2);
  for (const z of [-D / 2, D / 2]) caseG.add(box(W + .045, .045, .045, wood, 0, top, z));
  for (const x of [-W / 2, W / 2]) caseG.add(box(.045, .045, D + .045, wood, x, top, 0));
  caseG.add(box(W + .12, .05, .05, wood, 0, top + .2, 0));
  for (const x of [-W / 2, W / 2]) for (const s of [-1, 1]) { const b = box(.04, .04, D * .62, wood, x, top + .1, s * D * .25); b.rotation.x = s * .55; caseG.add(b); }
  caseG.add(mesh(new THREE.SphereGeometry(.045, 10, 8), mat('#e8b84a'), 0, top + .26, 0));
  // the upgrade: a walk-in butterfly house, a little Victorian glasshouse with a glass dome and an arched door
  const domeG = new THREE.Group(); domeG.visible = false; terra.add(domeG); terra.userData.domeG = domeG;
  {
    const HW = 1.5, HD = 1.2, KNEE = .35, WALL = 1.5, TOP = KNEE + WALL, FR = '#eef0ea';
    const hg = new THREE.MeshStandardMaterial({ color: '#e4f6f5', transparent: true, opacity: .16, roughness: .04, metalness: .3, depthWrite: false, side: THREE.DoubleSide });
    const add = (m) => { domeG.add(m); return m; };
    add(mesh(new THREE.BoxGeometry(HW * 2 + .2, .06, HD * 2 + .2), mat('#d8d0c0'), 0, .03, 0));                      // stone floor
    for (const [w, d, x, z] of [[HW * 2, .1, 0, -HD], [.1, HD * 2, -HW, 0], [.1, HD * 2, HW, 0], [HW - .45, .1, -(HW + .45) / 2, HD], [HW - .45, .1, (HW + .45) / 2, HD]])
      add(box(w, KNEE, d, '#b5654a', x, KNEE / 2, z));                                                                   // brick knee wall
    const pane = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hg); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 2; add(m); };
    pane(HW * 2, WALL, 0, KNEE + WALL / 2, -HD, 0); pane(HD * 2, WALL, -HW, KNEE + WALL / 2, 0, Math.PI / 2); pane(HD * 2, WALL, HW, KNEE + WALL / 2, 0, Math.PI / 2);
    for (const sx of [-1, 1]) pane(HW - .45, WALL, sx * (HW + .45) / 2, KNEE + WALL / 2, HD, 0);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HD * 2), hg); roof.rotation.x = -Math.PI / 2; roof.position.y = TOP; roof.renderOrder = 2; add(roof);
    // white frame: posts, rails and mullions
    for (let k = 0; k <= 5; k++) { const x = -HW + k * HW * 2 / 5; add(box(.06, WALL, .06, FR, x, KNEE + WALL / 2, -HD)); if (Math.abs(x) > .5) add(box(.06, WALL, .06, FR, x, KNEE + WALL / 2, HD)); }
    for (let k = 0; k <= 4; k++) { const z = -HD + k * HD * 2 / 4; add(box(.06, WALL, .06, FR, -HW, KNEE + WALL / 2, z)); add(box(.06, WALL, .06, FR, HW, KNEE + WALL / 2, z)); }
    for (const y of [KNEE, KNEE + WALL * .55, TOP]) {
      add(box(HW * 2 + .06, .05, .05, FR, 0, y, -HD)); add(box(.05, .05, HD * 2 + .06, FR, -HW, y, 0)); add(box(.05, .05, HD * 2 + .06, FR, HW, y, 0));
      for (const sx of [-1, 1]) add(box(HW - .45, .05, .05, FR, sx * (HW + .45) / 2, y, HD));
    }
    // arched doorway with a little sign
    for (const sx of [-1, 1]) add(box(.08, 1.55, .08, FR, sx * .45, .78, HD));
    const arch = mesh(new THREE.TorusGeometry(.45, .04, 6, 16, Math.PI), mat(FR), 0, 1.55, HD); add(arch);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d');
    c.fillStyle = '#6b4a3d'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fbf6ea'; c.font = '700 28px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Butterfly House', 128, 34);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(.9, .22), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); sign.position.set(0, 2.2, HD + .02); add(sign);
    // glass dome on an octagonal drum, with ribs and a butterfly weathervane
    add(mesh(new THREE.CylinderGeometry(.95, .95, .22, 8, 1, true), mat(FR, { side: THREE.DoubleSide }), 0, TOP + .11, 0));
    const bell = new THREE.Mesh(new THREE.SphereGeometry(.95, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hg); bell.position.y = TOP + .22; bell.renderOrder = 2; add(bell);
    for (let k = 0; k < 6; k++) { const rib = mesh(new THREE.TorusGeometry(.95, .025, 4, 16, Math.PI), mat(FR), 0, TOP + .22, 0); rib.rotation.y = k * Math.PI / 6; add(rib); }
    add(mesh(new THREE.CylinderGeometry(.015, .015, .5, 5), mat('#5a5f66'), 0, TOP + 1.4, 0));
    const vane = new THREE.Group(); vane.position.set(0, TOP + 1.58, 0); add(vane); terra.userData.vane = vane;
    for (const sx of [-1, 1]) { const w = mesh(new THREE.CircleGeometry(.1, 10), mat('#c9a64a', { side: THREE.DoubleSide }), sx * .09, 0, 0); w.scale.set(1, 1.3, 1); vane.add(w); }
    // potting bench along the back wall for the storage jars
    const bench = new THREE.Group(); bench.position.set(0, .33, -HD + .32); add(bench); terra.userData.bench = bench;
    add(box(2.3, .06, .4, '#9c7650', 0, .55, -HD + .32));
    for (const sx of [-1.05, 1.05]) add(box(.06, .52, .36, '#7a5a3e', sx, .27, -HD + .32));
    // hanging baskets
    for (const sx of [-1, 1]) {
      add(mesh(new THREE.CylinderGeometry(.006, .006, .4, 3), mat('#5a5f66'), sx * .95, TOP - .2, .3));
      add(mesh(new THREE.SphereGeometry(.14, 8, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#b08a5e'), sx * .95, TOP - .42, .3));
      add(mesh(new THREE.IcosahedronGeometry(.16, 0), mat('#6fae55'), sx * .95, TOP - .38, .3));
    }
  }
  // name plaque on the table
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#e9d6b0'; c.fillRect(0, 0, 256, 64); c.strokeStyle = '#7a5a3e'; c.lineWidth = 6; c.strokeRect(3, 3, 250, 58);
  c.fillStyle = '#5a3f2c'; c.font = '600 30px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Critter Garden', 128, 34);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(.5, .125), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
  plaque.position.set(0, .71, .465); tableG.add(plaque);

  // ----- inside: layered pebbles, soil and moss, with a tiny garden -----
  terraInside.position.y = Y + .08; terra.add(terraInside);
  terraInside.add(box(W - .02, .04, D - .02, '#a39c90', 0, .02, 0));
  terraInside.add(box(W - .02, .06, D - .02, '#5e4030', 0, .07, 0));
  for (let k = 0; k < 14; k++) terraInside.add(mesh(new THREE.DodecahedronGeometry(.018 + hash(k + 60) * .012, 0), mat(k % 2 ? '#c9c1b2' : '#8f877b'), (hash(k + 61) - .5) * (W - .08), .025, D / 2 - .03));
  const mossCols = ['#6f9e58', '#7fae62', '#5f8f4a', '#8dbb6a'];
  for (let k = 0; k < 11; k++) {
    const m = tm(new THREE.IcosahedronGeometry(.1 + hash(k + 70) * .06, 1), mossCols[k % 4], (hash(k + 71) - .5) * (W - .2), .1, (hash(k + 72) - .5) * (D - .2), 1.05);
    m.scale.y = .35; terraInside.add(m);
  }
  // little pond with a pebble rim
  const pond = new THREE.Mesh(new THREE.CircleGeometry(.12, 20), new THREE.MeshBasicMaterial({ color: '#8ecbcb' })); pond.rotation.x = -Math.PI / 2; pond.position.set(.36, .135, .08); terraInside.add(pond);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; terraInside.add(tm(new THREE.DodecahedronGeometry(.025, 0), '#b8b0a2', .36 + Math.cos(a) * .13, .135, .08 + Math.sin(a) * .13, 1.1)); }
  // mossy log with mushrooms
  const log = tm(new THREE.CylinderGeometry(.055, .06, .42, 10), '#8a6444', -.25, .17, -.12); log.rotation.z = Math.PI / 2; log.rotation.y = .35; terraInside.add(log);
  const mush = (x, z, s, cap) => {
    const g = new THREE.Group(); g.position.set(x, .12, z); g.scale.setScalar(s);
    g.add(tm(new THREE.CylinderGeometry(.018, .024, .08, 8), '#f2ead8', 0, .04, 0));
    const cp = tm(new THREE.SphereGeometry(.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap, 0, .075, 0); g.add(cp);
    if (cap === '#d8453a') for (let k = 0; k < 5; k++) { const a = k * 1.3; const dot = new THREE.Mesh(S3(.008, 5, 4), whiteMat); dot.position.set(Math.cos(a) * .03, .033, Math.sin(a) * .03); cp.add(dot); }
    terraInside.add(g); terraSway.push(g);
  };
  mush(-.42, .12, 1.1, '#d8453a'); mush(-.34, .18, .7, '#d8453a'); mush(-.05, -.2, .8, '#b98a5a'); mush(.12, .2, .6, '#d8453a');
  // ferns
  const frondTex = wingTex((x, w, h) => {
    x.strokeStyle = '#4f7f3c'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, 4); x.stroke();
    x.fillStyle = '#6fa854';
    for (let y = h - 14; y > 8; y -= 11) { const s = (y / h) * w * .42; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(w / 2 + d * s / 2, y, s / 2, 5, d * -.4, 0, 7); x.fill(); } }
  }, 64, 256);
  const frondMat = new THREE.MeshBasicMaterial({ map: frondTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide });
  const fern = new THREE.Group(); fern.position.set(.5, .11, -.18); terraInside.add(fern); terraSway.push(fern);
  for (let k = 0; k < 7; k++) {
    const piv = new THREE.Group(); piv.rotation.y = k / 7 * 6.28; fern.add(piv);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.1, .36).translate(0, .18, 0), frondMat); f.rotation.x = -.55 - hash(k) * .3; piv.add(f);
  }
  // flowers and grass tufts
  for (const [x, z, col] of [[-.55, -.2, '#f4b6c8'], [.05, .12, '#f2cf6b'], [.22, -.22, '#c9a8dc'], [-.1, .25, '#fbf6ea']]) {
    const fl = new THREE.Group(); fl.position.set(x, .12, z); terraInside.add(fl); terraSway.push(fl);
    fl.add(mesh(new THREE.CylinderGeometry(.005, .006, .2, 4).translate(0, .1, 0), mat('#5f8a48')));
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; fl.add(tm(S3(.022, 6, 5), col, Math.cos(a) * .025, .2, Math.sin(a) * .025, 0)); }
    fl.add(tm(S3(.016, 6, 5), '#f2cf6b', 0, .205, 0, 0));
  }
  for (let k = 0; k < 8; k++) {
    const t = new THREE.Group(); t.position.set((hash(k + 90) - .5) * (W - .2), .12, (hash(k + 91) - .5) * (D - .2)); terraInside.add(t); terraSway.push(t);
    for (let j = 0; j < 4; j++) { const b = mesh(new THREE.ConeGeometry(.012, .1 + hash(k * 4 + j) * .06, 4), mat('#6fae55'), (j - 1.5) * .015, .06, 0); b.rotation.z = (j - 1.5) * .25; t.add(b); }
  }
  // drifting sparkle motes
  const moteMat = () => new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 });
  for (let k = 0; k < 12; k++) {
    const m = new THREE.Sprite(moteMat()); m.scale.setScalar(.035); m.position.set((hash(k + 120) - .5) * (W - .2), .15 + hash(k + 121) * .5, (hash(k + 122) - .5) * (D - .2));
    terraInside.add(m); motes.push(m);
  }
})();
terra.position.set(3.0, 0, -6.1); terra.rotation.y = -.5;
terra.userData.kind = 'terrarium'; scene.add(terra); clickables.push(terra);
// the terrarium itself must never dissolve in its own close-up: give its parts solid (non-see-through) copies
// of their materials.
const solidCache = new Map();
function solid(obj) {
  obj.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.__cut) return;
    if (!solidCache.has(o.material)) solidCache.set(o.material, o.material.clone());
    o.material = solidCache.get(o.material);
  });
}
solid(terra.userData.tableG); solid(terra.userData.caseG); solid(terra.userData.domeG); solid(terraInside);   // the butterfly house too: its glass already lets you see in
const jarGlass = new THREE.MeshStandardMaterial({ color: '#e4f6f5', transparent: true, opacity: .22, roughness: .05, metalness: .2, depthWrite: false });
const JAR_BOX = { x: .012, z: .012, y: .09, h: .015, floor: .035 };
function buildTerrarium() {
  terraCritters.forEach(c => c.parent && c.parent.remove(c)); terraCritters.length = 0;
  Object.keys(CRITTERS).forEach(id => {
    for (let n = 0; n < shown(id); n++) {
      const c = makeCritter(id); c.scale.setScalar(.85 / terraInside.scale.x); c.position.set((Math.random() - .5) * .8, TERRA_BOX.y, (Math.random() - .5) * .3);
      terraInside.add(c); terraCritters.push(c);
    }
  });
  // one glass jar per stored species on the table's lower shelf, its critter pottering about inside
  while (jarShelf.children.length) jarShelf.remove(jarShelf.children[0]);
  jarCritters.length = 0;
  Object.keys(CRITTERS).filter(id => stored(id) > 0).slice(0, 7).forEach((id, k) => {
    const jar = new THREE.Group(); jar.position.set(-.62 + k * .17, .22, .12 - (k % 2) * .16);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .17, 16), jarGlass); glass.position.y = .085; jar.add(glass);
    jar.add(tm(new THREE.CylinderGeometry(.068, .068, .012, 16), '#cfe3e0', 0, .004, 0, 0));
    jar.add(tm(new THREE.CylinderGeometry(.05, .045, .04, 12), '#b08a5e', 0, .19, 0, 1.08));
    jar.add(tm(new THREE.SphereGeometry(.03, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#7fae62', 0, .01, 0, 0));
    const c = makeCritter(id); c.scale.setScalar(.55); c.position.y = JAR_BOX.y; jar.add(c); jarCritters.push(c);
    jarShelf.add(jar);
  });
  solid(terraInside); solid(jarShelf);
}
// compact card: one tab at a time, small tiles, and it can fold away to just its header
let terraTab = 'show', terraMin = false;
const tile = (id, n, act, label, off) => `<div class="keep">${critterSVG(id, true)}<span><b>${CRITTERS[id].name}</b><small>\u00d7${n}</small></span>
    <button class="btn mini" data-ins="${act}" data-id="${id}" ${off ? 'disabled' : ''} aria-label="${label} ${CRITTERS[id].name}">${label}</button></div>`;
function renderTerra() {
  const el = $('#inspect'); el.hidden = false;
  const ids = Object.keys(CRITTERS), have = ids.filter(id => S.bugbook[id]);
  const onShow = ids.filter(id => shown(id) > 0), inJars = ids.filter(id => stored(id) > 0), full = shownTotal() >= terraCap();
  const nStored = inJars.reduce((a, id) => a + stored(id), 0);
  const fold = `<button class="btn icon mini fold" data-ins="tmin" aria-label="${terraMin ? 'Show the critter list' : 'Hide the critter list'}" aria-expanded="${!terraMin}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${terraMin ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg></button>`;
  let body = '';
  if (!terraMin) {
    body = !have.length ? `<p class="how">Empty for now. Inspect beds, and when a rare critter shows up, switch to the net.</p>` : `
    <div class="ttabs" role="tablist">
      <button role="tab" data-ins="ttab" data-id="show" aria-selected="${terraTab === 'show'}">In the terrarium <b>${shownTotal()}/${terraCap()}</b></button>
      <button role="tab" data-ins="ttab" data-id="store" aria-selected="${terraTab === 'store'}">Storage jars <b>${nStored}</b></button>
      <button class="btn icon mini" data-ins="book" aria-label="See all critters in the handbook" title="Handbook">${ICON.book()}</button>
    </div>
    <div class="keepers">${terraTab === 'show'
      ? (onShow.length ? onShow.map(id => tile(id, shown(id), 'store', 'Store')).join('') : '<p class="how">Nothing on show. Move a critter in from storage.</p>')
      : (inJars.length ? inJars.map(id => tile(id, stored(id), 'show', 'Show', full)).join('') : '<p class="how">Empty. Stored critters wait in jars on the shelf below.</p>')}</div>
    ${terraTab === 'store' && full && inJars.length ? '<p class="how">The terrarium is full. Store a critter to make room.</p>' : ''}`;
  }
  el.innerHTML = `<header>${ICON.jar('i lg')}<div class="t"><b>Terrarium</b><small>${shownTotal()}/${terraCap()} on show \u00b7 ${nStored} stored \u00b7 ${have.length}/${ids.length} species${S.buildings.dome ? '' : S.level >= 4 ? ' \u00b7 butterfly house upgrade at the barn' : ''}</small></div>${fold}<button class="btn primary" data-ins="done">Done</button></header>` + body;
}
function enterTerra() {
  if (inspecting !== null) return;
  inspecting = 'terra'; savedCam = { az: cam.az, el: cam.el, r: cam.r, target: cam.target.clone() };
  ZOOM.min = 2; if (S.buildings.dome) { cam.target.copy(terra.position).setY(1); cam.r = 6; cam.el = .5; } else { cam.target.copy(terra.position).setY(1.25); cam.r = 3.6; cam.el = .42; }
  cam.az = terra.rotation.y + .15;
  viewLock = { az: cam.az, target: cam.target.clone() };
  document.body.classList.add('inspecting'); hoverPlane.visible = false; tipEl.hidden = true; sfx.tap();
  renderTerra();
}

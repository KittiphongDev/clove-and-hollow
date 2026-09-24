// Clove & Hollow · Levels, orders, buildings, the well, the calendar and admin tools.
// Plain scripts loaded in order by index.html; they share one global scope.

// ================= PROGRESSION =================
// XP from farming raises your level; levels unlock garlic, buildings and tougher, better-paying orders.
const LEVEL_PERKS = {
  2: 'Rocambole garlic', 3: 'Compost bin (build it at the barn)', 4: 'Rose Creole garlic', 5: 'Greenhouse (build it at the barn)',
  6: 'Elephant garlic', 7: 'Orders ask for more, and pay more', 8: 'Master grower: orders pay 20% extra'
};
function gainXP(n, at) {
  if (!n) return;
  S.xp += n;
  if (at) floatText(at, `+${n} XP`, 'xp');
  while (S.xp >= xpNeed(S.level)) {
    S.xp -= xpNeed(S.level); S.level++;
    const perk = LEVEL_PERKS[S.level];
    setTimeout(() => { sfx.morning(); alertCard(ICON.star, `Level ${S.level}!`, perk ? `Unlocked: ${perk}.` : 'Your farm is growing. Orders get a little bigger.', 4200); }, 500);
  }
  save(); updateHUD();
}

// ----- orders board -----
const PATRONS = [['Baker Rosa', 'for garlic knots'], ['Chef Pim', 'for the inn’s soup'], ['Granny Mae', 'for pickling'], ['Old Tam', 'to keep the vampires away'],
  ['Mayor Bram', 'for the town feast'], ['Innkeeper Lou', 'for roast night'], ['Doctor Ines', 'for her cold remedy'], ['Little Kip', 'for a school project']];
function newOrder() {
  const pool = VARIETIES.filter(unlocked), v = pool[Math.floor(Math.random() * pool.length)];
  const n = 3 + Math.floor(Math.random() * (2 + Math.min(S.level, 7)));
  const star = Math.max(1, Math.min(3, 1 + Math.floor(Math.random() * Math.min(3, .5 + S.level / 2))));
  const days = 5 + Math.floor(Math.random() * 4) + Math.max(0, v.nights - 3);
  const bonus = S.level >= 8 ? 1.2 : 1;
  const [who, why] = PATRONS[Math.floor(Math.random() * PATRONS.length)];
  return { id: ++S.orderSeq, v: v.id, n, star, due: S.day + days, who, why,
    coins: Math.round(n * v.sell * (1.35 + star * .25) * bonus), xp: 8 + n * 2 + star * 6 };
}
function refreshOrders(morning) {
  const gone = S.orders.filter(o => o.due < S.day);
  S.orders = S.orders.filter(o => o.due >= S.day);
  if (morning && gone.length) setTimeout(() => toast(`${gone[0].who}’s order expired.${gone.length > 1 ? ` (${gone.length - 1} more)` : ''}`), 2600);
  let added = 0;
  while (S.orders.length < Math.min(3, 1 + Math.floor((S.level + 1) / 2)) && (added < 1 || !morning)) { S.orders.push(newOrder()); added++; }
  if (morning && added) setTimeout(() => toast('A new order is pinned to the board.'), 3400);
  updateBoard();
}
const starTxt = n => '★'.repeat(n) + '<span class="dim">' + '★'.repeat(3 - n) + '</span>';
const ordersHTML = () => `<h2>Order board</h2><p>Villagers pin requests here. Deliver before the due day for coins and XP. Missing one just means the reward is lost.</p>${coinChip()}` +
  (S.orders.length ? S.orders.map(o => {
    const v = V[o.v], have = bulbN(o.v, o.star), left = o.due - S.day;
    return `<div class="row order">${ICON.bulb(v, 'i lg')}<div class="what"><b>${o.n} × ${v.name} <span class="stars">${starTxt(o.star)}</span>${o.star > 1 ? '<small class="up">or better</small>' : ''}</b>
      <small>${o.who}, ${o.why} · ${left === 0 ? '<b class="warn">due today</b>' : `due in ${left} day${left > 1 ? 's' : ''}`}</small>
      <small>Reward: ${ICON.coin()} ${o.coins} · ${ICON.star()} ${o.xp} XP · You have ${have}</small></div>
      <div class="acts"><button class="btn primary" data-act="deliver" data-arg="${o.id}" ${have < o.n ? 'disabled' : ''}>Deliver</button></div></div>`;
  }).join('') : `<div class="row"><div class="what"><small>No orders right now. Check back tomorrow.</small></div></div>`);
function deliver(id) {
  const o = S.orders.find(x => x.id === +id); if (!o || bulbN(o.v, o.star) < o.n) return;
  takeBulbs(o.v, o.n, o.star); S.coins += o.coins; S.orders = S.orders.filter(x => x !== o);
  sfx.coin(); floatText(board.position.clone().add(new THREE.Vector3(0, 2.2, 0)), `${ICON.coin()} +${o.coins}`);
  toast(`${o.who} is delighted!`); gainXP(o.xp, board.position.clone().add(new THREE.Vector3(0, 1.6, 0))); updateBoard();
}

// ----- compost -----
const compostHTML = () => `<h2>Compost bin</h2><p>Weeds, pulled plants and leftover leaves go in as scraps. Every night, 3 scraps rot down into 1 bag of compost. Spread it on a bed with the Compost tool to make the soil rich again.</p>
  <div class="have"><span class="chip">${ICON.scraps()} <b>${S.scraps}</b> scraps</span><span class="chip">${ICON.compost()} <b>${S.compost}</b> compost</span></div>
  <p class="note">Soil gets tired each time you harvest, and more so if you grow the same garlic in the same bed again. Rest a bed, swap varieties, or add compost.</p>`;

// ----- buildings -----
const BUILDINGS = {
  compost: { name: 'Compost bin', level: 3, price: 25, note: 'Turns scraps into compost that restores tired soil.' },
  dome: { name: 'Butterfly house', level: 4, price: 60, note: 'A walk-in glasshouse with a domed roof for your critters, with room for 12 on show.' },
  greenhouse: { name: 'Greenhouse', level: 5, price: 80, note: '4 extra beds that grow in every season, safe from frost, pests and wild weather. Sweep it clean every few days.' }
};
function build(id) {
  const b = BUILDINGS[id]; if (S.buildings[id] || S.level < b.level || S.coins < b.price) return;
  S.coins -= b.price; S.buildings[id] = true;
  if (id === 'greenhouse') S.plots.forEach((p, i) => { if (p.gh) { p.locked = false; refreshPlot(i); } });
  showBuildings(id); sfx.pop(); sfx.morning(); closePanel();
  toast(`${b.name} built!`); gainXP(10);
}
function showBuildings(pop) {
  greenhouse.visible = cleanKit.visible = !!S.buildings.greenhouse; compostBin.visible = !!S.buildings.compost;
  ghSite.visible = !S.buildings.greenhouse;                            // the grove gives way to the greenhouse
  if (S.buildings.greenhouse && !clickables.includes(cleanKit)) clickables.push(cleanKit);
  updateGhLook();
  S.plots.forEach((p, i) => {
    if (!p.gh) return;
    plotViews[i].g.visible = !!S.buildings.greenhouse;
    if (S.buildings.greenhouse && !clickables.includes(plotViews[i].g)) clickables.push(plotViews[i].g);
  });
  if (S.buildings.compost && !clickables.includes(compostBin)) clickables.push(compostBin);
  const house = !!S.buildings.dome, tu = terra.userData;
  tu.caseG.visible = tu.tableG.visible = !house; tu.domeG.visible = house;
  if (house) { tu.domeG.add(terraInside); terraInside.scale.setScalar(1.9); terraInside.position.set(0, .06, .15); tu.bench.add(jarShelf); jarShelf.position.set(0, 0, .12); }
  else { terra.add(terraInside); terraInside.scale.setScalar(1); terraInside.position.set(0, .93, 0); tu.tableG.add(jarShelf); jarShelf.position.set(0, 0, 0); }
  terraCritters.forEach(c => c.scale.setScalar(.85 / terraInside.scale.x));
  const m = pop === 'greenhouse' ? greenhouse : pop === 'compost' ? compostBin : pop === 'dome' ? terra.userData.domeG : null;
  if (m) tween(.8, k => m.scale.setScalar(Math.max(.01, easeOutBack(k))));
  $('#compostTool').hidden = !S.buildings.compost;
}

// ----- models: greenhouse, compost bin, order board -----
const greenhouse = new THREE.Group();
(function buildGreenhouse() {
  const W = 4.8, D = 4.8, H = 1.75, R = 1.05;
  const glass = seeThrough(new THREE.MeshStandardMaterial({ color: '#dff3ee', transparent: true, opacity: .2, roughness: .05, metalness: .25, depthWrite: false, side: THREE.DoubleSide }));
  const frame = seeThrough(new THREE.MeshStandardMaterial({ color: '#eef0ea', roughness: .7, flatShading: true }));
  const grime = seeThrough(new THREE.MeshBasicMaterial({ color: '#7a6a48', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  greenhouse.userData.mats = { glass, frame, grime };
  for (let k = 0; k < 40; k++) {                        // dust smudges that show up as the glass gets dirty
    const f = k % 4, u = hash(k + 500) - .5, y = .25 + hash(k + 501) * (H - .35), sm = new THREE.Mesh(new THREE.CircleGeometry(.08 + hash(k + 502) * .14, 7), grime);
    if (f < 2) sm.position.set(u * (W - .3), y, (f ? 1 : -1) * (D / 2 + .01)); else { sm.position.set((f === 2 ? 1 : -1) * (W / 2 + .01), y, u * (D - .3)); sm.rotation.y = Math.PI / 2; }
    greenhouse.add(sm);
  }
  const fbox = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frame); m.position.set(x, y, z); m.castShadow = true; greenhouse.add(m); return m; };
  greenhouse.add(mesh(new THREE.BoxGeometry(W, .06, D), mat('#cfc7b8'), 0, .03, 0));
  const pane = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); m.position.set(x, y, z); m.rotation.y = ry; greenhouse.add(m); };
  pane(W, H, 0, H / 2, -D / 2, 0); pane(D, H, W / 2, H / 2, 0, Math.PI / 2); pane(D, H, -W / 2, H / 2, 0, Math.PI / 2);
  pane((W - 1.1) / 2, H, -(W + 1.1) / 4, H / 2, D / 2, 0); pane((W - 1.1) / 2, H, (W + 1.1) / 4, H / 2, D / 2, 0);
  pane(1.1, H - 1.4, 0, H - .2, D / 2, 0);                                   // above the door
  const gable = new THREE.Shape(); gable.moveTo(-W / 2, 0); gable.lineTo(W / 2, 0); gable.lineTo(0, R); gable.closePath();
  for (const z of [-D / 2, D / 2]) { const g = new THREE.Mesh(new THREE.ShapeGeometry(gable), glass); g.position.set(0, H, z); greenhouse.add(g); }
  const slope = Math.hypot(W / 2, R), ang = Math.atan2(R, W / 2);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(slope, D), glass); r.rotation.set(-Math.PI / 2, 0, 0); r.rotateY(s * ang);   // tilt down toward the eaves r.position.set(s * W / 4, H + R / 2, 0); greenhouse.add(r);
    const beam = fbox(slope, .07, .07, s * W / 4, H + R / 2, -D / 2); beam.rotation.z = -s * ang;
    const beam2 = fbox(slope, .07, .07, s * W / 4, H + R / 2, D / 2); beam2.rotation.z = -s * ang;
    for (const z of [-D / 4, 0, D / 4]) { const rb = fbox(slope, .05, .05, s * W / 4, H + R / 2, z); rb.rotation.z = -s * ang; }
  }
  fbox(.08, .08, D + .08, 0, H + R, 0);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) fbox(.09, H, .09, x, H / 2, z);
  for (const x of [-W / 4, 0, W / 4]) { fbox(.06, H, .06, x, H / 2, -D / 2); }
  for (const z of [-D / 4, 0, D / 4]) { fbox(.06, H, .06, W / 2, H / 2, z); fbox(.06, H, .06, -W / 2, H / 2, z); }
  for (const x of [-.55, .55]) fbox(.08, H, .08, x, H / 2, D / 2);
  fbox(W + .1, .08, .08, 0, H, D / 2); fbox(W + .1, .08, .08, 0, H, -D / 2); fbox(.08, .08, D + .1, W / 2, H, 0); fbox(.08, .08, D + .1, -W / 2, H, 0);
  fbox(1.1, .08, .08, 0, 1.4, D / 2);
  // little stove for winter heating, chimney through the roof
  greenhouse.add(mesh(new THREE.CylinderGeometry(.22, .25, .5, 10), mat('#4a4f55'), W / 2 - .45, .28, -D / 2 + .45));
  greenhouse.add(mesh(new THREE.CylinderGeometry(.05, .05, 2.4, 6), mat('#4a4f55'), W / 2 - .45, 1.7, -D / 2 + .45));
  // potted plants by the door
  for (const s of [-1, 1]) {
    greenhouse.add(mesh(new THREE.CylinderGeometry(.16, .12, .26, 10), mat('#c9744c'), s * .85, .13, D / 2 + .35));
    greenhouse.add(mesh(new THREE.IcosahedronGeometry(.2, 0), mat('#6fae55'), s * .85, .38, D / 2 + .35));
  }
})();
greenhouse.position.copy(GH); scene.add(greenhouse);
// before it's built, the greenhouse spot is a little grove: a few island trees and grass tufts
const ghSite = new THREE.Group();
(function buildGrove() {
  const spots = [[-2.5, -1.1, 1.05], [.9, -2.6, .82], [-.7, .8, 1.15], [2.6, .3, .78], [-1.8, 2.7, .9], [1.3, 2.2, .62]];   // loose, uneven clusters
  spots.forEach(([x, z, s], j) => {
    const k = 200 + j, t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(.14, .2, 1.1, 6), mat('#7a5a3e'), 0, .55, 0));
    const lm = seeThrough(new THREE.MeshStandardMaterial({ color: '#6f9e58', roughness: .92, flatShading: true }));   // recoloured each season
    t.add(mesh(new THREE.IcosahedronGeometry(.95, 0), lm, 0, 1.65, 0));
    t.add(mesh(new THREE.IcosahedronGeometry(.65, 0), lm, .1, 2.35, .05));
    const snow = new THREE.Group(); snow.visible = false; t.add(snow);
    for (const [r, y, dx] of [[.8, 2.05, 0], [.5, 2.72, .1]]) { const c = mesh(new THREE.SphereGeometry(r, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.6), mat('#f4f8fa'), dx, y, .05); c.scale.y = .55; snow.add(c); }
    const bloom = new THREE.Group(); bloom.visible = false; t.add(bloom);
    for (let b = 0; b < 9; b++) { const a2 = b * 2.4, y2 = 1.5 + (b % 3) * .35; bloom.add(mesh(new THREE.SphereGeometry(.09, 5, 4), mat('#f7c6d6'), Math.cos(a2) * .82, y2, Math.sin(a2) * .82)); }
    t.userData = { lm, snow, bloom, k };
    t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = hash(k) * 6;
    ghSite.add(t); trees.push(t);
  });
  for (let k = 0; k < 30; k++) {                                  // grass tufts: three leaning cones, like the rest of the island
    const x = (hash(k + 700) - .5) * 6, z = (hash(k + 701) - .5) * 6, tuft = new THREE.Group();
    tuft.position.set(x, 0, z); tuft.rotation.y = hash(k + 702) * 6; tuft.scale.setScalar(.8 + hash(k + 703) * .6);
    [[0, 0, .24, 0, .06], [.07, .04, .19, 2.1, .045], [-.06, .05, .17, 4.2, .045]].forEach(([cx, cz, h, rot, r]) => {
      const c = mesh(new THREE.ConeGeometry(r, h, 4), mat(k % 3 ? '#6fa04e' : '#7fb05a'), cx, h / 2, cz);
      c.rotation.set(Math.cos(rot) * .22, rot, Math.sin(rot) * .22); tuft.add(c);
    });
    ghSite.add(tuft);
  }
})();
ghSite.position.copy(GH); scene.add(ghSite);
const ghWord = () => S.ghDirt >= 5 ? 'Grimy' : S.ghDirt >= 4 ? 'Dusty' : 'Clean';
function updateGhLook() {
  const t = Math.max(0, Math.min(1, (S.ghDirt - 2) / 4)), m = greenhouse.userData.mats;
  m.glass.color.set('#dff3ee').lerp(new THREE.Color('#9aa37a'), t); m.glass.opacity = .2 + t * .25;
  m.frame.color.set('#eef0ea').lerp(new THREE.Color('#b9b49a'), t); m.grime.opacity = t * .55;
}
// cleaning corner by the greenhouse: broom, mop and bucket. One click sweeps the whole place.
const cleanKit = new THREE.Group();
(function buildCleanKit() {
  for (const x of [-.5, .5]) cleanKit.add(box(.07, 1.25, .07, '#7a5a3e', x, .62, -.12));
  cleanKit.add(box(1.1, .07, .07, '#7a5a3e', 0, 1.2, -.12));
  cleanKit.add(box(.3, .22, .02, '#f2cf6b', .25, 1.08, -.08));                          // a cloth over the bar
  const broom = new THREE.Group(); broom.position.set(-.28, 0, 0); broom.rotation.z = .2;
  broom.add(mesh(new THREE.CylinderGeometry(.022, .022, 1.15, 6), mat('#b08a5e'), 0, .62, 0));
  broom.add(mesh(new THREE.CylinderGeometry(.045, .15, .3, 10), mat('#d9b95c'), 0, .15, 0));
  broom.add(mesh(new THREE.CylinderGeometry(.05, .05, .04, 10), mat('#8a5a3a'), 0, .3, 0));
  cleanKit.add(broom); cleanKit.userData.broom = broom;
  const mop = new THREE.Group(); mop.position.set(.05, 0, .02); mop.rotation.z = -.15;
  mop.add(mesh(new THREE.CylinderGeometry(.022, .022, 1.15, 6), mat('#9c7650'), 0, .66, 0));
  for (let k = 0; k < 10; k++) { const st = mesh(new THREE.CylinderGeometry(.015, .015, .22, 4), mat('#efebe0'), Math.cos(k * .63) * .05, .11, Math.sin(k * .63) * .05); st.rotation.set(Math.sin(k * .63) * .35, 0, -Math.cos(k * .63) * .35); mop.add(st); }
  cleanKit.add(mop); cleanKit.userData.mop = mop;
  cleanKit.add(mesh(new THREE.CylinderGeometry(.17, .13, .28, 14), mat('#6f9fc0'), .55, .14, .2));
  const wat = new THREE.Mesh(new THREE.CircleGeometry(.15, 14), new THREE.MeshBasicMaterial({ color: '#a9dcdc' })); wat.rotation.x = -Math.PI / 2; wat.position.set(.55, .27, .2); cleanKit.add(wat);
  const handle = mesh(new THREE.TorusGeometry(.15, .01, 4, 12, Math.PI), mat('#4a4f55'), .55, .28, .2); cleanKit.add(handle);
})();
cleanKit.position.set(GH.x + 3.05, 0, GH.z + 1.6); cleanKit.rotation.y = -.35;
cleanKit.userData.kind = 'clean'; scene.add(cleanKit);
function cleanGreenhouse() {
  if (!S.buildings.greenhouse) return;
  if (S.ghDirt <= 1) { sfx.tap(); return toast('The greenhouse is already sparkling clean.'); }
  const was = S.ghDirt; S.ghDirt = 0; updateGhLook(); save();
  sfx.water(); setTimeout(() => sfx.morning(), 350);
  const br = cleanKit.userData.broom, mp = cleanKit.userData.mop;
  tween(1, k => { br.rotation.z = .2 + Math.sin(k * Math.PI * 4) * .35; mp.rotation.z = -.15 - Math.sin(k * Math.PI * 4 + 1) * .3; }, () => { br.rotation.z = .2; mp.rotation.z = -.15; });
  for (let k = 0; k < 14; k++) setTimeout(() => burst(GH.clone().add(new THREE.Vector3((Math.random() - .5) * 4.6, .3 + Math.random() * 2.3, (Math.random() - .5) * 4.6)), '#ffffff', 5, { up: .5, size: .045, life: .8, grav: 0 }), k * 70);
  toast('Swept, mopped and polished. The greenhouse sparkles!'); gainXP(was >= 4 ? 4 : 2);
}

const compostBin = new THREE.Group();
(function buildCompost() {
  const wood = '#8a6a48';
  for (let y = 0; y < 4; y++) for (const [w, d, x, z] of [[1.1, .08, 0, .5], [1.1, .08, 0, -.5], [.08, 1.1, .5, 0], [.08, 1.1, -.5, 0]])
    compostBin.add(box(w, .14, d, wood, x, .1 + y * .18, z));
  for (const x of [-.52, .52]) for (const z of [-.52, .52]) compostBin.add(box(.1, .8, .1, '#6b4f36', x, .4, z));
  const heap = mesh(new THREE.SphereGeometry(.45, 10, 7), mat('#4a3526'), 0, .55, 0); heap.scale.y = .45; compostBin.add(heap);
  for (let k = 0; k < 9; k++) compostBin.add(mesh(new THREE.DodecahedronGeometry(.06, 0), mat(['#86b25c', '#d98c3a', '#c9b27a'][k % 3]), (hash(k + 300) - .5) * .6, .66, (hash(k + 301) - .5) * .6));
})();
compostBin.position.set(7.9, 0, .9); compostBin.rotation.y = -1.1;
compostBin.userData = { kind: 'compost' }; scene.add(compostBin);

const board = new THREE.Group(), boardNotes = [];
(function buildBoard() {
  for (const x of [-.75, .75]) board.add(box(.12, 2, .12, '#7a5a3e', x, 1, 0));
  board.add(box(1.7, 1.05, .08, '#b08a5e', 0, 1.35, 0));
  board.add(box(1.9, .1, .3, '#6b4a3d', 0, 1.95, 0));
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#6b4a3d'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fbf6ea'; c.font = '700 34px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ORDERS', 128, 34);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.8, .2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); sign.position.set(0, 1.78, .05); board.add(sign);
  for (let k = 0; k < 3; k++) {
    const note = new THREE.Mesh(new THREE.PlaneGeometry(.38, .46), mat(['#fbf6ea', '#f6e3b0', '#e6efe0'][k])); note.position.set(-.5 + k * .5, 1.28, .05); note.rotation.z = (k - 1) * .08;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(.03, 6, 5), mat('#c0392b')); pin.position.set(0, .19, .02); note.add(pin);
    board.add(note); boardNotes.push(note);
  }
})();
board.position.set(.4, 0, 7.4); board.rotation.y = .5;
board.userData = { kind: 'orders' }; scene.add(board); clickables.push(board); clickables.push(wellG);
function updateBoard() { boardNotes.forEach((n, k) => { n.visible = k < S.orders.length; }); }
const cutV = new THREE.Vector2();
const cutP = new THREE.Vector3(), CUT_PTS = [];
for (const x of [-1, 1]) for (const z of [-1, 1]) { CUT_PTS.push([x * .95, -.3, z * .95]); CUT_PTS.push([x * .7, 1.2, z * .7]); }   // bed corners and plant tops
upModels.nets.traverse(o => { if (o.material) seeThrough(o.material); });
const buildingsHTML = () => `<h3 class="sub">Buildings</h3>` + Object.entries(BUILDINGS).map(([id, b]) => `
    <div class="row">${ICON[id === 'greenhouse' ? 'gh' : id === 'dome' ? 'jar' : 'compost']('i lg')}<div class="what"><b>${b.name}</b><small>${b.note}</small></div>
      <div class="acts">${S.buildings[id] ? '<span class="done">Built</span>' : S.level < b.level ? `<span class="lockt">${ICON.lock()} Level ${b.level}</span>` : `<button class="btn primary" data-act="build" data-arg="${id}" ${S.coins < b.price ? 'disabled' : ''}>${ICON.coin()} ${b.price}</button>`}</div></div>`).join('');
const GROW_NOTE = `<p class="note"><b>Growing well.</b> Plant in <b>autumn</b> for the best bulbs. Winter frost stops outdoor growth, and in summer a dry bed doesn\u2019t grow at all. Quality stars (1\u20133) come from watering on time, healthy plants, rich soil and harvesting soon after it ripens: yellow drooping leaves mean ready, and a bulb that splits open means you waited too long.</p>`;

// ================= WELL =================
// Press and hold the well to wind the bucket up and refill the watering can.
let refill = null;
function setBucket(depth) {                   // depth 0 = at the top, 1 = down in the water
  const u = wellG.userData, y = 1.35 - depth * .95;
  u.bucket.position.set(0, y, 0); u.rope.scale.y = Math.max(.05, 1.4 - y); u.rope.position.y = (1.4 + y) / 2;
}
setBucket(0);
function updateRefill(dt) {
  if (!refill) return;
  refill.t += dt; refill.cycle = (refill.cycle + dt * 1.6) % 1;
  const c = refill.cycle; setBucket(c < .5 ? c * 2 : 2 - c * 2);          // bucket goes down and comes back up
  wellG.userData.handle.rotation.x += dt * 9;
  if (refill.last > .5 && c <= .5) { sfx.water(); burst(wellG.position.clone().add(new THREE.Vector3(0, .5, 0)), '#7fc3d6', 6, { up: 1.2, spread: .6, size: .04, life: .5 }); }
  refill.last = c;
  refill.acc += dt;
  while (refill.acc > .22 && S.water < WATER_MAX) { refill.acc -= .22; S.water++; updateHUD(); }
  if (S.water >= WATER_MAX) { stopRefill(); toast('Watering can full!'); sfx.coin(); save(); }
}
function startRefill() {
  if (S.water >= WATER_MAX) { toast('Your watering can is already full.'); return false; }
  refill = { t: 0, acc: 0, cycle: 0, last: 0 }; return true;
}
function stopRefill() { if (!refill) return; refill = null; setBucket(0); save(); updateHUD(); }

// ================= CALENDAR =================
// The year as four season rows of twelve days. Tap a day to put one of your own stickers on it.
const STICKERS = {
  garlic: ['garlic', c => ICON.bulb(V.purple, c)],
  sprout: ['sprout', c => svgI('<path d="M12 21v-8" stroke-width="2.2"/><path d="M12 13c-5 0-7-3-7-7 4 0 7 2 7 7z" fill="#7cc05a"/><path d="M12 11c0-4 3-6 7-6 0 4-3 6-7 6z" fill="#9ad86a"/>', c)],
  drop: ['water drop', c => svgI('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#5aa6c0"/><path d="M9 14a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="1.6"/>', c)],
  star: ['star', c => svgI('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="#f2cf6b"/>', c)],
  heart: ['heart', c => svgI('<path d="M12 20s-7-4.5-8.5-9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 4c-1.5 4.5-8.5 9-8.5 9z" fill="#ef8fa8"/>', c)],
  flower: ['flower', c => svgI('<circle cx="12" cy="7" r="3.3" fill="#c9a8dc"/><circle cx="17" cy="11" r="3.3" fill="#c9a8dc"/><circle cx="15" cy="16.5" r="3.3" fill="#c9a8dc"/><circle cx="9" cy="16.5" r="3.3" fill="#c9a8dc"/><circle cx="7" cy="11" r="3.3" fill="#c9a8dc"/><circle cx="12" cy="12" r="2.6" fill="#f2cf6b"/>', c)]
};
let calYear = null, calSel = null, freshSticker = null;
const dayOf = abs => { const s2 = seasonInfo(abs); return `${s2.season} ${s2.day}, Year ${s2.year}`; };
const calendarHTML = () => {
  const now = seasonInfo(), y = calYear ?? now.year;
  const rows = SEASONS.map((name, si) => {
    const days = Array.from({ length: SEASON_LEN }, (_, d) => {
      const abs = (y - 1) * SEASON_LEN * 4 + si * SEASON_LEN + d + 1, st = S.stickers[abs];
      const cls = ['cday', abs === S.day ? 'today' : abs < S.day ? 'past' : '', abs === calSel ? 'sel' : '', abs === freshSticker ? 'fresh' : ''].join(' ');
      return `<button class="${cls}" data-act="calDay" data-arg="${abs}" aria-label="${dayOf(abs)}${st ? ', ' + STICKERS[st][0] + ' sticker' : ''}"><span class="dn">${d + 1}</span>${st ? STICKERS[st][1]('i') : ''}</button>`;
    }).join('');
    return `<div class="calseason s-${name}"><div class="calname">${name}</div><div class="caldays">${days}</div></div>`;
  }).join('');
  const pick = calSel ? `<div class="calpick"><span>${dayOf(calSel)}${calSel === S.day ? ' (today)' : ''}</span>
    ${Object.entries(STICKERS).map(([k, [n, ic]]) => `<button class="stk" data-act="calStick" data-arg="${k}" aria-pressed="${S.stickers[calSel] === k}" aria-label="${n} sticker" title="${n}">${ic('i')}</button>`).join('')}
    ${S.stickers[calSel] ? '<button class="btn mini" data-act="calStick" data-arg="none">Remove</button>' : ''}</div>` : '';
  return `<h2>Calendar</h2><div class="calnav"><button class="btn icon mini" data-act="calYear" data-arg="-1" aria-label="Previous year" ${y <= 1 ? 'disabled' : ''}>\u2039</button><b>Year ${y}</b><button class="btn icon mini" data-act="calYear" data-arg="1" aria-label="Next year" ${y >= now.year + 2 ? 'disabled' : ''}>\u203a</button></div>
    <p class="how">Tap a day to add one of your own stickers, like a planting reminder.</p>${rows}${pick}`;
};
function openCalendar() { calYear = null; calSel = S.day; sfx.tap(); openPanel(calendarHTML, true); }
$('#farmCard').addEventListener('click', openCalendar);
$('#farmCard').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCalendar(); } });

// ================= ADMIN TOOLS =================
// Testing shortcuts. Everything here saves like normal play.
const admBtn = (arg, label, primary) => `<button class="btn mini${primary ? ' primary' : ''}" data-act="adm" data-arg="${arg}">${label}</button>`;
const outdoorBeds = () => bedsWhere(p => p.stage >= 0 && !p.dead && !p.gh).map(([, i]) => i);
const adminHTML = () => {
  const si = seasonInfo();
  return `<h2>Admin tools</h2>
  <p class="note">Testing shortcuts. Changes save like normal play. Reset the whole farm from the ? menu.</p>
  <h3 class="sub">Coins and items</h3>
  <div class="adm">${admBtn('coins:50', '+50 coins')}${admBtn('coins:500', '+500 coins')}${admBtn('cloves', '+12 cloves of each')}${admBtn('bulbs:1', '+5 \u2605 bulbs each')}${admBtn('bulbs:2', '+5 \u2605\u2605 each')}${admBtn('bulbs:3', '+5 \u2605\u2605\u2605 each')}${admBtn('compost', '+5 compost')}${admBtn('scraps', '+9 scraps')}</div>
  <h3 class="sub">Level and XP</h3><p class="admstat">Level ${S.level} \u00b7 ${S.xp}/${xpNeed(S.level)} XP</p>
  <div class="adm">${admBtn('xp:50', '+50 XP')}${admBtn('level', '+1 level')}${admBtn('maxlevel', 'Jump to level 8')}${admBtn('unlockall', 'Unlock everything', true)}</div>
  <h3 class="sub">Time and weather</h3><p class="admstat">${si.season} ${si.day}, year ${si.year} \u00b7 ${S.rain ? 'rainy' : 'dry'}${S.forecast ? ' \u00b7 forecast: ' + EVENTS[S.forecast].name : ''}</p>
  <div class="adm">${admBtn('nextday', 'Next day (sleep)', true)}${SEASONS.map(n => admBtn('season:' + n, n)).join('')}${admBtn('rain', S.rain ? 'Stop rain' : 'Make it rain')}</div>
  <div class="adm">${admBtn('evt:fire', 'Wildfire now')}${admBtn('evt:storm', 'Hailstorm now')}${admBtn('evt:tornado', 'Tornado now')}${admBtn('forecast', 'Random forecast')}</div>
  <h3 class="sub">Beds</h3>
  <div class="adm">${admBtn('grow', '+1 night of growth')}${admBtn('ready', 'Ripen everything')}${admBtn('overripe', 'Make ripe beds split')}${admBtn('water', 'Water all')}${admBtn('refill', 'Fill watering can')}${admBtn('beds', 'Unlock all beds')}${admBtn('richsoil', 'Rich soil everywhere')}${admBtn('tiredsoil', 'Tire all soil')}${admBtn('clearbeds', 'Clear all beds')}${admBtn('ghdirt', 'Make greenhouse grimy')}</div>
  <h3 class="sub">Pests</h3>
  ${Object.entries(PESTS).filter(([, P]) => !P.indoor).map(([id, P]) => `<div class="admrow"><span>${ICON[id]()} ${P.name}</span>${admBtn('pest:' + id, 'One bed')}${admBtn('pestall:' + id, 'All beds')}</div>`).join('')}
  <div class="adm">${admBtn('sicker', 'Worsen sickness')}${admBtn('nopests', 'Remove all pests')}</div>
  <h3 class="sub">Critters</h3>
  ${Object.entries(CRITTERS).map(([id, C]) => `<div class="admrow"><span>${critterSVG(id, true)} ${C.name}</span>${admBtn('spawn:' + id, 'Spawn')}${admBtn('give:' + id, 'Give')}</div>`).join('')}
  <div class="adm">${admBtn('giveall', 'Give one of each')}</div>
  <h3 class="sub">Orders</h3>
  <div class="adm">${admBtn('order', 'New order')}${admBtn('fillorders', 'Add bulbs for every order')}${admBtn('noorders', 'Clear orders')}</div>`;
};
function refreshAll() { S.plots.forEach((_, i) => refreshPlot(i)); }
function giveCritter(id) {
  S.bugbook[id] = (S.bugbook[id] || 0) + 1;
  if (shownTotal() < terraCap()) S.display[id] = shown(id) + 1;
}
function adminPest(type, all) {
  const beds = outdoorBeds();
  if (!beds.length) return toast('Plant something outdoors first.');
  const list = all ? beds : [beds.includes(inspecting) ? inspecting : beds[Math.floor(Math.random() * beds.length)]];
  list.forEach(i => { const p = S.plots[i], [a, b] = PESTS[type].count; p.pest = type; p.pestN = a + Math.floor(Math.random() * (b - a + 1)); });
  toast(`${PESTS[type].name} on ${all ? 'every planted bed' : 'bed ' + (list[0] + 1)}. Inspect to find them.`);
  if (list.includes(inspecting)) { const i = inspecting; exitInspect(); enterInspect(i); }
}
function adminSpawnCritter(id) {
  const beds = outdoorBeds();
  const i = beds.includes(inspecting) ? inspecting : beds[0];
  if (i === undefined) return toast('Plant something outdoors first: critters visit planted beds.');
  closePanel(); S.plots[i].critterDay = S.day;          // no random critter on top of this one
  if (inspecting !== i) { exitInspect(); enterInspect(i); }
  insMode = 'net';
  setTimeout(() => {
    if (inspecting !== i) return;
    const c = makeCritter(id); c.userData.life = 30; plotViews[i].g.add(c); bedCritters.push(c); c.position.set(0, BED_BOX.floor, 0);
    burst(c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .3, 0)), '#fff2a8', 10, { up: 1, size: .03, life: .8 });
    toast(`A ${CRITTERS[id].name} appeared. The net is ready!`); renderInspect();
  }, 700);
}
function adminDo(arg) {
  const [cmd, val] = String(arg).split(':');
  const planted = () => S.plots.filter(p => !p.locked && p.stage >= 0 && !p.dead);
  switch (cmd) {
    case 'coins': S.coins += +val; sfx.coin(); break;
    case 'cloves': VARIETIES.forEach(v => { S.cloves[v.id] += 12; }); break;
    case 'bulbs': VARIETIES.forEach(v => { S.bulbs[v.id][+val] += 5; }); break;
    case 'compost': S.compost += 5; break;
    case 'scraps': S.scraps += 9; break;
    case 'xp': gainXP(50); break;
    case 'level': gainXP(xpNeed(S.level) - S.xp); break;
    case 'maxlevel': while (S.level < 8) gainXP(xpNeed(S.level) - S.xp); break;
    case 'unlockall':
      while (S.level < 8) gainXP(xpNeed(S.level) - S.xp);
      Object.keys(S.upgrades).forEach(k => { S.upgrades[k] = true; });
      Object.keys(S.buildings).forEach(k => { S.buildings[k] = true; });
      S.plots.forEach(p => { p.locked = false; });
      showUpgrades(); showBuildings(); refreshAll(); toast('Everything unlocked.'); break;
    case 'nextday': closePanel(); sleep(); return;
    case 'season': {
      const si = seasonInfo(), idx = SEASONS.indexOf(val);
      S.day = (si.year - 1) * SEASON_LEN * 4 + idx * SEASON_LEN + 1; applySeason(val); refreshAll(); toast(`It\u2019s now ${val}.`); break;
    }
    case 'rain': S.rain = !S.rain; if (S.rain) planted().forEach(p => { if (!p.gh) p.watered = true; }); refreshAll(); break;
    case 'evt':
      if (sleeping) return toast('Wait for the current event to finish.');
      closePanel(); exitInspect(); sleeping = true; runEvent(val, () => { sleeping = false; }); return;
    case 'forecast': { const k = Object.keys(EVENTS); S.forecast = k[Math.floor(Math.random() * k.length)]; announceForecast(); break; }
    case 'grow': planted().forEach(p => { if (!isReady(p)) p.stage = Math.min(V[p.v].nights, p.stage + 1); if (isReady(p)) p.ripeN = p.ripeN || 0; }); S.plots.forEach((_, i) => refreshPlot(i, 'grow')); break;
    case 'ready': planted().forEach(p => { p.stage = V[p.v].nights; p.ripeN = 0; }); refreshAll(); break;
    case 'overripe': planted().forEach(p => { if (isReady(p)) p.ripeN = 3; }); refreshAll(); break;
    case 'water': planted().forEach(p => { p.watered = true; }); refreshAll(); break;
    case 'refill': S.water = WATER_MAX; break;
    case 'beds': S.plots.forEach(p => { if (!p.gh || S.buildings.greenhouse) p.locked = false; }); refreshAll(); break;
    case 'richsoil': S.plots.forEach(p => { p.soil = 100; }); refreshAll(); break;
    case 'tiredsoil': S.plots.forEach(p => { p.soil = 15; }); refreshAll(); break;
    case 'clearbeds': exitInspect(); S.plots.forEach(p => { if (!p.locked) resetBed(p); }); refreshAll(); break;
    case 'ghdirt': S.ghDirt = 5; updateGhLook(); break;
    case 'pest': adminPest(val, false); break;
    case 'pestall': adminPest(val, true); break;
    case 'sicker': S.plots.forEach(p => { if (p.pest) p.sick += 3; }); refreshAll(); toast('Infested beds got sicker.'); break;
    case 'nopests': S.plots.forEach(p => { p.pest = null; p.pestN = 0; p.sick = 0; }); if (inspecting !== null && inspecting !== 'terra') { const i = inspecting; exitInspect(); enterInspect(i); } refreshAll(); break;
    case 'spawn': adminSpawnCritter(val); return;
    case 'give': giveCritter(val); buildTerrarium(); toast(`${CRITTERS[val].name} added to your collection.`); break;
    case 'giveall': Object.keys(CRITTERS).forEach(giveCritter); buildTerrarium(); break;
    case 'order': S.orders.push(newOrder()); updateBoard(); break;
    case 'fillorders': S.orders.forEach(o => { S.bulbs[o.v][o.star] += o.n; }); break;
    case 'noorders': S.orders = []; updateBoard(); break;
  }
  sfx.tap();
}
$('#camAdmin').addEventListener('click', () => { sfx.tap(); openPanel(adminHTML, true); });

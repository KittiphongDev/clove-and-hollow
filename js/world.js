// Clove & Hollow · three.js setup, camera, and building the island and everything on it.
// Plain scripts loaded in order by index.html; they share one global scope.

// See-through circle: while you look closely at a bed, anything between you and it (hail nets, greenhouse glass
// and frame) dissolves in a soft dithered circle around the middle of the screen.
const CUT = { uCut: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: 200 }, uDepth: { value: 1 } };
function seeThrough(m) {
  if (m.__cut) return m; m.__cut = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, CUT);
    sh.fragmentShader = 'uniform float uCut; uniform vec2 uCenter; uniform float uRadius; uniform float uDepth;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      if (uCut > .001 && gl_FragCoord.z < uDepth) {          // only things in front of what you're looking at
        float vis = mix(1., smoothstep(uRadius * .6, uRadius, distance(gl_FragCoord.xy, uCenter)), uCut);
        // halftone: a 45-degree grid of dots that shrink to nothing toward the middle of the circle
        vec2 hp = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy;
        vec2 cellp = mod(hp, 9.) - 4.5;
        if (length(cellp) > vis * 6.6) discard;
      }`);
  };
  m.needsUpdate = true; return m;
}

// ================= THREE SETUP =================
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const SKY_SUN = new THREE.Color('#cfe6e4'), SKY_RAIN = new THREE.Color('#a9b9bd'), SKY_STORM = new THREE.Color('#6d7a82');
scene.background = SKY_SUN.clone();
scene.fog = new THREE.Fog(scene.background.clone(), 45, 90);

const camera = new THREE.PerspectiveCamera(34, 1, 1, 500);
const ZOOM = { min: 9, max: 78 }, ROAM = 14;          // zoom range, how far the view can wander from the island centre
const HOME = { az: .55, el: .82, r: 27, target: new THREE.Vector3(0, 0, .5) };
const cam = { az: HOME.az, el: HOME.el, r: HOME.r, target: HOME.target.clone() };      // where the camera is heading
const view = { az: cam.az, el: cam.el, r: cam.r, target: cam.target.clone() };          // where it is (eased)
function placeCamera(dt) {
  if (inspecting !== null && viewLock) {       // close-ups orbit their subject: all the way around, from ground level to straight down
    cam.target.copy(viewLock.target);
    cam.el = Math.max(.06, Math.min(1.52, cam.el));
  }
  const k = 1 - Math.exp(-dt * 10);
  view.az += (cam.az - view.az) * k; view.el += (cam.el - view.el) * k; view.r += (cam.r - view.r) * k;
  view.target.lerp(cam.target, k);
  camera.position.set(
    view.target.x + view.r * Math.cos(view.el) * Math.sin(view.az),
    view.target.y + view.r * Math.sin(view.el),
    view.target.z + view.r * Math.cos(view.el) * Math.cos(view.az));
  camera.lookAt(view.target);
  scene.fog.near = view.r * .9 + 15; scene.fog.far = view.r * 1.8 + 45;
}

const hemi = new THREE.HemisphereLight('#fff6e2', '#6b8a5a', .78);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d4', .85);
sun.position.set(10, 18, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 55 });
sun.shadow.bias = -.0006;
scene.add(sun);

const matCache = {};
// every world material can dissolve in the close-up see-through circle, except ones marked noCut (the ground)
const mat = (c, o = {}) => {
  const k = c + JSON.stringify(o);
  if (matCache[k]) return matCache[k];
  const { noCut, ...params } = o;
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .92, flatShading: true }, params));
  return (matCache[k] = noCut ? m : seeThrough(m));
};
function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
}
const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c, x, y, z);
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ----- island & water -----
const island = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 11.4, 1.6, 30), [mat('#8b6a4b', { noCut: true }), mat('#9dc47c', { noCut: true }), mat('#6d523a', { noCut: true })]);
island.position.y = -.8; island.receiveShadow = true; scene.add(island);
// ----- the sea -----
// A depth pass (everything except the water) tells the water shader how deep it is at each pixel:
// shallow water is lighter, and white foam forms wherever the water touches the island, pads or anything else.
const underwater = new THREE.Mesh(new THREE.CylinderGeometry(11.75, 22, 5, 40, 1, true), mat('#b9b48a'));
underwater.position.y = -3.7; scene.add(underwater);             // gentle slope so the shallows fade out smoothly
const WAVE_GLSL = 'float waveH(float x, float z, float t) { return sin(x * .45 + t * 1.1) * .045 + cos(z * .38 - t * .9) * .045 + sin((x + z) * .8 + t * 1.7) * .02; }';
const waveH = (x, z, t) => Math.sin(x * .45 + t * 1.1) * .045 + Math.cos(z * .38 - t * .9) * .045 + Math.sin((x + z) * .8 + t * 1.7) * .02;

const depthTarget = new THREE.WebGLRenderTarget(1, 1);
depthTarget.texture.minFilter = depthTarget.texture.magFilter = THREE.NearestFilter;
depthTarget.depthTexture = new THREE.DepthTexture(1, 1);
depthTarget.depthTexture.type = THREE.UnsignedIntType;

const waterMat = new THREE.ShaderMaterial({
  transparent: true,
  extensions: { derivatives: true },
  uniforms: {
    tDepth: { value: depthTarget.depthTexture }, resolution: { value: new THREE.Vector2(1, 1) },
    near: { value: 1 }, far: { value: 500 }, time: { value: 0 },
    shallow: { value: new THREE.Color('#a6dcd6') }, deep: { value: new THREE.Color('#4f9fae') },
    foam: { value: new THREE.Color('#ffffff') }, sunDir: { value: new THREE.Vector3(10, 18, 9).normalize() },
    fogColor: { value: new THREE.Color() }, fogNear: { value: 45 }, fogFar: { value: 90 }, dim: { value: 0 }, uRain: { value: 0 }
  },
  vertexShader: `
    uniform float time; varying vec3 vWorld;
    ${WAVE_GLSL}
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      wp.y += waveH(wp.x, wp.z, time);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform sampler2D tDepth; uniform vec2 resolution; uniform float near, far, time, fogNear, fogFar, dim, uRain;
    uniform vec3 shallow, deep, foam, sunDir, fogColor; varying vec3 vWorld;
    float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      float diff = lin(texture2D(tDepth, uv).x) - lin(gl_FragCoord.z);     // water thickness along the view ray
      if (diff < 0.0) diff = 100.0;
      float n = noise(vWorld.xz * 2.2 + vec2(time * .25, -time * .2)) * .6 + noise(vWorld.xz * 5.5 - time * .3) * .4;

      vec3 col = mix(shallow, deep, smoothstep(0.0, 3.5, diff));
      // soft glossy sheen from the sun on the facets
      vec3 nrm = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
      vec3 v = normalize(cameraPosition - vWorld);
      float spec = pow(max(dot(nrm, normalize(sunDir + v)), 0.0), 90.0);
      col += spec * .45 * (1.0 - dim);
      // raindrops: little rings that pop up at random spots and spread out as they fade
      if (uRain > .01) {
        float rip = 0.;
        for (int k = 0; k < 3; k++) {
          float fk = float(k);
          vec2 q = vWorld.xz * (1.6 + fk * .9) + fk * 17.3;
          vec2 cell = floor(q), fq = fract(q) - .5;
          float h = hash(cell + fk * 3.1);
          vec2 c = vec2(hash(cell + 1.7), hash(cell + 5.3)) - .5;
          float ph = fract(time * (1.1 + h * .7) + h * 7.);
          float d = length(fq - c * .6), r = ph * .42;
          rip += smoothstep(.04, .0, abs(d - r)) * (1. - ph) * step(.25, h);
        }
        col = mix(col, vec3(1.), clamp(rip, 0., 1.) * .5 * uRain);
      }

      // foam: a broken white edge hugging whatever the water touches
      float edge = 1.0 - smoothstep(0.0, .38 + .12 * sin(time * 1.6 + vWorld.x * .9 + vWorld.z * .7), diff);
      float f1 = step(.5, edge * (.75 + .6 * n));
      // little wave lines lapping toward the shore
      float lap = fract(diff * 1.1 - time * .35);
      float f2 = step(.9, lap) * (1.0 - smoothstep(.5, 1.6, diff)) * step(.45, n);
      float fm = max(f1, f2 * .85);
      col = mix(col, foam, fm);
      float alpha = mix(mix(.72, .93, smoothstep(0.0, 3.0, diff)), 1.0, fm);

      float fogF = smoothstep(fogNear, fogFar, length(cameraPosition - vWorld));
      gl_FragColor = vec4(mix(col, fogColor, fogF), alpha);
    }`
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 120, 120), waterMat);
water.rotation.x = -Math.PI / 2; water.position.y = -1.05; scene.add(water);
const horizon = new THREE.Mesh(new THREE.RingGeometry(119, 400, 48), new THREE.MeshBasicMaterial({ color: '#4f9fae' }));
horizon.rotation.x = -Math.PI / 2; horizon.position.y = -1.08; scene.add(horizon);   // flat far sea beyond the waves (fog-tinted)
let waterTime = 0;

// lotus pads and blossoms, bobbing on the waves
const floaters = [];
const petalMat = mat('#f4b6c8'), petalTip = mat('#fbe3ea'), heartMat = mat('#f2cf6b');
function lotusFlower() {
  const f = new THREE.Group();
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 6; k++) {
    const pt = mesh(new THREE.ConeGeometry(.075, .26 - ring * .05, 4), ring ? petalTip : petalMat);
    const a = k / 6 * Math.PI * 2 + ring * .5;
    pt.position.set(Math.cos(a) * (.09 - ring * .04), .1, Math.sin(a) * (.09 - ring * .04));
    pt.rotation.set(Math.sin(a) * (.7 - ring * .3), 0, -Math.cos(a) * (.7 - ring * .3));
    f.add(pt);
  }
  f.add(mesh(new THREE.CylinderGeometry(.05, .05, .05, 8), heartMat, 0, .1, 0));
  return f;
}
for (let i = 0; i < 34; i++) {
  const a = hash(i + 40) * Math.PI * 2, r = 12.9 + Math.pow(hash(i + 80), 1.6) * 9;
  const g = new THREE.Group(), pr = .3 + hash(i) * .25;
  const pad = mesh(new THREE.CylinderGeometry(pr, pr, .03, 12, 1, false, 0, Math.PI * 1.8), mat(i % 3 ? '#79a860' : '#6a9a54'));
  pad.castShadow = false; g.add(pad);
  if (hash(i + 7) < .4) { const fl = lotusFlower(); fl.position.set(pr * .2, 0, 0); fl.scale.setScalar(.9 + hash(i + 9) * .5); g.add(fl); }
  g.position.set(Math.cos(a) * r, -1.02, Math.sin(a) * r); g.rotation.y = hash(i + 3) * 6;
  g.userData.ph = hash(i + 11) * 6; scene.add(g); floaters.push(g);
}

// ----- field -----
const FIELD = new THREE.Vector3(-2.4, 0, .9);
const GH = new THREE.Vector3(-2.4, 0, -8.4);             // greenhouse, behind the field
const SOIL_DRY = '#94694a', SOIL_WET = '#5c3f2d', OVERGROWN = '#6e8a4a';   // mossy, unworked earth
const clickables = [];
const plotViews = [];
const OFFS = [[-.38, -.38], [.38, -.38], [-.38, .38], [.38, .38]];
// ----- overgrown beds: thorny brambles with berries, a mossy boulder, a fallen branch and tangled roots -----
const brambleLeafMat = seeThrough(new THREE.MeshStandardMaterial({ color: '#4f7f3a', roughness: .9, flatShading: true }));
const caneMat = mat('#6b5140'), thornMat = mat('#c9b58a'), woodMat = mat('#7a5a3e'), rootMat = mat('#5e4633');
const berryMats = [mat('#3b1f3a'), mat('#5a2346'), mat('#8a2c44')];
const bramBerries = [], bramRocks = [];
const leafClumpGeo = new THREE.IcosahedronGeometry(.055, 0), thornGeo = new THREE.ConeGeometry(.009, .035, 3), berryGeo = new THREE.SphereGeometry(.024, 6, 5);
const capGeo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * .34);
const V3b = (x, y, z) => new THREE.Vector3(x, y, z);
function buildBrambles(deco, i) {
  const R = n => hash(i * 31 + n * 7.3);
  const G = .22;                                                    // top of the soil
  // mossy boulder in one corner
  const slots = [[-.42, -.4], [.42, -.38], [-.38, .42], [.4, .4]], rs = Math.floor(R(1) * 4), [bx, bz] = slots[rs];
  const br = .2 + R(2) * .09, rock = mesh(new THREE.DodecahedronGeometry(br, 1), mat('#9a958c'), bx, G + br * .5, bz);
  rock.scale.set(1.2, .78, 1); rock.rotation.y = R(3) * 6; deco.add(rock);
  const moss = mesh(capGeo, mat('#557f40'), 0, br * .12, 0); moss.scale.set(br * 1.02, br * .6, br * 1.02); rock.add(moss);
  const snow = mesh(capGeo, mat('#f4f8fa'), 0, br * .22, 0); snow.scale.setScalar(br * 1.05); snow.visible = false; rock.add(snow);
  bramRocks.push({ moss, snow });
  // bramble clumps: arching thorny canes, leaves along them, berries near the tips
  const clumps = slots.filter((_, k) => k !== rs).slice(0, 2 + Math.floor(R(4) * 2));
  clumps.forEach(([cx, cz], c) => {
    const cl = new THREE.Group(); cl.position.set(cx * .85, G, cz * .85); cl.rotation.y = R(10 + c) * 6; deco.add(cl);
    cl.add(mesh(new THREE.IcosahedronGeometry(.15, 0), brambleLeafMat, 0, .06, 0)).scale.set(1, .55, 1);
    const canes = 5 + Math.floor(R(20 + c) * 3);
    for (let k = 0; k < canes; k++) {
      const a = k / canes * Math.PI * 2 + R(30 + c * 9 + k), h = .3 + R(40 + k + c) * .22, reach = .28 + R(50 + k) * .14;
      const dx = Math.cos(a), dz = Math.sin(a);
      const curve = new THREE.QuadraticBezierCurve3(V3b(0, 0, 0), V3b(dx * .12, h * 1.5, dz * .12), V3b(dx * reach, .03, dz * reach));
      cl.add(mesh(new THREE.TubeGeometry(curve, 10, .012, 4), caneMat));
      [.3, .52, .74].forEach((t, j) => {                             // thorns
        const pt = curve.getPoint(t), th = mesh(thornGeo, thornMat, pt.x, pt.y, pt.z);
        th.rotation.set(j % 2 ? .9 : -.9, a, 0); th.castShadow = false; cl.add(th);
      });
      [.42, .66].forEach(t => {                                       // leaf clusters
        const pt = curve.getPoint(t), lf = mesh(leafClumpGeo, brambleLeafMat, pt.x + dz * .03, pt.y + .02, pt.z - dx * .03);
        lf.scale.set(1, .55, 1.2); lf.rotation.y = a; cl.add(lf);
      });
      if (R(60 + k + c * 5) < .7) {                                   // a couple of berries near the tip
        const pt = curve.getPoint(.82);
        for (let b = 0; b < 2; b++) {
          const be = mesh(berryGeo, berryMats[(k + b) % 3], pt.x + (b - .5) * .04, pt.y + .02 + b * .02, pt.z + (b - .5) * .03);
          be.castShadow = false; cl.add(be); bramBerries.push(be);
        }
      }
    }
  });
  // a fallen branch lying across the bed
  const ba = R(70) * Math.PI, branch = mesh(new THREE.CylinderGeometry(.035, .05, 1.05, 7), woodMat, (R(71) - .5) * .2, G + .04, (R(72) - .5) * .2);
  branch.rotation.set(0, ba, Math.PI / 2); branch.rotation.order = 'YZX'; deco.add(branch);
  const twig = mesh(new THREE.CylinderGeometry(.012, .02, .3, 5), woodMat, 0, .18, .05); twig.rotation.x = .9; branch.add(twig);
  // tangled roots creeping from the boulder
  for (let k = 0; k < 3; k++) {
    const a = R(80 + k) * Math.PI * 2, ex = bx + Math.cos(a) * .45, ez = bz + Math.sin(a) * .45;
    const curve = new THREE.QuadraticBezierCurve3(V3b(bx, G + .02, bz), V3b((bx + ex) / 2 + .1, G + .06, (bz + ez) / 2), V3b(Math.max(-.75, Math.min(.75, ex)), G + .005, Math.max(-.75, Math.min(.75, ez))));
    deco.add(mesh(new THREE.TubeGeometry(curve, 8, .014, 4), rootMat));
  }
  // a few tough weeds
  for (let k = 0; k < 4; k++) {
    const h = .18 + R(90 + k) * .16, wd = mesh(new THREE.ConeGeometry(.05, h, 4), mat(k % 2 ? '#6c9a52' : '#7fae5e'), (R(95 + k) - .5) * 1.3, G + h / 2, (R(99 + k) - .5) * 1.3);
    wd.rotation.z = (R(103 + k) - .5) * .5; deco.add(wd);
  }
}

for (let i = 0; i < PLOTS; i++) {
  const r = Math.floor(i / GRID), c = i % GRID, j = i - 16;
  const g = new THREE.Group();
  if (i < 16) g.position.set(FIELD.x + (c - 1.5) * SPACING, 0, FIELD.z + (r - 1.5) * SPACING);
  else g.position.set(GH.x + ((j % 2) - .5) * SPACING, 0, GH.z + (Math.floor(j / 2) - .5) * SPACING);
  g.userData = { kind: 'plot', i };
  const soilMat = new THREE.MeshStandardMaterial({ color: SOIL_DRY, roughness: 1, flatShading: true });
  const soil = mesh(new THREE.BoxGeometry(1.62, .24, 1.62), soilMat, 0, .1, 0);
  g.add(soil);
  // furrow ridges
  const ridges = new THREE.Group();
  for (const dz of [-.38, .38]) {
    const rd = mesh(new THREE.BoxGeometry(1.4, .07, .34), soilMat, 0, .25, dz); ridges.add(rd);
  }
  g.add(ridges);
  const holder = new THREE.Group(); holder.position.y = .27; g.add(holder);
  const deco = new THREE.Group(); g.add(deco);
  buildBrambles(deco, i);
  scene.add(g); if (i < 16) clickables.push(g);        // greenhouse beds become clickable once it's built
  plotViews.push({ g, soil, soilMat, ridges, holder, deco });
}

// fence around the back and sides of the field
(function fence() {
  const half = 2 * SPACING + .15, wood = mat('#b08a61');
  const pts = [];
  const x0 = FIELD.x - half, x1 = FIELD.x + half, z0 = FIELD.z - half, z1 = FIELD.z + half;
  const seg = (ax, az, bx, bz, n) => { for (let k = 0; k <= n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); };
  const lines = [[x0, z1 - 1.2, x0, z0, 5], [x0, z0, x1, z0, 6], [x1, z0, x1, z1 - 1.2, 5]];
  for (const [ax, az, bx, bz, n] of lines) {
    seg(ax, az, bx, bz, n);
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
    for (const y of [.35, .7]) {
      const rail = box(len, .08, .08, wood, (ax + bx) / 2, y, (az + bz) / 2);
      rail.rotation.y = -ang; scene.add(rail);
    }
  }
  pts.forEach(([x, z]) => scene.add(box(.14, .95, .14, wood, x, .47, z)));
})();

// ----- barn -----
const barn = new THREE.Group();
(function buildBarn() {
  const red = '#b95d46', trim = '#f6efe2';
  barn.add(box(3.4, 2.3, 2.9, red, 0, 1.15, 0));
  const shape = new THREE.Shape(); shape.moveTo(-1.95, 0); shape.lineTo(1.95, 0); shape.lineTo(0, 1.5); shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false }); roofGeo.translate(0, 0, -1.6);
  barn.add(mesh(roofGeo, mat('#6b4a3d'), 0, 2.3, 0));
  const barnSnow = mesh(roofGeo, mat('#f4f8fa'), 0, 2.36, 0); barnSnow.scale.set(1.03, 1.02, 1.02); barnSnow.visible = false; barn.add(barnSnow); barn.userData.snow = barnSnow;
  const gable = new THREE.Shape(); gable.moveTo(-1.7, 0); gable.lineTo(1.7, 0); gable.lineTo(0, 1.3); gable.closePath();
  const gGeo = new THREE.ExtrudeGeometry(gable, { depth: 2.9, bevelEnabled: false }); gGeo.translate(0, 0, -1.45);
  barn.add(mesh(gGeo, mat(red), 0, 2.3, 0));
  // door with X brace
  barn.add(box(1.5, 1.7, .08, '#8e4535', 0, .85, 1.47));
  barn.add(box(1.6, .1, .1, trim, 0, 1.72, 1.5));
  for (const s of [-1, 1]) {
    barn.add(box(.1, 1.7, .1, trim, s * .77, .85, 1.5));
    const brace = box(.09, 2.2, .06, trim, 0, .85, 1.53); brace.rotation.z = s * .72; barn.add(brace);
  }
  // loft window with hanging garlic braid
  barn.add(box(.8, .6, .08, '#4a3a33', 0, 2.75, 1.47));
  barn.add(box(.95, .1, .1, trim, 0, 3.1, 1.5));
  for (let k = 0; k < 5; k++) barn.add(mesh(new THREE.SphereGeometry(.1, 6, 5), mat('#f1e7ee'), .9, 2.1 - k * .17, 1.52));
  barn.add(box(.03, 1, .03, '#d9c08a', .9, 1.9, 1.52));
  // corner trims
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) barn.add(box(.12, 2.3, .12, trim, sx * 1.7, 1.15, sz * 1.45));
  // hay bale
  const hay = mesh(new THREE.CylinderGeometry(.42, .42, .8, 10), mat('#e2c36d'), -2.2, .42, 1.1); hay.rotation.z = Math.PI / 2; barn.add(hay);
})();
barn.position.set(6.2, 0, -3.4); barn.rotation.y = -.55;
barn.userData.kind = 'barn'; scene.add(barn); clickables.push(barn);

// ----- market stall -----
function labelTexture(text, sub) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const c = cv.getContext('2d');
  c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 512, 160);
  c.strokeStyle = '#3d302a'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 150);
  c.fillStyle = '#6c4581'; c.font = '700 64px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText(text, 256, 82);
  c.fillStyle = '#6e5f55'; c.font = '500 34px Fredoka, sans-serif'; c.fillText(sub, 256, 130);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
const stall = new THREE.Group();
let signMesh;
(function buildStall() {
  const wood = '#c49664', dark = '#8e6843';
  stall.add(box(2.6, .9, 1.1, wood, 0, .45, 0));
  stall.add(box(2.7, .1, 1.2, dark, 0, .92, 0));
  for (const sx of [-1.2, 1.2]) for (const sz of [-.5, .5]) stall.add(box(.12, 2.4, .12, dark, sx, 1.2, sz));
  for (let k = 0; k < 6; k++) {
    const s = box(.46, .07, 1.5, k % 2 ? '#f5efe2' : '#8a5fa0', -1.15 + k * .46, 2.45, .05);
    s.rotation.x = .28; stall.add(s);
  }
  // baskets of garlic on the counter
  for (const bx of [-.7, .7]) {
    stall.add(mesh(new THREE.CylinderGeometry(.38, .3, .25, 10), mat('#b98653'), bx, 1.1, .1));
    for (let k = 0; k < 6; k++) {
      const b = mesh(new THREE.SphereGeometry(.12, 7, 6), mat('#f3eaf1'), bx + Math.cos(k) * .18, 1.28 + (k % 2) * .06, .1 + Math.sin(k) * .18);
      b.scale.y = .8; stall.add(b);
    }
  }
  signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .5), new THREE.MeshBasicMaterial({ map: labelTexture('GARLIC', 'fresh from the field') }));
  signMesh.position.set(0, .5, .56); stall.add(signMesh);
  // crates
  stall.add(box(.6, .45, .6, dark, 1.75, .23, .4));
  stall.add(box(.5, .4, .5, wood, 1.65, .65, .35));
})();
stall.position.set(4.6, 0, 4.6); stall.rotation.y = -.35;
stall.userData = { kind: 'market' }; scene.add(stall); clickables.push(stall);

// ----- cat -----
const cat = new THREE.Group(), catTail = new THREE.Group();
(function buildCat() {
  const fur = '#8d8781', belly = '#e9e1d6';
  cat.add(box(.55, .3, .28, fur, 0, .22, 0));
  cat.add(box(.3, .27, .27, fur, .34, .45, 0));
  cat.add(box(.1, .1, .2, belly, .5, .4, 0));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(.06, .12, 4), mat(fur), .34, .63, s * .08); ear.rotation.y = Math.PI / 4; cat.add(ear);
    cat.add(box(.04, .04, .02, '#3d302a', .49, .49, s * .07));
    cat.add(box(.08, .1, .08, fur, .18, .05, s * .09));
    cat.add(box(.08, .1, .08, fur, -.18, .05, s * .09));
  }
  const tail = box(.07, .45, .07, fur, 0, .22, 0); catTail.add(tail);
  catTail.position.set(-.27, .25, 0); catTail.rotation.z = .6; cat.add(catTail);
})();
cat.position.set(3.55, .1, 3.35); cat.rotation.y = .9;
cat.userData = { kind: 'cat' }; scene.add(cat); clickables.push(cat);

// ----- trees, flowers, path -----
const blocked = [[barn.position.x, barn.position.z, 3.6], [stall.position.x, stall.position.z, 2.6], [FIELD.x, FIELD.z, 5.2], [GH.x, GH.z, 3.9], [7.9, .9, 1], [.4, 7.4, 1.2], [3.0, -6.1, 2.3]];
const isFree = (x, z, pad = 0) => blocked.every(([bx, bz, r]) => Math.hypot(x - bx, z - bz) > r + pad);
const trees = [];
for (let k = 0; k < 16; k++) {
  const a = (k / 16) * Math.PI * 2 + hash(k) * .3, r = 9.3 + hash(k + 20) * 1.8;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (!isFree(x, z, .6) || Math.abs(Math.atan2(Math.sin(a - 1.02), Math.cos(a - 1.02))) < .75) continue;  // keep the view from the camera clear
  const t = new THREE.Group(), s = .8 + hash(k + 50) * .5;
  t.add(mesh(new THREE.CylinderGeometry(.14, .2, 1.1, 6), mat('#7a5a3e'), 0, .55, 0));
  const lm = seeThrough(new THREE.MeshStandardMaterial({ color: '#6f9e58', roughness: .92, flatShading: true }));   // recoloured each season
  t.add(mesh(new THREE.IcosahedronGeometry(.95, 0), lm, 0, 1.65, 0));
  t.add(mesh(new THREE.IcosahedronGeometry(.65, 0), lm, .1, 2.35, .05));
  const snow = new THREE.Group(); snow.visible = false; t.add(snow);
  for (const [r, y, dx] of [[.8, 2.05, 0], [.5, 2.72, .1]]) { const c = mesh(new THREE.SphereGeometry(r, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.6), mat('#f4f8fa'), dx, y, .05); c.scale.y = .55; snow.add(c); }
  const bloom = new THREE.Group(); bloom.visible = false; t.add(bloom);
  for (let j = 0; j < 9; j++) { const a2 = j * 2.4, y2 = 1.5 + (j % 3) * .35; bloom.add(mesh(new THREE.SphereGeometry(.09, 5, 4), mat('#f7c6d6'), Math.cos(a2) * .82, y2, Math.sin(a2) * .82)); }
  t.userData = { lm, snow, bloom, k };
  t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = hash(k) * 6;
  scene.add(t); trees.push(t);
}
const flowerCols = ['#c9a8dc', '#f6f0e4', '#f2c65f', '#ef9fb0'], flowers = [];
for (let k = 0; k < 70; k++) {
  const a = hash(k + 300) * Math.PI * 2, r = 2 + Math.sqrt(hash(k + 400)) * 9.3;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (!isFree(x, z, .2)) continue;
  const fl = new THREE.Group(); fl.position.set(x, 0, z); fl.userData.k = k; scene.add(fl); flowers.push(fl);
  fl.add(mesh(new THREE.CylinderGeometry(.015, .015, .22, 3), mat('#5f8a48'), 0, .11, 0));
  fl.add(mesh(new THREE.SphereGeometry(.07, 6, 4), mat(flowerCols[k % 4]), 0, .24, 0));
}
// ----- windy grass: ~800 tufts of three blades, one instanced draw, swaying in a rolling breeze -----
const openGround = (x, z, pad) => isFree(x, z, pad) && Math.hypot(x, z) < 11.2 &&
  Math.hypot(x + 8.4, z + 3.8) > 1.2 && Math.hypot(x + 8.2, z - 2.6) > 1.2;                     // not in the well or water tower
const tuftGeo = (() => {
  const pos = [], m = new THREE.Matrix4(), e = new THREE.Euler();
  [[0, 0, .24, 0, .06], [.07, .04, .19, 2.1, .045], [-.06, .05, .17, 4.2, .045]].forEach(([x, z, h, rot, r]) => {
    const c = new THREE.ConeGeometry(r, h, 4).toNonIndexed(); c.translate(0, h / 2, 0);
    c.applyMatrix4(m.makeRotationFromEuler(e.set(Math.cos(rot) * .22, rot, Math.sin(rot) * .22))); c.translate(x, 0, z);
    pos.push(...c.attributes.position.array);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
})();
const WIND = { uTime: { value: 0 }, uWind: { value: 1 } };
const grassMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .92, flatShading: true });
grassMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, WIND);
  sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 wpos = instanceMatrix * vec4(position, 1.);
    float hgt = position.y / .25;
    float gust = sin(uTime * 1.7 + wpos.x * .55 + wpos.z * .35) * .6 + sin(uTime * 3.3 + wpos.x * 1.9 - wpos.z * 1.3) * .25;
    transformed.x += gust * .07 * uWind * hgt * hgt;
    transformed.z += gust * .03 * uWind * hgt * hgt;`);
};
const GRASS_N = 200, grass = new THREE.InstancedMesh(tuftGeo, grassMat, GRASS_N), grassSeeds = [];
{
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let c = 0; c < 80 && n < GRASS_N; c++) {                       // ~25 small patches of 5–9 tufts
    const a = hash(c + 1200) * Math.PI * 2, r = 2.5 + Math.sqrt(hash(c + 1201)) * 8.6, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (!openGround(cx, cz, .5)) continue;
    const count = 5 + Math.floor(hash(c + 1202) * 5);
    for (let j = 0; j < count && n < GRASS_N; j++) {
      const aa = hash(c * 13 + j) * 6.28, rr = Math.sqrt(hash(c * 7 + j + 3)) * .55, x = cx + Math.cos(aa) * rr, z = cz + Math.sin(aa) * rr;
      if (!openGround(x, z, .05)) continue;
      const size = .8 + hash(c * 5 + j + 9) * .6;
      m4.compose(ps.set(x, 0, z), q.setFromAxisAngle(up, hash(c + j * 3) * 6.28), sc.set(size, size, size));
      grass.setMatrixAt(n, m4); grassSeeds.push(hash(c * 11 + j)); n++;
    }
    if (grassSeeds.length && c > 0 && n >= 180) break;
  }
  grass.count = n;
}
grass.receiveShadow = true; scene.add(grass);
function tintGrass(season) {
  const base = new THREE.Color(SEASON_LOOK[season].grass), c = new THREE.Color();
  const deep = new THREE.Color(season === 'Winter' ? '#b9cdd2' : season === 'Autumn' ? '#8f9a4e' : '#5f9a45');
  for (let k = 0; k < grass.count; k++) grass.setColorAt(k, c.copy(base).lerp(deep, .45 + grassSeeds[k] * .25));
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}


// ----- rocks: low-poly boulders and pebble clusters, mossy in the warm months, snow-capped in winter -----
const rocks = [];
for (let k = 0, placed = 0; k < 160 && placed < 14; k++) {
  const a = hash(k + 1500) * Math.PI * 2, r = 2 + Math.sqrt(hash(k + 1501)) * 9.2, x = Math.cos(a) * r, z = Math.sin(a) * r;
  const big = hash(k + 1502) < .45, size = big ? .28 + hash(k + 1503) * .3 : .08 + hash(k + 1503) * .12;
  if (!openGround(x, z, size + .2)) continue;
  placed++;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = hash(k + 1504) * 6.28;
  const grey = ['#a39f96', '#8f8a82', '#b5afa3', '#9a958c'][k % 4];
  const main = mesh(new THREE.DodecahedronGeometry(size, 0), mat(grey), 0, size * .45, 0); main.scale.set(1, .7 + hash(k + 1505) * .3, .85); g.add(main);
  if (big) for (let j = 0; j < 2; j++) g.add(mesh(new THREE.DodecahedronGeometry(size * .35, 0), mat(grey), (j ? 1 : -1) * size * .9, size * .15, size * .4));
  const moss = mesh(new THREE.SphereGeometry(size * .8, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2.6), mat('#6f9e58'), 0, size * .62, 0); moss.scale.y = .45; moss.visible = false; g.add(moss);
  const snowCap = mesh(new THREE.SphereGeometry(size * .85, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2.6), mat('#f4f8fa'), 0, size * .66, 0); snowCap.scale.y = .5; snowCap.visible = false; g.add(snowCap);
  g.userData = { moss, snowCap, mossy: big && hash(k + 1506) < .6 };
  scene.add(g); rocks.push(g);
}

for (let k = 0; k < 9; k++) {   // stepping stones: field → stall
  const t = k / 8, x = FIELD.x + 3.5 + t * 3.5 + Math.sin(k) * .2, z = FIELD.z + 4 + t * 1.2;
  const st = mesh(new THREE.CylinderGeometry(.3 + hash(k) * .1, .32, .06, 7), mat('#cbc3b3'), x, .03, z);
  scene.add(st);
}
// well — a quiet landmark
const wellG = new THREE.Group();
(function well() {
  const w = wellG;
  w.add(mesh(new THREE.CylinderGeometry(.7, .75, .7, 10, 1, true), mat('#b3aca0', { side: THREE.DoubleSide }), 0, .35, 0));
  w.add(mesh(new THREE.CylinderGeometry(.6, .6, .05, 10), mat('#5c8f98'), 0, .45, 0));
  for (const s of [-1, 1]) w.add(box(.1, 1.5, .1, '#8e6843', s * .65, .9, 0));
  const roof = mesh(new THREE.ConeGeometry(1, .6, 4), mat('#6b4a3d'), 0, 1.9, 0); roof.rotation.y = Math.PI / 4; w.add(roof);
  const wsnow = mesh(new THREE.ConeGeometry(1.04, .5, 4), mat('#f4f8fa'), 0, 1.99, 0); wsnow.rotation.y = Math.PI / 4; wsnow.visible = false; w.add(wsnow); w.userData_snow = wsnow;
  const axle = mesh(new THREE.CylinderGeometry(.06, .06, 1.3, 8), mat('#7a5a3e'), 0, 1.45, 0); axle.rotation.z = Math.PI / 2; w.add(axle);
  const handle = new THREE.Group(); handle.position.set(.7, 1.45, 0); w.add(handle);
  handle.add(box(.04, .3, .04, '#5a5f66', 0, -.15, 0)); handle.add(box(.04, .04, .18, '#c0392b', 0, -.3, .09));
  const rope = mesh(new THREE.CylinderGeometry(.012, .012, 1, 4), mat('#d9ccb0'), 0, 0, 0); w.add(rope);
  const bucket = new THREE.Group(); w.add(bucket);
  bucket.add(mesh(new THREE.CylinderGeometry(.14, .11, .2, 10), mat('#8a6a48'), 0, 0, 0));
  bucket.add(mesh(new THREE.TorusGeometry(.14, .012, 4, 10, Math.PI), mat('#5a5f66'), 0, .1, 0));
  w.userData = { kind: 'well', bucket, rope, handle };
  w.position.set(-8.4, 0, -3.8); scene.add(w);
})();

// ----- clouds -----
const clouds = [];
for (let k = 0; k < 6; k++) {
  const c = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: .92 });
  for (let j = 0; j < 4; j++) {
    const s = mesh(new THREE.IcosahedronGeometry(.9 + hash(k * 4 + j) * .7, 0), m, j * 1.1 - 1.6, hash(j + k) * .5, hash(j * k + 2) * .8);
    s.castShadow = false; c.add(s);
  }
  c.position.set(-30 + k * 11, 9 + hash(k) * 4, -12 + hash(k + 9) * 22); c.userData.speed = .25 + hash(k + 1) * .35;
  c.userData.mat = m; scene.add(c); clouds.push(c);
}

// ----- rain -----
// falling snow for winter
const FLAKES = 900, snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(FLAKES * 3);
for (let k = 0; k < FLAKES; k++) snowPos.set([(Math.random() - .5) * 34, Math.random() * 16, (Math.random() - .5) * 34], k * 3);
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowfall = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: .09, transparent: true, opacity: .9, depthWrite: false }));
snowfall.visible = false; scene.add(snowfall);
// fallen leaves for autumn
const leafLitter = new THREE.Group(); leafLitter.visible = false; scene.add(leafLitter);
for (let k = 0; k < 90; k++) {
  const a = hash(k + 700) * Math.PI * 2, r = 1.5 + Math.sqrt(hash(k + 701)) * 10;
  const lf = new THREE.Mesh(new THREE.CircleGeometry(.07 + hash(k + 702) * .05, 5), mat(['#d9822b', '#c9541f', '#e8b43a', '#a8612a'][k % 4], { side: THREE.DoubleSide }));
  lf.rotation.set(-Math.PI / 2, 0, hash(k) * 6); lf.scale.y = .6; lf.position.set(Math.cos(a) * r, .015, Math.sin(a) * r); leafLitter.add(lf);
}
// rain hitting the ground: splash rings that spread and fade, droplets that bounce up, and puddles that fill
const splashGeo = new THREE.RingGeometry(.02, .045, 12), splashes = [];
for (let k = 0; k < 80; k++) {
  const m = new THREE.Mesh(splashGeo, new THREE.MeshBasicMaterial({ color: '#eef7fb', transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); splashes.push({ m, life: 0 });
}
const DROPLETS = 240, dropGeo = new THREE.BufferGeometry(), dropPos = new Float32Array(DROPLETS * 3).fill(-100), dropVel = new Float32Array(DROPLETS * 3), dropLife = new Float32Array(DROPLETS);
dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
const droplets = new THREE.Points(dropGeo, new THREE.PointsMaterial({ color: '#e4f4fa', size: .045, transparent: true, opacity: .9, depthWrite: false }));
droplets.frustumCulled = false; scene.add(droplets);
const puddles = [];
for (let k = 0; k < 12; k++) {
  const a = hash(k + 900) * Math.PI * 2, r = 2.5 + hash(k + 901) * 7.5, pud = new THREE.Mesh(new THREE.CircleGeometry(.35 + hash(k + 902) * .35, 18),
    new THREE.MeshStandardMaterial({ color: '#7fa3ad', roughness: .08, metalness: .4, transparent: true, opacity: 0, depthWrite: false }));
  pud.rotation.x = -Math.PI / 2; pud.scale.set(1, .6 + hash(k) * .4, 1); pud.position.set(Math.cos(a) * r, .012, Math.sin(a) * r); pud.visible = false;
  scene.add(pud); puddles.push(pud);
}
let wetness = 0, dropNext = 0;
const grassBase = new THREE.Color('#9dc47c');
// where a drop lands: soil top on a bed, ground elsewhere; nothing inside the greenhouse or out over the sea
function landHeight(x, z) {
  if (Math.hypot(x, z) > 11.5) return null;
  if (S.buildings.greenhouse && Math.abs(x - GH.x) < 2.45 && Math.abs(z - GH.z) < 2.45) return null;
  for (const v of plotViews) if (v.g.visible && Math.abs(x - v.g.position.x) < .8 && Math.abs(z - v.g.position.z) < .8) return .226;
  return .012;
}
function updateRainFX(dt) {
  const raining = rainMix > .25 && lookSeason !== 'Winter' && fxAmount() > 0;
  wetness += ((raining ? 1 : 0) - wetness) * Math.min(1, dt * (raining ? .12 : .05));   // puddles fill slowly and dry slower
  island.material[1].color.copy(grassBase).multiplyScalar(1 - wetness * .18);
  puddles.forEach(p => { p.visible = wetness > .02; p.material.opacity = wetness * .55; });
  if (raining) {
    let n = Math.floor(dt * 70 * rainMix * fxAmount() + Math.random());
    while (n-- > 0) {
      const x = view.target.x + (Math.random() - .5) * 18, z = view.target.z + (Math.random() - .5) * 18, y = landHeight(x, z);
      if (y === null) continue;
      const sp = splashes.find(q => q.life <= 0); if (!sp) break;
      sp.life = .35; sp.m.visible = true; sp.m.position.set(x, y, z);
      for (let j = 0; j < 2; j++) {
        const o = dropNext * 3; dropNext = (dropNext + 1) % DROPLETS;
        dropPos[o] = x; dropPos[o + 1] = y + .01; dropPos[o + 2] = z;
        dropVel[o] = (Math.random() - .5) * .8; dropVel[o + 1] = .7 + Math.random() * .7; dropVel[o + 2] = (Math.random() - .5) * .8;
        dropLife[o / 3] = .45;
      }
    }
  }
  splashes.forEach(sp => {
    if (sp.life <= 0) return;
    sp.life -= dt; const k = 1 - Math.max(0, sp.life) / .35;
    sp.m.scale.setScalar(1 + k * 2.6); sp.m.material.opacity = (1 - k) * .75;
    if (sp.life <= 0) sp.m.visible = false;
  });
  let any = false;
  for (let k = 0; k < DROPLETS; k++) {
    if (dropLife[k] <= 0) continue;
    any = true; const o = k * 3;
    dropLife[k] -= dt; dropVel[o + 1] -= 9 * dt;
    dropPos[o] += dropVel[o] * dt; dropPos[o + 1] += dropVel[o + 1] * dt; dropPos[o + 2] += dropVel[o + 2] * dt;
    if (dropLife[k] <= 0) dropPos[o + 1] = -100;
  }
  if (any || raining) dropGeo.attributes.position.needsUpdate = true;
}
const DROPS = 700;
const rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(DROPS * 6);
for (let k = 0; k < DROPS; k++) {
  const x = (Math.random() - .5) * 34, y = Math.random() * 18, z = (Math.random() - .5) * 34;
  rainPos.set([x, y, z, x + .06, y + .45, z], k * 6);
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#e8f3f6', transparent: true, opacity: .6 }));
rain.visible = false; scene.add(rain);

// ----- protective upgrades (hidden until bought) -----
const upModels = {};
(function buildUpgrades() {
  const t = new THREE.Group(), wood = '#9c7650';
  for (const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) {
    const leg = box(.14, 3, .14, wood, x, 1.5, z); leg.rotation.set(z * -.08, 0, x * .08); t.add(leg);
  }
  t.add(box(1.5, .1, 1.5, wood, 0, 2.9, 0));
  t.add(mesh(new THREE.CylinderGeometry(.85, .85, 1.3, 12), mat('#b08a61'), 0, 3.6, 0));
  for (const y of [3.2, 4]) t.add(mesh(new THREE.CylinderGeometry(.88, .88, .08, 12), mat('#5a4a40'), 0, y, 0));
  t.add(mesh(new THREE.ConeGeometry(1.05, .7, 12), mat('#6b4a3d'), 0, 4.6, 0));
  t.add(box(.1, 2.6, .1, '#5a4a40', .8, 2.2, 0));
  t.position.set(-8.2, 0, 2.6); upModels.tower = t;

  const n = new THREE.Group(), half = 2 * SPACING + .4, NH = 2.6;
  const span = (a, b, r, m) => {                     // a cylinder from point a to point b
    const d = new THREE.Vector3().subVectors(b, a), c = mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), m);
    c.position.copy(a).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); n.add(c); return c;
  };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), steel = mat('#5a5f66'), rope = mat('#d9ccb0');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    n.add(mesh(new THREE.CylinderGeometry(.055, .08, NH, 8), mat('#8a6a48'), x * half, NH / 2, z * half));      // timber pole
    n.add(mesh(new THREE.CylinderGeometry(.12, .14, .16, 8), mat('#9a948a'), x * half, .08, z * half));          // stone footing
    n.add(mesh(new THREE.CylinderGeometry(.07, .07, .08, 8), steel, x * half, NH - .12, z * half));               // steel collar
    n.add(mesh(new THREE.SphereGeometry(.075, 8, 6), mat('#c9b27a'), x * half, NH + .05, z * half));             // brass cap
    if (x && z) span(V3(x * half, NH - .15, z * half), V3(x * (half + .9), .02, z * (half + .9)), .012, rope);      // guy lines to stakes
    if (x && z) n.add(mesh(new THREE.ConeGeometry(.05, .18, 4), mat('#6b4f36'), x * (half + .9), .06, z * (half + .9)));
  }
  for (const [x1, z1, x2, z2] of [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]])
    span(V3(x1 * half, NH, z1 * half), V3(x2 * half, NH, z2 * half), .014, steel);                                // taut top cables
  n.add(box(half * 2 + .2, .12, .14, '#7a5a3e', 0, NH - .02, -half - .02));                                   // back beam the net rolls onto
  const crank = new THREE.Group(); crank.position.set(half + .12, NH - .05, -half);
  crank.add(mesh(new THREE.TorusGeometry(.12, .015, 5, 14), steel)); crank.add(mesh(new THREE.CylinderGeometry(.015, .015, .14, 5), mat('#c0392b'), .12, 0, .07));
  crank.rotation.y = Math.PI / 2; n.add(crank); n.userData.crank = crank;
  // netting: a soft diamond mesh that sags a little between the cables
  const nc = document.createElement('canvas'); nc.width = nc.height = 64; const x = nc.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 32); x.lineTo(32, 0); x.lineTo(64, 32); x.lineTo(32, 64); x.closePath(); x.stroke();
  const netTex = new THREE.CanvasTexture(nc); netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(9, 9);
  const netGeo = new THREE.PlaneGeometry(half * 2, half * 2, 16, 16), np = netGeo.attributes.position;
  for (let k = 0; k < np.count; k++) { const u = np.getX(k) / half, v = np.getY(k) / half; np.setZ(k, -.3 * (1 - u * u) * (1 - v * v)); }
  netGeo.computeVertexNormals();
  const net = new THREE.Mesh(netGeo, new THREE.MeshBasicMaterial({ map: netTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: .05 }));
  const netPiv = new THREE.Group(); netPiv.position.set(0, NH, -half); n.add(netPiv);
  net.rotation.x = -Math.PI / 2; net.position.set(0, 0, half); netPiv.add(net);
  netPiv.scale.z = .02;                                        // rolled up until a storm comes
  const roll = mesh(new THREE.CylinderGeometry(.09, .09, half * 2, 12), mat('#f1ece0'), 0, NH + .08, -half); roll.rotation.z = Math.PI / 2; n.add(roll);
  for (const u of [-.8, -.3, .3, .8]) { const band = mesh(new THREE.CylinderGeometry(.1, .1, .05, 12), mat('#b5534a'), 0, 0, 0); band.position.y = u * half; roll.add(band); }
  n.userData.netPiv = netPiv; n.userData.roll = roll;
  n.position.set(FIELD.x, 0, FIELD.z);
  const rod = new THREE.Group();
  rod.add(box(.06, 1.4, .06, '#c9b27a', 0, .7, 0)); rod.add(mesh(new THREE.SphereGeometry(.1, 8, 6), mat('#e8c35a'), 0, 1.45, 0));
  rod.position.set(0, 3.75, 0); barn.add(rod); n.userData.rod = rod;
  upModels.nets = n;

  // windbreak: a clipped hedge of leaves on a woody frame of stems and branches, around the back and sides
  const h = new THREE.Group(), hh = 2 * SPACING + .95, HH = .8, HD = .56;
  const stickPos = [];                                                    // woody stems and branches inside, merged into one mesh
  const hedgeSnow = new THREE.Group(); hedgeSnow.visible = false; h.userData.snow = hedgeSnow;
  // a painted leaf: pointed oval, midrib and a lighter edge, cut out with alpha
  const leafTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 80; const x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(32, 2);                      // rounded leaf, tip at the bottom
    x.bezierCurveTo(62, 8, 60, 52, 32, 78); x.bezierCurveTo(4, 52, 2, 8, 32, 2); x.fill();
    return new THREE.CanvasTexture(cv);
  })();
  const leafMat = seeThrough(new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: .45, roughness: .85 }));
  const cutHook = leafMat.onBeforeCompile;
  leafMat.onBeforeCompile = sh => {                                        // see-through in close-ups, plus a flutter in the wind
    cutHook(sh);
    Object.assign(sh.uniforms, WIND);
    sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 lw = instanceMatrix * vec4(0., 0., 0., 1.);
      float fl = sin(uTime * 2.4 + lw.x * 1.9 + lw.z * 1.4 + lw.y * 4.) * .5 + .5;
      transformed.x += .01 * fl * uWind;
      transformed.y += .006 * fl * uWind;`);
  };
  const leafGeo = new THREE.PlaneGeometry(.17, .22); leafGeo.translate(0, -.04, 0);
  const leafXf = [], leafCol = [];
  const LEAF_GREENS = ['#79ad4a', '#7cb04c', '#7fb34e', '#83b751', '#87ba54'].map(c => new THREE.Color(c));   // almost the body colour: one soft mass
  const Z = new THREE.Vector3(0, 0, 1), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), nrm = new THREE.Vector3(), pt = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let seed = 0;
  const addLeaf = (seg, lx, ly, lz, nx, ny, nz, shade) => {
    seed++;
    nrm.set(nx, ny, nz).normalize();
    pt.set(lx - nx * .015, ly - ny * .015, lz - nz * .015).applyMatrix4(seg.matrix);
    nrm.transformDirection(seg.matrix);
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(nrm, nrm.y);                    // "downhill" along the surface
    if (down.lengthSq() < .01) down.set(Math.cos(seed), 0, Math.sin(seed)).addScaledVector(nrm, -nrm.dot(down));
    down.normalize();
    const upL = down.clone().negate(), xL = new THREE.Vector3().crossVectors(upL, nrm);
    qa.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xL, upL, nrm));
    qb.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (hash(seed * 2.7) - .5) * .7); qa.multiply(qb);   // a little sway left/right
    qb.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.28 - hash(seed * 3.1) * .2); qa.multiply(qb);  // lift the tip away from the body
    const sc = .85 + hash(seed * 4.3) * .35;
    leafXf.push(new THREE.Matrix4().compose(pt.clone(), qa.clone(), one.clone().multiplyScalar(sc)));
    leafCol.push(LEAF_GREENS[Math.min(4, Math.floor(shade * 3 + hash(seed * 5.9) * 2.4))]);
  };
  const run = (x0, z0, x1, z1) => {                        // one straight stretch of hedge
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0), topY = HH - HD / 2;
    const seg = new THREE.Group(); seg.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); seg.rotation.y = -ang; h.add(seg); seg.updateMatrix();
    seg.add(box(len + .1, .06, HD + .3, '#6b4a35', 0, .03, 0));                                // mulch strip
    // the woody frame: stems every so often, each forking into branches that reach toward the leaves
    const up = new THREE.Vector3(0, 1, 0), stick = (ax, ay, az, bx, by, bz, r) => {
      const a = new THREE.Vector3(ax, ay, az), d = new THREE.Vector3(bx - ax, by - ay, bz - az), L = d.length();
      const g = new THREE.CylinderGeometry(r * .6, r, L, 5).toNonIndexed(); g.translate(0, L / 2, 0);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()))); g.translate(a.x, a.y, a.z); g.applyMatrix4(seg.matrix);
      stickPos.push(...g.attributes.position.array);
    };
    for (let k = 0, n = Math.round(len / .3); k < n; k++) {                                // woody stems showing at the foot
      const sx = -len / 2 + (k + .5) * len / n + (hash(k + x0 * 3) - .5) * .1;
      for (const side of [-1, 1]) {
        const z = side * (HD / 2 - .1 - hash(k * 3 + side + z0) * .06);
        stick(sx, 0, z, sx + (hash(k * 5 + side) - .5) * .12, .34, z * .7, .03);
        stick(sx, .14, z * .95, sx + (hash(k * 9 + side) - .5) * .2, .3, z * 1.1, .014);
      }
    }
    // the body: a row of joined, lumpy bush blobs of different sizes, not a straight box
    const massM = seeThrough(new THREE.MeshStandardMaterial({ color: '#76ab48', roughness: .95 }));
    const blobGeo = new THREE.SphereGeometry(1, 18, 12), blobs = [];
    const nB = Math.max(2, Math.round(len / .42));
    for (let k = 0; k < nB; k++) {
      const hs = hash(k * 3.7 + x0 * 2 + z0), rx = .34 + hash(k + x0 + 1.3) * .14, ry = .36 + hs * .14, rz = HD / 2 + .02 + hash(k * 5 + z0) * .06;
      const c = new THREE.Vector3(-len / 2 + (k + .5) * len / nB + (hs - .5) * .08, ry * .82, (hash(k * 7 + x0) - .5) * .06);
      blobs.push({ c, r: new THREE.Vector3(rx, ry, rz) });
      if (hash(k * 11 + z0) < .55) blobs.push({ c: c.clone().add(new THREE.Vector3((hs - .5) * .2, ry * .72, 0)), r: new THREE.Vector3(rx * .62, ry * .55, rz * .7) });   // a bump on top
    }
    blobs.forEach(({ c, r }) => { const m = mesh(blobGeo, massM, c.x, c.y, c.z); m.scale.copy(r); seg.add(m); });
    // leaves: packed over every blob so they overlap each other, bases tucked into the body
    const inside = (p, skip) => blobs.some((b, j) => j !== skip && ((p.x - b.c.x) / b.r.x) ** 2 + ((p.y - b.c.y) / b.r.y) ** 2 + ((p.z - b.c.z) / b.r.z) ** 2 < .82);
    blobs.forEach((b, j) => {
      const count = Math.round(70 * b.r.x * b.r.y * 4.2);
      for (let k = 0; k < count; k++) {
        const u = hash(k * 1.9 + j * 17 + x0 * 3), v = hash(k * 2.7 + j * 5 + z0 * 7), th = u * Math.PI * 2, ph = Math.acos(1 - v * 1.75);
        const d = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
        const p = new THREE.Vector3(b.c.x + d.x * b.r.x, b.c.y + d.y * b.r.y, b.c.z + d.z * b.r.z);
        if (p.y < .12 || inside(p, j)) continue;                                                // hidden inside a neighbour or under the ground
        const n = new THREE.Vector3(d.x / b.r.x, d.y / b.r.y, d.z / b.r.z).normalize();
        addLeaf(seg, p.x, p.y, p.z, n.x, n.y, n.z, .4 + (p.y / (HH + .3)) * .6);
      }
    });
    const topY2 = Math.max(...blobs.map(b => b.c.y + b.r.y));
    for (let k = 0; k < Math.round(len * 2); k++) {                                           // a few bare twigs at the foot
      const tw = mesh(new THREE.CylinderGeometry(.008, .014, .22, 4), mat('#7a5a3e'), (hash(k + x0) - .5) * len, .08, (k % 2 ? 1 : -1) * (HD / 2 - .02));
      tw.rotation.x = (k % 2 ? 1 : -1) * .9; tw.rotation.z = (hash(k * 3 + z0) - .5) * .8; seg.add(tw);
    }
    for (let k = 0; k < Math.round(len * .9); k++)                                            // a few little flowers
      seg.add(mesh(new THREE.SphereGeometry(.03, 6, 4), mat(hash(k + z0) < .5 ? '#f7c6d6' : '#fbf6ea'), (hash(k * 5 + x0) - .5) * len, .3 + hash(k + 7) * .35, (k % 2 ? 1 : -1) * (HD / 2 + .1)));
    const snowSeg = new THREE.Group(); snowSeg.position.copy(seg.position); snowSeg.rotation.copy(seg.rotation); hedgeSnow.add(snowSeg);
    const snowGeo2 = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * .32);
    blobs.forEach(({ c, r }) => { const sn = mesh(snowGeo2, mat('#f4f8fa'), c.x, c.y + r.y * .12, c.z); sn.scale.set(r.x * 1.06, r.y * .98, r.z * 1.06); snowSeg.add(sn); });
  };
  run(-hh, -hh, hh, -hh);                  // back
  run(-hh, -hh, -hh, hh * .45);            // left
  run(hh, -hh, hh, hh * .45);              // right
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafXf.length);
  leafXf.forEach((m, k) => { leaves.setMatrixAt(k, m); leaves.setColorAt(k, leafCol[k]); });
  leaves.castShadow = true; h.add(leaves);          // no self-shadowing: that speckles the clumps dark
  const sticks = new THREE.BufferGeometry(); sticks.setAttribute('position', new THREE.Float32BufferAttribute(stickPos, 3)); sticks.computeVertexNormals();
  const frame = new THREE.Mesh(sticks, mat('#7a5a3e')); frame.castShadow = true; h.add(frame);
  h.add(hedgeSnow);
  h.position.set(FIELD.x, 0, FIELD.z); upModels.hedge = h;
  Object.values(upModels).forEach(m => scene.add(m));
})();
// unroll the hail net across the field for a storm, roll it back up afterwards
function setNet(open) {
  const piv = upModels.nets.userData.netPiv, roll = upModels.nets.userData.roll, from = piv.scale.z, to = open ? 1 : .02;
  noise(.6, .12, 900, .6);
  const crank = upModels.nets.userData.crank, c0 = crank.rotation.x;
  tween(1.1, k => { const e = k * k * (3 - 2 * k); piv.scale.z = from + (to - from) * e; const r = open ? 1 - e * .45 : .55 + e * .45; roll.scale.set(r, 1, r); crank.rotation.x = c0 + (open ? 1 : -1) * e * 12; });
}
function showUpgrades(pop) {
  for (const id in upModels) {
    const m = upModels[id], on = !!S.upgrades[id];
    m.visible = on; if (id === 'nets') m.userData.rod.visible = on;
    if (on && pop === id) tween(.7, k => m.scale.setScalar(Math.max(.01, easeOutBack(k))));
  }
}

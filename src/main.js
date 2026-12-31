import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as P from './plan.js';
import { initMaterials, setScene, setAniso, flush, flushModels, ready, cull, photo, layers, solids, M, windTime } from './kit.js';
import { buildHouse, floors, lamps, wallSegs } from './house.js';
import { bakeContact, loadVolumes, useVolume, lightAt, U } from './light.js';
import { makePost } from './post.js';
import { buildSite, fences, poly, inPoly } from './site.js';
const $ = s => document.querySelector(s), { gx, gz, fx, fz, sx, sz, Y } = P, touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, touch ? 1.5 : 1.75); renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.AgXToneMapping;
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .06, 3000); camera.rotation.order = 'YXZ';
scene.fog = new THREE.Fog(0xcfdde0, 60, 1500);
const sun = new THREE.DirectionalLight(0xfff0d8, 3); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 2048 : 4096, touch ? 2048 : 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 1.6; scene.add(sun, sun.target);
// Photographed sky (upper half of a panorama), turned so its sun lines up with the sunlight
const skyU = { map: { value: null }, off: { value: 0 }, k: { value: 1 }, haze: { value: new THREE.Color() }, floorC: { value: new THREE.Color() }, uEnv: { value: 0 } };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform sampler2D map; uniform float off, k, uEnv; uniform vec3 haze, floorC; void main(){ vec3 v = normalize(d); float e = asin(clamp(v.y,-1.,1.)) / 1.5707963; vec2 q = vec2(atan(v.z, v.x) / 6.2831853 + off, clamp(e, .004, .998)); vec2 dx = dFdx(q), dy = dFdy(q); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5); vec3 c = textureGrad(map, q, dx, dy).rgb * k; c = mix(c, haze, uEnv > .5 ? 0. : .85 * exp(-max(e,0.) * 26.)); if (uEnv > .5 && v.y < 0.) c = floorC; gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), skyMat); sky.frustumCulled = false; scene.add(sky);

// ---------- build world ----------
initMaterials(); setScene(scene); buildHouse(); bakeContact(solids, wallSegs); buildSite(); flush(); flushModels(); const SKY = { day: photo('sky_day'), eve: photo('sky_eve') }; for (const t of Object.values(SKY)) { t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 1; }
const pmrem = new THREE.PMREMGenerator(renderer); let envRT, adapt = 1;
const MOODS = { // sun direction, sun colour/strength, sky strength, haze, exposure, lamp glow; u = where the sun sits in the panorama
  day: { vol: 'day', sun: [.5, .785, .53], sc: 0xfff0da, si: 5.2, sky: 1.25, u: .59375, haze: 0xb9cbdc, floor: 0x4a4a30, exp: 1.2, lamp: .12 },
  evening: { vol: 'eve', sun: [-.88, .27, .39], sc: 0xff9c58, si: 3.4, sky: .72, u: .60742, haze: 0xb8a294, floor: 0x2c2620, exp: 1.65, lamp: 2.6 } };
let mood = 'day', sunDir = new THREE.Vector3();
function setMood(k) { mood = k; const m = MOODS[k]; sunDir.set(...m.sun).normalize(); skyU.map.value = SKY[m.vol]; skyU.k.value = m.sky; skyU.off.value = m.u - Math.atan2(sunDir.z, sunDir.x) / (Math.PI * 2); skyU.haze.value.set(m.haze); skyU.floorC.value.set(m.floor); sun.color.set(m.sc); sun.intensity = m.si; scene.fog.color.set(m.haze); M.lamp.emissiveIntensity = m.lamp; useVolume(m.vol, 1);
  const s = new THREE.Scene(); s.add(new THREE.Mesh(sky.geometry, skyMat)); skyU.uEnv.value = 1; envRT?.dispose(); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; envRT = pmrem.fromScene(s, 0, 1, 3000); renderer.toneMapping = tm; skyU.uEnv.value = 0; scene.environment = envRT.texture; shadowAt = null;
  $('#mood').textContent = k === 'day' ? 'Evening light' : 'Day light'; }
let shadowAt = null;
function shadows(x, z, span) { if (shadowAt && Math.hypot(shadowAt[0] - x, shadowAt[1] - z) < span * .14 && shadowAt[2] === span) return; shadowAt = [x, z, span]; const d = sunDir; sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(d, 160); sun.target.updateMatrixWorld(); const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 10; c.far = 340; c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; }

// ---------- movement ----------
const me = { x: sx(768), z: sz(1410), y: 0, cy: 0, yaw: 0, pitch: 0 }, R = .27;
const fy = (f, z) => f.y1 === undefined ? f.y : f.y + (f.y1 - f.y) * (z - f.z0) / (f.z1 - f.z0);
function ground(x, z, feet) { let g = 0; for (const f of floors) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) { const y = fy(f, z); if (y <= feet + .45 && y > g) g = y; } return g; }
function open(x, z, feet) { if (feet < .5) { if (!inPoly(poly, x, z) && !(z > sz(1358) - .4 && z < sz(1455) - .4 && x > -20 && x < 62)) return false; } for (const f of floors) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) { const y = fy(f, z); if (y > feet + .45 && y < feet + 1.65) return false; } return true; }
function push(x, z, feet) { const a = feet + .42, b = feet + 1.65; for (let k = 0; k < 2; k++) { for (const s of solids) { if (s.y1 <= a || s.y0 >= b || x < s.x0 - R || x > s.x1 + R || z < s.z0 - R || z > s.z1 + R) continue; const cx = Math.max(s.x0, Math.min(x, s.x1)), cz = Math.max(s.z0, Math.min(z, s.z1)); let dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d >= R) continue;
      if (d < 1e-5) { const o = [x - s.x0, s.x1 - x, z - s.z0, s.z1 - z], m = o.indexOf(Math.min(...o)); if (m === 0) x = s.x0 - R; else if (m === 1) x = s.x1 + R; else if (m === 2) z = s.z0 - R; else z = s.z1 + R; } else { x = cx + dx / d * R; z = cz + dz / d * R; } }
    if (feet < 1.5) for (const [ax, az, bx, bz] of fences) { const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))), dx = x - ax - vx * t, dz = z - az - vz * t, d = Math.hypot(dx, dz), r = R + .14; if (d < r && d > 1e-6) { x = ax + vx * t + dx / d * r; z = az + vz * t + dz / d * r; } } } return [x, z]; }
function move(o, dx, dz) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12)); let went = false; for (let i = 0; i < n; i++) { for (const [ux, uz] of [[dx / n, dz / n], [dx / n, 0], [0, dz / n]]) { if (!ux && !uz) continue; const [x, z] = push(o.x + ux, o.z + uz, o.y); if (open(x, z, o.y) && Math.hypot(x - o.x, z - o.z) > 1e-4) { o.x = x; o.z = z; o.y = ground(x, z, o.y); went = true; break; } } } return went; }

// ---------- places ----------
const lvl = () => me.y > 2.2 ? 'F' : 'G';
const roomRect = (r, l) => l === 'G' ? [gx(r[1]), gz(r[2]), gx(r[3]), gz(r[4])] : [fx(r[1]), fz(r[2]), fx(r[3]), fz(r[4])];
const rooms = [...P.gRooms.map(r => ({ l: 'G', r })), ...P.fRooms.map(r => ({ l: 'F', r }))].map(({ l, r }) => { const [x0, z0, x1, z1] = roomRect(r, l), go = r[6]; return { name: r[0], l, x0, z0, x1, z1, go: go && (l === 'G' ? [gx(go[0]), gz(go[1]), gx(go[2]), gz(go[3])] : [fx(go[0]), fz(go[1]), fx(go[2]), fz(go[3])]) }; });
const ft = m => Math.round(m / .3048), size = r => { const p = rooms.filter(q => q.name === r.name && q.l === r.l); return p.length > 1 || /gallery|Chavadi/.test(r.name) ? '' : `about ${ft(r.x1 - r.x0)} × ${ft(r.z1 - r.z0)} ft`; };
const S = (a, b, c, d) => [sx(a), sz(b), sx(c), sz(d)];
const outdoors = [['Main entry gate', S(768, 1405, 766, 1200)], ['Tamarind tree', S(752, 1165, 797, 1108)], ['Front of the house', [8.5, 18, -3, 5]], ['Parking and tractor', S(715, 925, 790, 800)], ['Arecanut farm', S(902, 235, 860, 120)], ['Farm track', S(1190, 337, 1000, 280)], ['Farm shed', S(1360, 372, 1450, 365)], ['Compost yard', S(1390, 436, 1450, 498)], ['Vegetable plot', S(1005, 370, 900, 470)]].map(([name, go]) => ({ name, l: 'S', go }));
const zones = [['South main road', (x, z) => z > sz(1358)], ['Narrow entry lane', (x, z) => z > 20 && x > 13], ['Parking and tractor area', (x, z) => x > 12 && z > -4 && z <= 20], ['Garden', (x, z) => x < 16 && z > -20], ['Arecanut farm', (x, z) => z < -26], ['Farm shed and compost yard', (x, z) => x > 42], ['Vegetable plot and farm parking', (x, z) => x > 20 && z > -22], ['Farm track', () => true]];
function place() { const l = lvl(); let hit = null; if (me.y > .25) for (const r of rooms) if (r.l === l && me.x >= r.x0 - .1 && me.x <= r.x1 + .1 && me.z >= r.z0 - .1 && me.z <= r.z1 + .1 && !(r.name === 'Master bedroom 1' && me.x > gx(452) && me.z < gz(996))) { hit = r; if (!/Chavadi/.test(r.name)) break; } if (hit) { const c = rooms[2]; if (/Chavadi/.test(hit.name) && me.y < .5 && c) hit = c; return [hit.name, size(hit)]; } if (me.y > .25) return [l === 'F' ? 'First floor' : 'Ground floor', '']; return [zones.find(z => z[1](me.x, me.z))[0], '']; }
function go(p) { fade(() => { setMode('walk'); const [x, z, lx, lz] = p.go; Object.assign(me, { x, z, y: p.l === 'F' ? Y.F : 0 }); me.y = p.l === 'F' ? Y.F : p.l === 'G' ? ground(x, z, .6) : 0; [me.x, me.z] = push(me.x, me.z, me.y); me.cy = me.y; me.yaw = Math.atan2(-(lx - x), -(lz - z)); me.pitch = -.06; }); }
function fade(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { fn(); f.classList.remove('on'); }, calm ? 0 : 260); }

// ---------- modes ----------
let mode = 'intro', cut = 'all', walkTo = null, tour = null; const orbit = new OrbitControls(camera, renderer.domElement); orbit.enabled = false; orbit.enableDamping = true; orbit.maxPolarAngle = 1.5; orbit.minDistance = 8; orbit.maxDistance = 190;
function setCut(c) { cut = c; for (const b of document.querySelectorAll('#cut button')) b.setAttribute('aria-pressed', b.dataset.c === c); applyLayers(); if (mode === 'orbit') frameOrbit(); }
function applyLayers() { const o = mode === 'orbit'; layers.roof.visible = !o || cut === 'all'; layers.F.visible = !o || cut !== 'G'; shadowAt = null; }
function frameOrbit() { if (cut === 'all') { orbit.target.set(20, 0, -8); camera.position.set(22, 96, 116); } else { orbit.target.set(0, cut === 'F' ? 3 : 0, -.5); camera.position.set(0, 34, 21); } if (camera.aspect < 1) camera.position.sub(orbit.target).multiplyScalar(1.55).add(orbit.target); }
function setMode(m) { mode = m; walkTo = null; orbit.enabled = m === 'orbit'; document.body.dataset.mode = m; for (const b of document.querySelectorAll('#modes [data-m]')) b.setAttribute('aria-pressed', b.dataset.m === m); applyLayers(); if (m === 'orbit') frameOrbit(); if (m !== 'tour') { tour = null; $('#say').textContent = ''; } $('#places').classList.remove('open'); camera.near = m === 'orbit' ? 2 : .06; camera.fov = m === 'orbit' ? 45 : camera.aspect < 1 ? 78 : 68; camera.updateProjectionMatrix(); }
function startTour() { fade(() => { setMode('tour'); const [a, b] = P.tour[0].p; Object.assign(me, { x: a, z: b, y: 0, cy: 0, yaw: 0, pitch: 0 }); tour = { i: 0, wait: 2.4, paused: false }; $('#say').textContent = P.tour[0].say; $('#pause').textContent = 'Pause'; }); }
const turn = (x, z, dt, k = 2.2) => { let d = Math.atan2(-(x - me.x), -(z - me.z)) - me.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); me.yaw += d * (1 - Math.exp(-k * dt)); me.pitch += (-.07 - me.pitch) * (1 - Math.exp(-2 * dt)); };
function stepTour(dt) { if (!tour || tour.paused) return; const p = P.tour[tour.i]; if (tour.wait > 0) { tour.wait -= dt; if (p.look) turn(p.look[0], p.look[1], dt); return; } const q = P.tour[tour.i + 1]; if (!q) { fade(() => { setMode('orbit'); setCut('all'); }); tour = null; return; }
  const arrive = () => { tour.i++; tour.wait = q.look ? 4.2 : 0; if (q.say) $('#say').textContent = q.say; };
  if (q.jump) { tour.wait = 9; const t = tour; fade(() => { if (tour !== t) return; Object.assign(me, { x: q.p[0], z: q.p[1], y: 0, cy: 0 }); me.yaw = Math.atan2(-(q.look[0] - me.x), -(q.look[1] - me.z)); arrive(); }); return; }
  const dx = q.p[0] - me.x, dz = q.p[1] - me.z, d = Math.hypot(dx, dz), v = (me.y > .1 ? 2 : 4.6) * dt; if (d <= v) { me.x = q.p[0]; me.z = q.p[1]; arrive(); } else { me.x += dx / d * v; me.z += dz / d * v; const nx = P.tour[tour.i + 2], b = d < 1.2 && nx && !q.look && !nx.jump ? (1.2 - d) / 1.2 : 0; turn(q.p[0] + (b ? (nx.p[0] - q.p[0]) * b : 0), q.p[1] + (b ? (nx.p[1] - q.p[1]) * b : 0), dt, 3.2); } me.y = ground(me.x, me.z, me.y); }

// ---------- input ----------
const keys = new Set(), stick = { x: 0, y: 0 }; let drag = null; const el = renderer.domElement;
addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (/^(Arrow|Key[WASDQE]|Shift)/.test(e.code)) { if (mode === 'tour' && !e.code.startsWith('Shift')) setMode('walk'); keys.add(e.code); walkTo = null; if (e.code.startsWith('Arrow')) e.preventDefault(); } if (e.code === 'Escape') $('#places').classList.remove('open'); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
el.addEventListener('pointerdown', e => { if (mode === 'orbit' || mode === 'intro') return; $('#places').classList.remove('open'); if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; try { el.setPointerCapture(e.pointerId); } catch {} });
el.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m > 6) { if (tour) tour.paused || pauseTour(); const k = touch ? .0052 : .0036; me.yaw += dx * k; me.pitch = Math.max(-1.35, Math.min(1.35, me.pitch + dy * k)); } });
const up = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (e.type === 'pointerup' && d.m <= 6 && mode === 'walk') clickWalk(e); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
const ray = new THREE.Raycaster(); function clickWalk(e) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const h = ray.intersectObjects([layers.G, layers.F, layers.site.getObjectByName('ground')].filter(Boolean), true).find(h => !/glass/.test(h.object.name)); if (!h) return; walkTo = { x: h.point.x, z: h.point.z, stuck: 0 }; const D = Math.hypot(walkTo.x - me.x, walkTo.z - me.z); if (D > 40) { walkTo.x = me.x + (walkTo.x - me.x) / D * 40; walkTo.z = me.z + (walkTo.z - me.z) / D * 40; } }
const pad = $('#stick'); let pid = null; const padMove = e => { if (e.pointerId !== pid) return; const r = pad.getBoundingClientRect(), k = r.width / 2; let x = (e.clientX - r.left - k) / k, y = (e.clientY - r.top - k) / k; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; pad.firstElementChild.style.transform = `translate(${x * 32}px,${y * 32}px)`; }; pad.addEventListener('pointerdown', e => { pid = e.pointerId; pad.setPointerCapture(pid); walkTo = null; if (mode === 'tour') setMode('walk'); padMove(e); }); pad.addEventListener('pointermove', padMove); for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { pid = null; stick.x = stick.y = 0; pad.firstElementChild.style.transform = ''; });
function stepWalk(dt) { const k = c => keys.has(c) ? 1 : 0; me.yaw += (k('ArrowLeft') + k('KeyQ') - k('ArrowRight') - k('KeyE')) * 1.7 * dt; let f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') - stick.y, s = k('KeyD') - k('KeyA') + stick.x; const v = (k('ShiftLeft') || k('ShiftRight') ? 7 : me.y > .1 ? 2.7 : 3.8) * dt, l = Math.hypot(f, s);
  if (l > .05) { const m = Math.min(1, l) / l * v, c = Math.cos(me.yaw), n = Math.sin(me.yaw); move(me, (-n * f + c * s) * m, (-c * f - n * s) * m); } else if (walkTo) { const dx = walkTo.x - me.x, dz = walkTo.z - me.z, d = Math.hypot(dx, dz), px = me.x, pz = me.z; if (d < .15) walkTo = null; else { const m = Math.min(d, v); move(me, dx / d * m, dz / d * m); if (Math.hypot(me.x - px, me.z - pz) < m * .3) { if (++walkTo.stuck > 8) walkTo = null; } } } }

// ---------- HUD ----------
const map = $('#map'), mc = map.getContext('2d'); function drawMap() { const w = map.width, l = lvl(), inside = me.y > .25, k = w / (inside ? 24 : 80); mc.setTransform(1, 0, 0, 1, 0, 0); mc.fillStyle = inside ? '#f7f1e4' : '#c9d6a8'; mc.fillRect(0, 0, w, w); mc.setTransform(k, 0, 0, k, w / 2 - me.x * k, w / 2 - me.z * k); const path = (p, c) => { mc.fillStyle = c; mc.beginPath(); p.forEach(q => mc.lineTo(...q)); mc.fill(); };
  if (!inside) { mc.fillStyle = '#eee6d6'; mc.fillRect(-200, -200, 400, 400); path(poly, '#c9d6a8'); mc.fillStyle = '#b9b6ae'; mc.fillRect(-200, sz(1360), 400, 6.4); mc.strokeStyle = '#a08a70'; mc.lineWidth = .3; for (const l of P.lots) mc.strokeRect(l[1], l[2], l[3] - l[1], l[4] - l[2]); mc.fillStyle = '#c9b48e'; mc.fillRect(-16.8, 22.8, 21.3, 11); mc.fillStyle = '#b0563a'; mc.fillRect(-12.9, -14, 25.8, 28); mc.fillStyle = '#c9d6a8'; mc.fillRect(-3.5, -5, 7, 6.8); mc.strokeStyle = '#7a4a34'; mc.lineWidth = .5; for (const [a, b, c, d] of fences) { mc.beginPath(); mc.moveTo(a, b); mc.lineTo(c, d); mc.stroke(); } }
  else { mc.fillStyle = l === 'G' ? '#dfe5d8' : '#fff'; mc.fillRect(-3.6, -5.4, 7.2, 7.3); mc.strokeStyle = '#4a3a32'; for (const [a, b, c, d, t] of wallSegs[l]) { mc.lineWidth = t; mc.beginPath(); mc.moveTo(a, b); mc.lineTo(c, d); mc.stroke(); } }
  mc.setTransform(1, 0, 0, 1, w / 2, w / 2); mc.rotate(-me.yaw); mc.fillStyle = 'rgba(192,64,34,.22)'; mc.beginPath(); mc.moveTo(0, 0); mc.arc(0, 0, w * .24, -2.05, -1.09); mc.fill(); mc.fillStyle = '#b23a1e'; mc.beginPath(); mc.moveTo(0, -13); mc.lineTo(9, 10); mc.lineTo(0, 5); mc.lineTo(-9, 10); mc.fill(); }
const li = (title, list) => { const h = document.createElement('h2'); h.textContent = title; const d = document.createElement('div'); for (const p of list) { const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => go(p); d.append(b); } $('#list').append(h, d); }; li('Outside', outdoors); li('Ground floor', rooms.filter(r => r.l === 'G' && r.go)); li('First floor', rooms.filter(r => r.l === 'F' && r.go));
function pauseTour() { tour.paused = !tour.paused; $('#pause').textContent = tour.paused ? 'Continue tour' : 'Pause'; }
$('#pause').onclick = () => tour && pauseTour(); $('#goto').onclick = () => $('#places').classList.toggle('open'); $('#shut').onclick = () => $('#places').classList.remove('open'); $('#mood').onclick = () => setMood(mood === 'day' ? 'evening' : 'day');
const actions = { walk: () => { if (mode === 'intro') go(outdoors[2]); else setMode('walk'); }, tour: startTour, orbit: () => setMode('orbit') }; for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { b.blur(); actions[b.dataset.m](); }; for (const b of document.querySelectorAll('#cut button')) b.onclick = () => setCut(b.dataset.c);

// ---------- loop ----------
const post = makePost(renderer, scene, camera);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); post.setSize(w * ratio, h * ratio); camera.aspect = w / h; if (mode !== 'orbit') camera.fov = w < h ? 78 : 68; camera.updateProjectionMatrix(); } addEventListener('resize', resize);
let last = performance.now(), tick = 0, slow = 0, name = '', ang = .5;
function frame(now, forced) { const raw = (now - last) / 1000, dt = Math.min(.05, Math.max(0, raw)); last = now; if (!calm) windTime.value += dt; tick++;
  if (tick > 60 && !document.hidden && raw < .5) { slow = slow * .97 + raw * .03; if (slow > .034 && ratio > .8) { ratio = Math.max(.8, ratio * .82); renderer.setPixelRatio(ratio); resize(); slow = .016; } }
  if (mode === 'intro') { if (!calm) ang += dt * .035; const a = .35 + Math.sin(ang) * .5; camera.position.set(Math.sin(a) * 34, 13, Math.cos(a) * 34 + 2); camera.lookAt(camera.aspect > 1 ? -5 : 0, camera.aspect > 1 ? 3 : -2, 0); shadows(0, 0, 45); }
  else if (mode === 'orbit') { orbit.update(); cut === 'all' ? shadows(20, -28, 105) : shadows(0, 0, 32); }
  else { mode === 'tour' ? stepTour(dt) : stepWalk(dt); me.cy += (me.y - me.cy) * (1 - Math.exp(-11 * dt)); camera.position.set(me.x, me.cy + 1.62, me.z); camera.rotation.set(me.pitch, me.yaw, 0); shadows(me.x, me.z, 42); if (tick % 6 === 0) { drawMap(); const [a, b] = place(); if (a !== name) { name = a; $('#here b').textContent = a; $('#here span').textContent = b; } } }
  sky.position.copy(camera.position); cull(camera.position.x, camera.position.y, camera.position.z);
  { const l = mode === 'walk' || mode === 'tour' ? lightAt(camera.position) : 1, want = Math.min(9, Math.max(1, (.5 / Math.max(.008, l)) ** .74)); adapt += (want - adapt) * (forced ? 1 : 1 - Math.exp(-2.2 * dt)); renderer.toneMappingExposure = MOODS[mood].exp * adapt; }
  post.render(!touch); if (!forced) requestAnimationFrame(frame); }
window.__fail = e => { $('#load').textContent = 'Could not start: ' + (e?.message || e); console.error(e); };
(async () => { await ready(); await loadVolumes(); resize(); setMood('day'); setMode('intro'); camera.position.set(12, 13, 32); camera.lookAt(0, 3, 0); shadows(0, 0, 45); if (renderer.compileAsync) await renderer.compileAsync(scene, camera); frame(performance.now(), true); $('#load').remove(); document.body.classList.add('ready'); window.__ready = true; requestAnimationFrame(frame); })().catch(window.__fail);
window.__walk = { me, move, push, open, ground, go, rooms, outdoors, setMode, setCut, setMood, startTour, frame, camera, orbit, renderer, scene, P, floors, solids, poly, lamps, layers, MOODS, THREE, U };

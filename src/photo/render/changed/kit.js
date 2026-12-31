// Procedural textures, materials and a batching geometry builder (everything merges per layer + material).
import * as THREE from 'three';
import { patch } from './light.js';

let seed = 7;
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

// ---------- textures ----------
const lat = (n, s) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => {
  x *= n / s; y *= n / s; const xi = Math.floor(x), yi = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi);
  const a = (i, j) => g[((yi + j) % n) * n + (xi + i) % n];
  return (a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v; }; };
export function fbm(size, base = 4, oct = 5) { const L = []; for (let o = 0; o < oct; o++) L.push(lat(Math.min(size, base << o), size));
  return (x, y) => { let v = 0, a = .5, t = 0; for (const l of L) { v += l(x, y) * a; t += a; a *= .5; } return v / t; }; }
export let aniso = 8; export const setAniso = v => aniso = v;
function finish(c, srgb = true, repeat = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; }
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
export function pixels(size, fn, srgb = true) { return finish(canvas(size, size, g => { const d = g.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) { const c = fn(x, y); d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); }), srgb); }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mottled = (a, b, base = 4, grain = 10, size = 512) => { const n = fbm(size, base); return pixels(size, (x, y) => { const g = (rnd() - .5) * grain; return mix(a, b, n(x, y)).map(v => v + g); }); };
function tiles(size, n, a, b, grout, w = 3) { const no = fbm(size, 4), tone = Array.from({ length: n * n }, () => rnd(-7, 7)), s = size / n;
  return pixels(size, (x, y) => { const tx = x % s, ty = y % s; if (tx < w || ty < w) return grout; const k = tone[Math.floor(y / s) * n + Math.floor(x / s)]; return mix(a, b, no(x, y)).map(v => v + k); }); }

export const M = {};           // materials by name
export const TILE = {};        // metres covered by one texture repeat
export { windTime } from "./light.js";
const pending = []; export const ready = () => Promise.all(pending);
const cache = new Map();
export function photo(name, srgb = true) { if (cache.has(name)) return cache.get(name); const t = new THREE.Texture(), im = new Image(); im.src = self.__A[name]; t.image = im; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; pending.push(im.decode().then(() => { t.needsUpdate = true; })); cache.set(name, t); return t; }
export function initMaterials() {
  const std = (name, tile, o, p) => { TILE[name] = tile; M[name] = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o }), p); M[name].name = name; return M[name]; };
  const ph = (f, n = 1) => ({ map: photo(f), normalMap: photo(f + '_n', false), normalScale: new THREE.Vector2(n, n) });
  std('plaster', 2.4, { shadowSide: THREE.DoubleSide, ...ph('plaster', .7), roughness: .92 });
  std('oxide', 2.4, { map: mottled([112, 48, 37], [134, 62, 48], 5, 5), normalMap: photo('concrete_n', false), roughness: .3 });
  std('cream', 2.4, { ...ph('cream', .5), roughness: .24 });
  std('bath', 1.2, { map: tiles(512, 4, [178, 200, 210], [198, 217, 224], [235, 238, 238], 3), roughness: .16 });
  std('grey', 1.6, { ...ph('grey', .8), roughness: .5 });
  std('stone', 1.8, { ...ph('stone', .8), roughness: .7 });
  std('laterite', 1.7, { ...ph('laterite', 1.2), roughness: .95 });
  std('rubble', 1.8, { ...ph('rubble', 1.2), roughness: .95 });
  std('concrete', 3, { ...ph('concrete'), roughness: .9 });
  std('asphalt', 3, { ...ph('asphalt'), roughness: .92 });
  std('teak', 1.1, { ...ph('veneer', .8), color: 0x8a5236, roughness: .42 });
  std('oak', 1.1, { ...ph('veneer', .8), color: 0xc99566, roughness: .48 });
  std('wood', 1.9, { ...ph('wood'), color: 0xfff0dc, roughness: .33 });
  std('ceiling', 1.9, { side: THREE.DoubleSide, ...ph('wood'), color: 0xffe2c4, roughness: .55 });
  std('roof', 2.1, { ...ph('roof', 1.3), roughness: .85, side: THREE.DoubleSide });
  std('earth', 1.4, { ...ph('soil', 1.5), roughness: 1 });
  for (const n of ['pic1', 'pic2', 'pic3', 'pic4']) std(n, 1, { map: photo(n), roughness: .25 });
  std('paint', 1, { roughness: .55 });
  std('gloss', 1, { roughness: .12 });
  std('metal', 1, { roughness: .32, metalness: .9 });
  std('fabric', .5, { ...ph('fabric', .9), roughness: 1 });
  std('cloth', .6, { side: THREE.DoubleSide, ...ph('fabric', .6), roughness: 1 });
  std('bark', .8, { ...ph('bark', 1.2), roughness: 1 });
  std('bark2', 1, { ...ph('bark2', 1.4), roughness: 1 });
  std('lamp', 1, { color: 0xe8dcc6, emissive: 0xffc070, emissiveIntensity: .1, roughness: .35 });
  std('glass', 1, { color: 0xcfe0e4, transparent: true, opacity: .13, roughness: .03, depthWrite: false });
  const card = (n, f) => std(n, 1, { map: photo(f), color: n === 'frond' ? 0xe4f0d0 : 0xc4d2ac, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .8 }, { sway: n === 'frond' ? .012 : .02, leaf: 1 });
  card('leaf', 'leaf'); card('pinnate', 'pinnate'); card('frond', 'frond');
  std('blade', 1, { side: THREE.DoubleSide, roughness: .8 }, { sway: .12, leaf: 1 });
}
// ---------- builder ----------
const buckets = new Map();
export const layers = {};
export const setScene = s => { for (const k of ['site', 'G', 'F', 'roof']) s.add(layers[k] = new THREE.Group()); };
export const solids = [];
let cur = new THREE.Matrix4(), layer = 'site', baseY = 0;
export const on = l => layer = l;
export function at(x, y, z, ry, fn, s = 1) { const old = cur; cur = old.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); fn(); cur = old; }
export function tilt(x, y, z, rx, ry, rz, fn) { const old = cur; cur = old.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); fn(); cur = old; }
const v3 = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
export function bucket(key) { let b = buckets.get(key); if (!b) buckets.set(key, b = { p: [], n: [], u: [], c: [], i: [] }); return b; }
export function put(mat, geo, color = 0xffffff, uvScale) {
  const b = bucket(layer + '|' + mat), base = b.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = geo.attributes.color; nm.getNormalMatrix(cur); col.set(color);
  for (let i = 0; i < P.count; i++) { v3.fromBufferAttribute(P, i).applyMatrix4(cur); b.p.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v3.x, v3.y, v3.z);
    const k = uvScale || 1; b.u.push(U ? U.getX(i) * k : 0, U ? U.getY(i) * k : 0); if (C) b.c.push(C.getX(i), C.getY(i), C.getZ(i)); else b.c.push(col.r, col.g, col.b); }
  if (geo.index) for (let i = 0; i < geo.index.count; i++) b.i.push(base + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(base + i);
}
const unit = new THREE.BoxGeometry(1, 1, 1), woody = new Set(['teak', 'oak', 'bark']);
// Box: centre x,z; y = underside
let jt = 11; const jit = () => (jt = jt * 48271 % 2147483647) / 2147483647 * .0016;
export function box(mat, w, h, d, x = 0, y = 0, z = 0, color) {
  if (Math.min(w, h, d) > .03) { const j = [jit(), jit(), jit()]; w += j[0] * 2; h += j[1] * 2; y -= j[1]; d += j[2] * 2; } // no two faces exactly on top of each other
  const g = unit.clone(), P = g.attributes.position, U = g.attributes.uv, T = TILE[mat] || 1, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { P.setXYZ(i, P.getX(i) * w + x, (P.getY(i) + .5) * h + y, P.getZ(i) * d + z); const [du, dv] = dims[i >> 2]; let u = U.getX(i) * du, v = U.getY(i) * dv; if (woody.has(mat) && du > dv) [u, v] = [v, u]; U.setXY(i, u / T + x * .37, v / T + (mat === 'plaster' ? 0 : z * .29)); }
  put(mat, g, color);
}
export function cyl(mat, r0, r1, h, x = 0, y = 0, z = 0, color, seg = 14, open = false) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); if (r0 > .3 && TILE[mat]) { const U = g.attributes.uv, N = g.attributes.normal, P = g.attributes.position, T = TILE[mat]; for (let i = 0; i < U.count; i++) Math.abs(N.getY(i)) > .9 ? U.setXY(i, P.getX(i) / T, P.getZ(i) / T) : U.setXY(i, U.getX(i) * Math.max(1, Math.round(6.283 * r0 / T)), U.getY(i) * h / T); } g.translate(x, y + h / 2, z); put(mat, g, color); }
export function ball(mat, r, x, y, z, color, sy = 1, seg = 12) { const g = new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)); g.scale(1, sy, 1); g.translate(x, y, z); put(mat, g, color); }
export function lathe(mat, pts, x, y, z, color, seg = 16) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.translate(x, y, z); put(mat, g, color); }
// Softly rounded box for cushions, mattresses
export function soft(mat, w, h, d, x, y, z, color, r = .06) { const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r; r = Math.min(r, h / 2.01); s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * r), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); g.translate(x, y + r, z); put(mat, g, color); }
// Quad from 4 corners (counter-clockwise seen from outside), uv in metres along edge ab and across
export function quad(mat, a, b, c, d, color) { if (mat === 'roof') ROOFQ.push({ l: layer, q: [a, b, c, d].map(p => new THREE.Vector3(...p).applyMatrix4(cur).toArray()) }); const T = TILE[mat] || 1, A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d), e = B.clone().sub(A).normalize(), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), f = n.clone().cross(e), g = new THREE.BufferGeometry(), uv = [], nn = [];
  for (const p of [A, B, C, D]) { const q = p.clone().sub(A); uv.push(q.dot(e) / T, q.dot(f) / T); nn.push(n.x, n.y, n.z); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([0, 1, 2, 0, 2, 3]); put(mat, g, color); }
// Collision box in local coordinates (rotated ones use their bounds)
export function solid(w, h, d, x = 0, y = 0, z = 0) { const b = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2)).applyMatrix4(cur); solids.push({ x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z }); }
export function flush() { for (const [key, b] of buckets) { const [l, m] = key.split('|'), g = toGeo(b), mesh = new THREE.Mesh(g, M[m]); mesh.castShadow = !['glass', 'lamp'].includes(m); mesh.receiveShadow = true; mesh.name = key; layers[l].add(mesh); } buckets.clear(); }
export function toGeo(b) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); return g; }
// Build a standalone prototype for instancing: returns [[material, geometry], ...]
export function proto(fn) { const keep = [layer, cur]; layer = '_p'; cur = new THREE.Matrix4(); fn(); const out = []; for (const [k, b] of [...buckets]) if (k.startsWith('_p|')) { out.push([k.slice(3), toGeo(b)]); buckets.delete(k); } [layer, cur] = keep; return out; }
// Instances grouped into square cells, so off-screen and far-away cells cost nothing
export const cells = [];
export const SCAT = [], ROOFQ = [], TREES = [];
export const treeLog = (o) => { if (layer === '_p') return false; TREES.push({ ...o, m: cur.toArray() }); return true; };
export function scatter(p, list, o) { SCAT.push(list); } export function scatter_(p, list, { shadow = true, cell = 16, far = 1e9 } = {}) { const by = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); for (const o of list) { const k = Math.floor(o.x / cell) + ',' + Math.floor(o.z / cell); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
  for (const L of by.values()) for (const [mat, geo] of p) { const im = new THREE.InstancedMesh(geo, M[mat], L.length); L.forEach((o, i) => { e.set(0, o.r || 0, 0); q.setFromEuler(e); const s = o.s || 1; im.setMatrixAt(i, m.compose(v3.set(o.x, o.y || 0, o.z), q, new THREE.Vector3(s, s * (o.h || 1), s))); im.setColorAt(i, c.setScalar(o.t || 1)); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); layers.site.add(im); if (far < 1e9) cells.push({ im, far, x: im.boundingSphere.center.x, z: im.boundingSphere.center.z, r: im.boundingSphere.radius }); } }
export const cull = (x, y, z) => { for (const c of cells) c.im.visible = Math.hypot(c.x - x, c.z - z, y * .8) < c.far + c.r; };
// Scanned furniture (Poly Haven, CC0): remembers where each piece goes, then draws them as instances
const placed = new Map(); let lib = null;
export function model(name, sx = 1, sy = sx, sz = sx, tint = 0xffffff) { const k = layer + '|' + name; if (!placed.has(k)) placed.set(k, []); placed.get(k).push([cur.clone().scale(new THREE.Vector3(sx, sy, sz)), tint]); }
export const PLACED = placed; export function flushModels() { const bin = Uint8Array.from(atob(self.__A.models_bin), c => c.charCodeAt(0)).buffer, meta = self.__A.models_json, mats = {}, geos = {}, col = new THREE.Color();
  for (const [k, L] of placed) { const [l, name] = k.split('|'), d = meta[name]; d.parts.forEach((p, i) => { const id = name + i; if (!geos[id]) { const g = geos[id] = new THREE.BufferGeometry(), V = new Int16Array(bin, p.P, p.v * 4); if (/leaves/.test(p.tex)) for (let q = 1; q < V.length; q += 4) V[q] = Math.max(V[q], 800); /* stems stay inside the pot */ g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(V, 4), 3, 0, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, p.N, p.v * 4), 4), 3, 0, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, p.U, p.v * 2), 2)); g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(bin, p.I, p.i) : new Uint16Array(bin, p.I, p.i), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .4, 0), 1); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)); }
      const t = 'm_' + p.tex; if (!mats[t]) { const map = photo(t), nor = photo(t + '_n', false); map.flipY = nor.flipY = false; mats[t] = patch(new THREE.MeshStandardMaterial({ map, color: new THREE.Color().setScalar(/covered_car/.test(t) ? 3 : /pillow|Sofa/.test(t) ? 1.5 : 1), normalMap: nor, roughness: /brass|metal_jug|ceramic_vase|clock/.test(t) ? .3 : /table|cabinet|legs/.test(t) ? .42 : /pillow|chair/.test(t) ? .5 : .85, metalness: /brass|metal_jug/.test(t) ? .85 : 0, ...(p.mask ? { alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide } : {}) }), p.mask && /plant|fern|sorrel/.test(t) ? { leaf: 1 } : {}); }
      const im = new THREE.InstancedMesh(geos[id], mats[t], L.length); L.forEach(([m, c], j) => { im.setMatrixAt(j, m.clone().scale(new THREE.Vector3(d.r, d.r, d.r))); im.setColorAt(j, col.set(c)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = k; layers[l].add(im); }); } }

import * as THREE from 'three';
import * as P from './plan.js';
import { on, at, box, cyl, quad, solid, solids, M, lathe, model } from './kit.js';
import * as T from './things.js';
const { gx, gz, fx, fz, Y } = P, W = -Math.PI / 2, E = Math.PI / 2, N = Math.PI, S = 0; // which way furniture faces
export const VOID = { x0: -3.85, x1: 3.85, z0: -5.5, z1: 2.0 };
export const floors = [];   // walkable: {x0,x1,z0,z1,y} or ramp {.., y0,y1} rising along z from z0 to z1
export const lamps = [];    // [x,y,z] light anchors
export const wallSegs = { G: [], F: [] };
const floor = (x0, z0, x1, z1, y, y1) => floors.push({ x0, z0, x1, z1, y, y1 });
const slab = (mat, x0, z0, x1, z1, y0, y1, c) => box(mat, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, c);

function wall([ax, c, a, b, t, ops], X, Z, y0, lvl) {
  const h = ax === 'h', C = h ? Z(c) : X(c), A0 = h ? X(a) : Z(a), B0 = h ? X(b) : Z(b), conv = h ? X : Z, H = Y.wall;
  const piece = (mat, u0, u1, v0, v1, th, hit, col) => { if (u1 - u0 < .01) return; const m = (u0 + u1) / 2, l = u1 - u0; h ? box(mat, l, v1 - v0, th, m, y0 + v0, C, col) : box(mat, th, v1 - v0, l, C, y0 + v0, m, col); if (hit) h ? solid(l, v1 - v0, th, m, y0 + v0, C) : solid(th, v1 - v0, l, C, y0 + v0, m); };
  const run = (u0, u1) => { piece('plaster', u0, u1, 0, H, t, true); piece('oxide', u0, u1, 0, .13, t + .03); wallSegs[lvl].push(h ? [u0, C, u1, C, t] : [C, u0, C, u1, t]); };
  let u = A0 - t / 2;
  for (const [k, p, q, side = 1, hinge = 'a'] of ops) {
    const o0 = conv(p), o1 = conv(q), w = o1 - o0, mid = (o0 + o1) / 2; run(u, o0); u = o1;
    const sill = k === 'w' ? .85 : k === 'v' ? 1.5 : 0, head = k === 'o' ? 2.5 : k === 'D' ? 2.35 : 2.2, f = .08;
    piece('plaster', o0, o1, head, H, t);
    piece('teak', o0, o1, head - f, head, t + .06); piece('teak', o0, o0 + f, sill, head, t + .06); piece('teak', o1 - f, o1, sill, head, t + .06);
    if (sill) { piece('plaster', o0, o1, 0, sill, t, true); piece('oxide', o0, o1, 0, .13, t + .03); piece('stone', o0 - .05, o1 + .05, sill - .05, sill, t + .14); h ? solid(w, 1.4, t, mid, y0 + sill, C) : solid(t, 1.4, w, C, y0 + sill, mid);
      piece('glass', o0 + f, o1 - f, sill, head - f, .01); const n = Math.max(1, Math.round(w / .75)); for (let i = 1; i < n; i++) piece('teak', o0 + w * i / n - .03, o0 + w * i / n + .03, sill, head - f, .07); piece('teak', o0, o1, sill + (head - sill) * .7, sill + (head - sill) * .7 + .05, .07);
      if (k === 'w') for (let i = 1; i < w / .13; i++) piece('metal', o0 + i * .13 - .006, o0 + i * .13 + .006, sill, head - f, .012, false, 0x3a3029);
      if (k === 'w' && ![888, 1083, 695].includes(p)) { const inn = C - Math.sign(C) * (t / 2 + .1), col = lvl === 'G' ? 0xe3c48c : 0xb9c4a4; for (const e of [o0 - .02, o1 + .02]) at(h ? e : inn, y0 + .12, h ? inn : e, h ? 0 : E, () => T.curtain(.46, 2.3, col)); at(h ? mid : inn, y0 + 2.43, h ? inn : mid, h ? 0 : E, () => box('teak', w + .7, .035, .035)); }
      wallSegs[lvl].push(h ? [o0, C, o1, C, .08] : [C, o0, C, o1, .08]);
    } else if (k !== 'o') { const L = k === 'D' ? w / 2 - f : w - 2 * f, ends = k === 'D' ? [[o0 + f, 1], [o1 - f, -1]] : [hinge === 'a' ? [o0 + f, 1] : [o1 - f, -1]];
      for (const [e, dir] of ends) { const off = C + side * (t / 2 + L / 2), ue = e + dir * .02, leaf = (m, th, l, v, hh, d = 0) => h ? box(m, th, hh, l, ue + d, y0 + v, off) : box(m, l, hh, th, off, y0 + v, ue + d);
        leaf('teak', .045, L, .01, head - f - .02); for (const [v, hh] of [[.15, .75], [1.05, head - 1.3]]) leaf('oak', .06, L - .24, v, hh); leaf('metal', .11, .03, 1, .12); } }
  }
  run(u, B0 + t / 2);
}
function rails(x0, z0, x1, z1, y) { const h = Math.abs(z1 - z0) < .01, l = h ? x1 - x0 : z1 - z0; at((x0 + x1) / 2, y, (z0 + z1) / 2, h ? 0 : E, () => T.railing(l)); }
// Ring of tiled slopes between two rectangles
function slopes(o, oy, i, iy, sides = 'nesw', ceil = true) { const O = [[o.x0, oy, o.z0], [o.x1, oy, o.z0], [o.x1, oy, o.z1], [o.x0, oy, o.z1]], I = [[i.x0, iy, i.z0], [i.x1, iy, i.z0], [i.x1, iy, i.z1], [i.x0, iy, i.z1]], up = o.x0 < i.x0;
  'nesw'.split('').forEach((s, k) => { if (!sides.includes(s)) return; const j = (k + 1) % 4, q = up ? [O[j], O[k], I[k], I[j]] : [O[k], O[j], I[j], I[k]]; quad('roof', ...q); if (ceil) { const d = q.map(p => [p[0], p[1] - .1, p[2]]).reverse(); quad('ceiling', ...d); } }); }
function ridge(a, b, r = .13) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), n = Math.ceil(d.length() / .42); for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(r, r * 1.18, .46, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const p = A.clone().addScaledVector(d, (i + .5) / n); g.translate(p.x, p.y, p.z); ridgeOut(g); } }
import { put } from './kit.js';
const ridgeOut = g => put('paint', g, 0x8f4a30);

export function buildHouse() {
  const X0 = gx(165), X1 = gx(1262), Z0 = gz(197), ZV = gz(1393), ZW = gz(1247), UX = gx(1390), UZ = gz(987), v = VOID, y = Y.G;
  // ---- ground floor ----
  on('G');
  const c = { x0: gx(560), x1: gx(870), z0: gz(562), z1: gz(873) };
  for (const [a, b, d, e] of [[X0, Z0, c.x0, ZV], [c.x1, Z0, X1, ZV], [c.x0, Z0, c.x1, c.z0], [c.x0, c.z1, c.x1, ZV]]) { slab('rubble', a, b, d, e, -.1, y - .06); slab('stone', a - (a === X0 ? .06 : 0), b - (b === Z0 ? .06 : 0), d + (d === X1 ? .06 : 0), e + (e === ZV ? .06 : 0), y - .06, y - .012, 0xd8cfc0); floor(a, b, d, e, y); }
  slab('rubble', X1, UZ, UX, ZW, -.1, y - .06); slab('stone', X1, UZ - .06, UX + .06, ZW + .06, y - .06, y - .012); floor(X1 - .1, UZ, UX, ZW, y);
  slab('stone', c.x0, c.z0, c.x1, c.z1, -.1, Y.court); floor(c.x0, c.z0, c.x1, c.z1, Y.court);
  for (const [a, b, d, e] of [[c.x0, c.z0 - .02, c.x1, c.z0 + .25], [c.x0, c.z1 - .25, c.x1, c.z1 + .02], [c.x0 - .02, c.z0, c.x0 + .25, c.z1], [c.x1 - .25, c.z0, c.x1 + .02, c.z1]]) slab('stone', a, b, d, e, Y.court, Y.court + .004, 0x8f8a80);
  for (const [n, a, b, d, e, m] of P.gRooms) if (n.startsWith('Chavadi')) { const q = [gx(a) - .14, gz(b) - .14, gx(d) + .14, gz(e) + .14], k = .12; for (const [x0, z0, x1, z1] of [[q[0], q[1], c.x0 - k, q[3]], [c.x1 + k, q[1], q[2], q[3]], [c.x0 - k, q[1], c.x1 + k, c.z0 - k], [c.x0 - k, c.z1 + k, c.x1 + k, q[3]]]) slab(m, x0, z0, x1, z1, y - .05, y); } else if (m) slab(m, gx(a) - .14, gz(b) - .14, gx(d) + .14, gz(e) + .14, y - .05, y + (m === 'oxide' ? 0 : .004));
  slab('oxide', -2.3, -13.6, 2.4, gz(453), y - .05, y);
  // steps
  for (const [z, h] of [[ZV + .37, .4], [ZV + .74, .2]]) { slab('stone', gx(618), ZV, gx(812), z, -.1, h); floor(gx(618), ZV - .05, gx(812), z, h); }
  for (const px of [607, 823]) { slab('stone', gx(px) - .25, ZV, gx(px) + .25, ZV + 1.1, -.1, .72); at(gx(px), 0, ZV + .55, 0, () => solid(.5, .72, 1.1)); }
  for (const [d, h] of [[.35, .4], [.7, .2]]) { slab('stone', gx(1275), UZ - d, gx(1345), UZ, -.1, h); floor(gx(1275), UZ - d, gx(1345), UZ, h); }
  P.gWalls.forEach(w => wall(w, gx, gz, y, 'G'));
  for (const px of [182, 395, 608, 820, 1035, 1247]) { at(gx(px), y, gz(1377), 0, () => T.column(3)); on('F'); at(gx(px), Y.F, gz(1377), 0, () => T.column(2.2, .1)); on('G'); }
  for (const x of [-4.05, 4.05]) for (const z of [-5.72, -1.75, 2.22]) { at(x, y, z, 0, () => T.column(3)); on('F'); at(x, Y.F, z, 0, () => T.column(3, .1)); on('G'); }
  // stairs
  const zs = -8.4, zl = -11.7, rise = 1.65, n = 10, g = (zs - zl) / n;
  for (let i = 0; i < n; i++) { const h = (i + 1) * rise / n; slab('wood', -2.3, zs - (i + 1) * g, -.55, zs - i * g + .03, y + h - .05, y + h); slab('plaster', -2.3, zs - (i + 1) * g, -.55, zs - i * g, y, y + h - .05); slab('wood', .57, zl + i * g - .03, 2.37, zl + (i + 1) * g, y + rise + h - .05, y + rise + h); slab('plaster', .57, zl + i * g, 2.37, zl + (i + 1) * g, y + rise + h - .35, y + rise + h - .05); }
  slab('wood', -2.3, -13.62, 2.37, zl, y + rise - .16, y + rise);
  floors.push({ x0: -2.3, x1: -.55, z0: zl, z1: zs, y: y + rise, y1: y }, { x0: .57, x1: 2.37, z0: zl, z1: zs, y: y + rise, y1: Y.F }); floor(-2.3, -13.62, 2.37, zl, y + rise);
  slab('plaster', -.55, zs - .1, 2.37, zs, y, Y.F - .3); at(.91, y, zs - .05, 0, () => solid(2.92, 3, .12)); at(1.5, y, zs, 0, () => { box('teak', .95, 1.95, .05); for (const b of [.12, 1.05]) box('oak', .7, .75, .07, 0, b); cyl('metal', .02, .02, .1, -.38, .95, .05, 0xb08d4f); });
  for (const [x, a, b, ya, yb] of [[-.53, zs, zl, y, y + rise], [.55, zl, zs, y + rise, Y.F]]) { for (let i = 0; i <= n; i++) { const t = i / n, z = a + (b - a) * t, Yh = ya + (yb - ya) * t; box('teak', i % n ? .035 : .1, i % n ? .92 : 1.1, i % n ? .035 : .1, x, Yh, z); } const L = Math.hypot(b - a, yb - ya), G = new THREE.BoxGeometry(.07, .07, L); G.rotateX(-Math.atan2(yb - ya, b - a) * (b > a ? 1 : 1)); G.translate(x, (ya + yb) / 2 + .95, (a + b) / 2); put('teak', G); }
  solids.push({ x0: -.55, x1: -.45, z0: zl, z1: zs, y0: y, y1: Y.F - .2 }, { x0: .47, x1: .57, z0: zl, z1: zs, y0: y + 1.2, y1: Y.F + 1 }, { x0: -.55, x1: .57, z0: zl, z1: zl + .1, y0: y + 1.2, y1: Y.F });
  // utility lean-to roof
  on('F'); quad('roof', [UX + .5, 3.62, ZW + .4], [UX + .5, 3.62, UZ - .5], [X1, 4.35, UZ - .5], [X1, 4.35, ZW + .4]); slab('ceiling', X1, UZ - .3, UX + .3, ZW + .3, 3.58, 3.62); slab('teak', UX + .47, UZ - .5, UX + .52, ZW + .4, 3.45, 3.62); on('G');

  // ---- furniture, ground ----
  const g_ = (px, pz, r, f, dy = 0) => at(gx(px), y + dy, gz(pz), r, f), WX = -12.45, EX = gx(1251) - .15;
  const back = (off, d) => off + d;
  at(WX + 1.1, y, gz(345), E, () => T.bed(0xc98b3f)); g_(262, 548, N, () => at(0, 0, .2, 0, () => T.wardrobe(2.6)));
  at(gx(601) - .4, y, gz(330), W, T.toilet); at(gx(601) - .28, y, gz(392), W, () => T.basin()); at(gx(585), y, gz(217) + .06, S, T.shower); g_(560, 292, 0, () => T.partition(1.6));
  g_(215, 568, S, () => at(0, 0, .02, 0, T.shower)); g_(258, 615, E, () => T.partition(2)); at(gx(305), y, gz(708) - .4, N, T.toilet); at(gx(375), y, gz(708) - .28, N, () => T.basin());
  g_(215, 872, N, () => at(0, 0, .02, 0, T.shower)); g_(258, 820, E, () => T.partition(2)); at(gx(305), y, gz(728) + .4, S, T.toilet); at(gx(368), y, gz(728) + .28, S, () => T.basin()); at(gx(442) - .32, y, gz(785), W, () => T.wardrobe(1.3, 2.1));
  at(WX + 1.1, y, gz(1110), E, () => T.bed(0xa9472f)); at(gx(245), y, gz(892) + .32, S, () => T.wardrobe(2.3)); at(gx(603) - .32, y, gz(1115), W, () => T.wardrobe(4.2));
  at(gx(971) - .37, y, gz(325), W, T.altar);
  at(gx(1110), y, gz(217) + .5, S, () => T.sofa(3)); at(gx(1212), y, gz(272), 0, () => T.table(.6, .6, .5)); at(EX - .5, y, gz(393), W, () => T.sofa(3)); at(gx(1212), y, gz(490), 0, () => T.table(.6, .6, .5)); g_(1120, 390, 0, () => T.table(.8, 1.5, .42)); at(gx(991) + .26, y, gz(383), E, () => T.tv(2.4));
  g_(1118, 390, 0, () => box('fabric', 3.2, .015, 3.8, 0, 0, 0, 0x8e3b2c)); g_(1118, 390, 0, () => box('fabric', 2.8, .018, 3.4, 0, 0, 0, 0xc9a56b));
  at(gx(1125), y, gz(645) + .28, S, () => T.basin(.7)); at(EX - .4, y, gz(690), W, T.toilet);
  g_(1125, 825, 0, () => { T.table(2.3, 1.05, .76); for (const x of [-.75, 0, .75]) { at(x, 0, -.72, S, T.chair); at(x, 0, .72, N, T.chair); } at(-1.42, 0, 0, E, T.chair); at(1.42, 0, 0, W, T.chair); at(0, .76, 0, .4, () => model('wooden_bowl_01', 1.3)); at(.45, .76, 0, 0, () => model('antique_ceramic_vase_01', .6)); for (const x of [-.75, 0, .75]) for (const z of [-.33, .33]) lathe('metal', [[.0, .004], [.13, .004], [.15, .025], [.155, .025], [.135, 0], [0, 0]].reverse(), x, .761, z, 0xd4d6d8, 36); });
  const kz = gz(1226) - .31; at(gx(1006), y, kz, N, () => T.counter(gx(1190) - gx(823))); at(gx(823) + .31, y, gz(1103), E, () => T.counter(4)); at(gx(1190) - .31, y, gz(1140), W, () => T.counter(1.7)); at(gx(940), y + .91, kz, N, T.stove); at(gx(1100), y + .91, kz, N, T.sink); at(gx(1190) - .37, y, gz(1088), W, T.fridge);
  at(gx(823) + .26, y + 1.5, gz(1103), E, () => { for (const h of [0, .42]) { box('teak', 2.6, .035, .26, 0, h, 0); for (const x of [-1.1, 0, 1.1]) box('teak', .03, .12, .2, x, h - .12, -.02); [['brass_pot_01', .8], ['brass_pot_02', .85], ['metal_jug', .95], ['brass_pot_01', .6], ['wooden_bowl_01', .9], ['brass_pot_02', .7], ['ceramic_vase_01', .6]].forEach(([m, k], i, A) => { const j = (i * 3 + (h ? 2 : 0)) % A.length; at(-1.12 + i * .37, h + .035, 0, i, () => model(A[j][0], h ? A[j][1] * .95 : A[j][1])); }); } }); for (const [z, m, k] of [[-1.6, 'wicker_basket_01', 1.1], [-.9, 'metal_jug', 1.1], [-.4, 'brass_pot_01', 1], [.1, 'brass_pot_02', 1.1], [.7, 'wooden_bowl_01', 1]]) at(gx(823) + .3, y + .91, gz(1103) + z, z, () => model(m, k)); for (const [p, m, k] of [[985, 'brass_pan_01', 1], [1030, 'wicker_basket_01', 1], [1062, 'planter_pot_clay', .7], [1150, 'brass_pot_02', 1]]) at(gx(p), y + .91, kz, p, () => model(m, k));
  // small things that make a home
  for (const [px, r] of [[520, .35], [560, -.2], [905, .25]]) at(gx(px), y, ZV - 2.45, r, () => { model('Rockingchair_01'); solid(.6, .9, .7); }); for (const [px, k] of [[462, 1.5], [975, 1.6]]) at(gx(px), y, ZV - 2.6, 0, () => T.pottedPlant(k - .5)); at(gx(1125), y + 1.5, gz(986) - .13, N, () => model('wall_clock', 1.1)); for (const [px, pz, k] of [[640, 600, 1.3], [606, 622, 1.1], [622, 820, 1.2]]) at(gx(px), Y.court, gz(pz), 0, () => { model('planter_pot_clay', k * 1.2); T.tree(.75 * k, .22, 26, .24, 0xd8f0b0, 0); });
  at(gx(1300), y, kz, N, () => T.counter(2.5)); at(gx(1255), y + .91, kz, N, T.sink); at(gx(1370) - .32, y, gz(1080), W, T.washer);
  const ct = Y.court; at(gx(600), ct, gz(603), 0, () => T.pottedPlant(1.5)); at(gx(622), ct, gz(592), 1, () => T.pottedPlant(.9)); at(gx(597), ct, gz(840), 0, () => T.pottedPlant(1.6)); at(gx(825), ct, gz(835), -2.4, T.armchair);

  // ---- first floor ----
  on('F'); const f = Y.F, S0 = f - .3;
  for (const [a, b, d, e] of [[X0, Z0, v.x0, ZV], [v.x1, Z0, X1, ZV], [v.x0, zs, v.x1, v.z0], [v.x0, v.z1, v.x1, ZV], [v.x0, Z0, -2.3, zs], [2.37, Z0, v.x1, zs]]) { slab('plaster', a, b, d, e, S0, f - .012); floor(a, b, d, e, f); }
  for (const [n2, a, b, d, e, m] of P.fRooms) { const r = [fx(a) - .12, fz(b) - .12, fx(d) + .12, fz(e) + .12]; if (n2.startsWith('First-floor')) for (const [p, q, s, t] of [[r[0], r[1], v.x0, r[3]], [v.x1, r[1], r[2], r[3]], [v.x0, r[1], v.x1, v.z0], [v.x0, v.z1, v.x1, r[3]]]) slab(m, p, q, s, t, f - .05, f); else slab(m, r[0], r[1], r[2], r[3], f - .05, f + (m === 'wood' ? .002 : .004)); }
  // timber beams under the gallery and around the courtyard edge
  for (const x of [v.x0, v.x1]) for (const [a, b] of [[Z0, v.z0], [v.z1, ZV]]) slab('plaster', x - .06, a, x + .06, b, S0 + .004, S0 + .05); // backs the joint between slabs
  for (const z of [v.z0, v.z1]) slab('teak', v.x0 - .12, z - .09, v.x1 + .12, z + .09, S0 - .16, f + .02); for (const x of [v.x0, v.x1]) slab('teak', x - .09, v.z0, x + .09, v.z1, S0 - .16, f + .02);
  for (let z = v.z0 - .7; z > zs; z -= .7) slab('teak', gx(462), z - .05, gx(971), z + .05, S0 - .12, S0); for (let z = v.z1 + .7; z < gz(986); z += .7) slab('teak', gx(462), z - .05, gx(971), z + .05, S0 - .12, S0);
  for (let x = X0 + .5; x < X1; x += .8) slab('teak', x - .05, ZW, x + .05, ZV - .05, S0 - .12, S0); slab('teak', X0, ZV - .5, X1, ZV - .25, S0 - .02, f + .03);
  P.fWalls.forEach(w => wall(w, fx, fz, f, 'F'));
  rails(v.x0, v.z0 - .04, v.x1, v.z0 - .04, f); rails(v.x0, v.z1 + .04, v.x1, v.z1 + .04, f); rails(v.x0 - .04, v.z0, v.x0 - .04, v.z1, f); rails(v.x1 + .04, v.z0, v.x1 + .04, v.z1, f);
  rails(-2.3, zs + .02, .5, zs + .02, f);
  const zb = gz(1377); rails(X0 + .1, zb, X1 - .1, zb, f); rails(X0 + .12, ZW, X0 + .12, zb, f); rails(X1 - .12, ZW, X1 - .12, zb, f); rails(X1 - .1, fz(525), X1 - .1, fz(718), f);
  at(fx(440), f, (ZW + zb) / 2, E, () => { const l = zb - ZW; for (const x of [-l / 2, l / 2]) box('teak', .1, 2, .1, x); for (const h of [0, .95, 1.93]) box('teak', l, .07, .06, 0, h); for (let i = -6; i < 7; i++) for (const r of [-1, 1]) { const G = new THREE.BoxGeometry(.03, 1.15, .02); G.rotateZ(r * .6); G.translate(i * l / 14, 1.45, 0); put('teak', G); const G2 = G.clone(); G2.translate(0, -.95, 0); put('teak', G2); } solid(l, 2, .12); });

  const f_ = (px, pz, r, fn) => at(fx(px), f, fz(pz), r, fn), EX2 = fx(1393) - .15;
  at(WX + .18, f, fz(310), E, () => T.shelves(5.4, 2.3)); at(fx(195), f, fz(502) - .18, N, () => T.shelves(2.6, 2.3)); at(fx(290), f, fz(103) + .36, S, () => T.desk(5)); at(fx(615) - .36, f, fz(210), W, () => T.desk(3.4));
  for (const p of [243, 335]) { f_(p, 172, N, T.chair); at(fx(p), f + .77, fz(103) + .35, N, T.laptop); } f_(535, 220, E, T.chair); at(fx(615) - .38, f + .77, fz(220), E, () => at(0, 0, 0, N, T.laptop));
  f_(395, 250, 0, () => box('fabric', 2.6, .015, 2.2, 0, 0, 0, 0x8a3f30)); f_(410, 265, -2.3, T.armchair);
  at(WX + .45, f, fz(610), 0, T.tub); at(fx(270), f, fz(697) - .28, N, () => T.basin(1.7)); at(fx(398), f, fz(697) - .3, N, () => T.basin(.7));
  at(fx(160), f, fz(717) + .04, S, T.shower); f_(207, 785, E, () => T.partition(2)); at(fx(250), f, fz(717) + .42, S, T.toilet); at(fx(330), f, fz(717) + .29, S, () => T.basin()); at(fx(430) - .3, f, fz(770), W, () => T.wardrobe(1.1, 2));
  at(fx(196), f, fz(872) + .32, S, () => T.wardrobe(2.8)); at(WX + 1.1, f, fz(1165), E, () => T.bed(0x5f7a4f)); at(fx(430) - .26, f, fz(1165), W, () => T.tv(1.9));
  at(fx(910), f, fz(103) + .04, S, T.shower); f_(945, 195, 0, () => T.partition(1.9)); at(fx(884) + .42, f, fz(245), E, T.toilet); at(fx(884) + .3, f, fz(322), E, () => T.basin());
  at(EX2 - 1.1, f, fz(262), W, () => T.bed(0x3f6372)); at(fx(1062) + .26, f, fz(262), E, () => T.tv(1.9)); at(fx(1290), f, fz(502) - .32, N, () => T.wardrobe(2.6));
  at(fx(1225), f, fz(742) + .5, S, () => T.sofa(2)); at(EX2 - .5, f, fz(905), W, () => T.sofa(2)); at(fx(1225), f, fz(1022), N, () => T.sofa(2)); f_(1225, 905, 0, () => { box('fabric', 2.6, .015, 2.8, 0, 0, 0, 0xc4a46e); T.table(1, 1, .4); }); for (const p of [785, 1025]) at(EX2 - .35, f, fz(p), 0, () => T.table(.5, .5, .5));
  at(EX2 - .5, f, fz(1195), W, () => T.sofa(3)); f_(1222, 1198, 0, () => { box('fabric', 2.4, .015, 2.8, 0, 0, 0, 0x8e3b2c); T.table(.7, 1.3, .42); }); at(fx(1065) + .26, f, fz(1200), E, () => T.tv(2.1));
  f_(587, 1247, 0, () => T.roundTable()); f_(597, 1175, S, T.armchair); f_(510, 1210, 1.2, T.armchair); f_(515, 1300, 2.1, T.armchair); f_(990, 1140, 0, () => T.pottedPlant(1.7)); f_(1005, 1250, 0, () => T.pottedPlant(1.3)); f_(1340, 560, 0, () => T.pottedPlant(1.1)); f_(1340, 685, 0, () => T.pottedPlant(.9)); f_(1200, 625, 1.57, T.armchair); f_(150, 1420, 0, () => T.pottedPlant(1.1));

  // pictures and rugs
  const pic = (l, x, Yy, z, r, w, h2, a, b) => { on(l); at(x, Yy, z, r, () => T.picture(w, h2, a, b)); };
  pic('G', gx(1190), y + 1.35, gz(738) + .12, S, 1.3, .85, 0xd98f4a, 0x5a7a4a); pic('G', WX + .02, y + 1.5, gz(1110), E, 1.4, .8, 0x8fb0b8, 0x4f6f4a); pic('G', WX + .02, y + 1.5, gz(345), E, 1.4, .8, 0xe0b070, 0x9a5a38); pic('G', gx(623) + .02, y + 1.3, gz(1110), E, 1.1, 1.4, 0xc86a3a, 0x3f5a48); pic('G', gx(803) - .02, y + 1.3, gz(1110), W, 1.1, 1.4, 0xd8a050, 0x7a3a2a); pic('G', gx(1110), y + 1.35, gz(625) - .02, N, 1.6, 1, 0x9fb8a8, 0x5a7048);
  pic('F', WX + .02, f + 1.5, fz(1165), E, 1.4, .8, 0xd8b890, 0x6f8a5a); pic('F', EX2 - .02, f + 1.5, fz(262), W, 1.4, .8, 0x8aa8b8, 0x3f5a68); pic('F', EX2 - .02, f + 1.4, fz(1195), W, 1.8, .9, 0xe0a860, 0x7a4a30); pic('F', fx(450) - .02 + .04, f + 1.3, fz(780), E, .9, 1.2, 0xc87a4a, 0x4a6048);
  on('G'); g_(330, 1110, 0, () => T.rug(2.2, 2.8, 0x5a2a20, 0xc9a878)); g_(340, 340, 0, () => T.rug(2, 2.6, 0x39505a, 0xb8c0b0)); g_(713, 1110, 0, () => T.rug(1.6, 3, 0x7a2e20, 0xb8593a)); g_(400, 1195, -2.6, T.armchair); g_(300, 1195, 2.7, T.armchair); on('F'); f_(330, 1165, 0, () => T.rug(1.6, 2.8, 0x4a5a38, 0xd0c4a0)); f_(1180, 330, 0, () => T.rug(1.8, 2.6, 0x2f4a58, 0xc8c8b8));
  // ---- lights ----
  const pend = (l, X, Z, y0, list) => { on(l); for (const [px, pz, d = .55] of list) { at(X(px), y0 + 3, Z(pz), 0, () => T.lampPendant(d)); lamps.push([X(px), y0 + 2.3, Z(pz)]); } };
  pend('G', gx, gz, y, [[300, 470], [1120, 480], [1125, 825, .9], [1000, 1110], [1290, 1110], [420, 1050], [713, 1080], [900, 330], [530, 330], [330, 635], [330, 800], [515, 720], [925, 720], [715, 505], [715, 935], [400, 1320], [715, 1320], [1035, 1320], [1160, 685]]);
  pend('F', fx, fz, f, [[380, 290], [270, 610], [280, 780], [270, 1050], [960, 260], [1200, 380], [1225, 905], [1200, 1130], [500, 700], [1000, 700], [748, 440], [748, 1000], [748, 1240], [748, 1430]]);
  on('G'); for (const [a, b] of [[330, 340], [1130, 330], [400, 1130]]) at(gx(a), 3.6, gz(b), .4, T.fan); on('F'); for (const [a, b] of [[250, 1100], [1190, 260], [1225, 1000]]) at(fx(a), 6.9, fz(b), .4, T.fan);

  // ---- roof ----
  on('roof'); const top = f + 3;
  for (const [a, b, d, e] of [[X0, Z0, v.x0, ZW + .15], [v.x1, Z0, X1, ZW + .15], [v.x0, Z0, v.x1, v.z0], [v.x0, v.z1, v.x1, ZW + .15]]) slab('ceiling', a, b, d, e, top, top + .08);
  const o = { x0: X0 - .9, x1: X1 + .9, z0: Z0 - .9, z1: ZW + .9 }, i = { x0: v.x0 + .45, x1: v.x1 - .45, z0: v.z0 + .45, z1: v.z1 - .45 }, r = { x0: (o.x0 + i.x0) / 2, x1: (o.x1 + i.x1) / 2, z0: (o.z0 + i.z0) / 2, z1: (o.z1 + i.z1) / 2 }, oy = 6.72, ry = 9.35, iy = 6.8;
  slopes(o, oy, r, ry); slopes(i, iy, r, ry);
  const cor = q => [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]], O = cor(o), R = cor(r), I = cor(i);
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; ridge([O[k][0], oy + .02, O[k][1]], [R[k][0], ry + .02, R[k][1]]); ridge([R[k][0], ry + .02, R[k][1]], [R[j][0], ry + .02, R[j][1]]); }
  const fascia = (q, h, s) => { slab('teak', q.x0, q.z0 - s, q.x1, q.z0 + s, h - .2, h); slab('teak', q.x0, q.z1 - s, q.x1, q.z1 + s, h - .2, h); slab('teak', q.x0 - s, q.z0, q.x0 + s, q.z1, h - .2, h); slab('teak', q.x1 - s, q.z0, q.x1 + s, q.z1, h - .2, h); }; fascia(o, oy, .025); fascia(i, iy, .025);
  // skirt roof over the first-floor balcony (as on the site plan)
  const b0 = { x0: X0 - .5, x1: X1 + .5, z1: ZW + .3, y: 6.68 }, b1 = { x0: X0 - .9, x1: X1 + .9, z1: ZV + .85, y: 6.05 };
  quad('roof', [b1.x0, b1.y, b1.z1], [b1.x1, b1.y, b1.z1], [b0.x1, b0.y, b0.z1], [b0.x0, b0.y, b0.z1]); quad('ceiling', [b0.x0, b0.y - .1, b0.z1], [b0.x1, b0.y - .1, b0.z1], [b1.x1, b1.y - .1, b1.z1], [b1.x0, b1.y - .1, b1.z1]); slab('teak', b1.x0, b1.z1 - .025, b1.x1, b1.z1 + .025, b1.y - .2, b1.y);
  slab('teak', X0, gz(1377) - .08, X1, gz(1377) + .08, f + 2.18, f + 2.34);
  // west gable
  const zg = P.sz(645), gw = 2.5, gt = 9.0, gb = 6.95, wx = o.x0 - .5, inx = wx + 5.2; quad('roof', [wx, gb, zg - gw], [inx, gb, zg - gw], [inx, gt, zg], [wx, gt, zg].map((q, k) => q)); quad('roof', [inx, gb, zg + gw], [wx, gb, zg + gw], [wx, gt, zg], [inx, gt, zg]);
  { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([wx + .4, gb, zg - gw + .3, wx + .4, gb, zg + gw - .3, wx + .4, gt - .25, zg], 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute([-1, 0, 0, -1, 0, 0, -1, 0, 0], 3)); G.setIndex([0, 1, 2]); put('teak', G); } ridge([wx, gt + .02, zg], [inx - .5, gt + .02, zg]);
}

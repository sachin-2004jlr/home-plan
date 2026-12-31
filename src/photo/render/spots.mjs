import { gx, gz, fx, fz, sx, sz } from './plan.js'; import { writeFileSync, readFileSync } from 'node:fs';
const G = (a, b) => [gx(a), gz(b)], F = (a, b) => [fx(a), fz(b)], S = (a, b) => [sx(a), sz(b)], O = 1.65, GF = 2.2, FF = 5.5;
// id, name, group, [x,z], eye height, look-at [x,z], neighbours
const L = [
 ['gate', 'Main entry gate', 'Outside', S(768, 1392), O, S(766, 1200), 'lane'],
 ['lane', 'Narrow entry lane', 'Outside', S(762, 1235), O, S(790, 1108), 'tamarind'],
 ['tamarind', 'Tamarind tree', 'Outside', S(752, 1085), O, S(797, 1108), 'parking'],
 ['parking', 'Parking and tractor', 'Outside', S(733, 940), O, S(790, 860), 'front,drive'],
 ['front', 'Front of the house', 'Outside', [1.5, 17.4], O, [-1, 10], 'jagali,garden'],
 ['garden', 'Garden, west side', 'Outside', S(236, 800), O, S(300, 640), ''],
 ['drive', 'Drive to the farm', 'Outside', S(768, 560), O, S(800, 380), 'track'],
 ['track', 'Farm track', 'Outside', S(850, 337), O, S(930, 420), 'farm1,plot'],
 ['farm1', 'Arecanut farm', 'Outside', S(902, 235), O, S(860, 120), 'farm2'],
 ['farm2', 'Deep in the arecanut farm', 'Outside', S(905, 125), O, S(1000, 90), ''],
 ['plot', 'Vegetable plot', 'Outside', S(1015, 372), O, S(900, 470), 'shed'],
 ['shed', 'Farm shed and compost yard', 'Outside', S(1350, 385), O, S(1450, 365), ''],
 ['jagali', 'Jagali (entrance veranda)', 'Ground floor', G(715, 1325), GF, G(1100, 1300), 'foyer,jagaliw'],
 ['jagaliw', 'Jagali, west end', 'Ground floor', G(330, 1330), GF, G(1000, 1300), ''],
 ['foyer', 'Thotti entrance / foyer', 'Ground floor', G(715, 1120), GF, G(715, 700), 'chavs'],
 ['chavs', 'Chavadi (colonnaded walkway)', 'Ground floor', G(715, 930), GF, G(760, 560), 'court,bed1,dining,chavw'],
 ['court', 'Thotti (open courtyard)', 'Ground floor', G(700, 770), 1.95, G(860, 480), 'chavn,living,chavw'],
 ['chavw', 'Chavadi, west side', 'Ground floor', G(512, 640), GF, G(900, 800), 'guest,chavn,bed1'],
 ['chavn', 'Chavadi, north side', 'Ground floor', G(700, 505), GF, G(715, 800), 'puja,stairs,living'],
 ['living', 'Grand living room / Baithak', 'Ground floor', G(1045, 560), GF, G(1190, 280), 'dining'],
 ['dining', 'Dining hall / Oota mane', 'Ground floor', G(1022, 945), GF, G(1180, 800), 'kitchen'],
 ['kitchen', 'Kitchen / Adige mane', 'Ground floor', G(1040, 1095), GF, G(930, 1226), 'utility'],
 ['utility', 'Utility / pantry', 'Ground floor', G(1262, 1070), GF, G(1330, 1210), ''],
 ['puja', 'Puja room / Devara mane', 'Ground floor', G(868, 395), GF, G(960, 325), ''],
 ['bed1', 'Master bedroom 1', 'Ground floor', G(480, 1010), GF, G(230, 1130), 'bath1'],
 ['bath1', 'Master bath 1', 'Ground floor', G(340, 835), GF, G(230, 740), ''],
 ['guest', 'Guest bedroom 2', 'Ground floor', G(400, 480), GF, G(220, 320), ''],
 ['stairs', 'Staircase landing', 'Ground floor', [0, -12.5], GF + 1.65, [1.5, -6], 'galn'],
 ['galn', 'First-floor gallery, north', 'First floor', F(748, 455), FF, F(748, 800), 'study,bed4,galw,gals'],
 ['galw', 'First-floor gallery, west', 'First floor', F(495, 800), FF, F(900, 640), 'bed3,gals'],
 ['gals', 'First-floor gallery, south', 'First floor', F(748, 1010), FF, F(748, 600), 'sitout,lounge'],
 ['study', 'Study / library', 'First floor', F(400, 400), FF, F(180, 150), ''],
 ['bed3', 'Master bedroom 3', 'First floor', F(385, 960), FF, F(150, 1180), 'balcony'],
 ['balcony', 'Private balcony', 'First floor', F(280, 1440), FF, F(150, 1800), ''],
 ['sitout', 'Sit-out terrace', 'First floor', F(748, 1190), FF, F(540, 1250), 'balcs'],
 ['balcs', 'Front balcony', 'First floor', F(748, 1450), FF, F(1000, 2000), ''],
 ['lounge', 'Family living / TV lounge', 'First floor', F(1105, 1040), FF, F(1330, 900), ''],
 ['bed4', 'Bedroom 4', 'First floor', F(1100, 440), FF, F(1330, 230), ''],
 ['air', 'Drone view, front', 'From above', [24, 34], 24, [0, 0], 'air2'],
 ['air2', 'Drone view, farm', 'From above', [4, -34], 26, [24, -60], ''],
];
const J = JSON.parse(readFileSync('../out/scene.json')), R = v => +v.toFixed(3), out = {}; for (const [id, name, group, p, h, l, n] of L) out[id] = { name, group, p: [R(p[0]), h, R(p[1])], look: Math.round(Math.atan2(-(l[0] - p[0]), -(l[1] - p[1])) * 180 / Math.PI), to: n ? n.split(',') : [] };
for (const [k, s] of Object.entries(out)) for (const n of s.to) if (!out[n].to.includes(k)) out[n].to.push(k);
for (const [k, s] of Object.entries(out)) { let d = 9, w; for (const b of J.solids) { if (b.y0 > s.p[1] + .1 || b.y1 < s.p[1] - 1) continue; const q = Math.hypot(Math.max(b.x0 - s.p[0], 0, s.p[0] - b.x1), Math.max(b.z0 - s.p[2], 0, s.p[2] - b.z1)); if (q < d) { d = q; w = b; } } if (d < .7) console.log(k, 'nearest object', d.toFixed(2), 'top', w.y1.toFixed(1)); if (!s.to.length) console.log('no link', k); }
writeFileSync('../spots.json', JSON.stringify(out, null, 1)); console.log(Object.keys(out).length);

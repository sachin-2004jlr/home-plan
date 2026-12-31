// The drawing, as data. Coordinates are pixels measured off the plan image and
// converted to metres here. World axes: x = east, y = up, z = south. Origin = house centre.
export const FT = 0.3048;

// Ground-floor drawing px -> metres
export const gx = p => (p - 713.5) * 0.02345, gz = p => (p - 197) * 0.02345 - 14;
// First-floor drawing px -> metres
export const fx = p => (p - 747.5) * 0.01956, fz = p => (p - 75) * 0.01936 - 14;
// Site drawing px -> metres. North of py=310 the farmland is stretched so it really measures 2 acres.
export const NORTH = -105;
export const sx = p => (p - 310) / 15.1 - 12.86;
// The lane south of py=1040 is lengthened so two 60 ft frontages (120 ft) fit between the farm wall and the road.
const flat = p => (p - 462) / 15.1 - 14, LANE = 1.493;
export const sz = p => p > 1358 ? flat(p) + (flat(1358) - flat(1040)) * (LANE - 1) : p > 1040 ? flat(1040) + (flat(p) - flat(1040)) * LANE : p > 310 ? flat(p) : -24.07 - (310 - p) / 278 * (-24.07 - NORTH);

export const Y = { G: 0.6, F: 3.9, wall: 3.0, court: 0.3 };

// Openings: [kind, from, to, side, hinge]
// d door, D double door, o open archway, w window, v high bathroom window
// side = which way the leaf swings (+1 = +axis, -1 = -axis); hinge a|b = which end
export const gWalls = [
  // axis, constant, from, to, thickness, openings
  ['h', 207, 176, 1251, .3, [['w', 267, 362], ['v', 502, 562], ['v', 873, 932], ['w', 1070, 1165]]],
  ['h', 1237, 176, 1381, .3, [['w', 255, 345], ['w', 450, 538], ['D', 655, 775, -1], ['w', 888, 975], ['w', 1083, 1168], ['v', 1283, 1338]]],
  ['v', 176, 207, 1237, .3, [['v', 605, 667], ['v', 772, 835]]],
  ['v', 1251, 207, 996, .3, [['w', 337, 450], ['v', 664, 712], ['w', 810, 912]]],
  ['v', 1381, 996, 1237, .3, []],
  ['h', 996, 452, 1381, .2, [['o', 645, 780], ['d', 877, 940, 1, 'a'], ['o', 990, 1067], ['d', 1283, 1338, 1, 'a']]],
  ['v', 813, 996, 1237, .2, []],
  ['v', 613, 996, 1237, .2, []],
  ['v', 1200, 996, 1237, .2, [['d', 1010, 1068, 1, 'a']]],
  ['v', 452, 207, 996, .2, [['d', 365, 425, 1, 'b'], ['d', 483, 543, -1, 'b'], ['d', 903, 963, -1, 'a']]],
  ['h', 558, 176, 452, .2, [['d', 333, 392, 1, 'b']]],
  ['h', 718, 176, 452, .2, []],
  ['h', 882, 176, 452, .2, [['d', 335, 392, -1, 'b']]],
  ['h', 443, 452, 611, .2, []],
  ['h', 443, 819, 981, .2, [['d', 835, 890, -1, 'a']]],
  ['v', 611, 207, 443, .2, []],
  ['v', 819, 207, 443, .2, []],
  ['v', 981, 207, 996, .2, [['o', 545, 627], ['o', 644, 731], ['o', 787, 915]]],
  ['h', 635, 981, 1251, .2, []],
  ['h', 738, 981, 1251, .2, []],
  ['v', 1083, 635, 738, .2, [['d', 672, 728, 1, 'b']]],
];
export const fWalls = [
  ['h', 88, 103, 1393, .3, [['w', 218, 333], ['w', 480, 562], ['w', 695, 797], ['v', 932, 1000], ['w', 1162, 1278]]],
  ['v', 103, 88, 1335, .3, [['v', 568, 654], ['v', 756, 820]]],
  ['v', 1393, 88, 512, .3, []],
  ['v', 1393, 732, 1335, .3, [['w', 845, 978]]],
  ['h', 1335, 103, 440, .3, [['D', 212, 338, 1]]],
  ['h', 1335, 1050, 1393, .3, [['D', 1160, 1285, 1]]],
  ['h', 512, 103, 440, .2, []],
  ['h', 373, 440, 625, .2, []],
  ['v', 440, 373, 1335, .2, [['d', 410, 488, -1, 'b'], ['d', 533, 608, -1, 'a'], ['d', 885, 962, -1, 'a']]],
  ['v', 625, 88, 373, .2, []],
  ['h', 707, 103, 440, .2, []],
  ['h', 862, 103, 440, .2, [['d', 287, 357, -1, 'b']]],
  ['v', 874, 88, 373, .2, []],
  ['h', 373, 874, 1052, .2, [['d', 962, 1035, -1, 'b']]],
  ['v', 1052, 88, 732, .2, [['d', 410, 488, 1, 'b'], ['D', 567, 685, 1]]],
  ['h', 512, 1052, 1393, .2, []],
  ['h', 732, 1052, 1393, .2, []],
  ['h', 1080, 440, 1050, .3, [['w', 522, 628], ['D', 682, 815, 1], ['w', 865, 968]]],
  ['v', 1050, 1080, 1335, .3, []],
];

// name, x0, z0, x1, z1 (drawing px), floor finish, optional [standX, standZ, lookX, lookZ]
export const gRooms = [
  ['Jagali (raised entrance veranda)', 165, 1247, 1262, 1393, 'oxide', [560, 1330, 1000, 1300]],
  ['Thotti entrance / foyer', 623, 1006, 803, 1226, 'cream', [715, 1190, 715, 800]],
  ['Thotti (open courtyard)', 560, 562, 870, 873, null, [610, 860, 860, 560]],
  ['Chavadi (colonnaded walkway)', 462, 453, 971, 986, 'oxide', [500, 960, 760, 560]],
  ['Grand living room / Baithak', 991, 217, 1241, 625, 'cream', [1010, 590, 1190, 280]],
  ['Dining hall / Oota mane', 991, 748, 1241, 986, 'cream', [1010, 960, 1180, 800]],
  ['Kitchen / Adige mane', 823, 1006, 1190, 1226, 'cream', [1030, 1020, 960, 1220]],
  ['Utility / pantry', 1210, 1006, 1370, 1226, 'grey', [1235, 1030, 1330, 1210]],
  ['Puja room / Devara mane', 829, 217, 971, 433, 'cream', [860, 410, 940, 310]],
  ['Powder room', 1093, 645, 1241, 728, 'bath', [1110, 700, 1230, 680]],
  ['Wash passage', 991, 645, 1073, 728, 'cream', null],
  ['Master bedroom 1', 186, 892, 603, 1226, 'cream', [540, 1030, 230, 1110]],
  ['Master bath 1', 186, 728, 442, 872, 'bath', [365, 850, 230, 750]],
  ['Guest bedroom 2', 186, 217, 442, 548, 'cream', [425, 510, 210, 300]],
  ['Guest bath', 186, 568, 442, 708, 'bath', [365, 590, 230, 690]],
  ['Bath (north)', 462, 217, 601, 433, 'bath', [485, 400, 580, 270]],
  ['Staircase', 621, 217, 809, 433, null, null],
];
export const fRooms = [
  ['Study / library', 118, 103, 615, 363, 'cream', [420, 350, 180, 130]],
  ['Study / library', 118, 363, 430, 502, 'cream', null],
  ['Study bathroom', 118, 522, 430, 697, 'bath', [410, 570, 150, 640]],
  ['Master bath 3', 118, 717, 430, 852, 'bath', [325, 835, 200, 740]],
  ['Master bedroom 3', 118, 872, 430, 1320, 'wood', [410, 925, 150, 1200]],
  ['Private balcony (master)', 95, 1348, 440, 1523, 'oxide', [275, 1400, 200, 1700]],
  ['Sit-out terrace', 450, 1095, 1040, 1348, 'oxide', [920, 1200, 540, 1240]],
  ['Sit-out terrace', 440, 1348, 1405, 1523, 'oxide', null],
  ['Bath (first floor)', 884, 103, 1042, 363, 'bath', [1000, 340, 900, 190]],
  ['Bedroom 4', 1062, 103, 1380, 502, 'wood', [1090, 450, 1330, 230]],
  ['Private balcony (east)', 1062, 522, 1395, 722, 'oxide', [1100, 625, 1500, 625]],
  ['Family living / TV lounge', 1062, 742, 1380, 1320, 'wood', [1075, 1050, 1330, 860]],
  ['First-floor gallery', 450, 383, 1062, 1065, 'wood', [500, 1030, 760, 600]],
];

// Site features (site drawing px)
export const boundary = [[194, 32], [1512, 32], [1512, 556], [828, 556], [828, 1358], [818, 1358], null, [718, 1358], [710, 1358], [710, 1283], null, [710, 1246], [710, 1100], null, [710, 1064], [710, 960], [194, 960], [194, 32]];
// Two neighbouring 60 x 100 ft sites, both facing east onto the lane: [name, x0, z0, x1, z1] in metres, gate centre z
export const lots = [["Someone's land", -17.08, 37.44, 13.4, 55.72, 46.5], ["Someone's house", -17.08, 19.15, 13.4, 37.44, 28.4]];
export const inside = [[194, 32], [1512, 32], [1512, 556], [828, 556], [828, 1358], [710, 1358], [710, 960], [194, 960]];

// Guided tour. G/F/S = which drawing the point is on; M = metres
const G = (a, b) => [gx(a), gz(b)], F = (a, b) => [fx(a), fz(b)], S = (a, b) => [sx(a), sz(b)];
export const tour = [
  { p: S(768, 1410), say: 'Main entry gate on the south road. A 12 ft lane leads in.' },
  { p: S(764, 1230) },
  { p: S(757, 1130), look: S(797, 1108), say: 'The big tamarind tree, preserved with circular seating.' },
  { p: S(752, 1010) },
  { p: S(738, 930), look: S(790, 860), say: 'Parking for cars and the tractor, kept clear of trees.' },
  { p: S(560, 925) },
  { p: G(715, 1500), look: G(715, 1200), say: 'The Thotti Mane: a two-storey courtyard house under a tiled roof.' },
  { p: G(715, 1320), look: G(1100, 1310), say: 'Jagali: the raised entrance veranda with carved wooden columns.' },
  { p: G(715, 1130) },
  { p: G(715, 935), look: G(715, 600), say: 'The thotti: a central courtyard, open to the sky.' },
  { p: G(500, 932) },
  { p: G(405, 934), look: G(230, 1090), say: 'Master bedroom 1, with its own bath.' },
  { p: G(500, 932) }, { p: G(715, 935) }, { p: G(925, 935) }, { p: G(930, 860) },
  { p: G(1030, 905), look: G(1150, 810), say: 'Dining hall (Oota Mane), open to the courtyard.' },
  { p: G(1028, 1000) },
  { p: G(1000, 1090), look: G(960, 1225), say: 'Kitchen (Adige Mane), with the utility room beyond.' },
  { p: G(908, 1075) }, { p: G(908, 945) }, { p: G(930, 860) }, { p: G(930, 588) },
  { p: G(1050, 582), look: G(1180, 300), say: 'Grand living room (Baithak).' },
  { p: G(930, 588) }, { p: G(932, 485) },
  { p: G(863, 482), look: G(925, 320), say: 'Puja room (Devara Mane).' },
  { p: G(660, 482) }, { p: [-1.42, -8.6] }, { p: [-1.42, -12.6] }, { p: [1.47, -12.6] }, { p: [1.47, -7.6] },
  { p: F(748, 440), look: F(748, 800), say: 'First-floor gallery, looking down into the courtyard.' },
  { p: F(500, 448) },
  { p: F(370, 440), look: F(250, 150), say: 'Study and library.' },
  { p: F(495, 448) }, { p: F(495, 922) },
  { p: F(390, 922), look: F(150, 1180), say: 'Master bedroom 3, opening to a private balcony.' },
  { p: F(495, 922) }, { p: F(495, 1000) }, { p: F(748, 1000) },
  { p: F(748, 1180), look: F(540, 1250), say: 'Sit-out terrace above the entrance veranda.' },
  { p: F(748, 1440), look: F(748, 2200) },
  { p: F(748, 1000) },
  { p: F(1085, 1000), look: F(1330, 1000), say: 'Family living and TV lounge.' },
  { p: S(768, 540), jump: 1, look: S(780, 400), say: 'Behind the house, the farm track leads to the plantation.' },
  { p: S(800, 390) }, { p: S(850, 337) },
  { p: S(948, 336) },
  { p: S(925, 275) },
  { p: S(902, 225), look: S(820, 150), say: 'Two acres of arecanut palms.' },
  { p: S(905, 130), look: S(1000, 60) },
];

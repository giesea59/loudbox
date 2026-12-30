/* vesper-plan.js: where everything in Vesper is. One list for everybody: whoever draws a map, the tram, and whoever builds a district (vesper-places.json is the same list with door and stop worked out, plain data).
   Metres, x to the east, y to the north, the same as the streets that stand (town/roam/city.json); the golden tower is at 396, 640.
   lands    the districts of the painted town (town/land.js has the same twelve). done: 1 it stands, 0 it is planned. nth: the order they are built in. at: where its name is written
   places   every theme and every game of land.js, once: [id, name, land, theme, game, x, y]. up: the floor, when not on the street
   more     what belongs to the town and opens nothing: ways in, landmarks, the police
   streets  the ones to come; those that stand are read from city.json and never written down twice
   trams    a line, its stops; loop: it comes round again
   plots    ground kept free for a house, with its door: { x0, y0, x1, y1 } the walls outside, door: middle of the opening, w wide, h high, faces: the way one looks coming out */
(() => {
const V = {
  tower: [396, 640],
  lands: {
    harbor:   { name: 'The harbor', nth: 1, c: '#e8a45c', at: [150, -205], p: [[-60, -112], [340, -112], [340, -66], [-75, -66]] },
    downtown: { name: 'Downtown', nth: 2, c: '#ff4fa3', at: [560, 330], p: [[340, -50], [812, -50], [812, 395], [505, 395], [505, 660], [345, 660], [345, 250], [370, 200]] },
    fair:     { name: 'The fair', nth: 3, c: '#ffd23f', at: [590, -350], p: [[430, -112], [690, -112], [710, -232], [800, -232], [800, -322], [655, -322], [640, -232], [430, -215]] },
    sports:   { name: 'The sports park', nth: 4, c: '#7be36a', at: [1180, -70], p: [[930, -110], [1420, -110], [1450, 430], [1010, 430], [930, 330]] },
    river:    { name: 'The river', nth: 5, c: '#ff7a6b', at: [700, 965], p: [[725, 450], [1010, 450], [1030, 860], [960, 900], [725, 890]] },
    old:      { name: 'Old town', nth: 6, c: '#c79bff', at: [135, 460], p: [[-30, -40], [340, -40], [365, 200], [340, 250], [340, 690], [-10, 690], [-30, 240]] },
    coast:    { name: 'The coast', nth: 7, c: '#4fe0d2', at: [-215, 960], p: [[-95, -60], [-40, -60], [-40, 700], [40, 760], [-60, 990], [-330, 940], [-460, 740], [-290, 520], [-290, 420], [-165, 330], [-150, 60]] },
    woods:    { name: 'The woods', nth: 8, c: '#5fae5a', at: [1265, 1140], p: [[1035, 640], [1440, 620], [1470, 1010], [1180, 1110], [1035, 960]] },
    dry:      { name: 'The dry country', nth: 9, c: '#ff8b4a', at: [1760, 520], p: [[1460, 480], [2080, 560], [2060, 980], [1480, 960]] },
    mountain: { name: 'The mountain', nth: 10, c: '#a9d4ff', at: [1130, 1880], p: [[820, 1260], [1390, 1260], [1420, 1700], [1130, 1780], [800, 1560]] },
    sea:      { name: 'The sea', nth: 11, c: '#4d8dff', at: [-560, 80], p: [] },
    sky:      { name: 'The sky', nth: 12, c: '#dfe6ff', at: [1640, 1330], p: [] },
  },
  places: [
    // the harbor: the houses round the cobbled square, west to east as in the painting
    ['pool', 'The pool hall', 'harbor', 'pool', 'pool', 77, -78], ['axe', 'The axe shed', 'harbor', '', 'axe', 96, -78], ['darts', 'The pub', 'harbor', 'darts', 'darts', 113, -78], ['foosball', 'The table before the pub', 'harbor', '', 'foosball', 121, -88],
    ['shuffle', 'Upstairs in the pub', 'harbor', '', 'shuffle', 109, -73, 1], ['casino', 'The old bank', 'harbor', 'casino', '', 136, -78], ['smash', 'The yard on the quay', 'harbor', 'smash', '', 150, -130], ['pirate', 'The pirate ship', 'harbor', 'pirate', '', 215, -166],
    ['finger', 'The potter’s window', 'old', '', 'finger', 150, -78], ['plasma', 'The potter’s door', 'old', 'plasma', '', 156, -80], ['lava_lamp', 'The lamp shop', 'old', 'lava_lamp', '', 164, -78], ['ink', 'Over the lamp shop', 'old', 'ink', '', 166, -73, 2],
    ['pingpong', 'The garage', 'old', 'pingpong', 'pingpong', 177, -78], ['checkers', 'Over the garage', 'old', '', 'checkers', 178, -73, 1], ['boxing', 'The ring over the bakery', 'old', '', 'boxing', 192, -76, 1], ['bricks', 'The chapel’s window', 'old', '', 'bricks', 50, 616],
    // downtown: up Crown Street from the railway, left and right as in the painting
    ['terminal', 'The green screen', 'downtown', 'terminal', '', 341, -10], ['namesong', 'The picture house', 'downtown', '', 'namesong', 344, 4], ['plinko', 'The lobby', 'downtown', '', 'plinko', 340, 18], ['nightradio', 'The window with the red lamp', 'downtown', 'nightradio', '', 346, 32, 2],
    ['alley', 'Neon Alley', 'downtown', 'alley', '', 205, 208], ['classic', 'The record shop', 'downtown', 'classic', '', 348, 46], ['smoke', 'The blue door', 'downtown', 'smoke', '', 350, 60], ['chess', 'The office with the light on', 'downtown', '', 'chess', 355, 102, 3],
    ['rain', 'The corner window in the rain', 'downtown', 'rain', '', 372, 5], ['bowling', 'The bowling hall', 'downtown', 'bowling', 'bowling', 377, 26], ['caustics', 'The glass pool', 'downtown', 'caustics', '', 398, 48], ['streamroom', 'The purple windows', 'downtown', 'streamroom', '', 400, 72, 3],
    ['oil_slick', 'The gas station', 'downtown', 'oil_slick', '', 381, 90], ['trip', 'The painted wall', 'downtown', 'trip', '', 384, 111], ['metal', 'The chrome ring', 'downtown', 'metal', '', 384, 130], ['glitch', 'The giant screen', 'downtown', 'glitch', '', 387, 150],
    ['comic', 'The newsstand', 'downtown', 'comic', '', 363, 158], ['race', 'The starting line', 'downtown', '', 'race', 372, 176], ['arena', 'The arena', 'downtown', 'arena', '', 482, 92],
    // the fair
    ['golf', 'Eighteen small holes', 'fair', 'golf', 'golf', 500, -176], ['tug', 'The rope on the lawn', 'fair', '', 'tug', 572, -138], ['cornhole', 'The bag boards', 'fair', '', 'cornhole', 566, -168], ['horseshoes', 'The sand pits', 'fair', '', 'horseshoes', 592, -190],
    ['kaleido', 'The mirror carousel', 'fair', 'kaleido', '', 560, -150], ['hoops', 'The pink cage', 'fair', 'hoops', 'hoops', 622, -132], ['skee', 'The rolling alleys', 'fair', 'skee', 'skee', 644, -124], ['whack', 'The red barn stall', 'fair', 'whack', 'whack', 660, -150],
    ['gallery', 'The tin ducks', 'fair', 'gallery', 'gallery', 668, -178], ['dunk', 'The water tank', 'fair', '', 'dunk', 642, -166], ['striker', 'The bell tower', 'fair', '', 'striker', 652, -206], ['claw', 'The glass claw', 'fair', '', 'claw', 698, -296], ['pinball', 'The pinball row', 'fair', '', 'pinball', 714, -280],
    ['arcade', 'The hall on the pier', 'fair', 'arcade', 'arcade', 740, -280], ['pusher', 'The coin machines', 'fair', '', 'pusher', 766, -296], ['hockey', 'The air tables', 'fair', 'hockey', 'hockey', 786, -280],
    // the river
    ['lantern', 'The lantern bridge', 'river', 'lantern', '', 883, 716], ['dojo', 'The drum hall', 'river', 'dojo', '', 985, 712], ['sakura', 'The cherry walk', 'river', 'sakura', '', 760, 705], ['pond', 'The koi pond', 'river', 'pond', '', 760, 560], ['discgolf', 'The lamp path', 'river', '', 'discgolf', 738, 672],
    ['lab', 'The power station', 'river', 'lab', '', 985, 486], ['meltdown', 'The green outflow', 'river', 'meltdown', '', 938, 487],
    // the sports park
    ['kick', 'The stadium', 'sports', 'kick', 'kick', 1062, -2], ['penalty', 'The football ground', 'sports', '', 'penalty', 1062, 184], ['derby', 'The ballpark', 'sports', '', 'derby', 1392, 180], ['tennis', 'The tennis courts', 'sports', '', 'tennis', 1232, 20], ['range', 'The driving range', 'sports', '', 'range', 1400, -10],
    ['shootout', 'The ice hall', 'sports', '', 'shootout', 1212, 184], ['curling', 'The curling house', 'sports', '', 'curling', 1258, 184],
    // the woods
    ['haunt', 'The haunted house', 'woods', 'haunt', '', 1120, 935], ['archery', 'The archery field', 'woods', '', 'archery', 1185, 1035], ['wizard', 'The stone tower', 'woods', 'wizard', '', 1245, 1000], ['meadow', 'The firefly meadow', 'woods', 'meadow', '', 1300, 985], ['blackhole', 'The observatory', 'woods', 'blackhole', '', 1350, 905], ['airship', 'The airship', 'woods', 'airship', '', 1175, 860],
    // the mountain
    ['snow', 'The log cabin', 'mountain', 'snow', '', 985, 1210], ['northern', 'The camp on the ice', 'mountain', 'northern', '', 905, 1260], ['aurora', 'The green lake', 'mountain', 'aurora', '', 930, 1130], ['ski', 'The ski run', 'mountain', '', 'ski', 1010, 1290], ['hoard', 'The cave behind the falls', 'mountain', 'hoard', '', 1100, 1262], ['forge', 'The gate in the rock', 'mountain', 'forge', '', 1330, 1232],
    // the dry country
    ['west', 'The western street', 'dry', 'west', '', 1700, 476], ['storm', 'The red barn, where the chase starts', 'dry', 'storm', 'storm', 1560, 560], ['hill', 'The canyon road', 'dry', '', 'hill', 1770, 640], ['tomb', 'The tomb in the red rock', 'dry', 'tomb', '', 1880, 476], ['firefight', 'The tents behind the rock', 'dry', 'firefight', '', 1965, 650],
    // the coast
    ['outrun', 'The motel', 'coast', 'outrun', '', -196, 440], ['embers', 'The fire on the beach', 'coast', 'embers', '', -262, 424], ['anime', 'The drive-in', 'coast', 'anime', '', -20, 800], ['starship', 'The launch pad', 'coast', 'starship', '', -310, 830],
    // the sea, by boat from the harbor
    ['voyage', 'The tall ship', 'sea', 'voyage', '', -330, -150], ['deepsea', 'The diving boat', 'sea', 'deepsea', '', -330, 190], ['sunken', 'The drowned city', 'sea', 'sunken', '', -480, -140], ['titan', 'The eyes in the fog', 'sea', 'titan', '', -640, 300], ['jungle', 'The temple island', 'sea', 'jungle', '', -640, -260], ['volcano', 'The volcano', 'sea', 'volcano', '', -760, 560],
    // the sky
    ['sky', 'The sky', 'sky', 'sky', '', 1195, 870], ['stardeck', 'The ship over the ballpark', 'sky', 'stardeck', 'stardeck', 1392, 180],
  ],
  more: [
    ['lane', 'Lantern Lane', 'old', 0, 14, 'stands: five shops and a bar, twenty lit rooms upstairs'], ['oldcrown', 'Old Crown Street', 'old', 10, -14, 'stands: the Orpheum, a bakery, books, soup, flowers, needles'],
    ['tower', 'The golden tower', 'downtown', 396, 640, 'stands'], ['station', 'Vesper Station', 'downtown', 564, 220, 'stands'], ['theatre', 'Meridian Theatre', 'downtown', 548, 657, 'stands'], ['foundry', 'The bell foundry', 'downtown', 490, 285, 'stands'], ['fire', 'The fire station', 'downtown', 519, 283, 'stands'],
    ['market', 'Market Hall', 'old', 289, 626, 'stands'], ['chapel', 'The chapel', 'old', 47, 622, 'stands'], ['palm', 'The palm house', 'downtown', 656, 516, 'stands'], ['hotel', 'Hotel Aurelia', 'downtown', 485, 654, 'stands'], ['bandstand', 'Lantern Place', 'old', 42, 289, 'stands'],
    ['arch', 'The arch to the farmland', 'downtown', 349, -58, 'stands: the storm towns and the missions are behind it'], ['train', 'The train bridge comes in', 'downtown', 546, 595, 'stands'],
    ['police', 'The police station', 'harbor', 258, -78, 'new'], ['wheel', 'The big wheel', 'fair', 722, -204, 'new'], ['light', 'The lighthouse', 'coast', -398, 706, 'new'], ['landing', 'The boat landing', 'harbor', 290, -152, 'new'],
  ],
  plots: {
    bar:    { x0: 102, y0: -84.5, x1: 124, y1: -70.5, floors: 2, door: [113, -84.5], w: 1.8, h: 2.25, step: .15, faces: [0, -1], also: { at: [102, -77.5], w: 1.2, h: 2.1, to: 'the axe shed and the pool hall next door' } },
    police: { x0: 246, y0: -84.5, x1: 270, y1: -68.5, floors: 2, door: [254, -84.5], w: 1.8, h: 2.25, step: .15, faces: [0, -1], also: { at: [265, -84.5], w: 3.4, h: 3.0, to: 'the yard for the patrol car' } },
  },
  streets: [
    { name: 'Quay Street', w: 27, tram: 1, pts: [[-75, -98], [232, -98], [430, -98], [700, -98], [930, -98], [1100, -95], [1290, -92], [1450, -70], [1530, -20]] },
    { name: 'Shore Road', w: 27, tram: 1, pts: [[-75, -98], [-112, -60], [-125, 60], [-138, 200], [-132, 330], [-150, 430], [-142, 530], [-120, 620], [-118, 700], [-70, 752]] },
    { name: 'Rope Street', w: 14, pts: [[232, -31], [232, -98]] },
    { name: 'Pier Street', w: 27, tram: 1, pts: [[697, 32], [700, -98]] },
    { name: 'Gull Lane', w: 8, pts: [[52, -36], [56, -98]] },
    { name: 'Net Lane', w: 8, pts: [[-62, -60], [-66, 60], [-60, 140], [-66, 230], [-58, 330], [-70, 430], [-62, 540], [-30, 640], [-20, 700]] },
    { name: 'Bell Lane', w: 8, pts: [[-124, 60], [-66, 62], [48, 66], [110, 60], [180, 52], [270, 58], [352, 62]] },
    { name: 'Cooper Street', w: 14, pts: [[-132, 140], [-60, 140], [40, 136], [108, 128], [230, 122], [362, 122]] },
    { name: 'Salt Lane', w: 8, pts: [[-138, 228], [-66, 230], [-6, 236]] },
    { name: 'Mast Lane', w: 8, pts: [[-132, 330], [-58, 330], [10, 345]] },
    { name: 'Fig Lane', w: 8, pts: [[-150, 430], [-70, 430], [32, 440]] },
    { name: 'Hill Lane', w: 8, pts: [[-142, 530], [-62, 540], [32, 528]] },
    { name: 'Weaver Lane', w: 8, pts: [[112, -22], [106, 60], [108, 128], [100, 204]] },
    { name: 'Needle Lane', w: 8, pts: [[180, 52], [172, -26]] },
    { name: 'Clock Lane', w: 8, pts: [[270, 58], [280, 122], [286, 184]] },
    { name: 'Court Lane', w: 8, pts: [[136, 275], [130, 385], [142, 500], [136, 628]] },
    { name: 'Well Lane', w: 8, pts: [[48, 400], [130, 392], [218, 384]] },
    { name: 'Vine Lane', w: 8, pts: [[42, 506], [140, 502], [224, 498]] },
    { name: 'Glass Street', w: 14, pts: [[306, 250], [304, 350], [312, 500], [304, 620]] },
    { name: 'Print Lane', w: 8, pts: [[238, 350], [304, 350], [385, 352]] },
    { name: 'Ink Lane', w: 8, pts: [[232, 500], [312, 500], [388, 500]] },
    { name: 'Stage Lane', w: 8, pts: [[412, 310], [495, 306]] },
    { name: 'Hotel Lane', w: 8, pts: [[470, 430], [468, 540], [472, 630]] },
    { name: 'Copper Lane', w: 8, pts: [[404, 540], [468, 540], [545, 540]] },
    { name: 'Depot Street', w: 14, pts: [[600, 205], [604, 300], [600, 385]] },
    { name: 'Yard Street', w: 14, pts: [[500, 316], [604, 300], [720, 292], [806, 286]] },
    { name: 'River Walk', w: 20, pts: [[816, 156], [806, 300], [800, 430], [806, 560], [812, 640], [826, 760], [868, 880]] },
    { name: 'Mirror Street', w: 14, pts: [[704, 470], [804, 470]] },
    { name: 'North Street', w: 27, tram: 1, pts: [[-70, 752], [40, 755], [170, 752], [310, 750], [450, 756], [640, 742], [832, 775]] },
    { name: 'Orchard Street', w: 14, pts: [[40, 850], [170, 842], [310, 846], [446, 852], [620, 838], [858, 860]] },
    { name: 'Upper Street', w: 14, pts: [[165, 942], [310, 936], [446, 946], [640, 930], [892, 942]] },
    { name: 'Top Lane', w: 8, pts: [[250, 1020], [446, 1030], [660, 1012], [900, 1010]] },
    { name: 'Pear Lane', w: 8, pts: [[170, 650], [170, 752], [168, 842], [165, 942]] },
    { name: 'Plum Lane', w: 8, pts: [[310, 650], [310, 750], [310, 846], [310, 936], [330, 1022]] },
    { name: 'Tower Rise', w: 20, pts: [[396, 674], [420, 756], [446, 852], [446, 946], [446, 1030]] },
    { name: 'Quince Lane', w: 8, pts: [[560, 650], [560, 748], [560, 843], [556, 938], [560, 1020]] },
    { name: 'Alder Lane', w: 8, pts: [[704, 640], [706, 752], [712, 848], [718, 935], [724, 1010]] },
    { name: 'Mill Bridge', w: 20, pts: [[819, 100], [945, 100]] },
    { name: 'Lantern Bridge Road', w: 27, tram: 1, pts: [[666, 640], [812, 640], [948, 640]] },
    { name: 'East Walk', w: 20, pts: [[940, -97], [945, 100], [938, 268], [934, 430], [948, 640], [962, 770], [1000, 900], [1050, 1000]] },
    { name: 'Stadium Avenue', w: 27, tram: 1, pts: [[1165, -94], [1168, 100], [1160, 268], [1155, 430], [1168, 640]] },
    { name: 'Goal Street', w: 14, pts: [[942, 268], [1160, 268]] },
    { name: 'Red Rock Street', w: 27, tram: 1, pts: [[1160, 268], [1300, 262], [1480, 268], [1500, 424]] },
    { name: 'Works Street', w: 14, pts: [[934, 430], [1155, 430], [1300, 428], [1500, 424]] },
    { name: 'Dynamo Street', w: 14, pts: [[942, 535], [1160, 536], [1290, 534], [1420, 540]] },
    { name: 'Terrace Street', w: 27, tram: 1, pts: [[948, 640], [1168, 640], [1300, 648], [1420, 640], [1480, 560], [1500, 424]] },
    { name: 'Bat Street', w: 20, pts: [[1290, -92], [1300, 60], [1300, 262], [1300, 428], [1290, 534], [1300, 648]] },
    { name: 'Dust Road', w: 20, pts: [[1530, -20], [1500, 120], [1480, 268]] },
    { name: 'Canyon Road', w: 20, pts: [[1500, 424], [1610, 470], [1760, 480]] },
    { name: 'Ice Street', w: 14, pts: [[1168, 100], [1300, 96], [1504, 100]] },
    { name: 'Glow Lane', w: 8, pts: [[1045, 268], [1042, 430], [1048, 535], [1050, 640]] },
    { name: 'Hammer Lane', w: 8, pts: [[1400, 268], [1404, 428], [1410, 538]] },
    { name: 'Hill Road', w: 27, tram: 1, pts: [[1168, 640], [1160, 720], [1200, 790], [1290, 800], [1330, 760], [1300, 700], [1300, 648]] },
    { name: 'Manor Road', w: 14, pts: [[962, 770], [1060, 760], [1160, 720]] },
    { name: 'Fog Lane', w: 8, pts: [[1060, 760], [1080, 850], [1130, 900], [1210, 930], [1280, 1010]] },
    { name: 'Mountain Road', w: 20, pts: [[1050, 1000], [1090, 1090], [1080, 1170], [1130, 1230]] },
    { name: 'North Bridge', w: 20, pts: [[892, 942], [1015, 925]] },
    { name: 'Fair Street', w: 14, pts: [[430, -98], [448, -190], [560, -222]] },
    { name: 'Saloon Street', w: 14, pts: [[1610, 470], [1700, 474], [1800, 482]] },
  ],
  trams: [
    { id: '9', name: 'Line 9, the whole town', c: '#ffb02e', loop: 1, pts: [[-75, -98], [232, -98], [700, -98], [930, -98], [1100, -95], [1165, -94], [1168, 100], [1160, 268], [1300, 262], [1480, 268], [1500, 424], [1480, 560], [1420, 640], [1300, 648], [1300, 700], [1330, 760], [1290, 800], [1200, 790], [1160, 720], [1168, 640], [948, 640], [812, 640], [666, 640], [432, 640], [428, 656], [413, 674], [380, 674], [365, 655], [362, 640], [310, 640], [310, 750], [170, 752], [40, 755], [-70, 752], [-118, 700], [-120, 620], [-142, 530], [-150, 430], [-132, 330], [-138, 200], [-125, 60], [-112, -60]],
      stops: [['Harbor Square', 150, -98], ['The Arch', 372, -98], ['The Pier', 640, -98], ['Stadium', 1167, 40], ['Ballpark', 1330, 263], ['Red Rock', 1500, 424], ['Hill View', 1245, 795], ['Lantern Bridge', 900, 640], ['Meridian Theatre', 548, 640], ['Tower Square', 396, 674], ['Orchard', 240, 751], ['The Drive-in', -40, 752], ['The Motel', -150, 430], ['Old Town Shore', -136, 180]] },
    { id: '4', name: 'Line 4, downtown', c: '#36d1c4', loop: 1, pts: [[700, -98], [697, 32], [520, 9], [430, -20], [408, -36], [352, -34], [379, 185], [384, 230], [395, 330], [400, 440], [396, 606], [370, 612], [362, 640], [246, 640], [232, 520], [236, 400], [224, 249], [384, 230], [440, 221], [496, 214], [660, 191], [816, 156], [820, 45], [697, 32]],
      stops: [['The Arches', 545, 13], ['Crown Street', 366, 80], ['Vesper Station', 560, 205], ['Upper Crown', 397, 450], ['Linden Street', 233, 440], ['Riverside', 819, 100]] },
  ],
  /* the lift: from Line 9's Lantern Bridge stop over the east bank (its highest mast, 85 m, stands at 1288, 774) up to the snow */ lift: [[1000, 648], [1288, 774], [1060, 1240]],
  bus: [[[379, 185], [560, 158], [610, 128], [696, 32]], [[496, 214], [505, 300], [499, 372], [490, 420], [545, 520], [548, 640]], [[666, 640], [704, 602], [704, 431], [666, 393], [499, 372]]],
  rail: [[[-85, -62], [60, -62], [200, -60], [288, -51], [350, -54], [411, -60], [560, -66], [930, -66], [1080, -40], [1300, -70], [1900, 40], [2200, 80]], [[700, 200], [817, 184], [915, 174], [1100, 150]]],
  /* who is out at which hour: crowd at 0, 3, 6, 9, 12, 15, 18, 21 o'clock (0 nobody, 9 packed; in between it is mixed), who they are, what changes at night. Whoever runs the days (people, moods, events) reads it here and adds its own. */
  clock: {
    harbor:   { crowd: [6, 3, 2, 4, 4, 4, 6, 9], day: 'dockers, fishmongers, deliveries, the baker', night: 'the pub, the ring, card players, sailors', opens: [11, 4] },
    downtown: { crowd: [8, 3, 2, 6, 7, 6, 8, 9], day: 'offices, shoppers, papers, taxis', night: 'concert crowds, the picture house, neon, racers after one', opens: [8, 3] },
    fair:     { crowd: [3, 0, 0, 1, 6, 8, 9, 8], day: 'families, gulls, stall holders setting up', night: 'lights on, couples, the wheel, fireworks', opens: [11, 1] },
    sports:   { crowd: [1, 0, 2, 4, 5, 7, 9, 6], day: 'training, school teams', night: 'floodlights, a match with its fans on the tram before and after', opens: [7, 23] },
    river:    { crowd: [2, 1, 3, 4, 5, 5, 7, 6], day: 'joggers, monks, anglers, the works hooter', night: 'lanterns on the water, drums, the green glow', opens: [6, 24] },
    old:      { crowd: [3, 1, 3, 6, 6, 5, 6, 5], day: 'market, chapel bells, washing on the lines', night: 'lit windows, cats, one accordion', opens: [7, 24] },
    coast:    { crowd: [4, 1, 2, 3, 5, 6, 8, 8], day: 'bathers, surfers, gulls', night: 'drive-in, bonfire, the lighthouse beam, now and then a launch', opens: [9, 3] },
    woods:    { crowd: [2, 2, 1, 2, 3, 3, 3, 3], day: 'walkers, foresters, archers', night: 'fog, owls, the house with green windows', opens: [0, 24] },
    dry:      { crowd: [2, 1, 2, 3, 3, 4, 5, 4], day: 'ranchers, diggers, dust', night: 'saloon piano, thunder far off, camp fires', opens: [0, 24] },
    mountain: { crowd: [1, 1, 2, 5, 6, 5, 4, 2], day: 'skiers, the lift', night: 'northern lights, smoke from the cabin, hammers in the rock', opens: [0, 24] },
    sea:      { crowd: [1, 1, 2, 2, 3, 3, 2, 1], day: 'sails, divers', night: 'fog, ship lamps, two eyes', opens: [0, 24] },
    sky:      { crowd: [0, 0, 0, 0, 0, 0, 0, 0], day: 'balloons, planes', night: 'stars', opens: [0, 24] },
  },
};
V.placesBy = Object.fromEntries(V.places.map(([id, name, land, theme, game, x, y, up]) => [id, { id, name, land, theme, game, x, y, up: up || 0 }]));
if (typeof module !== 'undefined' && typeof window === 'undefined') module.exports = V; else window.VESPER = V;
})();

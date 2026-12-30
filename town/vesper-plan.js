/* vesper-plan.js: where everything in Vesper is. One list for everybody: the map of the game (vesper-map.js), the pictures of the plan, the tram, and whoever builds a district.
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
    ['golf', 'Eighteen small holes', 'fair', 'golf', 'golf', 492, -160], ['tug', 'The rope on the lawn', 'fair', '', 'tug', 572, -138], ['cornhole', 'The bag boards', 'fair', '', 'cornhole', 566, -168], ['horseshoes', 'The sand pits', 'fair', '', 'horseshoes', 592, -190],
    ['kaleido', 'The mirror carousel', 'fair', 'kaleido', '', 560, -202], ['hoops', 'The pink cage', 'fair', 'hoops', 'hoops', 622, -132], ['skee', 'The rolling alleys', 'fair', 'skee', 'skee', 644, -124], ['whack', 'The red barn stall', 'fair', 'whack', 'whack', 660, -150],
    ['gallery', 'The tin ducks', 'fair', 'gallery', 'gallery', 668, -178], ['dunk', 'The water tank', 'fair', '', 'dunk', 642, -166], ['striker', 'The bell tower', 'fair', '', 'striker', 652, -206], ['claw', 'The glass claw', 'fair', '', 'claw', 676, -262], ['pinball', 'The pinball row', 'fair', '', 'pinball', 696, -286],
    ['arcade', 'The hall on the pier', 'fair', 'arcade', 'arcade', 722, -262], ['pusher', 'The coin machines', 'fair', '', 'pusher', 748, -286], ['hockey', 'The air tables', 'fair', 'hockey', 'hockey', 772, -262],
    // the river
    ['lantern', 'The lantern bridge', 'river', 'lantern', '', 868, 762], ['dojo', 'The drum hall', 'river', 'dojo', '', 955, 790], ['sakura', 'The cherry walk', 'river', 'sakura', '', 792, 800], ['pond', 'The koi pond', 'river', 'pond', '', 795, 715], ['discgolf', 'The lamp path', 'river', '', 'discgolf', 738, 872],
    ['lab', 'The power station', 'river', 'lab', '', 985, 540], ['meltdown', 'The green outflow', 'river', 'meltdown', '', 926, 516],
    // the sports park
    ['kick', 'The stadium', 'sports', 'kick', 'kick', 1040, 120], ['penalty', 'The football ground', 'sports', '', 'penalty', 1235, -20], ['derby', 'The ballpark', 'sports', '', 'derby', 1300, 330], ['tennis', 'The tennis courts', 'sports', '', 'tennis', 1040, 330], ['range', 'The driving range', 'sports', '', 'range', 1150, 395],
    ['shootout', 'The ice hall', 'sports', '', 'shootout', 1290, 150], ['curling', 'The curling house', 'sports', '', 'curling', 1375, 95],
    // the woods
    ['haunt', 'The haunted house', 'woods', 'haunt', '', 1080, 830], ['archery', 'The archery field', 'woods', '', 'archery', 1090, 960], ['wizard', 'The stone tower', 'woods', 'wizard', '', 1215, 850], ['meadow', 'The firefly meadow', 'woods', 'meadow', '', 1210, 985], ['blackhole', 'The observatory', 'woods', 'blackhole', '', 1320, 760], ['airship', 'The airship', 'woods', 'airship', '', 1400, 880],
    // the mountain
    ['snow', 'The log cabin', 'mountain', 'snow', '', 960, 1335], ['northern', 'The camp on the ice', 'mountain', 'northern', '', 870, 1440], ['aurora', 'The green lake', 'mountain', 'aurora', '', 1075, 1500], ['ski', 'The ski run', 'mountain', '', 'ski', 1090, 1640], ['hoard', 'The cave behind the falls', 'mountain', 'hoard', '', 1180, 1350], ['forge', 'The gate in the rock', 'mountain', 'forge', '', 1320, 1420],
    // the dry country
    ['west', 'The western street', 'dry', 'west', '', 1590, 760], ['storm', 'The red barn, where the chase starts', 'dry', 'storm', 'storm', 1540, 905], ['hill', 'The canyon road', 'dry', '', 'hill', 1730, 920], ['tomb', 'The tomb in the red rock', 'dry', 'tomb', '', 1810, 760], ['firefight', 'The tents behind the rock', 'dry', 'firefight', '', 1980, 850],
    // the coast
    ['outrun', 'The motel', 'coast', 'outrun', '', -195, 455], ['embers', 'The fire on the beach', 'coast', 'embers', '', -255, 420], ['anime', 'The drive-in', 'coast', 'anime', '', -75, 650], ['starship', 'The launch pad', 'coast', 'starship', '', -300, 830],
    // the sea, by boat from the harbor
    ['voyage', 'The tall ship', 'sea', 'voyage', '', -300, -60], ['deepsea', 'The diving boat', 'sea', 'deepsea', '', -330, 190], ['sunken', 'The drowned city', 'sea', 'sunken', '', -480, -140], ['titan', 'The eyes in the fog', 'sea', 'titan', '', -640, 300], ['jungle', 'The temple island', 'sea', 'jungle', '', -640, -260], ['volcano', 'The volcano', 'sea', 'volcano', '', -760, 560],
    // the sky
    ['sky', 'The sky', 'sky', 'sky', '', 1530, 1230], ['stardeck', 'The ship over the ballpark', 'sky', 'stardeck', 'stardeck', 1370, 400],
  ],
  more: [
    ['lane', 'Lantern Lane', 'old', 0, 14, 'stands: five shops and a bar, twenty lit rooms upstairs'], ['oldcrown', 'Old Crown Street', 'old', 10, -14, 'stands: the Orpheum, a bakery, books, soup, flowers, needles'],
    ['tower', 'The golden tower', 'downtown', 396, 640, 'stands'], ['station', 'Vesper Station', 'downtown', 564, 220, 'stands'], ['theatre', 'Meridian Theatre', 'downtown', 548, 657, 'stands'], ['foundry', 'The bell foundry', 'downtown', 490, 285, 'stands'], ['fire', 'The fire station', 'downtown', 519, 283, 'stands'],
    ['market', 'Market Hall', 'old', 289, 626, 'stands'], ['chapel', 'The chapel', 'old', 47, 622, 'stands'], ['palm', 'The palm house', 'downtown', 656, 516, 'stands'], ['hotel', 'Hotel Aurelia', 'downtown', 485, 654, 'stands'], ['bandstand', 'Lantern Place', 'old', 42, 289, 'stands'],
    ['arch', 'The arch to the farmland', 'downtown', 349, -58, 'stands: the storm towns and the missions are behind it'], ['train', 'The train bridge comes in', 'downtown', 546, 595, 'stands'],
    ['police', 'The police station', 'harbor', 258, -78, 'new'], ['wheel', 'The big wheel', 'fair', 700, -210, 'new'], ['light', 'The lighthouse', 'coast', -425, 720, 'new'], ['landing', 'The boat landing', 'harbor', 290, -152, 'new'],
  ],
  plots: {
    bar:    { x0: 102, y0: -84.5, x1: 124, y1: -70.5, floors: 2, door: [113, -84.5], w: 1.8, h: 2.25, step: .15, faces: [0, -1], also: { at: [102, -77.5], w: 1.2, h: 2.1, to: 'the axe shed and the pool hall next door' } },
    police: { x0: 246, y0: -84.5, x1: 270, y1: -68.5, floors: 2, door: [254, -84.5], w: 1.8, h: 2.25, step: .15, faces: [0, -1], also: { at: [265, -84.5], w: 3.4, h: 3.0, to: 'the yard for the patrol car' } },
  },
  streets: [
    { name: 'Quay Street', w: 27, tram: 1, pts: [[-60, -98], [930, -98], [1010, -90]] }, { name: 'Rope Street', w: 20, pts: [[232, -31], [232, -98]] }, { name: 'Pier Street', w: 27, tram: 1, pts: [[697, 32], [700, -98]] },
    { name: 'Shore Road', w: 24, tram: 1, pts: [[-60, -98], [-95, -80], [-118, 40], [-138, 200], [-130, 330], [-150, 430], [-140, 520], [-120, 600], [-130, 700], [-80, 745], [20, 745], [160, 745], [225, 715], [244, 640]] }, { name: 'Cape Road', w: 12, pts: [[-130, 700], [-200, 790], [-300, 800], [-425, 735]] },
    { name: 'Stadium Road', w: 24, tram: 1, pts: [[1010, -90], [1120, -50], [1165, 60], [1175, 220], [1210, 300], [1225, 440], [1330, 560], [1500, 640], [1600, 700]] },
    { name: 'Red Rock Road', w: 24, tram: 1, pts: [[1600, 700], [1640, 820], [1600, 960], [1500, 1080], [1400, 1190], [1250, 1240], [1110, 1235]] },
    { name: 'Woods Road', w: 24, tram: 1, pts: [[1110, 1235], [1040, 1180], [1020, 1040], [1020, 880], [1010, 740], [960, 660], [870, 640], [666, 640]] },
    { name: 'Canyon Road', w: 12, pts: [[1640, 820], [1730, 900], [1860, 940], [2000, 900]] }, { name: 'Mountain Road', w: 12, pts: [[1110, 1235], [1020, 1300], [940, 1370], [1000, 1450], [1070, 1560]] }, { name: 'Hill Road', w: 12, pts: [[1020, 880], [1130, 860], [1220, 800], [1320, 780], [1400, 850]] },
  ],
  trams: [
    { id: '9', name: 'Line 9, the whole town', c: '#ffb02e', loop: 1, pts: [[362, 640], [365, 655], [380, 674], [396, 675], [413, 674], [428, 656], [432, 640], [548, 640], [666, 640], [870, 640], [960, 660], [1010, 740], [1020, 880], [1020, 1040], [1040, 1180], [1110, 1235], [1250, 1240], [1400, 1190], [1500, 1080], [1600, 960], [1640, 820], [1600, 700], [1500, 640], [1330, 560], [1225, 440], [1210, 300], [1175, 220], [1165, 60], [1120, -50], [1010, -90], [930, -98], [600, -98], [232, -98], [-60, -98], [-95, -80], [-118, 40], [-138, 200], [-130, 330], [-150, 430], [-140, 520], [-120, 600], [-130, 700], [-80, 745], [20, 745], [160, 745], [225, 715], [246, 645], [300, 640]],
      stops: [['Tower Square', 396, 675], ['Meridian Theatre', 548, 640], ['Lantern Bridge', 790, 640], ['The Woods', 1020, 880], ['Mountain Foot', 1110, 1235], ['Red Rock', 1600, 700], ['Ballpark', 1212, 330], ['Stadium', 1165, 90], ['The Pier', 640, -98], ['The Arch', 372, -98], ['Harbor Square', 150, -98], ['Old Town Shore', -132, 170], ['The Motel', -147, 450], ['The Drive-in', -40, 745], ['Market Hall', 292, 640]] },
    { id: '4', name: 'Line 4, downtown', c: '#36d1c4', loop: 1, pts: [[700, -98], [697, 32], [520, 9], [430, -20], [408, -36], [352, -34], [379, 185], [384, 230], [395, 330], [400, 440], [396, 606], [370, 612], [362, 640], [246, 640], [232, 520], [236, 400], [224, 249], [384, 230], [440, 221], [496, 214], [660, 191], [816, 156], [820, 45], [697, 32]],
      stops: [['The Arches', 545, 13], ['Crown Street', 366, 80], ['Vesper Station', 560, 205], ['Upper Crown', 397, 450], ['Linden Street', 233, 440], ['Riverside', 819, 100]] },
  ],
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
  /* what the drawing shows of it: [kind, …]. box: x, y, wide, deep, turned (degrees), color. disk: x, y, rx, ry, turned, color. peak: x, y, r, height 0..1. rock: x, y, r. trees: a rectangle x0, y0, x1, y1, how many, color */
  shapes: [
    ['trees', 1040, 650, 1440, 1100, 520, '#2f5a38'], ['trees', 1000, 1120, 1420, 1330, 160, '#2b4d3c'], ['trees', 400, 800, 720, 1250, 420, '#2c5238'], ['trees', 60, 860, 400, 1300, 330, '#2c5238'], ['trees', -380, 560, -160, 900, 120, '#345c40'], ['trees', 200, 1300, 780, 1900, 500, '#2a4a3e'], ['trees', 1460, 1080, 1900, 1500, 160, '#3a4c33'], ['trees', 725, 640, 800, 890, 46, '#e79ac0'], ['trees', 735, 460, 790, 620, 30, '#3a6544'], ['trees', 950, 420, 1030, 880, 70, '#355c3f'], ['trees', 640, 430, 690, 610, 34, '#3a6544'], ['trees', 1180, -100, 1450, 420, 90, '#33593a'], ['trees', 1480, 40, 2150, 420, 90, '#59513a'], ['trees', -20, 700, 150, 740, 24, '#345c40'],
    ['peak', 960, 1700, 190, .8], ['peak', 1120, 1690, 240, 1], ['peak', 1300, 1600, 170, .7], ['peak', 1430, 1750, 210, .75], ['peak', 760, 1820, 210, .6], ['peak', 1650, 1880, 190, .5], ['rock', 1320, 1420, 60], ['rock', 1210, 1360, 40],
    ['rock', 1810, 775, 80], ['rock', 1950, 1010, 100], ['rock', 2090, 720, 90], ['rock', 1720, 1010, 60], ['rock', 2060, 330, 80], ['rock', 1830, 1200, 90],
    ['disk', 1040, 120, 62, 86, 0, '#9aa3b5'], ['box', 1040, 120, 60, 108, 0, '#3fa05a'], ['disk', 1300, 330, 74, 74, 0, '#8f98aa'], ['disk', 1300, 330, 56, 56, 0, '#4aa35c'], ['disk', 1290, 318, 20, 20, 0, '#b0774a'], ['box', 1150, 395, 100, 60, -10, '#3d8f52'], ['box', 1040, 330, 50, 34, 8, '#3f7fc0'], ['box', 1235, -20, 90, 58, 0, '#3f9a57'], ['box', 1290, 150, 90, 56, -20, '#8b95ab'], ['box', 1290, 150, 58, 26, -20, '#e6f2ff'], ['box', 1375, 95, 52, 26, -20, '#a9c4dc'],
    ['disk', 482, 92, 58, 45, 0, '#8a7fae'], ['disk', 482, 92, 40, 29, 0, '#d9a8ff'],
    ['box', 77, -77.5, 26, 14, 0, '#93604a'], ['box', 96, -77.5, 11, 13, 0, '#6b7685'], ['box', 113, -77.5, 21, 14, 0, '#8a5b3c'], ['box', 135.5, -77.5, 22, 14, 0, '#b9b2a2'], ['box', 153, -77.5, 12, 13, 0, '#94826a'], ['box', 164.5, -77.5, 10, 13, 0, '#5a6fa5'], ['box', 177, -77.5, 14, 13, 0, '#8d5a4c'], ['box', 193, -77.5, 17, 14, 0, '#a79f90'], ['box', 211, -77.5, 17, 13, 0, '#8b7a68'], ['box', 258, -76.5, 24, 16, 0, '#6f86ad'], ['box', 150, -130, 34, 18, -6, '#8f9199'], ['box', 45, -132, 60, 20, 0, '#5d6675'], ['box', 290, -153, 34, 7, -90, '#8a6a48'], ['box', 215, -167, 52, 12, 4, '#7a4f2f'],
    ['disk', 492, -160, 44, 30, 0, '#3f7d4b'], ['disk', 560, -202, 10, 10, 0, '#d7dcf5'], ['disk', 700, -210, 20, 5, 0, '#eef2ff'], ['box', 730, -273, 118, 58, 0, '#6b5a9a'],
    ['box', 985, 540, 46, 30, 0, '#93604a'], ['disk', 985, 540, 11, 11, 0, '#9fd2ff'], ['box', 955, 790, 34, 24, 0, '#b0503c'], ['box', 868, 762, 104, 7, 0, '#e2503f'], ['disk', 795, 715, 20, 13, 20, '#1c5a78'], ['box', 1080, 830, 26, 24, 12, '#5f5573'], ['disk', 1215, 850, 8, 8, 0, '#a0a4b0'], ['disk', 1320, 760, 15, 15, 0, '#e8edf7'], ['disk', 1400, 880, 34, 11, 15, '#c9a873'], ['box', 1090, 960, 18, 70, 10, '#4c8a50'], ['disk', 1210, 985, 50, 30, 0, '#3f7046'],
    ['box', 960, 1335, 20, 14, 20, '#8a5b3c'], ['box', 1555, 790, 12, 14, 0, '#8a6a48'], ['box', 1555, 765, 12, 18, 0, '#7d5b3c'], ['box', 1555, 740, 12, 16, 0, '#95704a'], ['box', 1590, 790, 12, 18, 0, '#7d5b3c'], ['box', 1590, 766, 12, 14, 0, '#8a6a48'], ['box', 1590, 742, 12, 16, 0, '#6e5138'], ['box', 1540, 905, 20, 14, 10, '#b0402f'], ['box', 1965, 840, 10, 7, 0, '#6f7a52'], ['box', 1982, 846, 10, 7, 0, '#6f7a52'], ['box', 1970, 860, 10, 7, 0, '#6f7a52'], ['box', 1990, 864, 10, 7, 0, '#6f7a52'],
    ['box', -197, 470, 60, 12, 10, '#ff8ad0'], ['box', -172, 448, 12, 44, 10, '#5de0d4'], ['box', -200, 448, 26, 14, 10, '#37d6c0'], ['box', -80, 655, 90, 62, 0, '#4b5363'], ['box', -80, 692, 48, 6, 0, '#ffffff'], ['box', -300, 830, 90, 60, 0, '#7f8796'], ['disk', -300, 830, 9, 9, 0, '#ffffff'], ['disk', -425, 720, 8, 8, 0, '#ffffff'],
    ['box', -300, -60, 58, 13, 25, '#f1ead8'], ['box', -330, 190, 22, 9, -15, '#c9704a'], ['disk', -480, -140, 60, 40, 0, '#1d5570'], ['box', -492, -135, 14, 14, 10, '#6fa7a8'], ['box', -466, -150, 18, 10, -10, '#6fa7a8'], ['disk', -640, 300, 80, 55, 0, '#24405a'], ['isle', -640, -260, 78, '#2f6b45'], ['box', -640, -260, 26, 26, 20, '#a08a62'], ['isle', -760, 560, 70, '#3b3a40'], ['disk', -760, 560, 14, 14, 0, '#ff6a2a'],
  ],
  /* water lies under everything; land is laid on it, and the river and the lakes on that */
  land: [[-60, -150], [-95, -100], [-125, -40], [-150, 60], [-172, 200], [-168, 330], [-215, 385], [-275, 400], [-300, 440], [-285, 520], [-380, 600], [-470, 680], [-480, 760], [-400, 860], [-330, 960], [-180, 1050], [-60, 1180], [20, 1400], [160, 1750], [500, 2050], [1500, 2120], [2200, 1550], [2290, 600], [2230, 0], [1900, -230], [1500, -230], [1150, -170], [960, -165], [830, -150], [690, -140], [640, -215], [430, -215], [430, -150]],
  planks: [[600, -112], [690, -112], [700, -232], [800, -232], [800, -322], [655, -322], [640, -232], [600, -232]],
  water: [[[826, -170], [822, 60], [818, 200], [806, 430], [815, 640], [838, 780], [900, 930], [985, 1090], [1090, 1200], [1165, 1330], [1195, 1330], [1125, 1180], [1040, 1070], [965, 910], [915, 780], [918, 640], [915, 430], [918, 200], [930, 0], [975, -170]], [[810, 1420], [860, 1390], [930, 1410], [940, 1470], [880, 1510], [815, 1490]], [[1020, 1490], [1080, 1470], [1140, 1500], [1120, 1540], [1050, 1545]]],
};
V.placesBy = Object.fromEntries(V.places.map(([id, name, land, theme, game, x, y, up]) => [id, { id, name, land, theme, game, x, y, up: up || 0 }]));
if (typeof module !== 'undefined' && typeof window === 'undefined') module.exports = V; else window.VESPER = V;
})();

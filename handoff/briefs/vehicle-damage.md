# Vehicles that break, wreck and get better (the owner, 29 Dec 2026)
In the owner's words (somebody asked them): "vehicle destruction, not just the tornado tearing them apart, but like the whole landing, and there's crumpled cars in the street. Or you have to watch your suspension because the tornado absolutely should fuck that up. Same with the rest of the car, along with advancements and customization".
This overrules briefs/storm-game.md line 20 ("thrown out: garage"). Still thrown out: health bars over the picture. One reads the damage from the truck, its sound, its handling and its own gauges.

## What is there already
Four springs over four wheels with an iron stop, soft tires, dents in the doors, stars in the windshield, a landing with weight; other people's cars are lifted, turn over, fall, roll and stay lying as wrecks. What is missing: they hardly crumple, nothing of it lasts or costs anything, and there is no garage.

## 1. Landings and wrecks (any car)
A car that comes down is pressed in WHERE it hits, as hard as it hits: roof to the window line, nose folded to the axle, a door open, wheels bent under or gone, glass out (crumbs on the road), bumper torn off, steam, oil, an alarm that dies. Metal folds at seams, keeps its length, bare bright edges in the paint; never a scaled or melted shell. One hit after the other adds up. It rings and scrapes on asphalt and digs into a field.
Wrecks stay: in the storm's path through Bitter Creek and the streets of Vesper stand and lie crumpled cars, in houses' fronts, on their roof, wrapped round a pole, one on top of another; people round them (nobody dead or hurt to be seen; whoever sat in it climbs out). One has to steer round them; pushing them costs the truck.

## 2. The truck: what breaks, how one notices, what it does
| Part | Broken by | One sees and hears | Driving |
|---|---|---|---|
| Springs and dampers, each corner | landings, ditches, stumps, debris under it | that corner hangs, clunks, bobs on after a bump | leans, wanders, bottoms out sooner |
| Steering, wheel bent | hits from the side | wheel stands askew, flutters, the steering wheel sits crooked | pulls to one side, can be held against |
| Tires | nails, glass, tin, hard landings | flap, sparks on the rim | slow, pulls |
| Radiator, engine | hits in front, dust | steam, gauge climbs, knocking | less power, in the end it stalls and starts again |
| Brakes | cut line, heat | pedal deep, smell of dust | longer way |
| Windshield, doors, hood, bed | debris, hail, rolling | stars spread, hood flies up or off, door flaps, wind in the cab | sight, noise |
| Mast, dish, sign, lamps | wind, branches | hang on their cable, die | less warning, dark at dusk |
It must be fun, not a punishment: the ride always goes on (limping home is a story of its own), nothing breaks from one small thing, two hits' warning before a part goes, keys stay steerable (the owner fought for that). Quick mending on the way: tape, a wheel changed in 5 seconds at the roadside or at the gas station.
A switch in Customize: damage off / looks only / full. Full is what one gets.

## 3. Advancements
What one earns: people brought to safety and warnings given first (the goal stays: most lives saved, briefs/storm-rescue.md), then film near the storm, debris dodged. No real money, no buying with money, ever.
Parts that change what one feels: longer travel and stronger springs, a second damper, skid plate, steel bumper with winch (pulls people's cars free), run-flat tires, laminated glass and a grille, bigger radiator, better radar and mast, lamps, seats for more people, side anchors to hold on closer to the wall. Each has a price besides (weight, height, noise), so that there is a choice.
## 4. Customization
The garage is a place: Bitter Creek's shop yard or a hall in Vesper, the truck stands there as it came home, dents and all; one walks round it (Eli Maddox works on it, Cora on the radio). Paint, two colors, stripes, decals, plates (offline, own text), wheels, racks, lamps, horn, dashboard things (the cow stays), inside cloth. Mend it or leave the scars: scars can be kept. Later other bodies (van, old wagon, box truck). games/hill-garage.js and the street race's garage show what works.

## Order (each step stands alone, tested, SOLID 99 as in lab/next/BAR.md)
A. Real crumpling of any car where it hits, wrecks that stay; close pictures of ten wrecks first. B. The truck's springs, wheels, steering, tires, and how it limps. C. The rest of the truck, mending on the way, the switch. D. Garage with mending, paint, parts; earning. E. Wrecks through Vesper's streets (needs the city road).
Bounds: the drive's builder holds games/storm.js, storm-truck.js, storm-cars.js until its workflow ends: start A after that, from the joined version. Theme and game use the same cars. Speed: not slower than now; memory at most 60 MB more. No brands, no real plates.

## 5. One garage as home base (the owner, 29 Dec, later)
Their words: "I think that the racing garage could also function as a home base for the racing, but also the storm chasers. It's what eli maddox likes to do for fun outside of work after all. There should also be different vehicles for this that act differently, like you can bring an apc for water evacs".
This replaces "a hall or Bitter Creek's yard" in point 4: it is THE garage of the street race (games/race-garage.js, race-shop.js, Kit's workshop), grown.
- ONE PLACE, TWO DOORS: work (Storm Chasers, the rescue) and fun (Street race). Eli Maddox races in the evenings after work; Kit runs the workshop. Work vehicles stand on one side with their mud and dents, his own cars on the other; a board with today's storm, a board with tonight's race, Cora on the radio. From here into the street of Vesper once the city road stands (briefs/living-vesper.md).
- One purse or two? Parts for racing are paid with what racing brings, as today (nobody's saved garage may lose anything); the rescue's vehicles and parts come from lives saved. Two counters, never mixed, so that nobody grinds races to save people.
- The quick start stays: Play begins at once with the last vehicle; the garage is a door beside it, not in the way.

## 6. Vehicles that act differently (rescue)
Each is good at something and bad at something; before a storm one chooses what to take from what the report says (water, distance, how many people, how near the wall).
| Vehicle | Good | Bad |
|---|---|---|
| Eli's storm truck | quick, radar, off the road | 2 to 3 people |
| Armored carrier on eight wheels, swims | goes into deep water and swims slowly, drives through debris, takes 10, hail means nothing | slow to turn, long braking, drinks power on hills, drifts with the current, too heavy for old wooden bridges |
| Old school bus | takes 30 from a town | high and light: the wind tips it, road only |
| Off-roader with winch | pulls cars and trees away, ditches, mud | 4 people |
| Ambulance | hurt people get to the hospital alive | road only, soft springs |
| Motorbike | fastest there, warns farms, through any gap | one passenger, no protection, wind |
| Boat on a trailer, helicopter | later, with floods and briefs/storm-rescue.md point 4 | the helicopter cannot fly near the storm |
Different means different to DRIVE: weight, springs, steering, brakes, height in the wind, its own engine sound, its own cab and view, its own way to break (section 2). Not the same car in another skin.
WATER: needs floods: cloudbursts fill low roads, the river rises, cars stall and float, people on roofs and car tops, the current pushes, one sees the depth on posts; the carrier's bow wave, water against the glass, the propeller's push. The land has rivers and a bridge already. Our own rescue unit's colors and badge, no army and no real brand; no weapons on it.

New order: A crumpling and wrecks. B the truck breaks. C the rest, mending, switch. D the garage as home base for both, with parts and paint. E the first second vehicle: the CARRIER, with one flooded road and one farm to fetch people from. F the others, one after the other. G wrecks in Vesper.

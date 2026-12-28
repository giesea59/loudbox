# The painters

The scripts that made the painted rooms: Blender scenes written in Python, the scripts that pack the pictures into `rooms/`, and working copies of the rooms' own code.
Only scripts are here. Renders, packed data and fonts are not; whatever is missing is made again by the scripts. Nothing in Loudbox loads this folder, so it needn't go into a release.

## Running one
1. Linux or WSL. Python with Blender in it: `python3 -m pip install bpy numpy scipy pillow fonttools brotli` (a few helpers also want `opencv-python`). Some small pictures of the storm are made with Node (`shade.js`), which also needs the project's simulated player and isn't runnable from here.
2. The scripts hold paths of the machine they were written on. `bash rooms/painters/setup.sh ~/loudbox-lab /path/to/Loudbox` copies them to a new folder and corrects the paths. The packers write straight into the `rooms/` of the Loudbox you name, so give them a copy or commit first.
3. `run.sh` or `final.sh` in a room's folder lists every picture with its size and samples; `pack.py` or `pack2.py` makes the `.webp` and `.json` files. Try 4 samples and a width of 600 first: the full pictures take minutes to hours without a graphics card.

Each scene's first line says how it is called and which way is x, y, z. They grew while the rooms were made: `make_src.py`, `mk1.py`, `ed1.py` and the like are steps that were applied once, and some of them read older versions that no longer exist. For a new picture only the scene, its run script and its packer matter. The room's code in `rooms/<name>.js` is always newer than the copy here (`src.js` and so on).

## Which scene is which room
| Room | Scene | Room | Scene |
|---|---|---|---|
| nightradio | `nightradio/set.py`, `room.py` | casino | `casino/casino.py` |
| pond | `pond/pool.py`, `pool2.py`, `pond.py` | haunt | `haunt/haunt.py` |
| northern | `northern/valley.py`, `near.py` | hoard | `hoard/sim.py`, `dragon.py`, `relief.py` |
| arena | `arena/show.py`, `people.py` | meadow | `meadow/grass.py`, `props.py` |
| alley | `alley/alley.py` | dojo | `dojo/hall_blade.py` |
| deepsea | `deepsea/sea2.py`, `bell.py` | streamroom | `streamroom/room.py` (broken desk: `rooms/breaking/`) |
| stardeck | `stardeck/bridge.py` | rain (sill) | `sill/sill.py` |
| forge | `smithy/smithy.py` (first one: `forge/`) | storm | `truck/cab.py`, `assets.py` (first one: `storm/`) |
| airship | `airship/ship.py`, `sky.py` | tomb | `tomb/tomb.py` |

## What comes from outside
No models, photos or textures: every shape, stuff and light is made in the scripts. Only fonts:
- From Fontsource on npm (`npm pack @fontsource/<name>`, unpacked as `font/fontsource-<name>/package/` in the room's folder), all under open licences; the ones Loudbox uses lie in `rooms/` with their licences. Airship: bevan. Casino: abril-fatface, league-gothic. Deep Sea: cinzel. Dojo: east-sea-dokdo, yuji-syuku, caveat-brush. Forge: staatliches. Haunted House: fondamento, metamorphous. Meadow: sorts-mill-goudy. Star Deck: chakra-petch. Storm: overpass, londrina-solid, caveat-brush. Gaming Room: vt323, jersey-10. Tomb: limelight.
- From the system: DejaVu, Liberation, Open Sans (Night Radio, Rainy Window), Inter (Neon Alley), Caladea and the X11 Courier (Deep Sea).
- `tomb/relief.py` wants `font/hiero.ttf`, a font with Egyptian hieroglyphs. Which one it was isn't written down.

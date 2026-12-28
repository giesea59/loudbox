# The lane one can walk through

`town/roam.js` flies the camera, `town/roam-draw.js` draws, `town/roam-life.js` moves things. What they load (`town/roam/`) is made here, once, offline:

1. `python tex.py` and `python pics.py`: every surface and picture, drawn by code.
2. `lane.py` builds the houses and rooms on `kit.py`, `rooms.py` the rooms upstairs (`one.py` traces a single one), `wear.py` what makes it lived in (litter, dirt, the shops' walls); `see.py` renders a traced still of it to check against.
3. `python bake.py light 0`, `1`, `2` (then a number of samples) and `bake.py round <samples>`: the light, traced from three slanted directions, and the panoramas for reflections.
4. `python clean.py`, then `python export.py geo|light|round|tex`.

5. The people: `folk/` (its own `README.md`), then `python ao.py` for the two who walk by. Steps 3 and 4 need them, since they stand in the light; `folk/pack.py file ../../../town/roam/folk.bin` writes them for the app, where `town/roam-folk.js` bends and draws them.

Needs Python with `bpy` (Blender), `numpy` and `pillow`. `bench/` renders the app's own files without a browser, through Mesa. `LOUDBOX` names the app's folder when these don't stand in it.

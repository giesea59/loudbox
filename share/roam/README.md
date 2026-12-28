# The lane one can walk through

`town/roam.js` flies the camera, `town/roam-draw.js` draws, `town/roam-life.js` moves things. What they load (`town/roam/`) is made here, once, offline:

1. `python tex.py` and `python pics.py`: every surface and picture, drawn by code.
2. `lane.py` builds the houses and rooms on `kit.py`, `rooms.py` the rooms upstairs (`one.py` traces a single one), `wear.py` what makes it lived in (litter, dirt, the shops' walls); `see.py` renders a traced still of it to check against.
3. `python bake.py light 0`, `1`, `2` (then a number of samples) and `bake.py round <samples>`: the light, traced from three slanted directions, and the panoramas for reflections.
4. `python clean.py`, then `python export.py geo|light|round|tex`.

5. The people: `people/crowd.py`. Bodies, photographed skin and clothes and the recorded movements come from Microsoft's Rocketbox avatars (github.com/microsoft/Microsoft-Rocketbox, MIT licence, its text is in `town/roam/ROCKETBOX-LICENSE.txt` and has to stay with the files); `ROCKETBOX` names the folder they were cloned to. `crowd.py make <name …>` puts somebody together: who, which movements, where, what they hold (the list `WHO`). It also leaves `folk/out/p-<name>.pkl`, which steps 3 and 4 and `python ao.py` (shade for the two who walk by) need, since people stand in the light. `ONLY=<names> PEOPLE=1 python bake.py light 0|1|2 32` traces the light of these alone, which takes minutes. `people/things.py make` does the same for the things close to them (desk lamp, clock wheels, towels, little trees); `lane.py` leaves those out by itself (`GONE`). Then `crowd.py pics <where> <name …>` and `crowd.py <where>` write them for the app, where `town/roam-folk.js` bends and draws them.

6. The street behind the arch: `street.py` builds it with the same kit. `STREET=1` turns every script here to it (`see.py`, `bake.py`, `clean.py`, `export.py`, `ao.py`), with files of its own beginning `street-`. Its people are `people/crown.py`, made and written by `CROWN=1 python crowd.py …`. `trace.sh` works out all of the light in one go. `knit.py` smooths it where the faces of one round thing meet.

Needs Python with `bpy` (Blender), `numpy` and `pillow`. `bench/` renders the app's own files without a browser, through Mesa. `LOUDBOX` names the app's folder when these don't stand in it.

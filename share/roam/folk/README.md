# The people in the lane

`body.py` reads MakeHuman's free body (base mesh, targets, bones and weights, all CC0; set `MAKEHUMAN` to the `data` folder of its source) and poses it. `wear.py` and `person.py` dress it: clothes are cut from the body's own shape and hung by Blender's cloth; hair, hats, shoes and things in the hand are made here. `cast.py` says who there is, where they stand and what they do, second by second.

1. `python cast.py make <name>` for each of keeper, tom, iris, otto, sol, nell, gus, abel, june. `hands.py <name>` shows the hands close up.
2. `python pack.py pre <name>`: fewer bones, the clip step by step, and where they are in the lane (the light passes read this).
3. After the light: `python pack.py file <where>`.

A better person can take somebody's place: 32 bytes a point as `pack.py` writes them.

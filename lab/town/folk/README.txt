The people in the nearer views (the fair, Crown Street, the old town): how they are made
========================================================================================
What the player reads:   town/folk.js        bodies, bones, the walk, the drawing, the shade, hiding behind things
                         town/folk-life.js   who is where in which view and what they do
                         town/folk.bin/.webp the bodies and their skins (one 512 x 512 skin for everybody)
                         town/<view>-front.webp   what stands on the ground before people
                         town/<view>*.webp   the view, empty

1. An empty picture. An image tool gets the painted view and gives back the same view with nobody in it (prompt: "the very same photograph … after closing time … completely empty and deserted").
   plate.py lays that in only where somebody stood; everything else stays to the pixel. Then the view is taken in again (take.py, halo.py of the town's tools) and merge.py puts the new masks where the picture changed.
2. A person. An image tool makes a sheet: the same person from the front, the right side, the back, the left side, in flat light on gray, arms held out, legs apart. puppet.py takes the gray off, reads the outlines and builds
   a body of tubes: trunk, head, arms, legs, shoes, all with the same points in the same order; the four photographs become its skin. cast.json says who there is (h: height in meters, long: long hair,
   like: how they walk: pace, step, hips, swing, stoop, wide, child; keep: never in other colors; bright: how light the cloth gets in other colors).
       python puppet.py <town folder> cast.json <folder with the sheets>        a new sheet + a line in cast.json = a new person everywhere
3. What hides them. front.py <view> <empty picture> <town/view-front.webp>: outlines by hand with the row their foot stands in; strings of lamps are found by their light.
4. Where they go: folk-life.js, in pixels of the painted picture. ways, streams, spots, step. The eye of a view (how high the camera, how long the lens) was measured from the painted people.
stand.cjs: the cage at the fair keeps its posts straight. sedan.py: the car that waits on Crown Street, cut out of the painting.
5. How they move (folk.js, pose). Nothing is pulled along at once: every goal is followed in three stages (chase), the first moves the hips, the second the trunk and the shoulder, the last the hand or the head; how quick is another number for
   everybody and every time. Small things move and then hold still (drift), never in waves. Weight goes over before a foot is lifted and sinks in when it comes down (dip); who stands, stands on a straight leg, the other knee is loose. A foot
   the body has left behind is lifted sooner. face() turns somebody together with the feet.
   What they do (folk-life.js): two who stand face to face talk in turns (pairs), some passers-by stop at something (linger, sights), nobody stands beside somebody who looks the same, people come out of a door and go in (door, front.py).
   node motion-test.js measures all that without a picture. Keep: start over .2, shoulder over .06, again under .5, sink under 20, twins under 1. Then look: one person, ten seconds, twice as large.

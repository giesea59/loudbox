STREETS, part 2 of 3: three more streets are built, lit and drivable. The tram's real line is NOT done.
Branch warlord/vesper-road, last commit e38e959, nothing pushed. LOG.md is written; it lies outside the git repository, so it is not in a commit.

## New streets
989 m new, 4563 m in all.
- **Linden Street** (392 m, from Station Street north): terraces with stoops, bay windows, railings and small front yards, bare trees, and two stretches of shops with tables under strings of lamps.
- **Market Street** (118 m, on to Tower Square): a market hall with seven arches, awnings, crates of produce and small shops inside, with the tower at the end of the view.
- **Chapel Street** (479 m, round and down to Lantern Place): a bend round a churchyard with a lit chapel, spire and gravestones, then older houses.

There are four new crossings with lights, zebras and street names. Already there: Lower Crown, Railway, Crown, Upper Crown, Mill, Station Street, River Row, Tower Square, Lantern Place, Neon Alley.

## Map and pictures (2560 wide)
All in WAR/wt/vesper-road/scratch/show/
- 60-map-of-the-streets.png
- 61-market-street.png
- 62-the-market.png
- 63-inside-the-market.png
- 64-linden-street.png
- 65-linden-street-stoops.png
- 66-linden-street-tables.png (taken before the last light pass; bark has changed since)
- 67-the-chapel.png
- 68-chapel-street.png
- 69-market-street-to-the-tower.png
- 70-linden-and-market-crossing.png

## Numbers
**Speed** (Intel, 1600x900, about 11 m/s, `heat()` run first). Neither drive froze. Both were cut off by the test's time limit, at 1025 of 1170 m and 1025 of 1080 m.

| Drive | Middle | 95 of 100 under | Longest |
|---|---|---|---|
| Station, Linden, Chapel | 17 ms | 27 ms | 60 ms |
| Upper Crown, Tower Square, Market, Linden | 18 ms | 35 ms | 133 ms (once) |

**Memory:**
- At most 17 of 22 pieces were loaded at once: 236 MB unzipped, from file sizes.
- The page's script memory was 548 and 681 MB. Memory on the card was not measured.
- The new pieces add 7.0 MB to the download. Baking stayed under 1.3 GB.

**Traffic and people** (simulated, no picture):
- 15 minutes of traffic round the new ring, run again after the last bake, plus 15 minutes round the older streets: no car touched another car or a wall.
- The truck driving itself arrived on all 13 ways, and the worst driver touched nobody.
- When it parks in Lower Crown Street it scrapes a wall by about 5 cm. That is in the old street and not mended.

**Checks:** health check 17 of 17, `check.js` fine. A search for gaps in the walls round the new ring found no way in among the houses.

## Semi in the tunnel (owner's report)
Mended in commits 350e4c5 and a9982eb. In 40 simulated rides, 34 had something driving through the wall beforehand and none do now. NOT TESTED: not seen in a picture. The `V.step` lines are the same as in warlord/freeroam.

## Open
1. **Tram line (owner's question): not started.** The old street's roadway is only 5.7 to 5.9 m, too narrow for tram and truck side by side. Railway Street has 10 m, Crown Street 12.5 m, Station Street 9 m, Market Street 10 m. The line must end before the old street, or run there as single track with a light. On this branch the tram still runs to and fro; making it wait at the far end exists only in wt/freeroam.
2. **Joining with warlord/freeroam will probably conflict in `games/storm-town.js`.** It branched off before these streets existed; details are in LOG.md.
3. **Hook for wt/storm: nothing new.** One wish stands: `storm-town.js` line 42 should pass true as the 5th argument of `A.most` while the truck drives itself.
4. **Quality:** no blind test (99 of 100) was run. I still see:
   - trees with few, thick twigs
   - heavy stains on the pale stone houses
   - a market roof lantern that looks flat
   - arches with visible corners
   - shop signs that don't always match the goods (a "guitars" sign over shelves of boxes)
5. **NOT TESTED:** driving the new streets by hand, coming in from Storm Chasers and on into them, speed on the RTX, sound, and a real walk through the churchyard or market.
6. **The door remark** ("attached with legos") belongs to wt/storm. I did not touch it.

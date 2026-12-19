# Sky Post — build notes

## Concept variants considered (7) and eliminations

Scored against the brief's five criteria in weight order:
(1) complete flight game visible in screenshots — chase/cockpit, terrain,
aircraft, lit instruments, runway or ring, HUD alt/speed/heading;
(2) fun/depth — throttle & turn discipline, varied missions, fuel/damage
decisions; (3) feel/polish — controls at every speed, camera, readable
landings/crashes; (4) look/originality; (5) source structure.

1. **Sky Post (WINNER)** — a mail plane runs a golden-hour archipelago route:
   take off, thread target rings, drop a mail crate on a village, make a low
   photo pass, then land back on the home runway. Fuel burns with throttle,
   hard arrivals cost hull, landing refuels and repairs. Every criterion is
   visible in one frame: chase view, island terrain, detailed aircraft, lit
   instrument panel, runway + ring ahead, ALT/SPD/HDG HUD. Missions differ in
   goal and in the flying they demand (climb discipline, drop timing, low
   slow pass, landing flare). Original name, art and route.
2. **Canyon Racer** — time-trial gates through a desert canyon. Strong speed
   feel, but one repeated goal, no fuel/damage decisions, and canyon walls
   read as brown slabs at contact-sheet size. Eliminated on criteria 2 and 4.
3. **Storm Courier** — deliver through moving storm cells with lightning.
   Atmospheric, but weather hides terrain/runway in screenshots and punishes
   new pilots randomly. Eliminated on criteria 1 and 3.
4. **Balloon Post** — hot-air balloon drifting over farms. Charming and
   original, but no throttle/turn discipline, no stall, no landing skill;
   the brief asks for a flight game with instruments. Eliminated on 2 and 3.
5. **Night Freighter** — instrument-only night approaches to lit runways.
   Instruments shine, terrain disappears; screenshots would be black with
   dials. Eliminated on criteria 1 and 4.
6. **Seaplane Safari** — land on water beside animals, photograph them.
   Original, but water landings read poorly in stills and the animal models
   would eat the whole art budget. Eliminated on criteria 1 and 4.
7. **Ring League** — pure arcade ring chain over a neon grid. Readable HUD,
   but a single goal, no fuel, no landing, generic look. Eliminated on
   criteria 2 and 4.

## Sparring opponent (C1) and why Sky Post beats it

C1, the strongest rival concept, is a polished **arcade ring-racer over a
low-poly valley**: chase camera, big glowing rings, speedometer HUD, combo
timer. It would win a beauty contest against a plain sim. Sky Post beats it
on the brief's own order: criterion 1 ties (both show aircraft, terrain,
ring, HUD), then criterion 2 decides — the ring-racer has one goal repeated,
while Sky Post's sortie chains four different goals (ring climb, timed mail
drop, low photo pass, runway landing) and makes fuel and hull into decisions
(push the throttle and arrive dry, or nurse it and lose the light). Criterion
3 also favours Sky Post: landings and crashes are simulated and read as what
happened (flare, sink rate, gear damage), where the racer only resets. The
racer keeps one edge — raw speed feel — so Sky Post borrows its lesson:
big readable rings, generous banking, speed lines of terrain flow, never a
camera that fights the pilot.

## Criteria evidence

1. **Complete flight game in screenshots** — cover (1-cover.jpg) is a chase
   view over island terrain and sea: aircraft centred with SP-19 / SKY POST
   wing markings, gold target ring ahead, lit five-gauge instrument panel,
   and ALT 132 m / SPD 91 kt / HDG 357° on the HUD. 2-ring.jpg banks toward
   the ring; 3-drop.jpg shows Brine Village, the dashed drop target and the
   parachute crate already away; 4-cockpit.jpg is the cockpit view on final
   approach with the runway, threshold bars and centreline ahead.
2. **Fun and depth** — `missions.js` chains four different goals per sortie
   (ring climb, timed crate drop, low photo pass, runway landing), routes
   shift each lap, and `flight-model.js` burns fuel with the square of
   throttle, drops the nose in a stall, strains the hull when overspeed and
   charges hull for firm or sideways arrivals; landing refuels and repairs,
   so every sortie is a fuel-versus-time decision.
3. **Feel and polish** — control authority scales with airspeed, turns are
   coordinated (bank makes the turn, speed sets its radius), the camera
   rolls only part-way with the bank so the horizon never fights the pilot,
   and touchdown quality is judged from sink rate, bank, alignment and
   surface with a crash message naming the exact cause ("A wingtip caught
   first", "Ditched in the sea"). Verified headlessly: takeoff, stall
   nose-drop, firm strip landing (hull 86), sink-rate crash, crate hit and
   ring leg all reproduced in Node against the shipped modules.
4. **Look and originality** — one golden-hour style across sky, sea, islands,
   village, lighthouse and clouds (`render-scene.js`); the aircraft is a
   built-looking mail plane with cheatline, mail door, canopy glass, gear
   spats, nav lights and deflecting ailerons (`render-plane.js`); gauges are
   lit dials with needles, not bars. Name, route, art and synthesized audio
   are original; no commercial game is copied.
5. **Structure** — one job per file, named for it: `world.js` (terrain),
   `flight-model.js` (physics), `missions.js` (route/score), `input.js`
   (keyboard/mouse), `render-scene.js`, `render-plane.js`, `render-hud.js`,
   `audio.js`, `main.js` (loop/state). `main.ts` copies game/ + screenshots/
   and writes dossier.json via the kit's `buildDossier`; two runs produced
   byte-identical dossiers (md5 ef948732de988140cdcb0a6df8498c14, 578302
   bytes). Screenshots are real headless-Chrome renders at 1280×720,
   90–101 KiB each; the game makes no network requests (no http references
   anywhere under game/).

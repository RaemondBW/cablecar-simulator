# San Francisco Cable Car Simulator

Drive a cable car from the grip person’s position. Look down by dragging the street downward to see the ratchets, rods and wheel brake pedal between the bench backs. The opening run starts just below Lombard Street, looking down Hyde toward Alcatraz. The top-left menu opens on the three full routes. Choose **Chapters** for shorter runs, **Traffic** for street encounters, or **Practice** for the tutorial, turntables and driving drills. Open the book for a movable cross section of the jaws.

## Play

[Play San Francisco Cable Car Simulator on GitHub Pages](https://raemond.com/cablecar-simulator/)

Open **dist/Cable Car Simulator.html** in a WebGL 2 browser. This single file includes all textures and sounds and can run offline. Sound starts on a tap, click or keystroke. On mobile, tap the speaker if it is crossed out. After an interruption, a new tap resumes audio where the browser permits. On browsers with Audio Session support, playback mode may pause other media.

To run from source, use Node.js 22.12 or newer and run `npm ci` followed by `npm run dev`. The build command `npm run build` generates both the standalone HTML file and a web deployment in `dist`.

### First departure

The sound check comes first. Select **Enable sound & ring bell** to play one strike, then **I heard it** to continue. If you hear nothing, raise your media volume and select **Ring again**. The highlighted speaker or **M** toggles sound. **Continue muted** keeps the rest of the tutorial available without audio.

The tutorial highlights the grip, track brake and foot brake one at a time while the car stays still. Select **Next control** to advance. The view tips down to show the pedal. Hold it, the **Foot brake** button or **Space** to try the wheel brake. Select **Start driving** to begin at Lombard. To replay it, choose **Driving tutorial** from the book, pause menu or route list. You can return to a suspended run when you leave the lesson.

1. Pull the center lever down and keep holding it, or hold **W**. Start with a quarter pull. The parked brake eases off as pressure builds. Pull farther to transmit more force. A light grip can slip on a descent. The grip meter reads **Held** once your speed matches the 9.5 mph cable.
2. Stop requests appear on screen. Only the player sounds the bell. Ring your gong near the stop for 25 extra points. Use **B**, or right-click while holding the grip. Tap twice, press **Shift+B**, or use **×2** to sound a pair.
3. When the brake cue appears, let go of the grip. Pull the right lever down about halfway or hold **Shift+D**. Ease it back toward upright as you slow down. Hold **Space** to finish stopping with the wheel brake.
4. Stop within 5 metres of the marker with the grip released. The crew secures the car for boarding. Wait for “Clear to depart” before leaving. Each served stop earns up to 100 points for accuracy.

Both levers follow the distance you drag. Hold the handle steady for constant pressure. Push it forward to reduce force or release it to let it spring back. On desktop, you can also drag upward on the W and D shortcuts along the bottom. On mobile, use the levers and the hanging bell handle directly. The only driving button in the bottom row is the foot brake. Holding Shift with either keyboard key limits travel to half.

A fast brake application or sustained heavy deceleration can throw you forward and make passengers complain. A complaint cancels the smooth-stop bonus for that approach. Voices have captions, and the pause menu shows the complaint count. The game respects the system reduced-motion setting for the cab lurch.

### Scoring

Tap the trophy to pause and see the breakdown. Your run starts at zero. Damage immediately reduces your score, even below zero. The red label shows the cause and the number of points lost. The breakdown keeps a record of damage and stop awards across turnarounds.

A perfect stop earns 175 points. Start with 100 for accuracy, then earn 25 each for ringing near the stop, arriving on time and finishing smoothly. For a smooth stop, ease off the lever as the road levels out and finish on the foot brake. Keep the last 0.45 seconds of braking gentle and avoid passenger complaints on that approach. The cab settles without kicking back when you get it right.

Each metre off the marker reduces the accuracy award by 8 points. A missed stop earns zero. Speed alone carries no penalty. You can still derail at a curve or grade change, or scrape the cable by gripping it while moving too fast.

Cable damage costs one point for each percentage point of damage, rounded up on each rope. A forced release costs as much as the damage it causes. A collision, derailment, grip failure or brake failure costs 100 points. A destroyed cable costs 100 points in total, with no extra charge when service stops.

### Grip, cable and brake condition

Choose **Practice → Let-go drill · California** for a short approach to the crossing. Watch the marker countdown at the top. Move the center handle all the way forward, tap **Drop cable** or press **X** before the plate. An upright grip still contains the moving rope. If you miss the marker the bumper forces it out. A hard strike can take the car out of service.

On Powell toward the Wharf, coast from California to Jackson. On the way back, stop for a second pickup just past California. Use the brakes to stay within cable speed. Pulling the grip on a car already going faster than the cable can scrape the rope. Use half cable speed on the approach to curves and at switch points. Slow with the brakes and hold a stopped car with the brakes alone.

Tap the **grip meter** or press **G** to inspect simulated condition. With the car stopped and grip released, try the three adjustment settings. Loose jaws transmit less force. Overtightening limits travel. The game starts at **Set**. The display tracks grip heat, wear of the metal dies, damage to each rope and wear of the two service brakes. The meter percentages represent progress toward simulated service limits. Friction heat decays with time. Worn dies reduce the force available on later starts. Switching cables leaves the wear on the car. Turning around preserves equipment condition. A new run starts with fresh equipment.

### Keeping time

Tap the clock by the next stop to view your timetable. The first number is elapsed time and the second is the next target, both in minutes and seconds. The pace indicator compares your position with the schedule. Each stop served within 10 seconds of its target earns 25 extra points. Checking the timetable pauses the run.

The clock starts when the car moves. Waiting in traffic and boarding count toward your time. Menus, bell practice, turntable work and the driving tutorial are untimed. Leaving the tutorial starts a fresh trip or returns you to your previous run. The return leg gets a fresh clock, with results from both legs available in the schedule.

These are game targets based on travel distance, cable speed, starting, braking, boarding, signal delays and coasting. They are separate from the published transit timetable.

### Bell and turntable practice

- Grab the rope or wooden handle on the right. Snap downward, lift until the clapper resets and repeat without lifting your finger. A gentle stroke is quieter. You can also tap the handle. Choose **Bell practice** in the operator’s guide to see strike strength and timing. It pauses the street, and practice hits do not count toward a stop.
- On touchscreens, hold the large **Foot brake** button at bottom right. Use it for a softer finish on level track, or combine it with the right lever on steep descents. Slide your finger off while holding to keep braking. Lift to release. You can hold another control with a second finger, or look down and press the modeled pedal.
- Choose **Practice → Powell & Market turnaround** in the route menu to start at the downtown turntable. **Waterfront turntable** starts at the Wharf. You can also reach either table by completing a Powell run. Push the car on and off by dragging it, sliding the palm up, tapping Push or pressing **P**. To rotate the table, trace a curve along the gold rim with your finger or mouse. Your first sweep sets the direction. Follow the arrows with repeated arcs or continuous circles. Straight swipes and button presses cannot rotate the table. Longer strokes build more momentum. The car stops automatically when centered on the table and again at the switch. The rails lock at 180°. A single track leads to the switch. **Right · Return** is selected automatically. To reuse the arrival rails, choose **Left · Arrival**. Check the highlighted rails and tap the destination. California cars are double-ended and skip the table.
- The rope and practice stand draw on [SFMTA’s description of the two bells](https://www.sfmta.com/blog/bells-behind-cable-car-bell-ringing-contest), [contest photos](https://www.sfmta.com/blog/ringing-cause) and [Cable Car Museum footage](https://cablecarmuseum.org/archive/ringers/2003ringers.htm). The practice stand, pull response, timbre and turntable motion are artistic approximations.

### Powell–Hyde turns, signals and hills

Choose **Chapters → Lombard Street** to start parked at the top of the crooked block. Drag left to look east from the car, or tap **View Lombard Street** to pause the clock and see all eight bends from above. **Back to car** returns you to the same position. The rails continue down Hyde. At Beach, follow the curve into Victorian Park and watch for the let-go marker before the turntable.

Choose **Routes → Powell–Hyde** to start at Market or **Chapters → Both turns** to begin just before the turn from Powell onto Jackson. The tracks then bend right onto Hyde. The tutorial and short Hyde Street descent start after both turns. Turn at Hyde & Beach to drive the full trip back through Union Square to the Powell & Market turntable. Choose **Chapters → Union Square** to start three stops from the downtown turntable. After turning at Market, you can drive back to the Wharf. The return follows the same streets on the right-hand track by default. Real inbound cars use Washington.

Watch the lights and the colored cue above the street. Its distance is to a waiting point before the crosswalk. Stop on red and watch for cars crossing in both directions. Cars also drive alongside the tracks, signal before leaving the curb and swing onto the rails to pass obstructions. The signals, traffic patterns and collision thresholds are simulated.

Choose **Left turn · Hyde at Green** to practice stopping behind a driver who passes on the right, cuts onto the rails and waits to turn left. Watch the signal and brake lights. Wait until the rear of the car clears your track. On regular trips, turn locations, timing and traffic spacing vary. The timetable includes a fixed allowance for traffic.

Choose **Street traffic · Union Square** to start behind a car on Powell. Watch for a DoorDash rider leaving the curb and a 38R crossing Geary. Cars can stop on your rails. The car or moped distance counts down to contact. Leave room to brake and wait for green. The rider’s position, timing and speed vary between trips.

Choose **Waymo · Powell at Ellis** to practice clearing a double-parked car. Look for the white robotaxi with a rooftop sensor and flashing hazards. When **Waymo · Ring bell** appears, tap the hanging bell handle or press **B** once. The distance counts down to contact. Brake until the car clears the rails. A driver may signal, cut onto the rails, hesitate and swing around the Waymo. A single strike counts even while the Waymo waits for that driver to merge back. The bell response is a game mechanic.

**Cable out** means the cable has left the jaws completely. After dropping it at California, coast downhill and brake at stops. When stopped, let go of the brake controls and swipe up on the left **Push** pad or tap it. One push releases the parked brake and gets you moving. At Jackson, stop, wait for boarding to finish, then tap **Pick up** or press **R**. If you accidentally drop the cable elsewhere, stop and use the same control to call the crew.

To practice rollback, choose **Uphill start**, tap **A** and let gravity pull the car backward. Pull the right lever and hold the foot brake to recover. Build grip before releasing the brakes. Too much speed can cause a derailment in either direction.

### Runaway and recovery

To try a runaway in the game, leave the tutorial, choose **Hyde Street descent** and release the parked brake with **A** or push the right lever up. Leave the grip open. Watch the speed rise as the car rolls downhill. Hold **D** and **Space** early to recover. If you reach a grade change, sharp bend or end of track too fast, the car can derail. Speed alone does not trigger a derailment on a straight, constant slope. At a sharp transition into a level crossing, the car can launch off the rails and skid when it lands. The launch impulse is exaggerated for the game. The results show the location, takeoff speed, airtime and distance.

| Input | Function |
| --- | --- |
| Center lever / W | Pull down and hold to grip. Release to let the cable run freely. |
| Right lever / D | Pull down and hold to apply the track brake. Release to ease it off. |
| A / S | Ease the track brake / release the grip more quickly. A also frees a parked car. |
| Space | Hold the spring-return wheel brake. |
| B, rope tap or right-click | Strike the operator’s gong once. |
| Shift+B or ×2 | Strike twice. Two quick manual taps also produce two distinct strikes. |
| X | Open fully to drop the cable at a let-go marker. |
| G | Inspect grip and cable condition. Adjust the grip when stopped and released. |
| P | Request a crew push in the coast section. Release the brake controls first. |
| R | Request a pickup at a full stop outside the coast section. |
| E or full pull on the red lever | Set the emergency slot brake. Ends the run. |
| H / M / Esc | Operator’s guide / mute / pause. |
| Drag away from a lever | Look around the cab and down at the pedal. Release to recenter the view. |

On touchscreens, drag the levers or hold the on-screen keys. The A, X, P and R prompts can also be tapped. In the crossing lesson the cable is unavailable from California to Jackson. Control the descent with the brakes and watch for the pickup message.

## What the simulation represents

- Stop order and street sequences follow SFMTA’s outbound [Powell–Hyde](https://www.sfmta.com/routes/powell-hyde-cable-car), [Powell–Mason](https://www.sfmta.com/routes/powell-mason-cable-car) and [California Street](https://www.sfmta.com/routes/california-cable-car) listings. Every listed passenger stop is requested during a full run. Powell–Hyde block lengths use approximate spacing between listed stops. Grades are estimated from [USGS elevation samples](https://apps.nationalmap.gov/epqs/) at those locations, with level crossings and smoothed transitions. Curves are approximate. The streets, cab, other vehicles and views are artistic reconstructions.
- The [Cable Car Museum](https://www.cablecarmuseum.org/archive/Anat/Anat.html) describes the grip, three braking systems and northbound drift to Jackson. [Market Street Railway](https://www.streetcar.org/wheels-motion/cable-cars-work/) explains cable traction and the crossing. See also the [historical Muni operating instructions](https://cable-car-guy.com/html/ccinstructions.html) for coordinated starts and stops.
- The 3D platform draws on photographs of the [aisle and treadle](https://commons.wikimedia.org/wiki/File:SF_Cable_car_grip_control_1301.jpg), [handle shapes](https://commons.wikimedia.org/wiki/File:Cable_cars_SF4.jpg) and [grip mechanism](https://commons.wikimedia.org/wiki/File:SF_cable_car_grip.jpg). The same modeled platform serves every route. Spacing and travel are approximations for play, with enlarged pointer targets on the handles.
- The simulation runs at 120 physics steps per simulated second. Gravity follows the local grade. Limited grip friction pulls the car toward the 9.5 mph moving rope, including when descending. Wheel and track friction resist motion. Passenger load changes the acceleration available from the grip and brakes.
- The [Muni handbook on starting, braking and skinning](https://www.sfmta.com/media/10336/download?inline=#page=130) and [pickup and let-go rules](https://www.sfmta.com/media/10336/download?inline=#page=140) inform the game. The [Cable Car Museum](https://www.cablecarmuseum.org/archive/Anat/Anat.html) describes grip adjustment and die wear. [Market Street Railway](https://www.streetcar.org/wheels-motion/cable-cars-work/) explains how a late release can damage the grip and cable. The model estimates sliding work from grip force, relative speed and time. Wear, heat, impact severity and thresholds are illustrative and uncalibrated. The game approximates location and timing of transfers, pickups and reverse trips. The crew response and automatic service stop are simplified. It does not predict real breakage, reproduce wire-by-wire failures or simulate the rest of the cable network.
- The assumed empty mass, passenger load, force curves, brake forces and resistance are game parameters. These values are uncalibrated. The hold-to-operate levers and automatic parking brake release are game controls. Derailment thresholds use estimated acceleration through curves and grade transitions. The impact effects are simulated. Crew actions, crossing recovery, the cab layout and sound mix are simplified. The game does not simulate every switch, crew procedure, turntable, traffic conflict or mechanical failure. It is for recreation and learning, unsuitable for operator training.
- Powell & Market draws on photos of the [wooden table and push bars](https://commons.wikimedia.org/wiki/File:SF_cable_car_Powell_St._turntable_1.JPG), the [boarding area](https://commons.wikimedia.org/wiki/File:Powell_and_Market_St_Cable_Car_Turnaround,_SF.jpg), [Market Street](https://commons.wikimedia.org/wiki/File:SF_Cable_Car_22_at_Market_Street_turnaround_20250920.jpg) and the [ticket kiosk](https://commons.wikimedia.org/wiki/File:SF_cable_car_ticket_booth_at_Powell_St.JPG). The game keeps a single straight lead and selectable switch at both ends. The real track approaches differ.
- The waterfront terminals use [Hyde & Beach photographs](https://commons.wikimedia.org/wiki/Category:Friedel_Klussmann_Memorial_Turnaround), the [Aquatic Park landscape report](https://www.nps.gov/safr/learn/management/upload/cultural_ldscape_rpt_opimized.pdf#page=84) and a [Bay & Taylor turntable photograph](https://commons.wikimedia.org/wiki/File:San_Francisco_cable_car_No_21_on_Bay_and_Taylor_turntable_in_2022.jpg) as references. The game compresses the plazas and uses the same manual push and switch sequence at all three terminals.
- Street layouts were checked against [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9). The crooked block uses a smoothed curve with an estimated slope. References include [Lombard Street](https://www.visitcalifornia.com/experience/san-franciscos-lombard-street/), [SFMTA’s octagonal signal tower](https://www.sfmta.com/blog/sfmtas-cable-car-signal-tower-gets-refresh) and [the California Street landmarks](https://www.sftravel.com/article/your-guide-to-san-franciscos-california-street-cable-car). The models are original reconstructions. Waiting groups, benches, wayfinding boards and other curbside details are illustrative. One fixed southwest sun casts street shadows as the car turns and returns. Distances, sightlines, vegetation and the distant skyline are approximate.
- The Powell–Hyde scenery includes interpretations of the [St. Francis on Union Square](https://www.marriott.com/en-us/hotels/sfouw-the-westin-st-francis-san-francisco-on-union-square/photos/), the [cable car barn at Jackson and Mason](https://www.sfcta.org/sites/default/files/2026-06/SFCTA_Board_Item5_PropLandAAGroupedAllocationsENCLOSURE_2026-06-09.pdf#page=25), [Francisco Park](https://franciscopark.org/location/) and [the Buena Vista at Hyde and Beach](https://www.thebuenavista.net/home/directions.html). Other lots draw from neighborhood-specific building types. Exact elevations, storefronts, windows and signage are illustrative. The tutorial and full route use the same block layouts on Hyde.
- The modeled Muni bus carries route displays inspired by the [38R on Geary](https://www.sfmta.com/routes/38r-geary-rapid), [45 on Union](https://www.sfmta.com/routes/45-unionstockton), [30 at Hyde and North Point](https://www.sfmta.com/stops/north-point-st-hyde-st-15458) and [19 on Polk](https://www.sfmta.com/routes/19-polk). Bus timing follows the game signals. The bus and delivery riders are original approximations.
- Parked and moving cars share four vehicle models, with simpler geometry at a distance. The robotaxi is an original approximation based on [Waymo’s fifth-generation I-PACE illustration](https://waymo.com/blog/2020/03/introducing-5th-generation-waymo-driver/). Reflections use a panorama made from the neighborhood textures. Wheel rotation follows distance traveled, and brake lights follow deceleration and signal queues.
- The 3D passing cars use modeled platforms, benches, glazed cabins and running gear. The Powell design draws on [Market Street Railway’s photos and elevation of car No. 5](https://www.streetcar.org/cablecars/5-no-5-muni-maroonlight-blue/). The liveries and switch layout are approximations.
- [Recording credits and licenses](public/audio/CREDITS.md) cover the San Francisco field audio. Sounds respond to speed, lever position, slip, braking and rail joints. The effects mix includes synthesized wheel squeal and four synthetic passenger voices. A damped spring models the operator’s movement in response to measured deceleration. Passenger comfort thresholds are estimates for gameplay. [Texture prompts](TEXTURES.md) document the generated artwork.

## Publish to GitHub Pages

Pushing to `main` runs the [Pages workflow](.github/workflows/pages.yml). It installs the locked dependencies, runs the tests and builds the standalone game. GitHub Pages serves that file as `index.html`, with the audio, textures and licenses embedded. To redeploy the current `main`, use **Run workflow** in GitHub Actions or run `npm run publish:pages` with an authenticated GitHub CLI.

The [original game link](https://raemond.com/sf-cable-car/) is a separate copy. To update it, run `npm run publish:mirror` with SSH write access to [the mirror repository](https://github.com/RaemondBW/sf-cable-car).

## Verification

- `npm test` covers cable damage, wear, pickup restrictions, grip adjustment, silent stop and departure cues, manual bell commands, the control walkthrough, partial pressure, stopping distance, rebound, passenger complaints, lever release, traction on grades, rollback, runaway recovery, derailments, pickup and let-go, independent brakes, stop scoring, timed arrivals, traffic collisions, crew pushes, turntable inertia, all five outbound runs and three return trips.
- `npm run test:browser` uses Playwright and installed Google Chrome. It checks the cab, gong, audio buffers, guide, speed, route changes, pausing, emergency braking and narrow layout.
- `npm run test:browser -- --offline --service` drives the standalone file without network access and adds lever drags and the foot brake preview, a runaway crash, grip inspection, a forced cable release and a clean let-go after restarting. Build first.
- Build first, then run `npm run test:mobile` for touch input, rope rolls, measurable bell audio and interruption recovery. Add `-- --webkit` for the Playwright WebKit build. These are mobile browser simulations.

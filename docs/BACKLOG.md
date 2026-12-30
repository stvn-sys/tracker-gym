# Backlog — for the next version (do when the user asks for a new version)

## Open (next version)

### Kinetic

- Adding an exercise starts it with 1 set instead of 3, both in the workout editor (`src/app/routine/[id].tsx`) and during a workout (`addExercise` default in `src/repo/workouts.ts`). Existing workouts keep their sets.

## Done in Fuel 1.3.0

New layout after the user's reference screenshots, in Kinetic's colors and UI.

Layout and structure follow the user's screenshots; colors, corners, typography, buttons and tab bar come from Kinetic 2.17.0
(flat dark grey, 6 px corners, thin dividers, one accent, green for reached goals). No emoji, illustrations, gems, streaks or "Pro".

- Bring Fuel's theme and shared components (colors, ui, Dialog, tab bar) up to Kinetic 2.17.0.
- Food tab: one scrolling day page with sections, each with a title and an accent link on the right:
  - Summary (link: Details): arc gauge with kcal remaining in the middle, eaten left, goal right; carbs / protein / fat bars with "0 / 248 g" below.
  - Meals: one card, a row per meal with a progress ring (line icon inside), name, "0 / 677 kcal" and a square + button; dividers between rows. Row opens the meal, + opens add food.
  - Water: goal, big amount, row of tappable glasses (drawn shapes) to add water.
  - Weight: goal weight, big current weight with - and +, "See progress" link to the Weight tab.
- Day details page: Goal card (kcal and macro bars), Meals card with a meal switcher and that meal's bars, Nutrition facts, "Track food" button at the bottom.
- Meal page: 2x2 block with kcal, carbs, protein, fat; bars against the meal's goal; logged foods; "Track now" button at the bottom.
- Add food page: meal name as title, square option tiles with line icons (search, barcode, saved meals, manual), search field with accent outline, filters, list rows with name + portion, kcal and a + button; bottom bar with number of added items and "Done".
- Goal per meal: split of the daily kcal and macros over the meals (default 30/40/25/5 %, editable in Settings).

## Done in Kinetic 2.17.0

- More detailed neck muscles (replace the single "Neck" muscle, kept in a "Neck" group): Neck flexors (SCM / deep neck flexors), Neck extensors (splenius / upper neck extensors), Scalenes (side), Levator scapulae. Migration by exercise name: Neck Curl → flexors; Neck Extension → extensors (+ levator scapulae); Neck Side Crunch / lateral neck → scalenes (+ SCM). Existing custom groups get the new muscles in their Neck group (withNewMuscles).
- Same for wrists/forearms: add Wrist deviators (radial/ulnar deviation) and Brachioradialis next to forearm flexors/extensors; Wrist Deviation → deviators.
- Routine card on the Workout tab: the workout name disappears when many weekdays are set ("Sun + Mon + Tue + …" takes its place). Always show the name as the title; write the days compactly: "Every day" for all 7, ranges like "Mon–Fri", otherwise short "Sun · Wed · Fri", on one line under the name.

## Done in Kinetic 2.16.0

- Restyle the whole app after the user's reference screenshots (style only, no copying of names, logos or artwork):
  - Flat, calm, dark grey surfaces (header and cards slightly lighter than the page), no rounded "pill" look: small corner radius (4–6), thin divider lines between rows instead of floating boxes.
  - Typography: clear hierarchy, bold title, small grey uppercase overline labels (e.g. muscle group, "WEIGHT", "REPS", "LOG"), regular-weight list titles; less shouting uppercase on everything.
  - Lists (routines, exercises, programs): grey overline category, title, small square grey tag chips (e.g. "3/WEEK"), chevron on the right, divider lines.
  - Workout screen: compact header (title + subtitle in grey), exercise card with a small colored muscle tag with a few bars before the text, name plus history and ⋯ icons on one line, equipment as a grey subline, rep-range note in a muted colored bar, set rows: ⋯ menu, dark square weight and reps cells, outlined square log box on the right (accent outline on the next set to do).
  - Set ⋯ menu as a dark popover: Add set below, Skip set, Delete set (red).
  - One accent color used sparingly for selected buttons and Save; segmented choice buttons as outlined rectangles that fill with the accent when selected.
  - Bottom tab bar: outline icons with small labels.
  - Undo the 2.15.0 look (teal buttons, big rounded cards, heavy uppercase).

## Done in Kinetic 2.15.0

- Workout screen set rows: compact single row per set: set number, kg, reps, log check (no round number badge, tighter spacing).
- Remove the Auto/Previous column: the suggestion shows as grey placeholder text inside the empty kg/reps cells; checking a set with empty cells takes over the suggested values.
- Bodyweight exercises: line under the name "Bodyweight @ <your latest logged bodyweight>" (the weight cell itself is not prefilled yet).
- Exercise card: history icon next to the name that opens your previous sessions of that exercise.
- Keep green checks and the green tint on checked rows.
- New look for the whole app (default look: teal accent, green for completed; workout screen): exercise as a dark grey card on black, small colored muscle-group tag above the name (e.g. "BACK"), teal accent, green checks, white text (own palette, not copied from another app).

## Done in Kinetic 2.14.1

- Fix: new built-in muscles land in their standard group (Legs › Glutes / Thighs) when you have your own muscle group list, instead of a loose "Other" group.

## Done in Kinetic 2.14.0

- Muscles: add Glute minimus, Deep hip rotators (piriformis, obturators, gemelli, quadratus femoris), TFL, Sartorius, Psoas, Pectineus and Gracilis (in the Legs/Glutes/Thighs groups). Hip Int Rot: primary Glute minimus, secondary Glute medius, TFL, Adductors, Pectineus, Gracilis. Hip Ext Rot: primary Glute max, secondary Deep hip rotators, Glute medius, Glute minimus, Sartorius, Psoas.

## Done in Kinetic 2.13.0

- Remove RIR completely (set targets, logging, display and settings).
- Workout screen: remove the "Set 1 of 2" text.
- Weight stack display: start collapsed (show only the current/selected pin area) with a tap to expand to the full stack.
- Workout screen: tapping an exercise card in the top strip (e.g. a superset member A1/A2/A3) jumps to that exercise.
- Workout screen: Android back button while the number pad is open closes the pad first instead of leaving the workout.
- Reorder exercises sheet: also reorder exercises inside a superset (up/down arrows per member within the group), in both the workout screen and the workout editor.
- Resume workout: open at the exercise you were on (or the first exercise with unfinished sets), not the first exercise.
- Plate-loaded machines: setting per machine for loading on 1 horn or 2 (both sides). With 1 horn the plate calculator shows plates for that single side and the total is not doubled (e.g. Magnum leg extension has one loading pin).
- Edit exercise: "Duplicate" option that creates a copy of the exercise (same settings, name + " (copy)") and opens it for editing.
- Workout screen top strip: long-press an exercise card and drag left/right to reorder (supersets move together; within a superset the member moves inside its group).
- Unilateral exercises: each set has separate Left and Right entries (own kg and reps per side, one check per set). History, PRs and auto-suggestions use per-side values; volume counts both sides.

## Done in Kinetic 2.12.0

- Remove routines (the group level): workouts stand on their own in one list on the Workout tab. Create / edit / duplicate / delete / reorder a workout directly; existing routine groups are flattened (their workouts kept, group name dropped or used as prefix only if names clash). "Next workout" and cycle/fixed scheduling move to per-workout weekdays only. Import/export codes keep working (an imported routine adds its workouts to the list).

- Exercise editor (cable): remove the Pulleys section. The pulley count comes from the chosen station (set in gym › Cables); picking a station copies it onto the exercise.

## Done in Kinetic 2.11.0

- BUG: the exercise editor shows brands/series the chosen gym doesn't have (De Club shows Matrix Aura, GymOne shows Matrix Versa). Brand and Series chips only show what that gym has: brands/series with machines at that gym for the chosen equipment and loading (plus ones added under that gym's Machines/Smith even without machines yet, plus the exercise's current choice). Same filter everywhere a brand/series is picked (machine page in the gym popup too). Switching gym clears a brand/series/machine that gym doesn't have.

## Done in Kinetic 2.10.0

- BUG: the machine chooser in the exercise editor ignores the chosen series (Aura picked, Ultra/Versa machines shown). Filter the list by brand + loading + series; when no machine matches, say so with a button to show all machines. Changing series clears a machine that isn't in it.

- Exercise editor: swap Loading and Series. Order becomes Gym > Equipment > Brand > Loading > Series > Machine > Laterality > Attachment (series list filtered by the chosen loading).

- BUG: series show twice (e.g. Matrix Aura, Versa) because the old Assisted series became Weight stack series next to the existing ones. Merge series with the same brand + name + type once: keep one, move everything that points to the other (gym machines, gym series list, exercises, per-gym exercise setups) to it, and remove the copy. Also stop creating a new series when one with that name already exists for the brand.

- Remove Kettlebell and Medicine ball as equipment types everywhere (gym page, equipment list, exercise form). Existing exercises with them move to Other (keep name/history).
- Custom equipment: a "+ Add equipment" button (gym › Equipment and exercise form) to type your own type (e.g. Sled, Landmine). Each custom type has a "Sync" setting: Not synced (per gym) / Sync with all gyms / Sync with selected gyms (pick gyms). Exercises of a synced type are shared (same exercise, setup and history) between those gyms, like Dumbbell/Bar/Weight plate/Bodyweight. Pencil + trash on custom types.

## Done in Kinetic 2.9.0

- Exercise editor/builder order: Gym > Equipment > (machine only) Brand > Loading > Machine > Laterality > Attachment > the rest (rep range, rest timer, weights…).
- Exercise editor: revamp the Weights section. For a weight-stack machine you can fill in the pin stack right there (every step, generate start/step/end, mini plates), saved to the picked machine at this gym (or to the exercise when no machine is picked). Plate / bar exercises keep their increment settings, cleaned up.
- Exercise editor: remove the search bar in the muscle picker.
- Exercise form (machine / Smith / cable): cleaner machine choice. Replace the long chip wall with one row "Machine: None ›" that opens a popup with a search field and the gym's machines grouped like the gym page (Weight stack / Plate > brand > series > machines; cables by brand > station). Picking one fills brand, series, loading and unit.
  Order of the form: see the item below. Loading chips: Weight stack / Plate (drop "Assisted (−kg)" chip; assisted comes from the machine switch, or an Assisted toggle when no machine is picked).
- Muscle picker (new exercise / muscle groups): fewer, bigger groups with the current groups as subgroups inside:
  Chest; Back (Lats, Upper back, Erectors); Shoulders; Arms (Biceps, Triceps, Forearms); Neck;
  Legs (Quads, Hamstrings, Thighs, Glutes, Calves); Core (Abs, Obliques). Open a group > subgroup > muscle chips.
  Custom groups/muscles keep working. Stats and volume can still show per subgroup.
- BUG: on the muscle picker screen the title ("New exercise") and "Back" overlap the status bar / another title (header drawn twice). Fix the header.
- Exercises with equipment Dumbbell, Bar (barbell), Weight plate and Bodyweight are shared between all gyms: they show in every gym's library, and their settings and history/progress are the same at every gym (no per-gym copy). Machine, Smith, Cable and the other types stay per gym. Merge existing per-gym copies of these types once.
- Full caps for the important text: screen titles, popup titles, section headers, and row/card titles (exercise, machine, brand, series, station and routine names), shown with textTransform uppercase (stored names stay as typed). Buttons (Done, Add, Finish…) and the bottom tab bar labels in full caps too. Body text, sub lines and numbers stay normal case.
- Rename "Pin loaded" to "Weight stack" everywhere (gym Machines popup, machine Type switch "Pin", machine summaries, exercise form Loading chips).
- Also fixed: popups (sheets) sometimes didn't open or closed again when the screen re-rendered.

## Done in Kinetic 2.8.0

- Machines: remove the "Assisted" load category (only Pin loaded and Plate loaded remain). Add an "Assisted" toggle on the machine page for both pin and plate machines (e.g. assisted dip/chin on pin, assisted Nordic on plate): weight counts as help, so more weight = easier and progress counts inverted. Migrate existing assisted machines and series to Pin loaded with the toggle on.
- BUG: after renaming something in a gym popup (e.g. a machine), the popup closes and you land back on the gym page. The popup (and its current page) must stay open after any save.
- Gym > Cables: same structure as Machines. Brand (typed by the user, e.g. Matrix) > stations typed by the user (e.g. Single Tower, Low Row, Lat Pulldown, Functional Trainer). Each station has a pulley count (1/2/3/4) and is its own cable tower with its own weight stack (like a pin machine), separate from other stations. Pencil + trash on brands and stations, no presets. Cable exercises can pick a station (and which pulley).
- BUG: renaming a machine on its page doesn't save (Android). CommitInput only saves on blur/submit; leaving with back/Done closes the page first. Fix: also save on unmount (or on every change) in CommitInput, so all name fields are fixed.
- Gym > Machines > series page: remove the "Pencil: attachments." hint text under the machine list.
- Gym > Barbells: remove all pre-existing bars. Drop the "Standard bars" chip list and don't seed default bars in new gyms; the user types every bar themselves.

## Done in Kinetic 2.7.0 + Fuel 1.2.0

- Smith works like a plate-loaded machine with a barbell: Smith › brand › series (e.g. Matrix XULT)
  › smith, with its own bar (base) weight; in a workout the plate loader uses that bar weight +
  plates, like a barbell. Smith has its own series: series under Plate loaded do NOT show at Smith
  (and smith series don't show under Pin / Plate).
- Rename "Smith machine" to "Smith" everywhere (gym page row, popup titles, default name, exercise form).
- Machines / Smith: no ready-made machine list (Seated Leg Curl, Lying Leg Curl… to tick off).
  You type the brands, series and machines yourself; a line only shows the machines you added,
  with a clear "Add a machine" field at the top. Same for smith (no "Smith machine" presets).
  Brands and series are typed too (they already are: no presets), with an "Add series" field
  in each brand instead of only the small link.
- Workout: remove the "SUPERSET A · one set of each, then rest" line under the exercise chips
  (the A1 / A2 badges stay).
- Workout exercise ⋯ menu (bottom sheet): a divider line between the exercise name and the
  options; add "Duplicate exercise" (adds the same exercise again to the workout, with its sets);
  remove "Notes" from this menu and make Notes a pill button next to Superset (Warm-up · Superset ·
  Notes · ⋯).
- Warm-up becomes a normal pill button like Superset / Notes (no − / + inside it); tapping it
  opens a small choice of how many warm-up sets (0, 1, 2, 3, 4), ramping up to the first working
  weight as now. The button shows the count when there are warm-ups ("Warm-up · 2").
- Settings › Muscle groups: also edit the muscles themselves: rename a muscle (e.g. "Calves
  (gastrocnemius)" → "Calves"), add your own muscles, delete muscles. Renamed / new muscles show
  everywhere (muscle picker, chips in a workout, volume). Deleting a muscle used by exercises asks
  first and moves those exercises to another muscle you pick.
- Dialogs with 2 actions + Cancel (e.g. "Start a workout": Start Lower · Empty workout · Cancel):
  Cancel sits in the same row as the other buttons (as a dim pill), not on its own line below.
- Animations for popups: dialogs fade + scale in, bottom sheets slide up (and back down when closed).
- Leaving a running workout (back arrow / swipe): the workout screen visibly shrinks down into the
  mini workout bar at the bottom of the screen; tapping the bar opens it back up from there.
- Gym page + gym setup: replace every checkbox with a pencil (edit / rename) and a trash can
  (remove) on each row, everywhere there is a checkmark now (equipment, barbells, dumbbell /
  kettlebell / ball weights, brands, series, machines, smith). Lists then show only what the gym
  has; removed items can be added back with the "Add…" field (or a "+ Add" picker of the standard
  ones, e.g. equipment types and common weights).
  No swiping and no checkmarks anywhere on the gym page or gym setup.

## Done in Kinetic 2.6.0
- Gym page as popups: one row per kind of equipment (Equipment, Barbells, Dumbbells, Kettlebells,
  Medicine balls, Cables, Machines, Smith machines, Plates, Other); each opens a sheet with a
  checklist (name, weight, "Edit weight", checkbox; no pictures).
- Barbells: tick the bars the gym has, base weight per bar, own bars, attachments (wrist wraps…).
- Dumbbells / kettlebells / medicine balls: checklist of every size + your own, attachments.
- Machines: Pin loaded / Plate loaded / Assisted › brand line (Matrix Aura, Ultra, Versa, Magnum…,
  tick what the gym has, add series) › machines (tick common machines or add your own) › machine
  (attachments per machine, Set up pin stack, type, unit, brand). Attachments for all machines too.
- Smith machines: brand › smith machine with its own bar weight (used by the plate loader) and
  attachments; exercises pick from the gym's smith machines.
- "Shared with other gyms" removed; gyms that shared things keep their own copy.
- Gym setup questionnaire: name › equipment › the same popup rows.

## Done in Kinetic 2.5.0 (Fuel part built in 1.2.0)
- Workout tab redesign (from the mockup): routine name as the title with a ⋯ menu (rename,
  cycle / fixed days, make active, share, new / import routine, delete); hero card for the
  next workout (muscle-group chips, one big Start button); workouts as compact cards that open
  to their exercise list, ▶ to start, ⋯ for edit / share / move / duplicate / delete; dashed
  "+ Add workout"; compact weekly volume with "All muscles". Menus with 3+ choices are bottom sheets.
- New look in both apps (feel only, nothing copied): black background, white text, Inter font,
  rounded cards, pill chips and buttons, round set badges, icon tab bar with a big round "+"
  (Kinetic: start next / empty workout; Fuel: add food). No images anywhere. Look settings removed.
- Kinetic settings: Plan & schedule, Look & Home and Reminders removed.
- Muscle groups: Chest, Lats, Shoulders, Upper back, Triceps, Biceps, Forearms, Neck, Erectors,
  Quads, Hamstrings, Thighs, Glutes, Calves, Core; tap a group to open its muscles.
- Assisted is no longer an equipment type: machine-assisted → Machine with loading
  "Assisted (−kg)", band → Other.
- Week calendar on Workout (Week N, trained days, planned days, earlier weeks).
- Targets per set: RIR per set in the workout builder (tap to cycle, presets 3→1, 1→3,
  last to failure…); each set shows "8–12 · 2 RIR" during the workout.
- Auto column (suggested weight × reps from last time vs the target), toggle Auto ⇄ Previous;
  tap it to fill the set.
- Warm-up counter (− Warm-up · N +), ramps up to the first working weight.
- Number pad: big keys, side column with hide, − / + and a filled → / ✓.
- Muscle chips under each exercise during a workout.
- Gyms: dumbbell, kettlebell and medicine ball weight lists (Selected / All, select / deselect
  all, custom sizes), kettlebell + medicine ball equipment types, bumper plates, select / deselect
  all for equipment and brands, duplicate gym (with its exercise setups).
- − / + on the pad steps through the gym's dumbbell/kettlebell weights; a typed weight the gym
  doesn't have shows the nearest one.
- Plate loader: additional weight (vest, chains…) and a Bumpers toggle.

## Done in Kinetic 2.4.0
Machines per gym (pin/plate, unit, every stack step, mini plates); stack visualizer; labeled
exercise details (Machine / Brand / Type / Attachment / Side); exercise library per gym with
"not set up" marker and per-gym previous weights; sharing brands/series/machines/bars/plates/
attachments between gyms + copy from gym.

## Done in Kinetic 2.3.0 + Fuel 1.1.0
Retro look in both apps (default black background, white ink, both customizable with presets
and hex; monospace + pixel fonts; outlined square boxes; text tab bar). Old looks still selectable.

## Done in Kinetic 2.2.0
Gyms with their own equipment, bars, brands, attachments and plates (+ gym questionnaire);
Workout tab opening straight into a single routine; body map removed; one volume color;
Next workout; Cycle / Fixed days per routine; custom muscle groups.

## Done in Kinetic 2.1.0
Routines / Log / Library as main tabs; plate inventory in Settings, loader only uses owned
plates (no start weight); starting weight and "+ per tap" removed; number pad raised with a
plate hint above it; fixed exercise picker ignoring its filters/search.

## Done in 2.0.0 (Kinetic) + Fuel 1.0.0
Kinetic is training-only (Nutrition, Today, Health, Health Connect removed; nutrition data
export for Fuel). Rotator cuff muscles, 1:00 unilateral rest default, duplicate as variant,
muscle filter/sort in exercise picker. New app Fuel (fuel/): food log, search/scan, meals,
favorites, saved meals, water, adaptive targets, weight log, diet preferences with checks,
import from Kinetic.

## Done in 1.7.0
kg/lb per exercise with starting weight in Progression; rep range type fields only (4/8
placeholders); live rest countdown notification (local module modules/rest-countdown; 1.7.0 used notifee, which crashed on start); shorter ⋯ menu labels;
supersets in log and share; Discord code block share format; machine series per Pin/Plate.

## Done in 1.6.0
Double-tap secondary muscles; reorder mid-workout; swap in builder; Assisted (Machine/Band)
equipment; add attachments from the editor; mini workout bar; Warm-up · Superset · ⋯ row;
laterality for all equipment; Pin/Plate labels; share workouts; routine export/import;
visual plate loader (kg) for bars and plate-loaded machines.

## Done in 1.5.0
Three-level exercise descriptions; typed sets/reps; default rep range per exercise;
single Superset button; 30 specific muscles (hip flexors, glute medius, tibialis, …) with
abs/obliques under lower body; new muscle picker with tappable body map; volume per muscle split into upper/lower with a dropdown on every row showing
which exercises count.

## Done in 1.4.0
Whole-workout time estimate; duplicate exercise; save a logged workout as a routine;
Skip / +30 s on the rest notification; food favorites; edit logged food; meal reminders.

## Done in 1.3.0
Machines pin/plate-loaded; Other brand/series; mini plates 1.25/2.5/custom; starting weight
per exercise and bar weights; rhomboids instead of upper back; estimated workout time;
unilateral in descriptions; first-launch questionnaire; personalization reset.

## Done in 1.2.0
Ranks removed; food entry opens in database search; renamed to Kinetic with new icon;
premade exercises, routines, machine brands and attachments removed.

## Done in 1.1.0
Sleep score + full sleep data (stages, hypnogram, naps, trends), recovery score,
plate calculator, lock-screen rest timer, adaptive macro targets, saved meals,
copy meals, meal ⋯ menu, progress photo compare (side by side / slider), date strip,
macro bars, targets banner, half-width cards, workout chips, cardio, equipment
settings per type with attachments, "Smith" label, workout header lines.

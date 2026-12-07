# Backlog — for the next version (do when the user asks for a new version)

## Kinetic: exercise details layout (labeled lines)
- Under every exercise (library, picker, builder, live workout, share):
    Leg Raise
    Machine: Leg Extension        (only when a machine/station is set)
    Brand: Matrix • Versa
    Type: Pin-Loaded              (machines: Pin-Loaded / Plate-Loaded; else equipment type)
  plus, when set: "Attachment: Rope", "Side: Unilateral", "Pulleys: 2", "Bar: EZ bar".
- New field "Machine" (station name, e.g. Leg Extension, Chest Press) picked from the
  gym's machine list (brand › series › machines) or typed.

## Kinetic: exercise library per gym
- Library tab shows the current gym's exercises (gym switcher at the top).
- An exercise is a movement shared across gyms (name, muscles, rep range, notes), with a
  per-gym setup (machine, brand/series, type, attachment, units, mini plates). History and
  "previous" are per gym; progress graph can show one gym or all.
- Live workout at a gym where an exercise isn't set up yet: show it normally with a subtle
  marker ("Not set up at Gym B · Set up") that opens the editor prefilled from the other
  gym; the workout itself never needs to be duplicated.

## Kinetic: sync gym data between gyms
- Settings › Gyms › [gym] › "Shared with other gyms": choose per category whether it is
  synced with other gyms — Brands (Matrix…), Series (Aura / Ultra / Versa…), Machines
  (Leg Extension…), plus optionally plates/attachments. Synced items added/edited at one
  gym appear at the synced gyms. Also a one-off "Copy from gym…".

## Kinetic: machine settings + weight stack visualizer (pin-loaded)
- Machines (Settings › Gyms › [gym] › Machines, e.g. "Leg Extension" under Matrix › Versa)
  get their own settings, separate from exercise settings: type (pin / plate), unit
  (kg / lb), and for pin-loaded the weight stack: every step listed (e.g. 5, 10, 15 … 105 kg
  as on the user's Matrix stack photo), editable one by one (add / remove / change a step,
  or "generate": start 5, step 5, up to 105), plus the mini/add-on plates on the stack.
  Mini plates and kg/lb move from the exercise editor to the machine.
- In a workout, pin-loaded exercises show a stack visualizer (like the plate loader for
  plate-loaded): the stack drawn as plates with their labels, the pin at the selected set's
  weight, tap a plate to move the pin (sets the weight), mini plate toggles on top. Typed
  weights snap to the nearest possible step (+ mini plates); show "not on this stack" when
  it can't be made. Plate hint above the number pad: "Pin at 45 kg (+1.25)".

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

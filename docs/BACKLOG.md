# Backlog — for the next version (do when the user asks for a new version)

## Design: MacroFactor Workouts style (Kinetic + Fuel) — main style
- Take over from MacroFactor Workouts (feel/layout only, no logos, names, icons or artwork):
  - Colors: keep a BLACK background with WHITE text (no light theme); MFW's restraint:
    near-monochrome, dark surfaces for inputs, white primary buttons with black text.
  - Font: clean thin sans-serif (system / Inter-like), no monospace or pixel font in this style.
  - Shapes: rounded cards, pill-shaped chips and buttons, round set-number badges.
  - Bottom bar: icons with labels and a big round "+" in the middle (quick start / add).
  - Muscle-group chips under each exercise (e.g. Chest · Front Delts · Triceps).
  - Number pad like MFW: big keys, side column with keyboard toggle, ± step keys and a
    filled "→" next key.
- NO images anywhere (no exercise pictures/illustrations, no equipment pictures).
- Becomes the default in both apps (users switched once); Retro / Dark / True black stay
  selectable in Settings › Look.

## Kinetic: training features from MacroFactor Workouts
- Week calendar at the top of Workout (M–S with dates, dot on training days, today
  highlighted); program "Week N" and rest days in the schedule as checkable rows.
- Targets per set: each set has its own target, e.g. "4–6 reps · 1 RIR", "4–6 reps · 2 RIR",
  "F" = to failure; set in the workout builder per exercise (rep range + RIR per set, quick
  presets like "RIR goes 1→3").
- "Auto" column: suggested weight × reps per set from last session vs the target (add weight
  when you beat the rep range at the target RIR, else repeat / drop), toggle Auto ↔ Previous.
- Warm-up button with a counter of warm-up sets (0, 1, 2…), tap to add/remove warm-ups.
- Plates & gym equipment (per gym):
  - Plate calculator: base weight + additional weight (e.g. vest/chains), bumper plates as a
    separate list from normal plates.
  - Equipment lists with weights: dumbbells (2.5, 5, 7.5 … kg), kettlebells, medicine balls,
    bumper plates, weight plates, and bars with several weights (Barbell 15 / 20 kg, EZ bar
    7 / 10 kg …) incl. special bars (Swiss bar, log, cambered, SSB, trap bar) — "Edit weights"
    per item. Dumbbell/kettlebell exercises snap to the gym's available weights.
  - "Selected / All" filter and "Select all / Deselect all" per category; duplicate gym.
  - Add kettlebell and medicine ball as equipment types.

## Kinetic: equipment & muscle changes
- Remove the Rotator cuff group; its muscles (subscapularis, infraspinatus/teres minor,
  supraspinatus) move into Shoulders.
- Remove "Assisted" (and band) as equipment. Assisted machines become Machine with an
  "Assisted (−kg)" loading option (logged as assistance). Band exercises move to Other.
  Migrate existing exercises.
- Rename muscle group "Hips & glutes" to "Hips".
- Exercise editor: pick the exercise CATEGORY first (one or more muscle groups, e.g. Incline
  Chest Press → Chest, Shoulders), then primary and secondary muscles are chosen only from
  those groups (e.g. primary Upper chest; secondary Mid chest, Front delts). Category shows as
  chips under the exercise and is used for filters.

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

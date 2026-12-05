# Backlog — for the next version (do when the user asks for a new version)

## Kinetic: tabs
- Routines, Log and Library become the main bottom tabs (with Settings); remove the
  Fitness tab and the sub-tab row. Mini workout bar stays above the tab bar.

## Kinetic: plate inventory & loader fixes
- Settings › Inventory: the plates you have (kg: 25, 20, 15, 10, 5, 2.5, 1.25 … with
  how many pairs, add custom sizes like 0.5), optionally per gym. Default = common set.
- Plate loader and plate maths only use plates from the inventory (e.g. 20 + 5 stays
  20 + 5, never turns into a 25 you don't have); if a weight can't be made exactly, show the
  closest possible and what's missing.
- Bug: the starting weight (machine/bar weight, e.g. 5 kg sled) was shown as a plate on
  the bar. Starting weight is only the base; plates on top are drawn separately, and the
  drawing shows "machine 5 kg" / "bar 20 kg" next to the sleeve. Check how typed totals and
  plate taps round-trip (typing 30 on a 5 kg machine = 5 + 2 × 12.5 per side, using inventory).

## Kinetic: number pad position
- The workout number pad sits too low: the bottom row (. 0 ⌫) is right above the gesture
  bar, so 8 gets hit instead of 0. Add the bottom safe-area inset plus extra space
  (about one row) under the pad, and keep the last rows easy to reach.
- While the pad is open, the plate loader card under the sets is hidden behind it — scroll
  it into view above the pad (or show a compact plate line above the pad).

## Kinetic: remove starting weight and "+ step"
- Remove "Starting weight" everywhere (exercise editor, onboarding, plate loader). The
  plate loader uses the bar type's weight for bars/smith (Settings › Bar weights) and
  0 for plate-loaded machines; it no longer adds any machine/start weight. (Supersedes the
  starting-weight part of "plate inventory & loader fixes".)
- Remove "Weight added when you tap + during a workout" from the exercise editor and the
  −/+ step buttons it drives on the number pad. Keep the kg/lb machine unit and the mini
  plate buttons (for stacks). Warm-ups that used the increment fall back to rounding to
  2.5 kg (or the smallest inventory plate).

## Possibly
- Resting heart rate from raw HeartRate samples if Fitbit does not write
  RestingHeartRate (lowest sustained overnight value). Ask the user first.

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

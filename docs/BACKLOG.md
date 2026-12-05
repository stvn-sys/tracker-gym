# Backlog — for the next version (do when the user asks for a new version)

## Kinetic: routines screen & tabs
- Rename the "Routines" tab to "Workout".
- If there is exactly one routine, the Workout tab opens straight into that routine's page
  (name, workouts, volume); the routines list only shows when there are 2+ routines.
- Remove the body map (front/back figure) from the routine page and the routine list.
- Volume per muscle: one consistent bar color (no shades of blue by amount).

## Kinetic: next workout & scheduling
- "Workout of the day" → "Next workout": if today's workout is done, show the next one.
- When creating a routine choose: Cycle (workouts in order, next after the last one you did)
  or Fixed days (weekday per workout). Editable later on the routine page; replaces the
  global "Plan & schedule" setting per routine.

## Kinetic: custom muscle groups
- Settings › Muscle groups: create, rename and delete your own groups and choose which
  muscles belong to them (defaults: Chest, Shoulders, Rotator cuff, Back, Arms, Neck, Core,
  Hips & glutes, Legs; also upper/lower region per group). Used by the library/picker
  filters, the muscle picker sections and the volume list.

## Kinetic: equipment and attachments separate
- Settings: split "Equipment & attachments" into "Equipment" (types, bar types & weights,
  brands & series) and "Attachments" (per equipment type).

## Kinetic: gyms as the core setting (supersedes "equipment and attachments separate")
- Each gym has its own setup: equipment types available, bar types & weights, machine
  brands/series it has, attachments (per equipment type) and plate inventory.
- Settings › Gyms › [gym] contains all of that (Equipment, Attachments, Plates); remove the
  global Equipment & attachments and Plate inventory pages.
- The workout's gym (chosen at start) decides which plates the loader uses and which
  attachments/brands are offered; exercise editor uses the current/default gym.
- Migration: existing global settings become the first gym (or "My gym" if none).
- On first open after the update: a short questionnaire to set up your gym(s) — name, then
  equipment, bars, brands & series, attachments and plates per gym (add another gym at the end).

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

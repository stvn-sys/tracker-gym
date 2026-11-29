# Backlog — for the next version (do when the user asks for a new version)

## Muscle picker
- Drop the Choose primary / Add secondary switch. One list (and body map):
  single tap = set as primary, double tap = toggle as secondary.
  Show a short hint ("Tap = primary · double-tap = secondary").

## Reorder exercises mid-workout
- During a workout: "Reorder" (in the exercise ⋯ actions and/or header) opens a list of
  all exercises with move up/down (or drag); supersets move together. The current
  page follows the exercise you were on. "Save & update routine" keeps the new order.

## Swap in workout builder
- Workout builder: "Swap" in an exercise's ⋯ menu opens the exercise picker; the new
  exercise takes the same place, sets, rep range and superset.

## Assisted equipment
- Rename equipment "Band" to "Assisted", with sub-options Machine and Band.
  Assisted · Machine shows brand + series (same list as Machine, incl. "Other").
  Weight is logged as assistance (−kg). Move Bodyweight's "Assisted (machine)" /
  "Assisted (band)" variants here and migrate existing exercises. Non-assisted band
  exercises (band resistance, e.g. pull-aparts) move to Other.

## Attachments in the exercise editor
- Attachment field always available for equipment that can have one (with an "Other"
  chip like brands): typing a new one adds it to that equipment's attachment list in
  Settings and selects it. Show the field even when the list is still empty.

## Mini workout bar
- When you leave an active workout (back / minimize), show a compact bar docked above the
  tab bar on every tab, like a minimized music player: workout name, elapsed time, current
  exercise + set (e.g. "Lat Pulldown · set 2/3"), and the rest countdown when resting.
  Tap it to reopen the workout; small button to finish. Hidden when no workout is active.

## Live workout action row
- Action row under the exercise becomes: Warm-up · Superset · ⋯
  The ⋯ (more) button opens Edit, Swap, Notes, Remove (and Rest timer when auto-rest is off,
  plus Reorder from the backlog). Fits on one line without horizontal scrolling.

## Laterality everywhere
- Bilateral / Unilateral option for every equipment type (bar, smith, plate, bodyweight,
  assisted, other too), not only dumbbell/cable/machine.

## Machine loading labels
- Loading chips in the exercise editor: "Pin" and "Plate" (instead of "Pin-loaded (stack)" /
  "Plate-loaded"). Descriptions under exercises keep "Pin-loaded" / "Plate-loaded".

## Sharing
- Share a logged workout: "Share" on a workout in the log/history opens the phone's share
  sheet with a readable summary (name, date, gym, duration, each exercise with sets as
  weight × reps @RIR, total volume), optionally as an image card.
- Export / import routines and workouts for other people: "Share routine" (whole routine
  or one workout) creates a file/code with exercises (incl. equipment, muscles, rep ranges,
  sets, supersets). Importing it on another phone adds the routine and creates any missing
  exercises (matched by name + equipment), without touching their history.

## Possibly
- Resting heart rate from raw HeartRate samples if Fitbit does not write
  RestingHeartRate (lowest sustained overnight value). Ask the user first.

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

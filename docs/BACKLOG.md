# Backlog — for the next version (do when the user asks for a new version)

## Weight units per machine
- Exercise editor: move "Starting weight" into the Progression card (starting weight,
  weight per + tap, mini plates together).
- kg / lb toggle on those fields, saved per exercise (machine labelled in lb): you type
  what the machine says (e.g. 20 lb), it is stored and shown converted to kg
  (9.07 kg). Consider showing the machine's lb value next to the kg value in the
  workout so the pin number is easy to find.
- Rep range in the exercise editor: remove the preset chips (3–5, 8–12, …); keep only the
  two type fields. Empty boxes show 4 / 8 as example placeholders.

## Rest notification countdown
- Lock-screen rest notification shows time left counting down ("1:39 left") instead of
  "Resting until 12:34:32". expo-notifications can't do a live countdown, so use a
  library with an Android countdown chronometer (e.g. notifee: showChronometer +
  chronometerDirection 'down' + timestamp = rest end), keeping Skip / +30 s.

## Workout ⋯ menu wording
- Live workout ⋯ menu: drop "exercise" from the labels → Edit, Swap, Notes, Reorder,
  Remove from workout.

## Workout log & sharing format
- Show supersets in the workout log (history detail) and in the shared summary, e.g. a
  "Superset A" label grouping the exercises.
- Shared text wrapped in a Discord code block (```), so it keeps its layout when pasted.
- Each exercise in the shared text on separate lines, like:
    Calf Press (Straight-Knee)
    Matrix - Pin Loaded - Versa
    Unilateral
  then the sets underneath.

## Machines overhaul: series per loading type
- Each machine series is Pin or Plate (e.g. Matrix Versa = Pin, Matrix Magnum Plate-loaded
  = Plate; a brand can have both). In the exercise editor, pick Pin/Plate first; the brand
  and series lists then only show series of that type (brands without such series hidden).
  "Other" adds a new series with the chosen type.
- Settings › Equipment › Machine: series grouped under Pin / Plate per brand, with a
  Pin/Plate toggle on each series.
- Migration: existing series have no type yet → infer from the exercises using them
  (their Pin/Plate choice); untyped series show in both lists until set.

## Possibly
- Resting heart rate from raw HeartRate samples if Fitbit does not write
  RestingHeartRate (lowest sustained overnight value). Ask the user first.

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

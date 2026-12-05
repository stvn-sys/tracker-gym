# Backlog — for the next version (do when the user asks for a new version)

## Diet preferences
- Settings › Nutrition (and setup questionnaire): diet preference — None, Vegetarian,
  Vegan, Pescatarian, plus optional avoid-flags (gluten-free, lactose-free, halal, no pork,
  nut allergy…).
- Scanned / searched foods: use Open Food Facts data (ingredients_analysis_tags like
  en:vegan / en:non-vegan / en:vegetarian, allergens_tags, labels_tags) to check against
  the preference. If it doesn't fit (or is "maybe"/unknown), ask "This product isn't vegan
  (contains milk). Add anyway?" before adding.
- Self-added foods (manual / recipes): ask once "Is this vegan?" (Yes / No) when the
  preference is set; store the answer on the food so favorites/recents don't ask again.
- Show a small badge (🌱 vegan / vegetarian, ⚠ not) on foods in search results.

## Rotator cuff muscles
- Add a "Rotator cuff" group (under Shoulders or its own group, upper body):
  Subscapularis (internal rotation), Infraspinatus / teres minor (external rotation),
  Supraspinatus (abduction, first part of side raises). Add them to the body map
  (back view for infraspinatus/teres minor/supraspinatus; subscapularis is hidden under
  the shoulder blade — show it as a small front-view area or list-only) and to volume.

## Duplicate in workout builder
- Workout builder ⋯ menu: "Duplicate as new variant" → copies the exercise into the
  library (name + " (copy)"), opens the editor so you can rename/change equipment, and on
  save puts the new variant in the workout (right after the original, same sets/reps,
  or replacing it — ask: "Add next to it" / "Replace").

## Exercise picker muscle filter
- "Add exercise" picker (workout builder + live workout): muscle filter chips like the
  library (by group: Chest, Back, Shoulders, …, then the specific muscles of that group),
  plus sort Name / Muscle / Equipment, combined with the existing equipment filter.

## Unilateral rest default
- Default rest for unilateral exercises = 1:00 (used when the exercise has no own rest
  time). Editable next to the normal default in Settings › Workout ("Unilateral rest");
  the exercise editor's "Default" chip shows the matching value.

## Split into two apps (big change — confirm details with the user first)
- Kinetic becomes training-only: remove the Nutrition tab, calorie/macro cards on Today,
  food reminders, adaptive targets, nutrition steps in the setup questionnaire.
- New separate nutrition app (own name, icon, package id, EAS project) with: food search
  + barcode scan (Open Food Facts), meals, favorites, saved meals/recipes, water tracker,
  macro targets (+ adaptive, which needs bodyweight), meal reminders, diet preferences.
- Data move: one-time export of food/water/recipes/goals from Kinetic → import in the new
  app (backup code/file), then remove it from Kinetic.
- Shared pieces (theme, UI components) copied; likely a monorepo or a second repo.
- Decided: Health (steps, sleep/score, recovery, vitals, measurements, photos, Health
  Connect sync, cardio) is removed from both apps. The Today tab is removed; Kinetic keeps
  Fitness (Routines / Log / Library) + Settings.
- Still open: bodyweight (nutrition's adaptive targets need it — keep a simple weight log
  in the nutrition app?); nutrition app name (suggested: Forkcast, Macrolog, Plately,
  Fuel, Bitewise); same repo or new GitHub repo.

## Possibly
- Resting heart rate from raw HeartRate samples if Fitbit does not write
  RestingHeartRate (lowest sustained overnight value). Ask the user first.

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

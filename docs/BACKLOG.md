# Backlog — for the next version (do when the user asks for a new version)

## UI restyle: retro / monochrome terminal look (from the user's launcher screenshot)
- New default look ("Retro"), keep the current one as an option in Settings › Look:
  - Palette: default pure black background (#000000) and white ink (#FFFFFF) for text,
    lines and icons; dimmer ink (lower opacity) for secondary text; no other accent
    colours (RIR colours, plate colours etc. become shades of the ink).
  - Both colours customizable in Settings › Look: pick background and ink colour
    (presets incl. black/white, olive/sage like the screenshot, plus a custom hex field);
    everything else is derived from those two.
  - Type: monospace body font (e.g. IBM Plex Mono / JetBrains Mono) and a pixel font for
    headings & labels in caps with letter spacing (e.g. Silkscreen / VT323, OFL fonts,
    bundled via expo-font).
  - Shapes: square corners, 2 px outline boxes instead of filled cards, dotted dividers
    between stats, inverted "tab" label for titles (filled ink block with dark text, like
    "Sun Dec 6"), small dot indicators.
  - Icons: pixel-style icons drawn on a grid (dumbbell, calendar, folder, gear, …).
  - Bottom navigation as text labels with an underline bar (like SETTINGS / APPS) instead
    of icon tabs.
- Apply to both apps: Kinetic and Fuel (same style, same colour settings per app).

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

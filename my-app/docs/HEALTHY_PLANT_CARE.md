# Healthy plant assessment and preventive care

How PlantAid treats a plant that looks healthy, from the photo to the reminders.
Everything below is what the code does today.

## Pipeline

```
Photo (Quick Capture / Diagnostic Scanner / upload)
  → image quality check            algorithms/imageQuality.js (existing)
  → plant identification           Plant.id, Gemini fallback (existing)
  → photo condition check          service/leafCheck.js (Gemini) → normalizeConditionCheck
  → health state                   service/plantProblems.js  (HEALTH_STATES)
  → reconcile with other evidence  reconcileHealthState (image quality, Plant.id/Gemini health block)
  → category selection             PlantProblemPanel ("Looks healthy · Walang problema" first)
  → Keep it healthy / problem tips service/preventiveCare.js  or  getProblemAdvice
  → automatic care tasks           service/careSchedule.js + careLogic.buildCareTasks (existing scheduler)
  → weather adjustments            algorithms/weatherScheduling.js (existing, unchanged)
  → notifications                  existing bell + Native Web Push (unchanged)
  → follow-up monitoring           weekly follow-up photo task; follow-up scan updates the SAME plant
```

## Health states

| State | Meaning | Shown as |
|---|---|---|
| `HEALTHY_APPEARANCE` | The AI answered every visible-condition field with "nothing wrong" and the photo was usable. | Looks healthy auto-selected, Keep It Healthy card. |
| `VISIBLE_SYMPTOMS` | One or more visible problems. | "Found in your photo" chips, matching tips. |
| `INCONCLUSIVE` | Partial answer, the AI said `assessable: false`, the image-quality check failed, or two checks disagree. | "We couldn't clearly assess…" message. Looks healthy is **not** selected. |
| `NOT_ASSESSED` | No check, failed check, empty or malformed answer, or an old saved result with no state. | "The photo check did not finish…" message. Never healthy. |

Rules:
- "Healthy" is only concluded from positive evidence. A missing field, an empty reply, a timeout or a parse error can never become healthy.
- A healthy result is downgraded to inconclusive when the image quality check *failed* or the other health check lists conditions / says not healthy. It is never upgraded.
- The state describes **what is visible in this photo**. It does not rule out hidden disease, root problems, nutrient problems or infections, and the UI says so.

## What is stored

- Scan record: the condition result now includes `assessmentState` (existing field set, backward compatible).
- `userPlants/{id}.latestHealth` = `{ state, scanId, problemIds, at }`. One field on the existing document, overwritten by each assessed scan. A scan that is `NOT_ASSESSED` never replaces the last real result. Older plants without it are shown with no health claim at all.
- `userPlants/{id}.followUpPhotoScheduled` flag, so the reminder is created once.
- History stays in the scan records; nothing is deleted when the current view changes.

## Four different things the screen keeps apart

1. **Visible assessment** (AI, this photo): the green / amber / grey banner.
2. **User-reported symptom**: the category the user picks. It changes the view only; it never overwrites the assessment.
3. **Common problems**: "things to watch for" from the plant's care guide. They are not findings, and never create tasks or alerts by themselves.
4. **Baseline care vs weather**: the six recommendations use the plant's care guide. The "Today" line under watering only repeats a weather adjustment the scheduler *already applied* to that plant's pending watering task (last 24 h). Baseline intervals are never changed by weather.

## Keep It Healthy (six items)

Built by `buildPreventiveCare` from the plant's care guide, so every screen shows the same text:

1. Watering: `wateringFrequency`, or "check the soil" when no interval is saved.
2. Light and placement: `sunlight`.
3. Fertilizing: `fertilizerFrequency`, with the label limit.
4. Pest and disease check: `pests` / `diseases`, worded as a check, not a diagnosis. Interval (14 days) matches the real pest-check task.
5. Routine care: `pruning` if saved, otherwise only safe generic steps (no automatic pruning, repotting or rotating).
6. Follow-up photo: weekly, matching the real task.

A value the care guide does not have is not invented. The item says so and no task claim is made. Plants outside the directory use their persisted or generated care guide (existing `careGuideAI`); if none exists the card says the advice is general until the plant is confirmed.

## Tasks, duplicates and completion

- Opening a screen, switching categories, refreshing or reopening the plant writes nothing. Tasks are only created by existing events: adding the plant (`createCareSchedule`), the Today-page `ensureCareSchedules`, and a follow-up scan.
- Weekly **follow-up photo** task: created with a new plant's schedule when it has no problem and has real care tasks. For plants that already existed, `ensureFollowUpPhotoTasks` adds it once. It skips plants that already have/had one, are flagged, have no care tasks, or have a problem (they already have a "Re-scan" task).
- A follow-up scan that finds a problem calls `scheduleProblemFollowUp`: Treat + Re-scan tasks, only when none are pending for that plant.
- Completing a recurring task still goes through `markReminderDone`, which schedules the next occurrence. Nothing is auto-completed; the user confirms care.
- Informational advice (sunlight, maintenance) does not create tasks.

## Follow-up scans

A scan opened with `?plant=<id>` updates that plant (`autoSave.saveScanToCollection`, status `followup`): new photo, `lastScanId`, `latestHealth`. It never creates a second plant. If the new scan shows problems, treatment tasks are added (above); if it later looks healthy again, the preventive view returns. Old scans are kept.

**Limitation:** Quick Capture (the camera sheet) is not linked to an existing plant and saves each scan as its own plant (existing behaviour, unchanged).

## Weather and notifications

Unchanged and reused: the weather-adaptive scheduler decides rain postponement, heat inspections, and placement (indoor / sheltered plants ignore rain). Reminders (including the new follow-up photo reminder) are ordinary `reminders` documents, so they reach the bell and Native Web Push through the existing server dispatch, preferences, sounds and deduplication.

## Tests

- `tests/healthyCare.test.js`: states (empty / malformed / partial / unclear are never healthy), reconciliation, six-item builder per plant, no invented values, weather note rules, follow-up photo task rules, idempotent backfill, follow-up problem tasks.
- `e2e/healthy-care.spec.js` + `e2e/harness/healthy.jsx`: the real panel in Chromium, Firefox and WebKit: category order, auto-selection, mutual exclusion, inconclusive / not assessed, unknown plant, saved assessment, light and dark, 320 to 1366 px, landscape.

## Not verified

- Accuracy of Gemini / Plant.id on real photos (tests use fixed inputs).
- Native Web Push delivery to a real device.
- A live-forecast weather line inside the panel (it only shows applied scheduler decisions).
- Firestore rules were not changed; `latestHealth` and `followUpPhotoScheduled` are written to `userPlants`, which the rules already allow for the owner.

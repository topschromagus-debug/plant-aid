# PlantAid algorithms

This document describes the algorithms that were **written for PlantAid**, where they live, how they are tested, and what they cannot do. Anything that comes from an outside service is listed separately at the end and is **not** a PlantAid algorithm.

All thresholds below are **provisional engineering defaults**. They were chosen by reasoning and tested only on synthetic images (see "Evaluation"). They have not been tuned or validated on a dataset of real plant photos, and they should be adjusted after real-world testing.

All algorithms are pure ES modules in `src/algorithms/` (no DOM, no network), so they run in the browser, in a Web Worker, in Node tests and in the scheduled server function.

| # | Algorithm | File | Tests |
|---|-----------|------|-------|
| 1 | Plant localization + framing guidance | `plantLocalizer.js`, `framing.js`, `scanProfiles.js`, `src/scan/frameAnalyzer.js` | `cvAlgorithms.test.js`, `frameAnalyzer.test.js` |
| 2 | Image-quality assessment | `imageQuality.js` | `cvAlgorithms.test.js` |
| 3 | Leaf discoloration measurement | `discoloration.js` | `cvAlgorithms.test.js` |
| 4 | Structured-findings validation (box + growth) | `healthAssessment.js` | `healthAssessment.test.js` |
| 5 | Weather-adaptive scheduling rules | `weatherScheduling.js` | `weatherScheduling.test.js`, `tick.test.js` |
| 6 | Evidence-based growth stage | `growthAssessment.js` | `growthProgressNotify.test.js` |
| 7 | Scan comparison / progress | `progressCompare.js` | `growthProgressNotify.test.js` |
| (+) | Notification policy | `notificationPolicy.js` | `growthProgressNotify.test.js`, `tick.test.js` |

---

## 1. Plant localization and framing guidance

**Purpose.** Tell the user, while the camera is open, whether the plant is the right size, centred and fully in view, and give one clear instruction.

**Inputs.** A camera frame downscaled to about 256 px (RGBA), the real frame size, the selected profile (Automatic, Small, Medium, Tall, Wide, Trailing, Large, Leaf close-up) and purpose (identify, health, close-up, follow-up).

**Steps.**
1. `locatePlant` downsizes to 128 px and classifies each pixel in HSV. Green foliage is accepted directly. Yellow/brown pixels count only when they touch green (so soil and pots are not mistaken for dying leaves). Morphological open/close removes noise; 4-connected components give candidate regions; the largest plausible one becomes the subject.
2. If there is almost no green (e.g. a purple or white plant), a saliency fallback compares the centre with the colour of the frame border.
3. `evaluateFraming` computes the occupancy

   `F = max(Wp / Wg, Hp / Hg) × 100`

   where `Wp, Hp` are the width and height of the plant bounding box and `Wg, Hg` the width and height of the guide rectangle (both in pixels of the frame).
4. The state is chosen in this order: no subject, unreliable, cropped (plant touches the frame edge or leaves the guide), too small (`F < minF`), too large (`F > maxF`), off-centre, otherwise OK. `minF/maxF` default to **55 / 85** (provisional). They depend on the profile (leaf close-up 60/95, large plant 40/90) and a 3-point hysteresis stops flicker at the boundary.
5. `FeedbackStabilizer` only changes the shown message after 3 consecutive frames and only shows "Ready to scan." after 5 consecutive good frames (and leaves it after 3 bad ones). No API call is made per frame.

**Outputs.** `{ state, F, minF, maxF, aligned, guide, feedback }` with the exact messages: "Move closer to the plant.", "Move farther away.", "Center your plant.", "Keep the entire plant visible.", "Adjust your camera position.", "No plant detected.", "Improve lighting.", "Image is blurry.", "Hold your camera steady.", "Ready to scan."

**Limitations.**
- It detects *green/vegetation-coloured, textured blobs*, not "plants" in a semantic sense. A green cushion, a green wall or a person in a green shirt can be accepted. **Plant.id's `is_plant` result remains the authority on whether the photo is a plant.**
- Several plants in one frame are merged or the largest is chosen (`competingSubjects` is reported).
- No ML model is bundled. A trained detector (e.g. a small TFLite/ONNX model) would be more robust and is the recommended next step if real-world testing shows failures.
- The guide for "Automatic" follows the detected shape, so it is a hint, not a constraint.
- The device-tilt hint for angle guides uses the phone orientation sensor only when the browser provides it; PlantAid never claims it knows the camera angle to the plant.

### Camera viewport, guide and coordinate systems (`viewport.js`)

The camera viewport (the video, filling the screen) and the scanning guide (an overlay) are separate. Five coordinate systems are used and converted explicitly:

1. VIDEO: intrinsic camera pixels. 2. STAGE: the on-screen box. 3. VISIBLE: the part of the video actually shown (the whole frame when letterboxed, a centred crop when filled). 4. ANALYSIS: a copy of VISIBLE at most 256 px long. 5. OVERLAY: 0..1 fractions of VISIBLE where the guide and the plant box live.

The video element is positioned explicitly (no `object-fit`), so the mapping is exact. Analysis, guide and the captured photo all use VISIBLE, so validation never compares the guide with pixels the user cannot see, and the saved photo matches the preview. Views: Automatic (fill when at most 40 % of the frame would be cropped, otherwise fit), Fit to screen (whole frame, letterboxed), Fill screen (cropped, no black bars). Mirrored previews flip the overlay boxes. Changing plant shape, view mode or window size never restarts the stream.

Each profile defines `aspect`, optional `aspectLandscape`, `fillViewport`, `scale`, min/max side limits (30 %..96 % of the visible area), `framing.minF/maxF`, `alignFactor` (multiplies the purpose tolerance), `requireWhole` and a positioning text, all in `scanProfiles.js`. These values are provisional and have not been calibrated on real plant photos.

### Capture gating (Quick Capture and Diagnostic Scanner)

A running camera does not mean a valid plant. The shutter is enabled only when every live check passes (`captureGate` in `src/scan/scanUi.js`: plant found, framing inside the profile range, centred, sufficient light and sharpness, steady). Otherwise it is dimmed and tapping it explains why ("Not ready yet: Move closer to the plant."). It is also disabled while an analysis is running. A subject found only by colour contrast (not vegetation-coloured) is reported as "No plant detected", never as ready. This is still a colour heuristic: a green object that is not a plant can pass the live check, and a plant that is purple or white cannot, so Plant.id's `is_plant` result after capture remains the authority, and Upload is always available. The captured photo is re-validated by the pipeline (`runScanPipeline`, `mode: 'capture'`) before any API call.

## 2. Image-quality assessment

**Purpose.** Decide whether a photo is good enough to analyse, before spending any Plant.id/Gemini request. The same function is used for the live preview, for captured photos and for uploaded files.

**Parameters** (each returns `passed | warning | failed | unable`): sharpness, brightness, over-exposure, under-exposure, resolution, subject visibility, framing, alignment, stability (live only), obstruction (always `unable`: it cannot be measured reliably, so it is never claimed).

| Parameter | Method | warn / fail (provisional) |
|-----------|--------|---------------------------|
| Sharpness | variance of the Laplacian of the grey image at ≤320 px, measured on the subject region when known | < 40 / < 15 |
| Brightness | mean luma | warn < 60 or > 205, fail < 40 or > 225 |
| Highlights | share of pixels ≥ 250 | > 10 % / > 30 % |
| Shadows | share of pixels ≤ 5 | > 20 % / > 45 % |
| Resolution | shortest image side | < 480 / < 320 px |
| Subject detail | shortest side of the plant in original pixels | < 160 / < 64 px |
| Stability (live) | mean absolute difference of 32×32 frame thumbnails | > 6 / > 14 |

**Result.** `{ algorithmVersion, status, analysisAllowed, parameters, failures[], warnings[], instructions[], measurements }`. A *failed or unable critical* parameter (sharpness, brightness, exposure, resolution, subject visibility) sets `analysisAllowed = false`. The photo is then rejected with plain-language reasons and nothing is sent to an AI service. Uploads treat framing/alignment problems as warnings (a tiny subject, `F < 0.6 × minF`, still fails).

**Limitations.** Laplacian variance depends on scene texture: a plain, smooth leaf can look "blurry", and a heavily textured background can make a blurry photo look "sharp". Using the subject region reduces this but does not remove it. Thresholds should be tuned per device class with real photos. The result is stored with the scan (`imageQuality`, without pixels).

## 3. Leaf discoloration measurement

**Purpose.** Report the share of visible leaf area that is discolored, as a *measurement* for tracking over time.

**Formula.** `D = (Ad / Al) × 100`, where `Al` is the area of leaf pixels (healthy green + yellow + brown + dark) and `Ad` the discolored area (yellow, brown, dark spots), counted at ≤384 px and rounded to one decimal.

**Steps.** HSV classification into healthy / yellow / brown / dark; the plant region is used as ROI when known; brown masses that are large compared with the green (probably soil or a pot) or do not touch foliage are excluded; dark pixels count only when enclosed by foliage (so shadows and pot edges are not counted); connected discolored regions with bounding boxes are returned for the overlay and for cross-checking the AI.

**Returns `null` (not a number) when unreliable:** too little leaf, no green "anchor" (< 5 % of the leaf area is healthy green), bad exposure, or image-quality status `failed`. The UI then says "Not measured" and gives the reason.

**What it is not.** It is **not** a health score, **not** a disease diagnosis and **not** disease severity, and the UI says so. Naturally yellow, red, purple or variegated plants, autumn colour, flowers on a leaf and strong white balance shifts will all read as "discolored". Lighting, angle and distance change the result.

## 4. Validation of structured AI findings

Gemini (external) is asked for located issues and a growth observation. PlantAid's own part is the **validation layer** that nothing passes without:
- Boxes must be normalised fractions 0–1 (`x, y, w, h`). Percent or pixel values, negatives, `NaN`, boxes thinner than 3 % of the image or covering more than 90 % of it are **rejected, never guessed**. The issue is still listed, marked "location not marked", and no box is drawn.
- Issue names are required; severity ∈ mild/moderate/severe else `null`; at most 6 issues; duplicate boxes with the same name and IoU ≥ 0.7 are merged; `imageIndex` must refer to an attached photo.
- The growth observation must name a known stage with a confidence; flowers/fruit count only when explicitly `true`.
- `crossCheckWithMeasurement` marks each issue `corroborated` true/false when a *reliable* colour measurement exists, otherwise `null`.

## 5. Weather-adaptive scheduling

**Purpose.** Adjust automatic watering tasks to the weather, and explain every change.

Version `WEATHER_RULES_VERSION`; parameters in `WEATHER_RULES`: meaningful rain ≥ 2 mm/day or (probability ≥ 70 % and a rain weather code); observed rain ≥ 1 mm in the last hour or a rain code now; at most 2 postponements before a soil inspection is forced; heat ≥ 35 °C; wind ≥ 10 m/s (alert) and ≥ 17 m/s (severe); weather older than 120 minutes is never acted on.

**Rules** (first match wins, per watering task due today):

| Rule | Condition | Effect |
|------|-----------|--------|
| `SOIL_DRY_KEEP` | soil checked dry in the last 12 h | keep (soil beats the forecast) |
| `SOIL_MOIST_DEFER` | soil checked moist in the last 24 h | postpone one day |
| `INDOOR_KEEP` / `SHELTERED_KEEP` | plant indoors or under a roof | keep |
| `PLACEMENT_UNKNOWN_KEEP` | placement not set | keep; the app asks the user where the plant lives |
| `RAIN_FORECAST_POSTPONE` | meaningful rain forecast today, outdoor + exposed | move to tomorrow, notify |
| `RAIN_UNEXPECTED_POSTPONE` | rain observed now, but the earlier forecast said no | move to tomorrow, notify |
| `RAIN_CAP_INSPECT` | already postponed twice | stop postponing; create a "check the soil" task |
| `HEAT_INSPECT` | ≥ 35 °C, outdoor | add a heat-check task |
| `WIND_PROTECT` / `SEVERE_ALERT` | strong wind / severe weather, outdoor plants | alert only |

Postponement is a *reassessment*, not a promise that the plant was watered: the message says "Check the soil before watering again." Weather unavailable or stale ⇒ no schedule change at all (disclosed in the result).

**Idempotency.** Each decision has a `dedupeKey` (`taskId:ruleId:dayKey`, day in the user's time zone). The adjustment record is created once (deterministic id, create-only); the task is updated only if it is still pending and still at the date the decision was based on; the notification id is deterministic. Running the client check, the scheduled server run, two tabs or two runs in a row cannot move or announce the same task twice. Every adjustment is stored in `scheduleAdjustments` with the previous/new date, the reason, the rule id, the weather values and the time the weather was really fetched.

**Limitations.** Whether a plant is indoors/outdoors/sheltered cannot be inferred from a photo or weather; it is a user setting. Soil moisture is known only if the user records it. Rain observed by a city-level weather station is a proxy for the plant's exact spot.

## 6. Evidence-based growth stage

**Purpose.** Update the growth stage from what a photo *shows*, never from elapsed time.

PlantAid keeps its four display stages (Early Growth, Vegetative Growth, Flowering, Mature) and stores the finer *observed* stage (seedling, vegetative, established, budding, flowering, fruiting, dormant). Budding/flowering require visible flowers/buds and fruiting requires visible fruit.

**Rules** (`GROWTH_THRESHOLDS`, provisional): the observation needs visible evidence and confidence ≥ 0.6; the image-quality status must not be failed/unable. The first photo of a plant sets the baseline at confidence ≥ 0.75. After that, a forward change needs ≥ 0.9 in one photo, or ≥ 0.75 confirmed by the previous photo; a change to an earlier stage needs ≥ 0.85 twice in a row; Flowering ↔ Mature is allowed in both directions. Otherwise the last confirmed stage is kept, the reason is stored and a follow-up is suggested (3 days after a bad photo, 7 days for a pending change, 14 days when uncertain, 30 days routinely).

**Removed.** The earlier rule that advanced the stage after N days, after completed tasks or from journal words was deleted (a regression test checks that it no longer exists).

**Limitations.** The stage observation comes from Gemini, so it can be wrong; the two-photo confirmation and the confidence thresholds limit, but do not eliminate, that. Houseplants that never flower stay "Early/Vegetative/Mature" by observation only.

## 7. Scan comparison and progress charts

`Change = Current − Previous` (in discoloration percentage points) is reported **only for comparable scans**: framing occupancy within 20 points, resolution ratio ≥ 0.4, brightness difference ≤ 35, both purposes either close-up or whole plant, ≥ 6 hours apart, both with a reliable measurement. Changes within ±3 points are "about the same". Non-comparable pairs are shown as "not compared" with the reason. Photos with no reliable measurement are counted, not plotted as zero. With no data the chart shows an empty state.

---

## Evaluation

`node scripts/eval-synthetic.mjs` (reproducible, seeded). **These are synthetic scenes with known ground truth. They show the algorithms behave as designed on controlled images. They are *not* accuracy figures for real plant photos, and no real-photo dataset has been evaluated.**

| Test (synthetic) | Result |
|------------------|--------|
| Localizer, 60 random plant ellipses on textured backgrounds | mean IoU 0.971, 100 % ≥ 0.5, 0 missed |
| Quality, 30 scenes: sharp not rejected / blurred, dark, over-exposed rejected | 30/30, 30/30, 30/30, 30/30 |
| Discoloration, known yellow area 0–37 % of the leaf | mean absolute error 0.40 percentage points |

Real-world accuracy (different plants, lighting, phones, backgrounds, motion blur, glare) is **unknown** and must be measured with a labelled photo set before any accuracy claim is made. Physical-device testing of the live camera has **not** been performed (see `docs/DEPLOYMENT.md`).

## Outside capabilities (not PlantAid algorithms)

- **Plant.id**: species identification, `is_plant`, its own health probabilities. Used through `/api/plantid`.
- **Gemini**: care guides, leaf/stem condition description, located issues, growth-stage observation, tips. Used through `/api/gemini`. Output is validated by section 4 before use and is labelled as an AI suggestion in the UI.
- **OpenWeatherMap**: weather data, through `/api/weather`.
- **Native Web Push (`web-push` + VAPID)**: push delivery through the browser's own push service. The push service accepting a message is not proof that a phone displayed it.

## Scanner architecture: static guide + post-capture validation

**Why live detection was removed.** The live camera used a colour-based plant localiser to measure
"framing occupancy" every frame and to gate the shutter. In gardens the grass, trees and plant merge
into one green blob, so the measured box was frame-sized at any distance and the scanner said
"Move farther away" even for a distant plant. A colour heuristic cannot reliably separate a target
plant from similar greenery, and an ordinary camera cannot know the physical distance. Making the
shutter depend on that unreliable signal also stopped users from taking photos at all. Detection,
tracking, per-frame analysis, the worker, distance wording and capture gating are therefore gone from
the live camera. (`frameAnalyzer`, `scanWorker`, the feedback stabiliser and the capture gate were deleted.)

**What the live camera does now** (`src/scan/LiveScanner.jsx`, used by Quick Capture and the Diagnostic Scanner)
1. Opens the camera (shared `camera.js`, specific permission/no-camera/in-use errors, upload fallback).
2. Draws a STATIC guide (`guideRect(profile, visibleWidth, visibleHeight)` from `scanProfiles.js`). It changes only
   when the plant shape, orientation or visible area changes. It never follows or resizes around a plant.
3. Shows the profile's RECOMMENDED distance and a short checklist. These are predefined guidelines, not measurements.
   They are provisional usability values and have not been validated on devices.
4. Enables the shutter whenever the camera has delivered a frame (`canCapture`): not while initialising, capturing,
   analysing (no duplicate submissions) or when a multi-photo set is full. Plant detection never gates it.
5. Captures exactly the visible region at native resolution (WYSIWYG) and releases the camera.

**Predefined profiles** (`SCAN_PROFILES`, one place): guide geometry, recommended distance (cm), checklist,
lighting, visible parts and post-capture advisory thresholds for Automatic, Small, Medium, Tall, Wide/bushy,
Trailing/climbing, Large (multi-photo) and Leaf close-up.

| Profile | Recommended distance (provisional) |
|---|---|
| Automatic | depends on plant size |
| Small | 20-40 cm |
| Medium | 30-60 cm |
| Tall / Wide | 50-100 cm |
| Trailing | 30-80 cm |
| Large | 80-200 cm |
| Leaf close-up | 10-25 cm |

**Post-capture validation** (`stillAnalysis.js` + `imageQuality.js`, algorithm `iq-2.0.0`): the same rules for
captured and uploaded images, run BEFORE any Plant.id or Gemini call. Results are `passed`, `warning`, `failed`
or `unable` per parameter, with the measured value, the threshold and a plain-language correction.
- Can BLOCK (measured from the pixels, not guessed): undecodable image, image too small, extreme blur
  (Laplacian variance, measured on the plant region only when the localiser is reasonably confident), severe
  under/over-exposure.
- Can only WARN: plant looks small, plant not centred, no single plant found automatically, little plant detail.
  The plant box comes from a colour heuristic, so these are advice ("retake closer") and never a reason to refuse a photo.
  Plant.id's `is_plant` result decides whether the subject is a plant.
- `unable` is never treated as a pass or a fail.
- Feedback wording is for still images ("Upload a closer photo"), never live camera commands.

**Retained after capture:** the localiser (`plantLocalizer.js`), HSV discoloration coverage (only when the leaf
segmentation is reliable), Plant.id identification, Gemini assessment, affected-area boxes, auto-save to My
Collection, care tasks and weather scheduling. These are independent of the live camera.

**Independent vs external.** PlantAid algorithms: guide geometry, image-quality metrics, discoloration coverage,
care scheduling. External AI: Plant.id (species), Gemini (visible symptoms and possible causes).

**Known limitations.** Quality thresholds are provisional and uncalibrated on real photos. The recommended distances
have not been tested with physical devices. A distant photo that passes validation may still fail identification
or yield an inconclusive health assessment; the app then suggests a closer or leaf close-up scan.


## Weather-adaptive care engine (wx-rules-2.0.0)

Pure, deterministic rules in `src/algorithms/weatherScheduling.js`; Gemini is never involved. Every decision carries
a rule id, the weather evidence it used and the algorithm version. The same module runs in the browser and in the
scheduled server run (`api/_lib/tick.js`).

| Rule | Fires when | Action |
|---|---|---|
| RAIN_FORECAST_POSTPONE / RAIN_UNEXPECTED_POSTPONE | meaningful rain today (or rain now that was not forecast) and the plant is outdoor, not sheltered | move the watering task to tomorrow, keep the original date, record why |
| RAIN_CAP_INSPECT | already postponed twice, or too long since watering | stop postponing, ask for a soil check |
| SOIL_DRY_KEEP / SOIL_MOIST_DEFER | a fresh soil observation | dry: keep the task whatever the forecast; moist: defer a day |
| INDOOR_KEEP / SHELTERED_KEEP / PLACEMENT_UNKNOWN_KEEP | rain, but rain does not reach the soil (or unknown placement) | change nothing |
| HEAT_INSPECT / HEAT_EXTREME | temperature or day maximum ≥ 35 °C / 38 °C | heat-stress + soil check task and one alert (drought-tolerant plants get different wording) |
| HOT_DRY_INSPECT | max ≥ 33 °C, humidity ≤ 45 %, no rain expected (and no heat rule) | moisture check task + alert |
| SUN_SENSITIVE | clear, ≥ 32 °C, shade-loving outdoor plant | move-to-shade advice (no task) |
| LOW_HUMIDITY_CHECK | humidity ≤ 30 % now AND day average ≤ 40 %, shade/indirect-light plant | leaf + soil check |
| HIGH_HUMIDITY_CHECK | humidity ≥ 85 % now AND day average ≥ 80 % | leaf/airflow inspection; never a diagnosis |
| LOW_TEMP_PROTECT | temperature or minimum ≤ 12 °C | cold check for outdoor plants |
| HEAVY_RAIN_DRAINAGE | ≥ 20 mm/day or ≥ 7.5 mm/h, rain-exposed plants | drainage check + warning |
| WIND_PROTECT / SEVERE_ALERT | wind ≥ 10 / 17 m/s, storm codes, ≥ 30 mm/day | advice / urgent alert (safety first; replaces the lesser alerts) |

**Conflicts.** Severe weather overrides everything else. All other rules produce *inspections* ("check the soil first,
water only if dry"); none says "water now", so heat and rain advice cannot contradict each other. A postponed
watering task that becomes due after the rain has passed is announced as "Watering schedule reassessment".

**Evidence, not guesses.** A rule runs only when its inputs are present; an unknown humidity/temperature never fires a rule.
Provider data older than 120 min is ignored. Weather-created tasks (`source: 'WEATHER'`) appear in the normal task lists, are
announced by their alert (not a second "due" push), and are never auto-completed.

**Thresholds are provisional** (`WEATHER_RULES`): general defaults, not validated per-species requirements. PlantAid has no
species temperature/humidity ranges, so plant-specific behaviour uses only placement, rain exposure, light need and watering
frequency (≥ 7 days ≈ drought tolerant, a proxy). Not implemented: extended dry/overcast tracking, UV index, official government alerts.

**Notifications.** Priorities: info (daily summary), advisory, warning, urgent. Several affected plants share one alert; the
daily summary (opt-in, from the user's local 07:00) is built from the same decisions and is silent on calm days.

**Check frequency.** Users choose 5 / 20 / 30 / 60 minutes (`weatherCheckMinutes`). The server skips a user until their interval
has passed, so a 60-minute choice also saves weather calls and Firestore reads. The scheduler is the floor: the default GitHub
Actions workflow calls the tick every 30 minutes, so 5 and 20 minutes only take effect after the scheduler is made faster
(for example a free cron-job.org job calling `/api/cron/tick` every 5 minutes with the `Authorization: Bearer CRON_SECRET`
header, or `*/5` in the workflow) and `PLANTAID_SCHEDULER_MINUTES` is set so Settings tells the truth.

## Plant lifecycle: stop caring, restore, delete permanently

A garden plant is `ACTIVE` or `ARCHIVED` (`src/algorithms/plantLifecycle.js`). Records saved before this feature have no
status and count as active, so no migration is needed. Archiving writes `status: 'ARCHIVED'`, `archived: true` and a real
`archivedAt`; it is the user's decision to stop managing a plant, not a health state (`healthStatus` is separate).

- **Stop caring** (browser, one batched write): the plant and its open tasks change together. Open tasks get
  `status: 'CANCELLED'` (never `COMPLETED`), completed history, journals, photos and scans are untouched.
- **Every place that makes or announces tasks checks the plant first:** `createCareSchedule`, `createFollowUpTask`,
  `ensureCareSchedules`, next-occurrence on completion, the client weather adaptation, the server `createTaskOnce`
  (the plant is read inside the same transaction as the create), the weather rule engine (`decideWeatherActions` drops inactive
  plants), `getPlants`, due/overdue notifications, and queued pushes (`retryPending` cancels a push whose plant is inactive).
  Firestore rules also refuse a NEW reminder for an archived plant, so a stale tab cannot recreate one.
- **Restore** (transaction, so two tabs cannot both restore): `planRestore` builds ONE current schedule from the care guide and
  the plant's own history. It never revives cancelled or overdue tasks, creates nothing if open system tasks already exist, and adds a
  "check the soil and take a new photo" task when the plant was archived for 14+ days.
- **Delete permanently** (`POST /api/plant`, Admin SDK): ownership comes from the verified ID token. The plant is marked
  `deletionState: 'DELETING'` (inactive everywhere), its own records are deleted in batches scoped to the caller's uid, and the plant
  document goes last. Success is reported only when every step finished; otherwise the plant stays in Archived as "Deleting" and
  can be retried. Shared catalog data, other plants, notification settings and push subscriptions are never touched.
- Notifications already delivered to a device cannot be recalled; only future ones are stopped.

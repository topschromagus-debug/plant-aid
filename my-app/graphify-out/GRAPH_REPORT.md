# Graph Report - my-app  (2026-12-14)

## Corpus Check
- 369 files · ~212,051 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1865 nodes · 5146 edges · 69 communities (68 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 59 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fea5d763`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- _lib/tick.js
- phoneNotify.js
- react-icons
- GrowthJourneyService.js
- package.json
- LiveScanner.jsx
- youtube.test.js
- TaskManagement.jsx
- pushClient.js
- package.json
- fillImages.mjs
- careLogic.js
- geminiIdentifyFallback.js
- push.js
- weatherEnv.test.js
- HistoryLogs.jsx
- weatherScheduling.js
- DashboardServices.js
- react
- evaluateFraming
- useScanSession.js
- VideoRecommendations.jsx
- GardenService.js
- UpcomingService.js
- cvAlgorithms.test.js
- imageQuality.js
- GardenDashboard.jsx
- PlantAid – System Revisions (para sa Dec 16)
- locatePlant
- PlantIdResultPanle.jsx
- offlineStore.js
- PlantAnalysis.js
- remoteThenLocal
- useAuth
- DiagnosticScan.jsx
- ScanProgress.jsx
- build-ph-locations.cjs
- TopBar.jsx
- scan-scan-1280-non-image-file-is-rejected-without-saving-chromium/error-context.md
- scan-scan-1280-provider-fa-dc135-dly-error-and-saves-nothing-chromium/error-context.md
- CareRemindersView.jsx
- plantProblems.js
- notificationService.js
- VerifyEmailModal.jsx
- JournalEntryService.js
- cron/tick.js
- devDependencies
- firebase.js
- autoSave.js
- Profile.jsx
- Diagnostic.js
- CameraSheet.jsx
- responsive-audit.mjs
- DailyCare.jsx
- PlantDetailService.js
- healthAssessment.js
- preventiveCare.js
- functions
- vite.config.js
- scanToGarden.test.js
- PlantAid algorithms
- src/components/index.js
- Deployment, setup and verification status
- JournalLogBook.jsx
- Setting.js
- scripts
- TipSlider.jsx
- React + Vite

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 147 edges
2. `react` - 102 edges
3. `useAuth()` - 59 edges
4. `firebase` - 37 edges
5. `remoteThenLocal()` - 35 edges
6. `db` - 34 edges
7. `react-router-dom` - 33 edges
8. `createDocOnlineFirst()` - 27 edges
9. `getActiveUserId()` - 27 edges
10. `updateDocOnlineFirst()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  REVISIONS_DEC16.md → src/service/careSchedule.js
- `Keep It Healthy (six items)` --references--> `buildPreventiveCare()`  [INFERRED]
  docs/HEALTHY_PLANT_CARE.md → src/service/preventiveCare.js
- `Scanner architecture: static guide + post-capture validation` --references--> `canCapture()`  [INFERRED]
  docs/ALGORITHMS.md → src/scan/scanUi.js
- `Capture gating (Quick Capture and Diagnostic Scanner)` --references--> `runScanPipeline()`  [INFERRED]
  docs/ALGORITHMS.md → src/pages/DiagnosticScan/services/Diagnostic.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  REVISIONS_DEC16.md → src/pages/DashboardToday/services/DashboardServices.js

## Import Cycles
- 2-file cycle: `src/pages/JournalLogBook/components/EntryModal.jsx -> src/pages/JournalLogBook/components/index.js -> src/pages/JournalLogBook/components/EntryModal.jsx`
- 2-file cycle: `src/pages/Setting/components/HelpModal.jsx -> src/pages/Setting/components/index.js -> src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `src/pages/Setting/components/DeveloperModal.jsx -> src/pages/Setting/components/index.js -> src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `src/pages/TipSlider/components/AllTipsGrid.jsx -> src/pages/TipSlider/components/index.js -> src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `src/pages/GrowthJourney/components/GrowthTimeline.jsx -> src/pages/GrowthJourney/components/index.js -> src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 3-file cycle: `src/components/CameraSheet.jsx -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`
- 4-file cycle: `src/components/CameraSheet.jsx -> src/pages/DiagnosticScan/components/index.js -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`
- 4-file cycle: `src/components/QuickResult.jsx -> src/pages/DiagnosticScan/components/index.js -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/QuickResult.jsx`

## Communities (69 total, 1 thin omitted)

### Community 0 - "_lib/tick.js"
Cohesion: 0.10
Nodes (29): dispatchPush(), emit(), localHour(), MAX_PUSH_ATTEMPTS, reduceForecastList(), retryPending(), WEATHER_FRESH_MS, weatherForCell() (+21 more)

### Community 1 - "phoneNotify.js"
Cohesion: 0.26
Nodes (13): serverPushActive(), askPhoneNotifications(), dueRemindersToNotify(), KEY(), loadIds(), notifyDueReminders(), phoneNotifyPermission(), phoneNotifySupported() (+5 more)

### Community 2 - "react-icons"
Cohesion: 0.11
Nodes (8): react-icons, NotificationsDropdown(), PlantThumb(), PlantRow(), careLevel(), sunlightLabel(), CareBadge(), SunBadge()

### Community 3 - "GrowthJourneyService.js"
Cohesion: 0.09
Nodes (32): DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), HealthBadge(), PlantHeroCard(), PlantSelectorCard(), StageDot() (+24 more)

### Community 4 - "package.json"
Cohesion: 0.15
Nodes (12): @fontsource/manrope@^5.2.8, @mui/icons-material@^9.0.1, @vercel/functions@^4.0.0, @types/react-dom@^19.2.3, name, private, type, version (+4 more)

### Community 5 - "LiveScanner.jsx"
Cohesion: 0.09
Nodes (43): ANGLE_GUIDES, devicePitchGuidance(), GUIDE_LIMITS, LARGE_PLANT_STEPS, PROFILE_ORDER, PURPOSE_ORDER, recommendedDistanceLabel(), SCAN_CONFIG_VERSION (+35 more)

### Community 6 - "youtube.test.js"
Cohesion: 0.07
Nodes (57): handler(), AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight (+49 more)

### Community 7 - "TaskManagement.jsx"
Cohesion: 0.14
Nodes (25): getPageItems(), Pagination(), ActivePrescriptions(), MobileNav(), StatBar(), TaskItem(), TaskModal(), Toast() (+17 more)

### Community 8 - "pushClient.js"
Cohesion: 0.06
Nodes (69): KIND_PREF, AuthProvider(), clearError(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle() (+61 more)

### Community 9 - "package.json"
Cohesion: 0.10
Nodes (20): dependencies, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, firebase-admin@^14.6.0, @fontsource/plus-jakarta-sans@^5.2.8, material-symbols@^0.44.11, @mui/material@^9.0.1 (+12 more)

### Community 10 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 11 - "careLogic.js"
Cohesion: 0.15
Nodes (29): addDays(), atCareHour(), buildCareTasks(), CARE_HOUR, firstCareTime(), isRainToday(), isReminderDone(), nextOccurrenceDate() (+21 more)

### Community 12 - "geminiIdentifyFallback.js"
Cohesion: 0.35
Nodes (10): assessPlantHealthWithGemini(), asText(), buildImageParts(), clamp01(), HEALTH_PROMPT, IDENTIFICATION_PROMPT, identifyPlantWithGeminiFallback(), NO_HEALTH (+2 more)

### Community 13 - "push.js"
Cohesion: 0.12
Nodes (24): describeUserAgent(), allowedDelays(), BASE_DELAYS, COOLDOWN_MS, cooldownReason(), dispatchTest(), expireIfStale(), iso() (+16 more)

### Community 14 - "weatherEnv.test.js"
Cohesion: 0.09
Nodes (21): runTick(), checkIntervalMinutes(), isCheckDue(), WEATHER_RULES, clone(), createFakePush(), createFakeStore(), dryWeather() (+13 more)

### Community 15 - "HistoryLogs.jsx"
Cohesion: 0.17
Nodes (19): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), FILTERS, STATUS_THEMES (+11 more)

### Community 16 - "weatherScheduling.js"
Cohesion: 0.12
Nodes (38): processUser(), adjustmentRecord(), buildWeatherInput(), CHECK_INTERVAL_OPTIONS, dailyWeatherSummary(), dayKey(), dayNumber(), daysBetweenKeys() (+30 more)

### Community 17 - "DashboardServices.js"
Cohesion: 0.08
Nodes (47): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), cacheLocation(), clearHomeLocation() (+39 more)

### Community 18 - "react"
Cohesion: 0.18
Nodes (14): react, devs, geocodePHPlace(), DeveloperModal(), Footer(), HelpModal(), HighWindAlert(), LocationPickerModal() (+6 more)

### Community 19 - "evaluateFraming"
Cohesion: 0.18
Nodes (13): boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox(), framingThresholds(), getProfile(), getPurpose() (+5 more)

### Community 20 - "useScanSession.js"
Cohesion: 0.16
Nodes (16): App(), realGUM, WebcamCapture(), userFacingScanError(), useScanSession(), runAnalysisPipeline(), savePlantAnalysis(), convertToJpeg() (+8 more)

### Community 21 - "VideoRecommendations.jsx"
Cohesion: 0.07
Nodes (36): AREC, cases, HEALTHY, q, react-dom@^19.2.6, react-dom, useVideoLanguage(), VideoCard() (+28 more)

### Community 22 - "GardenService.js"
Cohesion: 0.12
Nodes (25): getActiveUserId(), remoteThenLocalDoc(), computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchPlantById(), fetchTodayReminders(), fetchUserPlantById() (+17 more)

### Community 23 - "UpcomingService.js"
Cohesion: 0.08
Nodes (25): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, HeroSection(), TimelineItem(), Toast(), UpcomingPanel() (+17 more)

### Community 24 - "cvAlgorithms.test.js"
Cohesion: 0.18
Nodes (19): ious, r, rows, scene(), spotted(), garden(), bboxIou(), blur() (+11 more)

### Community 25 - "imageQuality.js"
Cohesion: 0.15
Nodes (21): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+13 more)

### Community 26 - "GardenDashboard.jsx"
Cohesion: 0.21
Nodes (13): FullPageLoader(), CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), QuickActions(), StatCards(), GardenDashboard() (+5 more)

### Community 27 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 28 - "locatePlant"
Cohesion: 0.22
Nodes (20): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), clamp(), close(), connectedComponents(), dilate() (+12 more)

### Community 29 - "PlantIdResultPanle.jsx"
Cohesion: 0.05
Nodes (22): NotPlantState(), QuickResult(), MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, LeafConditionCard(), NotAPlantCard(), PlantAnalysisCard() (+14 more)

### Community 30 - "offlineStore.js"
Cohesion: 0.27
Nodes (23): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+15 more)

### Community 31 - "PlantAnalysis.js"
Cohesion: 0.19
Nodes (14): GEMINI_MODELS, buildGeminiPrompt(), discoverModels(), modelTracker, tryModel(), tryModels(), classifyGeminiError(), createModelTracker() (+6 more)

### Community 32 - "remoteThenLocal"
Cohesion: 0.17
Nodes (18): readAll(), remoteThenLocal(), AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp() (+10 more)

### Community 33 - "useAuth"
Cohesion: 0.14
Nodes (20): react-router-dom, App(), FeedbackModal(), NotificationSoundController(), safePath(), NotFound(), ProtectedRoute(), Login() (+12 more)

### Community 34 - "DiagnosticScan.jsx"
Cohesion: 0.11
Nodes (18): clearCacheStorage(), readCache(), useScanCache(), writeCache(), DiagnosticScan(), fetchScanHistory(), addDetailedStageLog(), AnnotatedImage() (+10 more)

### Community 35 - "ScanProgress.jsx"
Cohesion: 0.36
Nodes (8): buildDiscolorationSeries(), CLOSEUP(), compareScans(), PROGRESS_THRESHOLDS, PROGRESS_VERSION, toDate(), ScanProgress(), toScanRecord()

### Community 36 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 37 - "TopBar.jsx"
Cohesion: 0.14
Nodes (20): MobileSectionNav(), formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, SectionHeader(), METHOD_CONFIG (+12 more)

### Community 38 - "scan-scan-1280-non-image-file-is-rejected-without-saving-chromium/error-context.md"
Cohesion: 0.40
Nodes (4): Error details, Instructions, Test info, Test source

### Community 39 - "scan-scan-1280-provider-fa-dc135-dly-error-and-saves-nothing-chromium/error-context.md"
Cohesion: 0.40
Nodes (4): Error details, Instructions, Test info, Test source

### Community 41 - "CareRemindersView.jsx"
Cohesion: 0.17
Nodes (20): Tasks, duplicates and completion, callGeminiApi(), wait(), AskPlantAid(), CarePlanCard(), CareRemindersView(), completeReminder(), deleteReminder() (+12 more)

### Community 42 - "plantProblems.js"
Cohesion: 0.14
Nodes (24): TONES, PlantProblemPanel(), latestHealthRecord(), careGuideLine(), commonProblemsForPlant(), getHealthState(), getProblemAdvice(), HEALTH_STATES (+16 more)

### Community 43 - "notificationService.js"
Cohesion: 0.13
Nodes (20): attemptsKey(), checkAndNotifyOverdueReminders(), cooldownKey(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), QUOTA_STATUSES, readJson() (+12 more)

### Community 44 - "VerifyEmailModal.jsx"
Cohesion: 0.31
Nodes (8): @emailjs/browser@^4.4.1, @emailjs/browser, VerifyEmailModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode()

### Community 45 - "JournalEntryService.js"
Cohesion: 0.39
Nodes (6): EntryModal(), ImageDropzone(), PlantSelector(), getTodayLabel(), publishJournalEntry(), validateEntry()

### Community 46 - "cron/tick.js"
Cohesion: 0.24
Nodes (12): authorizedCron(), handler(), AdminConfigError, getAdminDb(), readServiceAccount(), b64urlLen(), cleanEnv(), createAdminStore() (+4 more)

### Community 47 - "devDependencies"
Cohesion: 0.19
Nodes (13): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, eslint (+5 more)

### Community 48 - "firebase.js"
Cohesion: 0.08
Nodes (19): firebase, followUpDue(), app, db, firebaseConfig, AddSpecimenModal(), FALLBACK_IMAGE, GROWTH_STAGES (+11 more)

### Community 49 - "autoSave.js"
Cohesion: 0.11
Nodes (22): Follow-up scans, Four different things the screen keeps apart, Health states, Healthy plant assessment and preventive care, Keep It Healthy (six items), Not verified, Pipeline, Tests (+14 more)

### Community 50 - "Profile.jsx"
Cohesion: 0.13
Nodes (22): getInitials(), Photo(), SafeAvatar(), EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep() (+14 more)

### Community 51 - "Diagnostic.js"
Cohesion: 0.20
Nodes (14): DISCOLOR_VERSION, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult(), runScanPipeline() (+6 more)

### Community 52 - "CameraSheet.jsx"
Cohesion: 0.17
Nodes (13): CameraSheet(), ScanTips(), PlantIdResultPanel(), BatchThumb(), ScannerViewport(), getHealthConfig(), ORGANS, thumbUrl() (+5 more)

### Community 53 - "responsive-audit.mjs"
Cohesion: 0.06
Nodes (28): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+20 more)

### Community 54 - "DailyCare.jsx"
Cohesion: 0.17
Nodes (17): Footer(), MobileNav(), CalendarCard(), DailyCare(), HealthBadge(), MyPlantsStrip(), PlantThumb(), SeeMoreToggle() (+9 more)

### Community 55 - "PlantDetailService.js"
Cohesion: 0.10
Nodes (24): lookup, BotanicalSpecsView(), JournalLogsView(), PlantPlaceholder(), ProgressView(), TABS, PlantDetails(), addJournalEntry() (+16 more)

### Community 56 - "healthAssessment.js"
Cohesion: 0.11
Nodes (24): 4. Validation of structured AI findings, corroborateIssues(), APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS (+16 more)

### Community 57 - "preventiveCare.js"
Cohesion: 0.24
Nodes (11): HealthyCareRecommendations(), FOLLOW_UP_PHOTO_TASK_DAYS, PEST_CHECK_DAYS, buildPreventiveCare(), cleanList(), everyDays(), FOLLOW_UP_PHOTO_DAYS, SUN_ADVICE (+3 more)

### Community 61 - "functions"
Cohesion: 0.17
Nodes (10): maxDuration, maxDuration, maxDuration, maxDuration, crons, api/cron/tick.js, api/gemini.js, api/plantid.js (+2 more)

### Community 62 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 64 - "scanToGarden.test.js"
Cohesion: 0.35
Nodes (10): catalogIdForSpecies(), evaluateScanForSave(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields(), parseFrequencyDays(), toHealthStatus() (+2 more)

### Community 65 - "PlantAid algorithms"
Cohesion: 0.13
Nodes (14): 1. Plant localization and framing guidance, 2. Image-quality assessment, 3. Leaf discoloration measurement, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Camera viewport, guide and coordinate systems (`viewport.js`), Capture gating (Quick Capture and Diagnostic Scanner) (+6 more)

### Community 66 - "src/components/index.js"
Cohesion: 0.09
Nodes (3): ProfileDropdown(), NAV_ITEMS, TasksHeader()

### Community 67 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 70 - "JournalLogBook.jsx"
Cohesion: 0.24
Nodes (14): DeleteModal(), EmptyState(), JournalCard(), Toast(), JournalLogbook(), fetchUserPlantsForSelector(), createJournal(), deleteJournal() (+6 more)

### Community 71 - "Setting.js"
Cohesion: 0.36
Nodes (9): DEFAULT_SETTINGS, fetchAutoSavePreference(), fetchUserProfile(), loadSettingsData(), mirrorKey(), readAutoSaveMirror(), resolveAutoSave(), setAutoSavePreference() (+1 more)

### Community 73 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 74 - "TipSlider.jsx"
Cohesion: 0.15
Nodes (20): ScrollRow(), EmptyState(), GardenBadge(), Toast(), CATEGORIES, PlantDirectory(), addPlantToGarden(), fetchAddedPlantIdSet() (+12 more)

### Community 75 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `GrowthJourneyService.js`, `package.json`, `LiveScanner.jsx`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `HistoryLogs.jsx`, `DashboardServices.js`, `react`, `useScanSession.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `GardenDashboard.jsx`, `PlantIdResultPanle.jsx`, `remoteThenLocal`, `useAuth`, `DiagnosticScan.jsx`, `TopBar.jsx`, `CareRemindersView.jsx`, `plantProblems.js`, `VerifyEmailModal.jsx`, `JournalEntryService.js`, `firebase.js`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `PlantDetailService.js`, `preventiveCare.js`, `src/components/index.js`, `JournalLogBook.jsx`, `TipSlider.jsx`?**
  _High betweenness centrality (0.177) - this node is a cross-community bridge._
- **Should `_lib/tick.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10476190476190476 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `phoneNotify.js`, `react-icons`, `GrowthJourneyService.js`, `package.json`, `LiveScanner.jsx`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `HistoryLogs.jsx`, `DashboardServices.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `GardenService.js`, `UpcomingService.js`, `GardenDashboard.jsx`, `PlantIdResultPanle.jsx`, `remoteThenLocal`, `useAuth`, `DiagnosticScan.jsx`, `ScanProgress.jsx`, `TopBar.jsx`, `CareRemindersView.jsx`, `plantProblems.js`, `VerifyEmailModal.jsx`, `JournalEntryService.js`, `firebase.js`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `PlantDetailService.js`, `src/components/index.js`, `JournalLogBook.jsx`, `TipSlider.jsx`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **Should `react-icons` be split into smaller, more focused modules?**
  _Cohesion score 0.11083743842364532 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `GrowthJourneyService.js`, `package.json`, `TaskManagement.jsx`, `package.json`, `careLogic.js`, `HistoryLogs.jsx`, `weatherScheduling.js`, `DashboardServices.js`, `GardenService.js`, `UpcomingService.js`, `offlineStore.js`, `PlantAnalysis.js`, `remoteThenLocal`, `useAuth`, `DiagnosticScan.jsx`, `ScanProgress.jsx`, `plantProblems.js`, `notificationService.js`, `JournalEntryService.js`, `autoSave.js`, `Profile.jsx`, `Diagnostic.js`, `PlantDetailService.js`, `JournalLogBook.jsx`, `Setting.js`, `TipSlider.jsx`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Should `GrowthJourneyService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09125188536953242 - nodes in this community are weakly interconnected._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08925979680696662 - nodes in this community are weakly interconnected._
# Graph Report - my-app  (2026-12-16)

## Corpus Check
- 371 files · ~213,791 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1858 nodes · 5341 edges · 76 communities (74 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 58 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ebe1369b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- _lib/tick.js
- phoneNotify.js
- weatherScheduling.js
- GrowthJourneyService.js
- proxies.test.js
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
- react-icons
- weatherScheduling.js
- DashboardServices.js
- scannerViewport.test.js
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
- AllTipsGrid.jsx
- offlineStore.js
- PlantAnalysis.js
- RemindersChecklist.jsx
- GrowthJourneyService.js
- DiagnosticScan.jsx
- ScanProgress.jsx
- build-ph-locations.cjs
- PlantIdResultPanle.jsx
- useAuth
- responsive-audit.mjs
- growthAssessment.js
- geminiIdentifyFallback.js
- plantProblems.js
- notificationService.js
- react
- proxies.test.js
- cron/tick.js
- devDependencies
- firebase.js
- email.test.js
- Profile.jsx
- Diagnostic.js
- formatConfidence
- responsive-audit.mjs
- DailyCare.jsx
- PlantDetailService.js
- youtubeClient.js
- weatherEnv.test.js
- Healthy plant assessment and preventive care
- TipSlider.jsx
- functions
- vite.config.js
- _lib/tick.js
- scanToGarden.test.js
- PlantAid algorithms
- Plantseeder.js
- Deployment, setup and verification status
- JournalService.js
- weatherScheduling.test.js
- JournalLogBook.jsx
- scripts
- React + Vite
- Topbar
- youtubeService.js

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 147 edges
2. `react` - 102 edges
3. `useAuth()` - 57 edges
4. `firebase` - 37 edges
5. `Topbar()` - 36 edges
6. `remoteThenLocal()` - 35 edges
7. `db` - 34 edges
8. `react-router-dom` - 33 edges
9. `FullPageLoader()` - 29 edges
10. `GrowthJourney()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `4. Validation of structured AI findings` --references--> `crossCheckWithMeasurement()`  [INFERRED]
  docs/ALGORITHMS.md → src/algorithms/healthAssessment.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  REVISIONS_DEC16.md → src/pages/DashboardToday/services/DashboardServices.js
- `Follow-up scans` --references--> `saveScanToCollection()`  [INFERRED]
  docs/HEALTHY_PLANT_CARE.md → src/service/autoSave.js
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  REVISIONS_DEC16.md → src/service/careSchedule.js
- `Keep It Healthy (six items)` --references--> `buildPreventiveCare()`  [INFERRED]
  docs/HEALTHY_PLANT_CARE.md → src/service/preventiveCare.js

## Import Cycles
- 2-file cycle: `src/pages/TipSlider/components/AllTipsGrid.jsx -> src/pages/TipSlider/components/index.js -> src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `src/pages/JournalLogBook/components/EntryModal.jsx -> src/pages/JournalLogBook/components/index.js -> src/pages/JournalLogBook/components/EntryModal.jsx`
- 2-file cycle: `src/pages/GrowthJourney/components/GrowthTimeline.jsx -> src/pages/GrowthJourney/components/index.js -> src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 2-file cycle: `src/pages/Setting/components/HelpModal.jsx -> src/pages/Setting/components/index.js -> src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `src/pages/Setting/components/DeveloperModal.jsx -> src/pages/Setting/components/index.js -> src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `src/components/CameraSheet.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`
- 3-file cycle: `src/components/CameraSheet.jsx -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`
- 4-file cycle: `src/components/QuickResult.jsx -> src/pages/DiagnosticScan/components/index.js -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/QuickResult.jsx`
- 4-file cycle: `src/components/CameraSheet.jsx -> src/pages/DiagnosticScan/components/index.js -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`

## Communities (76 total, 2 thin omitted)

### Community 0 - "_lib/tick.js"
Cohesion: 0.15
Nodes (13): clean(), DEFAULT_PUSH_SETTINGS, dueTasksToNotify(), isDone(), limitBurst(), messageForGroup(), messageForHealth(), messageForTask() (+5 more)

### Community 1 - "phoneNotify.js"
Cohesion: 0.19
Nodes (18): formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, serverPushActive(), askPhoneNotifications(), dueRemindersToNotify() (+10 more)

### Community 2 - "weatherScheduling.js"
Cohesion: 0.23
Nodes (16): progressScanDue(), dayNumber(), daysBetweenKeys(), daysSinceLastWatered(), decideWeatherActions(), environmentRules(), finite(), freshWithin() (+8 more)

### Community 3 - "GrowthJourneyService.js"
Cohesion: 0.14
Nodes (11): HealthBadge(), PlantHeroCard(), StageDot(), StageHistoryPanel(), StageLogEntry(), StageRow(), FALLBACK_IMAGE, HEALTH_STYLES (+3 more)

### Community 4 - "proxies.test.js"
Cohesion: 0.29
Nodes (21): bad(), CATEGORIES, handler(), handler(), clientIp(), fetchWithTimeout(), methodGuard(), readJson() (+13 more)

### Community 5 - "LiveScanner.jsx"
Cohesion: 0.13
Nodes (28): Scanner architecture: static guide + post-capture validation, ANGLE_GUIDES, devicePitchGuidance(), GUIDE_LIMITS, LARGE_PLANT_STEPS, PROFILE_ORDER, PURPOSE_ORDER, recommendedDistanceLabel() (+20 more)

### Community 6 - "youtube.test.js"
Cohesion: 0.14
Nodes (23): AuthConfigError, verified, verifyFirebaseToken(), verifyFirebaseUser(), consumeSearchBudget(), dedupe(), getCached(), inflight (+15 more)

### Community 7 - "TaskManagement.jsx"
Cohesion: 0.13
Nodes (25): getPageItems(), Pagination(), ActivePrescriptions(), MobileNav(), StatBar(), TaskItem(), TaskModal(), Toast() (+17 more)

### Community 8 - "pushClient.js"
Cohesion: 0.07
Nodes (61): KIND_PREF, CHECK_INTERVAL_OPTIONS, DEFAULT_CHECK_MINUTES, NotificationSoundController(), safePath(), NotificationsModal(), NotificationSoundSetting(), buildRows() (+53 more)

### Community 9 - "package.json"
Cohesion: 0.09
Nodes (30): dependencies, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, firebase-admin@^14.6.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8, material-symbols@^0.44.11 (+22 more)

### Community 10 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 11 - "careLogic.js"
Cohesion: 0.14
Nodes (34): Tasks, duplicates and completion, ProgressView(), daysSincePlanted(), addDays(), atCareHour(), buildCareTasks(), CARE_HOUR, careLog() (+26 more)

### Community 12 - "geminiIdentifyFallback.js"
Cohesion: 0.22
Nodes (14): corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou(), measurementNote() (+6 more)

### Community 13 - "push.js"
Cohesion: 0.12
Nodes (23): describeUserAgent(), allowedDelays(), BASE_DELAYS, COOLDOWN_MS, cooldownReason(), expireIfStale(), iso(), newTestId() (+15 more)

### Community 14 - "weatherEnv.test.js"
Cohesion: 0.18
Nodes (10): clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), mk(), devs, setup() (+2 more)

### Community 15 - "react-icons"
Cohesion: 0.17
Nodes (20): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), FILTERS, STATUS_THEMES (+12 more)

### Community 16 - "weatherScheduling.js"
Cohesion: 0.30
Nodes (14): notificationId(), weatherNoticeId(), adjustmentRecord(), buildWeatherInput(), dayKey(), rainAssessment(), summarizeForecastDays(), taskPatchForDecision() (+6 more)

### Community 17 - "DashboardServices.js"
Cohesion: 0.06
Nodes (54): devs, DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), cacheLocation() (+46 more)

### Community 18 - "scannerViewport.test.js"
Cohesion: 0.18
Nodes (15): computePlacement(), cropRect(), keptFractionWhenCovering(), ok(), overlayBoxStyle(), overlayToStage(), overlayToVideo(), resolveFit() (+7 more)

### Community 19 - "evaluateFraming"
Cohesion: 0.17
Nodes (14): 1. Plant localization and framing guidance, Camera viewport, guide and coordinate systems (`viewport.js`), boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox(), framingThresholds() (+6 more)

### Community 20 - "useScanSession.js"
Cohesion: 0.18
Nodes (14): App(), realGUM, WebcamCapture(), userFacingScanError(), useScanSession(), convertToJpeg(), fileToPlantIdBase64(), acceptImageFiles() (+6 more)

### Community 21 - "VideoRecommendations.jsx"
Cohesion: 0.23
Nodes (10): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoSkeleton(), embedUrl(), formatDuration() (+2 more)

### Community 22 - "GardenService.js"
Cohesion: 0.13
Nodes (20): computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchPlantById(), fetchTodayReminders(), fetchUserPlantById(), fetchUserPlants(), inferSunlightKey() (+12 more)

### Community 23 - "UpcomingService.js"
Cohesion: 0.09
Nodes (25): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, HeroSection(), TimelineItem(), Toast(), UpcomingPanel() (+17 more)

### Community 24 - "cvAlgorithms.test.js"
Cohesion: 0.17
Nodes (19): ious, r, rows, scene(), spotted(), garden(), bboxIou(), blur() (+11 more)

### Community 25 - "imageQuality.js"
Cohesion: 0.13
Nodes (23): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+15 more)

### Community 26 - "GardenDashboard.jsx"
Cohesion: 0.23
Nodes (13): CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), QuickActions(), StatCards(), FALLBACK_IMAGE, GardenDashboard() (+5 more)

### Community 27 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 28 - "locatePlant"
Cohesion: 0.22
Nodes (20): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), clamp(), close(), connectedComponents(), dilate() (+12 more)

### Community 29 - "AllTipsGrid.jsx"
Cohesion: 0.23
Nodes (9): ScrollRow(), AllTipsGrid(), GridSkeletonCard(), GridTipCard(), CAROUSEL_CATEGORIES, CATEGORY_ICONS, DIFFICULTY_CONFIG, GRID_CATEGORIES (+1 more)

### Community 30 - "offlineStore.js"
Cohesion: 0.25
Nodes (27): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+19 more)

### Community 31 - "PlantAnalysis.js"
Cohesion: 0.16
Nodes (19): GEMINI_MODELS, buildGeminiPrompt(), callGeminiApi(), discoverModels(), modelTracker, runAnalysisPipeline(), savePlantAnalysis(), tryModel() (+11 more)

### Community 32 - "RemindersChecklist.jsx"
Cohesion: 0.14
Nodes (18): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), deleteReminder(), fetchAllReminders() (+10 more)

### Community 33 - "GrowthJourneyService.js"
Cohesion: 0.18
Nodes (27): getActiveUserId(), DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), PlantSelectorCard(), StatChip(), Toast() (+19 more)

### Community 34 - "DiagnosticScan.jsx"
Cohesion: 0.10
Nodes (33): CameraSheet(), ErrorState(), PhotoModeModal(), ScanningState(), ScanTips(), BentoGridTips(), ScanHistory(), ScanThumb() (+25 more)

### Community 35 - "ScanProgress.jsx"
Cohesion: 0.48
Nodes (6): buildDiscolorationSeries(), CLOSEUP(), compareScans(), PROGRESS_THRESHOLDS, PROGRESS_VERSION, toDate()

### Community 36 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 37 - "PlantIdResultPanle.jsx"
Cohesion: 0.16
Nodes (13): VideoRecommendations(), MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, AnalysisSection(), AnalysisSkeleton(), ConfidenceBar(), InfoRow() (+5 more)

### Community 38 - "useAuth"
Cohesion: 0.10
Nodes (35): react-router-dom, App(), MobileNav(), FullPageLoader(), NotFound(), ProtectedRoute(), Login(), ResetConfirm() (+27 more)

### Community 39 - "responsive-audit.mjs"
Cohesion: 0.17
Nodes (9): args, CHROME, getTarget(), PATHS, profile, results, sleep(), THEMES (+1 more)

### Community 40 - "growthAssessment.js"
Cohesion: 0.15
Nodes (18): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index() (+10 more)

### Community 41 - "geminiIdentifyFallback.js"
Cohesion: 0.28
Nodes (12): assessPlantHealthWithGemini(), asText(), buildImageParts(), clamp01(), HEALTH_PROMPT, IDENTIFICATION_PROMPT, identifyPlantWithGeminiFallback(), NO_HEALTH (+4 more)

### Community 42 - "plantProblems.js"
Cohesion: 0.06
Nodes (51): AREC, cases, HEALTHY, q, react-dom@^19.2.6, react-dom, getSystemDark(), MODES (+43 more)

### Community 43 - "notificationService.js"
Cohesion: 0.05
Nodes (56): FeedbackModal(), EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep(), VerifyEmailModal(), Register() (+48 more)

### Community 44 - "react"
Cohesion: 0.13
Nodes (7): react, NavButton(), NotificationsDropdown(), NotificationsPopup(), ProfileDropdown(), NAV_ITEMS, TasksHeader()

### Community 45 - "proxies.test.js"
Cohesion: 0.18
Nodes (7): hits, resetRateForTests(), resetPlantIdCacheForTests(), genBody, img, KEYS, saved

### Community 46 - "cron/tick.js"
Cohesion: 0.25
Nodes (11): authorizedCron(), handler(), AdminConfigError, getAdminDb(), readServiceAccount(), b64urlLen(), cleanEnv(), createAdminStore() (+3 more)

### Community 47 - "devDependencies"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, @types/react-dom@^19.2.3 (+7 more)

### Community 48 - "firebase.js"
Cohesion: 0.11
Nodes (21): firebase, app, db, firebaseConfig, AddSpecimenModal(), GROWTH_STAGES, fetchPlantCatalog(), CHILD_COLLECTIONS (+13 more)

### Community 49 - "email.test.js"
Cohesion: 0.16
Nodes (18): cached, classify(), EmailError, esc(), feedbackEmail(), getClient(), isValidEmail(), layout() (+10 more)

### Community 50 - "Profile.jsx"
Cohesion: 0.10
Nodes (28): getInitials(), Photo(), SafeAvatar(), Avatar(), EditableField(), PasswordSection(), StatCard(), Toast() (+20 more)

### Community 51 - "Diagnostic.js"
Cohesion: 0.16
Nodes (16): Capture gating (Quick Capture and Diagnostic Scanner), DISCOLOR_VERSION, SCAN_CONFIG_VERSION, auth, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant() (+8 more)

### Community 52 - "formatConfidence"
Cohesion: 0.39
Nodes (5): NotPlantState(), QuickResult(), LeafConditionCard(), NotAPlantCard(), formatConfidence()

### Community 53 - "responsive-audit.mjs"
Cohesion: 0.08
Nodes (19): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+11 more)

### Community 54 - "DailyCare.jsx"
Cohesion: 0.25
Nodes (11): CalendarCard(), DailyCare(), HealthBadge(), MyPlantsStrip(), PlantThumb(), SeeMoreToggle(), UpcomingTasks(), formatDate() (+3 more)

### Community 55 - "PlantDetailService.js"
Cohesion: 0.11
Nodes (26): lookup, AskPlantAid(), BotanicalSpecsView(), CarePlanCard(), CareRemindersView(), JournalLogsView(), addJournalEntry(), completeReminder() (+18 more)

### Community 56 - "youtubeClient.js"
Cohesion: 0.26
Nodes (12): isValidVideoId(), blockedInPH(), clean(), fetchVideoDetails(), findVideos(), MAX_RESULTS, parseDuration(), QUOTA_REASONS (+4 more)

### Community 58 - "weatherEnv.test.js"
Cohesion: 0.18
Nodes (7): checkIntervalMinutes(), isCheckDue(), cur(), day(), devs, NOW, wx()

### Community 59 - "Healthy plant assessment and preventive care"
Cohesion: 0.18
Nodes (10): Follow-up scans, Four different things the screen keeps apart, Health states, Healthy plant assessment and preventive care, Keep It Healthy (six items), Not verified, Pipeline, Tests (+2 more)

### Community 60 - "TipSlider.jsx"
Cohesion: 0.17
Nodes (18): PlantThumb(), PlantRow(), addPlantToGarden(), careLevel(), fetchAddedPlantIdSet(), fetchAllPlants(), fetchUserPlantsByUser(), inferCategory() (+10 more)

### Community 61 - "functions"
Cohesion: 0.17
Nodes (11): maxDuration, maxDuration, maxDuration, maxDuration, crons, functions, api/cron/tick.js, api/gemini.js (+3 more)

### Community 62 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 63 - "_lib/tick.js"
Cohesion: 0.19
Nodes (19): dispatchTest(), dispatchPush(), emit(), fetchCellWeather(), localHour(), makeNotification(), makeSendContext(), MAX_PUSH_ATTEMPTS (+11 more)

### Community 64 - "scanToGarden.test.js"
Cohesion: 0.35
Nodes (10): catalogIdForSpecies(), evaluateScanForSave(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields(), parseFrequencyDays(), toHealthStatus() (+2 more)

### Community 65 - "PlantAid algorithms"
Cohesion: 0.18
Nodes (10): 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Evaluation, Outside capabilities (not PlantAid algorithms) (+2 more)

### Community 66 - "Plantseeder.js"
Cohesion: 0.53
Nodes (4): plantsData, normalizeName(), seedPlants(), slugify()

### Community 67 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 68 - "JournalService.js"
Cohesion: 0.50
Nodes (4): deleteJournal(), deleteJournalWithImage(), fetchJournalById(), fetchJournalsByPlant()

### Community 69 - "weatherScheduling.test.js"
Cohesion: 0.23
Nodes (11): isMeaningfulObservedCode(), summarizeCurrent(), WEATHER_RULES, at(), dryDay, NOW, plant(), rainyDay (+3 more)

### Community 70 - "JournalLogBook.jsx"
Cohesion: 0.11
Nodes (18): react-icons, DeleteModal(), EmptyState(), EntryModal(), ImageDropzone(), JournalCard(), PlantSelector(), Toast() (+10 more)

### Community 73 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 75 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

### Community 77 - "Topbar"
Cohesion: 0.16
Nodes (16): Footer(), MobileSectionNav(), SectionHeader(), METHOD_CONFIG, NAV_ITEMS, Topbar(), TYPE_CONFIG, usePhoneReminders() (+8 more)

### Community 78 - "youtubeService.js"
Cohesion: 0.43
Nodes (7): fetchVideoRecommendations(), inflight, readSession(), request(), sanitize(), writeSession(), isValidVideoId()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `JournalLogBook.jsx` to `phoneNotify.js`, `GrowthJourneyService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `careLogic.js`, `react-icons`, `DashboardServices.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `GardenDashboard.jsx`, `AllTipsGrid.jsx`, `RemindersChecklist.jsx`, `GrowthJourneyService.js`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `useAuth`, `plantProblems.js`, `notificationService.js`, `react`, `firebase.js`, `Profile.jsx`, `formatConfidence`, `DailyCare.jsx`, `PlantDetailService.js`, `TipSlider.jsx`, `Topbar`?**
  _High betweenness centrality (0.166) - this node is a cross-community bridge._
- **Should `GrowthJourneyService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13538461538461538 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `phoneNotify.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `react-icons`, `DashboardServices.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `GardenService.js`, `UpcomingService.js`, `GardenDashboard.jsx`, `AllTipsGrid.jsx`, `RemindersChecklist.jsx`, `GrowthJourneyService.js`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `useAuth`, `growthAssessment.js`, `plantProblems.js`, `notificationService.js`, `firebase.js`, `Profile.jsx`, `DailyCare.jsx`, `PlantDetailService.js`, `TipSlider.jsx`, `JournalLogBook.jsx`, `Topbar`?**
  _High betweenness centrality (0.141) - this node is a cross-community bridge._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1319073083778966 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `TaskManagement.jsx`, `pushClient.js`, `package.json`, `careLogic.js`, `react-icons`, `weatherScheduling.js`, `DashboardServices.js`, `GardenService.js`, `UpcomingService.js`, `offlineStore.js`, `PlantAnalysis.js`, `RemindersChecklist.jsx`, `GrowthJourneyService.js`, `useAuth`, `growthAssessment.js`, `plantProblems.js`, `notificationService.js`, `Profile.jsx`, `Diagnostic.js`, `PlantDetailService.js`, `PlantTip.js`, `TipSlider.jsx`, `Plantseeder.js`, `JournalService.js`, `JournalLogBook.jsx`, `Topbar`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1431451612903226 - nodes in this community are weakly interconnected._
- **Should `TaskManagement.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12857142857142856 - nodes in this community are weakly interconnected._
# Graph Report - PlantAid  (2026-12-16)

## Corpus Check
- 366 files · ~212,111 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1844 nodes · 5428 edges · 78 communities (77 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 70 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a9d1b9dc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- youtube.test.js
- GrowthJourney/components/index.js
- VideoRecommendations.jsx
- UpcomingService.js
- LiveScanner.jsx
- cvAlgorithms.test.js
- Setting.js
- fillImages.mjs
- responsive-audit.mjs
- PlantAnalysis.js
- TaskManagerService.js
- react
- DashboardServices.js
- discoloration.js
- pushClient.js
- firebase.js
- offlineStore.js
- plantLifecycle.test.js
- PlantAid – System Revisions (para sa Dec 16)
- CameraSheet.jsx
- Profile.jsx
- http.js
- AddReminderModal.jsx
- staticScanner.test.js
- useScanSession.js
- GrowthJourneyService.js
- build-ph-locations.cjs
- TipSlider.jsx
- imageQuality.js
- JournalLogBook.jsx
- GardenDashboard.jsx
- plantaid-tick.yml
- phoneNotify.js
- PlantIdResultPanle.jsx
- react-icons
- dependencies
- scannerViewport.test.js
- plantProblems.js
- geminiIdentifyFallback.js
- Topbar
- plantLifecycle.test.js
- algorithms/plantLifecycle.js
- Diagnostic.js
- responsive-audit.mjs
- DailyCare.jsx
- AskPlantAid.jsx
- TaskItem.jsx
- PlantDetailService.js
- GardenService.js
- push.js
- tick.test.js
- devDependencies
- autoSave.js
- proxies.test.js
- vite.config.js
- _lib/tick.js
- src/components/index.js
- healthAssessment.js
- useAuth
- growthAssessment.js
- PlantAid algorithms
- functions
- Deployment, setup and verification status
- notificationService.js
- HistoryLogs.jsx
- scanToGarden.test.js
- scripts
- PlantDetail.jsx
- DiagnosticScan.jsx
- GrowthJourney.jsx
- React + Vite
- AuthProvider
- SafeAvatar
- PlantRow.jsx
- useScanSession.js
- Plantseeder.js
- DiagnosticScan/components/index.js

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 148 edges
2. `react` - 107 edges
3. `useAuth()` - 59 edges
4. `isPlantActive()` - 40 edges
5. `firebase` - 37 edges
6. `Topbar()` - 36 edges
7. `db` - 35 edges
8. `remoteThenLocal()` - 34 edges
9. `react-router-dom` - 33 edges
10. `getActiveUserId()` - 29 edges

## Surprising Connections (you probably didn't know these)
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/pages/DashboardToday/services/DashboardServices.js
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/service/careSchedule.js
- `Scanner architecture: static guide + post-capture validation` --references--> `canCapture()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/scan/scanUi.js
- `Capture gating (Quick Capture and Diagnostic Scanner)` --references--> `runScanPipeline()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/pages/DiagnosticScan/services/Diagnostic.js
- `4. Validation of structured AI findings` --references--> `crossCheckWithMeasurement()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/healthAssessment.js

## Import Cycles
- 2-file cycle: `my-app/src/pages/Setting/components/HelpModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/DeveloperModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `my-app/src/pages/JournalLogBook/components/EntryModal.jsx -> my-app/src/pages/JournalLogBook/components/index.js -> my-app/src/pages/JournalLogBook/components/EntryModal.jsx`
- 2-file cycle: `my-app/src/pages/TipSlider/components/AllTipsGrid.jsx -> my-app/src/pages/TipSlider/components/index.js -> my-app/src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx -> my-app/src/pages/GrowthJourney/components/index.js -> my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 2-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 3-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/QuickResult.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/QuickResult.jsx`

## Communities (78 total, 1 thin omitted)

### Community 0 - "youtube.test.js"
Cohesion: 0.11
Nodes (32): consumeSearchBudget(), dedupe(), getCached(), inflight, resetForTests(), setCached(), store, tripQuotaBreaker() (+24 more)

### Community 1 - "GrowthJourney/components/index.js"
Cohesion: 0.14
Nodes (11): HealthBadge(), PlantHeroCard(), StageDot(), StageHistoryPanel(), StageLogEntry(), StageRow(), FALLBACK_IMAGE, HEALTH_STYLES (+3 more)

### Community 2 - "VideoRecommendations.jsx"
Cohesion: 0.08
Nodes (26): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), AllTipsGrid() (+18 more)

### Community 3 - "UpcomingService.js"
Cohesion: 0.09
Nodes (20): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, TimelineItem(), COLLAPSED_LIMIT, TYPE_STYLES, createReminder() (+12 more)

### Community 4 - "LiveScanner.jsx"
Cohesion: 0.14
Nodes (27): ANGLE_GUIDES, devicePitchGuidance(), getPurpose(), GUIDE_LIMITS, LARGE_PLANT_STEPS, PROFILE_ORDER, PURPOSE_ORDER, recommendedDistanceLabel() (+19 more)

### Community 5 - "cvAlgorithms.test.js"
Cohesion: 0.17
Nodes (19): ious, r, rows, scene(), spotted(), garden(), bboxIou(), blur() (+11 more)

### Community 6 - "Setting.js"
Cohesion: 0.36
Nodes (9): auth, fetchAutoSavePreference(), fetchUserProfile(), loadSettingsData(), mirrorKey(), readAutoSaveMirror(), resolveAutoSave(), setAutoSavePreference() (+1 more)

### Community 7 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 8 - "responsive-audit.mjs"
Cohesion: 0.11
Nodes (15): W, test, WIDTHS, login(), put(), ROUTES, s(), seedGarden() (+7 more)

### Community 9 - "PlantAnalysis.js"
Cohesion: 0.15
Nodes (17): GEMINI_MODELS, buildGeminiPrompt(), discoverModels(), modelTracker, tryModel(), tryModels(), ApiAuthError, backendConfigMessage() (+9 more)

### Community 10 - "TaskManagerService.js"
Cohesion: 0.18
Nodes (20): getPageItems(), Pagination(), ActivePrescriptions(), MobileNav(), StatBar(), TaskItem(), Toast(), PlantAidTaskManager() (+12 more)

### Community 11 - "react"
Cohesion: 0.23
Nodes (10): FeedbackModal(), ProfileDropdown(), NAV_ITEMS, ProtectedRoute(), AuthContext, logout(), useAuth(), TasksHeader() (+2 more)

### Community 12 - "DashboardServices.js"
Cohesion: 0.06
Nodes (54): devs, DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), cacheLocation() (+46 more)

### Community 13 - "discoloration.js"
Cohesion: 0.22
Nodes (20): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), clamp(), close(), connectedComponents(), dilate() (+12 more)

### Community 14 - "pushClient.js"
Cohesion: 0.07
Nodes (62): KIND_PREF, CHECK_INTERVAL_OPTIONS, DEFAULT_CHECK_MINUTES, NotificationSoundController(), safePath(), NotificationsModal(), NotificationSoundSetting(), buildRows() (+54 more)

### Community 15 - "firebase.js"
Cohesion: 0.19
Nodes (10): app, db, firebaseConfig, fetchPlantCatalog(), fetchUserPlantsForSelector(), publishJournalEntry(), ScanProgress(), toScanRecord() (+2 more)

### Community 16 - "offlineStore.js"
Cohesion: 0.15
Nodes (38): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+30 more)

### Community 17 - "plantLifecycle.test.js"
Cohesion: 0.12
Nodes (29): activePlants(), archivedPlants(), archivePatch(), CANCEL_REASON_ARCHIVED, cancelPatch(), daysBetween(), isPlantActive(), isPlantArchived() (+21 more)

### Community 18 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 19 - "CameraSheet.jsx"
Cohesion: 0.14
Nodes (18): VIEW_MODES, CameraSheet(), ErrorState(), PhotoModeModal(), ScanningState(), ScanTips(), BatchThumb(), ScannerViewport() (+10 more)

### Community 20 - "Profile.jsx"
Cohesion: 0.16
Nodes (18): EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep(), EditableField(), PasswordSection(), StatCard() (+10 more)

### Community 21 - "http.js"
Cohesion: 0.30
Nodes (18): handler(), AuthConfigError, verified, verifyFirebaseToken(), fetchWithTimeout(), methodGuard(), readJson(), redact() (+10 more)

### Community 22 - "AddReminderModal.jsx"
Cohesion: 0.24
Nodes (9): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), formatTime(), REMINDER_TYPE_LABELS (+1 more)

### Community 23 - "staticScanner.test.js"
Cohesion: 0.17
Nodes (13): boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox(), STATUS, framingThresholds(), getProfile() (+5 more)

### Community 24 - "useScanSession.js"
Cohesion: 0.23
Nodes (12): App(), realGUM, WebcamCapture(), convertToJpeg(), fileToPlantIdBase64(), acceptImageFiles(), isImageFile(), makeThumbnailDataUrl() (+4 more)

### Community 25 - "GrowthJourneyService.js"
Cohesion: 0.16
Nodes (22): getActiveUserId(), fetchPlantById(), updatePlantHealth(), addStageLog(), advancePlantStage(), deleteStageLog(), fetchMasterPlant(), fetchStageLogs() (+14 more)

### Community 26 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 27 - "TipSlider.jsx"
Cohesion: 0.21
Nodes (14): PlantThumb(), EmptyState(), GardenBadge(), Toast(), CATEGORIES, PlantDirectory(), fetchAllPlants(), inferCategory() (+6 more)

### Community 28 - "imageQuality.js"
Cohesion: 0.15
Nodes (21): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+13 more)

### Community 29 - "JournalLogBook.jsx"
Cohesion: 0.18
Nodes (7): EntryModal(), ImageDropzone(), JournalCard(), PlantSelector(), getTodayLabel(), validateEntry(), formatJournalDate()

### Community 30 - "GardenDashboard.jsx"
Cohesion: 0.07
Nodes (40): Mock(), Real(), seed, T(), visibleTasks(), getSystemDark(), MODES, readMode() (+32 more)

### Community 31 - "plantaid-tick.yml"
Cohesion: 0.11
Nodes (18): concurrency, cancel-in-progress, group, CRON_SECRET, PLANTAID_URL, jobs, tick, name (+10 more)

### Community 32 - "phoneNotify.js"
Cohesion: 0.20
Nodes (17): formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, askPhoneNotifications(), dueRemindersToNotify(), KEY() (+9 more)

### Community 33 - "PlantIdResultPanle.jsx"
Cohesion: 0.21
Nodes (11): NotPlantState(), QuickResult(), MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, ConfidenceBar(), LeafConditionCard(), NotAPlantCard() (+3 more)

### Community 34 - "react-icons"
Cohesion: 0.15
Nodes (4): NotificationsDropdown(), FILTERS, STATUS_THEMES, react-icons

### Community 35 - "dependencies"
Cohesion: 0.08
Nodes (35): dependencies, @emailjs/browser@^4.4.1, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, firebase-admin@^14.6.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8 (+27 more)

### Community 36 - "scannerViewport.test.js"
Cohesion: 0.20
Nodes (14): computePlacement(), cropRect(), keptFractionWhenCovering(), ok(), overlayBoxStyle(), overlayToStage(), overlayToVideo(), resolveFit() (+6 more)

### Community 37 - "plantProblems.js"
Cohesion: 0.24
Nodes (14): TONES, PlantProblemPanel(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS, pick() (+6 more)

### Community 38 - "geminiIdentifyFallback.js"
Cohesion: 0.24
Nodes (16): measurementNote(), assessPlantHealthWithGemini(), asText(), buildImageParts(), clamp01(), HEALTH_PROMPT, IDENTIFICATION_PROMPT, identifyPlantWithGeminiFallback() (+8 more)

### Community 39 - "Topbar"
Cohesion: 0.15
Nodes (22): MobileSectionNav(), SectionHeader(), METHOD_CONFIG, NAV_ITEMS, Topbar(), TYPE_CONFIG, serverPushActive(), usePhoneReminders() (+14 more)

### Community 40 - "plantLifecycle.test.js"
Cohesion: 0.21
Nodes (13): BATCH, cleanupSpecs(), validPlantId(), handler(), RESTORE_CHECK_AFTER_DAYS, ARCHIVED_3_MONTHS_AGO, call(), deletionFixture() (+5 more)

### Community 41 - "algorithms/plantLifecycle.js"
Cohesion: 0.12
Nodes (39): Plant lifecycle: stop caring, restore, delete permanently, isTaskCancelled(), lastDone(), planRestore(), ProgressView(), daysSincePlanted(), addDays(), atCareHour() (+31 more)

### Community 42 - "Diagnostic.js"
Cohesion: 0.24
Nodes (11): DISCOLOR_VERSION, SCAN_CONFIG_VERSION, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult() (+3 more)

### Community 43 - "responsive-audit.mjs"
Cohesion: 0.17
Nodes (9): args, CHROME, getTarget(), PATHS, profile, results, sleep(), THEMES (+1 more)

### Community 44 - "DailyCare.jsx"
Cohesion: 0.25
Nodes (11): CalendarCard(), DailyCare(), HealthBadge(), MyPlantsStrip(), PlantThumb(), SeeMoreToggle(), UpcomingTasks(), formatDate() (+3 more)

### Community 45 - "AskPlantAid.jsx"
Cohesion: 0.60
Nodes (4): AskPlantAid(), ASK_EXAMPLES, askAboutPlant(), buildAskPrompt()

### Community 46 - "TaskItem.jsx"
Cohesion: 0.28
Nodes (6): TaskModal(), h(), CATEGORIES, CATEGORY_COLORS, TYPE_TO_CAT, categoryToType()

### Community 47 - "PlantDetailService.js"
Cohesion: 0.14
Nodes (22): lookup, BotanicalSpecsView(), CarePlanCard(), CareRemindersView(), JournalLogsView(), addJournalEntry(), completeReminder(), deleteJournalEntry() (+14 more)

### Community 48 - "GardenService.js"
Cohesion: 0.19
Nodes (17): createReminder(), fetchAllUserPlants(), fetchArchivedPlants(), fetchFeaturedPlant(), fetchUserPlants(), inferSunlightKey(), mapAnalysisToCatalogFields(), saveScanToGarden() (+9 more)

### Community 49 - "push.js"
Cohesion: 0.09
Nodes (37): authorizedCron(), handler(), describeUserAgent(), AdminConfigError, getAdminDb(), readServiceAccount(), allowedDelays(), BASE_DELAYS (+29 more)

### Community 50 - "tick.test.js"
Cohesion: 0.17
Nodes (11): clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), setup(), mk(), devs (+3 more)

### Community 51 - "devDependencies"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, @types/react-dom@^19.2.3 (+7 more)

### Community 52 - "autoSave.js"
Cohesion: 0.29
Nodes (10): isAutoSaveEnabled(), linkScan(), plantDocIdForScan(), saveScanToCollection(), compressPhoto(), encode(), loadImage(), PHOTO_MAX_DIM (+2 more)

### Community 53 - "proxies.test.js"
Cohesion: 0.20
Nodes (7): hits, resetRateForTests(), resetPlantIdCacheForTests(), genBody, img, KEYS, saved

### Community 54 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 55 - "_lib/tick.js"
Cohesion: 0.05
Nodes (80): dispatchPush(), emit(), localHour(), MAX_PUSH_ATTEMPTS, newStats(), processUser(), retryPending(), runTick() (+72 more)

### Community 56 - "src/components/index.js"
Cohesion: 0.14
Nodes (20): Footer(), MobileNav(), NavButton(), NotificationsPopup(), FullPageLoader(), DashboardToday(), completeReminder(), DeleteModal() (+12 more)

### Community 57 - "healthAssessment.js"
Cohesion: 0.23
Nodes (11): corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou(), SEVERITIES (+3 more)

### Community 58 - "useAuth"
Cohesion: 0.13
Nodes (20): App(), NotFound(), Login(), VerifyEmailModal(), Register(), SuccessModal(), ResetConfirm(), clearError() (+12 more)

### Community 59 - "growthAssessment.js"
Cohesion: 0.15
Nodes (18): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index() (+10 more)

### Community 60 - "PlantAid algorithms"
Cohesion: 0.12
Nodes (15): 1. Plant localization and framing guidance, 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Camera viewport, guide and coordinate systems (`viewport.js`) (+7 more)

### Community 61 - "functions"
Cohesion: 0.17
Nodes (11): maxDuration, maxDuration, maxDuration, maxDuration, crons, functions, api/cron/tick.js, api/gemini.js (+3 more)

### Community 62 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 63 - "notificationService.js"
Cohesion: 0.13
Nodes (20): attemptsKey(), checkAndNotifyOverdueReminders(), cooldownKey(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), QUOTA_STATUSES, readJson() (+12 more)

### Community 64 - "HistoryLogs.jsx"
Cohesion: 0.28
Nodes (17): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), ScanDetailModal(), ScanningHistoryLogs() (+9 more)

### Community 65 - "scanToGarden.test.js"
Cohesion: 0.38
Nodes (9): catalogIdForSpecies(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields(), parseFrequencyDays(), toHealthStatus(), userPlantIdForScan() (+1 more)

### Community 66 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 67 - "PlantDetail.jsx"
Cohesion: 0.19
Nodes (11): ConfirmDialog(), PlantActionMenu(), EditPlantDialog(), usePlantLifecycleActions(), fetchUserPlantById(), PlantPlaceholder(), StagePill(), TABS (+3 more)

### Community 68 - "DiagnosticScan.jsx"
Cohesion: 0.30
Nodes (9): BentoGridTips(), ScanHistory(), ScanThumb(), DiagnosticScan(), fetchScanHistory(), AnnotatedImage(), DiscolorationCard(), SEVERITY_STYLE (+1 more)

### Community 69 - "GrowthJourney.jsx"
Cohesion: 0.35
Nodes (10): DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), PlantSelectorCard(), StatChip(), Toast(), GrowthJourney() (+2 more)

### Community 70 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

### Community 71 - "AuthProvider"
Cohesion: 0.40
Nodes (10): AuthProvider(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle(), register(), sendPasswordReset() (+2 more)

### Community 73 - "SafeAvatar"
Cohesion: 0.42
Nodes (6): getInitials(), Photo(), SafeAvatar(), Avatar(), ProfileModal(), updateUserProfile()

### Community 74 - "PlantRow.jsx"
Cohesion: 0.57
Nodes (5): PlantRow(), careLevel(), sunlightLabel(), CareBadge(), SunBadge()

### Community 75 - "useScanSession.js"
Cohesion: 0.26
Nodes (9): clearCacheStorage(), readCache(), useScanCache(), writeCache(), userFacingScanError(), useScanSession(), runAnalysisPipeline(), savePlantAnalysis() (+1 more)

### Community 76 - "Plantseeder.js"
Cohesion: 0.53
Nodes (4): plantsData, normalizeName(), seedPlants(), slugify()

### Community 78 - "DiagnosticScan/components/index.js"
Cohesion: 0.18
Nodes (8): AnalysisSection(), AnalysisSkeleton(), InfoRow(), Pill(), PlantAnalysisCard(), ScanSuccessModal(), getDifficultyConfig(), getStatusConfig()

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `GrowthJourney/components/index.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `LiveScanner.jsx`, `TaskManagerService.js`, `react`, `DashboardServices.js`, `pushClient.js`, `firebase.js`, `CameraSheet.jsx`, `Profile.jsx`, `AddReminderModal.jsx`, `useScanSession.js`, `TipSlider.jsx`, `JournalLogBook.jsx`, `GardenDashboard.jsx`, `phoneNotify.js`, `PlantIdResultPanle.jsx`, `dependencies`, `plantProblems.js`, `Topbar`, `algorithms/plantLifecycle.js`, `DailyCare.jsx`, `AskPlantAid.jsx`, `TaskItem.jsx`, `PlantDetailService.js`, `src/components/index.js`, `useAuth`, `HistoryLogs.jsx`, `PlantDetail.jsx`, `DiagnosticScan.jsx`, `GrowthJourney.jsx`, `SafeAvatar`, `PlantRow.jsx`, `DiagnosticScan/components/index.js`?**
  _High betweenness centrality (0.171) - this node is a cross-community bridge._
- **Are the 14 inferred relationships involving `isPlantActive()` (e.g. with `activePlants()` and `decideWeatherActions()`) actually correct?**
  _`isPlantActive()` has 14 INFERRED edges - model-reasoned connections that need verification._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11382113821138211 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `VideoRecommendations.jsx`, `UpcomingService.js`, `LiveScanner.jsx`, `TaskManagerService.js`, `DashboardServices.js`, `pushClient.js`, `firebase.js`, `CameraSheet.jsx`, `Profile.jsx`, `AddReminderModal.jsx`, `useScanSession.js`, `TipSlider.jsx`, `JournalLogBook.jsx`, `GardenDashboard.jsx`, `phoneNotify.js`, `PlantIdResultPanle.jsx`, `react-icons`, `dependencies`, `plantProblems.js`, `Topbar`, `DailyCare.jsx`, `AskPlantAid.jsx`, `TaskItem.jsx`, `PlantDetailService.js`, `src/components/index.js`, `useAuth`, `growthAssessment.js`, `HistoryLogs.jsx`, `PlantDetail.jsx`, `DiagnosticScan.jsx`, `GrowthJourney.jsx`, `SafeAvatar`, `useScanSession.js`, `DiagnosticScan/components/index.js`?**
  _High betweenness centrality (0.140) - this node is a cross-community bridge._
- **Should `GrowthJourney/components/index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13538461538461538 - nodes in this community are weakly interconnected._
- **Why does `isPlantActive()` connect `plantLifecycle.test.js` to `UpcomingService.js`, `plantLifecycle.test.js`, `algorithms/plantLifecycle.js`, `TaskManagerService.js`, `DashboardServices.js`, `firebase.js`, `GardenService.js`, `push.js`, `offlineStore.js`, `tick.test.js`, `_lib/tick.js`, `GrowthJourneyService.js`, `GardenDashboard.jsx`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `VideoRecommendations.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07993197278911565 - nodes in this community are weakly interconnected._
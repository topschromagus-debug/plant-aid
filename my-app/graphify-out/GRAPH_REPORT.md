# Graph Report - my-app  (2026-12-12)

## Corpus Check
- 355 files · ~201,109 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1754 nodes · 5025 edges · 74 communities (71 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `07826c62`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- _lib/tick.js
- growthAssessment.js
- TipSlider.jsx
- GrowthJourneyService.js
- weatherScheduling.js
- LiveScanner.jsx
- youtube.test.js
- TaskManagement.jsx
- pushClient.js
- package.json
- fillImages.mjs
- careSchedule.js
- geminiIdentifyFallback.js
- push.js
- proxies.test.js
- HistoryLogs.jsx
- weatherAdapt.js
- DashboardServices.js
- GrowthJourney/components/index.js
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
- phoneNotify.js
- offlineStore.js
- PlantAnalysis.js
- ReminderService.js
- useAuth
- DiagnosticScan.jsx
- PlantIdResultPanle.jsx
- build-ph-locations.cjs
- Topbar
- autoSave.js
- ThemeContext.jsx
- JournalEntryService.js
- firebase
- plantProblems.js
- readState.test.js
- Register.jsx
- JournalLogBook.jsx
- cron/tick.js
- devDependencies
- AuthContext.jsx
- scanPhotos.js
- Profile.jsx
- Diagnostic.js
- CameraSheet.jsx
- responsive-audit.mjs
- DailyCare.jsx
- PlantStatusStrip.jsx
- healthAssessment.js
- ScanProgress.jsx
- useScanCache
- functions
- vite.config.js
- AuthProvider
- scanToGarden.test.js
- PlantAid algorithms
- react
- Deployment, setup and verification status
- remoteThenLocalDoc
- formatConfidence
- scripts
- React + Vite
- Plantseeder.js
- SucessModal.jsx

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 145 edges
2. `react` - 101 edges
3. `useAuth()` - 59 edges
4. `Topbar()` - 36 edges
5. `firebase` - 36 edges
6. `remoteThenLocal()` - 35 edges
7. `db` - 34 edges
8. `react-router-dom` - 33 edges
9. `FullPageLoader()` - 29 edges
10. `GrowthJourney()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Capture gating (Quick Capture and Diagnostic Scanner)` --references--> `runScanPipeline()`  [INFERRED]
  docs/ALGORITHMS.md → src/pages/DiagnosticScan/services/Diagnostic.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  REVISIONS_DEC16.md → src/pages/DashboardToday/services/DashboardServices.js
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  REVISIONS_DEC16.md → src/service/careSchedule.js
- `1. Plant localization and framing guidance` --references--> `evaluateFraming()`  [INFERRED]
  docs/ALGORITHMS.md → src/algorithms/framing.js
- `1. Plant localization and framing guidance` --references--> `locatePlant()`  [INFERRED]
  docs/ALGORITHMS.md → src/algorithms/plantLocalizer.js

## Import Cycles
- 2-file cycle: `src/pages/JournalLogBook/components/EntryModal.jsx -> src/pages/JournalLogBook/components/index.js -> src/pages/JournalLogBook/components/EntryModal.jsx`
- 2-file cycle: `src/pages/GrowthJourney/components/GrowthTimeline.jsx -> src/pages/GrowthJourney/components/index.js -> src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 2-file cycle: `src/pages/TipSlider/components/AllTipsGrid.jsx -> src/pages/TipSlider/components/index.js -> src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `src/components/CameraSheet.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`
- 2-file cycle: `src/pages/Setting/components/HelpModal.jsx -> src/pages/Setting/components/index.js -> src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `src/pages/Setting/components/DeveloperModal.jsx -> src/pages/Setting/components/index.js -> src/pages/Setting/components/DeveloperModal.jsx`
- 3-file cycle: `src/components/CameraSheet.jsx -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`
- 4-file cycle: `src/components/QuickResult.jsx -> src/pages/DiagnosticScan/components/index.js -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/QuickResult.jsx`
- 4-file cycle: `src/components/CameraSheet.jsx -> src/pages/DiagnosticScan/components/index.js -> src/pages/DiagnosticScan/components/ScannerViewport.jsx -> src/components/index.js -> src/components/CameraSheet.jsx`

## Communities (74 total, 3 thin omitted)

### Community 0 - "_lib/tick.js"
Cohesion: 0.11
Nodes (25): dispatchPush(), emit(), localHour(), MAX_PUSH_ATTEMPTS, retryPending(), WEATHER_FRESH_MS, classifyFcmError(), clean() (+17 more)

### Community 1 - "growthAssessment.js"
Cohesion: 0.24
Nodes (10): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index(), lateral() (+2 more)

### Community 2 - "TipSlider.jsx"
Cohesion: 0.08
Nodes (36): PlantThumb(), EmptyState(), GardenBadge(), getPageItems(), Pagination(), PlantRow(), Toast(), CATEGORIES (+28 more)

### Community 3 - "GrowthJourneyService.js"
Cohesion: 0.16
Nodes (28): getActiveUserId(), DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), PlantSelectorCard(), StatChip(), Toast() (+20 more)

### Community 4 - "weatherScheduling.js"
Cohesion: 0.11
Nodes (25): CHECK_INTERVAL_OPTIONS, checkIntervalMinutes(), dayNumber(), daysBetweenKeys(), daysSinceLastWatered(), decideWeatherActions(), DEFAULT_CHECK_MINUTES, environmentRules() (+17 more)

### Community 5 - "LiveScanner.jsx"
Cohesion: 0.10
Nodes (40): ANGLE_GUIDES, devicePitchGuidance(), GUIDE_LIMITS, LARGE_PLANT_STEPS, PROFILE_ORDER, PURPOSE_ORDER, recommendedDistanceLabel(), SCAN_PROFILES (+32 more)

### Community 6 - "youtube.test.js"
Cohesion: 0.07
Nodes (57): handler(), AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight (+49 more)

### Community 7 - "TaskManagement.jsx"
Cohesion: 0.14
Nodes (24): ActivePrescriptions(), MobileNav(), StatBar(), TaskItem(), TaskModal(), h(), Toast(), CATEGORIES (+16 more)

### Community 8 - "pushClient.js"
Cohesion: 0.07
Nodes (60): KIND_PREF, NotificationSoundController(), safePath(), NotificationsModal(), NotificationSoundSetting(), buildRows(), clock(), describeTest() (+52 more)

### Community 9 - "package.json"
Cohesion: 0.08
Nodes (31): dependencies, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8, material-symbols@^0.44.11, @mui/icons-material@^9.0.1 (+23 more)

### Community 10 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 11 - "careSchedule.js"
Cohesion: 0.06
Nodes (62): lookup, AskPlantAid(), BotanicalSpecsView(), CarePlanCard(), CareRemindersView(), JournalLogsView(), ProgressView(), StagePill() (+54 more)

### Community 12 - "geminiIdentifyFallback.js"
Cohesion: 0.32
Nodes (11): assessPlantHealthWithGemini(), asText(), buildImageParts(), clamp01(), HEALTH_PROMPT, IDENTIFICATION_PROMPT, identifyPlantWithGeminiFallback(), NO_HEALTH (+3 more)

### Community 13 - "push.js"
Cohesion: 0.13
Nodes (25): describeUserAgent(), allowedDelays(), BASE_DELAYS, COOLDOWN_MS, cooldownReason(), dispatchTest(), expireIfStale(), iso() (+17 more)

### Community 14 - "proxies.test.js"
Cohesion: 0.15
Nodes (14): newStats(), runTick(), weatherForCell(), clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather() (+6 more)

### Community 15 - "HistoryLogs.jsx"
Cohesion: 0.17
Nodes (19): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), FILTERS, STATUS_THEMES (+11 more)

### Community 16 - "weatherAdapt.js"
Cohesion: 0.19
Nodes (23): processUser(), adjustmentRecord(), buildWeatherInput(), dailyWeatherSummary(), dayKey(), rainAssessment(), summarizeCurrent(), summarizeForecastDays() (+15 more)

### Community 17 - "DashboardServices.js"
Cohesion: 0.05
Nodes (70): devs, DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), cacheLocation() (+62 more)

### Community 18 - "GrowthJourney/components/index.js"
Cohesion: 0.14
Nodes (10): HealthBadge(), PlantHeroCard(), StageDot(), StageHistoryPanel(), StageLogEntry(), StageRow(), FALLBACK_IMAGE, HEALTH_STYLES (+2 more)

### Community 19 - "evaluateFraming"
Cohesion: 0.19
Nodes (16): boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox(), summarizeQualityForStorage(), framingThresholds(), getProfile() (+8 more)

### Community 20 - "useScanSession.js"
Cohesion: 0.17
Nodes (15): App(), realGUM, WebcamCapture(), userFacingScanError(), useScanSession(), convertToJpeg(), fileToPlantIdBase64(), acceptImageFiles() (+7 more)

### Community 21 - "VideoRecommendations.jsx"
Cohesion: 0.16
Nodes (18): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), fetchVideoRecommendations() (+10 more)

### Community 22 - "GardenService.js"
Cohesion: 0.20
Nodes (13): remoteThenLocal(), computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchTodayReminders(), fetchUserPlants(), inferSunlightKey(), loadGardenDashboard() (+5 more)

### Community 23 - "UpcomingService.js"
Cohesion: 0.09
Nodes (24): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, HeroSection(), TimelineItem(), Toast(), UpcomingPanel() (+16 more)

### Community 24 - "cvAlgorithms.test.js"
Cohesion: 0.17
Nodes (19): ious, r, rows, scene(), spotted(), garden(), bboxIou(), blur() (+11 more)

### Community 25 - "imageQuality.js"
Cohesion: 0.20
Nodes (16): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+8 more)

### Community 26 - "GardenDashboard.jsx"
Cohesion: 0.25
Nodes (12): CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), QuickActions(), StatCards(), GardenDashboard(), completeReminder() (+4 more)

### Community 27 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 28 - "locatePlant"
Cohesion: 0.21
Nodes (21): CAUTIONS, classify(), DISCOLOR_CONFIG, DISCOLOR_VERSION, measureDiscoloration(), clamp(), close(), connectedComponents() (+13 more)

### Community 29 - "phoneNotify.js"
Cohesion: 0.18
Nodes (19): formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, serverPushActive(), usePhoneReminders(), askPhoneNotifications() (+11 more)

### Community 30 - "offlineStore.js"
Cohesion: 0.25
Nodes (25): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+17 more)

### Community 31 - "PlantAnalysis.js"
Cohesion: 0.16
Nodes (19): GEMINI_MODELS, buildGeminiPrompt(), callGeminiApi(), discoverModels(), modelTracker, runAnalysisPipeline(), savePlantAnalysis(), tryModel() (+11 more)

### Community 32 - "ReminderService.js"
Cohesion: 0.15
Nodes (16): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), deleteReminder(), fetchAllReminders() (+8 more)

### Community 33 - "useAuth"
Cohesion: 0.12
Nodes (23): @emailjs/browser@^4.4.1, @emailjs/browser, react-router-dom, App(), FeedbackModal(), ProfileDropdown(), NotFound(), ProtectedRoute() (+15 more)

### Community 34 - "DiagnosticScan.jsx"
Cohesion: 0.17
Nodes (16): BentoGridTips(), ScanHistory(), ScanThumb(), DiagnosticScan(), fetchScanHistory(), addDetailedStageLog(), AnnotatedImage(), DiscolorationCard() (+8 more)

### Community 35 - "PlantIdResultPanle.jsx"
Cohesion: 0.18
Nodes (8): PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, AnalysisSection(), AnalysisSkeleton(), InfoRow(), Pill(), PlantAnalysisCard(), getDifficultyConfig()

### Community 36 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 37 - "Topbar"
Cohesion: 0.18
Nodes (15): MobileSectionNav(), SectionHeader(), FullPageLoader(), METHOD_CONFIG, NAV_ITEMS, Topbar(), TYPE_CONFIG, subscribeLoginHistory() (+7 more)

### Community 38 - "autoSave.js"
Cohesion: 0.31
Nodes (8): ScanTips(), saveScanToGarden(), addPlantToCatalog(), findPlantByName(), isAutoSaveEnabled(), linkScan(), plantDocIdForScan(), saveScanToCollection()

### Community 39 - "ThemeContext.jsx"
Cohesion: 0.23
Nodes (11): getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider(), useTheme(), AppearanceCard() (+3 more)

### Community 40 - "JournalEntryService.js"
Cohesion: 0.39
Nodes (6): EntryModal(), ImageDropzone(), PlantSelector(), getTodayLabel(), publishJournalEntry(), validateEntry()

### Community 41 - "firebase"
Cohesion: 0.38
Nodes (5): firebase, AddSpecimenModal(), FALLBACK_IMAGE, GROWTH_STAGES, fetchPlantCatalog()

### Community 42 - "plantProblems.js"
Cohesion: 0.23
Nodes (15): TONES, PlantProblemPanel(), createFollowUpTask(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS (+7 more)

### Community 43 - "readState.test.js"
Cohesion: 0.13
Nodes (20): attemptsKey(), checkAndNotifyOverdueReminders(), cooldownKey(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), QUOTA_STATUSES, readJson() (+12 more)

### Community 44 - "Register.jsx"
Cohesion: 0.27
Nodes (12): VerifyEmailModal(), Register(), SuccessModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode() (+4 more)

### Community 45 - "JournalLogBook.jsx"
Cohesion: 0.14
Nodes (10): react-icons, NotificationsDropdown(), DeleteModal(), EmptyState(), JournalCard(), Toast(), JournalLogbook(), fetchUserPlantsForSelector() (+2 more)

### Community 46 - "cron/tick.js"
Cohesion: 0.20
Nodes (14): authorizedCron(), handler(), AdminConfigError, getAdminDb(), readServiceAccount(), b64urlLen(), cleanEnv(), createAdminStore() (+6 more)

### Community 47 - "devDependencies"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, @types/react-dom@^19.2.3 (+7 more)

### Community 48 - "AuthContext.jsx"
Cohesion: 0.21
Nodes (5): app, db, firebaseConfig, CHILD_COLLECTIONS, tipsData

### Community 49 - "scanPhotos.js"
Cohesion: 0.43
Nodes (6): compressPhoto(), encode(), loadImage(), PHOTO_MAX_DIM, savePlantPhoto(), THUMB_MAX_DIM

### Community 50 - "Profile.jsx"
Cohesion: 0.16
Nodes (17): getInitials(), Photo(), SafeAvatar(), Avatar(), EditableField(), PasswordSection(), StatCard(), Toast() (+9 more)

### Community 51 - "Diagnostic.js"
Cohesion: 0.19
Nodes (14): SCAN_CONFIG_VERSION, auth, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult() (+6 more)

### Community 52 - "CameraSheet.jsx"
Cohesion: 0.19
Nodes (13): VIEW_MODES, CameraSheet(), ErrorState(), PhotoModeModal(), ScanningState(), BatchThumb(), ScannerViewport(), ORGANS (+5 more)

### Community 53 - "responsive-audit.mjs"
Cohesion: 0.08
Nodes (23): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+15 more)

### Community 54 - "DailyCare.jsx"
Cohesion: 0.33
Nodes (8): CalendarCard(), DailyCare(), SeeMoreToggle(), UpcomingTasks(), formatDate(), formatTime(), reminderBadgeClass(), ReminderIcon()

### Community 55 - "PlantStatusStrip.jsx"
Cohesion: 0.53
Nodes (5): followUpDue(), currentPlace(), PLACES, PlantStatusStrip(), toDate()

### Community 56 - "healthAssessment.js"
Cohesion: 0.20
Nodes (14): 4. Validation of structured AI findings, corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou() (+6 more)

### Community 57 - "ScanProgress.jsx"
Cohesion: 0.36
Nodes (8): buildDiscolorationSeries(), CLOSEUP(), compareScans(), PROGRESS_THRESHOLDS, PROGRESS_VERSION, toDate(), ScanProgress(), toScanRecord()

### Community 58 - "useScanCache"
Cohesion: 0.70
Nodes (4): clearCacheStorage(), readCache(), useScanCache(), writeCache()

### Community 61 - "functions"
Cohesion: 0.17
Nodes (10): maxDuration, maxDuration, maxDuration, maxDuration, crons, api/cron/tick.js, api/gemini.js, api/plantid.js (+2 more)

### Community 62 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 63 - "AuthProvider"
Cohesion: 0.35
Nodes (11): AuthProvider(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle(), logout(), register() (+3 more)

### Community 64 - "scanToGarden.test.js"
Cohesion: 0.38
Nodes (9): catalogIdForSpecies(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields(), parseFrequencyDays(), toHealthStatus(), userPlantIdForScan() (+1 more)

### Community 65 - "PlantAid algorithms"
Cohesion: 0.09
Nodes (17): 1. Plant localization and framing guidance, 2. Image-quality assessment, 3. Leaf discoloration measurement, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Camera viewport, guide and coordinate systems (`viewport.js`), Capture gating (Quick Capture and Diagnostic Scanner) (+9 more)

### Community 66 - "react"
Cohesion: 0.14
Nodes (14): react, Footer(), MobileNav(), NavButton(), NotificationsPopup(), NAV_ITEMS, HealthBadge(), MyPlantsStrip() (+6 more)

### Community 67 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 70 - "remoteThenLocalDoc"
Cohesion: 0.21
Nodes (12): remoteThenLocalDoc(), fetchPlantById(), fetchUserPlantById(), fetchScanById(), createJournal(), deleteJournal(), deleteJournalWithImage(), fetchJournalById() (+4 more)

### Community 72 - "formatConfidence"
Cohesion: 0.27
Nodes (9): NotPlantState(), QuickResult(), MIN_CONFIDENT_PROBABILITY, ConfidenceBar(), LeafConditionCard(), NotAPlantCard(), PlantIdResultPanel(), formatConfidence() (+1 more)

### Community 73 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 75 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

### Community 77 - "Plantseeder.js"
Cohesion: 0.53
Nodes (4): plantsData, normalizeName(), seedPlants(), slugify()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `JournalLogBook.jsx` to `TipSlider.jsx`, `GrowthJourneyService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `careSchedule.js`, `HistoryLogs.jsx`, `DashboardServices.js`, `GrowthJourney/components/index.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `GardenDashboard.jsx`, `phoneNotify.js`, `ReminderService.js`, `useAuth`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `Topbar`, `ThemeContext.jsx`, `JournalEntryService.js`, `firebase`, `plantProblems.js`, `Register.jsx`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `react`, `formatConfidence`, `SucessModal.jsx`?**
  _High betweenness centrality (0.190) - this node is a cross-community bridge._
- **Should `_lib/tick.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11290322580645161 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `TipSlider.jsx`, `GrowthJourneyService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `careSchedule.js`, `HistoryLogs.jsx`, `DashboardServices.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `GardenService.js`, `UpcomingService.js`, `GardenDashboard.jsx`, `phoneNotify.js`, `ReminderService.js`, `useAuth`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `Topbar`, `autoSave.js`, `ThemeContext.jsx`, `JournalEntryService.js`, `firebase`, `plantProblems.js`, `Register.jsx`, `JournalLogBook.jsx`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `PlantStatusStrip.jsx`, `ScanProgress.jsx`, `useScanCache`, `formatConfidence`?**
  _High betweenness centrality (0.146) - this node is a cross-community bridge._
- **Should `TipSlider.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07727272727272727 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase` to `TipSlider.jsx`, `GrowthJourneyService.js`, `TaskManagement.jsx`, `pushClient.js`, `package.json`, `careSchedule.js`, `HistoryLogs.jsx`, `weatherAdapt.js`, `DashboardServices.js`, `GardenService.js`, `UpcomingService.js`, `offlineStore.js`, `PlantAnalysis.js`, `ReminderService.js`, `useAuth`, `DiagnosticScan.jsx`, `autoSave.js`, `JournalEntryService.js`, `readState.test.js`, `AuthContext.jsx`, `scanPhotos.js`, `Profile.jsx`, `Diagnostic.js`, `PlantStatusStrip.jsx`, `ScanProgress.jsx`, `remoteThenLocalDoc`, `PlantTip.js`, `Plantseeder.js`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `weatherScheduling.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10873440285204991 - nodes in this community are weakly interconnected._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09948979591836735 - nodes in this community are weakly interconnected._
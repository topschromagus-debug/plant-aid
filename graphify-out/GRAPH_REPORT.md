# Graph Report - PlantAid  (2026-12-12)

## Corpus Check
- 350 files · ~185,566 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1756 nodes · 4736 edges · 80 communities (71 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 48 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3dc0cd07`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- youtube.test.js
- GrowthJourney/components/index.js
- youtubeService.js
- UpcomingService.js
- LiveScanner.jsx
- cvAlgorithms.test.js
- JournalLogBook.jsx
- fillImages.mjs
- responsive-audit.mjs
- Diagnostic.js
- react-icons
- react
- DashboardServices.js
- discoloration.js
- Settings.jsx
- firebase.js
- offlineStore.js
- careLogic.js
- PlantAid – System Revisions (para sa Dec 16)
- CameraSheet.jsx
- Profile.jsx
- TipSlider.jsx
- ReminderService.js
- frameAnalyzer.js
- Setting.js
- Register.jsx
- build-ph-locations.cjs
- VideoRecommendations.jsx
- imageQuality.js
- GrowthJourneyService.js
- GardenDashboard.jsx
- plantaid-tick.yml
- PlantIdResultPanle.jsx
- season.js
- dependencies
- PlantDetail.jsx
- plantProblems.js
- GrowthJourney.jsx
- pushClient.js
- cron/tick.js
- growthAssessment.js
- TaskManagerService.js
- PlantDetailService.js
- DailyCare.jsx
- Weather-Insight.jsx
- _lib/tick.js
- ForgotPassword.jsx
- GardenService.js
- push.js
- tick.test.js
- devDependencies
- DiagnosticScan.jsx
- ThemeContext.jsx
- vite.config.js
- CareRemindersView.jsx
- Topbar
- useAuth
- autoSave.js
- package.json
- functions
- Deployment, setup and verification status
- notificationService.js
- HistoryLogs.jsx
- youtubeClient.js
- scripts
- CareScheduleList.jsx
- React + Vite
- ScanHistory.jsx
- proxies.test.js
- AuthProvider
- sunlightLabel
- PlantDirectory.jsx
- StageLogEntry.jsx
- ScanSuccessModal
- ScanTips.jsx

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 144 edges
2. `react` - 98 edges
3. `useAuth()` - 59 edges
4. `firebase` - 37 edges
5. `remoteThenLocal()` - 35 edges
6. `Topbar()` - 34 edges
7. `react-router-dom` - 34 edges
8. `db` - 34 edges
9. `LiveScanner()` - 28 edges
10. `getActiveUserId()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/service/careSchedule.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/pages/DashboardToday/services/DashboardServices.js
- `1. Plant localization and framing guidance` --references--> `locatePlant()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/plantLocalizer.js
- `4. Validation of structured AI findings` --references--> `crossCheckWithMeasurement()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/healthAssessment.js
- `1. Plant localization and framing guidance` --references--> `FeedbackStabilizer`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/framing.js

## Import Cycles
- 2-file cycle: `my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx -> my-app/src/pages/GrowthJourney/components/index.js -> my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/HelpModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/DeveloperModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `my-app/src/pages/TipSlider/components/AllTipsGrid.jsx -> my-app/src/pages/TipSlider/components/index.js -> my-app/src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 3-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/QuickResult.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/QuickResult.jsx`

## Communities (80 total, 9 thin omitted)

### Community 0 - "youtube.test.js"
Cohesion: 0.13
Nodes (24): AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight, resetForTests() (+16 more)

### Community 1 - "GrowthJourney/components/index.js"
Cohesion: 0.16
Nodes (8): HealthBadge(), PlantHeroCard(), StageDot(), StageRow(), FALLBACK_IMAGE, HEALTH_STYLES, STAGE_ICONS, GROWTH_STAGES

### Community 2 - "youtubeService.js"
Cohesion: 0.36
Nodes (8): auth, fetchVideoRecommendations(), inflight, readSession(), request(), sanitize(), writeSession(), isValidVideoId()

### Community 3 - "UpcomingService.js"
Cohesion: 0.09
Nodes (26): MobileSectionNav(), AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, HeroSection(), TimelineItem(), Toast() (+18 more)

### Community 4 - "LiveScanner.jsx"
Cohesion: 0.09
Nodes (48): ANGLE_GUIDES, devicePitchGuidance(), framingThresholds(), getProfile(), getPurpose(), GUIDE_LIMITS, LARGE_PLANT_STEPS, PROFILE_ORDER (+40 more)

### Community 5 - "cvAlgorithms.test.js"
Cohesion: 0.16
Nodes (17): ious, r, rows, scene(), spotted(), scene(), bboxIou(), blur() (+9 more)

### Community 6 - "JournalLogBook.jsx"
Cohesion: 0.17
Nodes (17): DeleteModal(), EmptyState(), EntryModal(), JournalCard(), Toast(), JournalLogbook(), fetchUserPlantsForSelector(), getTodayLabel() (+9 more)

### Community 7 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 8 - "responsive-audit.mjs"
Cohesion: 0.07
Nodes (24): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+16 more)

### Community 9 - "Diagnostic.js"
Cohesion: 0.05
Nodes (65): 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Evaluation, Outside capabilities (not PlantAid algorithms) (+57 more)

### Community 10 - "react-icons"
Cohesion: 0.07
Nodes (3): NotificationsDropdown(), PlantSelector(), react-icons

### Community 11 - "react"
Cohesion: 0.13
Nodes (5): ProfileDropdown(), NAV_ITEMS, logout(), TasksHeader(), react

### Community 12 - "DashboardServices.js"
Cohesion: 0.16
Nodes (17): clearHomeLocation(), fetchFromProvider(), fetchIPLocation(), fetchRecentJournals(), fetchTodayReminders(), fetchUpcomingReminders(), fetchUserPlants(), geocodePHPlace() (+9 more)

### Community 13 - "discoloration.js"
Cohesion: 0.18
Nodes (23): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), summarizeQualityForStorage(), clamp(), close(), connectedComponents() (+15 more)

### Community 14 - "Settings.jsx"
Cohesion: 0.16
Nodes (7): devs, DeveloperModal(), HelpModal(), LogoutModal(), Modal(), TermsModal(), signOutUser()

### Community 15 - "firebase.js"
Cohesion: 0.13
Nodes (13): db, firebaseConfig, AddSpecimenModal(), FALLBACK_IMAGE, GROWTH_STAGES, fetchPlantCatalog(), CHILD_COLLECTIONS, plantsData (+5 more)

### Community 16 - "offlineStore.js"
Cohesion: 0.23
Nodes (25): createDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError(), isOnline() (+17 more)

### Community 17 - "careLogic.js"
Cohesion: 0.14
Nodes (28): inferSunlightKey(), mapAnalysisToCatalogFields(), addDays(), atCareHour(), buildCareTasks(), CARE_HOUR, firstCareTime(), isRainToday() (+20 more)

### Community 18 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 19 - "CameraSheet.jsx"
Cohesion: 0.16
Nodes (17): VIEW_MODES, CameraSheet(), ErrorState(), ScanningState(), BatchThumb(), ScannerViewport(), runAnalysisPipeline(), ORGANS (+9 more)

### Community 20 - "Profile.jsx"
Cohesion: 0.27
Nodes (7): Profile(), changePassword(), fetchUserProfile(), fetchUserStats(), formatMemberSince(), getInitials(), updateDisplayName()

### Community 21 - "TipSlider.jsx"
Cohesion: 0.15
Nodes (19): PlantThumb(), PlantRow(), addPlantToGarden(), careLevel(), fetchAddedPlantIdSet(), fetchAllPlants(), fetchUserPlantsByUser(), inferCategory() (+11 more)

### Community 22 - "ReminderService.js"
Cohesion: 0.15
Nodes (15): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), fetchAllReminders(), fetchTodayReminders() (+7 more)

### Community 23 - "frameAnalyzer.js"
Cohesion: 0.19
Nodes (13): 1. Plant localization and framing guidance, Camera viewport, guide and coordinate systems (`viewport.js`), boxIntersectionArea(), evaluateFraming(), FEEDBACK_MESSAGES, FeedbackStabilizer, FRAMING_CONFIG, FRAMING_VERSION (+5 more)

### Community 24 - "Setting.js"
Cohesion: 0.07
Nodes (39): App(), realGUM, getInitials(), Photo(), SafeAvatar(), WebcamCapture(), userFacingScanError(), useScanSession() (+31 more)

### Community 25 - "Register.jsx"
Cohesion: 0.26
Nodes (12): VerifyEmailModal(), Register(), SuccessModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode() (+4 more)

### Community 26 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 27 - "VideoRecommendations.jsx"
Cohesion: 0.06
Nodes (28): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), MIN_CONFIDENT_PROBABILITY (+20 more)

### Community 28 - "imageQuality.js"
Cohesion: 0.19
Nodes (17): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+9 more)

### Community 29 - "GrowthJourneyService.js"
Cohesion: 0.17
Nodes (22): deleteDocOnlineFirst(), getActiveUserId(), remoteThenLocalDoc(), fetchPlantById(), fetchUserPlantById(), addStageLog(), deleteStageLog(), fetchMasterPlant() (+14 more)

### Community 30 - "GardenDashboard.jsx"
Cohesion: 0.20
Nodes (6): FeaturedPlantCard(), PlantListModal(), PlantThumb(), GardenDashboard(), completeReminder(), uncompleteReminder()

### Community 31 - "plantaid-tick.yml"
Cohesion: 0.11
Nodes (18): concurrency, cancel-in-progress, group, CRON_SECRET, PLANTAID_URL, jobs, tick, name (+10 more)

### Community 33 - "PlantIdResultPanle.jsx"
Cohesion: 0.21
Nodes (7): NotPlantState(), QuickResult(), LeafConditionCard(), NotAPlantCard(), PlantIdResultPanel(), formatConfidence(), getHealthConfig()

### Community 34 - "season.js"
Cohesion: 0.19
Nodes (18): cacheLocation(), fetchWeather(), getBotanicalInsight(), getUserLocation(), readCachedLocation(), COUNTRY_SEASONS, getSeason(), getSeasonalTip() (+10 more)

### Community 35 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, @emailjs/browser@^4.4.1, @emotion/react@^11.14.0, firebase@^12.14.0, material-symbols@^0.44.11, @mui/icons-material@^9.0.1, @mui/material@^9.0.1, react@^19.2.6 (+11 more)

### Community 36 - "PlantDetail.jsx"
Cohesion: 0.24
Nodes (10): PlantPlaceholder(), ProgressView(), StagePill(), TABS, PlantDetails(), daysSincePlanted(), updateUserPlant(), findUserPlant() (+2 more)

### Community 37 - "plantProblems.js"
Cohesion: 0.24
Nodes (14): TONES, PlantProblemPanel(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS, pick() (+6 more)

### Community 38 - "GrowthJourney.jsx"
Cohesion: 0.30
Nodes (14): DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), PlantSelectorCard(), StatChip(), Toast(), GrowthJourney() (+6 more)

### Community 39 - "pushClient.js"
Cohesion: 0.06
Nodes (56): KIND_PREF, formatDate(), formatLoginDate(), METHOD_CONFIG, TYPE_CONFIG, app, serverPushActive(), NotificationsModal() (+48 more)

### Community 40 - "cron/tick.js"
Cohesion: 0.22
Nodes (13): authorizedCron(), handler(), AdminConfigError, getAdminDb(), getAdminMessaging(), readServiceAccount(), createAdminStore(), createFcmSender() (+5 more)

### Community 41 - "growthAssessment.js"
Cohesion: 0.17
Nodes (15): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index() (+7 more)

### Community 42 - "TaskManagerService.js"
Cohesion: 0.08
Nodes (22): getPageItems(), Pagination(), TaskItem(), TaskModal(), h(), CATEGORIES, CATEGORY_COLORS, TYPE_TO_CAT (+14 more)

### Community 43 - "PlantDetailService.js"
Cohesion: 0.21
Nodes (11): lookup, JournalLogsView(), addJournalEntry(), deleteJournalEntry(), fetchMasterPlant(), fetchPlantJournals(), fetchPlantReminderHistory(), fetchPlantReminders() (+3 more)

### Community 44 - "DailyCare.jsx"
Cohesion: 0.17
Nodes (15): Footer(), FullPageLoader(), CalendarCard(), DailyCare(), MyPlantsStrip(), PlantThumb(), UpcomingTasks(), DashboardToday() (+7 more)

### Community 45 - "Weather-Insight.jsx"
Cohesion: 0.24
Nodes (14): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), fetchForecast(), WeatherDayCard() (+6 more)

### Community 46 - "_lib/tick.js"
Cohesion: 0.07
Nodes (67): dispatchPush(), emit(), makeNotification(), MAX_PUSH_ATTEMPTS, newStats(), processUser(), retryPending(), runTick() (+59 more)

### Community 47 - "ForgotPassword.jsx"
Cohesion: 0.32
Nodes (8): EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep(), PasswordSection(), BY_CODE, friendlyError()

### Community 48 - "GardenService.js"
Cohesion: 0.26
Nodes (9): remoteThenLocal(), computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchTodayReminders(), fetchUserPlants(), loadGardenDashboard(), sortByCreatedDesc() (+1 more)

### Community 49 - "push.js"
Cohesion: 0.40
Nodes (15): handler(), fetchWithTimeout(), methodGuard(), readJson(), redact(), requireUser(), secret(), send() (+7 more)

### Community 50 - "tick.test.js"
Cohesion: 0.22
Nodes (8): clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), devs, setup(), T0

### Community 51 - "devDependencies"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, @types/react-dom@^19.2.3 (+7 more)

### Community 52 - "DiagnosticScan.jsx"
Cohesion: 0.17
Nodes (14): MobileNav(), clearCacheStorage(), readCache(), useScanCache(), writeCache(), DiagnosticScan(), fetchScanHistory(), addDetailedStageLog() (+6 more)

### Community 53 - "ThemeContext.jsx"
Cohesion: 0.25
Nodes (11): getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider(), useTheme(), AppearanceCard() (+3 more)

### Community 54 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 55 - "CareRemindersView.jsx"
Cohesion: 0.27
Nodes (13): CarePlanCard(), CareRemindersView(), completeReminder(), deleteReminder(), formatTime(), reminderTypeMeta(), buildCareGuidePrompt(), completeCareGuide() (+5 more)

### Community 56 - "Topbar"
Cohesion: 0.15
Nodes (14): Notification(), SectionHeader(), METHOD_CONFIG, NAV_ITEMS, Topbar(), TYPE_CONFIG, usePhoneReminders(), subscribeLoginHistory() (+6 more)

### Community 58 - "useAuth"
Cohesion: 0.15
Nodes (20): auth, q, App(), FeedbackModal(), NotificationSoundController(), safePath(), NotFound(), ProtectedRoute() (+12 more)

### Community 59 - "autoSave.js"
Cohesion: 0.24
Nodes (12): saveScanToGarden(), addPlantToCatalog(), isAutoSaveEnabled(), linkScan(), plantDocIdForScan(), saveScanToCollection(), compressPhoto(), encode() (+4 more)

### Community 60 - "package.json"
Cohesion: 0.15
Nodes (12): @emotion/styled@^11.14.1, firebase-admin@^14.6.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8, name, private, type, version (+4 more)

### Community 61 - "functions"
Cohesion: 0.20
Nodes (9): maxDuration, maxDuration, maxDuration, crons, functions, api/cron/tick.js, api/gemini.js, api/plantid.js (+1 more)

### Community 62 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 63 - "notificationService.js"
Cohesion: 0.13
Nodes (20): attemptsKey(), checkAndNotifyOverdueReminders(), cooldownKey(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), QUOTA_STATUSES, readJson() (+12 more)

### Community 64 - "HistoryLogs.jsx"
Cohesion: 0.16
Nodes (14): ScanLogCard(), FILTERS, STATUS_THEMES, ScanDetailModal(), ScanningHistoryLogs(), deleteScanRecord(), deriveStatusLabel(), deriveStatusType() (+6 more)

### Community 65 - "youtubeClient.js"
Cohesion: 0.32
Nodes (11): isValidVideoId(), blockedInPH(), clean(), fetchVideoDetails(), findVideos(), MAX_RESULTS, parseDuration(), QUOTA_REASONS (+3 more)

### Community 66 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 68 - "CareScheduleList.jsx"
Cohesion: 0.73
Nodes (4): CareScheduleList(), formatTime(), getReminderMeta(), isReminderDone()

### Community 70 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

### Community 73 - "proxies.test.js"
Cohesion: 0.20
Nodes (7): hits, resetRateForTests(), resetPlantIdCacheForTests(), genBody, img, KEYS, saved

### Community 74 - "AuthProvider"
Cohesion: 0.35
Nodes (11): AuthProvider(), clearError(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle(), register() (+3 more)

### Community 75 - "sunlightLabel"
Cohesion: 0.33
Nodes (8): AskPlantAid(), BotanicalSpecsView(), deriveBotanicalSpecs(), sunlightLabel(), ASK_EXAMPLES, askAboutPlant(), buildAskPrompt(), listText()

### Community 77 - "StageLogEntry.jsx"
Cohesion: 0.60
Nodes (3): StageHistoryPanel(), StageLogEntry(), formatTimestamp()

## Knowledge Gaps
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `GrowthJourney/components/index.js`, `UpcomingService.js`, `LiveScanner.jsx`, `JournalLogBook.jsx`, `react`, `DashboardServices.js`, `Settings.jsx`, `firebase.js`, `CameraSheet.jsx`, `Profile.jsx`, `TipSlider.jsx`, `ReminderService.js`, `Setting.js`, `Register.jsx`, `VideoRecommendations.jsx`, `GardenDashboard.jsx`, `PlantDirectory.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `PlantDetail.jsx`, `plantProblems.js`, `GrowthJourney.jsx`, `pushClient.js`, `TaskManagerService.js`, `PlantDetailService.js`, `DailyCare.jsx`, `Weather-Insight.jsx`, `ForgotPassword.jsx`, `DiagnosticScan.jsx`, `ThemeContext.jsx`, `CareRemindersView.jsx`, `Topbar`, `Settings.jsx`, `useAuth`, `package.json`, `HistoryLogs.jsx`, `Profile/components/index.js`, `CareScheduleList.jsx`, `GardenDashboard/components/index.js`, `ScanHistory.jsx`, `sunlightLabel`, `PlantDirectory.jsx`, `StageLogEntry.jsx`, `ScanSuccessModal`?**
  _High betweenness centrality (0.218) - this node is a cross-community bridge._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13368983957219252 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `UpcomingService.js`, `LiveScanner.jsx`, `JournalLogBook.jsx`, `react-icons`, `DashboardServices.js`, `Settings.jsx`, `firebase.js`, `CameraSheet.jsx`, `Profile.jsx`, `TipSlider.jsx`, `ReminderService.js`, `Setting.js`, `Register.jsx`, `VideoRecommendations.jsx`, `GardenDashboard.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `PlantDetail.jsx`, `plantProblems.js`, `GrowthJourney.jsx`, `pushClient.js`, `growthAssessment.js`, `TaskManagerService.js`, `PlantDetailService.js`, `DailyCare.jsx`, `Weather-Insight.jsx`, `_lib/tick.js`, `ForgotPassword.jsx`, `GardenService.js`, `DiagnosticScan.jsx`, `ThemeContext.jsx`, `CareRemindersView.jsx`, `Topbar`, `Settings.jsx`, `useAuth`, `package.json`, `HistoryLogs.jsx`, `Profile/components/index.js`, `ScanHistory.jsx`, `sunlightLabel`, `PlantDirectory.jsx`, `ScanTips.jsx`?**
  _High betweenness centrality (0.150) - this node is a cross-community bridge._
- **Should `UpcomingService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08859357696567 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `UpcomingService.js`, `JournalLogBook.jsx`, `Diagnostic.js`, `DashboardServices.js`, `offlineStore.js`, `careLogic.js`, `Profile.jsx`, `TipSlider.jsx`, `ReminderService.js`, `Setting.js`, `VideoRecommendations.jsx`, `GrowthJourneyService.js`, `dependencies`, `pushClient.js`, `growthAssessment.js`, `TaskManagerService.js`, `PlantDetailService.js`, `Weather-Insight.jsx`, `_lib/tick.js`, `GardenService.js`, `DiagnosticScan.jsx`, `Topbar`, `useAuth`, `autoSave.js`, `package.json`, `notificationService.js`, `HistoryLogs.jsx`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08650937689050212 - nodes in this community are weakly interconnected._
- **Should `fillImages.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
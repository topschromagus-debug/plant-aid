# Graph Report - PlantAid  (2026-12-12)

## Corpus Check
- 310 files · ~163,147 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1481 nodes · 4264 edges · 73 communities (70 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `30e6a831`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- youtube.test.js
- react-icons
- VideoRecommendations.jsx
- UpcomingService.js
- DiagnosticScan.jsx
- Diagnostic.js
- JournalLogBook.jsx
- fillImages.mjs
- scanProfiles.js
- PlantAnalysis.js
- HistoryLogs.jsx
- react
- DashboardServices.js
- cvAlgorithms.test.js
- Settings.jsx
- firebase.js
- offlineStore.js
- careLogic.js
- PlantAid – System Revisions (para sa Dec 16)
- phoneNotify.js
- Profile.jsx
- PlantService.js
- ReminderService.js
- notificationPolicy.js
- careSchedule.js
- Register.jsx
- build-ph-locations.cjs
- discoloration.js
- Topbar
- GrowthJourneyService.js
- GardenDashboard.jsx
- plantaid-tick.yml
- PlantDirectory.jsx
- PlantIdResultPanle.jsx
- season.js
- dependencies
- healthAssessment.js
- plantProblems.js
- GrowthJourney.jsx
- pushClient.js
- cron/tick.js
- growthAssessment.js
- imageQuality.js
- PlantDetailService.js
- DailyCare.jsx
- Weather-Insight.jsx
- weatherScheduling.js
- App.jsx
- GardenService.js
- PlantDetail.jsx
- tick.test.js
- devDependencies
- package.json
- ThemeContext.jsx
- vite.config.js
- weatherAdapt.js
- autoSave.js
- _lib/tick.js
- AuthProvider
- PlantAid algorithms
- weatherScheduling.test.js
- functions
- Deployment, setup and verification status
- notificationService.js
- stillAnalysis.js
- progressCompare.js
- scripts
- Plantseeder.js
- FeedbackStabilizer
- sunlightLabel
- React + Vite
- ScanHistory.jsx

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 137 edges
2. `react` - 89 edges
3. `useAuth()` - 54 edges
4. `firebase` - 35 edges
5. `Topbar()` - 35 edges
6. `remoteThenLocal()` - 35 edges
7. `react-router-dom` - 32 edges
8. `db` - 32 edges
9. `FullPageLoader()` - 29 edges
10. `getActiveUserId()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `4. Validation of structured AI findings` --references--> `crossCheckWithMeasurement()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/healthAssessment.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/pages/DashboardToday/services/DashboardServices.js
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/service/careSchedule.js
- `1. Plant localization and framing guidance` --references--> `evaluateFraming()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/framing.js
- `1. Plant localization and framing guidance` --references--> `locatePlant()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/plantLocalizer.js

## Import Cycles
- 2-file cycle: `my-app/src/pages/TipSlider/components/AllTipsGrid.jsx -> my-app/src/pages/TipSlider/components/index.js -> my-app/src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `my-app/src/pages/JournalLogBook/components/EntryModal.jsx -> my-app/src/pages/JournalLogBook/components/index.js -> my-app/src/pages/JournalLogBook/components/EntryModal.jsx`
- 2-file cycle: `my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx -> my-app/src/pages/GrowthJourney/components/index.js -> my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/HelpModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/DeveloperModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/QuickResult.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/QuickResult.jsx`

## Communities (73 total, 3 thin omitted)

### Community 0 - "youtube.test.js"
Cohesion: 0.07
Nodes (60): handler(), AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight (+52 more)

### Community 1 - "react-icons"
Cohesion: 0.07
Nodes (35): NotificationsDropdown(), HealthBadge(), PlantHeroCard(), StageDot(), StageHistoryPanel(), StageLogEntry(), StageRow(), FALLBACK_IMAGE (+27 more)

### Community 2 - "VideoRecommendations.jsx"
Cohesion: 0.07
Nodes (37): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), MIN_CONFIDENT_PROBABILITY (+29 more)

### Community 3 - "UpcomingService.js"
Cohesion: 0.09
Nodes (26): MobileSectionNav(), AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, HeroSection(), TimelineItem(), Toast() (+18 more)

### Community 4 - "DiagnosticScan.jsx"
Cohesion: 0.10
Nodes (30): CameraSheet(), ErrorState(), PhotoModeModal(), ScanningState(), ScanTips(), UploadPrompt(), BentoGridTips(), BatchThumb() (+22 more)

### Community 5 - "Diagnostic.js"
Cohesion: 0.12
Nodes (26): DISCOLOR_VERSION, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult(), runScanPipeline() (+18 more)

### Community 6 - "JournalLogBook.jsx"
Cohesion: 0.13
Nodes (21): DeleteModal(), EmptyState(), EntryModal(), ImageDropzone(), JournalCard(), PlantSelector(), Toast(), JournalLogbook() (+13 more)

### Community 7 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 8 - "scanProfiles.js"
Cohesion: 0.14
Nodes (24): boxIntersectionArea(), evaluateFraming(), FEEDBACK_MESSAGES, FRAMING_CONFIG, FRAMING_VERSION, pickFeedbackKey(), frameMotion(), motionThumb() (+16 more)

### Community 9 - "PlantAnalysis.js"
Cohesion: 0.14
Nodes (20): GEMINI_MODELS, buildGeminiPrompt(), callGeminiApi(), discoverModels(), modelTracker, tryModel(), tryModels(), wait() (+12 more)

### Community 10 - "HistoryLogs.jsx"
Cohesion: 0.17
Nodes (19): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), FILTERS, STATUS_THEMES (+11 more)

### Community 11 - "react"
Cohesion: 0.18
Nodes (12): FeedbackModal(), ProfileDropdown(), METHOD_CONFIG, NAV_ITEMS, TYPE_CONFIG, NAV_ITEMS, ProtectedRoute(), AuthContext (+4 more)

### Community 12 - "DashboardServices.js"
Cohesion: 0.15
Nodes (20): cacheLocation(), clearHomeLocation(), fetchFromProvider(), fetchIPLocation(), fetchRecentJournals(), fetchTodayReminders(), fetchUpcomingReminders(), fetchUserPlants() (+12 more)

### Community 13 - "cvAlgorithms.test.js"
Cohesion: 0.16
Nodes (17): ious, r, rows, scene(), spotted(), scene(), bboxIou(), blur() (+9 more)

### Community 14 - "Settings.jsx"
Cohesion: 0.17
Nodes (14): devs, DeveloperModal(), Footer(), HelpModal(), HighWindAlert(), LogoutModal(), Modal(), ProfileModal() (+6 more)

### Community 15 - "firebase.js"
Cohesion: 0.12
Nodes (9): db, firebaseConfig, AddSpecimenModal(), GROWTH_STAGES, fetchPlantCatalog(), toScanRecord(), tipsData, loadHistory() (+1 more)

### Community 16 - "offlineStore.js"
Cohesion: 0.26
Nodes (24): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+16 more)

### Community 17 - "careLogic.js"
Cohesion: 0.17
Nodes (21): addDays(), atCareHour(), buildCareTasks(), CARE_HOUR, careLog(), dayCareAdvice(), firstCareTime(), isRainToday() (+13 more)

### Community 18 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 19 - "phoneNotify.js"
Cohesion: 0.18
Nodes (19): formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, serverPushActive(), usePhoneReminders(), askPhoneNotifications() (+11 more)

### Community 20 - "Profile.jsx"
Cohesion: 0.18
Nodes (15): getInitials(), Photo(), SafeAvatar(), Avatar(), EditableField(), PasswordSection(), StatCard(), Toast() (+7 more)

### Community 21 - "PlantService.js"
Cohesion: 0.17
Nodes (19): PlantRow(), addPlantToGarden(), careLevel(), fetchAddedPlantIdSet(), fetchAllPlants(), fetchUserPlantsByUser(), inferCategory(), loadDirectoryData() (+11 more)

### Community 22 - "ReminderService.js"
Cohesion: 0.16
Nodes (16): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), fetchAllReminders(), fetchTodayReminders() (+8 more)

### Community 23 - "notificationPolicy.js"
Cohesion: 0.14
Nodes (17): classifyFcmError(), clean(), DEFAULT_PUSH_SETTINGS, dueTasksToNotify(), isDone(), KIND_PREF, limitBurst(), messageForGroup() (+9 more)

### Community 24 - "careSchedule.js"
Cohesion: 0.21
Nodes (20): updateDocOnlineFirst(), CarePlanCard(), CareRemindersView(), completeReminder(), deleteReminder(), formatTime(), reminderTypeMeta(), buildCareGuidePrompt() (+12 more)

### Community 25 - "Register.jsx"
Cohesion: 0.19
Nodes (16): Login(), VerifyEmailModal(), Register(), SuccessModal(), clearError(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS (+8 more)

### Community 26 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 27 - "discoloration.js"
Cohesion: 0.25
Nodes (18): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), clamp(), close(), connectedComponents(), dilate() (+10 more)

### Community 28 - "Topbar"
Cohesion: 0.22
Nodes (16): Footer(), SectionHeader(), FullPageLoader(), Topbar(), subscribeLoginHistory(), DashboardToday(), completeReminder(), Toast() (+8 more)

### Community 29 - "GrowthJourneyService.js"
Cohesion: 0.19
Nodes (19): getActiveUserId(), remoteThenLocalDoc(), fetchPlantById(), fetchUserPlantById(), addDetailedStageLog(), addStageLog(), deleteStageLog(), fetchMasterPlant() (+11 more)

### Community 30 - "GardenDashboard.jsx"
Cohesion: 0.23
Nodes (13): CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), QuickActions(), StatCards(), FALLBACK_IMAGE, GardenDashboard() (+5 more)

### Community 31 - "plantaid-tick.yml"
Cohesion: 0.11
Nodes (18): concurrency, cancel-in-progress, group, CRON_SECRET, PLANTAID_URL, jobs, tick, name (+10 more)

### Community 32 - "PlantDirectory.jsx"
Cohesion: 0.18
Nodes (10): MobileNav(), NavButton(), NotificationsPopup(), EmptyState(), GardenBadge(), getPageItems(), Pagination(), Toast() (+2 more)

### Community 33 - "PlantIdResultPanle.jsx"
Cohesion: 0.18
Nodes (8): NotPlantState(), QuickResult(), ConfidenceBar(), LeafConditionCard(), NotAPlantCard(), PlantIdResultPanel(), formatConfidence(), getHealthConfig()

### Community 34 - "season.js"
Cohesion: 0.22
Nodes (15): fetchWeather(), getBotanicalInsight(), COUNTRY_SEASONS, getSeason(), getSeasonalTip(), NORTHERN_RAINY_MONTHS, resolveClimate(), SOUTHERN_RAINY_MONTHS (+7 more)

### Community 35 - "dependencies"
Cohesion: 0.11
Nodes (18): dependencies, @emotion/styled@^11.14.1, firebase@^12.14.0, firebase-admin@^14.6.0, @fontsource/plus-jakarta-sans@^5.2.8, material-symbols@^0.44.11, @mui/material@^9.0.1, react@^19.2.6 (+10 more)

### Community 36 - "healthAssessment.js"
Cohesion: 0.22
Nodes (14): corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou(), measurementNote() (+6 more)

### Community 37 - "plantProblems.js"
Cohesion: 0.24
Nodes (14): TONES, PlantProblemPanel(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS, pick() (+6 more)

### Community 38 - "GrowthJourney.jsx"
Cohesion: 0.24
Nodes (15): DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), PlantSelectorCard(), StatChip(), Toast(), GrowthJourney() (+7 more)

### Community 39 - "pushClient.js"
Cohesion: 0.26
Nodes (13): app, NotificationsModal(), updateUserSettings(), apiFetch(), disablePush(), enablePush(), getPushStatus(), hasLocalToken() (+5 more)

### Community 40 - "cron/tick.js"
Cohesion: 0.23
Nodes (11): authorizedCron(), handler(), AdminConfigError, getAdminDb(), getAdminMessaging(), readServiceAccount(), createAdminStore(), createFcmSender() (+3 more)

### Community 41 - "growthAssessment.js"
Cohesion: 0.17
Nodes (15): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index() (+7 more)

### Community 42 - "imageQuality.js"
Cohesion: 0.21
Nodes (15): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+7 more)

### Community 43 - "PlantDetailService.js"
Cohesion: 0.21
Nodes (11): lookup, JournalLogsView(), addJournalEntry(), deleteJournalEntry(), fetchMasterPlant(), fetchPlantJournals(), fetchPlantReminderHistory(), fetchPlantReminders() (+3 more)

### Community 44 - "DailyCare.jsx"
Cohesion: 0.26
Nodes (10): CalendarCard(), DailyCare(), HealthBadge(), MyPlantsStrip(), PlantThumb(), UpcomingTasks(), formatDate(), formatTime() (+2 more)

### Community 45 - "Weather-Insight.jsx"
Cohesion: 0.25
Nodes (13): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), fetchForecast(), WeatherDayCard() (+5 more)

### Community 46 - "weatherScheduling.js"
Cohesion: 0.25
Nodes (13): dayNumber(), daysBetweenKeys(), daysSinceLastWatered(), decideWeatherActions(), freshWithin(), isDone(), isMeaningfulObservedCode(), isThunderOrRainCode() (+5 more)

### Community 47 - "App.jsx"
Cohesion: 0.25
Nodes (9): App(), NotFound(), EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep(), ResetConfirm() (+1 more)

### Community 48 - "GardenService.js"
Cohesion: 0.23
Nodes (14): computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchTodayReminders(), fetchUserPlants(), inferSunlightKey(), loadGardenDashboard(), mapAnalysisToCatalogFields() (+6 more)

### Community 49 - "PlantDetail.jsx"
Cohesion: 0.26
Nodes (9): PlantPlaceholder(), ProgressView(), ScanProgress(), StagePill(), TABS, PlantDetails(), daysSincePlanted(), updateUserPlant() (+1 more)

### Community 50 - "tick.test.js"
Cohesion: 0.20
Nodes (8): clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), devs, setup(), T0

### Community 51 - "devDependencies"
Cohesion: 0.19
Nodes (13): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, eslint (+5 more)

### Community 52 - "package.json"
Cohesion: 0.15
Nodes (12): @emotion/react@^11.14.0, @fontsource/manrope@^5.2.8, @mui/icons-material@^9.0.1, @types/react-dom@^19.2.3, name, private, type, version (+4 more)

### Community 53 - "ThemeContext.jsx"
Cohesion: 0.24
Nodes (11): getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider(), useTheme(), AppearanceCard() (+3 more)

### Community 54 - "vite.config.js"
Cohesion: 0.17
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 55 - "weatherAdapt.js"
Cohesion: 0.39
Nodes (11): adjustmentRecord(), buildWeatherInput(), dayKey(), summarizeForecastDays(), taskPatchForDecision(), adaptScheduleToWeather(), createOnce(), docId() (+3 more)

### Community 56 - "autoSave.js"
Cohesion: 0.29
Nodes (10): isAutoSaveEnabled(), linkScan(), plantDocIdForScan(), saveScanToCollection(), compressPhoto(), encode(), loadImage(), PHOTO_MAX_DIM (+2 more)

### Community 57 - "_lib/tick.js"
Cohesion: 0.35
Nodes (10): dispatchPush(), emit(), makeNotification(), MAX_PUSH_ATTEMPTS, newStats(), processUser(), retryPending(), runTick() (+2 more)

### Community 58 - "AuthProvider"
Cohesion: 0.35
Nodes (11): AuthProvider(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle(), logout(), register() (+3 more)

### Community 59 - "PlantAid algorithms"
Cohesion: 0.20
Nodes (9): 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Evaluation, Outside capabilities (not PlantAid algorithms) (+1 more)

### Community 60 - "weatherScheduling.test.js"
Cohesion: 0.29
Nodes (9): WEATHER_RULES, at(), dryDay, NOW, plant(), rainyDay, run(), water() (+1 more)

### Community 61 - "functions"
Cohesion: 0.20
Nodes (9): maxDuration, maxDuration, maxDuration, crons, functions, api/cron/tick.js, api/gemini.js, api/plantid.js (+1 more)

### Community 62 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 63 - "notificationService.js"
Cohesion: 0.33
Nodes (7): @emailjs/browser@^4.4.1, checkAndNotifyOverdueReminders(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), saveNotifiedSet(), @emailjs/browser

### Community 64 - "stillAnalysis.js"
Cohesion: 0.48
Nodes (5): summarizeQualityForStorage(), analyzeStill(), decodeToImageData(), ScanQualityError, validateImages()

### Community 65 - "progressCompare.js"
Cohesion: 0.48
Nodes (6): buildDiscolorationSeries(), CLOSEUP(), compareScans(), PROGRESS_THRESHOLDS, PROGRESS_VERSION, toDate()

### Community 66 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 67 - "Plantseeder.js"
Cohesion: 0.53
Nodes (4): plantsData, normalizeName(), seedPlants(), slugify()

### Community 69 - "sunlightLabel"
Cohesion: 0.70
Nodes (4): BotanicalSpecsView(), deriveBotanicalSpecs(), sunlightLabel(), listText()

### Community 70 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `VideoRecommendations.jsx`, `UpcomingService.js`, `DiagnosticScan.jsx`, `JournalLogBook.jsx`, `scanProfiles.js`, `PlantAnalysis.js`, `HistoryLogs.jsx`, `react`, `DashboardServices.js`, `Settings.jsx`, `firebase.js`, `phoneNotify.js`, `Profile.jsx`, `PlantService.js`, `ReminderService.js`, `careSchedule.js`, `Register.jsx`, `Topbar`, `GardenDashboard.jsx`, `PlantDirectory.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `plantProblems.js`, `GrowthJourney.jsx`, `pushClient.js`, `PlantDetailService.js`, `DailyCare.jsx`, `Weather-Insight.jsx`, `App.jsx`, `PlantDetail.jsx`, `package.json`, `ThemeContext.jsx`, `ScanHistory.jsx`?**
  _High betweenness centrality (0.202) - this node is a cross-community bridge._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07341772151898734 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `react-icons`, `VideoRecommendations.jsx`, `UpcomingService.js`, `DiagnosticScan.jsx`, `JournalLogBook.jsx`, `scanProfiles.js`, `PlantAnalysis.js`, `HistoryLogs.jsx`, `DashboardServices.js`, `Settings.jsx`, `firebase.js`, `phoneNotify.js`, `Profile.jsx`, `PlantService.js`, `ReminderService.js`, `careSchedule.js`, `Register.jsx`, `Topbar`, `GardenDashboard.jsx`, `PlantDirectory.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `plantProblems.js`, `GrowthJourney.jsx`, `pushClient.js`, `growthAssessment.js`, `PlantDetailService.js`, `DailyCare.jsx`, `Weather-Insight.jsx`, `App.jsx`, `PlantDetail.jsx`, `package.json`, `ThemeContext.jsx`, `ScanHistory.jsx`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **Should `react-icons` be split into smaller, more focused modules?**
  _Cohesion score 0.0670762928827445 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `react-icons`, `UpcomingService.js`, `Diagnostic.js`, `JournalLogBook.jsx`, `PlantAnalysis.js`, `HistoryLogs.jsx`, `react`, `DashboardServices.js`, `Settings.jsx`, `offlineStore.js`, `Profile.jsx`, `PlantService.js`, `ReminderService.js`, `careSchedule.js`, `GrowthJourneyService.js`, `dependencies`, `pushClient.js`, `growthAssessment.js`, `PlantDetailService.js`, `Weather-Insight.jsx`, `GardenService.js`, `package.json`, `weatherAdapt.js`, `autoSave.js`, `notificationService.js`, `Plantseeder.js`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **Should `VideoRecommendations.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Should `UpcomingService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08859357696567 - nodes in this community are weakly interconnected._
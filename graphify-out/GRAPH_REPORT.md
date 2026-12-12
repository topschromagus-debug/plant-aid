# Graph Report - PlantAid  (2026-12-12)

## Corpus Check
- 349 files · ~187,845 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1772 nodes · 4707 edges · 75 communities (72 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f8c80e4c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- youtube.test.js
- GrowthJourneyService.js
- VideoRecommendations.jsx
- UpcomingService.js
- LiveScanner.jsx
- cvAlgorithms.test.js
- Setting/components/index.js
- fillImages.mjs
- responsive-audit.mjs
- PlantAnalysis.js
- react-icons
- react
- DashboardServices.js
- discoloration.js
- pushClient.js
- firebase.js
- offlineStore.js
- AllTipsGrid.jsx
- PlantAid – System Revisions (para sa Dec 16)
- CameraSheet.jsx
- Profile.jsx
- package.json
- ReminderService.js
- staticScanner.test.js
- useScanSession.js
- VerifyEmailModal.jsx
- build-ph-locations.cjs
- TipSlider.jsx
- imageQuality.js
- JournalLogBook.jsx
- GardenDashboard.jsx
- plantaid-tick.yml
- PlantCard.jsx
- PlantIdResultPanle.jsx
- season.js
- dependencies
- PlantDirectory/components/index.js
- plantProblems.js
- Diagnostic.js
- useAuth
- cron/tick.js
- PlantDetailService.js
- TaskItem.jsx
- progressCompare.js
- DailyCare.jsx
- Weather-Insight.jsx
- notificationPolicy.js
- TaskManagerService.js
- GardenService.js
- _lib/tick.js
- tick.test.js
- devDependencies
- DiagnosticScan.jsx
- ThemeContext.jsx
- vite.config.js
- weatherAdapt.js
- DashboardToday.jsx
- Settings.jsx
- useAuth
- autoSave.js
- functions
- Deployment, setup and verification status
- notificationService.js
- HistoryLogs.jsx
- scanToGarden.test.js
- scripts
- weatherScheduling.test.js
- ForgotPassword.jsx
- CareScheduleList.jsx
- React + Vite
- ProfileModal.jsx
- useScanSession.js
- DiagnosticScan/components/index.js

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 145 edges
2. `react` - 100 edges
3. `useAuth()` - 59 edges
4. `firebase` - 37 edges
5. `remoteThenLocal()` - 35 edges
6. `db` - 34 edges
7. `react-router-dom` - 33 edges
8. `Topbar()` - 30 edges
9. `getActiveUserId()` - 27 edges
10. `GrowthJourney()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/service/careSchedule.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/pages/DashboardToday/services/DashboardServices.js
- `Scanner architecture: static guide + post-capture validation` --references--> `canCapture()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/scan/scanUi.js
- `1. Plant localization and framing guidance` --references--> `locatePlant()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/plantLocalizer.js
- `Capture gating (Quick Capture and Diagnostic Scanner)` --references--> `runScanPipeline()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/pages/DiagnosticScan/services/Diagnostic.js

## Import Cycles
- 2-file cycle: `my-app/src/pages/Setting/components/HelpModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/DeveloperModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `my-app/src/pages/TipSlider/components/AllTipsGrid.jsx -> my-app/src/pages/TipSlider/components/index.js -> my-app/src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx -> my-app/src/pages/GrowthJourney/components/index.js -> my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 3-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/QuickResult.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/QuickResult.jsx`

## Communities (75 total, 3 thin omitted)

### Community 0 - "youtube.test.js"
Cohesion: 0.08
Nodes (57): handler(), AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight (+49 more)

### Community 1 - "GrowthJourneyService.js"
Cohesion: 0.09
Nodes (38): getActiveUserId(), DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), HealthBadge(), PlantHeroCard(), PlantSelectorCard() (+30 more)

### Community 2 - "VideoRecommendations.jsx"
Cohesion: 0.15
Nodes (19): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), auth (+11 more)

### Community 3 - "UpcomingService.js"
Cohesion: 0.06
Nodes (22): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, TimelineItem(), COLLAPSED_LIMIT, TYPE_STYLES, PlantAidUpcomingPreview() (+14 more)

### Community 4 - "LiveScanner.jsx"
Cohesion: 0.10
Nodes (37): Scanner architecture: static guide + post-capture validation, ANGLE_GUIDES, devicePitchGuidance(), SCAN_PROFILES, SCAN_PURPOSES, computePlacement(), cropRect(), keptFractionWhenCovering() (+29 more)

### Community 5 - "cvAlgorithms.test.js"
Cohesion: 0.17
Nodes (19): ious, r, rows, scene(), spotted(), garden(), bboxIou(), blur() (+11 more)

### Community 6 - "Setting/components/index.js"
Cohesion: 0.18
Nodes (6): devs, DeveloperModal(), HelpModal(), LogoutModal(), Modal(), signOutUser()

### Community 7 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 8 - "responsive-audit.mjs"
Cohesion: 0.08
Nodes (23): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+15 more)

### Community 9 - "PlantAnalysis.js"
Cohesion: 0.15
Nodes (18): GEMINI_MODELS, buildGeminiPrompt(), discoverModels(), modelTracker, tryModel(), tryModels(), ApiAuthError, backendConfigMessage() (+10 more)

### Community 10 - "react-icons"
Cohesion: 0.07
Nodes (5): NotificationsDropdown(), FILTERS, STATUS_THEMES, PlantSelector(), react-icons

### Community 11 - "react"
Cohesion: 0.13
Nodes (7): FeedbackModal(), NAV_ITEMS, ProtectedRoute(), AuthContext, TasksHeader(), react, react-router-dom

### Community 12 - "DashboardServices.js"
Cohesion: 0.15
Nodes (20): cacheLocation(), clearHomeLocation(), fetchFromProvider(), fetchIPLocation(), fetchRecentJournals(), fetchTodayReminders(), fetchUpcomingReminders(), fetchUserPlants() (+12 more)

### Community 13 - "discoloration.js"
Cohesion: 0.22
Nodes (20): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), clamp(), close(), connectedComponents(), dilate() (+12 more)

### Community 14 - "pushClient.js"
Cohesion: 0.06
Nodes (58): KIND_PREF, NotificationSoundController(), safePath(), app, serverPushActive(), NotificationsModal(), NotificationSoundSetting(), apiFetch() (+50 more)

### Community 15 - "firebase.js"
Cohesion: 0.10
Nodes (13): db, firebaseConfig, AddSpecimenModal(), FALLBACK_IMAGE, GROWTH_STAGES, fetchPlantCatalog(), CHILD_COLLECTIONS, plantsData (+5 more)

### Community 16 - "offlineStore.js"
Cohesion: 0.20
Nodes (29): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+21 more)

### Community 17 - "AllTipsGrid.jsx"
Cohesion: 0.24
Nodes (8): AllTipsGrid(), GridSkeletonCard(), GridTipCard(), CAROUSEL_CATEGORIES, CATEGORY_ICONS, DIFFICULTY_CONFIG, GRID_CATEGORIES, fetchAllTips()

### Community 18 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 19 - "CameraSheet.jsx"
Cohesion: 0.17
Nodes (10): VIEW_MODES, CameraSheet(), BatchThumb(), ScannerViewport(), ORGANS, thumbUrl(), updateUserSettings(), readLocal() (+2 more)

### Community 20 - "Profile.jsx"
Cohesion: 0.19
Nodes (10): PasswordSection(), Profile(), changePassword(), fetchUserProfile(), fetchUserStats(), formatMemberSince(), getInitials(), updateDisplayName() (+2 more)

### Community 21 - "package.json"
Cohesion: 0.18
Nodes (10): @fontsource/manrope@^5.2.8, @mui/material@^9.0.1, @types/react-dom@^19.2.3, name, private, type, version, @fontsource/manrope (+2 more)

### Community 22 - "ReminderService.js"
Cohesion: 0.14
Nodes (17): readAll(), AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), fetchAllReminders() (+9 more)

### Community 23 - "staticScanner.test.js"
Cohesion: 0.14
Nodes (21): 1. Plant localization and framing guidance, Camera viewport, guide and coordinate systems (`viewport.js`), boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox(), framingThresholds() (+13 more)

### Community 24 - "useScanSession.js"
Cohesion: 0.24
Nodes (11): App(), realGUM, WebcamCapture(), convertToJpeg(), acceptImageFiles(), isImageFile(), makeThumbnailDataUrl(), MAX_IMAGE_BYTES (+3 more)

### Community 25 - "VerifyEmailModal.jsx"
Cohesion: 0.31
Nodes (8): @emailjs/browser@^4.4.1, VerifyEmailModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode(), @emailjs/browser

### Community 26 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 27 - "TipSlider.jsx"
Cohesion: 0.11
Nodes (23): MobileNav(), PlantThumb(), PlantRow(), CATEGORIES, PlantDirectory(), addPlantToGarden(), careLevel(), fetchAddedPlantIdSet() (+15 more)

### Community 28 - "imageQuality.js"
Cohesion: 0.14
Nodes (22): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+14 more)

### Community 29 - "JournalLogBook.jsx"
Cohesion: 0.14
Nodes (19): Footer(), DeleteModal(), EmptyState(), EntryModal(), JournalCard(), Toast(), JournalLogbook(), fetchUserPlantsForSelector() (+11 more)

### Community 30 - "GardenDashboard.jsx"
Cohesion: 0.20
Nodes (6): FeaturedPlantCard(), PlantListModal(), PlantThumb(), GardenDashboard(), completeReminder(), uncompleteReminder()

### Community 31 - "plantaid-tick.yml"
Cohesion: 0.11
Nodes (18): concurrency, cancel-in-progress, group, CRON_SECRET, PLANTAID_URL, jobs, tick, name (+10 more)

### Community 32 - "PlantCard.jsx"
Cohesion: 0.22
Nodes (5): MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, PlantAnalysisCard(), getDifficultyConfig()

### Community 33 - "PlantIdResultPanle.jsx"
Cohesion: 0.23
Nodes (7): NotPlantState(), QuickResult(), LeafConditionCard(), NotAPlantCard(), PlantIdResultPanel(), formatConfidence(), getHealthConfig()

### Community 34 - "season.js"
Cohesion: 0.16
Nodes (15): fetchWeather(), getBotanicalInsight(), COUNTRY_SEASONS, getSeason(), getSeasonalTip(), NORTHERN_RAINY_MONTHS, resolveClimate(), SOUTHERN_RAINY_MONTHS (+7 more)

### Community 35 - "dependencies"
Cohesion: 0.11
Nodes (18): dependencies, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, @fontsource/plus-jakarta-sans@^5.2.8, material-symbols@^0.44.11, @mui/icons-material@^9.0.1, react@^19.2.6 (+10 more)

### Community 37 - "plantProblems.js"
Cohesion: 0.05
Nodes (54): 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Evaluation, Outside capabilities (not PlantAid algorithms) (+46 more)

### Community 38 - "Diagnostic.js"
Cohesion: 0.15
Nodes (23): Capture gating (Quick Capture and Diagnostic Scanner), DISCOLOR_VERSION, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult() (+15 more)

### Community 39 - "useAuth"
Cohesion: 0.12
Nodes (22): MobileSectionNav(), formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, ProfileDropdown(), SectionHeader() (+14 more)

### Community 40 - "cron/tick.js"
Cohesion: 0.29
Nodes (6): AdminConfigError, getAdminDb(), getAdminMessaging(), readServiceAccount(), firebase-admin@^14.6.0, firebase-admin

### Community 41 - "PlantDetailService.js"
Cohesion: 0.06
Nodes (68): FullPageLoader(), lookup, AskPlantAid(), BotanicalSpecsView(), CarePlanCard(), CareRemindersView(), JournalLogsView(), PlantPlaceholder() (+60 more)

### Community 42 - "TaskItem.jsx"
Cohesion: 0.18
Nodes (8): TaskItem(), TaskModal(), h(), CATEGORIES, CATEGORY_COLORS, TYPE_TO_CAT, categoryToType(), formatTaskTime()

### Community 43 - "progressCompare.js"
Cohesion: 0.48
Nodes (6): buildDiscolorationSeries(), CLOSEUP(), compareScans(), PROGRESS_THRESHOLDS, PROGRESS_VERSION, toDate()

### Community 44 - "DailyCare.jsx"
Cohesion: 0.22
Nodes (10): CalendarCard(), DailyCare(), MyPlantsStrip(), PlantThumb(), SeeMoreToggle(), UpcomingTasks(), formatDate(), formatTime() (+2 more)

### Community 45 - "Weather-Insight.jsx"
Cohesion: 0.24
Nodes (14): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), fetchForecast(), WeatherDayCard() (+6 more)

### Community 46 - "notificationPolicy.js"
Cohesion: 0.14
Nodes (17): weatherForCell(), clean(), DEFAULT_PUSH_SETTINGS, dueTasksToNotify(), isDone(), limitBurst(), messageForGroup(), messageForTask() (+9 more)

### Community 47 - "TaskManagerService.js"
Cohesion: 0.16
Nodes (12): PlantAidTaskManager(), completeTask(), computeTaskStats(), createTask(), deleteTask(), fetchPendingTasks(), fetchTasks(), fetchUserPlantsForSelector() (+4 more)

### Community 48 - "GardenService.js"
Cohesion: 0.20
Nodes (13): remoteThenLocal(), computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchTodayReminders(), fetchUserPlants(), inferSunlightKey(), loadGardenDashboard() (+5 more)

### Community 49 - "_lib/tick.js"
Cohesion: 0.21
Nodes (19): authorizedCron(), handler(), createAdminStore(), createFcmSender(), dispatchPush(), emit(), fetchCellWeather(), makeNotification() (+11 more)

### Community 50 - "tick.test.js"
Cohesion: 0.20
Nodes (9): clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), devs, setup(), T0 (+1 more)

### Community 51 - "devDependencies"
Cohesion: 0.19
Nodes (13): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, eslint (+5 more)

### Community 52 - "DiagnosticScan.jsx"
Cohesion: 0.15
Nodes (15): ScanTips(), DiagnosticScan(), fetchScanHistory(), addDetailedStageLog(), findPlantByName(), AnnotatedImage(), DiscolorationCard(), SEVERITY_STYLE (+7 more)

### Community 53 - "ThemeContext.jsx"
Cohesion: 0.12
Nodes (23): getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider(), useTheme(), AuthProvider() (+15 more)

### Community 54 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 55 - "weatherAdapt.js"
Cohesion: 0.21
Nodes (23): processUser(), adjustmentRecord(), buildWeatherInput(), dayKey(), dayNumber(), daysBetweenKeys(), daysSinceLastWatered(), decideWeatherActions() (+15 more)

### Community 56 - "DashboardToday.jsx"
Cohesion: 0.19
Nodes (4): DashboardToday(), completeReminder(), getGreeting(), useGreeting()

### Community 57 - "Settings.jsx"
Cohesion: 0.12
Nodes (9): DEFAULT_SETTINGS, fetchAutoSavePreference(), fetchUserProfile(), loadSettingsData(), mirrorKey(), readAutoSaveMirror(), resolveAutoSave(), setAutoSavePreference() (+1 more)

### Community 58 - "useAuth"
Cohesion: 0.20
Nodes (15): App(), NotFound(), Login(), Register(), SuccessModal(), ResetConfirm(), clearError(), ProtectedRoute() (+7 more)

### Community 59 - "autoSave.js"
Cohesion: 0.24
Nodes (12): saveScanToGarden(), addPlantToCatalog(), isAutoSaveEnabled(), linkScan(), plantDocIdForScan(), saveScanToCollection(), compressPhoto(), encode() (+4 more)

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
Cohesion: 0.22
Nodes (12): ScanLogCard(), ScanDetailModal(), ScanningHistoryLogs(), deleteScanRecord(), deriveStatusLabel(), deriveStatusType(), fetchScanHistory(), formatConfidenceLabel() (+4 more)

### Community 65 - "scanToGarden.test.js"
Cohesion: 0.38
Nodes (9): catalogIdForSpecies(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields(), parseFrequencyDays(), toHealthStatus(), userPlantIdForScan() (+1 more)

### Community 66 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 67 - "weatherScheduling.test.js"
Cohesion: 0.29
Nodes (9): WEATHER_RULES, at(), dryDay, NOW, plant(), rainyDay, run(), water() (+1 more)

### Community 68 - "ForgotPassword.jsx"
Cohesion: 0.67
Nodes (5): EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep()

### Community 69 - "CareScheduleList.jsx"
Cohesion: 0.73
Nodes (4): CareScheduleList(), formatTime(), getReminderMeta(), isReminderDone()

### Community 70 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

### Community 71 - "ProfileModal.jsx"
Cohesion: 0.42
Nodes (6): getInitials(), Photo(), SafeAvatar(), Avatar(), ProfileModal(), updateUserProfile()

### Community 75 - "useScanSession.js"
Cohesion: 0.26
Nodes (9): clearCacheStorage(), readCache(), useScanCache(), writeCache(), userFacingScanError(), useScanSession(), runAnalysisPipeline(), savePlantAnalysis() (+1 more)

### Community 78 - "DiagnosticScan/components/index.js"
Cohesion: 0.12
Nodes (4): ScanHistory(), ScanThumb(), ScanSuccessModal(), getStatusConfig()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `GrowthJourneyService.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `LiveScanner.jsx`, `Setting/components/index.js`, `react`, `DashboardServices.js`, `pushClient.js`, `firebase.js`, `AllTipsGrid.jsx`, `CameraSheet.jsx`, `Profile.jsx`, `package.json`, `ReminderService.js`, `useScanSession.js`, `VerifyEmailModal.jsx`, `TipSlider.jsx`, `JournalLogBook.jsx`, `GardenDashboard.jsx`, `PlantCard.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `PlantDirectory/components/index.js`, `plantProblems.js`, `useAuth`, `PlantDetailService.js`, `TaskItem.jsx`, `DailyCare.jsx`, `Weather-Insight.jsx`, `TaskManagerService.js`, `DiagnosticScan.jsx`, `ThemeContext.jsx`, `Settings.jsx`, `useAuth`, `Profile/components/index.js`, `HistoryLogs.jsx`, `ForgotPassword.jsx`, `CareScheduleList.jsx`, `ProfileModal.jsx`, `DiagnosticScan/components/index.js`?**
  _High betweenness centrality (0.209) - this node is a cross-community bridge._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07578947368421053 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `GrowthJourneyService.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `LiveScanner.jsx`, `Setting/components/index.js`, `react-icons`, `DashboardServices.js`, `pushClient.js`, `firebase.js`, `AllTipsGrid.jsx`, `CameraSheet.jsx`, `Profile.jsx`, `package.json`, `ReminderService.js`, `useScanSession.js`, `VerifyEmailModal.jsx`, `TipSlider.jsx`, `JournalLogBook.jsx`, `GardenDashboard.jsx`, `PlantCard.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `plantProblems.js`, `useAuth`, `PlantDetailService.js`, `TaskItem.jsx`, `DailyCare.jsx`, `Weather-Insight.jsx`, `TaskManagerService.js`, `GardenService.js`, `DiagnosticScan.jsx`, `ThemeContext.jsx`, `DashboardToday.jsx`, `Settings.jsx`, `useAuth`, `Profile/components/index.js`, `HistoryLogs.jsx`, `ForgotPassword.jsx`, `ProfileModal.jsx`, `useScanSession.js`, `DiagnosticScan/components/index.js`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Should `GrowthJourneyService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09225589225589226 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `GrowthJourneyService.js`, `UpcomingService.js`, `PlantAnalysis.js`, `react`, `DashboardServices.js`, `pushClient.js`, `offlineStore.js`, `Profile.jsx`, `package.json`, `ReminderService.js`, `TipSlider.jsx`, `JournalLogBook.jsx`, `dependencies`, `plantProblems.js`, `Diagnostic.js`, `useAuth`, `PlantDetailService.js`, `Weather-Insight.jsx`, `TaskManagerService.js`, `GardenService.js`, `DiagnosticScan.jsx`, `weatherAdapt.js`, `Settings.jsx`, `autoSave.js`, `notificationService.js`, `HistoryLogs.jsx`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `UpcomingService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06462585034013606 - nodes in this community are weakly interconnected._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10144927536231885 - nodes in this community are weakly interconnected._
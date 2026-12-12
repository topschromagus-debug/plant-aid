# Graph Report - my-app  (2026-12-12)

## Corpus Check
- 354 files · ~193,881 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1720 nodes · 4934 edges · 77 communities (76 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `125e4008`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- _lib/tick.js
- firebase.js
- TipSlider.jsx
- GrowthJourneyService.js
- PlantDetailService.js
- LiveScanner.jsx
- youtube.test.js
- TaskManagement.jsx
- NotificationSoundController.jsx
- package.json
- fillImages.mjs
- careSchedule.js
- geminiIdentifyFallback.js
- push.js
- proxies.test.js
- HistoryLogs.jsx
- pushClient.js
- DashboardServices.js
- Settings.jsx
- staticScanner.test.js
- useScanSession.js
- VideoRecommendations.jsx
- react-icons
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
- FullPageLoader
- DiagnosticScan.jsx
- PlantIdResultPanle.jsx
- build-ph-locations.cjs
- Topbar
- http.js
- ThemeContext.jsx
- Weather-Insight.jsx
- season.js
- plantProblems.js
- readState.test.js
- Register.jsx
- JournalLogBook.jsx
- cron/tick.js
- devDependencies
- useAuth
- GardenService.js
- Profile.jsx
- Diagnostic.js
- CameraSheet.jsx
- helpers.js
- DailyCare.jsx
- theme.spec.js
- responsive-audit.mjs
- notificationService.js
- youtubeClient.js
- App.jsx
- ForgotPassword.jsx
- functions
- vite.config.js
- AuthProvider
- scanToGarden.test.js
- PlantAid algorithms
- src/components/index.js
- Deployment, setup and verification status
- SafeAvatar
- UpcomingPanel.jsx
- getActiveUserId
- JournalEntryService.js
- formatConfidence
- scripts
- useScanCache
- React + Vite

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 145 edges
2. `react` - 101 edges
3. `useAuth()` - 59 edges
4. `firebase` - 36 edges
5. `Topbar()` - 36 edges
6. `remoteThenLocal()` - 35 edges
7. `db` - 34 edges
8. `react-router-dom` - 33 edges
9. `FullPageLoader()` - 29 edges
10. `getActiveUserId()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `4. Validation of structured AI findings` --references--> `crossCheckWithMeasurement()`  [INFERRED]
  docs/ALGORITHMS.md → src/algorithms/healthAssessment.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  REVISIONS_DEC16.md → src/pages/DashboardToday/services/DashboardServices.js
- `Capture gating (Quick Capture and Diagnostic Scanner)` --references--> `runScanPipeline()`  [INFERRED]
  docs/ALGORITHMS.md → src/pages/DiagnosticScan/services/Diagnostic.js
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  REVISIONS_DEC16.md → src/service/careSchedule.js
- `1. Plant localization and framing guidance` --references--> `locatePlant()`  [INFERRED]
  docs/ALGORITHMS.md → src/algorithms/plantLocalizer.js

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

## Communities (77 total, 1 thin omitted)

### Community 0 - "_lib/tick.js"
Cohesion: 0.08
Nodes (59): dispatchPush(), emit(), MAX_PUSH_ATTEMPTS, newStats(), processUser(), retryPending(), runTick(), WEATHER_FRESH_MS (+51 more)

### Community 1 - "firebase.js"
Cohesion: 0.06
Nodes (48): firebase, APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS (+40 more)

### Community 2 - "TipSlider.jsx"
Cohesion: 0.07
Nodes (35): PlantThumb(), EmptyState(), GardenBadge(), PlantRow(), Toast(), CATEGORIES, PlantDirectory(), addPlantToGarden() (+27 more)

### Community 3 - "GrowthJourneyService.js"
Cohesion: 0.09
Nodes (36): DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), HealthBadge(), PlantHeroCard(), PlantSelectorCard(), StageDot() (+28 more)

### Community 4 - "PlantDetailService.js"
Cohesion: 0.09
Nodes (35): lookup, AskPlantAid(), BotanicalSpecsView(), CarePlanCard(), CareRemindersView(), JournalLogsView(), PlantPlaceholder(), ProgressView() (+27 more)

### Community 5 - "LiveScanner.jsx"
Cohesion: 0.10
Nodes (38): Scanner architecture: static guide + post-capture validation, ANGLE_GUIDES, devicePitchGuidance(), SCAN_PROFILES, SCAN_PURPOSES, computePlacement(), cropRect(), keptFractionWhenCovering() (+30 more)

### Community 6 - "youtube.test.js"
Cohesion: 0.12
Nodes (26): AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight, resetForTests() (+18 more)

### Community 7 - "TaskManagement.jsx"
Cohesion: 0.12
Nodes (26): getPageItems(), Pagination(), ActivePrescriptions(), MobileNav(), StatBar(), TaskItem(), TaskModal(), h() (+18 more)

### Community 8 - "NotificationSoundController.jsx"
Cohesion: 0.12
Nodes (30): KIND_PREF, NotificationSoundController(), safePath(), BURST_GAP_MS, categoryAllows(), classifyNotificationDoc(), createNotificationHub(), handle() (+22 more)

### Community 9 - "package.json"
Cohesion: 0.08
Nodes (32): dependencies, @emailjs/browser@^4.4.1, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, firebase-admin@^14.6.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8 (+24 more)

### Community 10 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 11 - "careSchedule.js"
Cohesion: 0.14
Nodes (28): updateDocOnlineFirst(), buildCareGuidePrompt(), completeCareGuide(), fetchCareGuideAI(), addDays(), atCareHour(), buildCareTasks(), CARE_HOUR (+20 more)

### Community 12 - "geminiIdentifyFallback.js"
Cohesion: 0.13
Nodes (27): corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou(), measurementNote() (+19 more)

### Community 13 - "push.js"
Cohesion: 0.15
Nodes (22): describeUserAgent(), allowedDelays(), BASE_DELAYS, COOLDOWN_MS, cooldownReason(), dispatchTest(), expireIfStale(), iso() (+14 more)

### Community 14 - "proxies.test.js"
Cohesion: 0.10
Nodes (15): resetPlantIdCacheForTests(), clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), genBody, img (+7 more)

### Community 15 - "HistoryLogs.jsx"
Cohesion: 0.17
Nodes (19): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), FILTERS, STATUS_THEMES (+11 more)

### Community 16 - "pushClient.js"
Cohesion: 0.19
Nodes (25): buildRows(), clock(), describeTest(), PushPanel(), registeredSafe(), TONE, apiFetch(), confirmTest() (+17 more)

### Community 17 - "DashboardServices.js"
Cohesion: 0.15
Nodes (20): cacheLocation(), clearHomeLocation(), fetchFromProvider(), fetchIPLocation(), fetchRecentJournals(), fetchTodayReminders(), fetchUpcomingReminders(), fetchUserPlants() (+12 more)

### Community 18 - "Settings.jsx"
Cohesion: 0.16
Nodes (21): fetchForecast(), DeveloperModal(), Footer(), HelpModal(), HighWindAlert(), LogoutModal(), Modal(), NotificationsModal() (+13 more)

### Community 19 - "staticScanner.test.js"
Cohesion: 0.14
Nodes (23): 1. Plant localization and framing guidance, Camera viewport, guide and coordinate systems (`viewport.js`), Capture gating (Quick Capture and Diagnostic Scanner), boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox() (+15 more)

### Community 20 - "useScanSession.js"
Cohesion: 0.14
Nodes (19): App(), realGUM, WebcamCapture(), userFacingScanError(), useScanSession(), runAnalysisPipeline(), savePlantAnalysis(), convertToJpeg() (+11 more)

### Community 21 - "VideoRecommendations.jsx"
Cohesion: 0.15
Nodes (19): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), auth (+11 more)

### Community 22 - "react-icons"
Cohesion: 0.12
Nodes (4): react, react-icons, NotificationsDropdown(), devs

### Community 23 - "UpcomingService.js"
Cohesion: 0.13
Nodes (16): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, TimelineItem(), createReminder(), datetimeLocalToTimestamp(), fetchReminders(), fetchUserPlantsForForm() (+8 more)

### Community 24 - "cvAlgorithms.test.js"
Cohesion: 0.17
Nodes (19): ious, r, rows, scene(), spotted(), garden(), bboxIou(), blur() (+11 more)

### Community 25 - "imageQuality.js"
Cohesion: 0.15
Nodes (21): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+13 more)

### Community 26 - "GardenDashboard.jsx"
Cohesion: 0.18
Nodes (16): AddSpecimenModal(), CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), QuickActions(), StatCards(), FALLBACK_IMAGE (+8 more)

### Community 27 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 28 - "locatePlant"
Cohesion: 0.22
Nodes (20): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), clamp(), close(), connectedComponents(), dilate() (+12 more)

### Community 29 - "phoneNotify.js"
Cohesion: 0.18
Nodes (19): formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, serverPushActive(), usePhoneReminders(), askPhoneNotifications() (+11 more)

### Community 30 - "offlineStore.js"
Cohesion: 0.25
Nodes (23): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+15 more)

### Community 31 - "PlantAnalysis.js"
Cohesion: 0.17
Nodes (16): GEMINI_MODELS, buildGeminiPrompt(), discoverModels(), modelTracker, tryModel(), tryModels(), backendConfigMessage(), classifyGeminiError() (+8 more)

### Community 32 - "ReminderService.js"
Cohesion: 0.16
Nodes (16): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), fetchAllReminders(), fetchTodayReminders() (+8 more)

### Community 33 - "FullPageLoader"
Cohesion: 0.16
Nodes (14): Footer(), FullPageLoader(), HealthBadge(), MyPlantsStrip(), PlantThumb(), DashboardToday(), completeReminder(), Toast() (+6 more)

### Community 34 - "DiagnosticScan.jsx"
Cohesion: 0.15
Nodes (16): ScanTips(), BentoGridTips(), ScanHistory(), ScanThumb(), ScanSuccessModal(), DiagnosticScan(), fetchScanHistory(), getStatusConfig() (+8 more)

### Community 35 - "PlantIdResultPanle.jsx"
Cohesion: 0.16
Nodes (13): MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, AnalysisSection(), AnalysisSkeleton(), ConfidenceBar(), InfoRow(), Pill() (+5 more)

### Community 36 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 37 - "Topbar"
Cohesion: 0.20
Nodes (16): MobileSectionNav(), SectionHeader(), METHOD_CONFIG, NAV_ITEMS, Topbar(), TYPE_CONFIG, subscribeLoginHistory(), HeroSection() (+8 more)

### Community 38 - "http.js"
Cohesion: 0.40
Nodes (15): handler(), fetchWithTimeout(), methodGuard(), readJson(), redact(), requireUser(), secret(), send() (+7 more)

### Community 39 - "ThemeContext.jsx"
Cohesion: 0.18
Nodes (13): react-dom@^19.2.6, react-dom, getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider() (+5 more)

### Community 40 - "Weather-Insight.jsx"
Cohesion: 0.22
Nodes (14): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), WeatherDayCard(), WeatherForecast() (+6 more)

### Community 41 - "season.js"
Cohesion: 0.22
Nodes (15): fetchWeather(), getBotanicalInsight(), COUNTRY_SEASONS, getSeason(), getSeasonalTip(), NORTHERN_RAINY_MONTHS, resolveClimate(), SOUTHERN_RAINY_MONTHS (+7 more)

### Community 42 - "plantProblems.js"
Cohesion: 0.23
Nodes (15): TONES, PlantProblemPanel(), createFollowUpTask(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS (+7 more)

### Community 43 - "readState.test.js"
Cohesion: 0.21
Nodes (9): startShared(), entry, dueMs(), isUnread(), KEY(), loadRead(), readKey(), readStorageKey (+1 more)

### Community 44 - "Register.jsx"
Cohesion: 0.26
Nodes (12): VerifyEmailModal(), Register(), SuccessModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode() (+4 more)

### Community 45 - "JournalLogBook.jsx"
Cohesion: 0.26
Nodes (14): DeleteModal(), EmptyState(), JournalCard(), Toast(), JournalLogbook(), fetchUserPlantsForSelector(), createJournal(), deleteJournal() (+6 more)

### Community 46 - "cron/tick.js"
Cohesion: 0.25
Nodes (10): authorizedCron(), handler(), AdminConfigError, getAdminDb(), readServiceAccount(), createAdminStore(), createPushSender(), fetchCellWeather() (+2 more)

### Community 47 - "devDependencies"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, @types/react-dom@^19.2.3 (+7 more)

### Community 48 - "useAuth"
Cohesion: 0.28
Nodes (8): react-router-dom, FeedbackModal(), ProfileDropdown(), NAV_ITEMS, ProtectedRoute(), AuthContext, useAuth(), TasksHeader()

### Community 49 - "GardenService.js"
Cohesion: 0.22
Nodes (12): remoteThenLocal(), computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchTodayReminders(), fetchUserPlants(), inferSunlightKey(), loadGardenDashboard() (+4 more)

### Community 50 - "Profile.jsx"
Cohesion: 0.28
Nodes (10): EditableField(), StatCard(), Toast(), Profile(), changePassword(), fetchUserProfile(), fetchUserStats(), formatMemberSince() (+2 more)

### Community 51 - "Diagnostic.js"
Cohesion: 0.22
Nodes (11): DISCOLOR_VERSION, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult(), runScanPipeline() (+3 more)

### Community 52 - "CameraSheet.jsx"
Cohesion: 0.29
Nodes (11): CameraSheet(), ErrorState(), PhotoModeModal(), ScanningState(), BatchThumb(), ScannerViewport(), ORGANS, thumbUrl() (+3 more)

### Community 53 - "helpers.js"
Cohesion: 0.31
Nodes (10): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+2 more)

### Community 54 - "DailyCare.jsx"
Cohesion: 0.36
Nodes (9): CalendarCard(), DailyCare(), SeeMoreToggle(), UpcomingTasks(), formatDate(), formatTime(), reminderBadgeClass(), ReminderIcon() (+1 more)

### Community 55 - "theme.spec.js"
Cohesion: 0.19
Nodes (4): auditPage(), PUBLIC, sweep(), VIEWPORTS

### Community 56 - "responsive-audit.mjs"
Cohesion: 0.17
Nodes (9): args, CHROME, getTarget(), PATHS, profile, results, sleep(), THEMES (+1 more)

### Community 57 - "notificationService.js"
Cohesion: 0.26
Nodes (11): attemptsKey(), checkAndNotifyOverdueReminders(), cooldownKey(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), QUOTA_STATUSES, readJson() (+3 more)

### Community 58 - "youtubeClient.js"
Cohesion: 0.32
Nodes (11): isValidVideoId(), blockedInPH(), clean(), fetchVideoDetails(), findVideos(), MAX_RESULTS, parseDuration(), QUOTA_REASONS (+3 more)

### Community 59 - "App.jsx"
Cohesion: 0.29
Nodes (7): App(), NotFound(), Login(), ResetConfirm(), clearError(), ProtectedRoute(), logLoginActivity()

### Community 60 - "ForgotPassword.jsx"
Cohesion: 0.32
Nodes (8): EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep(), PasswordSection(), BY_CODE, friendlyError()

### Community 61 - "functions"
Cohesion: 0.17
Nodes (11): maxDuration, maxDuration, maxDuration, maxDuration, crons, functions, api/cron/tick.js, api/gemini.js (+3 more)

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
Cohesion: 0.20
Nodes (9): 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Evaluation, Outside capabilities (not PlantAid algorithms) (+1 more)

### Community 66 - "src/components/index.js"
Cohesion: 0.29
Nodes (3): MobileNav(), NavButton(), NotificationsPopup()

### Community 67 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 68 - "SafeAvatar"
Cohesion: 0.42
Nodes (6): getInitials(), Photo(), SafeAvatar(), Avatar(), ProfileModal(), updateUserProfile()

### Community 69 - "UpcomingPanel.jsx"
Cohesion: 0.28
Nodes (3): sliderImages, COLLAPSED_LIMIT, TYPE_STYLES

### Community 70 - "getActiveUserId"
Cohesion: 0.33
Nodes (9): getActiveUserId(), remoteThenLocalDoc(), fetchPlantById(), fetchUserPlantById(), updatePlantHealth(), deleteStageLog(), fetchScanById(), fetchJournalById() (+1 more)

### Community 71 - "JournalEntryService.js"
Cohesion: 0.39
Nodes (6): EntryModal(), ImageDropzone(), PlantSelector(), getTodayLabel(), publishJournalEntry(), validateEntry()

### Community 72 - "formatConfidence"
Cohesion: 0.39
Nodes (5): NotPlantState(), QuickResult(), LeafConditionCard(), NotAPlantCard(), formatConfidence()

### Community 73 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 74 - "useScanCache"
Cohesion: 0.70
Nodes (4): clearCacheStorage(), readCache(), useScanCache(), writeCache()

### Community 75 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `TipSlider.jsx`, `GrowthJourneyService.js`, `PlantDetailService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `NotificationSoundController.jsx`, `package.json`, `HistoryLogs.jsx`, `DashboardServices.js`, `Settings.jsx`, `useScanSession.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `GardenDashboard.jsx`, `phoneNotify.js`, `ReminderService.js`, `FullPageLoader`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `Topbar`, `ThemeContext.jsx`, `Weather-Insight.jsx`, `season.js`, `plantProblems.js`, `Register.jsx`, `JournalLogBook.jsx`, `useAuth`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `App.jsx`, `ForgotPassword.jsx`, `src/components/index.js`, `SafeAvatar`, `UpcomingPanel.jsx`, `JournalEntryService.js`, `formatConfidence`?**
  _High betweenness centrality (0.163) - this node is a cross-community bridge._
- **Should `_lib/tick.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07743271221532091 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react-icons` to `firebase.js`, `TipSlider.jsx`, `GrowthJourneyService.js`, `PlantDetailService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `NotificationSoundController.jsx`, `package.json`, `HistoryLogs.jsx`, `pushClient.js`, `DashboardServices.js`, `Settings.jsx`, `useScanSession.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `GardenDashboard.jsx`, `phoneNotify.js`, `ReminderService.js`, `FullPageLoader`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `Topbar`, `ThemeContext.jsx`, `Weather-Insight.jsx`, `season.js`, `plantProblems.js`, `Register.jsx`, `JournalLogBook.jsx`, `useAuth`, `GardenService.js`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `App.jsx`, `ForgotPassword.jsx`, `src/components/index.js`, `SafeAvatar`, `UpcomingPanel.jsx`, `JournalEntryService.js`, `useScanCache`?**
  _High betweenness centrality (0.142) - this node is a cross-community bridge._
- **Should `firebase.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `_lib/tick.js`, `TipSlider.jsx`, `GrowthJourneyService.js`, `PlantDetailService.js`, `TaskManagement.jsx`, `NotificationSoundController.jsx`, `package.json`, `careSchedule.js`, `HistoryLogs.jsx`, `DashboardServices.js`, `Settings.jsx`, `UpcomingService.js`, `GardenDashboard.jsx`, `offlineStore.js`, `PlantAnalysis.js`, `ReminderService.js`, `Weather-Insight.jsx`, `JournalLogBook.jsx`, `useAuth`, `GardenService.js`, `Profile.jsx`, `Diagnostic.js`, `notificationService.js`, `App.jsx`, `JournalEntryService.js`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **Should `TipSlider.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06874669487043893 - nodes in this community are weakly interconnected._
- **Should `GrowthJourneyService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09361393323657474 - nodes in this community are weakly interconnected._
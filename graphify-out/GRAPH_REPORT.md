# Graph Report - PlantAid  (2026-12-12)

## Corpus Check
- 353 files · ~191,521 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1794 nodes · 4784 edges · 79 communities (74 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 51 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `51ce2c61`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- youtube.test.js
- GrowthJourneyService.js
- VideoRecommendations.jsx
- UpcomingService.js
- LiveScanner.jsx
- cvAlgorithms.test.js
- Diagnostic.js
- fillImages.mjs
- responsive-audit.mjs
- PlantAnalysis.js
- react-icons
- react
- DashboardServices.js
- discoloration.js
- NotificationSoundController.jsx
- firebase.js
- offlineStore.js
- careLogic.js
- PlantAid – System Revisions (para sa Dec 16)
- CameraSheet.jsx
- Profile.jsx
- PlantService.js
- ReminderService.js
- frameAnalyzer.js
- useScanSession.js
- VerifyEmailModal.jsx
- build-ph-locations.cjs
- TipSlider.jsx
- imageQuality.js
- getActiveUserId
- GardenDashboard.jsx
- plantaid-tick.yml
- PlantAid algorithms
- PlantIdResultPanle.jsx
- season.js
- dependencies
- pushClient.js
- plantProblems.js
- geminiIdentifyFallback.js
- phoneNotify.js
- cron/tick.js
- PlantDetailService.js
- TaskItem.jsx
- healthAssessment.js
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
- TaskManagement.jsx
- Settings.jsx
- useAuth
- autoSave.js
- weatherScheduling.js
- functions
- Deployment, setup and verification status
- notificationService.js
- HistoryLogs.jsx
- scanToGarden.test.js
- scripts
- weatherScheduling.test.js
- createSoundService
- React + Vite
- ProfileModal.jsx
- createNotificationHub
- AuthProvider
- useScanCache
- PlantDirectory.jsx
- DiagnosticScan/components/index.js
- ScanTips.jsx

## God Nodes (most connected - your core abstractions)
1. `react-icons` - 145 edges
2. `react` - 100 edges
3. `useAuth()` - 59 edges
4. `firebase` - 37 edges
5. `remoteThenLocal()` - 35 edges
6. `db` - 34 edges
7. `react-router-dom` - 33 edges
8. `Topbar()` - 30 edges
9. `LiveScanner()` - 29 edges
10. `getActiveUserId()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Distance / framing guidance correction (loc-1.1.0)` --references--> `evaluateFraming()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/framing.js
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/service/careSchedule.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  my-app/REVISIONS_DEC16.md → my-app/src/pages/DashboardToday/services/DashboardServices.js
- `1. Plant localization and framing guidance` --references--> `evaluateFraming()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/framing.js
- `1. Plant localization and framing guidance` --references--> `locatePlant()`  [INFERRED]
  my-app/docs/ALGORITHMS.md → my-app/src/algorithms/plantLocalizer.js

## Import Cycles
- 2-file cycle: `my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx -> my-app/src/pages/GrowthJourney/components/index.js -> my-app/src/pages/GrowthJourney/components/GrowthTimeline.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/HelpModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/HelpModal.jsx`
- 2-file cycle: `my-app/src/pages/Setting/components/DeveloperModal.jsx -> my-app/src/pages/Setting/components/index.js -> my-app/src/pages/Setting/components/DeveloperModal.jsx`
- 2-file cycle: `my-app/src/pages/TipSlider/components/AllTipsGrid.jsx -> my-app/src/pages/TipSlider/components/index.js -> my-app/src/pages/TipSlider/components/AllTipsGrid.jsx`
- 2-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 3-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/CameraSheet.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/CameraSheet.jsx`
- 4-file cycle: `my-app/src/components/QuickResult.jsx -> my-app/src/pages/DiagnosticScan/components/index.js -> my-app/src/pages/DiagnosticScan/components/ScannerViewport.jsx -> my-app/src/components/index.js -> my-app/src/components/QuickResult.jsx`

## Communities (79 total, 5 thin omitted)

### Community 0 - "youtube.test.js"
Cohesion: 0.08
Nodes (57): handler(), AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), dedupe(), getCached(), inflight (+49 more)

### Community 1 - "GrowthJourneyService.js"
Cohesion: 0.05
Nodes (59): Footer(), MobileSectionNav(), SectionHeader(), FullPageLoader(), Topbar(), subscribeLoginHistory(), DetailSpinner(), EmptyGarden() (+51 more)

### Community 2 - "VideoRecommendations.jsx"
Cohesion: 0.16
Nodes (18): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), fetchVideoRecommendations() (+10 more)

### Community 3 - "UpcomingService.js"
Cohesion: 0.07
Nodes (22): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, TimelineItem(), COLLAPSED_LIMIT, TYPE_STYLES, PlantAidUpcomingPreview() (+14 more)

### Community 4 - "LiveScanner.jsx"
Cohesion: 0.08
Nodes (50): ANGLE_GUIDES, devicePitchGuidance(), framingThresholds(), getProfile(), getPurpose(), GUIDE_LIMITS, LARGE_PLANT_STEPS, PROFILE_ORDER (+42 more)

### Community 5 - "cvAlgorithms.test.js"
Cohesion: 0.11
Nodes (23): scenes, sizes, tot, ious, r, rows, scene(), spotted() (+15 more)

### Community 6 - "Diagnostic.js"
Cohesion: 0.17
Nodes (16): DISCOLOR_VERSION, auth, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult() (+8 more)

### Community 7 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 8 - "responsive-audit.mjs"
Cohesion: 0.07
Nodes (26): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+18 more)

### Community 9 - "PlantAnalysis.js"
Cohesion: 0.16
Nodes (17): GEMINI_MODELS, buildGeminiPrompt(), discoverModels(), modelTracker, savePlantAnalysis(), tryModel(), tryModels(), wait() (+9 more)

### Community 10 - "react-icons"
Cohesion: 0.07
Nodes (11): NotificationsDropdown(), devs, ScanHistory(), ScanThumb(), PlantSelector(), DeveloperModal(), HelpModal(), LogoutModal() (+3 more)

### Community 11 - "react"
Cohesion: 0.11
Nodes (11): FeedbackModal(), ProfileDropdown(), METHOD_CONFIG, NAV_ITEMS, TYPE_CONFIG, NAV_ITEMS, MyPlantsStrip(), PlantThumb() (+3 more)

### Community 12 - "DashboardServices.js"
Cohesion: 0.15
Nodes (20): cacheLocation(), clearHomeLocation(), fetchFromProvider(), fetchIPLocation(), fetchRecentJournals(), fetchTodayReminders(), fetchUpcomingReminders(), fetchUserPlants() (+12 more)

### Community 13 - "discoloration.js"
Cohesion: 0.19
Nodes (23): CAUTIONS, classify(), DISCOLOR_CONFIG, measureDiscoloration(), summarizeQualityForStorage(), clamp(), close(), connectedComponents() (+15 more)

### Community 14 - "NotificationSoundController.jsx"
Cohesion: 0.19
Nodes (16): KIND_PREF, NotificationSoundController(), safePath(), BURST_GAP_MS, categoryAllows(), classifyNotificationDoc(), groupKeyFor(), newlyDueReminders() (+8 more)

### Community 15 - "firebase.js"
Cohesion: 0.14
Nodes (12): db, firebaseConfig, AddSpecimenModal(), fetchPlantCatalog(), CHILD_COLLECTIONS, publishJournalEntry(), plantsData, normalizeName() (+4 more)

### Community 16 - "offlineStore.js"
Cohesion: 0.25
Nodes (24): createDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError(), isOnline() (+16 more)

### Community 17 - "careLogic.js"
Cohesion: 0.13
Nodes (34): saveScanToGarden(), buildCareGuidePrompt(), completeCareGuide(), fetchCareGuideAI(), addDays(), atCareHour(), buildCareTasks(), CARE_HOUR (+26 more)

### Community 18 - "PlantAid – System Revisions (para sa Dec 16)"
Cohesion: 0.08
Nodes (23): 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4), 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?"), 1c. Ask PlantAid (AI Assist), 2. Kapag umuulan, 2b. Clickable na forecast, 2c. Tamang temperatura ngayong araw, 3. Plant tracking, 3b. Ayos: Quick Scan → Save to My Garden (+15 more)

### Community 19 - "CameraSheet.jsx"
Cohesion: 0.22
Nodes (11): CameraSheet(), ErrorState(), ScanningState(), BatchThumb(), ScannerViewport(), ORGANS, thumbUrl(), updateUserSettings() (+3 more)

### Community 20 - "Profile.jsx"
Cohesion: 0.13
Nodes (10): PasswordSection(), Profile(), changePassword(), fetchUserProfile(), fetchUserStats(), formatMemberSince(), getInitials(), updateDisplayName() (+2 more)

### Community 21 - "PlantService.js"
Cohesion: 0.31
Nodes (8): addPlantToCatalog(), addPlantToGarden(), fetchAddedPlantIdSet(), fetchUserPlantsByUser(), loadDirectoryData(), removePlantFromGarden(), togglePlantInGarden(), removeCareSchedule()

### Community 22 - "ReminderService.js"
Cohesion: 0.14
Nodes (16): AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder(), datetimeLocalToTimestamp(), fetchAllReminders(), fetchTodayReminders() (+8 more)

### Community 23 - "frameAnalyzer.js"
Cohesion: 0.19
Nodes (14): boxIntersectionArea(), evaluateFraming(), FEEDBACK_MESSAGES, FRAMING_CONFIG, FRAMING_VERSION, pickFeedbackKey(), validBox(), frameMotion() (+6 more)

### Community 24 - "useScanSession.js"
Cohesion: 0.19
Nodes (14): App(), realGUM, WebcamCapture(), userFacingScanError(), useScanSession(), convertToJpeg(), fileToPlantIdBase64(), acceptImageFiles() (+6 more)

### Community 25 - "VerifyEmailModal.jsx"
Cohesion: 0.31
Nodes (8): @emailjs/browser@^4.4.1, VerifyEmailModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode(), @emailjs/browser

### Community 26 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 27 - "TipSlider.jsx"
Cohesion: 0.05
Nodes (28): PlantThumb(), MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, PlantAnalysisCard(), getDifficultyConfig(), getPageItems(), Pagination() (+20 more)

### Community 28 - "imageQuality.js"
Cohesion: 0.18
Nodes (17): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+9 more)

### Community 29 - "getActiveUserId"
Cohesion: 0.26
Nodes (13): deleteDocOnlineFirst(), getActiveUserId(), remoteThenLocalDoc(), fetchPlantById(), fetchUserPlantById(), updatePlantHealth(), deleteStageLog(), deleteScanRecord() (+5 more)

### Community 30 - "GardenDashboard.jsx"
Cohesion: 0.14
Nodes (12): CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), FALLBACK_IMAGE, GROWTH_STAGES, GardenDashboard(), completeReminder() (+4 more)

### Community 31 - "plantaid-tick.yml"
Cohesion: 0.11
Nodes (18): concurrency, cancel-in-progress, group, CRON_SECRET, PLANTAID_URL, jobs, tick, name (+10 more)

### Community 32 - "PlantAid algorithms"
Cohesion: 0.12
Nodes (13): 1. Plant localization and framing guidance, 2. Image-quality assessment, 3. Leaf discoloration measurement, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Camera viewport, guide and coordinate systems (`viewport.js`), Capture gating (Quick Capture and Diagnostic Scanner) (+5 more)

### Community 33 - "PlantIdResultPanle.jsx"
Cohesion: 0.26
Nodes (7): NotPlantState(), QuickResult(), LeafConditionCard(), NotAPlantCard(), PlantIdResultPanel(), formatConfidence(), getHealthConfig()

### Community 34 - "season.js"
Cohesion: 0.22
Nodes (15): fetchWeather(), getBotanicalInsight(), COUNTRY_SEASONS, getSeason(), getSeasonalTip(), NORTHERN_RAINY_MONTHS, resolveClimate(), SOUTHERN_RAINY_MONTHS (+7 more)

### Community 35 - "dependencies"
Cohesion: 0.09
Nodes (27): dependencies, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8, material-symbols@^0.44.11, @mui/icons-material@^9.0.1 (+19 more)

### Community 36 - "pushClient.js"
Cohesion: 0.24
Nodes (11): app, NotificationsModal(), NotificationSoundSetting(), notificationSound, enablePush(), getPushStatus(), isIos(), isStandalone() (+3 more)

### Community 37 - "plantProblems.js"
Cohesion: 0.24
Nodes (14): TONES, PlantProblemPanel(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS, pick() (+6 more)

### Community 38 - "geminiIdentifyFallback.js"
Cohesion: 0.26
Nodes (15): measurementNote(), assessPlantHealthWithGemini(), asText(), buildImageParts(), clamp01(), HEALTH_PROMPT, IDENTIFICATION_PROMPT, identifyPlantWithGeminiFallback() (+7 more)

### Community 39 - "phoneNotify.js"
Cohesion: 0.17
Nodes (20): formatDate(), formatLoginDate(), METHOD_CONFIG, Notification(), TYPE_CONFIG, serverPushActive(), usePhoneReminders(), askPhoneNotifications() (+12 more)

### Community 40 - "cron/tick.js"
Cohesion: 0.21
Nodes (12): authorizedCron(), handler(), AdminConfigError, getAdminDb(), getAdminMessaging(), readServiceAccount(), createAdminStore(), createFcmSender() (+4 more)

### Community 41 - "PlantDetailService.js"
Cohesion: 0.06
Nodes (56): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index() (+48 more)

### Community 42 - "TaskItem.jsx"
Cohesion: 0.23
Nodes (5): TaskItem(), CATEGORIES, CATEGORY_COLORS, TYPE_TO_CAT, formatTaskTime()

### Community 43 - "healthAssessment.js"
Cohesion: 0.21
Nodes (12): 4. Validation of structured AI findings, corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou() (+4 more)

### Community 44 - "DailyCare.jsx"
Cohesion: 0.30
Nodes (8): CalendarCard(), DailyCare(), SeeMoreToggle(), UpcomingTasks(), formatDate(), formatTime(), reminderBadgeClass(), ReminderIcon()

### Community 45 - "Weather-Insight.jsx"
Cohesion: 0.24
Nodes (14): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), fetchForecast(), WeatherDayCard() (+6 more)

### Community 46 - "notificationPolicy.js"
Cohesion: 0.15
Nodes (16): classifyFcmError(), clean(), DEFAULT_PUSH_SETTINGS, dueTasksToNotify(), isDone(), limitBurst(), messageForGroup(), messageForTask() (+8 more)

### Community 47 - "TaskManagerService.js"
Cohesion: 0.25
Nodes (13): PlantAidTaskManager(), completeTask(), computeTaskStats(), createTask(), deleteTask(), fetchPendingTasks(), fetchTasks(), fetchUserPlantsForSelector() (+5 more)

### Community 48 - "GardenService.js"
Cohesion: 0.20
Nodes (13): remoteThenLocal(), computeGardenStats(), createReminder(), fetchFeaturedPlant(), fetchTodayReminders(), fetchUserPlants(), inferSunlightKey(), loadGardenDashboard() (+5 more)

### Community 49 - "_lib/tick.js"
Cohesion: 0.31
Nodes (12): dispatchPush(), emit(), makeNotification(), makeSendContext(), MAX_PUSH_ATTEMPTS, newStats(), retryPending(), runTick() (+4 more)

### Community 50 - "tick.test.js"
Cohesion: 0.20
Nodes (9): clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), devs, setup(), T0 (+1 more)

### Community 51 - "devDependencies"
Cohesion: 0.19
Nodes (13): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, eslint (+5 more)

### Community 52 - "DiagnosticScan.jsx"
Cohesion: 0.16
Nodes (15): MobileNav(), DiagnosticScan(), fetchScanHistory(), runAnalysisPipeline(), addDetailedStageLog(), AnnotatedImage(), DiscolorationCard(), SEVERITY_STYLE (+7 more)

### Community 53 - "ThemeContext.jsx"
Cohesion: 0.18
Nodes (13): react-dom@^19.2.6, getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider(), useTheme() (+5 more)

### Community 54 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 55 - "weatherAdapt.js"
Cohesion: 0.37
Nodes (13): processUser(), adjustmentRecord(), buildWeatherInput(), dayKey(), rainAssessment(), summarizeForecastDays(), taskPatchForDecision(), adaptScheduleToWeather() (+5 more)

### Community 56 - "TaskManagement.jsx"
Cohesion: 0.07
Nodes (5): DashboardToday(), completeReminder(), TODAY, getGreeting(), useGreeting()

### Community 57 - "Settings.jsx"
Cohesion: 0.12
Nodes (9): DEFAULT_SETTINGS, fetchAutoSavePreference(), fetchUserProfile(), loadSettingsData(), mirrorKey(), readAutoSaveMirror(), resolveAutoSave(), setAutoSavePreference() (+1 more)

### Community 58 - "useAuth"
Cohesion: 0.15
Nodes (24): App(), NotFound(), ProtectedRoute(), EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep() (+16 more)

### Community 59 - "autoSave.js"
Cohesion: 0.29
Nodes (10): isAutoSaveEnabled(), linkScan(), plantDocIdForScan(), saveScanToCollection(), compressPhoto(), encode(), loadImage(), PHOTO_MAX_DIM (+2 more)

### Community 60 - "weatherScheduling.js"
Cohesion: 0.26
Nodes (12): dayNumber(), daysBetweenKeys(), daysSinceLastWatered(), decideWeatherActions(), freshWithin(), isDone(), isMeaningfulObservedCode(), isThunderOrRainCode() (+4 more)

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
Cohesion: 0.10
Nodes (13): ScanLogCard(), FILTERS, STATUS_THEMES, ScanDetailModal(), ScanningHistoryLogs(), deriveStatusLabel(), deriveStatusType(), fetchScanHistory() (+5 more)

### Community 65 - "scanToGarden.test.js"
Cohesion: 0.35
Nodes (10): catalogIdForSpecies(), evaluateScanForSave(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields(), parseFrequencyDays(), toHealthStatus() (+2 more)

### Community 66 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 67 - "weatherScheduling.test.js"
Cohesion: 0.29
Nodes (9): WEATHER_RULES, at(), dryDay, NOW, plant(), rainyDay, run(), water() (+1 more)

### Community 68 - "createSoundService"
Cohesion: 0.33
Nodes (9): createSoundService(), dispose(), ensureAudio(), play(), preload(), setEnabled(), stop(), unlock() (+1 more)

### Community 70 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + Vite

### Community 71 - "ProfileModal.jsx"
Cohesion: 0.42
Nodes (6): getInitials(), Photo(), SafeAvatar(), Avatar(), ProfileModal(), updateUserProfile()

### Community 73 - "createNotificationHub"
Cohesion: 0.57
Nodes (7): createNotificationHub(), handle(), handleDueReminders(), loadSeen(), markSeen(), saveSeen(), seenKey()

### Community 74 - "AuthProvider"
Cohesion: 0.32
Nodes (12): AuthProvider(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle(), logout(), register() (+4 more)

### Community 75 - "useScanCache"
Cohesion: 0.70
Nodes (4): clearCacheStorage(), readCache(), useScanCache(), writeCache()

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `GrowthJourneyService.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `LiveScanner.jsx`, `react`, `DashboardServices.js`, `NotificationSoundController.jsx`, `firebase.js`, `careLogic.js`, `CameraSheet.jsx`, `Profile.jsx`, `ReminderService.js`, `VerifyEmailModal.jsx`, `TipSlider.jsx`, `GardenDashboard.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `pushClient.js`, `plantProblems.js`, `phoneNotify.js`, `PlantDetailService.js`, `TaskItem.jsx`, `DailyCare.jsx`, `Weather-Insight.jsx`, `DiagnosticScan.jsx`, `ThemeContext.jsx`, `TaskManagement.jsx`, `Settings.jsx`, `useAuth`, `HistoryLogs.jsx`, `GardenDashboard/components/index.js`, `ProfileModal.jsx`, `PlantDirectory.jsx`, `DiagnosticScan/components/index.js`?**
  _High betweenness centrality (0.234) - this node is a cross-community bridge._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07578947368421053 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `GrowthJourneyService.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `LiveScanner.jsx`, `react-icons`, `DashboardServices.js`, `NotificationSoundController.jsx`, `firebase.js`, `CameraSheet.jsx`, `Profile.jsx`, `ReminderService.js`, `useScanSession.js`, `VerifyEmailModal.jsx`, `TipSlider.jsx`, `GardenDashboard.jsx`, `PlantIdResultPanle.jsx`, `season.js`, `dependencies`, `pushClient.js`, `plantProblems.js`, `phoneNotify.js`, `PlantDetailService.js`, `TaskItem.jsx`, `DailyCare.jsx`, `Weather-Insight.jsx`, `GardenService.js`, `DiagnosticScan.jsx`, `ThemeContext.jsx`, `TaskManagement.jsx`, `Settings.jsx`, `useAuth`, `HistoryLogs.jsx`, `ProfileModal.jsx`, `useScanCache`, `PlantDirectory.jsx`, `ScanTips.jsx`?**
  _High betweenness centrality (0.168) - this node is a cross-community bridge._
- **Should `GrowthJourneyService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05434173669467787 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `firebase.js` to `GrowthJourneyService.js`, `UpcomingService.js`, `Diagnostic.js`, `PlantAnalysis.js`, `DashboardServices.js`, `NotificationSoundController.jsx`, `offlineStore.js`, `careLogic.js`, `Profile.jsx`, `PlantService.js`, `ReminderService.js`, `TipSlider.jsx`, `getActiveUserId`, `dependencies`, `pushClient.js`, `PlantDetailService.js`, `Weather-Insight.jsx`, `TaskManagerService.js`, `GardenService.js`, `DiagnosticScan.jsx`, `weatherAdapt.js`, `Settings.jsx`, `useAuth`, `autoSave.js`, `notificationService.js`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `UpcomingService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07200929152148665 - nodes in this community are weakly interconnected._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08248587570621468 - nodes in this community are weakly interconnected._
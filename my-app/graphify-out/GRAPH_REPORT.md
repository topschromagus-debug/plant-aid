# Graph Report - my-app  (2026-12-12)

## Corpus Check
- 354 files · ~195,632 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, .example 1, (none) 1)

## Summary
- 1726 nodes · 4954 edges · 80 communities (76 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `800db81f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- _lib/tick.js
- growthAssessment.js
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
- Setting.js
- evaluateFraming
- useScanSession.js
- VideoRecommendations.jsx
- react
- UpcomingService.js
- cvAlgorithms.test.js
- imageQuality.js
- GardenService.js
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
- useAuth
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
- AuthContext.jsx
- scannerViewport.test.js
- Profile.jsx
- Diagnostic.js
- CameraSheet.jsx
- responsive-audit.mjs
- DailyCare.jsx
- careSchedule.js
- healthAssessment.js
- PlantDetail.jsx
- youtubeClient.js
- Login.jsx
- PlantDirectory.jsx
- functions
- vite.config.js
- AuthProvider
- scanToGarden.test.js
- PlantAid algorithms
- react-icons
- Deployment, setup and verification status
- sunlightLabel
- Settings.jsx
- getActiveUserId
- NotificationsModal.jsx
- formatConfidence
- scripts
- React + Vite
- Plantseeder.js
- ScanHistory.jsx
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
- `2. Kapag umuulan` --references--> `postponeWateringForRain()`  [INFERRED]
  REVISIONS_DEC16.md → src/service/careSchedule.js
- `4. Validation of structured AI findings` --references--> `crossCheckWithMeasurement()`  [INFERRED]
  docs/ALGORITHMS.md → src/algorithms/healthAssessment.js
- `2b. Clickable na forecast` --references--> `fetchForecast()`  [INFERRED]
  REVISIONS_DEC16.md → src/pages/DashboardToday/services/DashboardServices.js
- `Scanner architecture: static guide + post-capture validation` --references--> `canCapture()`  [INFERRED]
  docs/ALGORITHMS.md → src/scan/scanUi.js
- `Capture gating (Quick Capture and Diagnostic Scanner)` --references--> `runScanPipeline()`  [INFERRED]
  docs/ALGORITHMS.md → src/pages/DiagnosticScan/services/Diagnostic.js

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

## Communities (80 total, 4 thin omitted)

### Community 0 - "_lib/tick.js"
Cohesion: 0.07
Nodes (69): dispatchTest(), dispatchPush(), emit(), makeNotification(), makeSendContext(), MAX_PUSH_ATTEMPTS, newStats(), processUser() (+61 more)

### Community 1 - "growthAssessment.js"
Cohesion: 0.17
Nodes (15): APP_STAGE_FOR, APP_STAGES, assessGrowthStage(), describe(), followUpDue(), GROWTH_RULES_VERSION, GROWTH_THRESHOLDS, index() (+7 more)

### Community 2 - "TipSlider.jsx"
Cohesion: 0.16
Nodes (21): PlantThumb(), PlantRow(), addPlantToGarden(), careLevel(), fetchAddedPlantIdSet(), fetchAllPlants(), fetchUserPlantsByUser(), findUserPlant() (+13 more)

### Community 3 - "GrowthJourneyService.js"
Cohesion: 0.09
Nodes (36): DetailSpinner(), EmptyGarden(), ErrorBanner(), GrowthTimeline(), HealthBadge(), PlantHeroCard(), PlantSelectorCard(), StageDot() (+28 more)

### Community 4 - "PlantDetailService.js"
Cohesion: 0.21
Nodes (11): lookup, JournalLogsView(), addJournalEntry(), deleteJournalEntry(), fetchMasterPlant(), fetchPlantJournals(), fetchPlantReminderHistory(), fetchPlantReminders() (+3 more)

### Community 5 - "LiveScanner.jsx"
Cohesion: 0.13
Nodes (31): ANGLE_GUIDES, devicePitchGuidance(), framingThresholds(), getProfile(), getPurpose(), GUIDE_LIMITS, guideRect(), LARGE_PLANT_STEPS (+23 more)

### Community 6 - "youtube.test.js"
Cohesion: 0.13
Nodes (24): AuthConfigError, verified, verifyFirebaseToken(), consumeSearchBudget(), getCached(), inflight, resetForTests(), setCached() (+16 more)

### Community 7 - "TaskManagement.jsx"
Cohesion: 0.12
Nodes (26): getPageItems(), Pagination(), ActivePrescriptions(), MobileNav(), StatBar(), TaskItem(), TaskModal(), h() (+18 more)

### Community 8 - "NotificationSoundController.jsx"
Cohesion: 0.13
Nodes (27): KIND_PREF, BURST_GAP_MS, categoryAllows(), classifyNotificationDoc(), createNotificationHub(), handle(), handleDueReminders(), loadSeen() (+19 more)

### Community 9 - "package.json"
Cohesion: 0.08
Nodes (32): dependencies, @emailjs/browser@^4.4.1, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, firebase@^12.14.0, firebase-admin@^14.6.0, @fontsource/manrope@^5.2.8, @fontsource/plus-jakarta-sans@^5.2.8 (+24 more)

### Community 10 - "fillImages.mjs"
Cohesion: 0.12
Nodes (30): acquire(), arg(), backoffDelay(), buildOutput(), cleanName(), commonsImageUrl(), commonsSearch(), DEFAULT_OUT (+22 more)

### Community 11 - "careSchedule.js"
Cohesion: 0.18
Nodes (19): addDays(), atCareHour(), buildCareTasks(), CARE_HOUR, careLog(), firstCareTime(), isRainToday(), isReminderDone() (+11 more)

### Community 12 - "geminiIdentifyFallback.js"
Cohesion: 0.26
Nodes (15): assessPlantHealthWithGemini(), asText(), buildImageParts(), clamp01(), HEALTH_PROMPT, IDENTIFICATION_PROMPT, identifyPlantWithGeminiFallback(), NO_HEALTH (+7 more)

### Community 13 - "push.js"
Cohesion: 0.16
Nodes (19): describeUserAgent(), allowedDelays(), BASE_DELAYS, COOLDOWN_MS, cooldownReason(), expireIfStale(), iso(), newTestId() (+11 more)

### Community 14 - "proxies.test.js"
Cohesion: 0.12
Nodes (14): resetPlantIdCacheForTests(), clone(), createFakePush(), createFakeStore(), dryWeather(), rainyWeather(), genBody, img (+6 more)

### Community 15 - "HistoryLogs.jsx"
Cohesion: 0.17
Nodes (19): BackButton(), DeleteModal(), EmptyState(), FilterBar(), ScanLogCard(), StatsStrip(), FILTERS, STATUS_THEMES (+11 more)

### Community 16 - "pushClient.js"
Cohesion: 0.18
Nodes (26): buildRows(), clock(), describeTest(), PushPanel(), registeredSafe(), TONE, apiFetch(), confirmTest() (+18 more)

### Community 17 - "DashboardServices.js"
Cohesion: 0.17
Nodes (18): cacheLocation(), clearHomeLocation(), fetchFromProvider(), fetchIPLocation(), fetchRecentJournals(), fetchTodayReminders(), fetchUpcomingReminders(), fetchUserPlants() (+10 more)

### Community 18 - "Setting.js"
Cohesion: 0.42
Nodes (8): fetchAutoSavePreference(), fetchUserProfile(), loadSettingsData(), mirrorKey(), readAutoSaveMirror(), resolveAutoSave(), setAutoSavePreference(), writeAutoSaveMirror()

### Community 19 - "evaluateFraming"
Cohesion: 0.19
Nodes (13): boxIntersectionArea(), evaluateFraming(), FRAMING_CONFIG, FRAMING_VERSION, validBox(), summarizeQualityForStorage(), analyzeStill(), decodeToImageData() (+5 more)

### Community 20 - "useScanSession.js"
Cohesion: 0.23
Nodes (12): App(), realGUM, WebcamCapture(), convertToJpeg(), fileToPlantIdBase64(), acceptImageFiles(), isImageFile(), makeThumbnailDataUrl() (+4 more)

### Community 21 - "VideoRecommendations.jsx"
Cohesion: 0.10
Nodes (26): useVideoLanguage(), VideoCard(), VideoPlayerModal(), MESSAGES, RETRYABLE, VideoRecommendations(), VideoSkeleton(), AllTipsGrid() (+18 more)

### Community 22 - "react"
Cohesion: 0.16
Nodes (10): react, NotificationsDropdown(), devs, geocodePHPlace(), LocationPickerModal(), LogoutModal(), Modal(), ProfileModal() (+2 more)

### Community 23 - "UpcomingService.js"
Cohesion: 0.09
Nodes (25): AddReminderModal(), TYPE_ICONS, TYPE_STYLES, sliderImages, HeroSection(), TimelineItem(), Toast(), UpcomingPanel() (+17 more)

### Community 24 - "cvAlgorithms.test.js"
Cohesion: 0.15
Nodes (20): ious, r, rows, canCapture(), scene(), spotted(), garden(), bboxIou() (+12 more)

### Community 25 - "imageQuality.js"
Cohesion: 0.20
Nodes (16): assessImageQuality(), collectMessages(), CRITICAL, evalBlur(), evalBrightness(), evalClip(), exposureStats(), IQ_THRESHOLDS (+8 more)

### Community 26 - "GardenService.js"
Cohesion: 0.08
Nodes (39): AddSpecimenModal(), CareScheduleList(), FeaturedPlantCard(), PlantListModal(), PlantThumb(), QuickActions(), StatCards(), FALLBACK_IMAGE (+31 more)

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
Nodes (24): createDocOnlineFirst(), deleteDocOnlineFirst(), deserializeVal(), emptyState(), flushAll(), flushPending(), getPendingCount(), isNetworkError() (+16 more)

### Community 31 - "PlantAnalysis.js"
Cohesion: 0.16
Nodes (17): GEMINI_MODELS, buildGeminiPrompt(), discoverModels(), modelTracker, savePlantAnalysis(), tryModel(), tryModels(), backendConfigMessage() (+9 more)

### Community 32 - "ReminderService.js"
Cohesion: 0.15
Nodes (19): readAll(), remoteThenLocal(), fetchJournalsByPlant(), AddReminderModal(), TaskRow(), TYPE_ICONS, TYPE_STYLES, createReminder() (+11 more)

### Community 33 - "FullPageLoader"
Cohesion: 0.18
Nodes (17): App(), Footer(), MobileSectionNav(), NotificationSoundController(), FullPageLoader(), NotFound(), ResetConfirm(), ProtectedRoute() (+9 more)

### Community 34 - "DiagnosticScan.jsx"
Cohesion: 0.16
Nodes (24): CameraSheet(), ErrorState(), ScanningState(), ScanTips(), ScanSuccessModal(), clearCacheStorage(), readCache(), useScanCache() (+16 more)

### Community 35 - "PlantIdResultPanle.jsx"
Cohesion: 0.18
Nodes (11): MIN_CONFIDENT_PROBABILITY, PLANT_VIDEO_TOPICS, TIP_CATEGORY_TOPIC, AnalysisSection(), AnalysisSkeleton(), ConfidenceBar(), InfoRow(), Pill() (+3 more)

### Community 36 - "build-ph-locations.cjs"
Cohesion: 0.10
Nodes (13): bundle, cities, dir, fs, municipalities, outDir, path, provinces (+5 more)

### Community 37 - "useAuth"
Cohesion: 0.17
Nodes (17): react-router-dom, FeedbackModal(), ProfileDropdown(), SectionHeader(), METHOD_CONFIG, NAV_ITEMS, Topbar(), TYPE_CONFIG (+9 more)

### Community 38 - "http.js"
Cohesion: 0.38
Nodes (16): handler(), dedupe(), fetchWithTimeout(), methodGuard(), readJson(), redact(), requireUser(), secret() (+8 more)

### Community 39 - "ThemeContext.jsx"
Cohesion: 0.18
Nodes (13): react-dom@^19.2.6, react-dom, getSystemDark(), MODES, readMode(), subscribeSystem(), ThemeContext, ThemeProvider() (+5 more)

### Community 40 - "Weather-Insight.jsx"
Cohesion: 0.24
Nodes (13): DayDetail(), ForecastTile(), heroIcon(), iconTone(), MetricTile(), WeatherInsight(), fetchForecast(), WeatherDayCard() (+5 more)

### Community 41 - "season.js"
Cohesion: 0.22
Nodes (15): fetchWeather(), getBotanicalInsight(), COUNTRY_SEASONS, getSeason(), getSeasonalTip(), NORTHERN_RAINY_MONTHS, resolveClimate(), SOUTHERN_RAINY_MONTHS (+7 more)

### Community 42 - "plantProblems.js"
Cohesion: 0.24
Nodes (14): TONES, PlantProblemPanel(), careGuideLine(), commonProblemsForPlant(), getProblemAdvice(), isCommonForPlant(), OVERALL_LEVELS, pick() (+6 more)

### Community 43 - "readState.test.js"
Cohesion: 0.13
Nodes (20): attemptsKey(), checkAndNotifyOverdueReminders(), cooldownKey(), formatReminderDateTime(), getNotifiedSet(), getOverdueLabel(), QUOTA_STATUSES, readJson() (+12 more)

### Community 44 - "Register.jsx"
Cohesion: 0.26
Nodes (12): VerifyEmailModal(), Register(), SuccessModal(), CODE_TTL_MINUTES, generateCode(), MAX_ATTEMPTS, RESEND_COOLDOWN_SECONDS, sendVerificationCode() (+4 more)

### Community 45 - "JournalLogBook.jsx"
Cohesion: 0.14
Nodes (19): DeleteModal(), EmptyState(), EntryModal(), ImageDropzone(), JournalCard(), PlantSelector(), Toast(), JournalLogbook() (+11 more)

### Community 46 - "cron/tick.js"
Cohesion: 0.18
Nodes (14): authorizedCron(), handler(), AdminConfigError, getAdminDb(), readServiceAccount(), b64urlLen(), cleanEnv(), createAdminStore() (+6 more)

### Community 47 - "devDependencies"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, @types/react-dom@^19.2.3 (+7 more)

### Community 48 - "AuthContext.jsx"
Cohesion: 0.15
Nodes (11): firebase, safePath(), app, auth, db, firebaseConfig, AuthContext, CHILD_COLLECTIONS (+3 more)

### Community 49 - "scannerViewport.test.js"
Cohesion: 0.14
Nodes (19): PROFILE_ORDER, computePlacement(), cropRect(), keptFractionWhenCovering(), ok(), overlayBoxStyle(), overlayToStage(), overlayToVideo() (+11 more)

### Community 50 - "Profile.jsx"
Cohesion: 0.13
Nodes (22): getInitials(), Photo(), SafeAvatar(), EmailStep(), ForgotPasswordFlow(), generateOTP(), OtpVerificationStep(), ResetPasswordStep() (+14 more)

### Community 51 - "Diagnostic.js"
Cohesion: 0.20
Nodes (10): DISCOLOR_VERSION, clean(), hasUsableIdentification(), HEALTH_STATES, identifyPlant(), normalizePlantIdResponse(), reconcileHealthResult(), saveScanResult() (+2 more)

### Community 52 - "CameraSheet.jsx"
Cohesion: 0.43
Nodes (6): PhotoModeModal(), BatchThumb(), ScannerViewport(), ORGANS, thumbUrl(), useScannerViewMode()

### Community 53 - "responsive-audit.mjs"
Cohesion: 0.07
Nodes (24): W, test, login(), put(), ROUTES, s(), seedGarden(), seedUser() (+16 more)

### Community 54 - "DailyCare.jsx"
Cohesion: 0.25
Nodes (11): CalendarCard(), DailyCare(), HealthBadge(), MyPlantsStrip(), PlantThumb(), SeeMoreToggle(), UpcomingTasks(), formatDate() (+3 more)

### Community 55 - "careSchedule.js"
Cohesion: 0.20
Nodes (19): CarePlanCard(), CareRemindersView(), completeReminder(), deleteReminder(), formatTime(), reminderTypeMeta(), buildCareGuidePrompt(), completeCareGuide() (+11 more)

### Community 56 - "healthAssessment.js"
Cohesion: 0.22
Nodes (12): corroborateIssues(), clamp01(), crossCheckWithMeasurement(), FINDINGS_LIMITS, FINDINGS_PROMPT, FINDINGS_VERSION, iou(), measurementNote() (+4 more)

### Community 57 - "PlantDetail.jsx"
Cohesion: 0.25
Nodes (9): PlantPlaceholder(), ProgressView(), ScanProgress(), toScanRecord(), StagePill(), TABS, PlantDetails(), daysSincePlanted() (+1 more)

### Community 58 - "youtubeClient.js"
Cohesion: 0.26
Nodes (12): isValidVideoId(), blockedInPH(), clean(), fetchVideoDetails(), findVideos(), MAX_RESULTS, parseDuration(), QUOTA_REASONS (+4 more)

### Community 59 - "Login.jsx"
Cohesion: 0.53
Nodes (4): Login(), clearError(), logLoginActivity(), TermsModal()

### Community 60 - "PlantDirectory.jsx"
Cohesion: 0.29
Nodes (6): EmptyState(), GardenBadge(), Toast(), CATEGORIES, PlantDirectory(), loadDirectoryData()

### Community 61 - "functions"
Cohesion: 0.17
Nodes (10): maxDuration, maxDuration, maxDuration, maxDuration, crons, api/cron/tick.js, api/gemini.js, api/plantid.js (+2 more)

### Community 62 - "vite.config.js"
Cohesion: 0.18
Nodes (8): @tailwindcss/vite@^4.3.0, vite@^8.0.12, vite-plugin-pwa@^1.3.0, @vitejs/plugin-react@^6.0.1, @tailwindcss/vite, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 63 - "AuthProvider"
Cohesion: 0.40
Nodes (10): AuthProvider(), confirmNewPassword(), loadUserProfile(), login(), loginWithGithub(), loginWithGoogle(), register(), sendPasswordReset() (+2 more)

### Community 64 - "scanToGarden.test.js"
Cohesion: 0.23
Nodes (12): userFacingScanError(), useScanSession(), catalogIdForSpecies(), evaluateScanForSave(), inferSunlightKey(), mapAnalysisToCatalogFields(), MIN_AUTO_SAVE_CONFIDENCE, missingCatalogFields() (+4 more)

### Community 65 - "PlantAid algorithms"
Cohesion: 0.13
Nodes (14): 1. Plant localization and framing guidance, 2. Image-quality assessment, 3. Leaf discoloration measurement, 4. Validation of structured AI findings, 5. Weather-adaptive scheduling, 6. Evidence-based growth stage, 7. Scan comparison and progress charts, Camera viewport, guide and coordinate systems (`viewport.js`) (+6 more)

### Community 66 - "react-icons"
Cohesion: 0.14
Nodes (5): react-icons, MobileNav(), NavButton(), NotificationsPopup(), BentoGridTips()

### Community 67 - "Deployment, setup and verification status"
Cohesion: 0.22
Nodes (8): 1. What changed in the architecture, 2. Environment variables, 3. Manual steps (cannot be done from code), 4. Scheduler: what is and is not true, 5. Push notifications: what is verified, 6. Photos, 7. Test and verification status, Deployment, setup and verification status

### Community 68 - "sunlightLabel"
Cohesion: 0.33
Nodes (8): AskPlantAid(), BotanicalSpecsView(), deriveBotanicalSpecs(), sunlightLabel(), ASK_EXAMPLES, askAboutPlant(), buildAskPrompt(), listText()

### Community 69 - "Settings.jsx"
Cohesion: 0.46
Nodes (6): DeveloperModal(), Footer(), HelpModal(), HighWindAlert(), PlantAidSettingsView(), mergeTodayWithCurrent()

### Community 70 - "getActiveUserId"
Cohesion: 0.33
Nodes (9): getActiveUserId(), remoteThenLocalDoc(), fetchPlantById(), fetchUserPlantById(), updatePlantHealth(), deleteStageLog(), fetchScanById(), fetchJournalById() (+1 more)

### Community 71 - "NotificationsModal.jsx"
Cohesion: 0.43
Nodes (5): NotificationsModal(), NotificationSoundSetting(), DEFAULT_SETTINGS, NOTIFICATION_SOUND_URL, notificationSound

### Community 72 - "formatConfidence"
Cohesion: 0.39
Nodes (5): NotPlantState(), QuickResult(), LeafConditionCard(), NotAPlantCard(), formatConfidence()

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
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-icons` connect `react-icons` to `TipSlider.jsx`, `GrowthJourneyService.js`, `PlantDetailService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `package.json`, `careSchedule.js`, `HistoryLogs.jsx`, `DashboardServices.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `react`, `UpcomingService.js`, `GardenService.js`, `phoneNotify.js`, `ReminderService.js`, `FullPageLoader`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `useAuth`, `ThemeContext.jsx`, `Weather-Insight.jsx`, `season.js`, `plantProblems.js`, `Register.jsx`, `JournalLogBook.jsx`, `AuthContext.jsx`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `careSchedule.js`, `PlantDetail.jsx`, `Login.jsx`, `PlantDirectory.jsx`, `sunlightLabel`, `Settings.jsx`, `NotificationsModal.jsx`, `formatConfidence`, `ScanHistory.jsx`, `SucessModal.jsx`?**
  _High betweenness centrality (0.192) - this node is a cross-community bridge._
- **Should `_lib/tick.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06512345679012346 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `growthAssessment.js`, `TipSlider.jsx`, `GrowthJourneyService.js`, `PlantDetailService.js`, `LiveScanner.jsx`, `TaskManagement.jsx`, `package.json`, `HistoryLogs.jsx`, `pushClient.js`, `DashboardServices.js`, `useScanSession.js`, `VideoRecommendations.jsx`, `UpcomingService.js`, `GardenService.js`, `phoneNotify.js`, `ReminderService.js`, `FullPageLoader`, `DiagnosticScan.jsx`, `PlantIdResultPanle.jsx`, `useAuth`, `ThemeContext.jsx`, `Weather-Insight.jsx`, `season.js`, `plantProblems.js`, `Register.jsx`, `JournalLogBook.jsx`, `AuthContext.jsx`, `scannerViewport.test.js`, `Profile.jsx`, `CameraSheet.jsx`, `DailyCare.jsx`, `careSchedule.js`, `PlantDetail.jsx`, `Login.jsx`, `PlantDirectory.jsx`, `scanToGarden.test.js`, `react-icons`, `sunlightLabel`, `Settings.jsx`, `NotificationsModal.jsx`, `ScanHistory.jsx`?**
  _High betweenness centrality (0.149) - this node is a cross-community bridge._
- **Should `GrowthJourneyService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09361393323657474 - nodes in this community are weakly interconnected._
- **Why does `firebase` connect `AuthContext.jsx` to `_lib/tick.js`, `growthAssessment.js`, `TipSlider.jsx`, `GrowthJourneyService.js`, `PlantDetailService.js`, `TaskManagement.jsx`, `package.json`, `HistoryLogs.jsx`, `DashboardServices.js`, `Setting.js`, `UpcomingService.js`, `GardenService.js`, `offlineStore.js`, `PlantAnalysis.js`, `ReminderService.js`, `Weather-Insight.jsx`, `readState.test.js`, `JournalLogBook.jsx`, `Profile.jsx`, `Diagnostic.js`, `careSchedule.js`, `PlantDetail.jsx`, `PlantTip.js`, `Plantseeder.js`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `LiveScanner.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1253968253968254 - nodes in this community are weakly interconnected._
- **Should `youtube.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1319073083778966 - nodes in this community are weakly interconnected._
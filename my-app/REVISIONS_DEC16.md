# PlantAid – System Revisions (para sa Dec 16)

Base sa komento ng panel: pagsamahin ang care guide at scheduling (1.2 + 1.4), sino ang gumagawa ng task, ano ang ginagawa kapag umuulan, at kulang ang plant tracking.

## 1. Ang system na ang gumagawa ng care tasks (1.2 + 1.4)
- Pag-add ng halaman sa garden (mula sa **Plants directory** o sa **scan → Save to Garden**), awtomatikong gagawa ang system ng:
  - **Water [halaman]**: ngayong araw (o bukas ng 8 AM kung gabi na), at paulit-ulit ayon sa care guide (hal. every 3 days).
  - **Fertilize [halaman]**: pagkatapos ng isang buong interval (hal. after 30 days), paulit-ulit din.
  - **Check [halaman] for pests**: every 14 days, kung may pests na nakalista sa care guide.
  - Kapag may **nakitang sakit ang scan** (hal. "Leaf spot"): **Treat [halaman]: Leaf spot** ngayong araw, at **Re-scan [halaman] to check recovery** pagkatapos ng isang linggo.
- **Lahat ng halaman sa garden** ay awtomatikong nabibigyan ng schedule pagbukas ng Today, kasama ang mga na-add bago ang update. May abiso: "PlantAid created care tasks for N plants..."
- Kapag na-check ang task, **awtomatikong gagawin ang susunod** (completion date + interval).
- May label na **"From care guide"** ang mga auto task sa Daily Care.
- Kapag tinanggal ang halaman sa garden, buburahin din ang mga pending auto task nito.
- Puwede pa ring gumawa ng sariling task ang user (repot, custom).
- Pareho na ang "done" sa lahat ng screen (Today, Reminders, Tasks, Plant detail, Upcoming). Dati, iba ang field na ginagamit ng Today.

Files: `src/service/careSchedule.js`, `src/service/careLogic.js`, `PlantService.js`, `GardenService.js`, at ang completion functions ng bawat service.

## 1b. Care Plan tab (sagot sa "ano ang pagkakaiba ng scheduling sa guide?")
- Ang dating **Care Reminders** tab ng halaman ay **Care Plan** na.
- Sa itaas, makikita ang **care guide** (sunlight, watering every N days, fertilize every N days) at kung paano ito naging **automatic schedule**.
  - Guide = **ano** ang kailangan ng halaman.
  - Schedule = **kailan**, at ang system ang gumagawa nito mula sa guide.
- May label na "From care guide" ang auto tasks, at "Moved due to rain" ang mga inilipat dahil sa ulan.
- Para sa halamang nasa garden na bago ang update: may button na **"Create care schedule from guide."**

## 1c. Ask PlantAid (AI Assist)
- Sa Care Plan tab, puwedeng magtanong tungkol sa halaman, gaya ng *"Pwede ko bang diligan ng hugas bigas?"*
- Si Gemini ang sasagot gamit ang care guide ng halaman, sa wikang ginamit ng user (Tagalog, English, o Taglish), sa 2–4 na maikling pangungusap.
- Files: `src/service/askPlant.js`, `src/pages/PlantDetail/components/AskPlantAid.jsx`.

## 2. Kapag umuulan
- Sa pagbukas ng **Today**, kapag umuulan ngayon o uulan ngayong araw ayon sa forecast (OpenWeatherMap), **ililipat sa bukas** ang mga pending na watering task ngayong araw.
- May abiso sa Today: *"Rain is expected today in [lugar], so N watering task(s) were moved to tomorrow."*
- Isang beses lang ililipat ang isang task bawat araw. Kung uulan ulit bukas, ililipat ulit.

Files: `DashboardToday.jsx`, `Weather-Insight.jsx`, `careSchedule.js` (`postponeWateringForRain`).

## 2b. Clickable na forecast
- Puwede nang i-click ang bawat araw sa 5-day forecast (Today, Fri, Sat...).
- Lalabas ang detalye ng araw na iyon: petsa, paglalarawan, high/low, **rain chance**, humidity, wind, **forecast bawat 3 oras**, at **plant care advice** para sa araw na iyon (hal. "Rain is likely. Skip manual watering...").
- Galing sa live OpenWeatherMap forecast ang lahat ng data (`fetchForecast` sa `DashboardServices.js`).

## 2c. Tamang temperatura ngayong araw
- **Bug dati:** 30° ang kasalukuyang temperatura pero 29° ang "Today" sa forecast, kasi ang forecast ng hapon ay may natitirang oras lang (mas malamig sa gabi).
- **Ngayon:** pinagsasama ang live na temperatura at ang forecast, kaya hindi na mas mababa ang high ngayong araw kaysa sa kasalukuyan. Sa Today card at sa Settings ito.
- Kusang nagre-refresh ang weather **every 30 minutes** at **tuwing babalik sa tab**, kaya nagbabago ito bawat araw at oras. Laging bago ang kinukuha (walang cache).

## 3. Plant tracking
- Ang Progress tab ay gumagamit na ng **lahat** ng tasks ng halaman, kasama ang mga natapos (dati pending lang ang kinukuha), kaya tama ang Last watered at ang chart.
- **Tinanggal ang placeholder chart.** Ang pumalit ay **Care Activity (Last 6 Months)** na galing sa totoong data: bilang ng natapos na care tasks at journal logs ng halaman bawat buwan.
- Bagong **Care Log**: Last watered, Next watering, Last fertilized, Next fertilizing.
- Growth stages para sa halaman sa bahay: **Early Growth → Vegetative Growth → Flowering (para lang sa namumulaklak) → Mature**. Tinanggal ang Fruit Formation, Mature Fruiting, at ang "terpene" na text. Ang lumang records ay awtomatikong nagiging "Mature".

## 3b. Ayos: Quick Scan → Save to My Garden
- **Bug dati:** sa Quick Scan (camera button sa mobile nav), isinasara lang ng "Save to My Garden" ang modal at walang sine-save. Kaya hindi lumalabas sa My Collection ang halaman.
- **Ngayon:** kinukuha muna ang AI care analysis, tapos sine-save ang halaman sa garden gamit ang parehong function ng Diagnose page. Kasama rin ang auto care tasks.
- May abiso pagkatapos: "[Halaman] was added to My Collection. View"
- Lumilipat na rin sa susunod na Gemini model kapag "high demand" (503) ang isa.

## 3c. Halamang walang care guide (hal. Desert Rose mula sa scan)
- Kapag na-save ang halaman habang busy si Gemini, walang watering o fertilizing info, kaya walang auto tasks.
- **Ngayon:** pagbukas ng **Care Plan** tab, kusang kukuha ang PlantAid ng maikling care guide mula kay Gemini (sunlight, watering, fertilizing, pests, diseases), ise-save ito sa halaman, at gagawa ng auto tasks. May "AI is busy, tap to get the care guide again" na button kapag pumalya.
- Ginagawa rin ito sa pag-save ng scan at sa Today (para sa mga halamang walang schedule).
- Mas matalino na rin ang pagbasa ng dalas: "once a week" ay 7 araw, "monthly" ay 30, "daily" ay 1.

## 3d. Kusang gumagalaw ang growth stage
- Hindi na kailangang i-click ng user ang stage. Kusa itong umaabante kapag may nangyari sa system:
  - **Vegetative Growth**: 14 na araw sa garden, o **3 natapos na care tasks**, o journal na may "bagong dahon," "tumubo," o "new leaf"
  - **Flowering**: journal na may "namulaklak," "bulaklak," "flower," o "bloom"; o flowering plant na nasa kalahati na ng growth period
  - **Mature**: lumampas na sa growth period (growth days sa care guide)
- Sa **Stage History**, may label na **"Updated by PlantAid"** at dahilan, hal. "3 care tasks completed; the plant is growing."
- Abante lang ito, hindi pabalik. Puwede pa ring baguhin ng user ang stage sa Growth page.
- Tumatakbo ito sa **Today** (may abisong "Growth update: Oregano moved to Vegetative Growth"), sa **plant detail**, at sa **Growth** page.
- Files: `src/service/growthLogic.js`, `src/service/growthAuto.js`.

## 4. Maliit na ayos
- Pests at diseases: may kuwit na (hal. "Mealybugs, Spider mites, Fungus gnats"), at "—" kapag wala.
- Growth days mula sa Gemini: tama na ang basa ng "1-2 years" (365 araw) at "3 months" (90 araw). Dati "1 day" ang lumalabas.
- "1 day" / "N days".
- Ang label ng card ay **"Care Guide"** para sa halaman mula sa directory, at **"AI Care Tip"** lang kapag galing sa scan (Gemini).

## 4b. Leaf & plant condition sa bawat scan
- Sa bawat scan (Diagnose at Quick Scan), sinusuri ni Gemini ang **litrato** para sa:
  - **kulay ng dahon**: naninilaw (luma o lahat), brown na dulo, maputla, nangingitim
  - **sira sa dahon**: tuyo at malutong, butas, batik, napaso, kumukulot
  - **nalalanta**, **kalagayan ng tangkay** (bulok, humahaba, putol), at **nakikitang peste o sakit**
  - **gaano kalala**: Healthy, Minor problem, Needs attention, o **"Plant may be dying — act now"**
- Lumalabas ito sa **Identification** tab (maikling buod na may "What to do"), sa **Health Assessment** tab (buong detalye, at "What to do" bawat problema mula sa Plant Tips), at sa **Quick Scan**.
- Kapag "dying," may **"Act now to try to save it"** na 5 hakbang.
- Kapag may nakitang problema at sine-save sa garden, gagawa ang system ng **"Treat [halaman]: [problema]"** at **"Re-scan"** tasks.
- Files: `src/service/leafCheck.js`, `src/pages/DiagnosticScan/components/LeafConditionCard.jsx`.

## 4c. Problems & tips lalabas agad pagkatapos ng Quick Photo
- Pagkatapos mag-Quick Photo (o mag-upload), sa ilalim ng resulta may **"Problems & tips for [halaman]"** — kapareho ng panel sa Plant Tips page.
- **"Found in your photo"**: ang mga problemang nakita ng AI sa litrato (hal. naninilaw, tuyo at malutong) ay pula at **naka-select na agad**, kaya kita na ang "Why this may be happening", "What to do", at "So it does not happen again".
- Kung walang nakitang problema: **"Your plant looks healthy in the photo"**, at puwede pa ring pumili ng sintomas sa 6 na kategorya.
- Ang **"What to do"** sa orange na card sa itaas ay nag-i-scroll pababa sa tips.
- Pagkatapos ng **Save to My Garden**, lalabas ang **"Remind me to check this plant in 3 days"** (gagawa ng task ang system).
- Ganito rin sa **Diagnose**: may bagong tab na **"Problems & Tips"**.
- Files: `src/components/CameraSheet.jsx`, `src/components/QuickResult.jsx`, `src/pages/DiagnosticScan/components/PlantIdResultPanle.jsx`, `src/pages/TipSlider/components/PlantProblemPanel.jsx`.

## 4c-2. Tips sa mismong pop-up pagkatapos ng scan
- Ang pop-up na lumalabas pagkatapos ma-scan (Identified, Confidence, Health Status, Detected Anomalies) ay may **"Problems & tips for [halaman]"** na sa ilalim ng Health Status — sa Quick Scan at sa Diagnose.
- Ang **View more details** at **Save to My Garden** ay laging kita sa ibaba ng pop-up habang nag-i-scroll sa tips.
- Pagkatapos mag-Save, **hindi na nagsasara ang pop-up**: lalabas ang "[halaman] was added to My Collection", ang **Remind me to check this plant in 3 days**, at ang mga button na **Open My Collection** at **Done**.
- Files: `src/components/ScanTips.jsx` (bago), `src/pages/DiagnosticScan/components/SucessModal.jsx`, `src/components/CameraSheet.jsx`, `src/pages/DiagnosticScan/page/DiagnosticScan.jsx`.

## 4d. Ayos sa Plant.id at Gemini errors (Dec 10)
- **Mali ang isang model name:** `gemini-3-flash` ay walang ganoong model (ang tama ay `gemini-3-flash-preview`), kaya 404. Inayos ang listahan sa `src/service/geminiModels.js`.
- Kapag lahat ng nakalistang model ay 404, **tatanungin ng app ang Google** kung anong models ang puwede sa key ninyo, at iyon ang gagamitin.
- Ang model na 404 ay **hindi na susubukan ulit** sa session; ang naka-limit (429) o busy (503) ay **pinapahinga muna** (20–60 segundo) para hindi masayang ang requests.
- Kapag per-minute limit lang, **maghihintay nang isang beses** (max 15 segundo) at susubok ulit.
- Mas malinaw na error: "free Gemini limit for today is used up", "wait 1 minute", o "make a new key", kasama ang status ng bawat model.
- **Plant.id na wala nang credits:** malinaw na ang mensahe ("Plant.id: no credits left on this API key") at **lalaktawan na ang Plant.id** sa natitirang session, diretso na sa Gemini.
- **Mas tipid sa Gemini:** kapag Gemini ang nag-identify, kasama na sa iisang tawag ang leaf/plant condition (dati dalawang tawag).
- Mas malaking `maxOutputTokens` at `responseMimeType: application/json` para hindi maputol ang JSON; kapag sira ang JSON, susubok sa susunod na model.
- Files: `src/service/geminiModels.js` (bago), `PlantAnalysis.js`, `gemeni_model.js`, `Diagnostic.js`, `geminiIdentifyFallback.js`, `tests/geminiModels.test.js`.

## 4e. Biglaang ulan (hindi nasa forecast)
- Dati, isang beses lang sinusuri ang ulan pagbukas ng Today page.
- Ngayon, sinusuri ito **tuwing nire-refresh ang weather**: bawat 30 minuto at tuwing babalik ang user sa app. Kaya kapag biglang umulan, ililipat pa rin sa bukas ang watering task ngayong araw na hindi pa tapos.
- Isang beses lang inililipat ang bawat task kada araw.
- May **"Updated 10:30 AM · refreshes every 30 min"** sa ilalim ng lokasyon sa Climate Forecast card; nagbabago ito tuwing nire-refresh ang weather (pati kapag pinindot ang refresh button).
- Files: `src/pages/DashboardToday/page/DashboardToday.jsx`, `src/pages/DashboardToday/components/Weather-Insight.jsx`.

## 4f. Mas malinaw na error sa API key
- Kapag tinanggihan ang key, ipinapakita na ang **huling 4 na character ng key na ginagamit ng app** ("key ending in XXXX") at ang **mismong dahilan mula sa Google**.
- Tinatanggal na rin ang sobrang space at quotes sa key mula sa `.env`.
- Files: `PlantAnalysis.js`, `Diagnostic.js`.

## 4g. Phone notification para sa bawat reminder
- Sa **bell**, may "Turn on notifications". Pagka-allow, may notification sa phone tuwing due na ang task (hal. "PlantAid: Water Oregano"). Isang beses lang bawat task.
- Kapag "done" sa bell, kusa nang ginagawa ang susunod na task.
- Files: `src/service/phoneNotify.js`, `src/hooks/usePhoneReminders.js`, `public/notification-sw.js`, `TopBar.jsx`, `SectionHeader.jsx`, `Notification.jsx`, `vite.config.js`.

## 5. Plant Tips (bago)
- Ang **Tips** page ay listahan na ng **lahat ng halaman sa Plant Directory** (kasama ang mga galing sa scan), na may search at filter (All, My Garden, Flowering, Foliage, Herbal, Ornamental, Succulents, Other).
- Pag-click ng halaman, pipili ang user ng **ano ang nakikita niya**, sa 6 na kategorya:
  1. **Leaf color**: naninilaw (luma o lahat), brown na dulo, maputla, nangingitim o lumalambot
  2. **Leaf damage**: **tuyo at malutong**, may butas, may batik, napaso ng araw, kumukulot
  3. **Leaf wilting**: tuyo ang lupa, basa ang lupa, tuwing tanghali, pagkatapos i-repot
  4. **Stem condition**: malambot o bulok, humahaba at numinipis, baluktot o putol
  5. **Growth conditions**: mabagal, walang bulaklak, maliit na dahon, nakahilig, lumalabas ang ugat
  6. **Pest & disease symptoms**: mealybugs, spider mites, aphids, scale, whiteflies, fungus gnats, powdery mildew, rust, sooty mold
- Bawat problema: **likely causes** (inayos ayon sa halaman), **what to do** (hakbang-hakbang), at **prevent it**. Lahat ay iniaangkop sa care guide ng halaman. Halimbawa, sa Aloe Vera, "water about every 14 days"; sa Basil, "every 3 days."
- May **"Common problems for [halaman]"**, galing sa pests at diseases na nakalista sa halaman.
- **"Remind me to check this plant in 3 days"**: ang system ang gagawa ng task (kung nasa garden ang halaman). Kung wala pa sa garden: **"Add to My Garden,"** at gagawin ang care tasks.
- **Ask PlantAid** na may handang tanong para sa napiling problema.
- Ang dating 24 general tips ay nasa ibaba na lang bilang "General gardening tips." Tinanggal ang carousel para walang ulit.
- Files: `src/service/plantProblems.js`, `src/pages/TipSlider/components/PlantProblemPanel.jsx`, `src/pages/TipSlider/page/TipSlider.jsx`.

## 6. Tinanggal ang overlap
- Plant detail tabs: **Progress, Care Plan, Problems & Tips, Journal Logs**. Tinanggal ang **Botanical Specs** at **Videos**; nasa Care Plan na ang care data, at nasa Problems & Tips ang problema at sakit.
- Tinanggal ang mano-manong paggawa ng task: **"Schedule Care Task"** (Task Management), **"Add Reminder"** (top bar, mobile, Reminders page, Care Plan). Ang PlantAid na ang gumagawa ng lahat ng care tasks.
- **Daily Care** (Today): "Tap a task when you finish it," may label na "Made by PlantAid," ipinapakita ang dahilan ng task, at pagkatapos i-check: "Done! Next one is scheduled in N days."

## 7. Simpleng salita para sa beginners
- Isinulat ulit sa **simpleng English** ang lahat ng tips (32 problema), mga label, ang Care Plan, ang Daily Care notes, ang weather advice, ang Botanical Insight, at ang growth stages. Maikli ang mga pangungusap, pang-araw-araw ang salita, at walang teknikal na termino gaya ng "nitrogen," "root-bound," o "fungicide." May Tagalog pa rin ang bawat problema.
- Mga halimbawa:
  - "Why this may be happening" (dating "Likely causes")
  - "So it does not happen again" (dating "Prevent it")
  - "How your plant looks: A small problem / Needs care soon / Very sick — it may die. Act now"
- Pinapagamit din kay Gemini ang simpleng salita sa Ask PlantAid, sa photo check, at sa care guide.

- `npm test`: 38 tests, lahat pumasa (kasama ang 17 bagong tests para sa care schedule, ulan, at tracking).
- `npm run build`: pumasa.

## Paalala sa pag-deploy
1. Palitan ang `src/` at `tests/` ng laman ng zip na ito, o gamitin ang `plantaid_revisions.patch`.
2. Walang bagong environment variable o bagong library.
3. Ang mga halamang nasa garden na bago ang update ay awtomatikong mabibigyan ng tasks pagbukas ng Today.
4. I-test sa preview deployment bago i-promote sa production.

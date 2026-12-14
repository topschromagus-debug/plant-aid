import { useState, useRef, useCallback, useEffect } from 'react';
import { conditionProblemTitles } from '../../../service/plantProblems';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../Auth/Service/AuthContext';

import { Topbar, FullPageLoader, MobileNav, Footer } from '../../../components/index';
import {
  runScanPipeline,
  fetchScanHistory,

} from '../services/Diagnostic';
import {
  runAnalysisPipeline,
} from '../services/PlantAnalysis';
import { saveScanToCollection } from '../../../service/autoSave';
import { applyScanGrowthObservation } from '../../../service/growthAuto';
import { recordLatestHealth } from '../../../service/healthRecord';
import { scheduleProblemFollowUp } from '../../../service/careSchedule';

import {  ScanSuccessModal } from '../components/index';
import { MdErrorOutline, MdBiotech, MdHistory } from 'react-icons/md';
import {BentoGridTips,NotAPlantCard,PlantIdResultPanel,ScanHistory,ScannerViewport} from '../components/index'
import { useScanCache } from '../hooks/useScanCache';
import ScanTips from '../../../components/ScanTips';
import QualityReport from '../../../scan/QualityReport';
import AnnotatedImage, { DiscolorationCard } from '../../../scan/AnnotatedImage';


export default function DiagnosticScan() {
  const fileInputRef = useRef(null);
  const scanImagesRef = useRef([]);
  const lastFilesRef = useRef([]); // photos of the current scan (for the manual save fallback)
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const followUpPlantId = searchParams.get('plant'); // set when scanning an already-saved plant again
  const { currentUser } = useAuth();
  const userId = currentUser?.uid ?? null;

  // ── Scanner state ────────────────────────────────────────
  const [activeOrgan,    setActiveOrgan]    = useState('Auto');
  const [preview,        setPreview]        = useState('');
  const [scanImages,     setScanImages]     = useState([]); // object URLs of this scan's photos (for the annotated view)
  const [scanning,       setScanning]       = useState(false);
  const [scanResult,     setScanResult]     = useState(null);
  const [scanError,      setScanError]      = useState(null);
  const [qualityError,   setQualityError]   = useState(null); // ScanQualityError: photo rejected before analysis
  const [scanId,         setScanId]         = useState(null);

  // ── Gemini analysis state ────────────────────────────────
  const [analysis,        setAnalysis]        = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError,   setAnalysisError]   = useState(null);

  // ── History ──────────────────────────────────────────────
  const [history,        setHistory]        = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // ── NEW: Success modal state ─────────────────────────────
  const [modalOpen,    setModalOpen]    = useState(false);
  const [modalPlantData, setModalPlantData] = useState(null);

  // ── NEW: save-to-garden feedback state ───────────────────
  const [saving,  setSaving]  = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [savedUserPlantId, setSavedUserPlantId] = useState(null); // set after Save to My Garden

  // ── Scan cache (survives page reload) ────────────────────
  const { cached, saveCache, clearCache } = useScanCache(userId);

  // ── Load scan history on mount ───────────────────────────
  useEffect(() => {
    if (!userId) { setLoadingHistory(false); return; }
    (async () => {
      try {
        const data = await fetchScanHistory(userId, 8);
        setHistory(data);
      } catch (err) {
        console.error('Scan history load error:', err);
      } finally {
        setLoadingHistory(false);
      }
    })();
  }, [userId]);

  // ── Hydrate scan state from cache once userId resolves ───
  useEffect(() => {
    if (cached?.scanResult) {
      setScanResult(cached.scanResult);
      setAnalysis(cached.analysis || null);
      setScanId(cached.scanId || null);
      setActiveOrgan(cached.activeOrgan || 'Auto');
      // blob preview URLs die on reload — fall back to Plant.id's own image
      setPreview(cached.scanResult.suggestions?.[0]?.imageUrl || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cached]);


  const handleScanAnother = useCallback(() => {
  fileInputRef.current?.click();
}, []);

  // ── Handle file(s) → Plant.id → Gemini ───────────────────
  // CHANGED: fileOrFiles can now be a single File OR a File[] (3-9
  // photos) coming from ScannerViewport's multi-capture/multi-select flow.
  const handleFileSelected = useCallback(async (fileOrFiles, meta = {}) => {
    if (!userId) return;

    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    if (files.length === 0 || !files[0]) return;

    lastFilesRef.current = files;
    // Side effects stay out of the state updater (StrictMode runs updaters twice).
    scanImagesRef.current.forEach((u) => URL.revokeObjectURL(u));
    scanImagesRef.current = files.map((f) => URL.createObjectURL(f));
    setScanImages(scanImagesRef.current);
    const localUrl = URL.createObjectURL(files[0]);
    setPreview(localUrl);
    setScanResult(null);
    setScanError(null);
    setQualityError(null);
    setAnalysis(null);
    setAnalysisError(null);
    setScanId(null);
    setScanning(true);

    // Close modal if it was open from a previous scan
    setModalOpen(false);
    setModalPlantData(null);
    setSaveError(null);
    setSavedUserPlantId(null);

    try {
      const organ = activeOrgan === 'Auto' ? undefined : activeOrgan.toLowerCase();
      let plantForSave = null;
      let geminiForSave = null;

      // ── Step 1: Plant.id identification (single file or multi-photo array) ──
      const { scanId: newScanId, result } = await runScanPipeline(
        userId,
        files.length === 1 ? files[0] : files,
        { organ, mode: meta.mode, profileId: meta.profileId, purposeId: meta.purposeId ?? (followUpPlantId ? 'followup' : undefined) },
      );
      setScanResult(result);
      setScanId(newScanId);
      saveCache({ scanResult: result, scanId: newScanId, activeOrgan });

      if (result.isPlant) {
        fetchScanHistory(userId, 8).then(setHistory).catch(() => {});
      }

      setScanning(false);

      // ── NEW: Show success modal after successful plant scan ──
      if (result.isPlant && result.suggestions?.length > 0) {
        const topMatch = result.suggestions[0];
        const confidence = Math.round((topMatch?.probability ?? 0) * 100);

        plantForSave = {
          commonName:     topMatch?.commonNames?.[0] || topMatch?.name || 'Unknown Plant',
          scientificName: topMatch?.name || '',
          imageSrc:       topMatch?.imageUrl || '', // reference image only; the user's own photo is saved separately
          healthStatus:   result.isHealthy ? 'Healthy' : 'Needs Attention',
          anomalies:      [
                            ...(result.diseases ?? []).map(d => d.commonNames?.[0] || d.name),
                            ...conditionProblemTitles(result.condition),
                          ].join(', ') || 'None',
        };
        setModalPlantData({
          commonName:     topMatch?.commonNames?.[0] || topMatch?.name || 'Unknown Plant',
          scientificName: topMatch?.name || '',
          imageSrc:       topMatch?.imageUrl || localUrl,
          confidence,
          healthStatus:   result.isHealthy ? 'Healthy' : 'Needs Attention',
          // Diseases from the health check + problems seen on the leaves/stem
          anomalies:      [
                            ...(result.diseases ?? []).map(d => d.commonNames?.[0] || d.name),
                            ...conditionProblemTitles(result.condition),
                          ].join(', ') || 'None',
          condition:      result.condition ?? null,
        });
        setModalOpen(true);
      }

      // ── Step 2: Gemini analysis (runs after scan completes) ──
      if (result.isPlant && result.suggestions?.length > 0) {
        setAnalysisLoading(true);
        setAnalysisError(null);
        try {
          const { analysis: geminiAnalysis } = await runAnalysisPipeline(userId, newScanId, result);
          setAnalysis(geminiAnalysis);
          geminiForSave = geminiAnalysis;
          saveCache({ analysis: geminiAnalysis });
        } catch (geminiErr) {
          console.error('Gemini analysis error:', geminiErr);
          setAnalysisError(geminiErr.message || 'Gemini analysis failed. You can still view the identification results.');
        } finally {
          setAnalysisLoading(false);
        }
      }

      // ── Step 3: automatic save to My Collection (idempotent; honours the user's setting) ──
      if (plantForSave && newScanId) {
        const saved = await saveScanToCollection({ userId, scanId: newScanId, plantData: plantForSave, analysis: geminiForSave, files, followUpPlantId });
        if (['saved', 'exists', 'followup'].includes(saved.status)) {
          setSavedUserPlantId(saved.userPlantId);
          recordLatestHealth({ userId, userPlantId: saved.userPlantId, condition: result.condition, scanId: newScanId });
          if (saved.status === 'followup' && plantForSave.anomalies !== 'None') {
            scheduleProblemFollowUp({ userId, userPlantId: saved.userPlantId, plantName: plantForSave.commonName, anomalies: plantForSave.anomalies });
          }
          // Evidence-based growth stage from what this photo shows (never from elapsed time).
          applyScanGrowthObservation({
            userId, userPlantId: saved.userPlantId, scanId: newScanId,
            observation: result.condition?.findings?.growth ?? null, quality: result.imageQuality ?? null,
          });
          if (saved.photoFailed) setSaveError('Saved, but your photo could not be stored. The plant uses a reference image instead.');
        } else if (saved.status === 'failed') {
          setSaveError(`${saved.error || 'Could not save to your collection.'} You can save it manually.`);
        }
      }

    } catch (err) {
      if (err?.name === 'ScanQualityError') {
        // Rejected by the local quality check — nothing was sent to Plant.id/Gemini.
        setQualityError(err);
        setPreview('');
      } else {
        console.error('Scan error:', err);
        setScanError(err.message || 'Scan failed. Please try again.');
      }
      setScanning(false);
    }
  }, [userId, activeOrgan, saveCache, followUpPlantId]);

  // ── Reset ────────────────────────────────────────────────
  const handleRetry = useCallback(() => {
    setScanResult(null);
    setScanError(null);
    setAnalysis(null);
    setAnalysisError(null);
    setPreview('');
    setScanId(null);
    setModalOpen(false);
    setModalPlantData(null);
    setSaveError(null);
    setSavedUserPlantId(null);
    clearCache();
  }, [clearCache]);

  // ── CHANGED: Modal save handler — actually writes to Firestore now ──
   const handleModalSave = useCallback(async () => {
    if (!userId || !modalPlantData || savedUserPlantId) return;
 
    setSaving(true);
    setSaveError(null);
    try {
      // Saved: keep the pop-up open so the user can keep reading the tips
      // and tap "Remind me to check this plant in 3 days".
      const saved = await saveScanToCollection({
        userId, scanId, force: true, analysis, followUpPlantId,
        plantData: { ...modalPlantData, imageSrc: scanResult?.suggestions?.[0]?.imageUrl || '' },
        files: lastFilesRef.current,
      });
      if (saved.status === 'failed') throw new Error(saved.error);
      setSavedUserPlantId(saved.userPlantId || 'saved');
    } catch (err) {
      console.error('Save to garden error:', err);
      setSaveError(err.message || 'Could not save to your garden. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [userId, modalPlantData, analysis, scanId, savedUserPlantId, scanResult, followUpPlantId]);
 

  if (loadingHistory && !currentUser) {
    return <FullPageLoader message="Preparing diagnostic scanner" />;
  }

  return (
    <div className="bg-[#fbf8ff] text-[#1a1b22] min-h-screen flex flex-col overflow-x-hidden">
      <style>{`
        @keyframes pulse-bracket {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50%       { opacity: 0.7; transform: scale(1.04); }
        }
      `}</style>
        {/* Desktop topbar — hidden on small screens */}
<div className="hidden md:block">
  <Topbar />
</div>

{/* Mobile topbar — visible only on small screens */}
<div className="block md:hidden">
  <MobileNav />
</div>
    

      {/* ── NEW: Success Modal ───────────────────────────── */}
       <ScanSuccessModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleModalSave}
        onViewDetails={() => setModalOpen(false)}
        plantData={modalPlantData}
        saving={saving}
        analysisLoading={analysisLoading}   // ← new prop
        savedText={savedUserPlantId ? `${modalPlantData?.commonName ?? 'The plant'} was added to My Collection.` : null}
        saveError={saveError}
        onOpenGarden={() => { setModalOpen(false); navigate('/collection'); }}
      >
        {/* Problems & tips appear right after the scan */}
        {modalPlantData && (
          <ScanTips
            key={`modal-${scanId}`}
            plantName={modalPlantData.commonName}
            scientificName={modalPlantData.scientificName}
            condition={modalPlantData.condition ?? null}
            userId={userId}
            userPlantId={savedUserPlantId && savedUserPlantId !== 'saved' ? savedUserPlantId : null}
          />
        )}
      </ScanSuccessModal>
      <main className="flex-grow flex flex-col items-center px-4 md:px-6 py-8 max-w-7xl mx-auto w-full gap-6 pb-28 lg:pb-8">

        <div className="w-full max-w-3xl flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#1b6b51]">
            <MdBiotech className="text-xl" />
            <span className="text-xs font-bold uppercase tracking-widest">AI Identification</span>
          </span>
          <button
            onClick={() => navigate('/history-logs')}
            className="group inline-flex items-center gap-2 bg-white border border-[#c8c5ca] text-[#1a1b22] pl-2.5 pr-4 py-1.5 rounded-full text-xs font-bold shadow-sm hover:border-[#1b6b51] hover:text-[#1b6b51] hover:bg-[#f4f2fd] active:scale-95 transition-all"
          >
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#a6f2d1] text-[#1b6b51] group-hover:bg-[#1b6b51] group-hover:text-white transition-colors">
              <MdHistory className="text-sm" />
            </span>
            History
            {history.length > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#1b6b51] text-white text-[10px] font-bold flex items-center justify-center">
                {history.length}
              </span>
            )}
          </button>
        </div>

        <section className="text-center space-y-1 max-w-xl">
          <h1 className="text-3xl font-bold text-black dark:text-white tracking-tight">
            Diagnostic Scan
          </h1>
          <p className="text-sm text-[#47464a]">
            Upload a photo for AI-powered plant identification and deep botanical analysis.
          </p>
        </section>

        <QualityReport error={qualityError} onRetake={() => setQualityError(null)} onDismiss={() => setQualityError(null)} />

        {scanError && (
          <div className="w-full max-w-3xl flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-sm rounded-2xl px-4 py-3">
            <MdErrorOutline className="flex-shrink-0 text-lg" />
            <span>{scanError}</span>
            <button onClick={handleRetry} className="ml-auto text-xs font-bold underline hover:opacity-70">Dismiss</button>
          </div>
        )}

        {saveError && (
          <div className="w-full max-w-3xl flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-sm rounded-2xl px-4 py-3">
            <MdErrorOutline className="flex-shrink-0 text-lg" />
            <span>{saveError}</span>
            <button onClick={() => setSaveError(null)} className="ml-auto text-xs font-bold underline hover:opacity-70">Dismiss</button>
          </div>
        )}

        {scanResult && (
  <div className="w-full max-w-3xl flex justify-center">
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) handleFileSelected(file);
        e.target.value = ''; // allow re-selecting same file
      }}
    />
    <button
      onClick={handleScanAnother}
      className="flex items-center gap-2 bg-[#1b6b51] text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:opacity-90 active:scale-95 transition-all"
     
    >
      <MdBiotech className="text-base" />
      Scan Another Plant
    </button>
  </div>
)}

        {!scanResult ? (
          <ScannerViewport
            activeOrgan={activeOrgan}
            setActiveOrgan={setActiveOrgan}
            onFileSelected={handleFileSelected}
            scanning={scanning}
            preview={preview}
          />
        ) : scanResult.isPlant ? (
          <>
          {scanImages.length > 0 && (
            <AnnotatedImage images={scanImages} issues={scanResult.condition?.findings?.issues ?? []} />
          )}
          <DiscolorationCard discoloration={scanResult.discoloration} />
          <PlantIdResultPanel
            result={scanResult}
            preview={preview}
            onRetry={handleRetry}
            analysis={analysis}
            analysisLoading={analysisLoading}
            analysisError={analysisError}
          />
          </>
        ) : (
          <NotAPlantCard score={scanResult.isPlantScore} onRetry={handleRetry} />
        )}

        {!scanning && <ScanHistory history={history} onViewAll={() => navigate('/history-logs')} />}
        {!scanResult && <BentoGridTips />}
      </main>
      <div className="hidden lg:block">
 <Footer />
</div>



    </div>
  );
}
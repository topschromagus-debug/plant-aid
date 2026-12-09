import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../Auth/Service/AuthContext';

import { Topbar, FullPageLoader, MobileNav, Footer } from '../../../components/index';
import {
  runScanPipeline,
  fetchScanHistory,
  buildScanRecord,
} from '../services/Diagnostic';
import {
  runAnalysisPipeline,
} from '../services/PlantAnalysis';
import { saveScanToGarden, enrichCatalogFromAnalysis } from '../../GardenDashboard/services/GardenService';
import { evaluateScanForSave } from '../../GardenDashboard/utils/scanToGarden';

import {  ScanSuccessModal } from '../components/index';
import { MdErrorOutline, MdBiotech, MdHistory } from 'react-icons/md';
import {BentoGridTips,NotAPlantCard,PlantIdResultPanel,ScanHistory,ScannerViewport} from '../components/index'
import { useScanCache } from '../hooks/useScanCache';


// Never show raw API/stack text to users: the detail is logged, users get a friendly line.
function userFacingScanError(err) {
  const msg = String(err?.message || '');
  if (/not an image|too large|choose a photo/i.test(msg)) return msg;
  if (!navigator.onLine || /network|failed to fetch/i.test(msg)) {
    return 'No internet connection. Check your connection and try again.';
  }
  return 'We could not identify that photo. Please try again with a clearer picture.';
}

export default function DiagnosticScan() {
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const userId = currentUser?.uid ?? null;

  // ── Scanner state ────────────────────────────────────────
  const [activeOrgan,    setActiveOrgan]    = useState('Auto');
  const [preview,        setPreview]        = useState('');
  const [scanning,       setScanning]       = useState(false);
  const [scanResult,     setScanResult]     = useState(null);
  const [scanError,      setScanError]      = useState(null);
  const [, setScanId]                       = useState(null);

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

  // ── Save-to-garden state ─────────────────────────────────
  // saveStatus: 'saving' | 'saved' | 'error' | 'confirm' | null
  const [saveStatus, setSaveStatus] = useState(null);
  const [saveError,  setSaveError]  = useState(null);
  const savedPlantRef = useRef(null);   // { userPlantId, plantId } once persisted
  const saveInFlight  = useRef(false);  // blocks double clicks / overlapping retries
  const scanMetaRef   = useRef(null);   // { scanId, result, imageUrl, plantData, analysis }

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


  // Persist the current scan's plant to the user's garden. Safe to call many
  // times: the underlying write is idempotent per scan and this guard stops
  // overlapping calls. Success is only reported after the DB confirmed it.
  const persistToGarden = useCallback(async () => {
    const meta = scanMetaRef.current;
    if (!userId || !meta || saveInFlight.current) return;
    if (savedPlantRef.current) { setSaveStatus('saved'); return; }

    saveInFlight.current = true;
    setSaveStatus('saving');
    setSaveError(null);
    try {
      const saved = await saveScanToGarden(userId, meta.plantData, {
        analysis: meta.analysis ?? null,
        scanId: meta.scanId,
        scanRecord: buildScanRecord(userId, meta.result, meta.imageUrl),
      });
      savedPlantRef.current = saved;
      setSaveStatus('saved');
      // Analysis may have finished while we were saving: backfill the catalog.
      if (meta.analysis) enrichCatalogFromAnalysis(saved.plantId, meta.analysis).catch(() => {});
    } catch (err) {
      console.error('Save to garden error:', err);
      setSaveError(err?.message || null);
      setSaveStatus('error');
    } finally {
      saveInFlight.current = false;
    }
  }, [userId]);

  const handleScanAnother = useCallback(() => {
  fileInputRef.current?.click();
}, []);

  // ── Handle file(s) → Plant.id → Gemini ───────────────────
  // CHANGED: fileOrFiles can now be a single File OR a File[] (3-9
  // photos) coming from ScannerViewport's multi-capture/multi-select flow.
  const handleFileSelected = useCallback(async (fileOrFiles) => {
    if (!userId) return;

    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    if (files.length === 0 || !files[0]) return;

    const localUrl = URL.createObjectURL(files[0]);
    setPreview(localUrl);
    setScanResult(null);
    setScanError(null);
    setAnalysis(null);
    setAnalysisError(null);
    setScanId(null);
    setScanning(true);

    // Close modal if it was open from a previous scan
    setModalOpen(false);
    setModalPlantData(null);
    setSaveError(null);
    setSaveStatus(null);
    savedPlantRef.current = null;
    scanMetaRef.current = null;

    try {
      const organ = activeOrgan === 'Auto' ? undefined : activeOrgan.toLowerCase();

      // ── Step 1: Plant.id identification (single file or multi-photo array) ──
      const { scanId: newScanId, result, imageUrl } = await runScanPipeline(
        userId,
        files.length === 1 ? files[0] : files,
        { organ },
      );
      setScanResult(result);
      setScanId(newScanId);
      saveCache({ scanResult: result, scanId: newScanId, activeOrgan });

      if (result.isPlant) {
        fetchScanHistory(userId, 8).then(setHistory).catch(() => {});
      }

      setScanning(false);

      // ── Identified: show the modal and auto-save to the garden ──
      let analysisPromise = null;
      if (result.isPlant && result.suggestions?.length > 0) {
        const topMatch = result.suggestions[0];
        const confidence = Math.round((topMatch?.probability ?? 0) * 100);
        const plantData = {
          commonName:     topMatch?.commonNames?.[0] || topMatch?.name || 'Unknown Plant',
          scientificName: topMatch?.name || '',
          // Persisted image is never a blob: URL (those die on refresh).
          imageUrl:       topMatch?.imageUrl || imageUrl || '',
          confidence,
          healthStatus:   result.isHealthy ? 'Healthy' : 'Needs Attention',
          anomalies:      result.diseases?.length > 0
                            ? result.diseases.map(d => d.commonNames?.[0] || d.name).join(', ')
                            : 'None',
        };
        scanMetaRef.current = { scanId: newScanId, result, imageUrl, plantData, analysis: null };
        setModalPlantData({ ...plantData, imageSrc: plantData.imageUrl || localUrl });
        setModalOpen(true);

        if (evaluateScanForSave(result).ok) {
          persistToGarden();
        } else {
          setSaveStatus('confirm'); // low confidence: the user decides
        }

        // ── Step 2: Gemini analysis (background) ──
        setAnalysisLoading(true);
        setAnalysisError(null);
        analysisPromise = runAnalysisPipeline(userId, newScanId, result)
          .then(({ analysis: geminiAnalysis }) => {
            setAnalysis(geminiAnalysis);
            saveCache({ analysis: geminiAnalysis });
            if (scanMetaRef.current) scanMetaRef.current.analysis = geminiAnalysis;
            if (savedPlantRef.current) {
              enrichCatalogFromAnalysis(savedPlantRef.current.plantId, geminiAnalysis).catch(() => {});
            }
          })
          .catch((geminiErr) => {
            console.error('Gemini analysis error:', geminiErr);
            setAnalysisError('Detailed plant analysis is unavailable right now. Your identification results are still shown.');
          })
          .finally(() => setAnalysisLoading(false));
      }
      await analysisPromise;

    } catch (err) {
      console.error('Scan error:', err);
      setScanError(userFacingScanError(err));
      setScanning(false);
    }
  }, [userId, activeOrgan, saveCache, persistToGarden]);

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
    setSaveStatus(null);
    savedPlantRef.current = null;
    scanMetaRef.current = null;
    clearCache();
  }, [clearCache]);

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
        onSave={persistToGarden}
        onViewDetails={() => setModalOpen(false)}
        onViewGarden={() => navigate('/collection')}
        plantData={modalPlantData}
        saveStatus={saveStatus ?? 'confirm'}
        saveError={saveError}
      />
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

        {scanError && (
          <div className="w-full max-w-3xl flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 text-sm rounded-2xl px-4 py-3">
            <MdErrorOutline className="flex-shrink-0 text-lg" />
            <span>{scanError}</span>
            <button onClick={handleRetry} className="ml-auto text-xs font-bold underline hover:opacity-70">Dismiss</button>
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
          <PlantIdResultPanel
            result={scanResult}
            preview={preview}
            onRetry={handleRetry}
            analysis={analysis}
            analysisLoading={analysisLoading}
            analysisError={analysisError}
          />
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
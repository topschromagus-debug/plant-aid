import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../Auth/Service/AuthContext';

import { Topbar, FullPageLoader, MobileNav, Footer } from '../../../components/index';
import { fetchScanHistory } from '../services/Diagnostic';
import useScanSession from '../hooks/useScanSession';

import {  ScanSuccessModal } from '../components/index';
import { MdErrorOutline, MdBiotech, MdHistory } from 'react-icons/md';
import {BentoGridTips,NotAPlantCard,PlantIdResultPanel,ScanHistory,ScannerViewport,SaveStatusBar} from '../components/index'


export default function DiagnosticScan() {
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const userId = currentUser?.uid ?? null;

  const [activeOrgan, setActiveOrgan] = useState('Auto');

  // ── History ──────────────────────────────────────────────
  const [history,        setHistory]        = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const refreshHistory = useCallback(() => {
    if (!userId) return;
    fetchScanHistory(userId, 8).then(setHistory).catch(() => {});
  }, [userId]);

  // Shared scan flow (identify → auto-save → analysis). Same code the mobile Quick Scan uses.
  const {
    preview, scanning, busyLabel,
    scanResult, scanError,
    analysis, analysisLoading, analysisError,
    modalOpen, setModalOpen, modalPlantData,
    saveStatus, saveError, persistToGarden,
    startScan, retryScan, reset,
  } = useScanSession(userId, { hydrateFromCache: true, onIdentified: refreshHistory });

  // ── Load scan history on mount ───────────────────────────
  useEffect(() => {
    if (!userId) { setLoadingHistory(false); return; }
    (async () => {
      try {
        setHistory(await fetchScanHistory(userId, 8));
      } catch (err) {
        console.error('Scan history load error:', err);
      } finally {
        setLoadingHistory(false);
      }
    })();
  }, [userId]);

  const handleScanAnother = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileSelected = useCallback((fileOrFiles) => {
    const organ = activeOrgan === 'Auto' ? undefined : activeOrgan.toLowerCase();
    startScan(fileOrFiles, { organ });
  }, [startScan, activeOrgan]);

  const handleRetry = reset;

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
        saveStatus={saveStatus ?? 'manual'}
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
            <span className="ml-auto flex items-center gap-3 flex-shrink-0">
              <button onClick={retryScan} className="text-xs font-bold underline hover:opacity-70">Try again</button>
              <button onClick={reset} className="text-xs font-bold underline hover:opacity-70">Dismiss</button>
            </span>
          </div>
        )}

        {scanResult && (
  <div className="w-full max-w-3xl flex justify-center">
    <input
      ref={fileInputRef}
      type="file"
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

        {scanResult?.isPlant && (
          <SaveStatusBar
            saveStatus={saveStatus}
            saveError={saveError}
            onSave={persistToGarden}
            onViewCollection={() => navigate('/collection')}
          />
        )}

        {!scanResult ? (
          <ScannerViewport
            activeOrgan={activeOrgan}
            setActiveOrgan={setActiveOrgan}
            onFileSelected={handleFileSelected}
            scanning={scanning}
            statusLabel={busyLabel}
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
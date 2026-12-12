import { useNavigate } from 'react-router-dom';
import { conditionProblemTitles } from '../service/plantProblems';
import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../pages/Auth/Service/AuthContext';

import {

  MdClose,
  MdPhotoCamera,
  MdCheckCircle,
 
} from 'react-icons/md';

import {
  runScanPipeline,

  getHealthConfig,
} from '../pages/DiagnosticScan/services/Diagnostic';

import {UploadPrompt,ScanningState,ErrorState,NotPlantState,QuickResult} from './index'
import { useScanCache } from '../pages/DiagnosticScan/hooks/useScanCache';
import { runAnalysisPipeline } from '../pages/DiagnosticScan/services/PlantAnalysis';
import { saveScanToCollection } from '../service/autoSave';
import { applyScanGrowthObservation } from '../service/growthAuto';
import {PhotoModeModal} from './index'; 
import { ScanSuccessModal } from '../pages/DiagnosticScan/components/index';
import ScanTips from './ScanTips';
import QualityReport from '../scan/QualityReport';
import LiveScanner from '../scan/LiveScanner';
import { useScannerViewMode } from '../scan/useScannerViewMode';

const MAX_BATCH = 9;
const MIN_BATCH = 3;


export default function CameraSheet({ onClose }) {
  const { currentUser } = useAuth();
  const [viewMode, setViewMode] = useScannerViewMode();
  const userId   = currentUser?.uid ?? null;
  const navigate = useNavigate();
  const fileRef  = useRef(null);
  const lastFilesRef = useRef([]);

  const [preview,   setPreview]   = useState('');
  const [scanning,  setScanning]  = useState(false);
  const [result,    setResult]    = useState(null);
  const [scanError, setScanError] = useState(null);
  const [qualityError, setQualityError] = useState(null);
  const [live, setLive] = useState(null); // live camera: { multi }
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [successPlantData, setSuccessPlantData] = useState(null);
  const [scanIdState,      setScanIdState]      = useState(null);
  const [saving,           setSaving]           = useState(false);
  const [saveMessage,      setSaveMessage]      = useState(null);
  const [savedUserPlantId, setSavedUserPlantId] = useState(null);

  const { saveCache, clearCache } = useScanCache(userId);

  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); 
  const [multiActive,   setMultiActive]   = useState(false);
  const [batch,         setBatch]         = useState([]);  

  const cameraInputRef = useRef(null);
  const multiFileRef   = useRef(null); 

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const handleFile = useCallback(async (fileOrFiles, meta = {}) => {
    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    const valid = files.filter((f) => f && f.type?.startsWith('image/'));
    if (valid.length === 0) return;
    if (!userId) { setScanError('Please sign in to scan plants.'); return; }

    lastFilesRef.current = valid;
    const localUrl = URL.createObjectURL(valid[0]);
    setPreview(localUrl);
    setResult(null);
    setScanError(null);
    setQualityError(null);
    setScanning(true);

  
    setSuccessModalOpen(false);
    setSuccessPlantData(null);

    try {
      const { scanId, result: scanResult } = await runScanPipeline(userId, valid.length === 1 ? valid[0] : valid, { mode: meta.mode, profileId: meta.profileId, purposeId: meta.purposeId });
      setResult(scanResult);
      setScanIdState(scanId);
      setSaveMessage(null);
      setSavedUserPlantId(null);
      saveCache({ scanResult, scanId }); // so /diagnostic-scan hydrates with this scan

      // ── NEW: pop the success modal once identification lands ──
      if (scanResult.isPlant && scanResult.suggestions?.length > 0) {
        const topMatch   = scanResult.suggestions[0];
        const confidence = Math.round((topMatch?.probability ?? 0) * 100);

        setSuccessPlantData({
          commonName:     topMatch?.commonNames?.[0] || topMatch?.name || 'Unknown Plant',
          scientificName: topMatch?.name || '',
          imageSrc:       topMatch?.imageUrl || localUrl,
          confidence,
          healthStatus:   scanResult.isHealthy ? 'Healthy' : 'Needs Attention',
          // Diseases from the health check + problems seen on the leaves/stem
          anomalies:      [
                            ...(scanResult.diseases ?? []).map(d => d.commonNames?.[0] || d.name),
                            ...conditionProblemTitles(scanResult.condition),
                          ].join(', ') || 'None',
          condition:      scanResult.condition ?? null,
        });
        // The pop-up shows the result AND the problems & tips for this plant.
        setSuccessModalOpen(true);

        // Automatic save (idempotent; honours the user's setting). Runs in the
        // background; the "added to My Collection" message appears only once it is stored.
        const savePlantData = {
          commonName:     topMatch?.commonNames?.[0] || topMatch?.name || 'Unknown Plant',
          scientificName: topMatch?.name || '',
          imageSrc:       topMatch?.imageUrl || '',
          healthStatus:   scanResult.isHealthy ? 'Healthy' : 'Needs Attention',
          anomalies:      [
                            ...(scanResult.diseases ?? []).map(d => d.commonNames?.[0] || d.name),
                            ...conditionProblemTitles(scanResult.condition),
                          ].join(', ') || 'None',
        };
        (async () => {
          let analysis = null;
          try {
            const res = await runAnalysisPipeline(userId, scanId, scanResult);
            analysis = res?.analysis ?? null;
            if (analysis) saveCache({ analysis });
          } catch (aiErr) {
            console.warn('Quick scan analysis failed, saving without it:', aiErr?.message ?? aiErr);
          }
          const saved = await saveScanToCollection({ userId, scanId, plantData: savePlantData, analysis, files: valid });
          if (['saved', 'exists', 'followup'].includes(saved.status)) {
            setSavedUserPlantId(saved.userPlantId);
            applyScanGrowthObservation({
              userId, userPlantId: saved.userPlantId, scanId,
              observation: scanResult.condition?.findings?.growth ?? null, quality: scanResult.imageQuality ?? null,
            });
            setSaveMessage({ ok: true, text: `${savePlantData.commonName} was added to My Collection.` });
          } else if (saved.status === 'failed') {
            setSaveMessage({ ok: false, text: `${saved.error || 'Could not save.'} You can save it manually.` });
          }
        })();
      }
    } catch (err) {
      if (err?.name === 'ScanQualityError') {
        setQualityError(err);
        setPreview('');
      } else {
        console.error('Quick scan error:', err);
        setScanError(err?.message || 'Scan failed. Please try again.');
      }
    } finally {
      setScanning(false);
    }
  }, [userId, saveCache]);

  useEffect(() => {
    const handler = (e) => handleFile(e.detail);
    window.addEventListener('quick-scan-file', handler);
    return () => window.removeEventListener('quick-scan-file', handler);
  }, [handleFile]);

 
  const openModeModal = (action) => {
    setPendingAction(action);
    setModeModalOpen(true);
  };

  const handleModeSelect = (mode) => {
    setModeModalOpen(false);
    const action = pendingAction;
    setPendingAction(null);

    if (action === 'camera') {
      setLive({ multi: mode !== 'single' });
    } else if (action === 'upload') {
      if (mode === 'single') {
        fileRef.current?.click();
      } else {
        setBatch([]);
        setMultiActive(true);
        multiFileRef.current?.click();
      }
    }
  };

  const handleCameraInputChange = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (multiActive) {
      setBatch((prev) => (prev.length < MAX_BATCH ? [...prev, file] : prev));
    } else {
      handleFile(file);
    }
  };

  const handleMultiGalleryChange = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    setMultiActive(false);
    if (files.length === 0) return;
    handleFile(files.slice(0, MAX_BATCH));
  };

  const finishMultiCapture = () => {
    setMultiActive(false);
    if (batch.length > 0) handleFile(batch);
    setBatch([]);
  };

  const cancelMultiCapture = () => {
    setMultiActive(false);
    setBatch([]);
  };

  const handleViewDetails = useCallback(() => {
    onClose();
    navigate('/diagnostic-scan');
  }, [navigate, onClose]);

  const handleReset = useCallback(() => {
    setPreview('');
    setResult(null);
    setScanError(null);
    setSuccessModalOpen(false);
    setSuccessPlantData(null);
    setSaveMessage(null);
    setSavedUserPlantId(null);
    clearCache();
  }, [clearCache]);

  // ── NEW: modal save handler ──────────────────────────────
  // Quick Scan → "Save to My Garden": same save as the full Diagnose page.
  // Gets the AI care analysis first (so the care guide and automatic care
  // tasks can be created), then adds the plant to My Collection.
  const handleModalSave = useCallback(async () => {
    if (!userId || !successPlantData || saving || savedUserPlantId) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      let analysis = null;
      try {
        const res = await runAnalysisPipeline(userId, scanIdState, result);
        analysis = res?.analysis ?? null;
        if (analysis) saveCache({ analysis });
      } catch (aiErr) {
        // Still save the plant even if the AI analysis is unavailable.
        console.warn('Quick scan analysis failed, saving without it:', aiErr?.message ?? aiErr);
      }
      const saved = await saveScanToCollection({
        userId, scanId: scanIdState, plantData: { ...successPlantData, imageSrc: result?.suggestions?.[0]?.imageUrl || '' },
        analysis, files: lastFilesRef.current, force: true,
      });
      if (saved.status === 'failed') throw new Error(saved.error);
      const newUserPlantId = saved.userPlantId;
      // Saved: keep the pop-up open so the user can keep reading the tips
      // and tap "Remind me to check this plant in 3 days".
      setSavedUserPlantId(newUserPlantId || 'saved');
      setSaveMessage({ ok: true, text: `${successPlantData.commonName} was added to My Collection.` });
    } catch (err) {
      console.error('Quick scan save error:', err);
      setSaveMessage({ ok: false, text: err?.message || 'Could not save to your garden. Please try again.' });
    } finally {
      setSaving(false);
    }
  }, [userId, successPlantData, saving, savedUserPlantId, scanIdState, result, saveCache]);

  // "View more details" inside the confidence modal: close it, close
  // the sheet, and open the full diagnostic page (it hydrates from the
  // scan cache, so the result is already there).
  const handleModalViewDetails = useCallback(() => {
    setSuccessModalOpen(false);
    onClose();
    navigate('/diagnostic-scan');
  }, [navigate, onClose]);

  // 'saved' is only a marker when the save did not return an id
  const realUserPlantId = savedUserPlantId && savedUserPlantId !== 'saved' ? savedUserPlantId : null;

  const topMatch   = result?.suggestions?.[0];
  const healthCfg  = result ? getHealthConfig(result.isHealthy, result.isHealthyScore) : null;
  const confidence = topMatch ? Math.round((topMatch.probability ?? 0) * 100) : 0;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50" onClick={onClose} />
      <div
        className="fixed bottom-0 left-0 right-0 z-50 bg-[#fbf8ff] rounded-t-3xl shadow-2xl"
        style={{ maxHeight: '88vh', overflowY: 'auto' }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-[#c8c5ca]/60 rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c8c5ca]/30">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#a6f2d1] flex items-center justify-center">
              <MdPhotoCamera className="text-[#1b6b51] text-base" />
            </div>
            <span className="text-base font-bold text-black dark:text-white">
              Quick Scan
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#e8e7f1] transition-colors"
          >
            <MdClose className="text-[#47464a] text-lg" />
          </button>
        </div>

        <div className="px-5 py-5 flex flex-col gap-4">
          {live && (
            <LiveScanner
              multi={live.multi}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onClose={() => setLive(null)}
              onFallback={() => { setLive(null); cameraInputRef.current?.click(); }}
              onComplete={(files, meta) => { setLive(null); handleFile(files.length === 1 ? files[0] : files, meta); }}
            />
          )}

          {!preview && !scanning && !result && !multiActive && !qualityError && (
            <UploadPrompt
              onFile={handleFile}
              onTakePhoto={() => openModeModal('camera')}
              onChooseFiles={() => openModeModal('upload')}
            />
          )}

          {/* ── NEW: multi-capture batch panel ─────────── */}
          {multiActive && (
            <div className="space-y-3.5">
              {/* Header + progress */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-black truncate">
                    {batch.length}/{MAX_BATCH} photos
                  </p>
                  <p className="text-[11px] text-[#47464a]">
                    {batch.length < MIN_BATCH ? `Need ${MIN_BATCH - batch.length} more for accurate scan` : 'Ready to scan'}
                  </p>
                </div>
                <button
                  onClick={cancelMultiCapture}
                  className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full hover:bg-[#e8e7f1]"
                >
                  <MdClose className="text-[#47464a] text-lg" />
                </button>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 w-full bg-[#e8e7f1] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1b6b51] rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, (batch.length / MAX_BATCH) * 100)}%` }}
                />
              </div>

              {/* Thumbnails */}
              {batch.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]">
                  {batch.map((f, i) => (
                    <div key={i} className="relative flex-shrink-0">
                      <img
                        src={URL.createObjectURL(f)}
                        alt={`Capture ${i + 1}`}
                        className="w-14 h-14 rounded-xl object-cover border border-[#c8c5ca]/50"
                      />
                      <button
                        onClick={() => setBatch((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black text-white flex items-center justify-center shadow-md"
                      >
                        <MdClose className="text-[10px]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Actions — equal-width grid so long labels can't force a wrap/overflow */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={batch.length >= MAX_BATCH}
                  className="flex flex-col items-center justify-center gap-1 min-w-0 bg-black text-white py-3 rounded-xl disabled:opacity-40 active:scale-95 transition-transform"
                >
                  <MdPhotoCamera className="text-lg" />
                  <span className="text-xs font-bold truncate">Capture</span>
                </button>
                <button
                  onClick={finishMultiCapture}
                  disabled={batch.length < MIN_BATCH}
                  className="flex flex-col items-center justify-center gap-1 min-w-0 bg-[#1b6b51] text-white py-3 rounded-xl disabled:opacity-40 active:scale-95 transition-transform"
                >
                  <MdCheckCircle className="text-lg" />
                  <span className="text-xs font-bold truncate">
                    {batch.length < MIN_BATCH ? `Done (${MIN_BATCH - batch.length})` : 'Done'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {saveMessage && !scanning && (
            <div className={`mb-3 rounded-xl px-4 py-3 text-sm font-medium ${
              saveMessage.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'
            }`}>
              {saveMessage.ok ? '✅ ' : '⚠️ '}{saveMessage.text}
              {saveMessage.ok && (
                <button
                  type="button"
                  onClick={() => { onClose(); navigate('/collection'); }}
                  className="ml-2 underline font-bold"
                >
                  View
                </button>
              )}
            </div>
          )}
          {scanning && <ScanningState preview={preview} />}
          <QualityReport error={qualityError} onRetake={() => { setQualityError(null); handleReset(); }} onDismiss={() => setQualityError(null)} />

          {scanError && !scanning && (
            <ErrorState message={scanError} onRetry={handleReset} />
          )}
          {result && !result.isPlant && !scanning && (
            <NotPlantState score={result.isPlantScore} onRetry={handleReset} />
          )}
          {result && result.isPlant && !scanning && topMatch && (
            <QuickResult
              preview={preview}
              topMatch={topMatch}
              confidence={confidence}
              healthCfg={healthCfg}
              result={result}
              onRetry={handleReset}
              onViewDetails={handleViewDetails}
            />
          )}
          {/* Same tips stay here after the pop-up is closed */}
          {result && result.isPlant && !scanning && topMatch && successPlantData && !successModalOpen && (
            <div id="quick-scan-tips" className="mt-5 border-t border-[#c8c5ca]/40 pt-5">
              <ScanTips
                key={`sheet-${scanIdState}`}
                plantName={successPlantData.commonName}
                scientificName={successPlantData.scientificName}
                condition={result.condition ?? null}
                userId={userId}
                userPlantId={realUserPlantId}
              />
            </div>
          )}
        </div>

        <div className="h-6" />
      </div>

      {/* ── NEW: success modal — pops as soon as identification lands ── */}
      <ScanSuccessModal
        isOpen={successModalOpen}
        onClose={() => setSuccessModalOpen(false)}
        onSave={handleModalSave}
        onViewDetails={handleModalViewDetails}
        plantData={successPlantData}
        saving={saving}
        savedText={savedUserPlantId && saveMessage?.ok ? saveMessage.text : null}
        saveError={saveMessage && !saveMessage.ok ? saveMessage.text : null}
        onOpenGarden={() => { setSuccessModalOpen(false); onClose(); navigate('/collection'); }}
      >
        {successPlantData && (
          <ScanTips
            key={`modal-${scanIdState}`}
            plantName={successPlantData.commonName}
            scientificName={successPlantData.scientificName}
            condition={successPlantData.condition ?? null}
            userId={userId}
            userPlantId={realUserPlantId}
          />
        )}
      </ScanSuccessModal>

      {/* ── NEW: photo mode picker ──────────────────────── */}
      <PhotoModeModal
        open={modeModalOpen}
        onSelect={handleModeSelect}
        onClose={() => { setModeModalOpen(false); setPendingAction(null); }}
      />

      {/* Single gallery pick (kept for UploadPrompt drag/drop passthrough) */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
      />
      {/* NEW: multi-select gallery input */}
      <input
        ref={multiFileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => { handleMultiGalleryChange(e.target.files); e.target.value = ''; }}
      />
      {/* NEW: native camera-only capture, reused per shot for the batch loop */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => { handleCameraInputChange(e.target.files?.[0]); e.target.value = ''; }}
      />
    </>
  );
}
import { useNavigate } from 'react-router-dom';
import { conditionProblemTitles } from '../service/plantProblems';
import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../pages/Auth/Service/AuthContext';

import {

  MdClose,
  MdPhotoCamera,
   
} from 'react-icons/md';

import {
  runScanPipeline,

  getHealthConfig,
} from '../pages/DiagnosticScan/services/Diagnostic';

import {ScanningState,ErrorState,NotPlantState,QuickResult} from './index'
import ScannerViewport from '../pages/DiagnosticScan/components/ScannerViewport'
import LiveScanner from '../scan/LiveScanner'
import { useScannerViewMode, useScannerProfile } from '../scan/useScannerViewMode'
import { useScanCache } from '../pages/DiagnosticScan/hooks/useScanCache';
import { runAnalysisPipeline } from '../pages/DiagnosticScan/services/PlantAnalysis';
import { saveScanToCollection } from '../service/autoSave';
import { applyScanGrowthObservation } from '../service/growthAuto';
import { recordLatestHealth } from '../service/healthRecord';
import { ScanSuccessModal } from '../pages/DiagnosticScan/components/index';
import ScanTips from './ScanTips';
import QualityReport from '../scan/QualityReport';


/**
 * Quick Capture. Opens the SAME live scanner as /diagnostic-scan (shared camera,
 * guide, validation, view and plant-shape preferences) immediately, then shows
 * the result in a sheet. entry: 'camera' (default) | 'upload'.
 */
export default function CameraSheet({ onClose, entry = 'camera' }) {
  const { currentUser } = useAuth();
  const userId   = currentUser?.uid ?? null;
  const navigate = useNavigate();
  const lastFilesRef = useRef([]);
  const fileRef = useRef(null);
  const scanningRef = useRef(false);
  const [viewMode, setViewMode] = useScannerViewMode();
  const [savedProfile, setSavedProfile] = useScannerProfile();

  const [preview,   setPreview]   = useState('');
  const [scanning,  setScanning]  = useState(false);
  const [result,    setResult]    = useState(null);
  const [scanError, setScanError] = useState(null);
  const [qualityError, setQualityError] = useState(null);
  const [activeOrgan, setActiveOrgan] = useState('Auto');
  const [live, setLive] = useState(() => (entry === 'camera' ? { multi: false } : null));
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [successPlantData, setSuccessPlantData] = useState(null);
  const [scanIdState,      setScanIdState]      = useState(null);
  const [saving,           setSaving]           = useState(false);
  const [saveMessage,      setSaveMessage]      = useState(null);
  const [savedUserPlantId, setSavedUserPlantId] = useState(null);

  const { saveCache, clearCache } = useScanCache(userId);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const handleFile = useCallback(async (fileOrFiles, meta = {}) => {
    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    const valid = files.filter((f) => f && f.type?.startsWith('image/'));
    if (valid.length === 0) return;
    if (!userId) { setScanError('Please sign in to scan plants.'); return; }

    if (scanningRef.current) return; // never start a second analysis while one is running
    scanningRef.current = true;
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
            recordLatestHealth({ userId, userPlantId: saved.userPlantId, condition: scanResult.condition, scanId });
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
        setQualityError(err); // the rejected photo stays visible so the user can see what was wrong
      } else {
        console.error('Quick scan error:', err);
        setScanError(err?.message || 'Scan failed. Please try again.');
      }
    } finally {
      scanningRef.current = false;
      setScanning(false);
    }
  }, [userId, saveCache]);

  // Upload entry: open the file picker straight away.
  useEffect(() => {
    if (entry === 'upload') fileRef.current?.click();
  }, [entry]);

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
    setLive({ multi: false }); // scan again: straight back to the camera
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
      <div className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-50 ${live ? 'invisible' : ''}`} onClick={onClose} />
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 bg-[#fbf8ff] rounded-t-3xl shadow-2xl ${live ? 'invisible' : ''}`}
        style={{ maxHeight: '94dvh', overflowY: 'auto', paddingBottom: 'env(safe-area-inset-bottom)' }}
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
              title="Quick Capture"
              initialProfile={savedProfile}
              onProfileChange={setSavedProfile}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              busy={scanning}
              onClose={() => { setLive(null); if (!preview && !result) onClose(); }}
              onFallback={() => { setLive(null); fileRef.current?.click(); }}
              onComplete={(files, meta) => { setLive(null); handleFile(files.length === 1 ? files[0] : files, meta); }}
            />
          )}

          {/* The same capture experience as /diagnostic-scan: large viewport, Take Photo (live
              scanner with guide) and Upload File. Results stay in this sheet. */}
          {!live && !preview && !scanning && !result && !qualityError && (
            <ScannerViewport
              activeOrgan={activeOrgan}
              setActiveOrgan={setActiveOrgan}
              onFileSelected={handleFile}
              scanning={scanning}
              preview={preview}
            />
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
          <QualityReport
            error={qualityError}
            photoUrl={qualityError ? preview : null}
            onRetake={() => { setQualityError(null); handleReset(); }}
            onUpload={() => { setQualityError(null); fileRef.current?.click(); }}
            onDismiss={() => { setQualityError(null); handleReset(); }}
          />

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

      {/* Upload (also the fallback when the camera is unavailable) */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
      />
    </>
  );
}
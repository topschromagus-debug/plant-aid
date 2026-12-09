// useScanSession.js
// ONE implementation of "photo(s) in → identify → auto-save → analysis" shared by
// every entry point (the /diagnostic-scan page and the mobile Quick Scan sheet).
// Previously each had its own copy and the Quick Scan copy never saved the plant
// to My Garden at all (its save handler was an empty stub).

import { useState, useRef, useCallback, useEffect } from 'react';
import { runScanPipeline, buildScanRecord } from '../services/Diagnostic';
import { runAnalysisPipeline } from '../services/PlantAnalysis';
import { saveScanToGarden, enrichCatalogFromAnalysis } from '../../GardenDashboard/services/GardenService';
import { evaluateScanForSave } from '../../GardenDashboard/utils/scanToGarden';
import { acceptImageFiles, validateImageFiles } from '../utils/imageUtils';
import { useScanCache } from './useScanCache';
import { fetchAutoSavePreference } from '../../Setting/services/Setting';

// Never show raw API/stack text to users: detail goes to the console only.
export function userFacingScanError(err) {
  const msg = String(err?.message || '');
  if (/too large|choose a photo|could not read|photo is empty|Processing the photo/i.test(msg)) return msg;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'No internet connection. Check your connection and try again.';
  }
  if (/network|failed to fetch|load failed/i.test(msg)) {
    return 'The connection was interrupted. Please try again.';
  }
  return 'We could not identify that photo. Please try again with a clearer picture.';
}

export default function useScanSession(userId, { hydrateFromCache = false, onIdentified } = {}) {
  const [preview,        setPreview]        = useState('');
  const [stage,          setStage]          = useState('idle'); // idle | processing | identifying
  const [scanResult,     setScanResult]     = useState(null);
  const [scanError,      setScanError]      = useState(null);
  const [analysis,       setAnalysis]       = useState(null);
  const [analysisLoading,setAnalysisLoading]= useState(false);
  const [analysisError,  setAnalysisError]  = useState(null);
  const [modalOpen,      setModalOpen]      = useState(false);
  const [modalPlantData, setModalPlantData] = useState(null);
  const [saveStatus,     setSaveStatus]     = useState(null); // saving | saved | error | confirm
  const [saveError,      setSaveError]      = useState(null);

  const savedPlantRef = useRef(null);  // { userPlantId, plantId } once the DB confirmed
  const saveInFlight  = useRef(false);
  const scanInFlight  = useRef(false);
  const scanMetaRef   = useRef(null);  // everything needed to retry a save without re-identifying
  const lastRequest   = useRef(null);  // { files, organ } so "try again" re-uses the same photos
  const blobUrlRef    = useRef('');
  const onIdentifiedRef = useRef(onIdentified);
  useEffect(() => { onIdentifiedRef.current = onIdentified; }, [onIdentified]);

  const { cached, saveCache, clearCache } = useScanCache(userId);

  const setBlobPreview = useCallback((file) => {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = file ? URL.createObjectURL(file) : '';
    setPreview(blobUrlRef.current);
    return blobUrlRef.current;
  }, []);

  // Release the temporary preview URL when the owner unmounts.
  useEffect(() => () => {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
  }, []);

  // Optional: rebuild the last result after a page reload (blob URLs don't survive).
  useEffect(() => {
    if (!hydrateFromCache || !cached?.scanResult) return;
    setScanResult(cached.scanResult);
    setAnalysis(cached.analysis || null);
    setPreview(cached.scanResult.suggestions?.[0]?.imageUrl || '');
  }, [hydrateFromCache, cached]);

  // ── Save to garden (idempotent; success only after the DB confirmed) ──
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
      if (meta.analysis) enrichCatalogFromAnalysis(saved.plantId, meta.analysis).catch(() => {});
    } catch (err) {
      console.error('Save to garden error:', err);
      setSaveError(err?.message || null);
      setSaveStatus('error');
    } finally {
      saveInFlight.current = false;
    }
  }, [userId]);

  const clearRun = useCallback(() => {
    setScanResult(null);
    setScanError(null);
    setAnalysis(null);
    setAnalysisError(null);
    setModalOpen(false);
    setModalPlantData(null);
    setSaveError(null);
    setSaveStatus(null);
    savedPlantRef.current = null;
    scanMetaRef.current = null;
  }, []);

  /** Back to the empty scanner. */
  const reset = useCallback(() => {
    clearRun();
    setBlobPreview(null);
    setStage('idle');
    lastRequest.current = null;
    clearCache();
  }, [clearRun, setBlobPreview, clearCache]);

  /**
   * Start a scan from camera or gallery files (same path for both).
   * Returns nothing; progress/errors are exposed as state. Overlapping calls are ignored.
   */
  const startScan = useCallback(async (fileOrFiles, { organ } = {}) => {
    if (!userId) { setScanError('Please sign in to scan plants.'); return; }
    if (scanInFlight.current) return;

    const { files } = acceptImageFiles(fileOrFiles);
    const problem = files.length === 0 ? 'No photo was received. Please try again.' : validateImageFiles(files);
    if (problem) { lastRequest.current = null; setScanError(problem); return; }

    scanInFlight.current = true;
    // Read the user's Auto-Save preference in parallel with identification. We AWAIT it
    // before deciding, so a still-loading preference can never trigger (or skip) a save.
    const autoSavePromise = fetchAutoSavePreference(userId);
    lastRequest.current = { files, organ };
    clearRun();
    setStage('processing');
    const localUrl = setBlobPreview(files[0]);

    try {
      setStage('identifying');
      const { scanId, result, imageUrl } = await runScanPipeline(
        userId, files.length === 1 ? files[0] : files, { organ },
      );
      setScanResult(result);
      saveCache({ scanResult: result, scanId, activeOrgan: organ ? organ : 'Auto' });
      if (result.isPlant) onIdentifiedRef.current?.(result);
      setStage('idle');

      if (result.isPlant && result.suggestions?.length > 0) {
        const top = result.suggestions[0];
        const plantData = {
          commonName:     top?.commonNames?.[0] || top?.name || 'Unknown Plant',
          scientificName: top?.name || '',
          // The user's OWN photo (persistent data URL) wins over the generic
          // reference picture; never a blob: URL.
          imageUrl:       imageUrl || top?.imageUrl || '',
          confidence:     Math.round((top?.probability ?? 0) * 100),
          healthStatus:   result.isHealthy ? 'Healthy' : 'Needs Attention',
          anomalies:      result.diseases?.length > 0
                            ? result.diseases.map((d) => d.commonNames?.[0] || d.name).join(', ')
                            : 'None',
        };
        scanMetaRef.current = { scanId, result, imageUrl, plantData, analysis: null };
        setModalPlantData({ ...plantData, imageSrc: plantData.imageUrl || localUrl });

        // Only valid identifications are ever saved (auto or manual).
        if (evaluateScanForSave(result).ok) {
          setModalOpen(true);
          const autoSave = await autoSavePromise; // true/false, never "still loading"
          if (autoSave) persistToGarden();
          else setSaveStatus('manual');           // user saves explicitly
        } else {
          scanMetaRef.current = null;             // inconclusive: nothing to save
        }

        setAnalysisLoading(true);
        setAnalysisError(null);
        try {
          const { analysis: a } = await runAnalysisPipeline(userId, scanId, result);
          setAnalysis(a);
          saveCache({ analysis: a });
          if (scanMetaRef.current) scanMetaRef.current.analysis = a;
          if (savedPlantRef.current) enrichCatalogFromAnalysis(savedPlantRef.current.plantId, a).catch(() => {});
        } catch (gemErr) {
          console.error('Gemini analysis error:', gemErr);
          setAnalysisError('Detailed plant analysis is unavailable right now. Your identification results are still shown.');
        } finally {
          setAnalysisLoading(false);
        }
      }
    } catch (err) {
      console.error('Scan error:', err);
      setScanError(userFacingScanError(err));
      setStage('idle');
    } finally {
      scanInFlight.current = false;
    }
  }, [userId, clearRun, setBlobPreview, saveCache, persistToGarden]);

  /** Re-run identification with the SAME photos (only needed when identification failed). */
  const retryScan = useCallback(() => {
    const req = lastRequest.current;
    if (req) startScan(req.files, { organ: req.organ });
    else reset();
  }, [startScan, reset]);

  const busyLabel =
    stage === 'processing' ? 'Processing captured photo…'
    : stage === 'identifying' ? 'Identifying plant…'
    : saveStatus === 'saving' ? 'Saving plant and photo…'
    : null;

  return {
    preview, stage, scanning: stage !== 'idle', busyLabel,
    scanResult, scanError, setScanError,
    analysis, analysisLoading, analysisError,
    modalOpen, setModalOpen, modalPlantData,
    saveStatus, saveError, persistToGarden,
    startScan, retryScan, reset,
    saveCache,
  };
}

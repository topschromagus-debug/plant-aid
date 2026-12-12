import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MdClose, MdCheckCircle, MdFlipCameraAndroid, MdPhotoCamera, MdUploadFile, MdTune, MdFullscreen, MdFullscreenExit, MdKeyboardArrowDown,
} from 'react-icons/md';
import {
  SCAN_PROFILES, SCAN_PURPOSES, LARGE_PLANT_STEPS, ANGLE_GUIDES, guideRect, devicePitchGuidance, framingThresholds,
} from '../algorithms/scanProfiles';
import { computePlacement, resolveFit, cropRect, overlayBoxStyle, visibleAspectChanged } from '../algorithms/viewport';
import { createFrameAnalyzer } from './frameAnalyzer';
import { openCamera, listVideoInputs, isMirroredTrack, classifyCameraError } from './camera';
import { guideTone, analysisMatches, captureGate, isStaleResult, TONE_CLASSES, TONE_PILL } from './scanUi';
import { PurposePicker, ShapePicker, ViewModePicker, AnglePicker, SectionTitle, ShapeIcon } from './ScanSettings';
import CameraError from './CameraError';

const STALE_MS = 2000;              // an analysis older than this is discarded
const INFLIGHT_WATCHDOG_MS = 4000;  // a worker that has not answered for this long is considered stalled
const SCAN_DEBUG = import.meta.env.DEV && typeof window !== 'undefined' && /[?&]scanDebug=1/.test(window.location.search);
const ANALYSIS_DIM = 256;          // long edge of the frame sent for analysis
const FRAME_INTERVAL_MS = 220;     // ≈4–5 analysed frames per second; never one API call per frame
const MAX_BATCH = 9;
const MIN_BATCH = 3;
const CAPTURE_DIM = 1600;          // long edge of the saved photo
const IS_MOBILE = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

/**
 * Live camera with plant detection, an adaptive scanning guide and quality feedback.
 *
 * Architecture (see src/algorithms/viewport.js):
 *  - The CAMERA VIEWPORT fills the screen. The <video> is positioned explicitly
 *    (contain or cover), never stretched.
 *  - The SCANNING GUIDE is a separate overlay computed for the *visible* part of
 *    the camera feed and the selected plant shape. Changing the shape only
 *    changes the overlay and the validation limits: the stream is not restarted
 *    and the video is not zoomed.
 *  - Analysis, guide and the captured photo all use the same visible region.
 *
 * All analysis runs locally (Web Worker). Nothing is uploaded until the user
 * confirms; no network call happens per frame.
 *
 * Props
 *  - onComplete(files, meta)  onClose()  onFallback() = "upload a photo instead"
 *  - multi                    collect several photos (3–9, or the large-plant sequence)
 *  - initialProfile / initialPurpose
 *  - viewMode / onViewModeChange   'auto' | 'fit' | 'fill' (optional; persisted by the parent)
 *  - onProfileChange(id)           the user picked a plant shape (parent may remember it)
 *  - title                         e.g. 'Quick Capture' (replaces the purpose in the header chip)
 *  - busy                          an analysis is running: capture is disabled (no duplicate requests)
 */
export default function LiveScanner({
  onComplete, onClose, onFallback, multi = false, initialProfile = 'auto', initialPurpose = 'identify',
  viewMode: viewModeProp, onViewModeChange, onProfileChange, title = null, busy = false,
}) {
  const [profileId, setProfileId] = useState(initialProfile);
  const [purposeId, setPurposeId] = useState(initialPurpose);
  const [localViewMode, setLocalViewMode] = useState('auto');
  const viewMode = viewModeProp ?? localViewMode;
  const setViewMode = (m) => { setLocalViewMode(m); onViewModeChange?.(m); };

  const [phase, setPhase] = useState('starting'); // starting | live | error
  const [error, setError] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [batch, setBatch] = useState([]); // [{ file, url }]
  const [angleId, setAngleId] = useState('front');
  const [beta, setBeta] = useState(null);
  const [videoSize, setVideoSize] = useState({ w: 0, h: 0 });
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [devices, setDevices] = useState([]);
  const [mirrored, setMirrored] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [nudge, setNudge] = useState(null);

  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const workerRef = useRef(null);
  const localAnalyzerRef = useRef(null);
  const workCanvasRef = useRef(null);
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);
  const inFlightSinceRef = useRef(0);
  // Bumped whenever the camera session, profile, purpose or visible aspect changes. Every frame
  // sent to the analyzer carries the epoch it was captured in; a reply from an older epoch is
  // discarded, so an obsolete result can never become the instruction on screen.
  const epochRef = useRef(0);
  const startIdRef = useRef(0);
  const lastAspectRef = useRef(null);
  const settingsRef = useRef({ profileId, purposeId });
  const placementRef = useRef(null);
  const optsRef = useRef({ facing: 'environment', deviceId: null });
  const batchRef = useRef([]);
  const nudgeTimerRef = useRef(null);
  const capturingRef = useRef(false);
  const aliveRef = useRef(true);

  useEffect(() => { settingsRef.current = { profileId, purposeId }; }, [profileId, purposeId]);

  // A measurement older than STALE_MS is no longer evidence: drop it (and any "Ready") instead of
  // leaving an outdated instruction on screen if frames stop arriving.
  useEffect(() => {
    const id = setInterval(() => setAnalysis((a) => (a && isStaleResult({ resultEpoch: 0, currentEpoch: 0, receivedAt: a.t, maxAgeMs: STALE_MS }) ? null : a)), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { batchRef.current = batch; }, [batch]);

  const profile = SCAN_PROFILES[profileId];
  const isLarge = profileId === 'large';
  const needsAngles = purposeId === 'health' || purposeId === 'closeup';
  const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled;

  // ── geometry: stage + video -> placement (what is visible) ──
  const fit = useMemo(() => resolveFit(viewMode, { w: videoSize.w, h: videoSize.h }, stage), [viewMode, videoSize, stage]);
  const placement = useMemo(() => computePlacement({ w: videoSize.w, h: videoSize.h }, stage, fit), [videoSize, stage, fit]);
  useEffect(() => { placementRef.current = placement; }, [placement]);
  const crop = useMemo(() => (placement ? cropRect(placement.visible, { w: videoSize.w, h: videoSize.h }) : null), [placement, videoSize]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      setStage((prev) => (Math.abs(prev.w - r.width) < 0.5 && Math.abs(prev.h - r.height) < 0.5 ? prev : { w: r.width, h: r.height }));
    };
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(measure); });
    ro.observe(el);
    measure();
    return () => { ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // ── analysis loop ────────────────────────────────────────
  const handleResult = useCallback((out, epoch) => {
    if (isStaleResult({ resultEpoch: epoch, currentEpoch: epochRef.current })) return; // belongs to an earlier session/config
    inFlightRef.current = false;
    if (aliveRef.current) setAnalysis({ ...out, t: Date.now() });
  }, []);

  const analyzerReset = useCallback(() => {
    epochRef.current += 1;
    workerRef.current?.postMessage({ type: 'reset' });
    localAnalyzerRef.current?.reset();
    inFlightRef.current = false;
    lastAspectRef.current = null;
    setAnalysis(null);
  }, []);

  const tickRef = useRef(null);
  const tick = useCallback(() => {
    timerRef.current = setTimeout(() => tickRef.current?.(), FRAME_INTERVAL_MS);
    const video = videoRef.current;
    const pl = placementRef.current;
    if (inFlightRef.current && Date.now() - inFlightSinceRef.current > INFLIGHT_WATCHDOG_MS) inFlightRef.current = false; // worker stalled
    if (!video || video.readyState < 2 || !video.videoWidth || !pl || inFlightRef.current || document.hidden) return;

    // Analyse exactly what the user sees: the visible region of the frame.
    const c = cropRect(pl.visible, { w: video.videoWidth, h: video.videoHeight });
    const aspect = c.w / c.h;
    if (lastAspectRef.current != null && visibleAspectChanged(lastAspectRef.current, aspect)) {
      epochRef.current += 1;
      workerRef.current?.postMessage({ type: 'reset' });
      localAnalyzerRef.current?.reset();
    }
    lastAspectRef.current = aspect;

    const scale = Math.min(1, ANALYSIS_DIM / Math.max(c.w, c.h));
    const w = Math.max(16, Math.round(c.w * scale));
    const h = Math.max(16, Math.round(c.h * scale));
    let canvas = workCanvasRef.current;
    if (!canvas) canvas = workCanvasRef.current = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, c.x, c.y, c.w, c.h, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const { profileId: pf, purposeId: pu } = settingsRef.current;
    const epoch = epochRef.current;
    const msg = { type: 'frame', id: epoch, width: w, height: h, frameW: c.w, frameH: c.h, profileId: pf, purposeId: pu };

    inFlightRef.current = true;
    inFlightSinceRef.current = Date.now();
    if (workerRef.current) {
      workerRef.current.postMessage({ ...msg, buffer: data.buffer }, [data.buffer]);
    } else {
      try {
        handleResult(localAnalyzerRef.current.analyze({ image: { data, width: w, height: h }, frameW: c.w, frameH: c.h, profileId: pf, purposeId: pu }), epoch);
      } catch {
        inFlightRef.current = false;
      }
    }
  }, [handleResult]);

  useEffect(() => { tickRef.current = tick; }, [tick]);

  // ── camera lifecycle ─────────────────────────────────────
  const stopStream = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startStream = useCallback(async (opts = {}, { initial = false } = {}) => {
    const myId = ++startIdRef.current;
    optsRef.current = { ...optsRef.current, ...opts };
    stopStream();
    if (!initial) setPhase('starting');
    setError(null);
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) {
      setError(classifyCameraError(null, { hasMediaDevices: false, secure: window.isSecureContext, host: window.location.origin }));
      setPhase('error');
      return;
    }
    try {
      const stream = await openCamera(media, optsRef.current);
      if (!aliveRef.current || myId !== startIdRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      setMirrored(isMirroredTrack(track));
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play().catch(() => {});
      setVideoSize({ w: video.videoWidth, h: video.videoHeight });
      analyzerReset();
      setPhase('live');
      timerRef.current = setTimeout(tick, FRAME_INTERVAL_MS);
      // Labels and the full list are only available after permission was granted.
      const list = await listVideoInputs(media);
      if (aliveRef.current && myId === startIdRef.current) {
        setDevices(list);
        optsRef.current = { ...optsRef.current, currentDeviceId: track.getSettings?.().deviceId || null };
      }
    } catch (err) {
      if (!aliveRef.current || myId !== startIdRef.current) return;
      setError(classifyCameraError(err, { hasMediaDevices: true, secure: window.isSecureContext, host: window.location.origin }));
      setPhase('error');
    }
  }, [stopStream, tick, analyzerReset]);

  useEffect(() => {
    aliveRef.current = true;
    try {
      const worker = new Worker(new URL('./scanWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        if (e.data.type === 'result') handleResult(e.data.out, e.data.id);
        else if (e.data.id === epochRef.current) inFlightRef.current = false;
      };
      worker.onerror = () => {
        // Worker failed to load (e.g. blocked): continue on the main thread.
        worker.terminate();
        workerRef.current = null;
        localAnalyzerRef.current = createFrameAnalyzer();
        inFlightRef.current = false;
      };
      workerRef.current = worker;
    } catch {
      localAnalyzerRef.current = createFrameAnalyzer();
    }
    // Deferred a tick so a StrictMode double-mount never opens the camera twice.
    const startTimer = setTimeout(() => startStream({}, { initial: true }), 0);

    const video = videoRef.current;
    const syncSize = () => { if (video?.videoWidth) setVideoSize((p) => (p.w === video.videoWidth && p.h === video.videoHeight ? p : { w: video.videoWidth, h: video.videoHeight })); };
    video?.addEventListener('loadedmetadata', syncSize);
    video?.addEventListener('resize', syncSize); // fires when the phone rotates and the frame size changes

    const onVisibility = () => { clearTimeout(timerRef.current); if (!document.hidden && streamRef.current) timerRef.current = setTimeout(tick, FRAME_INTERVAL_MS); };
    document.addEventListener('visibilitychange', onVisibility);
    const onOrient = (e) => { if (Number.isFinite(e.beta)) setBeta(e.beta); };
    window.addEventListener('deviceorientation', onOrient);
    const onFs = () => setImmersive(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      aliveRef.current = false;
      clearTimeout(startTimer);
      clearTimeout(nudgeTimerRef.current);
      stopStream();
      workerRef.current?.terminate();
      workerRef.current = null;
      video?.removeEventListener('loadedmetadata', syncSize);
      video?.removeEventListener('resize', syncSize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('deviceorientation', onOrient);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      document.body.style.overflow = prevOverflow;
      batchRef.current.forEach((b) => URL.revokeObjectURL(b.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Changing plant shape or purpose never touches the camera: it only forgets
  // the stabiliser history so a stale instruction is not shown for the new guide.
  useEffect(() => {
    if (streamRef.current) analyzerReset();
  }, [profileId, purposeId, analyzerReset]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (sheet) setSheet(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const canSwitch = devices.length > 1;
  const switchCamera = () => {
    if (IS_MOBILE) {
      startStream({ facing: optsRef.current.facing === 'environment' ? 'user' : 'environment', deviceId: null });
      return;
    }
    const cur = devices.findIndex((d) => d.deviceId === optsRef.current.currentDeviceId);
    const next = devices[(cur + 1) % devices.length];
    if (next) startStream({ deviceId: next.deviceId });
  };

  const toggleImmersive = async () => {
    if (canFullscreen) {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await rootRef.current?.requestFullscreen();
      } catch {
        setImmersive((v) => !v); // not allowed here: use the full-viewport layout instead
      }
    } else {
      setImmersive((v) => !v);
    }
  };

  // ── capture: the visible region, at native resolution ────
  const capture = useCallback(() => {
    const video = videoRef.current;
    const pl = placementRef.current;
    if (!video?.videoWidth || !pl || capturingRef.current) return;
    capturingRef.current = true; // one capture at a time
    const c = cropRect(pl.visible, { w: video.videoWidth, h: video.videoHeight });
    const scale = Math.min(1, CAPTURE_DIM / Math.max(c.w, c.h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(c.w * scale);
    canvas.height = Math.round(c.h * scale);
    canvas.getContext('2d').drawImage(video, c.x, c.y, c.w, c.h, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      capturingRef.current = false;
      if (!blob) return;
      const file = new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
      if (multi) {
        setBatch((prev) => (prev.length < MAX_BATCH ? [...prev, { file, url: URL.createObjectURL(file) }] : prev));
      } else {
        stopStream();
        onComplete([file], { profileId, purposeId, mode: 'capture' });
      }
    }, 'image/jpeg', 0.9);
  }, [multi, onComplete, profileId, purposeId, stopStream]);

  const finishBatch = () => {
    stopStream();
    onComplete(batch.map((b) => b.file), { profileId, purposeId, mode: 'capture' });
  };
  const removeFromBatch = (i) => setBatch((prev) => { URL.revokeObjectURL(prev[i]?.url); return prev.filter((_, idx) => idx !== i); });
  const close = () => { stopStream(); onClose?.(); };
  const upload = () => { stopStream(); (onFallback || onClose)?.(); };
  const pickShape = (id) => { setProfileId(id); onProfileChange?.(id); };
  const pickPurpose = (id) => { setPurposeId(id); if (id === 'closeup') setProfileId('leaf'); };

  // ── derived UI ───────────────────────────────────────────
  const live = phase === 'live';
  const matches = crop ? analysisMatches(analysis, { frameW: crop.w, frameH: crop.h, profileId }) : false;
  const fb = matches ? analysis?.feedback : null;
  const tone = guideTone(matches ? analysis : null);
  const ready = !!fb?.ready;
  const gate = captureGate({ live, feedback: fb, busy });
  const message = live ? (nudge || fb?.message || 'Looking for your plant…') : '';
  const tryCapture = () => {
    if (gate.enabled) { capture(); return; }
    if (!live || busy) return;
    setNudge(`Not ready yet: ${gate.reason}`);
    clearTimeout(nudgeTimerRef.current);
    nudgeTimerRef.current = setTimeout(() => setNudge(null), 2500);
  };
  const guide = useMemo(() => {
    if (!crop) return null;
    return matches ? analysis.guide : guideRect(profileId, crop.w, crop.h);
  }, [crop, matches, analysis, profileId]);
  const th = framingThresholds(profileId, purposeId);
  const tilt = needsAngles ? devicePitchGuidance(angleId, beta) : { available: false };
  const angle = ANGLE_GUIDES.find((a) => a.id === angleId);
  const minNeeded = isLarge ? 2 : MIN_BATCH;
  const largeStep = isLarge ? LARGE_PLANT_STEPS[Math.min(batch.length, LARGE_PLANT_STEPS.length - 1)] : null;
  const showControls = phase !== 'error';
  const display = placement?.display;

  const iconBtn = 'flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400';

  const ui = (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Plant camera"
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-black text-white xl:flex-row"
      style={{ height: '100dvh' }}
    >
      {/* ── camera stage ─────────────────────────────────── */}
      <div ref={stageRef} className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Live camera preview"
          className="absolute max-w-none"
          style={{
            left: placement?.videoRect.left ?? 0,
            top: placement?.videoRect.top ?? 0,
            width: placement?.videoRect.width ?? 0,
            height: placement?.videoRect.height ?? 0,
            transform: mirrored ? 'scaleX(-1)' : undefined,
            opacity: live ? 1 : 0,
          }}
        />

        {/* scanning guide + plant box, in the coordinate system of the visible region */}
        {live && display && guide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute overflow-hidden"
            style={{ left: display.left, top: display.top, width: display.width, height: display.height }}
          >
            <div
              data-testid="scan-guide"
              data-tone={tone}
              data-profile={profileId}
              className={`absolute rounded-2xl border-2 transition-[left,top,width,height,border-color,box-shadow] duration-300 motion-reduce:transition-none ${TONE_CLASSES[tone]} ${tone === 'success' ? 'shadow-[0_0_0_9999px_rgba(0,0,0,0.3)]' : 'shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]'}`}
              style={overlayBoxStyle(guide, mirrored)}
            />
            {matches && analysis.subject?.found && (
              <div
                data-testid="plant-box"
                className={`absolute rounded-lg border-2 ${ready ? 'border-emerald-300' : 'border-sky-300'}`}
                style={overlayBoxStyle(analysis.subject.bbox, mirrored)}
              />
            )}
            {SCAN_DEBUG && matches && analysis.diag?.rawBbox && (
              <div className="absolute border border-dashed border-fuchsia-400" style={overlayBoxStyle(analysis.diag.rawBbox, mirrored)} />
            )}
          </div>
        )}

        {SCAN_DEBUG && live && (
          <pre
            data-testid="scan-debug"
            className="pointer-events-none absolute bottom-24 left-2 z-30 max-w-[92%] overflow-hidden rounded bg-black/80 p-2 text-[10px] leading-tight text-lime-200"
          >
            {JSON.stringify({
              profile: profileId,
              purpose: purposeId,
              view: viewMode,
              fit,
              mirrored,
              videoSize,
              stage: { w: Math.round(stage.w), h: Math.round(stage.h) },
              visibleCrop: crop && { x: Math.round(crop.x), y: Math.round(crop.y), w: Math.round(crop.w), h: Math.round(crop.h) },
              guide: guide && { x: +guide.x.toFixed(3), y: +guide.y.toFixed(3), w: +guide.w.toFixed(3), h: +guide.h.toFixed(3) },
              matches,
              analysedAt: analysis ? new Date(analysis.t).toISOString().slice(11, 23) : null,
              diag: analysis?.diag,
            }, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v), 1)}
          </pre>
        )}

        {/* top bar */}
        <div
          className="absolute inset-x-0 top-0 z-20 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent pb-6 pt-[max(0.5rem,env(safe-area-inset-top))]"
          style={{ paddingLeft: 'max(0.75rem, env(safe-area-inset-left))', paddingRight: 'max(0.75rem, env(safe-area-inset-right))' }}
        >
          <button type="button" onClick={close} aria-label="Close camera" className={iconBtn}><MdClose className="text-xl" /></button>

          {/* phones / tablets: one compact chip that opens the settings sheet */}
          <button
            type="button"
            onClick={() => setSheet(true)}
            aria-haspopup="dialog"
            className="mx-auto flex min-h-[44px] min-w-0 max-w-[70%] items-center gap-1.5 rounded-full bg-black/55 px-4 text-sm font-semibold text-white backdrop-blur hover:bg-black/75 xl:hidden"
          >
            <MdTune className="shrink-0 text-lg" aria-hidden="true" />
            <span className="truncate">{title || SCAN_PURPOSES[purposeId].label} · {profile.label}</span>
            <MdKeyboardArrowDown className="shrink-0" aria-hidden="true" />
          </button>

          {/* desktop: plain title (settings live in the side panel) */}
          <div className="mx-auto hidden min-w-0 text-center xl:block">
            <p className="truncate text-sm font-semibold drop-shadow">{title ? `${title} · ` : ''}{SCAN_PURPOSES[purposeId].label} · {profile.label}</p>
          </div>

          <div className="flex items-center gap-2">
            {live && canSwitch && (
              <button type="button" onClick={switchCamera} aria-label="Switch camera" className={iconBtn}><MdFlipCameraAndroid className="text-xl" /></button>
            )}
            <button type="button" onClick={toggleImmersive} aria-pressed={immersive} aria-label={immersive ? 'Exit fullscreen' : 'Fullscreen'} className={`${iconBtn} ${canFullscreen ? 'flex' : 'hidden xl:flex'}`}>
              {immersive ? <MdFullscreenExit className="text-xl" /> : <MdFullscreen className="text-xl" />}
            </button>
          </div>
        </div>

        {/* live instruction */}
        {live && (
          <div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.5rem,env(safe-area-inset-top))+3.75rem)] z-10 flex flex-col items-center gap-1.5 px-3">
            <p
              aria-live="polite"
              role="status"
              data-testid="scan-message"
              className={`max-w-full rounded-full px-4 py-1.5 text-center text-sm font-semibold shadow-lg ${TONE_PILL[tone]}`}
            >
              {message}
            </p>
            {matches && analysis.instructions?.length > 0 && !ready && tone !== 'success' && analysis.instructions[0] !== message && (
              <p className="max-w-full rounded-full bg-black/70 px-3 py-1 text-center text-xs text-white">{analysis.instructions[0]}</p>
            )}
            {tilt.available && tilt.message && !tilt.ok && (
              <p className="max-w-full rounded-full bg-black/70 px-3 py-1 text-center text-xs text-amber-200">{tilt.message}</p>
            )}
            {isLarge && multi && largeStep && (
              <p className="max-w-full rounded-2xl bg-black/70 px-3 py-1.5 text-center text-xs text-white"><b>Photo {Math.min(batch.length + 1, LARGE_PLANT_STEPS.length)} of {LARGE_PLANT_STEPS.length}: {largeStep.label}.</b> {largeStep.hint}</p>
            )}
          </div>
        )}

        {phase === 'starting' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-sm text-white/80" role="status">
            <span className="rounded-full bg-black/60 px-4 py-2">Starting camera…</span>
          </div>
        )}

        {phase === 'error' && error && (
          <CameraError error={error} canSwitch={canSwitch} onRetry={() => startStream({})} onSwitch={switchCamera} onUpload={upload} />
        )}

        {/* capture controls */}
        {showControls && (
          <div
            className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 bg-gradient-to-t from-black/75 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 landscape:max-xl:inset-y-0 landscape:max-xl:left-auto landscape:max-xl:right-0 landscape:max-xl:w-32 landscape:max-xl:justify-center landscape:max-xl:bg-gradient-to-l landscape:max-xl:py-2 landscape:max-xl:pr-[max(0.75rem,env(safe-area-inset-right))] landscape:max-xl:pl-2"
          >
            {multi && batch.length > 0 && (
              <div className="flex max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none] landscape:max-xl:hidden">
                {batch.map((b, i) => (
                  <div key={b.url} className="relative shrink-0">
                    <img src={b.url} alt={`Photo ${i + 1}`} className="h-12 w-12 rounded-lg border border-white/30 object-cover" />
                    <button type="button" onClick={() => removeFromBatch(i)} aria-label={`Remove photo ${i + 1}`} className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black"><MdClose className="text-[11px]" /></button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex w-full max-w-md items-center justify-between gap-3 landscape:max-xl:max-w-none landscape:max-xl:flex-col landscape:max-xl:justify-center">
              <button type="button" onClick={upload} aria-label="Upload a photo instead" className="flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur hover:bg-black/75">
                <MdUploadFile className="text-xl" aria-hidden="true" />
                Upload
              </button>

              <button
                type="button"
                data-testid="capture"
                data-ready={gate.enabled ? 'true' : 'false'}
                onClick={tryCapture}
                disabled={!live || busy || (multi && batch.length >= MAX_BATCH)}
                aria-disabled={!gate.enabled}
                aria-label={gate.enabled ? (multi ? 'Take photo and add to the set' : 'Take photo') : `Capture unavailable. ${gate.reason ?? ''}`}
                className={`flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-4 bg-white transition active:scale-90 disabled:opacity-40 ${gate.enabled ? '' : 'opacity-50'} ${tone === 'success' ? 'border-emerald-400' : tone === 'error' ? 'border-red-400' : tone === 'warning' ? 'border-amber-300' : 'border-white/70'}`}
              >
                <MdPhotoCamera className={`text-[32px] ${ready ? 'text-emerald-600' : 'text-zinc-700'}`} aria-hidden="true" />
              </button>

              {multi ? (
                <button type="button" onClick={finishBatch} disabled={batch.length < minNeeded} className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-2xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black disabled:opacity-40">
                  <MdCheckCircle aria-hidden="true" /> {batch.length < minNeeded ? `${minNeeded - batch.length} more` : `Use ${batch.length}`}
                </button>
              ) : (
                <button type="button" onClick={() => setSheet(true)} aria-label={`Plant shape: ${profile.label}. Change`} className="flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-black/55 px-2 py-1.5 text-[11px] font-semibold text-white backdrop-blur hover:bg-black/75 xl:hidden">
                  <ShapeIcon id={profileId} className="h-6 w-6" />
                  Shape
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── desktop side panel ───────────────────────────── */}
      {!immersive && (
        <aside aria-label="Scan settings" className="hidden w-[340px] shrink-0 flex-col gap-5 overflow-y-auto border-l border-zinc-200 bg-white p-4 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white xl:flex">
          <section><SectionTitle>Scan purpose</SectionTitle><PurposePicker value={purposeId} onChange={pickPurpose} /></section>
          <section>
            <SectionTitle>Plant shape</SectionTitle>
            <ShapePicker value={profileId} onChange={pickShape} />
            <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{profile.positioning}</p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              Target: the plant fills {th.minF}–{th.maxF}% of the guide. Centre tolerance {Math.round(th.alignTolerance * 100)}%. {th.requireWholePlant ? 'The whole plant must be visible.' : 'Part of the plant may leave the frame.'}
            </p>
          </section>
          <section><SectionTitle>Camera view</SectionTitle><ViewModePicker mode={viewMode} onMode={setViewMode} immersive={immersive} onToggleImmersive={toggleImmersive} /></section>
          {needsAngles && <section><SectionTitle>Camera angle</SectionTitle><AnglePicker value={angleId} onChange={setAngleId} text={angle.text} /></section>}
          <section aria-live="polite">
            <SectionTitle>Live check</SectionTitle>
            {live && matches && analysis.framing ? (
              <ul className="space-y-1 text-xs text-zinc-700 dark:text-zinc-200">
                <li>{Number.isFinite(analysis.framing.F) ? `Plant fills ${Math.round(analysis.framing.F)}% of the guide (aim ${analysis.framing.minF}–${analysis.framing.maxF}%).` : 'No plant measured yet.'}</li>
                <li>Image quality: {analysis.qualityStatus}</li>
                {analysis.instructions?.map((t) => <li key={t}>{t}</li>)}
              </ul>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{live ? 'Looking for your plant…' : 'Waiting for the camera.'}</p>
            )}
            <p className="mt-2 text-[10px] text-zinc-500 dark:text-zinc-400">The percentage compares the plant with the guide on screen. It is not a distance.</p>
          </section>
        </aside>
      )}

      {/* ── settings bottom sheet (phones and tablets) ───── */}
      {sheet && (
        <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/60 xl:hidden" onClick={() => setSheet(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Scan settings"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80dvh] w-full max-w-xl space-y-5 overflow-y-auto rounded-t-3xl bg-white p-4 text-zinc-900 shadow-2xl dark:bg-zinc-900 dark:text-white"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Scan settings</h2>
              <button type="button" onClick={() => setSheet(false)} aria-label="Close settings" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><MdClose className="text-xl" /></button>
            </div>
            <section><SectionTitle>Scan purpose</SectionTitle><PurposePicker value={purposeId} onChange={pickPurpose} /></section>
            <section>
              <SectionTitle>Plant shape</SectionTitle>
              <ShapePicker value={profileId} onChange={pickShape} />
              <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{profile.positioning}</p>
            </section>
            <section><SectionTitle>Camera view</SectionTitle><ViewModePicker mode={viewMode} onMode={setViewMode} immersive={immersive} onToggleImmersive={() => { toggleImmersive(); setSheet(false); }} /></section>
            {needsAngles && <section><SectionTitle>Camera angle</SectionTitle><AnglePicker value={angleId} onChange={setAngleId} text={angle.text} /></section>}
            <button type="button" onClick={() => setSheet(false)} className="min-h-[44px] w-full rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-500">Done</button>
          </div>
        </div>
      )}
    </div>
  );

  // Portal: the scanner is always full-viewport, even when opened from inside a
  // transformed sheet (a transformed ancestor would otherwise re-anchor `fixed`).
  return createPortal(ui, document.body);
}

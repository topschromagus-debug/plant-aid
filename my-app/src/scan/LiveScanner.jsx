import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MdClose, MdCheckCircle, MdFlipCameraAndroid, MdPhotoCamera, MdUploadFile, MdTune, MdFullscreen, MdFullscreenExit, MdKeyboardArrowDown,
} from 'react-icons/md';
import {
  SCAN_PROFILES, SCAN_PURPOSES, LARGE_PLANT_STEPS, ANGLE_GUIDES, guideRect, devicePitchGuidance, recommendedDistanceLabel,
} from '../algorithms/scanProfiles';
import { computePlacement, resolveFit, cropRect, overlayBoxStyle } from '../algorithms/viewport';
import { openCamera, listVideoInputs, isMirroredTrack, classifyCameraError } from './camera';
import { canCapture } from './scanUi';
import { PurposePicker, ShapePicker, ViewModePicker, AnglePicker, SectionTitle, ShapeIcon } from './ScanSettings';
import CameraError from './CameraError';

const MAX_BATCH = 9;
const MIN_BATCH = 3;
const CAPTURE_DIM = 1600;          // long edge of the saved photo
const IS_MOBILE = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

/**
 * Camera with a STATIC, predefined scanning guide. There is no live plant detection, tracking,
 * distance estimation or capture gating: the camera is a normal camera, and the captured photo is
 * validated afterwards (src/scan/stillAnalysis.js, src/algorithms/imageQuality.js).
 *
 * Architecture (see src/algorithms/viewport.js):
 *  - The CAMERA VIEWPORT fills the screen. The <video> is positioned explicitly
 *    (contain or cover), never stretched.
 *  - The SCANNING GUIDE is a separate overlay computed for the *visible* part of the camera feed
 *    and the selected plant shape. It only changes when the shape or the visible area changes.
 *    Changing the shape does not restart the stream or zoom the video.
 *  - The captured photo is exactly the visible region, at native resolution.
 *
 * The recommended distance shown to the user comes from the profile configuration. It is a
 * recommendation, not a measurement.
 *
 * Props
 *  - onComplete(files, meta)  onClose()  onFallback() = "upload a photo instead"
 *  - multi                    collect several photos (3-9, or the large-plant sequence)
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
  const [batch, setBatch] = useState([]); // [{ file, url }]
  const [angleId, setAngleId] = useState('front');
  const [beta, setBeta] = useState(null);
  const [videoSize, setVideoSize] = useState({ w: 0, h: 0 });
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [devices, setDevices] = useState([]);
  const [mirrored, setMirrored] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [immersive, setImmersive] = useState(false);

  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const startIdRef = useRef(0);
  const placementRef = useRef(null);
  const optsRef = useRef({ facing: 'environment', deviceId: null });
  const batchRef = useRef([]);
  const capturingRef = useRef(false);
  const aliveRef = useRef(true);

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

  // ── camera lifecycle ─────────────────────────────────────
  const stopStream = useCallback(() => {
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
      setPhase('live');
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
  }, [stopStream]);

  useEffect(() => {
    aliveRef.current = true;
    // Deferred a tick so a StrictMode double-mount never opens the camera twice.
    const startTimer = setTimeout(() => startStream({}, { initial: true }), 0);

    const video = videoRef.current;
    const syncSize = () => { if (video?.videoWidth) setVideoSize((p) => (p.w === video.videoWidth && p.h === video.videoHeight ? p : { w: video.videoWidth, h: video.videoHeight })); };
    video?.addEventListener('loadedmetadata', syncSize);
    video?.addEventListener('resize', syncSize); // fires when the phone rotates and the frame size changes

    const onOrient = (e) => { if (Number.isFinite(e.beta)) setBeta(e.beta); };
    window.addEventListener('deviceorientation', onOrient);
    const onFs = () => setImmersive(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      aliveRef.current = false;
      clearTimeout(startTimer);
      stopStream();
      video?.removeEventListener('loadedmetadata', syncSize);
      video?.removeEventListener('resize', syncSize);
      window.removeEventListener('deviceorientation', onOrient);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      document.body.style.overflow = prevOverflow;
      batchRef.current.forEach((b) => URL.revokeObjectURL(b.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (!video?.videoWidth || !pl || capturingRef.current || busy) return;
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
  }, [multi, busy, onComplete, profileId, purposeId, stopStream]);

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
  const frameReady = live && videoSize.w > 0 && videoSize.h > 0;
  // The ONLY conditions on capturing: the camera has a frame, nothing is being processed and the
  // batch is not full. Plant detection, framing and distance never gate the shutter.
  const captureAllowed = canCapture({ frameReady, busy, batchFull: multi && batch.length >= MAX_BATCH });
  const guide = useMemo(() => (crop ? guideRect(profileId, crop.w, crop.h) : null), [crop, profileId]);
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

        {/* static scanning guide in the coordinate system of the visible region */}
        {live && display && guide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute overflow-hidden"
            style={{ left: display.left, top: display.top, width: display.width, height: display.height }}
          >
            <div
              data-testid="scan-guide"
              data-profile={profileId}
              className="absolute rounded-2xl border-2 border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.38)] transition-[left,top,width,height] duration-300 motion-reduce:transition-none"
              style={overlayBoxStyle(guide, mirrored)}
            />
          </div>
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

        {/* static instructions for the selected plant shape */}
        {live && (
          <div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.5rem,env(safe-area-inset-top))+3.75rem)] z-10 flex flex-col items-center gap-1.5 px-3">
            <p data-testid="scan-distance" className="max-w-full rounded-full bg-black/65 px-4 py-1.5 text-center text-sm font-semibold text-white shadow-lg">
              {recommendedDistanceLabel(profileId)}
            </p>
            <p data-testid="scan-hint" className="max-w-full rounded-full bg-black/55 px-3 py-1 text-center text-xs text-white">{profile.checklist[0]}</p>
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
                data-enabled={captureAllowed ? 'true' : 'false'}
                onClick={capture}
                disabled={!captureAllowed}
                aria-label={multi ? 'Take photo and add to the set' : 'Take photo'}
                className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-4 border-white/70 bg-white transition active:scale-90 disabled:opacity-40"
              >
                <MdPhotoCamera className="text-[32px] text-zinc-700" aria-hidden="true" />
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
          </section>
          <section data-testid="scan-guidance">
            <SectionTitle>Scanning guide</SectionTitle>
            <p className="text-sm font-semibold">{recommendedDistanceLabel(profileId)}</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-zinc-700 dark:text-zinc-200">
              {profile.checklist.map((t) => <li key={t}>{t}</li>)}
              <li>{profile.lighting}</li>
            </ul>
            <p className="mt-2 text-[10px] text-zinc-500 dark:text-zinc-400">Distances are recommendations, not measurements. If the camera cannot focus, adjust your position until the leaves look sharp.</p>
          </section>
          <section><SectionTitle>Camera view</SectionTitle><ViewModePicker mode={viewMode} onMode={setViewMode} immersive={immersive} onToggleImmersive={toggleImmersive} /></section>
          {needsAngles && <section><SectionTitle>Camera angle</SectionTitle><AnglePicker value={angleId} onChange={setAngleId} text={angle.text} /></section>}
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
              <p className="mt-2 text-sm font-semibold">{recommendedDistanceLabel(profileId)}</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-zinc-700 dark:text-zinc-200">
                {profile.checklist.map((t) => <li key={t}>{t}</li>)}
              </ul>
              <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400">A recommendation, not a measurement.</p>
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

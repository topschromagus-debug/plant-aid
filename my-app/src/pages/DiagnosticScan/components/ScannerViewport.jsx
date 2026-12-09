import { useState, useRef } from 'react';
import {
  MdPhotoCamera,
  MdUploadFile,
  MdClose,
  MdCheckCircle,
} from 'react-icons/md';
import { ORGANS } from '../utils/diagnosticUtils';
import {PhotoModeModal, WebcamCapture} from '../../../components/index';
import { acceptImageFiles, thumbUrl } from '../utils/imageUtils';

const MAX_BATCH = 9;

const MIN_BATCH = 3;

export default function ScannerViewport({ activeOrgan, setActiveOrgan, onFileSelected, scanning, preview, statusLabel }) {
  const [isDragging, setIsDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  // ── NEW: photo-mode modal + multi-capture batch state ────
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // 'camera' | 'upload'
  const [multiActive,   setMultiActive]   = useState(false);
  const [batch,         setBatch]         = useState([]);   // File[]

  const fileRef       = useRef(null); // single gallery pick
  const multiFileRef   = useRef(null); // multi gallery pick
  const cameraInputRef = useRef(null); // native single-shot camera

  // Files go straight to the shared scan flow, which validates them and shows a
  // visible error. (The old `type.startsWith('image/')` check silently dropped
  // photos whose browser-reported type was empty.)
  const handleFile = (file) => {
    if (file) onFileSelected(file);
  };

  // ── NEW: open the mode picker before either action ──────
  const openModeModal = (action) => {
    setPendingAction(action);
    setModeModalOpen(true);
  };

  const handleModeSelect = (mode) => {
    setModeModalOpen(false);
    const action = pendingAction;
    setPendingAction(null);

    if (action === 'camera') {
      if (mode === 'single') {
        isMobile ? handleCameraCapture() : openWebcam();
      } else {
        setBatch([]);
        setMultiActive(true);
        isMobile ? handleCameraCapture() : openWebcam();
      }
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

  // ── Native camera capture (mobile) ──────────────────────
  const handleCameraCapture = () => {
    cameraInputRef.current?.click();
  };

  // Fired by the hidden cameraInputRef input — routes to batch or single
  const handleCameraInputChange = (file) => {
    if (!file) return;
    if (multiActive) {
      if (acceptImageFiles(file).files.length === 0) return onFileSelected(file); // surfaces the error
      setBatch((prev) => (prev.length < MAX_BATCH ? [...prev, file] : prev));
    } else {
      handleFile(file);
    }
  };

  // ── Multi gallery pick (native picker allows multi-select) ──
  const handleMultiGalleryChange = (fileList) => {
    const picked = Array.from(fileList || []);
    setMultiActive(false);
    if (picked.length === 0) return;
    const { files } = acceptImageFiles(picked);
    onFileSelected(files.length ? files.slice(0, MAX_BATCH) : picked); // none valid → shared flow shows the error
  };

  // ── In-browser webcam (desktop). Stream lifecycle lives in <WebcamCapture>. ──
  const openWebcam = () => setCameraOpen(true);
  const closeWebcam = () => setCameraOpen(false);

  const handleWebcamCapture = (file) => {
    if (multiActive) {
      setBatch((prev) => (prev.length < MAX_BATCH ? [...prev, file] : prev)); // stay open
    } else {
      closeWebcam();
      onFileSelected(file);
    }
  };

  // ── NEW: finish/cancel a multi-capture batch ────────────
  const finishMultiCapture = () => {
    closeWebcam();
    setMultiActive(false);
    if (batch.length > 0) onFileSelected(batch);
    setBatch([]);
  };

  const cancelMultiCapture = () => {
    closeWebcam();
    setMultiActive(false);
    setBatch([]);
  };

  // Detect mobile to use native camera input instead of webcam API
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

  return (
    <div className="w-full flex flex-col items-center gap-6">

      {/* ── NEW: Photo mode picker ──────────────────────── */}
      <PhotoModeModal
        open={modeModalOpen}
        onSelect={handleModeSelect}
        onClose={() => { setModeModalOpen(false); setPendingAction(null); }}
      />

      {/* ── Webcam (desktop) ─────────────────────────────── */}
      {cameraOpen && (
        <WebcamCapture
          keepOpen={multiActive}
          captureDisabled={multiActive && batch.length >= MAX_BATCH}
          onCapture={handleWebcamCapture}
          onClose={multiActive ? cancelMultiCapture : closeWebcam}
          onFallback={() => { closeWebcam(); cameraInputRef.current?.click(); }}
          topLeft={multiActive && (
            <div className="bg-[#1b6b51] text-white text-xs font-bold px-3 py-1.5 rounded-full">
              {batch.length}/{MAX_BATCH} photos
            </div>
          )}
          footer={multiActive && (
            <div className="flex items-center gap-3">
              <button
                onClick={cancelMultiCapture}
                className="text-white/70 text-xs font-semibold px-4 py-2 rounded-full border border-white/20 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                onClick={finishMultiCapture}
                disabled={batch.length < MIN_BATCH}
                className="flex items-center gap-1.5 whitespace-nowrap text-white text-xs font-bold px-5 py-2 rounded-full bg-[#1b6b51] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <MdCheckCircle className="text-sm" />
                {batch.length < MIN_BATCH ? `Done (${MIN_BATCH - batch.length})` : 'Done'}
              </button>
            </div>
          )}
        />
      )}

      {/* ── NEW: mobile multi-capture batch panel (native camera loop) ── */}
      {multiActive && isMobile && !cameraOpen && (
        <div
          className="fixed bottom-0 left-0 right-0 z-50 bg-[#fbf8ff] rounded-t-3xl shadow-2xl px-4 pt-4 space-y-3.5"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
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
                    src={thumbUrl(f)}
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
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              onClick={handleCameraCapture}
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

      {/* ── Scanner Viewport ───────────────────────────── */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); const dropped = Array.from(e.dataTransfer.files || []); if (dropped.length) onFileSelected(dropped.length > 1 ? dropped.slice(0, MAX_BATCH) : dropped[0]); }}
        onClick={() => !scanning && openModeModal('upload')}
        className={`w-full max-w-3xl bg-zinc-950 rounded-[28px] overflow-hidden relative shadow-2xl border-4 cursor-pointer transition-all duration-300 ${
          isDragging ? 'border-[#1b6b51] scale-[1.01]'
          : scanning  ? 'border-[#1b6b51]/60 cursor-wait'
          :              'border-white hover:border-[#1b6b51]/60'
        }`}
        style={{ aspectRatio: '9/16', maxHeight: '70vh' }}
      >
        {preview ? (
          <img src={preview} alt="Scan preview" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-zinc-900 to-zinc-950">
            <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <MdPhotoCamera className="text-4xl text-zinc-500" />
            </div>
            <p className="text-zinc-500 text-sm font-medium">Drag an image or tap to upload</p>
          </div>
        )}

        {scanning && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4 z-20">
            <div className="w-16 h-16 rounded-full border-4 border-[#1b6b51]/30 border-t-[#1b6b51] animate-spin" />
            <p role="status" className="text-white text-sm font-semibold">{statusLabel || 'Analysing specimen…'}</p>
            <p className="text-white/50 text-xs">Please keep this screen open</p>
          </div>
        )}

        {!scanning && (
          <div className="absolute inset-0 pointer-events-none p-6">
            {[
              'top-6 left-6 border-t-4 border-l-4 rounded-tl-xl',
              'top-6 right-6 border-t-4 border-r-4 rounded-tr-xl',
              'bottom-6 left-6 border-b-4 border-l-4 rounded-bl-xl',
              'bottom-6 right-6 border-b-4 border-r-4 rounded-br-xl',
            ].map((cls, i) => (
              <div key={i} className={`absolute w-10 h-10 border-white/30 ${cls} animate-pulse`} />
            ))}
          </div>
        )}

        {!scanning && (
          <div className="absolute top-4 left-4 flex items-center gap-2 bg-emerald-900/30 backdrop-blur-sm border border-emerald-500/30 rounded-lg px-3 py-1.5 z-10">
            <div className="w-2 h-2 bg-[#1b6b51] rounded-full animate-pulse" />
            <span className="text-[10px] uppercase tracking-widest text-[#1b6b51] font-bold">Live Precision Engine</span>
          </div>
        )}

        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center bg-zinc-900/80 backdrop-blur-md rounded-full p-1.5 border border-white/10 z-10">
          {ORGANS.map((organ) => (
            <button
              key={organ}
              onClick={(e) => { e.stopPropagation(); setActiveOrgan(organ); }}
              className={`px-4 py-1 rounded-full text-xs font-semibold transition-all ${
                activeOrgan === organ ? 'bg-[#1b6b51] text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              {organ}
            </button>
          ))}
        </div>

        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/60 pointer-events-none" />
      </div>

      {/* ── Hidden file inputs ─────────────────────────── */}
      <input
        ref={fileRef}
        type="file"
                className="hidden"
        onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
      />
      {/* NEW: multi-select gallery input */}
      <input
        ref={multiFileRef}
        type="file"
                multiple
        className="hidden"
        onChange={(e) => { handleMultiGalleryChange(e.target.files); e.target.value = ''; }}
      />
      {/* Mobile native camera capture */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => { handleCameraInputChange(e.target.files?.[0]); e.target.value = ''; }}
      />

      {/* ── Action Buttons ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center gap-4">

        {/* Camera button */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="relative group">
            <div className="absolute inset-0 bg-[#1b6b51]/20 rounded-full blur-xl group-hover:scale-125 transition-transform duration-500" />
            <button
              onClick={() => { if (scanning) return; openModeModal('camera'); }}
              disabled={scanning}
              className="relative z-10 w-[72px] h-[72px] bg-black text-white rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-all duration-200 border-4 border-[#fbf8ff] hover:bg-zinc-900 disabled:opacity-50 disabled:cursor-wait"
            >
              <MdPhotoCamera className="text-[28px]" />
            </button>
          </div>
          <span className="text-[11px] text-zinc-500 font-medium">Take Photo</span>
        </div>

        <div className="text-zinc-400 text-xs font-semibold">or</div>

        {/* Upload from gallery */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={() => !scanning && openModeModal('upload')}
            disabled={scanning}
            className="w-[72px] h-[72px] rounded-full border-2 border-dashed border-[#1b6b51]/50 flex items-center justify-center text-[#1b6b51] hover:bg-[#1b6b51]/10 active:scale-90 transition-all disabled:opacity-40"
          >
            <MdUploadFile className="text-[28px]" />
          </button>
          <span className="text-[11px] text-zinc-500 font-medium">Upload File</span>
        </div>
      </div>
    </div>
  );
}
import { useState, useRef } from 'react';
import {
  MdPhotoCamera,
  MdUploadFile,
  MdClose,
  MdCheckCircle,
} from 'react-icons/md';
import { ORGANS } from '../utils/diagnosticUtils';
import { thumbUrl } from '../utils/imageUtils';
import {PhotoModeModal} from '../../../components/index';
import LiveScanner from '../../../scan/LiveScanner';
import { useScannerViewMode } from '../../../scan/useScannerViewMode';

const MAX_BATCH = 9;
const MIN_BATCH = 3;

// Thumbnail with a stable object URL that is released when the photo is removed (no per-render leak).
function BatchThumb({ file, index, onRemove }) {
  // One cached object URL per File. (A revoke-on-cleanup effect here broke the
  // thumbnail in dev: StrictMode runs the cleanup once, revoking a URL that the
  // <img> still used -> "blob: ERR_FILE_NOT_FOUND".)
  const url = thumbUrl(file);
  return (
    <div className="relative flex-shrink-0">
      <img
        src={url}
        alt={`Capture ${index + 1}`}
        className="w-14 h-14 rounded-xl object-cover border border-[#c8c5ca]/50"
      />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove capture ${index + 1}`}
        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black text-white flex items-center justify-center shadow-md"
      >
        <MdClose className="text-[12px]" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ScannerViewport({ activeOrgan, setActiveOrgan, onFileSelected, scanning, preview }) {
  const [isDragging, setIsDragging] = useState(false);
  const [live, setLive] = useState(null); // null | { multi: boolean } — the live camera
  const [viewMode, setViewMode] = useScannerViewMode();

  // ── NEW: photo-mode modal + multi-capture batch state ────
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // 'camera' | 'upload'
  const [multiActive,   setMultiActive]   = useState(false);
  const [batch,         setBatch]         = useState([]);   // File[]

  const fileRef       = useRef(null); // single gallery pick
  const multiFileRef   = useRef(null); // multi gallery pick
  const cameraInputRef = useRef(null); // native single-shot camera

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    onFileSelected(file, { mode: 'upload' });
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
      // Live camera with plant detection and framing guidance (single or multi-photo)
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

  // ── Native camera capture (mobile) ──────────────────────
  const handleCameraCapture = () => {
    cameraInputRef.current?.click();
  };

  // Fired by the hidden cameraInputRef input — routes to batch or single
  const handleCameraInputChange = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (multiActive) {
      setBatch((prev) => (prev.length < MAX_BATCH ? [...prev, file] : prev));
    } else {
      handleFile(file);
    }
  };

  // ── Multi gallery pick (native picker allows multi-select) ──
  const handleMultiGalleryChange = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    setMultiActive(false);
    if (files.length === 0) return;
    onFileSelected(files.slice(0, MAX_BATCH), { mode: 'upload' });
  };

  // ── NEW: finish/cancel a multi-capture batch ────────────
  const finishMultiCapture = () => {
    setMultiActive(false);
    if (batch.length > 0) onFileSelected(batch, { mode: 'upload' });
    setBatch([]);
  };

  const cancelMultiCapture = () => {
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

      {/* ── Live camera: plant detection, framing guide, quality feedback ── */}
      {live && (
        <LiveScanner
          multi={live.multi}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onClose={() => setLive(null)}
          onFallback={() => {
            setLive(null);
            // No usable live camera: use the phone's own camera app when there is one, else the file picker.
            if (isMobile) cameraInputRef.current?.click(); else fileRef.current?.click();
          }}
          onComplete={(files, meta) => {
            setLive(null);
            onFileSelected(files.length === 1 ? files[0] : files, meta);
          }}
        />
      )}

      {/* ── NEW: mobile multi-capture batch panel (native camera loop) ── */}
      {multiActive && isMobile && (
        <div
          className="fixed bottom-0 left-0 right-0 z-50 bg-[#fbf8ff] rounded-t-3xl shadow-2xl px-4 pt-4 space-y-3.5"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          {/* Header + progress */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1a1b22] truncate" role="status" aria-live="polite">
                {batch.length}/{MAX_BATCH} photos
              </p>
              <p className="text-[11px] text-[#47464a]">
                {batch.length < MIN_BATCH ? `Need ${MIN_BATCH - batch.length} more for accurate scan` : 'Ready to scan'}
              </p>
            </div>
            <button
              type="button"
              onClick={cancelMultiCapture}
              aria-label="Cancel multi-photo capture"
              className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full hover:bg-[#e8e7f1]"
            >
              <MdClose className="text-[#47464a] text-lg" aria-hidden="true" />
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
                <BatchThumb
                  key={`${f.name}-${f.size}-${f.lastModified}-${i}`}
                  file={f}
                  index={i}
                  onRemove={() => setBatch((prev) => prev.filter((_, idx) => idx !== i))}
                />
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
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
        onClick={() => !scanning && openModeModal('upload')}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !scanning) { e.preventDefault(); openModeModal('upload'); } }}
        role="button"
        tabIndex={scanning ? -1 : 0}
        aria-disabled={scanning}
        aria-label={preview ? 'Scan preview. Choose a different photo' : 'Upload a plant photo'}
        className={`w-full max-w-5xl aspect-[4/5] sm:aspect-[16/10] max-h-[min(66dvh,700px)] bg-zinc-950 rounded-[28px] overflow-hidden relative shadow-2xl border-4 cursor-pointer transition-all duration-300 ${
          isDragging ? 'border-[#1b6b51] scale-[1.01]'
          : scanning  ? 'border-[#1b6b51]/60 cursor-wait'
          :              'border-white hover:border-[#1b6b51]/60'
        }`}
      >
        {preview ? (
          <img src={preview} alt="Scan preview" className="w-full h-full object-contain bg-zinc-950" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-zinc-900 to-zinc-950">
            <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <MdPhotoCamera className="text-4xl text-zinc-500" />
            </div>
            <p className="text-zinc-500 text-sm font-medium">Drag an image or tap to upload</p>
          </div>
        )}

        {scanning && (
          <div role="status" aria-live="polite" className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4 z-20 motion-reduce:backdrop-blur-none">
            <div className="w-16 h-16 rounded-full border-4 border-[#1b6b51]/30 border-t-[#1b6b51] animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <p className="text-white text-sm font-semibold">Analysing specimen…</p>
            <p className="text-white/75 text-xs">Plant.id AI + Gemini are working</p>
          </div>
        )}

        <div role="group" aria-label="Plant part" className="absolute bottom-5 left-1/2 -translate-x-1/2 max-w-[calc(100%-1rem)] overflow-x-auto flex items-center bg-zinc-900/85 backdrop-blur-md rounded-full p-1.5 border border-white/10 z-10">
          {ORGANS.map((organ) => (
            <button
              key={organ}
              type="button"
              aria-pressed={activeOrgan === organ}
              onClick={(e) => { e.stopPropagation(); setActiveOrgan(organ); }}
              onKeyDown={(e) => e.stopPropagation()}
              className={`px-4 py-2 min-h-[36px] rounded-full text-xs font-semibold transition-all ${
                activeOrgan === organ ? 'bg-[#1b6b51] text-white' : 'text-white/75 hover:text-white'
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
              aria-label="Take a photo with the camera"
              className="relative z-10 w-[72px] h-[72px] bg-black text-white rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-all duration-200 border-4 border-[#fbf8ff] hover:bg-zinc-900 disabled:opacity-50 disabled:cursor-wait"
            >
              <MdPhotoCamera className="text-[28px]" aria-hidden="true" />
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
            aria-label="Upload a photo from your device"
            className="w-[72px] h-[72px] rounded-full border-2 border-dashed border-[#1b6b51]/50 flex items-center justify-center text-[#1b6b51] hover:bg-[#1b6b51]/10 active:scale-90 transition-all disabled:opacity-40"
          >
            <MdUploadFile className="text-[28px]" aria-hidden="true" />
          </button>
          <span className="text-[11px] text-zinc-500 font-medium">Upload File</span>
        </div>
      </div>
    </div>
  );
}
import { useEffect, useRef, useState, useCallback } from 'react';
import { MdClose, MdPhotoCamera, MdFlipCameraAndroid } from 'react-icons/md';

/**
 * Live in-browser camera (MediaDevices API) used by every "take photo" entry point.
 *
 * Fixes the old copy-pasted implementations, which:
 *  - attached the stream to a <video> that might not be mounted yet (race → black
 *    preview + camera light stuck on),
 *  - allowed capture before a frame existed (videoWidth 0 → null blob → nothing
 *    happened, silently),
 *  - never stopped the camera on unmount / app switch,
 *  - threw on insecure origins where navigator.mediaDevices is undefined.
 *
 * The capture button is enabled only once a real frame is available.
 *
 * Props:
 *  onCapture(file)  – receives a valid, non-empty JPEG File
 *  onClose()        – user dismissed the camera
 *  onFallback()     – optional: "use the phone's camera app instead" (native file input)
 *  keepOpen         – stay open after capture (multi-photo batches)
 *  topLeft / footer – optional nodes for the batch counter and batch buttons
 */
export default function WebcamCapture({ onCapture, onClose, onFallback, keepOpen = false, captureDisabled = false, topLeft = null, footer = null }) {
  const videoRef  = useRef(null);
  const streamRef = useRef(null);
  const busyRef   = useRef(false); // synchronous guard: two taps in one tick must not capture twice
  const runId     = useRef(0); // invalidates a getUserMedia call that finishes after unmount/restart

  const [facing,  setFacing]  = useState('environment');
  const [ready,   setReady]   = useState(false);
  const [error,   setError]   = useState(null);   // { title, detail }
  const [capturing, setCapturing] = useState(false);
  const [flash,   setFlash]   = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setReady(false);
  }, []);

  const start = useCallback(async (facingMode) => {
    const id = ++runId.current;
    stop();
    setError(null);

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError({
        title: 'Camera not available here',
        detail: window.isSecureContext
          ? 'This browser does not support live camera access.'
          : 'Live camera needs a secure (https) connection.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (id !== runId.current) { stream.getTracks().forEach((t) => t.stop()); return; } // stale
      streamRef.current = stream;
      // If the camera is taken away (another app, unplugged), say so instead of freezing.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (id === runId.current) {
          setReady(false);
          setError({ title: 'Camera was interrupted', detail: 'Another app may be using it. Tap Try again.' });
        }
      });
      const video = videoRef.current; // always mounted: the <video> is rendered unconditionally
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {}); // autoplay is allowed: muted + playsInline
      }
    } catch (err) {
      if (id !== runId.current) return;
      console.error('Camera error:', err?.name, err?.message);
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        setError({ title: 'Camera permission denied', detail: 'Allow camera access in your browser settings, or use your phone’s camera app instead.' });
      } else if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') {
        setError({ title: 'No camera found', detail: 'We could not find a usable camera on this device.' });
      } else {
        setError({ title: 'Could not start the camera', detail: 'Close other apps that use the camera and try again.' });
      }
    }
  }, [stop]);

  // Start / switch camera.
  useEffect(() => {
    start(facing);
    return () => { runId.current++; stop(); }; // release the camera on unmount
  }, [facing, start, stop]);

  // Phones kill camera streams when the app is backgrounded: restart when we return.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) { runId.current++; stop(); }
      else start(facing);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [facing, start, stop]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !ready || busyRef.current || captureDisabled) return;
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) { setError({ title: 'Camera is not ready yet', detail: 'Wait a moment and try again.' }); return; }

    busyRef.current = true;
    setCapturing(true);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(video, 0, 0, w, h);
    canvas.toBlob((blob) => {
      canvas.width = canvas.height = 0;
      busyRef.current = false;
      setCapturing(false);
      if (!blob || blob.size === 0) {
        setError({ title: 'Capture failed', detail: 'The photo could not be taken. Please try again.' });
        return;
      }
      setFlash(true);
      setTimeout(() => setFlash(false), 150);
      onCapture(new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  };

  const showControls = !error;

  return (
    <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-4"
         style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
      <div className="relative w-full max-w-lg rounded-[24px] overflow-hidden border-4 border-[#1b6b51] shadow-2xl bg-black">
        {/* Always mounted so the stream can attach the moment it arrives. */}
        <video
          ref={videoRef}
          className="w-full bg-black object-cover"
          style={{ maxHeight: '68dvh', minHeight: '40dvh', transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
          autoPlay
          playsInline
          muted
          onLoadedData={() => setReady(!!videoRef.current?.videoWidth)}
          onResize={() => setReady(!!videoRef.current?.videoWidth)}
        />
        {flash && <div className="absolute inset-0 bg-white/70 pointer-events-none" />}

        {!ready && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
            <div className="w-10 h-10 rounded-full border-4 border-white/20 border-t-white animate-spin" />
            <p className="text-sm font-semibold">Opening camera…</p>
          </div>
        )}

        {error && (
          <div role="alert" className="absolute inset-0 bg-zinc-950/95 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-white font-bold">{error.title}</p>
            <p className="text-white/60 text-xs max-w-xs">{error.detail}</p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button onClick={() => start(facing)} className="bg-white text-black text-xs font-bold px-4 py-2 rounded-full active:scale-95">Try again</button>
              {onFallback && (
                <button onClick={onFallback} className="bg-[#1b6b51] text-white text-xs font-bold px-4 py-2 rounded-full active:scale-95">Use camera app</button>
              )}
            </div>
          </div>
        )}

        <button
          onClick={onClose}
          aria-label="Close camera"
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-black transition"
        >
          <MdClose className="text-xl" />
        </button>
        {topLeft && <div className="absolute top-3 left-3">{topLeft}</div>}
      </div>

      {showControls && (
        <div className="flex items-center gap-6">
          <span className="w-11" aria-hidden="true" />
          <button
            onClick={capture}
            disabled={!ready || capturing || captureDisabled}
            aria-label="Take photo"
            className="w-[72px] h-[72px] rounded-full bg-white border-4 border-[#1b6b51] flex items-center justify-center shadow-xl active:scale-90 transition-all disabled:opacity-40"
          >
            <MdPhotoCamera className="text-[32px] text-[#1b6b51]" />
          </button>
          <button
            onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
            aria-label="Switch camera"
            className="w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center active:scale-90"
          >
            <MdFlipCameraAndroid className="text-xl" />
          </button>
        </div>
      )}
      {showControls && !footer && !keepOpen && (
        <p className="text-white/60 text-xs">{ready ? 'Tap the button to capture' : 'Waiting for the camera…'}</p>
      )}
      {footer}
    </div>
  );
}

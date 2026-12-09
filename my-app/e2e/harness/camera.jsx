// Test-only harness: mounts the REAL WebcamCapture and exposes the real image utils.
// No Firebase involved, so it runs without emulators or credentials.
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import WebcamCapture from '../../src/components/WebcamCapture.jsx';
import { convertToJpeg } from '../../src/pages/DiagnosticScan/utils/convertToJpeg.js';
import { makeThumbnailDataUrl, validateImageFiles, acceptImageFiles, isImageFile } from '../../src/pages/DiagnosticScan/utils/imageUtils.js';

// Record every stream the component opens so tests can prove they were released.
window.__streams = [];
const realGUM = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
if (realGUM) {
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await realGUM(c); window.__streams.push(s); return s; };
}
window.__img = { convertToJpeg, makeThumbnailDataUrl, validateImageFiles, acceptImageFiles, isImageFile };
window.__captures = [];
window.__events = [];

function App() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button id="open" onClick={() => setOpen(true)}>open</button>
      {open && (
        <WebcamCapture
          keepOpen
          onCapture={(f) => window.__captures.push(f)}
          onClose={() => { window.__events.push('close'); setOpen(false); }}
          onFallback={() => window.__events.push('fallback')}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);

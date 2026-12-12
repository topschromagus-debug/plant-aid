// Web Worker: keeps plant detection and quality analysis off the UI thread.
// The page posts small RGBA frames (≈320 px); the worker replies with the
// guidance for that frame. One request is in flight at a time (the page waits
// for each reply), so frames never queue up.

import { createFrameAnalyzer } from './frameAnalyzer.js';

const analyzer = createFrameAnalyzer();

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'reset') {
    analyzer.reset();
    return;
  }
  if (m.type === 'frame') {
    try {
      const image = { data: new Uint8ClampedArray(m.buffer), width: m.width, height: m.height };
      const out = analyzer.analyze({ image, frameW: m.frameW, frameH: m.frameH, profileId: m.profileId, purposeId: m.purposeId });
      self.postMessage({ type: 'result', id: m.id, out });
    } catch (err) {
      self.postMessage({ type: 'error', id: m.id, message: String(err?.message || err) });
    }
  }
};

// Small UI rules shared by the scanners.

/**
 * Whether the shutter may be pressed. Deliberately simple: the camera must have delivered a frame,
 * no analysis may be running (no duplicate submissions) and a multi-photo set must not be full.
 * Plant detection, framing and distance are NOT conditions: the photo is validated after capture.
 */
export function canCapture({ frameReady, busy = false, batchFull = false }) {
  return Boolean(frameReady) && !busy && !batchFull;
}

// Camera access: constraint fallbacks, device listing and precise error
// classification. No React, no DOM globals except what is passed in, so it is
// unit-testable with a fake `mediaDevices`.

const IDEAL_SIZE = { width: { ideal: 1920 }, height: { ideal: 1080 } };

/**
 * Constraint sets tried in order. Nothing is ever `exact` except a specific
 * deviceId the user picked, and the last attempt asks for any camera, so a
 * laptop with only a webcam never fails because it has no rear camera.
 */
export function buildAttempts({ facing = 'environment', deviceId = null } = {}) {
  const attempts = [];
  if (deviceId) {
    attempts.push({ video: { deviceId: { exact: deviceId }, ...IDEAL_SIZE }, audio: false });
    attempts.push({ video: { deviceId: { exact: deviceId } }, audio: false });
  }
  attempts.push({ video: { facingMode: { ideal: facing }, ...IDEAL_SIZE }, audio: false });
  attempts.push({ video: { facingMode: { ideal: facing } }, audio: false });
  attempts.push({ video: true, audio: false });
  return attempts;
}

// Errors where trying looser constraints cannot help.
const STOP_ON = new Set(['NotAllowedError', 'PermissionDeniedError', 'SecurityError', 'NotReadableError', 'TrackStartError']);

/**
 * @param {MediaDevices} media
 * @returns {Promise<MediaStream>}  rejects with the most informative error
 */
export async function openCamera(media, opts) {
  let lastErr = null;
  for (const constraints of buildAttempts(opts)) {
    try {
      return await media.getUserMedia(constraints);
    } catch (err) {
      lastErr = err;
      if (STOP_ON.has(err?.name)) throw err;
    }
  }
  throw lastErr || new Error('The camera could not be started.');
}

export async function listVideoInputs(media) {
  try {
    const all = await media.enumerateDevices();
    return all.filter((d) => d.kind === 'videoinput');
  } catch {
    return [];
  }
}

/** Front-facing / selfie camera -> the preview is shown mirrored. */
export function isMirroredTrack(track) {
  try {
    const s = track?.getSettings?.() || {};
    if (s.facingMode) return s.facingMode === 'user';
    return /front|user|facetime/i.test(track?.label || '');
  } catch {
    return false;
  }
}

export const CAMERA_ERROR_KINDS = ['unsupported_browser', 'insecure_context', 'permission_denied', 'no_camera', 'in_use', 'constraints', 'init_failed'];

/**
 * Turn what the browser reported into one specific, actionable explanation.
 * @param {unknown} err
 * @param {{ hasMediaDevices?: boolean, secure?: boolean, host?: string }} env
 * @returns {{ kind:string, title:string, message:string, canRetry:boolean, help:string[] }}
 */
export function classifyCameraError(err, env = {}) {
  const hasMedia = env.hasMediaDevices ?? true;
  const secure = env.secure ?? true;
  const name = err?.name || '';

  if (!hasMedia) {
    if (!secure) {
      return {
        kind: 'insecure_context',
        title: 'The camera needs a secure connection',
        message: `Browsers only allow the camera on https pages${env.host ? ` (this page is ${env.host})` : ''}. localhost is allowed during development. Open the https address of PlantAid, or upload a photo.`,
        canRetry: false,
        help: ['Open PlantAid using its https:// address.', 'Or upload a photo instead.'],
      };
    }
    return {
      kind: 'unsupported_browser',
      title: 'This browser cannot open the camera',
      message: 'Your browser does not support camera access here. Try the latest Chrome, Edge, Firefox or Safari, or upload a photo.',
      canRetry: false,
      help: ['Update your browser or try another one.', 'You can still upload a photo.'],
    };
  }

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      kind: 'permission_denied',
      title: 'Camera access is blocked',
      message: 'PlantAid was not allowed to use the camera. Allow it in your browser, then try again.',
      canRetry: true,
      help: [
        'Click the camera or lock icon in the address bar and choose Allow.',
        'On a phone: Settings, then your browser, then Camera, then Allow.',
        'Then press Try again. Your browser may ask once more.',
      ],
    };
  }
  if (name === 'SecurityError') {
    return {
      kind: secure ? 'permission_denied' : 'insecure_context',
      title: secure ? 'The browser blocked the camera' : 'The camera needs a secure connection',
      message: secure
        ? 'A browser or site policy blocked the camera. Check the site permissions, or upload a photo.'
        : 'Open the https address of PlantAid to use the camera, or upload a photo.',
      canRetry: secure,
      help: ['Check the site permissions in your browser.', 'Or upload a photo instead.'],
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      kind: 'no_camera',
      title: 'No camera found',
      message: 'This device has no camera that the browser can use. Plug in a camera, or upload a photo.',
      canRetry: true,
      help: ['Connect or enable a camera, then press Try again.', 'Or upload a photo instead.'],
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      kind: 'in_use',
      title: 'The camera is busy',
      message: 'Another app or browser tab is using the camera, or it could not be read. Close the other app, then try again.',
      canRetry: true,
      help: ['Close other apps or tabs that use the camera (video calls, other browsers).', 'Then press Try again.'],
    };
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return {
      kind: 'constraints',
      title: 'This camera does not support the requested mode',
      message: 'The camera could not provide the requested resolution or direction, even with relaxed settings. Try another camera, or upload a photo.',
      canRetry: true,
      help: ['Switch to another camera if one is available.', 'Or upload a photo instead.'],
    };
  }
  return {
    kind: 'init_failed',
    title: 'The camera could not be started',
    message: `Something went wrong while starting the camera${err?.message ? ` (${err.message})` : ''}. Try again, or upload a photo.`,
    canRetry: true,
    help: ['Press Try again.', 'If it keeps failing, reload the page or upload a photo.'],
  };
}

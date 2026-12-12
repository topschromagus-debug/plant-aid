// ============================================================
// viewport.js — camera viewport geometry and coordinate mapping (pure)
//
// Coordinate systems used by the scanner:
//   1. VIDEO      the camera frame in its intrinsic pixels (videoWidth x videoHeight)
//   2. STAGE      the on-screen box that holds the camera (CSS px)
//   3. VISIBLE    the part of the VIDEO that is actually shown in the stage
//                 (== the whole frame when fit is 'contain', a centred crop when 'cover')
//   4. ANALYSIS   the small copy of VISIBLE sent to the CV worker (<= 256 px)
//   5. OVERLAY    0..1 fractions of VISIBLE: guide + plant box live here
//
// The CV analysis, the scanning guide and the captured photo ALL use VISIBLE,
// so what the user sees, what is validated and what is saved are the same
// picture. The guide is therefore never compared against pixels the user
// cannot see. The video element is positioned explicitly (no object-fit), so
// the mapping below is exact, not an approximation of CSS behaviour.
// ============================================================

export const VIEW_MODES = ['auto', 'fit', 'fill'];

export const VIEWPORT_CONFIG = {
  /** In Automatic mode the frame is filled (cropped) only if at most this share of it is lost. */
  autoMaxCrop: 0.4,
};

const ok = (n) => Number.isFinite(n) && n > 0;

/** Share of the video frame that stays visible if it is scaled to COVER the stage (0..1). */
export function keptFractionWhenCovering(video, stage) {
  if (!ok(video?.w) || !ok(video?.h) || !ok(stage?.w) || !ok(stage?.h)) return 1;
  const va = video.w / video.h;
  const sa = stage.w / stage.h;
  return va > sa ? sa / va : va / sa;
}

/** 'auto' | 'fit' | 'fill' -> 'contain' | 'cover' */
export function resolveFit(mode, video, stage) {
  if (mode === 'fit') return 'contain';
  if (mode === 'fill') return 'cover';
  return keptFractionWhenCovering(video, stage) >= 1 - VIEWPORT_CONFIG.autoMaxCrop ? 'cover' : 'contain';
}

/**
 * @param {{w:number,h:number}} video   intrinsic size
 * @param {{w:number,h:number}} stage   box size in CSS px
 * @param {'contain'|'cover'} fit
 * @returns {null | {
 *   fit, scale,
 *   videoRect:{left,top,width,height},   where the (possibly overflowing) <video> is drawn, in stage px
 *   display:{left,top,width,height},     where VISIBLE appears in the stage, in stage px
 *   visible:{x,y,w,h},                   VISIBLE in video pixels
 *   keptFraction:number, cropped:boolean, letterboxed:boolean }}
 */
export function computePlacement(video, stage, fit) {
  if (!ok(video?.w) || !ok(video?.h) || !ok(stage?.w) || !ok(stage?.h)) return null;
  const sx = stage.w / video.w;
  const sy = stage.h / video.h;
  const scale = fit === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy);
  const width = video.w * scale;
  const height = video.h * scale;
  const left = (stage.w - width) / 2;
  const top = (stage.h - height) / 2;
  const videoRect = { left, top, width, height };

  // The part of the video rect that lies inside the stage.
  const dl = Math.max(0, left);
  const dt = Math.max(0, top);
  const dr = Math.min(stage.w, left + width);
  const db = Math.min(stage.h, top + height);
  const display = { left: dl, top: dt, width: dr - dl, height: db - dt };

  const visible = {
    x: (dl - left) / scale,
    y: (dt - top) / scale,
    w: display.width / scale,
    h: display.height / scale,
  };
  const keptFraction = (visible.w * visible.h) / (video.w * video.h);
  return {
    fit,
    scale,
    videoRect,
    display,
    visible,
    keptFraction,
    cropped: keptFraction < 0.999,
    letterboxed: display.width < stage.w - 0.5 || display.height < stage.h - 0.5,
  };
}

/** Integer source rectangle for drawImage, always inside the video. */
export function cropRect(visible, video) {
  const x = Math.max(0, Math.min(video.w - 1, Math.round(visible.x)));
  const y = Math.max(0, Math.min(video.h - 1, Math.round(visible.y)));
  const w = Math.max(1, Math.min(video.w - x, Math.round(visible.w)));
  const h = Math.max(1, Math.min(video.h - y, Math.round(visible.h)));
  return { x, y, w, h };
}

/**
 * A box in OVERLAY coordinates (0..1 of VISIBLE) -> CSS percentages inside the
 * overlay layer. When the preview is mirrored (front camera) the box is flipped
 * so it stays on the plant the user sees.
 */
export function overlayBoxStyle(box, mirrored = false) {
  const x = mirrored ? 1 - box.x - box.w : box.x;
  return {
    left: `${x * 100}%`,
    top: `${box.y * 100}%`,
    width: `${box.w * 100}%`,
    height: `${box.h * 100}%`,
  };
}

/** Numeric twin of overlayBoxStyle (used by tests and hit-testing). */
export function overlayToStage(box, placement, mirrored = false) {
  const x = mirrored ? 1 - box.x - box.w : box.x;
  const d = placement.display;
  return { x: d.left + x * d.width, y: d.top + box.y * d.height, w: box.w * d.width, h: box.h * d.height };
}

/** A point in stage px -> OVERLAY fractions (inverse of overlayToStage for points). */
export function stageToOverlay(pt, placement, mirrored = false) {
  const d = placement.display;
  let x = (pt.x - d.left) / d.width;
  if (mirrored) x = 1 - x;
  return { x, y: (pt.y - d.top) / d.height };
}

/** OVERLAY fractions -> intrinsic video pixels. */
export function overlayToVideo(pt, placement) {
  const v = placement.visible;
  return { x: v.x + pt.x * v.w, y: v.y + pt.y * v.h };
}

/** Aspect (w/h) of the VISIBLE region, or null. */
export function visibleAspect(placement) {
  return placement ? placement.visible.w / placement.visible.h : null;
}

/** True when the visible aspect moved enough (default 3%) that old analysis no longer applies. */
export function visibleAspectChanged(prev, next, tolerance = 0.03) {
  if (prev == null || next == null) return prev !== next;
  return Math.abs(next - prev) / prev > tolerance;
}

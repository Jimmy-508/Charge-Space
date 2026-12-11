export interface Point2D {
  x: number
  y: number
}

export interface AtomCameraTransform {
  rotX: number
  rotY: number
  panX: number
  panY: number
  zoom: number
}

export const DEFAULT_ROT_X = 0.25
export const DEFAULT_ROT_Y = 0.4
export const MIN_ZOOM_3D = 3.0
export const MAX_ZOOM_3D = 16.0
export const MAX_PAN_3D = 4.5

export const MIN_ZOOM_2D = 0.55
export const MAX_ZOOM_2D = 2.8
export const MAX_PAN_2D = 180

export const DOUBLE_TAP_MAX_DELAY_MS = 340
export const DOUBLE_TAP_MAX_DIST_PX = 40

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function createDefaultTransform3D(defaultZoom: number): AtomCameraTransform {
  return {
    rotX: DEFAULT_ROT_X,
    rotY: DEFAULT_ROT_Y,
    panX: 0,
    panY: 0,
    zoom: defaultZoom,
  }
}

export function isMouseLeftRightPan(buttons: number): boolean {
  // PointerEvent.buttons bitmask: 1 = primary (left), 2 = secondary (right) -> 3 = both held
  return (buttons & 3) === 3
}

export function computeTwoPointMetrics(a: Point2D, b: Point2D): { midpoint: Point2D; distance: number } {
  return {
    midpoint: { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 },
    distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
  }
}

/**
 * In 3D perspective camera, moving closer (smaller zoom distance) zooms IN.
 * Spreading two fingers (nextDistance > prevDistance) decreases camera z (zooms IN).
 */
export function applyPinchZoom3D(currentZoom: number, prevDistance: number, nextDistance: number): number {
  if (prevDistance <= 0 || nextDistance <= 0) return currentZoom
  const ratio = prevDistance / nextDistance
  return clamp(currentZoom * ratio, MIN_ZOOM_3D, MAX_ZOOM_3D)
}

/**
 * In 2D scale transform, spreading two fingers increases scale factor (zooms IN).
 */
export function applyPinchZoom2D(currentScale: number, prevDistance: number, nextDistance: number): number {
  if (prevDistance <= 0 || nextDistance <= 0) return currentScale
  const ratio = nextDistance / prevDistance
  return clamp(currentScale * ratio, MIN_ZOOM_2D, MAX_ZOOM_2D)
}

export function applyPan3D(
  currentPanX: number,
  currentPanY: number,
  deltaScreenX: number,
  deltaScreenY: number,
  zoom: number,
  viewportHeight: number,
): { panX: number; panY: number } {
  const worldPerPixel = (zoom * 0.78) / Math.max(200, viewportHeight)
  return {
    panX: clamp(currentPanX + deltaScreenX * worldPerPixel, -MAX_PAN_3D, MAX_PAN_3D),
    panY: clamp(currentPanY - deltaScreenY * worldPerPixel, -MAX_PAN_3D, MAX_PAN_3D),
  }
}

export function applyPan2D(
  currentPanX: number,
  currentPanY: number,
  deltaScreenX: number,
  deltaScreenY: number,
): { panX: number; panY: number } {
  return {
    panX: clamp(currentPanX + deltaScreenX, -MAX_PAN_2D, MAX_PAN_2D),
    panY: clamp(currentPanY + deltaScreenY, -MAX_PAN_2D, MAX_PAN_2D),
  }
}

export function isDoubleTap(
  prevTap: { time: number; x: number; y: number } | null,
  now: number,
  x: number,
  y: number,
): boolean {
  if (!prevTap) return false
  const dt = now - prevTap.time
  const dist = Math.hypot(x - prevTap.x, y - prevTap.y)
  return dt > 0 && dt <= DOUBLE_TAP_MAX_DELAY_MS && dist <= DOUBLE_TAP_MAX_DIST_PX
}

export interface BoxRect {
  left: number
  right: number
  top: number
  bottom: number
}

/** True edge-to-edge bounding-box collision check (returns true only when edges actually touch or overlap). */
export function areRectsTouching(a: BoxRect, b: BoxRect, tolerancePx = 2): boolean {
  return (
    a.right + tolerancePx >= b.left &&
    a.left - tolerancePx <= b.right &&
    a.bottom + tolerancePx >= b.top &&
    a.top - tolerancePx <= b.bottom
  )
}

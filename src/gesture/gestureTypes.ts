// Reused & extended from J-Space src/gesture/gestureTypes.ts

export type GestureName = 'none' | 'fist' | 'fistWithIndex' | 'open' | 'pinch'

export type NormalizedPoint = {
  x: number
  y: number
}

export type ScreenPoint = {
  x: number
  y: number
}

export type TrackedHand = {
  id: string
  handedness: string
  trackingConfidence?: number
  gesture: GestureName
  /** Index fingertip (landmark 8) for precision gold cursor */
  indexTip: NormalizedPoint
  /** Midpoint between thumb tip (4) and index tip (8) for pinch anchor */
  pinchPoint: NormalizedPoint
  /** Pinch distance normalized by palm size (smaller = tighter pinch) */
  pinchRatio: number
  /** Palm/pointer anchor retained from J-Space */
  pointer: NormalizedPoint
  landmarks: NormalizedPoint[]
  palmCenter: NormalizedPoint
  palmSize: number
  palmFacing: boolean
  palmSide: number
}

export type HandInteractionState = {
  handId: string
  handedness: string
  cursor: NormalizedPoint
  screenCursor: ScreenPoint
  isPinching: boolean
  pinchProgress: number // 0 (open) -> 1 (tight pinch)
  justPinched: boolean
  justReleased: boolean
  grabbedObjectId: string | null
  hoveredObjectId: string | null
  isLostGrace: boolean
  gesture: GestureName
}

export type GestureStatus = {
  enabled: boolean
  cameraStatus: 'idle' | 'requesting' | 'ready' | 'error'
  modelSource?: 'local' | 'cdn'
  handsDetected: number
  activeGesture: 'none' | 'zoomIn' | 'zoomOut' | 'pan' | 'pointer' | 'rotate' | 'pinchDrag'
  zoomModeEnabled: boolean
  zoomHands?: string[]
  panHands?: string[]
  pointerHand?: string
  pointerPoint?: NormalizedPoint
  rotationHand?: string
  zoomDelta: number
  panDelta: NormalizedPoint
  rotateDelta: NormalizedPoint
  handStates: HandInteractionState[]
  message?: string
  fps?: number
}

export type GestureConfig = {
  sensitivity: number // 0.6 - 1.6
  activeMargin: number // 0.0 - 0.22 margin cropped to comfortable reach
  zoomModeEnabled: boolean
}

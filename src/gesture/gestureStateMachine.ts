// Derived from J-Space src/gesture/gestureStateMachine.ts
// Preserves J-Space's smooth feel while adding dual-hand pinch-grab lock, hysteresis, debounce,
// brief-loss grace holding, long-loss safe release, and strict zoom vs dual-drag mutual exclusion.

import { normalizedToCoverViewport, type ViewportSize } from './coordinateTransform'
import type { GestureConfig, GestureStatus, HandInteractionState, NormalizedPoint, TrackedHand } from './gestureTypes'

export const PINCH_ENTER_RATIO = 0.42
export const PINCH_EXIT_RATIO = 0.56
export const PINCH_CONFIRM_FRAMES = 2
export const RELEASE_CONFIRM_FRAMES = 2
export const BRIEF_LOSS_GRACE_MS = 260
export const LONG_LOSS_RELEASE_MS = 650

const HOLD_MS = 170
const DEAD_ZONE = 0.0032
const HAND_MOTION_THRESHOLD = 0.0014
const SMOOTHING = 0.34
const CURSOR_SMOOTHING = 0.42
const MIN_ZOOM_IN_DISTANCE = 0.22
const MAX_ZOOM_OUT_DISTANCE = 0.74
const PALMS_FACING_SIDE_TOLERANCE = 0.22

type ZoomSession = 'none' | 'zoomIn' | 'zoomOut'
type ZoomPose = 'none' | 'palmsForward' | 'palmsFacing'

interface PerHandTracker {
  handId: string
  handedness: string
  smoothedCursor: NormalizedPoint
  isPinching: boolean
  pinchEnterFrames: number
  pinchExitFrames: number
  lastSeenAt: number
  grabbedObjectId: string | null
  hoveredObjectId: string | null
  lastGesture: TrackedHand['gesture']
  pinchRatio: number
}

const distance = (a: NormalizedPoint, b: NormalizedPoint) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export class ChargeGestureStateMachine {
  private trackers = new Map<string, PerHandTracker>()
  private openSince = new Map<string, number>()
  private fistSince = new Map<string, number>()
  private zoomPose: ZoomPose = 'none'
  private zoomPoseSince = 0
  private zoomSession: ZoomSession = 'none'
  private lastDistance?: number
  private lastPalmCenters = new Map<string, NormalizedPoint>()
  private smoothedZoom = 0
  private rotationHand?: string
  private lastRotationPoint?: NormalizedPoint
  private smoothedRotation: NormalizedPoint = { x: 0, y: 0 }

  /** Assign a grabbed object exclusively to one hand (prevents dual-hand duplicate grabs) */
  tryLockObject(handId: string, objectId: string): boolean {
    for (const [id, tracker] of this.trackers) {
      if (id !== handId && tracker.grabbedObjectId === objectId) {
        return false
      }
    }
    const target = this.trackers.get(handId)
    if (!target || !target.isPinching) return false
    target.grabbedObjectId = objectId
    return true
  }

  releaseObject(handId: string) {
    const target = this.trackers.get(handId)
    if (target) target.grabbedObjectId = null
  }

  releaseAllObjects() {
    for (const tracker of this.trackers.values()) {
      tracker.grabbedObjectId = null
    }
  }

  setHoveredObject(handId: string, objectId: string | null) {
    const target = this.trackers.get(handId)
    if (target) target.hoveredObjectId = objectId
  }

  getGrabbedObjectId(handId: string): string | null {
    return this.trackers.get(handId)?.grabbedObjectId ?? null
  }

  update(
    hands: TrackedHand[],
    now: number,
    enabled: boolean,
    cameraStatus: GestureStatus['cameraStatus'],
    videoSize: ViewportSize,
    viewportSize: ViewportSize,
    config: GestureConfig,
  ): GestureStatus {
    if (!enabled || cameraStatus !== 'ready') {
      this.reset()
      return {
        enabled,
        cameraStatus,
        handsDetected: hands.length,
        activeGesture: 'none',
        zoomModeEnabled: config.zoomModeEnabled,
        zoomDelta: 0,
        panDelta: { x: 0, y: 0 },
        rotateDelta: { x: 0, y: 0 },
        handStates: [],
      }
    }

    const visibleIds = new Set<string>()
    const handStates: HandInteractionState[] = []

    // 1. Update each detected hand with cursor smoothing + hysteresis pinch debounce
    for (const hand of hands) {
      visibleIds.add(hand.id)
      const prev = this.trackers.get(hand.id)
      const rawAnchor = hand.pinchRatio < PINCH_EXIT_RATIO ? hand.pinchPoint : hand.indexTip

      const smoothedCursor: NormalizedPoint = prev
        ? {
            x: prev.smoothedCursor.x + (rawAnchor.x - prev.smoothedCursor.x) * CURSOR_SMOOTHING,
            y: prev.smoothedCursor.y + (rawAnchor.y - prev.smoothedCursor.y) * CURSOR_SMOOTHING,
          }
        : rawAnchor

      let isPinching = prev?.isPinching ?? false
      let pinchEnterFrames = prev?.pinchEnterFrames ?? 0
      let pinchExitFrames = prev?.pinchExitFrames ?? 0
      let justPinched = false
      let justReleased = false

      if (!isPinching) {
        if (hand.pinchRatio <= PINCH_ENTER_RATIO) {
          pinchEnterFrames += 1
          if (pinchEnterFrames >= PINCH_CONFIRM_FRAMES) {
            isPinching = true
            justPinched = true
            pinchEnterFrames = 0
            pinchExitFrames = 0
          }
        } else {
          pinchEnterFrames = 0
        }
      } else {
        if (hand.pinchRatio >= PINCH_EXIT_RATIO) {
          pinchExitFrames += 1
          if (pinchExitFrames >= RELEASE_CONFIRM_FRAMES) {
            isPinching = false
            justReleased = true
            pinchExitFrames = 0
            pinchEnterFrames = 0
          }
        } else {
          pinchExitFrames = 0
        }
      }

      const grabbedObjectId = isPinching ? (prev?.grabbedObjectId ?? null) : null

      const tracker: PerHandTracker = {
        handId: hand.id,
        handedness: hand.handedness,
        smoothedCursor,
        isPinching,
        pinchEnterFrames,
        pinchExitFrames,
        lastSeenAt: now,
        grabbedObjectId,
        hoveredObjectId: prev?.hoveredObjectId ?? null,
        lastGesture: isPinching ? 'pinch' : hand.gesture,
        pinchRatio: hand.pinchRatio,
      }
      this.trackers.set(hand.id, tracker)

      if (hand.gesture === 'open' && !isPinching) {
        if (!this.openSince.has(hand.id)) this.openSince.set(hand.id, now)
      } else {
        this.openSince.delete(hand.id)
        this.lastPalmCenters.delete(hand.id)
      }

      if (hand.gesture === 'fist' && !isPinching) {
        if (!this.fistSince.has(hand.id)) this.fistSince.set(hand.id, now)
      } else {
        this.fistSince.delete(hand.id)
        if (this.rotationHand === hand.id) this.clearRotation()
      }

      const pinchProgress = clamp(1 - (hand.pinchRatio - PINCH_ENTER_RATIO) / (0.85 - PINCH_ENTER_RATIO), 0, 1)
      const screenCursor = normalizedToCoverViewport(
        smoothedCursor,
        videoSize,
        viewportSize,
        true,
        config.activeMargin,
        config.sensitivity,
      )

      handStates.push({
        handId: hand.id,
        handedness: hand.handedness,
        cursor: smoothedCursor,
        screenCursor,
        isPinching,
        pinchProgress,
        justPinched,
        justReleased,
        grabbedObjectId,
        hoveredObjectId: tracker.hoveredObjectId,
        isLostGrace: false,
        gesture: tracker.lastGesture,
      })
    }

    // 2. Handle temporarily lost hands: hold steady during BRIEF_LOSS_GRACE_MS, safely release after LONG_LOSS_RELEASE_MS
    for (const [id, tracker] of [...this.trackers.entries()]) {
      if (visibleIds.has(id)) continue
      const elapsed = now - tracker.lastSeenAt
      if (elapsed <= BRIEF_LOSS_GRACE_MS) {
        // Hold last smoothed position & grab state smoothly so object never jumps
        const screenCursor = normalizedToCoverViewport(
          tracker.smoothedCursor,
          videoSize,
          viewportSize,
          true,
          config.activeMargin,
          config.sensitivity,
        )
        handStates.push({
          handId: tracker.handId,
          handedness: tracker.handedness,
          cursor: tracker.smoothedCursor,
          screenCursor,
          isPinching: tracker.isPinching,
          pinchProgress: tracker.isPinching ? 1 : 0,
          justPinched: false,
          justReleased: false,
          grabbedObjectId: tracker.grabbedObjectId,
          hoveredObjectId: tracker.hoveredObjectId,
          isLostGrace: true,
          gesture: tracker.lastGesture,
        })
      } else if (elapsed <= LONG_LOSS_RELEASE_MS) {
        // Safely release grabbed object if still held
        const hadGrab = tracker.grabbedObjectId !== null || tracker.isPinching
        tracker.grabbedObjectId = null
        tracker.isPinching = false
        if (hadGrab) {
          const screenCursor = normalizedToCoverViewport(
            tracker.smoothedCursor,
            videoSize,
            viewportSize,
            true,
            config.activeMargin,
            config.sensitivity,
          )
          handStates.push({
            handId: tracker.handId,
            handedness: tracker.handedness,
            cursor: tracker.smoothedCursor,
            screenCursor,
            isPinching: false,
            pinchProgress: 0,
            justPinched: false,
            justReleased: true,
            grabbedObjectId: null,
            hoveredObjectId: null,
            isLostGrace: true,
            gesture: 'none',
          })
        }
      } else {
        this.trackers.delete(id)
        this.openSince.delete(id)
        this.fistSince.delete(id)
        this.lastPalmCenters.delete(id)
        if (this.rotationHand === id) this.clearRotation()
      }
    }

    const anyHandPinchingOrGrabbing = handStates.some((h) => h.isPinching || h.grabbedObjectId !== null)

    // 3. Strict arbitration: NEVER trigger dual-hand zoom while pinching/dragging objects!
    if (anyHandPinchingOrGrabbing) {
      this.clearZoom()
      this.clearRotation()
      return {
        enabled,
        cameraStatus,
        handsDetected: hands.length,
        activeGesture: 'pinchDrag',
        zoomModeEnabled: config.zoomModeEnabled,
        pointerHand: handStates[0]?.handId,
        pointerPoint: handStates[0]?.cursor,
        zoomDelta: 0,
        panDelta: { x: 0, y: 0 },
        rotateDelta: { x: 0, y: 0 },
        handStates,
      }
    }

    // 4. Dedicated Zoom Mode (J-Space two-open-hands zoom, only when zoomModeEnabled is true and no objects grabbed)
    if (config.zoomModeEnabled) {
      const stableOpenHands = hands
        .filter((hand) => {
          const since = this.openSince.get(hand.id)
          return since !== undefined && now - since >= HOLD_MS
        })
        .sort((a, b) => a.palmCenter.x - b.palmCenter.x)

      if (stableOpenHands.length >= 2) {
        const zoomStatus = this.updateZoom(stableOpenHands, now, enabled, cameraStatus, hands.length, handStates)
        if (zoomStatus.activeGesture === 'zoomIn' || zoomStatus.activeGesture === 'zoomOut') {
          this.clearRotation()
          return zoomStatus
        }
      } else {
        this.clearZoom()
      }
    } else {
      this.clearZoom()
    }

    // 5. J-Space single-fist smooth rotation
    const stableFist = hands.find((hand) => {
      const since = this.fistSince.get(hand.id)
      return since !== undefined && now - since >= HOLD_MS
    })

    if (stableFist) {
      if (!this.rotationHand) {
        this.rotationHand = stableFist.id
        this.lastRotationPoint = stableFist.palmCenter
      }
      const activeHand = hands.find((hand) => hand.id === this.rotationHand && hand.gesture === 'fist')
      if (activeHand && this.lastRotationPoint) {
        const raw = {
          x: activeHand.palmCenter.x - this.lastRotationPoint.x,
          y: activeHand.palmCenter.y - this.lastRotationPoint.y,
        }
        this.lastRotationPoint = activeHand.palmCenter
        this.smoothedRotation = {
          x: this.smoothedRotation.x + (raw.x - this.smoothedRotation.x) * SMOOTHING,
          y: this.smoothedRotation.y + (raw.y - this.smoothedRotation.y) * SMOOTHING,
        }
        if (Math.abs(this.smoothedRotation.x) < 0.0012) this.smoothedRotation.x = 0
        if (Math.abs(this.smoothedRotation.y) < 0.0012) this.smoothedRotation.y = 0
        return {
          enabled,
          cameraStatus,
          handsDetected: hands.length,
          activeGesture: 'rotate',
          zoomModeEnabled: config.zoomModeEnabled,
          rotationHand: this.rotationHand,
          zoomDelta: 0,
          panDelta: { x: 0, y: 0 },
          rotateDelta: this.smoothedRotation,
          handStates,
        }
      }
    }

    return {
      enabled,
      cameraStatus,
      handsDetected: hands.length,
      activeGesture: handStates.length > 0 ? 'pointer' : 'none',
      zoomModeEnabled: config.zoomModeEnabled,
      pointerHand: handStates[0]?.handId,
      pointerPoint: handStates[0]?.cursor,
      zoomDelta: 0,
      panDelta: { x: 0, y: 0 },
      rotateDelta: { x: 0, y: 0 },
      handStates,
    }
  }

  private updateZoom(
    stableOpenHands: TrackedHand[],
    now: number,
    enabled: boolean,
    cameraStatus: GestureStatus['cameraStatus'],
    handsDetected: number,
    handStates: HandInteractionState[],
  ): GestureStatus {
    const pair = [stableOpenHands[0], stableOpenHands[stableOpenHands.length - 1]]
    const pose = this.getZoomPose(pair)
    const idle: GestureStatus = {
      enabled,
      cameraStatus,
      handsDetected,
      activeGesture: 'none',
      zoomModeEnabled: true,
      zoomHands: pair.map((h) => h.id),
      zoomDelta: 0,
      panDelta: { x: 0, y: 0 },
      rotateDelta: { x: 0, y: 0 },
      handStates,
    }

    if (pose === 'none') {
      this.clearZoom()
      return idle
    }
    if (pose !== this.zoomPose) {
      this.zoomPose = pose
      this.zoomPoseSince = now
      this.zoomSession = 'none'
      this.smoothedZoom = 0
      this.lastDistance = distance(pair[0].palmCenter, pair[1].palmCenter)
      this.lastPalmCenters.clear()
      this.lastPalmCenters.set(pair[0].id, pair[0].palmCenter)
      this.lastPalmCenters.set(pair[1].id, pair[1].palmCenter)
      return idle
    }

    const currentDistance = distance(pair[0].palmCenter, pair[1].palmCenter)
    const previousDistance = this.lastDistance ?? currentDistance
    const distanceDelta = currentDistance - previousDistance
    const leftPrev = this.lastPalmCenters.get(pair[0].id) ?? pair[0].palmCenter
    const rightPrev = this.lastPalmCenters.get(pair[1].id) ?? pair[1].palmCenter
    const leftDeltaX = pair[0].palmCenter.x - leftPrev.x
    const rightDeltaX = pair[1].palmCenter.x - rightPrev.x

    this.lastDistance = currentDistance
    this.lastPalmCenters.set(pair[0].id, pair[0].palmCenter)
    this.lastPalmCenters.set(pair[1].id, pair[1].palmCenter)

    if (now - this.zoomPoseSince < HOLD_MS) {
      this.smoothedZoom = 0
      return idle
    }

    if (this.zoomSession === 'none') {
      if (pose === 'palmsForward' && distanceDelta > DEAD_ZONE && leftDeltaX < -HAND_MOTION_THRESHOLD && rightDeltaX > HAND_MOTION_THRESHOLD) {
        this.zoomSession = 'zoomIn'
      } else if (
        pose === 'palmsFacing' &&
        distanceDelta < -DEAD_ZONE * 0.82 &&
        (leftDeltaX > HAND_MOTION_THRESHOLD * 0.55 || rightDeltaX < -HAND_MOTION_THRESHOLD * 0.55)
      ) {
        this.zoomSession = 'zoomOut'
      } else {
        this.smoothedZoom = 0
        return idle
      }
    }

    if (this.zoomSession === 'zoomIn') {
      if (pose !== 'palmsForward' || currentDistance < MIN_ZOOM_IN_DISTANCE || distanceDelta < -DEAD_ZONE * 1.35) {
        this.zoomSession = 'none'
        this.smoothedZoom = 0
        return idle
      }
      const speed = 0.0028 + clamp((currentDistance - MIN_ZOOM_IN_DISTANCE) / 0.48, 0, 1) * 0.0105
      this.smoothedZoom += (speed - this.smoothedZoom) * SMOOTHING
      return {
        ...idle,
        activeGesture: 'zoomIn',
        zoomDelta: Math.max(0, this.smoothedZoom),
      }
    }

    if (this.zoomSession === 'zoomOut') {
      if (pose !== 'palmsFacing' || currentDistance > MAX_ZOOM_OUT_DISTANCE || distanceDelta > DEAD_ZONE * 1.35) {
        this.zoomSession = 'none'
        this.smoothedZoom = 0
        return idle
      }
      const speed = -(0.0028 + clamp((MAX_ZOOM_OUT_DISTANCE - currentDistance) / 0.52, 0, 1) * 0.0115)
      this.smoothedZoom += (speed - this.smoothedZoom) * SMOOTHING
      return {
        ...idle,
        activeGesture: 'zoomOut',
        zoomDelta: Math.min(0, this.smoothedZoom),
      }
    }

    return idle
  }

  private getZoomPose(pair: TrackedHand[]): ZoomPose {
    if (pair.every((h) => h.palmFacing)) return 'palmsForward'
    const opposite = Math.sign(pair[0].palmSide) !== Math.sign(pair[1].palmSide)
    const withinTol = pair.every((h) => Math.abs(h.palmSide) <= PALMS_FACING_SIDE_TOLERANCE)
    return opposite || withinTol ? 'palmsFacing' : 'none'
  }

  private clearZoom() {
    this.zoomPose = 'none'
    this.zoomPoseSince = 0
    this.zoomSession = 'none'
    this.lastDistance = undefined
    this.lastPalmCenters.clear()
    this.smoothedZoom = 0
  }

  private clearRotation() {
    this.rotationHand = undefined
    this.lastRotationPoint = undefined
    this.smoothedRotation = { x: 0, y: 0 }
  }

  reset() {
    this.trackers.clear()
    this.openSince.clear()
    this.fistSince.clear()
    this.clearZoom()
    this.clearRotation()
  }
}

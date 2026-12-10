// Reused from J-Space src/gesture/handTracking.ts with local-first WASM/model loading,
// camera device selection, adaptive inference throttling, and clean resource teardown.

import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { clampPoint } from './coordinateTransform'
import {
  detectGesture,
  getIndexTip,
  getPalmCenter,
  getPalmSide,
  getPalmSize,
  getPinchPoint,
  getPinchRatio,
  getPointerPoint,
  isPalmFacingCamera,
} from './gestureDetector'
import type { TrackedHand } from './gestureTypes'

const MIN_HAND_CONFIDENCE = 0.55
const REQUIRED_LANDMARKS = 21

const CDN_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

function resolveAssetPath(relative: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${relative.replace(/^\/+/, '')}`
}

export interface CameraDeviceOption {
  deviceId: string
  label: string
}

export async function listCameraDevices(): Promise<CameraDeviceOption[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((d) => d.kind === 'videoinput')
    .map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label || `攝影機 ${idx + 1}`,
    }))
}

export class HandTrackingSession {
  private landmarker?: HandLandmarker
  private stream?: MediaStream
  private video?: HTMLVideoElement
  private running = false
  private rafId = 0
  private lastInferAt = 0
  private minIntervalMs = 24 // ~40 fps default, adapts under heavy load
  private prevPinching = new Map<string, boolean>()

  setPerformanceMode(mode: 'auto' | 'high' | 'eco') {
    this.minIntervalMs = mode === 'eco' ? 50 : mode === 'high' ? 16 : 26
  }

  async start(
    video: HTMLVideoElement,
    onHands: (hands: TrackedHand[], videoSize: { width: number; height: number }, fps: number) => void,
    options?: {
      deviceId?: string
      onStatusMessage?: (msg: string) => void
    },
  ): Promise<{ modelSource: 'local' | 'cdn' }> {
    this.stop()
    this.video = video

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('此瀏覽器不支援攝影機存取（getUserMedia），您仍可直接使用滑鼠或觸控完成所有教學操作。')
    }

    options?.onStatusMessage?.('正在載入手部辨識模型（本機優先）...')
    let modelSource: 'local' | 'cdn' = 'local'
    try {
      const localWasm = resolveAssetPath('mediapipe/wasm')
      const localModel = resolveAssetPath('mediapipe/hand_landmarker.task')
      const vision = await FilesetResolver.forVisionTasks(localWasm)
      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: localModel, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        })
      } catch {
        // Fallback to CPU delegate on local model if WebGL GPU delegate unavailable
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: localModel, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        })
      }
    } catch {
      modelSource = 'cdn'
      options?.onStatusMessage?.('本機模型載入失敗，嘗試從官方 CDN 載入...')
      const vision = await FilesetResolver.forVisionTasks(CDN_WASM_URL)
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: CDN_MODEL_URL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2,
      })
    }

    options?.onStatusMessage?.('正在請求攝影機權限（影像僅於本機處理，不錄製不上傳）...')
    const videoConstraints: MediaTrackConstraints = options?.deviceId
      ? { deviceId: { exact: options.deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
      : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false })
    } catch (err) {
      this.landmarker?.close()
      this.landmarker = undefined
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        throw new Error('攝影機權限遭拒：所有實驗均已自動備援，可直接使用滑鼠或觸控操作。')
      }
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        throw new Error('找不到可用的攝影機裝置，已自動切換為滑鼠／觸控操作模式。')
      }
      throw new Error(`無法啟動攝影機：${err instanceof Error ? err.message : String(err)}`)
    }

    video.srcObject = this.stream
    video.playsInline = true
    video.muted = true
    await video.play()
    this.running = true

    let frameCount = 0
    let fpsClock = performance.now()
    let currentFps = 0

    const tick = () => {
      if (!this.running || !this.landmarker || !this.video) return
      const now = performance.now()
      if (now - this.lastInferAt >= this.minIntervalMs && this.video.readyState >= 2) {
        const inferStart = performance.now()
        this.lastInferAt = now
        try {
          const result = this.landmarker.detectForVideo(this.video, now)
          const handsBySide = new Map<string, TrackedHand>()
          ;(result.landmarks ?? []).forEach((landmarks, index) => {
            const category = result.handednesses?.[index]?.[0]
            const handedness = category?.categoryName ?? `hand-${index}`
            const trackingConfidence = category?.score ?? 1
            if (landmarks.length < REQUIRED_LANDMARKS || trackingConfidence < MIN_HAND_CONFIDENCE) return

            const wasPinching = this.prevPinching.get(handedness) ?? false
            const gesture = detectGesture(landmarks, wasPinching)
            this.prevPinching.set(handedness, gesture === 'pinch')

            const hand: TrackedHand = {
              id: handedness,
              handedness,
              trackingConfidence,
              gesture,
              indexTip: clampPoint(getIndexTip(landmarks)),
              pinchPoint: clampPoint(getPinchPoint(landmarks)),
              pinchRatio: getPinchRatio(landmarks),
              pointer: clampPoint(getPointerPoint(landmarks)),
              landmarks: landmarks.map((pt) => clampPoint({ x: pt.x, y: pt.y })),
              palmCenter: clampPoint(getPalmCenter(landmarks)),
              palmSize: getPalmSize(landmarks),
              palmFacing: isPalmFacingCamera(landmarks),
              palmSide: getPalmSide(landmarks),
            }

            const existing = handsBySide.get(handedness)
            if (!existing || (existing.trackingConfidence ?? 0) < trackingConfidence) {
              handsBySide.set(handedness, hand)
            }
          })

          frameCount += 1
          if (now - fpsClock >= 1000) {
            currentFps = Math.round((frameCount * 1000) / (now - fpsClock))
            frameCount = 0
            fpsClock = now
          }

          // Adaptive throttle if single inference took >35ms on low-spec classroom PC
          const inferCost = performance.now() - inferStart
          if (inferCost > 38 && this.minIntervalMs < 55) {
            this.minIntervalMs = Math.min(55, this.minIntervalMs + 4)
          }

          onHands(
            [...handsBySide.values()],
            { width: this.video.videoWidth || 640, height: this.video.videoHeight || 480 },
            currentFps,
          )
        } catch {
          // Skip transient frame error safely
        }
      }
      this.rafId = requestAnimationFrame(tick)
    }

    this.rafId = requestAnimationFrame(tick)
    return { modelSource }
  }

  stop() {
    this.running = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = undefined
    if (this.video) {
      this.video.pause()
      this.video.srcObject = null
    }
    try {
      this.landmarker?.close()
    } catch {
      // ignore
    }
    this.landmarker = undefined
    this.prevPinching.clear()
  }
}

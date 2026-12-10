import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { GoldHandOverlay, type GoldSuccessPulse } from './GoldHandOverlay'
import { ChargeGestureStateMachine } from './gestureStateMachine'
import { HandTrackingSession, listCameraDevices, type CameraDeviceOption } from './handTracking'
import type { GestureConfig, GestureStatus, HandInteractionState, ScreenPoint, TrackedHand } from './gestureTypes'

export interface DraggableTarget {
  id: string
  getRect: () => DOMRect | null
  onGrabStart?: (handId: string, point: ScreenPoint) => void
  onDragMove?: (handId: string, point: ScreenPoint) => void
  onGrabEnd?: (handId: string, point: ScreenPoint) => void
}

interface GestureContextValue {
  status: GestureStatus
  hands: TrackedHand[]
  cameras: CameraDeviceOption[]
  zoomModeEnabled: boolean
  setZoomModeEnabled: (enabled: boolean) => void
  registerDraggable: (target: DraggableTarget) => () => void
  triggerSuccessPulse: (x: number, y: number) => void
  refreshCameras: () => Promise<void>
  hoveredIds: Set<string>
  grabbedIds: Set<string>
}

const GestureContext = createContext<GestureContextValue | null>(null)

interface GestureProviderProps {
  children: ReactNode
  cameraEnabled: boolean
  selectedCameraId: string
  showCameraPreview: boolean
  showGoldSkeleton: boolean
  sensitivity: number
  activeMargin: number
  performanceMode: 'auto' | 'high' | 'eco'
  onCameraError?: (msg: string) => void
  onCameraDisableRequest?: () => void
}

declare global {
  interface Window {
    __chargeSpaceSim?: {
      injectHands: (hands: TrackedHand[]) => void
      clearSim: () => void
      getStatus: () => GestureStatus
    }
  }
}

export function GestureProvider({
  children,
  cameraEnabled,
  selectedCameraId,
  showCameraPreview,
  showGoldSkeleton,
  sensitivity,
  activeMargin,
  performanceMode,
  onCameraError,
  onCameraDisableRequest,
}: GestureProviderProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const sessionRef = useRef<HandTrackingSession | null>(null)
  const fsmRef = useRef(new ChargeGestureStateMachine())
  const draggablesRef = useRef(new Map<string, DraggableTarget>())
  const grabbedByHandRef = useRef(new Map<string, string>())
  const clickCooldownRef = useRef(new Map<string, number>())

  const [hands, setHands] = useState<TrackedHand[]>([])
  const [cameras, setCameras] = useState<CameraDeviceOption[]>([])
  const [zoomModeEnabled, setZoomModeEnabled] = useState(false)
  const [videoSize, setVideoSize] = useState({ width: 640, height: 480 })
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window === 'undefined' ? 1280 : window.innerWidth,
    height: typeof window === 'undefined' ? 720 : window.innerHeight,
  }))
  const [successPulses, setSuccessPulses] = useState<GoldSuccessPulse[]>([])
  const [status, setStatus] = useState<GestureStatus>({
    enabled: false,
    cameraStatus: 'idle',
    handsDetected: 0,
    activeGesture: 'none',
    zoomModeEnabled: false,
    zoomDelta: 0,
    panDelta: { x: 0, y: 0 },
    rotateDelta: { x: 0, y: 0 },
    handStates: [],
  })

  const config = useMemo<GestureConfig>(
    () => ({ sensitivity, activeMargin, zoomModeEnabled }),
    [sensitivity, activeMargin, zoomModeEnabled],
  )
  const configRef = useRef(config)
  configRef.current = config
  const viewportRef = useRef(viewportSize)
  viewportRef.current = viewportSize
  const videoSizeRef = useRef(videoSize)
  videoSizeRef.current = videoSize

  useEffect(() => {
    const onResize = () => setViewportSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const triggerSuccessPulse = useCallback((x: number, y: number) => {
    const id = Date.now() + Math.random()
    setSuccessPulses((prev) => [...prev.slice(-4), { id, x, y }])
    window.setTimeout(() => {
      setSuccessPulses((prev) => prev.filter((p) => p.id !== id))
    }, 520)
  }, [])

  const refreshCameras = useCallback(async () => {
    try {
      const list = await listCameraDevices()
      setCameras(list)
    } catch {
      // ignore
    }
  }, [])

  const registerDraggable = useCallback((target: DraggableTarget) => {
    draggablesRef.current.set(target.id, target)
    return () => {
      draggablesRef.current.delete(target.id)
    }
  }, [])

  const dispatchGestureInteractions = useCallback(
    (nextStatus: GestureStatus, now: number) => {
      const activeHandIds = new Set(nextStatus.handStates.map((h) => h.handId))

      // Clean up grabbed targets for vanished hands
      for (const [handId, targetId] of [...grabbedByHandRef.current.entries()]) {
        if (!activeHandIds.has(handId)) {
          const target = draggablesRef.current.get(targetId)
          target?.onGrabEnd?.(handId, { x: 0, y: 0 })
          grabbedByHandRef.current.delete(handId)
        }
      }

      for (const hs of nextStatus.handStates) {
        processSingleHand(hs, now)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const processSingleHand = (hs: HandInteractionState, now: number) => {
    const currentGrabbedId = grabbedByHandRef.current.get(hs.handId) ?? null

    // Find hovered draggable target (with generous classroom touch padding of 14px)
    let hoveredTarget: DraggableTarget | null = null
    if (!currentGrabbedId) {
      let bestDist = Infinity
      for (const target of draggablesRef.current.values()) {
        const rect = target.getRect()
        if (!rect || rect.width === 0 || rect.height === 0) continue
        const pad = 16
        if (
          hs.screenCursor.x >= rect.left - pad &&
          hs.screenCursor.x <= rect.right + pad &&
          hs.screenCursor.y >= rect.top - pad &&
          hs.screenCursor.y <= rect.bottom + pad
        ) {
          const cx = rect.left + rect.width / 2
          const cy = rect.top + rect.height / 2
          const d = Math.hypot(hs.screenCursor.x - cx, hs.screenCursor.y - cy)
          if (d < bestDist) {
            bestDist = d
            hoveredTarget = target
          }
        }
      }
      fsmRef.current.setHoveredObject(hs.handId, hoveredTarget?.id ?? null)
    }

    // Pinch start -> grab draggable OR click UI button
    if (hs.justPinched) {
      if (hoveredTarget && fsmRef.current.tryLockObject(hs.handId, hoveredTarget.id)) {
        grabbedByHandRef.current.set(hs.handId, hoveredTarget.id)
        hoveredTarget.onGrabStart?.(hs.handId, hs.screenCursor)
        triggerSuccessPulse(hs.screenCursor.x, hs.screenCursor.y)
        return
      }
      // Otherwise click interactive UI element under golden cursor
      const lastClick = clickCooldownRef.current.get(hs.handId) ?? 0
      if (now - lastClick > 360) {
        const el = document.elementFromPoint(hs.screenCursor.x, hs.screenCursor.y)
        const clickable = el?.closest<HTMLElement>(
          'button:not(:disabled), [data-gesture-clickable="true"], [role="button"]',
        )
        if (clickable) {
          clickable.click()
          clickCooldownRef.current.set(hs.handId, now)
          triggerSuccessPulse(hs.screenCursor.x, hs.screenCursor.y)
        }
      }
      return
    }

    // Sustained pinch -> drag locked object
    if (hs.isPinching && currentGrabbedId) {
      const target = draggablesRef.current.get(currentGrabbedId)
      target?.onDragMove?.(hs.handId, hs.screenCursor)
      return
    }

    // Pinch release -> drop locked object
    if ((hs.justReleased || !hs.isPinching) && currentGrabbedId) {
      const target = draggablesRef.current.get(currentGrabbedId)
      target?.onGrabEnd?.(hs.handId, hs.screenCursor)
      grabbedByHandRef.current.delete(hs.handId)
      fsmRef.current.releaseObject(hs.handId)
    }
  }

  // Camera lifecycle (non-blocking async start, guaranteed cleanup on stop)
  useEffect(() => {
    if (!cameraEnabled) {
      sessionRef.current?.stop()
      sessionRef.current = null
      fsmRef.current.reset()
      grabbedByHandRef.current.clear()
      setHands([])
      setStatus((prev) => ({
        ...prev,
        enabled: false,
        cameraStatus: 'idle',
        handsDetected: 0,
        activeGesture: 'none',
        handStates: [],
        message: undefined,
      }))
      return
    }

    let cancelled = false
    const video = videoRef.current
    if (!video) return

    const session = new HandTrackingSession()
    session.setPerformanceMode(performanceMode)
    sessionRef.current = session

    setStatus((prev) => ({
      ...prev,
      enabled: true,
      cameraStatus: 'requesting',
      message: '正在初始化金色手勢辨識（本機運算、不錄影）...',
    }))

    session
      .start(
        video,
        (detectedHands, vSize, fps) => {
          if (cancelled) return
          setHands(detectedHands)
          setVideoSize(vSize)
          const now = performance.now()
          const next = fsmRef.current.update(
            detectedHands,
            now,
            true,
            'ready',
            vSize,
            viewportRef.current,
            configRef.current,
          )
          next.fps = fps
          dispatchGestureInteractions(next, now)
          setStatus(next)
        },
        {
          deviceId: selectedCameraId || undefined,
          onStatusMessage: (msg) => {
            if (!cancelled) {
              setStatus((prev) => ({ ...prev, message: msg }))
            }
          },
        },
      )
      .then(({ modelSource }) => {
        if (cancelled) {
          session.stop()
          return
        }
        void refreshCameras()
        setStatus((prev) => ({
          ...prev,
          enabled: true,
          cameraStatus: 'ready',
          modelSource,
          message: modelSource === 'local' ? '金色手勢已就緒（本機模型）' : '金色手勢已就緒（雲端備援模型）',
        }))
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : '攝影機初始化失敗，請使用滑鼠或觸控操作。'
        onCameraError?.(msg)
        setStatus((prev) => ({
          ...prev,
          enabled: false,
          cameraStatus: 'error',
          handsDetected: 0,
          handStates: [],
          message: msg,
        }))
      })

    return () => {
      cancelled = true
      session.stop()
      sessionRef.current = null
    }
  }, [cameraEnabled, selectedCameraId, performanceMode, refreshCameras, dispatchGestureInteractions, onCameraError])

  // Simulated-gesture test hook (used ONLY by automated simulated tests, clearly separated from live webcam)
  useEffect(() => {
    window.__chargeSpaceSim = {
      injectHands: (simHands: TrackedHand[]) => {
        setHands(simHands)
        const now = performance.now()
        const next = fsmRef.current.update(
          simHands,
          now,
          true,
          'ready',
          videoSizeRef.current,
          viewportRef.current,
          configRef.current,
        )
        next.message = '模擬手勢資料測試中'
        dispatchGestureInteractions(next, now)
        setStatus(next)
      },
      clearSim: () => {
        fsmRef.current.reset()
        grabbedByHandRef.current.clear()
        setHands([])
        setStatus((prev) => ({
          ...prev,
          enabled: false,
          cameraStatus: 'idle',
          handsDetected: 0,
          activeGesture: 'none',
          handStates: [],
        }))
      },
      getStatus: () => status,
    }
    return () => {
      delete window.__chargeSpaceSim
    }
  }, [dispatchGestureInteractions, status])

  const hoveredIds = useMemo(
    () => new Set(status.handStates.map((h) => h.hoveredObjectId).filter(Boolean) as string[]),
    [status.handStates],
  )

  const grabbedIds = useMemo(
    () => new Set(status.handStates.map((h) => h.grabbedObjectId).filter(Boolean) as string[]),
    [status.handStates],
  )

  const grabbedRects = useMemo(() => {
    const list: Array<{ id: string; rect: DOMRect }> = []
    for (const id of grabbedIds) {
      const rect = draggablesRef.current.get(id)?.getRect()
      if (rect) list.push({ id, rect })
    }
    return list
  }, [grabbedIds, status.handStates])

  const value = useMemo<GestureContextValue>(
    () => ({
      status,
      hands,
      cameras,
      zoomModeEnabled,
      setZoomModeEnabled,
      registerDraggable,
      triggerSuccessPulse,
      refreshCameras,
      hoveredIds,
      grabbedIds,
    }),
    [status, hands, cameras, zoomModeEnabled, registerDraggable, triggerSuccessPulse, refreshCameras, hoveredIds, grabbedIds],
  )

  return (
    <GestureContext.Provider value={value}>
      {children}

      {/* Hidden or docked mirrored camera preview (local processing only) */}
      <div
        className={`camera-preview-dock ${cameraEnabled && showCameraPreview && status.cameraStatus === 'ready' ? 'visible' : 'hidden-sensor'}`}
        aria-label="本機攝影機手勢預覽"
      >
        <video ref={videoRef} playsInline muted className="camera-preview-video" />
        {cameraEnabled && showCameraPreview && status.cameraStatus === 'ready' && (
          <div className="camera-preview-meta">
            <span>本機運算・{status.handsDetected} 隻手</span>
            {status.fps ? <span>{status.fps} FPS</span> : null}
            {onCameraDisableRequest && (
              <button
                type="button"
                className="camera-close-mini"
                onClick={onCameraDisableRequest}
                title="關閉攝影機"
              >
                ×
              </button>
            )}
          </div>
        )}
      </div>

      <GoldHandOverlay
        hands={hands}
        status={status}
        videoSize={videoSize}
        viewportSize={viewportSize}
        config={config}
        showSkeleton={showGoldSkeleton}
        successPulses={successPulses}
        grabbedRects={grabbedRects}
      />
    </GestureContext.Provider>
  )
}

export function useGesture() {
  const ctx = useContext(GestureContext)
  if (!ctx) throw new Error('useGesture must be used inside GestureProvider')
  return ctx
}

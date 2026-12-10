import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { normalizedToCoverViewport } from './coordinateTransform'
import type { GestureConfig, GestureStatus, ScreenPoint, TrackedHand } from './gestureTypes'

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
]

const distance2d = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y)

const createStarPoints = (center: ScreenPoint, outerRadius: number, innerRadius: number) =>
  Array.from({ length: 16 }, (_, index) => {
    const angle = -Math.PI / 2 + (index / 16) * Math.PI * 2
    const radius = index % 2 === 0 ? outerRadius : innerRadius
    return `${center.x + Math.cos(angle) * radius},${center.y + Math.sin(angle) * radius}`
  }).join(' ')

export interface GoldSuccessPulse {
  id: number
  x: number
  y: number
}

interface GoldHandOverlayProps {
  hands: TrackedHand[]
  status: GestureStatus
  videoSize: { width: number; height: number }
  viewportSize: { width: number; height: number }
  config: GestureConfig
  showSkeleton: boolean
  successPulses: GoldSuccessPulse[]
  grabbedRects: Array<{ id: string; rect: DOMRect }>
}

export function GoldHandOverlay({
  hands,
  status,
  videoSize,
  viewportSize,
  config,
  showSkeleton,
  successPulses,
  grabbedRects,
}: GoldHandOverlayProps) {
  const trailsRef = useRef(new Map<string, ScreenPoint[]>())
  const [, setTick] = useState(0)

  const active = status.enabled && status.cameraStatus === 'ready'

  useEffect(() => {
    if (!active) {
      trailsRef.current.clear()
      return
    }
    const activeIds = new Set(status.handStates.map((h) => h.handId))
    for (const id of trailsRef.current.keys()) {
      if (!activeIds.has(id)) trailsRef.current.delete(id)
    }
    for (const hs of status.handStates) {
      const trail = trailsRef.current.get(hs.handId) ?? []
      const latest = trail[0]
      if (!latest || distance2d(latest, hs.screenCursor) > 2.2) {
        trail.unshift({ ...hs.screenCursor })
      } else {
        trail[0] = { ...hs.screenCursor }
        if (trail.length > 1) trail.pop()
      }
      trail.length = Math.min(trail.length, hs.isPinching ? 14 : 9)
      trailsRef.current.set(hs.handId, trail)
    }
    setTick((t) => (t + 1) % 10000)
  }, [active, status.handStates])

  if (!active && successPulses.length === 0) return null

  return createPortal(
    <svg
      className="gold-hand-overlay"
      viewBox={`0 0 ${Math.max(1, viewportSize.width)} ${Math.max(1, viewportSize.height)}`}
      aria-hidden="true"
    >
      <defs>
        <filter id="gold-glow-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="gold-pinch-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff7d6" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#ffd466" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Gold highlight outline on grabbed objects */}
      {grabbedRects.map(({ id, rect }) => (
        <rect
          key={`grab-frame-${id}`}
          className="gold-grab-frame"
          x={rect.left - 5}
          y={rect.top - 5}
          width={rect.width + 10}
          height={rect.height + 10}
          rx="14"
        />
      ))}

      {/* Gold Hand Skeleton (J-Space inspired champagne & bright gold — NEVER green) */}
      {showSkeleton &&
        hands.map((hand) => {
          const hs = status.handStates.find((s) => s.handId === hand.id)
          const isPinching = hs?.isPinching ?? false
          const isGrabbing = Boolean(hs?.grabbedObjectId)
          const points = hand.landmarks.map((pt) =>
            normalizedToCoverViewport(pt, videoSize, viewportSize, true, config.activeMargin, config.sensitivity),
          )
          return (
            <g
              key={`skeleton-${hand.id}`}
              className={`gold-hand-skeleton ${isPinching ? 'is-pinching' : ''} ${isGrabbing ? 'is-grabbing' : ''}`}
            >
              {HAND_CONNECTIONS.map(([from, to]) =>
                points[from] && points[to] ? (
                  <line
                    key={`${from}-${to}`}
                    x1={points[from].x}
                    y1={points[from].y}
                    x2={points[to].x}
                    y2={points[to].y}
                  />
                ) : null,
              )}
              {points.map((pt, idx) => {
                const isKeyTip = idx === 4 || idx === 8
                return (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={isKeyTip ? (isPinching ? 5.6 : 4.4) : isPinching ? 3.5 : 2.7}
                    className={isKeyTip ? 'gold-joint-tip' : 'gold-joint'}
                  />
                )
              })}
            </g>
          )
        })}

      {/* Gold Cursors, Pinch Rings & Drag Trails */}
      {status.handStates.map((hs) => {
        const trail = trailsRef.current.get(hs.handId) ?? []
        const pt = hs.screenCursor
        const pinchRingRadius = 28 - hs.pinchProgress * 12
        return (
          <g
            key={`cursor-${hs.handId}`}
            className={`gold-star-cursor ${hs.isPinching ? 'is-pinching' : ''} ${hs.isLostGrace ? 'is-grace' : ''}`}
          >
            {/* Drag / movement golden trail */}
            {trail.length > 1 && (
              <polyline
                className="gold-cursor-trail-line"
                points={trail.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            )}
            {trail.slice(1).map((tp, idx) => (
              <circle
                key={idx}
                className="gold-cursor-trail-dot"
                cx={tp.x}
                cy={tp.y}
                r={Math.max(1.4, (hs.isPinching ? 6.4 : 4.8) - idx * 0.45)}
                opacity={Math.max(0, 0.52 - idx * 0.045)}
              />
            ))}

            {/* Pinch aura halo */}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hs.isPinching ? 30 : 22}
              fill="url(#gold-pinch-halo)"
              opacity={hs.isPinching ? 0.85 : 0.4}
            />
            <circle
              className="gold-pinch-ring"
              cx={pt.x}
              cy={pt.y}
              r={pinchRingRadius}
              strokeDasharray={hs.isPinching ? undefined : '5 4'}
            />

            {/* J-Space golden star cursor core */}
            <polygon
              className="gold-star-flare"
              points={createStarPoints(pt, hs.isPinching ? 18 : 22, hs.isPinching ? 4.5 : 3)}
            />
            <polygon
              className="gold-star-core"
              points={createStarPoints(pt, hs.isPinching ? 12 : 14, hs.isPinching ? 5.2 : 4.8)}
            />
            <circle className="gold-star-center" cx={pt.x} cy={pt.y} r={hs.isPinching ? 5.2 : 3.8} />

            {/* Subtle hand label (L/R) */}
            <text
              x={pt.x + 20}
              y={pt.y - 16}
              className="gold-hand-badge"
            >
              {hs.handedness === 'Left' ? '左手' : hs.handedness === 'Right' ? '右手' : '手勢'}
              {hs.grabbedObjectId ? '・抓取中' : hs.isPinching ? '・捏合' : ''}
            </text>
          </g>
        )
      })}

      {/* Gold operation success ripple feedback */}
      {successPulses.map((pulse) => (
        <g key={pulse.id} className="gold-success-pulse">
          <circle cx={pulse.x} cy={pulse.y} r="14" />
          <circle cx={pulse.x} cy={pulse.y} r="28" />
        </g>
      ))}
    </svg>,
    document.body,
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye, EyeOff, Layers, Pause, Play, Rewind, RotateCcw } from 'lucide-react'
import { FRICTION_PAIRS, computeFrictionState, formatSignedCharge } from '../data/scienceModels'
import { areRectsTouching, isDoubleTap } from '../components/atomInteractionMath'
import { useGesture } from '../gesture/GestureContext'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit06Props {
  settings: TeacherSettings
  resetSignal: number
}

export function Unit06FrictionLab({ settings, resetSignal }: Unit06Props) {
  const [isVertical, setIsVertical] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 720px)').matches : false,
  )
  const [pairIndex, setPairIndex] = useState(0)
  const [viewStyle, setViewStyle] = useState<'both' | 'realistic' | 'charge'>('both')
  const [leftPos, setLeftPos] = useState(() => (isVertical ? { x: 50, y: 30 } : { x: 24, y: 50 })) // percent of stage
  const [rightPos, setRightPos] = useState(() => (isVertical ? { x: 50, y: 72 } : { x: 76, y: 50 }))
  const [isTouching, setIsTouching] = useState(false)
  const [transferred, setTransferred] = useState(0)
  const [rubEnergy, setRubEnergy] = useState(0)
  const [autoDemo, setAutoDemo] = useState(false)
  const [slowMo, setSlowMo] = useState(false)
  const [localPaused, setLocalPaused] = useState(false)
  const [revealCharges, setRevealCharges] = useState(!settings.predictionMode)
  const [resetToast, setResetToast] = useState(false)
  const [flyingElectrons, setFlyingElectrons] = useState<Array<{ id: number; dir: 'left-to-right' | 'right-to-left' }>>([])

  const stageRef = useRef<HTMLDivElement | null>(null)
  const leftElRef = useRef<HTMLDivElement | null>(null)
  const rightElRef = useRef<HTMLDivElement | null>(null)
  const lastRubPosRef = useRef<{ x: number; y: number } | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const stageDownRef = useRef<{ x: number; y: number } | null>(null)
  const leftPosRef = useRef(leftPos)
  leftPosRef.current = leftPos
  const rightPosRef = useRef(rightPos)
  rightPosRef.current = rightPos

  const { registerDraggable, hoveredIds, grabbedIds, triggerSuccessPulse } = useGesture()
  const pair = FRICTION_PAIRS[pairIndex] ?? FRICTION_PAIRS[0]
  const chargeState = useMemo(() => computeFrictionState(pair, transferred), [pair, transferred])

  const resetExperiment = useCallback((showToast = false) => {
    setLeftPos(isVertical ? { x: 50, y: 30 } : { x: 24, y: 50 })
    setRightPos(isVertical ? { x: 50, y: 72 } : { x: 76, y: 50 })
    setIsTouching(false)
    setTransferred(0)
    setRubEnergy(0)
    setAutoDemo(false)
    setLocalPaused(false)
    setFlyingElectrons([])
    lastRubPosRef.current = null
    setRevealCharges(!settings.predictionMode)
    if (showToast) {
      setResetToast(true)
      window.setTimeout(() => setResetToast(false), 900)
    }
  }, [settings.predictionMode, isVertical])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 720px)')
    const onChange = () => setIsVertical(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    resetExperiment(false)
  }, [resetSignal, pairIndex, isVertical, resetExperiment])

  const triggerTransferStep = useCallback(() => {
    setTransferred((cur) => {
      if (cur >= pair.maxTransferElectrons) return cur
      const id = Date.now() + Math.random()
      setFlyingElectrons((prev) => [...prev.slice(-5), { id, dir: pair.electronFlow }])
      window.setTimeout(() => {
        setFlyingElectrons((prev) => prev.filter((f) => f.id !== id))
      }, slowMo ? 1200 : 520)
      return cur + 1
    })
  }, [pair.maxTransferElectrons, pair.electronFlow, slowMo])

  // Check TRUE edge-to-edge DOM bounding box contact before transferring electrons!
  const handlePositionChange = useCallback(
    (side: 'left' | 'right', nextX: number, nextY: number) => {
      const clampedX = Math.max(12, Math.min(88, nextX))
      const clampedY = Math.max(22, Math.min(78, nextY))
      if (side === 'left') setLeftPos({ x: clampedX, y: clampedY })
      else setRightPos({ x: clampedX, y: clampedY })

      const stageRect = stageRef.current?.getBoundingClientRect()
      const leftRect = leftElRef.current?.getBoundingClientRect()
      const rightRect = rightElRef.current?.getBoundingClientRect()
      if (!stageRect || !leftRect || !rightRect) return

      // Predict exact edge rects at the new position (since state updates on next frame)
      const nextLeftCenterX = stageRect.left + ((side === 'left' ? clampedX : leftPosRef.current.x) / 100) * stageRect.width
      const nextLeftCenterY = stageRect.top + ((side === 'left' ? clampedY : leftPosRef.current.y) / 100) * stageRect.height
      const nextRightCenterX = stageRect.left + ((side === 'right' ? clampedX : rightPosRef.current.x) / 100) * stageRect.width
      const nextRightCenterY = stageRect.top + ((side === 'right' ? clampedY : rightPosRef.current.y) / 100) * stageRect.height

      const predLeft = {
        left: nextLeftCenterX - leftRect.width / 2,
        right: nextLeftCenterX + leftRect.width / 2,
        top: nextLeftCenterY - leftRect.height / 2,
        bottom: nextLeftCenterY + leftRect.height / 2,
      }
      const predRight = {
        left: nextRightCenterX - rightRect.width / 2,
        right: nextRightCenterX + rightRect.width / 2,
        top: nextRightCenterY - rightRect.height / 2,
        bottom: nextRightCenterY + rightRect.height / 2,
      }

      const touching = areRectsTouching(predLeft, predRight, 2)
      setIsTouching(touching)

      if (touching) {
        const prev = lastRubPosRef.current
        if (prev) {
          const deltaPx = Math.hypot(
            ((clampedX - prev.x) / 100) * stageRect.width,
            ((clampedY - prev.y) / 100) * stageRect.height,
          )
          setRubEnergy((energy) => {
            const nextEnergy = energy + deltaPx
            if (nextEnergy >= 72) {
              triggerTransferStep()
              return 0
            }
            return nextEnergy
          })
        }
        lastRubPosRef.current = { x: clampedX, y: clampedY }
      } else {
        lastRubPosRef.current = null
      }
    },
    [triggerTransferStep],
  )

  // Register BOTH objects for independent dual-hand gold gesture control!
  useEffect(() => {
    const mapToPercent = (pt: { x: number; y: number }) => {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0) return null
      return {
        x: ((pt.x - rect.left) / rect.width) * 100,
        y: ((pt.y - rect.top) / rect.height) * 100,
      }
    }

    const uLeft = registerDraggable({
      id: 'friction-left-obj',
      getRect: () => leftElRef.current?.getBoundingClientRect() ?? null,
      onDragMove: (_handId, pt) => {
        const pct = mapToPercent(pt)
        if (pct) handlePositionChange('left', pct.x, pct.y)
      },
    })
    const uRight = registerDraggable({
      id: 'friction-right-obj',
      getRect: () => rightElRef.current?.getBoundingClientRect() ?? null,
      onDragMove: (_handId, pt) => {
        const pct = mapToPercent(pt)
        if (pct) handlePositionChange('right', pct.x, pct.y)
      },
    })
    return () => {
      uLeft()
      uRight()
    }
  }, [registerDraggable, handlePositionChange])

  // Auto-demo reciprocating rubbing animation
  useEffect(() => {
    if (!autoDemo || localPaused || settings.isPaused) return
    let rafId = 0
    let phase = 0
    let lastTransferPhase = 0
    let lastTime = performance.now()
    const speedFactor = (slowMo ? 0.35 : 1) * Math.max(0.25, settings.animationSpeed)

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) * 0.001)
      lastTime = now
      phase += dt * 4.2 * speedFactor

      if (phase < 1.2) {
        // Approach
        const t = phase / 1.2
        setIsTouching(false)
        if (isVertical) {
          setLeftPos({ x: 50, y: 30 + t * 13 })
          setRightPos({ x: 50, y: 72 - t * 13 })
        } else {
          setLeftPos({ x: 24 + t * 18, y: 50 })
          setRightPos({ x: 76 - t * 18, y: 50 })
        }
      } else if (phase < 7.8) {
        // Reciprocating rub (edges touching!)
        setIsTouching(true)
        const osc = Math.sin((phase - 1.2) * 3.8) * 11
        if (isVertical) {
          setLeftPos({ x: 50 + osc, y: 43 })
          setRightPos({ x: 50 - osc, y: 59 })
        } else {
          setLeftPos({ x: 43, y: 50 + osc })
          setRightPos({ x: 57, y: 50 - osc })
        }
        if (phase - lastTransferPhase > 1.15) {
          lastTransferPhase = phase
          triggerTransferStep()
        }
      } else if (phase < 9.2) {
        // Separate to show final charges
        setIsTouching(false)
        const t = (phase - 7.8) / 1.4
        if (isVertical) {
          setLeftPos({ x: 50, y: 43 - t * 13 })
          setRightPos({ x: 50, y: 59 + t * 13 })
        } else {
          setLeftPos({ x: 43 - t * 19, y: 50 })
          setRightPos({ x: 57 + t * 19, y: 50 })
        }
      } else {
        setIsTouching(false)
        setAutoDemo(false)
        return
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [autoDemo, localPaused, settings.isPaused, settings.animationSpeed, slowMo, isVertical, triggerTransferStep])

  const startMouseDrag = (side: 'left' | 'right', ev: React.PointerEvent) => {
    ev.preventDefault()
    setAutoDemo(false)
    const onMove = (e: PointerEvent) => {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return
      handlePositionChange(side, ((e.clientX - rect.left) / rect.width) * 100, ((e.clientY - rect.top) / rect.height) * 100)
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const stagePhaseLabel =
    isTouching
      ? '邊緣接觸摩擦中（電子轉移中！）'
      : transferred === 0
        ? '尚未接觸：將兩物體邊緣靠在一起往復摩擦（連點兩下可重設）'
        : '摩擦後（帶等量異性電・連點兩下可重設）'

  const handleStagePointerDown = (ev: React.PointerEvent) => {
    if (ev.pointerType === 'touch') {
      stageDownRef.current = { x: ev.clientX, y: ev.clientY }
    }
  }

  const handleStagePointerUp = (ev: React.PointerEvent) => {
    if (ev.pointerType !== 'touch' || !stageDownRef.current) return
    const moved = Math.hypot(ev.clientX - stageDownRef.current.x, ev.clientY - stageDownRef.current.y)
    stageDownRef.current = null
    if (moved < 12) {
      const now = performance.now()
      if (isDoubleTap(lastTapRef.current, now, ev.clientX, ev.clientY)) {
        lastTapRef.current = null
        resetExperiment(true)
        return
      }
      lastTapRef.current = { time: now, x: ev.clientX, y: ev.clientY }
    }
  }

  const handleStageDoubleClick = (ev: React.MouseEvent) => {
    if (ev.button === 0) {
      resetExperiment(true)
    }
  }

  const renderChargesInside = (protons: number, electrons: number) => {
    if (viewStyle === 'realistic') return null
    return (
      <div className="embedded-charge-grid" aria-label={`質子 ${protons} 個，電子 ${electrons} 個`}>
        {Array.from({ length: protons }).map((_, i) => (
          <span key={`p-${i}`} className="micro-charge proton">
            +
          </span>
        ))}
        {Array.from({ length: electrons }).map((_, i) => (
          <span key={`e-${i}`} className="micro-charge electron">
            −
          </span>
        ))}
      </div>
    )
  }

  return (
    <div className="unit-layout unit-friction">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>06 摩擦起電實驗室</h2>
          <p>雙手（或滑鼠／觸控）拖曳兩物體接觸並往復摩擦，觀察電子轉移方向與總電荷守恆。</p>
        </div>

        <div className="control-strip">
          {FRICTION_PAIRS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`pill-btn ${idx === pairIndex ? 'is-active' : ''}`}
              onClick={() => setPairIndex(idx)}
              data-gesture-clickable="true"
            >
              {item.titleZh}
            </button>
          ))}
        </div>
      </div>

      {/* Simulation Controls Bar */}
      <div className="preset-strip glass-card">
        <button
          type="button"
          className="pill-btn is-gold-active"
          onClick={() => {
            resetExperiment()
            window.setTimeout(() => setAutoDemo(true), 40)
          }}
          data-gesture-clickable="true"
        >
          <Play size={14} />
          自動示範與重播
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => setLocalPaused((v) => !v)}
          disabled={!autoDemo}
          data-gesture-clickable="true"
        >
          {localPaused ? <Play size={14} /> : <Pause size={14} />}
          {localPaused ? '繼續' : '暫停'}
        </button>
        <button
          type="button"
          className={`pill-btn ${slowMo ? 'is-active' : ''}`}
          onClick={() => setSlowMo((v) => !v)}
          data-gesture-clickable="true"
        >
          <Rewind size={14} />
          慢動作：{slowMo ? '0.35× 開' : '1×'}
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() =>
            setViewStyle((v) => (v === 'both' ? 'realistic' : v === 'realistic' ? 'charge' : 'both'))
          }
          data-gesture-clickable="true"
        >
          <Layers size={14} />
          顯示：{viewStyle === 'both' ? '外觀＋內部電荷' : viewStyle === 'realistic' ? '真實外觀' : '純電荷模型'}
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => {
            triggerTransferStep()
            const rect = stageRef.current?.getBoundingClientRect()
            if (rect) triggerSuccessPulse(rect.left + rect.width / 2, rect.top + rect.height / 2)
          }}
          disabled={transferred >= pair.maxTransferElectrons}
          data-gesture-clickable="true"
        >
          單步摩擦（轉移 1 電子）
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => setRevealCharges((v) => !v)}
          data-gesture-clickable="true"
        >
          {revealCharges ? <EyeOff size={14} /> : <Eye size={14} />}
          {revealCharges ? '隱藏帶電結果' : '揭曉帶電結果'}
        </button>
        <button type="button" className="pill-btn" onClick={() => resetExperiment(true)} data-gesture-clickable="true">
          <RotateCcw size={14} />
          重設
        </button>
      </div>

      {/* Interactive Rubbing Arena */}
      <section
        ref={stageRef}
        className={`glass-card friction-stage ${isVertical ? 'is-vertical' : ''} ${isTouching ? 'is-contact' : ''}`}
        aria-label="摩擦起電互動實驗區"
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        onDoubleClick={handleStageDoubleClick}
      >
        <div className="stage-phase-pill">{stagePhaseLabel}</div>
        {resetToast && <div className="atom-reset-toast">已重設實驗</div>}

        {/* Left Draggable Object */}
        <div
          ref={leftElRef}
          className={`friction-object kind-${pair.leftObject.kind} view-${viewStyle} ${hoveredIds.has('friction-left-obj') ? 'gesture-hover' : ''} ${grabbedIds.has('friction-left-obj') ? 'gesture-grabbed' : ''}`}
          style={{
            left: `${leftPos.x}%`,
            top: `${leftPos.y}%`,
            ['--obj-color' as string]: pair.leftObject.color,
            ['--obj-accent' as string]: pair.leftObject.accent,
          }}
          onPointerDown={(e) => startMouseDrag('left', e)}
          role="slider"
          aria-label={`拖曳${pair.leftObject.nameZh}`}
          aria-valuenow={Math.round(leftPos.x)}
          tabIndex={0}
        >
          <div className="friction-obj-label">
            <strong>{pair.leftObject.nameZh}</strong>
            {revealCharges && (
              <span className={`charge-chip ${chargeState.leftNetCharge > 0 ? 'positive' : chargeState.leftNetCharge < 0 ? 'negative' : 'neutral'}`}>
                {formatSignedCharge(chargeState.leftNetCharge)}
              </span>
            )}
          </div>
          {renderChargesInside(chargeState.leftProtons, chargeState.leftElectrons)}
        </div>

        {/* Right Draggable Object */}
        <div
          ref={rightElRef}
          className={`friction-object kind-${pair.rightObject.kind} view-${viewStyle} ${hoveredIds.has('friction-right-obj') ? 'gesture-hover' : ''} ${grabbedIds.has('friction-right-obj') ? 'gesture-grabbed' : ''}`}
          style={{
            left: `${rightPos.x}%`,
            top: `${rightPos.y}%`,
            ['--obj-color' as string]: pair.rightObject.color,
            ['--obj-accent' as string]: pair.rightObject.accent,
          }}
          onPointerDown={(e) => startMouseDrag('right', e)}
          role="slider"
          aria-label={`拖曳${pair.rightObject.nameZh}`}
          aria-valuenow={Math.round(rightPos.x)}
          tabIndex={0}
        >
          <div className="friction-obj-label">
            <strong>{pair.rightObject.nameZh}</strong>
            {revealCharges && (
              <span className={`charge-chip ${chargeState.rightNetCharge > 0 ? 'positive' : chargeState.rightNetCharge < 0 ? 'negative' : 'neutral'}`}>
                {formatSignedCharge(chargeState.rightNetCharge)}
              </span>
            )}
          </div>
          {renderChargesInside(chargeState.rightProtons, chargeState.rightElectrons)}
        </div>

        {/* Direction indicator & flying electron transfer FX */}
        {transferred > 0 && revealCharges && (
          <div className="transfer-direction-banner">
            電子轉移方向：
            {pair.electronFlow === 'left-to-right'
              ? `${pair.leftObject.nameZh} ──( e⁻ × ${transferred} )──▶ ${pair.rightObject.nameZh}`
              : `${pair.leftObject.nameZh} ◀──( e⁻ × ${transferred} )── ${pair.rightObject.nameZh}`}
          </div>
        )}

        {flyingElectrons.map((fe) => (
          <div
            key={fe.id}
            className={`flying-electron-dot ${fe.dir} ${slowMo ? 'is-slow' : ''}`}
            aria-hidden="true"
          >
            e⁻
          </div>
        ))}

        {/* Rub progress indicator */}
        <div className="rub-progress-bar">
          <span>已轉移電子：{transferred} / {pair.maxTransferElectrons}</span>
          <div className="rub-track">
            <div
              className="rub-fill"
              style={{ width: `${Math.min(100, (transferred / pair.maxTransferElectrons) * 100 + rubEnergy * 0.6)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Charge Conservation Data Panel */}
      <div className="conservation-grid">
        <div className="glass-card cons-card">
          <h4>{pair.leftObject.nameZh}</h4>
          <div className="cons-nums">
            <span className="proton">質子 +：{chargeState.leftProtons}（固定）</span>
            <span className="electron">電子 −：{revealCharges ? chargeState.leftElectrons : '?'}</span>
            <strong>淨電荷：{revealCharges ? formatSignedCharge(chargeState.leftNetCharge) : '（預測中）'}</strong>
          </div>
        </div>

        <div className="glass-card cons-card cons-total">
          <h4>電荷守恆驗證（兩物體合計）</h4>
          <div className="cons-nums">
            <span>合計電子總數：{chargeState.totalElectrons}（始終為 16，無憑空產生或消失）</span>
            <strong className="neutral">
              兩物體合計淨電荷：
              {revealCharges
                ? `(${formatSignedCharge(chargeState.leftNetCharge)}) + (${formatSignedCharge(chargeState.rightNetCharge)}) = ${chargeState.totalNetCharge}`
                : '0（電中性總守恆）'}
            </strong>
          </div>
        </div>

        <div className="glass-card cons-card">
          <h4>{pair.rightObject.nameZh}</h4>
          <div className="cons-nums">
            <span className="proton">質子 +：{chargeState.rightProtons}（固定）</span>
            <span className="electron">電子 −：{revealCharges ? chargeState.rightElectrons : '?'}</span>
            <strong>淨電荷：{revealCharges ? formatSignedCharge(chargeState.rightNetCharge) : '（預測中）'}</strong>
          </div>
        </div>
      </div>

      <div className="callout-box callout-concept">
        <strong>科學說明：</strong>
        {pair.summaryZh} {pair.disclaimerZh}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bolt, CheckCircle2, Hand, RotateCcw, Zap } from 'lucide-react'
import { computeInductionState, formatSignedCharge } from '../data/scienceModels'
import { isDoubleTap } from '../components/atomInteractionMath'
import { useGesture } from '../gesture/GestureContext'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit08Props {
  settings: TeacherSettings
  resetSignal: number
}

type SubLabMode = 'induction' | 'grounding' | 'contact' | 'electroscope'

interface FlowingElectron {
  id: number
  kind: 'ground-out' | 'ground-in' | 'contact-into-sphere' | 'contact-out-of-sphere' | 'es-down' | 'es-up'
  delayMs: number
  offsetY: number
}

export function Unit08InductionLab({ settings, resetSignal }: Unit08Props) {
  const [isVertical, setIsVertical] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 820px)').matches : false,
  )
  const [subMode, setSubMode] = useState<SubLabMode>('induction')
  const [rodSign, setRodSign] = useState<-1 | 1>(-1)
  /** Normalized approach progress 0 (far) -> 1 (closest / touching) — resolution-independent! */
  const [approach, setApproach] = useState(0.15)
  const [grounded, setGrounded] = useState(false)
  const [retainedCharge, setRetainedCharge] = useState(0)
  const [hasTouched, setHasTouched] = useState(false)
  const [contactFlash, setContactFlash] = useState(false)
  const [resetToast, setResetToast] = useState(false)
  const [flowingElectrons, setFlowingElectrons] = useState<FlowingElectron[]>([])
  const [esFlowDir, setEsFlowDir] = useState<'down' | 'up' | null>(null)

  // Measured geometry bounds for pixel-accurate rod placement across desktop (X-axis) and mobile portrait (Y-axis)!
  const [rodBoundsPct, setRodBoundsPct] = useState({ minPct: 16, maxPct: 60 })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const rodElRef = useRef<HTMLDivElement | null>(null)
  const targetElRef = useRef<HTMLDivElement | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const stageDownRef = useRef<{ x: number; y: number } | null>(null)
  const prevRetainedRef = useRef(0)
  const prevEsLeafChargeRef = useRef(0)
  const stepTimersRef = useRef<number[]>([])

  const { registerDraggable, hoveredIds, grabbedIds } = useGesture()

  const clearStepTimers = useCallback(() => {
    stepTimersRef.current.forEach((id) => window.clearTimeout(id))
    stepTimersRef.current = []
  }, [])

  const spawnFlowStream = useCallback((kind: FlowingElectron['kind'], count: number) => {
    const batch: FlowingElectron[] = Array.from({ length: Math.max(1, Math.min(5, count)) }, (_, idx) => ({
      id: Date.now() + Math.random() + idx,
      kind,
      delayMs: idx * 115,
      offsetY: (idx - (count - 1) / 2) * 14,
    }))
    setFlowingElectrons((prev) => [...prev.slice(-8), ...batch])
    const cleanup = window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id))
      setFlowingElectrons((prev) => prev.filter((item) => !ids.has(item.id)))
    }, 1100 + count * 120)
    stepTimersRef.current.push(cleanup)
  }, [])

  const resetAll = useCallback(
    (showToast = false) => {
      clearStepTimers()
      setApproach(0.15)
      setGrounded(false)
      setRetainedCharge(0)
      prevRetainedRef.current = 0
      prevEsLeafChargeRef.current = 0
      setEsFlowDir(null)
      setHasTouched(false)
      setContactFlash(false)
      setFlowingElectrons([])
      if (showToast) {
        setResetToast(true)
        window.setTimeout(() => setResetToast(false), 900)
      }
    },
    [clearStepTimers],
  )

  useEffect(() => {
    resetAll(false)
  }, [resetSignal, subMode, resetAll])

  useEffect(() => () => clearStepTimers(), [clearStepTimers])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 820px)')
    const onChange = () => setIsVertical(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Measure real stage, rod, and target (sphere or electroscope) rects so contact physically touches on EVERY screen!
  const measureRodBounds = useCallback(() => {
    const stageRect = stageRef.current?.getBoundingClientRect()
    const rodRect = rodElRef.current?.getBoundingClientRect()
    const targetRect = targetElRef.current?.getBoundingClientRect()
    if (!stageRect || !rodRect || !targetRect || stageRect.width === 0 || stageRect.height === 0) return

    if (isVertical) {
      // Mobile portrait: rod moves VERTICALLY from top safe zone straight down toward top of sphere / electroscope knob!
      const topSafePx = subMode === 'contact' ? 76 : subMode === 'grounding' ? 54 : 18
      const minPx = topSafePx + rodRect.height / 2
      const desiredGapPx = subMode === 'contact' ? -4 : subMode === 'electroscope' ? 20 : 28
      const maxPx = Math.max(minPx + 36, targetRect.top - stageRect.top - rodRect.height / 2 - desiredGapPx)
      setRodBoundsPct({
        minPct: Math.max(8, (minPx / stageRect.height) * 100),
        maxPct: Math.min(72, (maxPx / stageRect.height) * 100),
      })
      return
    }

    const minPx = rodRect.width / 2 + 18
    // In contact mode: rod's right edge physically touches target's left edge (slight 4px contact kiss).
    // In induction / grounding / electroscope: rod stops close with a clear ~44px air gap (never touching!).
    const desiredGapPx = subMode === 'contact' ? -4 : subMode === 'electroscope' ? 32 : 46
    const maxPx = Math.max(minPx + 40, targetRect.left - stageRect.left - rodRect.width / 2 - desiredGapPx)

    setRodBoundsPct({
      minPct: Math.max(8, (minPx / stageRect.width) * 100),
      maxPct: Math.min(82, (maxPx / stageRect.width) * 100),
    })
  }, [subMode, isVertical])

  useEffect(() => {
    measureRodBounds()
    const ro = new ResizeObserver(measureRodBounds)
    if (stageRef.current) ro.observe(stageRef.current)
    window.addEventListener('resize', measureRodBounds)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measureRodBounds)
    }
  }, [measureRodBounds, subMode, isVertical])

  const rodPosPct = rodBoundsPct.minPct + approach * (rodBoundsPct.maxPct - rodBoundsPct.minPct)
  const proximity = approach

  // Continuous grounding physics + animated flowing electrons along the ground wire!
  useEffect(() => {
    if (subMode !== 'grounding' || !grounded) return
    const targetCharge = proximity > 0.25 ? (rodSign > 0 ? -Math.round(proximity * 4) : Math.round(proximity * 4)) : 0
    const prevCharge = prevRetainedRef.current
    if (targetCharge !== prevCharge) {
      // If net charge increased (+delta), electrons left sphere -> flowed OUT to Earth!
      // If net charge decreased (-delta), electrons entered sphere <- flowed IN from Earth!
      const deltaNet = targetCharge - prevCharge
      spawnFlowStream(deltaNet > 0 ? 'ground-out' : 'ground-in', Math.abs(deltaNet))
      prevRetainedRef.current = targetCharge
      setRetainedCharge(targetCharge)
    }
  }, [subMode, grounded, proximity, rodSign, spawnFlowStream])

  // True physical contact charging in Contact mode with staggered flowing electron particles!
  useEffect(() => {
    if (subMode !== 'contact') return
    if (proximity >= 0.96 && !hasTouched) {
      const targetCharge = rodSign > 0 ? 4 : -4
      setHasTouched(true)
      setContactFlash(true)
      // Negative rod -> electrons flow INTO sphere; Positive rod -> electrons flow OUT OF sphere into rod
      spawnFlowStream(rodSign < 0 ? 'contact-into-sphere' : 'contact-out-of-sphere', 4)

      // Increment sphere charge step-by-step in sync with the 4 flowing electrons!
      const signStep = targetCharge > 0 ? 1 : -1
      for (let step = 1; step <= 4; step++) {
        const tId = window.setTimeout(() => {
          prevRetainedRef.current = signStep * step
          setRetainedCharge(signStep * step)
        }, step * 140)
        stepTimersRef.current.push(tId)
      }
      const flashEnd = window.setTimeout(() => setContactFlash(false), 900)
      stepTimersRef.current.push(flashEnd)
    }
  }, [subMode, proximity, hasTouched, rodSign, spawnFlowStream])

  const toggleGround = () => {
    if (subMode !== 'grounding') return
    setGrounded((prev) => !prev)
  }

  const indState = useMemo(
    () =>
      computeInductionState({
        rodCharge: rodSign * 6,
        proximity,
        grounded: subMode === 'grounding' && grounded,
        touched: false, // stepped retainedCharge drives exact animated contact electron transfer
        retainedCharge,
      }),
    [rodSign, proximity, subMode, grounded, retainedCharge],
  )

  // Electroscope vertical free-electron flow along the metal stem when rod approaches or moves away!
  useEffect(() => {
    if (subMode !== 'electroscope') return
    const nextLeaf = indState.electroscopeLeafCharge
    const prevLeaf = prevEsLeafChargeRef.current
    const delta = nextLeaf - prevLeaf
    if (Math.abs(delta) >= 0.65) {
      // More negative leaf charge (delta < 0) => electrons flowed DOWN from knob to leaves.
      // More positive leaf charge (delta > 0) => electrons flowed UP from leaves to knob.
      const dir: 'down' | 'up' = delta < 0 ? 'down' : 'up'
      const count = Math.max(2, Math.min(4, Math.round(Math.abs(delta))))
      prevEsLeafChargeRef.current = nextLeaf
      setEsFlowDir(dir)
      spawnFlowStream(dir === 'down' ? 'es-down' : 'es-up', count)
      const clearDir = window.setTimeout(() => setEsFlowDir(null), 950)
      stepTimersRef.current.push(clearDir)
    }
  }, [subMode, indState.electroscopeLeafCharge, spawnFlowStream])

  const updateApproachFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0 || rect.height === 0) return
      const pct = isVertical
        ? ((clientY - rect.top) / rect.height) * 100
        : ((clientX - rect.left) / rect.width) * 100
      const span = Math.max(1, rodBoundsPct.maxPct - rodBoundsPct.minPct)
      const next = Math.max(0, Math.min(1, (pct - rodBoundsPct.minPct) / span))
      setApproach(next)
    },
    [rodBoundsPct, isVertical],
  )

  // Gold hand draggable rod
  useEffect(() => {
    return registerDraggable({
      id: 'induction-charged-rod',
      getRect: () => rodElRef.current?.getBoundingClientRect() ?? null,
      onDragMove: (_hand, pt) => updateApproachFromPointer(pt.x, pt.y),
    })
  }, [registerDraggable, updateApproachFromPointer])

  const startMouseDrag = (ev: React.PointerEvent) => {
    ev.preventDefault()
    const onMove = (e: PointerEvent) => updateApproachFromPointer(e.clientX, e.clientY)
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // Fixed positive ion lattice positions inside metal sphere (NEVER move!)
  const positiveLattice = useMemo(
    () => [
      { x: 24, y: 30 }, { x: 42, y: 24 }, { x: 60, y: 24 }, { x: 76, y: 32 },
      { x: 22, y: 52 }, { x: 44, y: 50 }, { x: 62, y: 50 }, { x: 78, y: 52 },
      { x: 34, y: 74 }, { x: 66, y: 74 },
    ],
    [],
  )

  // Free electrons shift along X (desktop horizontal) OR Y (mobile vertical, matching the rod directly above!)
  const freeElectrons = useMemo(() => {
    const count = indState.sphereElectrons
    return Array.from({ length: count }, (_, idx) => {
      const base = positiveLattice[idx % positiveLattice.length]
      let x: number
      let y: number
      if (isVertical) {
        const shiftY = indState.electronShift * 23
        x = base.x + (idx >= 10 ? 7 : 5)
        y = base.y + shiftY + (idx >= 10 ? 4 : 0)
      } else {
        const shiftX = indState.electronShift * 23
        x = base.x + shiftX + (idx >= 10 ? 5 : 0)
        y = base.y + (idx >= 10 ? 10 : 6)
      }
      // Keep every electron cleanly inside the circular metal sphere boundary
      const dx = x - 50
      const dy = y - 50
      const dist = Math.hypot(dx, dy)
      if (dist > 37) {
        x = 50 + (dx / dist) * 37
        y = 50 + (dy / dist) * 37
      }
      return { x, y }
    })
  }, [indState.sphereElectrons, indState.electronShift, positiveLattice, isVertical])

  // Rod visible charge count drops as electrons transfer in contact mode
  const rodSignCount = subMode === 'contact' ? Math.max(2, 6 - Math.abs(retainedCharge)) : 6

  // Grounding 3-step live guide status
  const gStep1 = proximity > 0.45
  const gStep2 = grounded && proximity > 0.25
  const gStep3 = !grounded && proximity < 0.2 && indState.sphereNetCharge !== 0

  // Electroscope leaf charge symbol display (pure induction — no grounding button)
  const leafSignChar =
    indState.electroscopeLeafCharge < -0.4
      ? '−'
      : indState.electroscopeLeafCharge > 0.4
        ? '+'
        : ''
  const knobSignChar =
    proximity > 0.25 ? (rodSign < 0 ? '+' : '−') : ''

  return (
    <div className="unit-layout unit-induction">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>08 靜電感應與靜電吸引</h2>
          <p>拖曳帶電棒靠近中性金屬球：觀察自由電子重新分布、正離子固定不動，以及感應起電、接觸起電與驗電器原理。</p>
        </div>

        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${rodSign < 0 ? 'is-active' : ''}`}
            onClick={() => {
              setRodSign(-1)
              resetAll(false)
            }}
            data-gesture-clickable="true"
          >
            使用負電塑膠棒（−）
          </button>
          <button
            type="button"
            className={`pill-btn ${rodSign > 0 ? 'is-active' : ''}`}
            onClick={() => {
              setRodSign(1)
              resetAll(false)
            }}
            data-gesture-clickable="true"
          >
            使用正電玻璃棒（+）
          </button>
          <button type="button" className="pill-btn" onClick={() => resetAll(true)} data-gesture-clickable="true">
            <RotateCcw size={14} />
            重設
          </button>
        </div>
      </div>

      {/* Sub-lab selector */}
      <div className="preset-strip glass-card">
        <span className="strip-label">實驗主題：</span>
        <button type="button" className={`preset-chip ${subMode === 'induction' ? 'active' : ''}`} onClick={() => setSubMode('induction')} data-gesture-clickable="true">
          <Zap size={13} /> 核心：導體靜電感應
        </button>
        <button type="button" className={`preset-chip ${subMode === 'grounding' ? 'active' : ''}`} onClick={() => setSubMode('grounding')} data-gesture-clickable="true">
          <Hand size={13} /> 進階：接地感應起電
        </button>
        <button type="button" className={`preset-chip ${subMode === 'contact' ? 'active' : ''}`} onClick={() => setSubMode('contact')} data-gesture-clickable="true">
          <Bolt size={13} /> 進階：接觸起電
        </button>
        <button type="button" className={`preset-chip ${subMode === 'electroscope' ? 'active' : ''}`} onClick={() => setSubMode('electroscope')} data-gesture-clickable="true">
          進階：金箔驗電器
        </button>
      </div>

      {/* Main Interactive Stage (Rock-steady alignment — horizontal on desktop, vertical top->bottom on mobile!) */}
      <section
        ref={stageRef}
        className={`glass-card induction-stage ${isVertical ? 'is-vertical' : ''} ${contactFlash ? 'is-contact-flash' : ''}`}
        aria-label="靜電感應互動舞台"
        onPointerDown={(ev) => {
          if ((ev.target as HTMLElement).closest('button')) return
          if (ev.pointerType === 'touch') stageDownRef.current = { x: ev.clientX, y: ev.clientY }
        }}
        onPointerUp={(ev) => {
          if ((ev.target as HTMLElement).closest('button')) return
          if (ev.pointerType !== 'touch' || !stageDownRef.current) return
          const moved = Math.hypot(ev.clientX - stageDownRef.current.x, ev.clientY - stageDownRef.current.y)
          stageDownRef.current = null
          if (moved < 12) {
            const now = performance.now()
            if (isDoubleTap(lastTapRef.current, now, ev.clientX, ev.clientY)) {
              lastTapRef.current = null
              resetAll(true)
              return
            }
            lastTapRef.current = { time: now, x: ev.clientX, y: ev.clientY }
          }
        }}
        onDoubleClick={(ev) => {
          if ((ev.target as HTMLElement).closest('button')) return
          if (ev.button === 0) resetAll(true)
        }}
      >
        {resetToast && <div className="atom-reset-toast">已重設實驗</div>}

        {/* Top-center status bar for Contact / Grounding */}
        {subMode === 'contact' && (
          <div className="stage-phase-pill">
            {hasTouched
              ? rodSign < 0
                ? '已接觸起電：電子由負電棒流入金屬球 → 金屬球帶負電（同性電）'
                : '已接觸起電：金屬球電子流出至正電棒 → 金屬球帶正電（同性電）'
              : isVertical
                ? '將帶電棒向下拖曳至「實際接觸金屬球」觀察電子流入／流出'
                : '將帶電棒向右拖曳至「實際接觸金屬球」觀察電子流入／流出'}
          </div>
        )}
        {subMode === 'grounding' && (
          <div className="grounding-steps-bar">
            <span className={`g-step ${gStep1 || gStep3 ? 'done' : ''}`}>
              <CheckCircle2 size={13} /> ① 帶電棒靠近
            </span>
            <span className={`g-step ${gStep2 || gStep3 ? 'done' : ''}`}>
              <CheckCircle2 size={13} /> ② 遠端接地
            </span>
            <span className={`g-step ${gStep3 ? 'done' : ''}`}>
              <CheckCircle2 size={13} /> ③ 先斷開接地，再移開棒子
            </span>
          </div>
        )}

        {/* Charged Rod (Physically reaches sphere edge in Contact mode!) */}
        <div
          ref={rodElRef}
          className={`charged-rod ${rodSign < 0 ? 'negative' : 'positive'} ${hoveredIds.has('induction-charged-rod') ? 'gesture-hover' : ''} ${grabbedIds.has('induction-charged-rod') ? 'gesture-grabbed' : ''}`}
          style={isVertical ? { left: '50%', top: `${rodPosPct}%` } : { left: `${rodPosPct}%` }}
          onPointerDown={startMouseDrag}
          role="slider"
          aria-label="拖曳帶電棒靠近或遠離"
          aria-valuenow={Math.round(approach * 100)}
          tabIndex={0}
        >
          <span className="rod-title">{rodSign < 0 ? '帶負電棒' : '帶正電棒'}</span>
          <div className="rod-signs">
            {Array.from({ length: rodSignCount }).map((_, i) => (
              <span key={i}>{rodSign < 0 ? '−' : '+'}</span>
            ))}
          </div>
          <small className="rod-hint">{isVertical ? '↑ 拖曳靠近／遠離 ↓' : '← 捏合／拖曳移動 →'}</small>
        </div>

        {/* Right Side: Electroscope OR Centered Conductor Metal Sphere */}
        {subMode === 'electroscope' ? (
          <div ref={targetElRef} className="electroscope-rig">
            <div className={`es-knob ${knobSignChar === '+' ? 'is-pos' : knobSignChar === '−' ? 'is-neg' : ''}`}>
              <span>金屬盤（{indState.nearEndChargeLabel}）</span>
              {knobSignChar && (
                <div className="es-knob-signs">
                  <span>{knobSignChar}</span>
                  <span>{knobSignChar}</span>
                  <span>{knobSignChar}</span>
                </div>
              )}
            </div>
            <div className="es-stem-wrap">
              <div className="es-stem" />
              {flowingElectrons
                .filter((f) => f.kind === 'es-down' || f.kind === 'es-up')
                .map((f) => (
                  <span
                    key={f.id}
                    className={`flow-electron-orb ${f.kind}`}
                    style={{ animationDelay: `${f.delayMs}ms` }}
                    aria-hidden="true"
                  >
                    −
                  </span>
                ))}
              {esFlowDir && (
                <span className="es-flow-badge">
                  {esFlowDir === 'down' ? 'e⁻ ↓ 流向金箔' : 'e⁻ ↑ 流向金屬盤'}
                </span>
              )}
            </div>
            <div className="es-glass">
              <div
                className={`es-leaf left ${leafSignChar === '+' ? 'is-pos' : leafSignChar === '−' ? 'is-neg' : ''}`}
                style={{ transform: `rotate(${indState.electroscopeAngleDeg}deg)` }}
              >
                {leafSignChar && <span className="leaf-sign">{leafSignChar}</span>}
              </div>
              <div
                className={`es-leaf right ${leafSignChar === '+' ? 'is-pos' : leafSignChar === '−' ? 'is-neg' : ''}`}
                style={{ transform: `rotate(${-indState.electroscopeAngleDeg}deg)` }}
              >
                {leafSignChar && <span className="leaf-sign">{leafSignChar}</span>}
              </div>
              <div className="es-angle-readout">
                金箔張角：{indState.electroscopeAngleDeg}°
                {leafSignChar ? `（兩箔同帶 ${leafSignChar} 相斥）` : '（閉合）'}
              </div>
            </div>
          </div>
        ) : (
          <div className="metal-sphere-rig">
            {/* Anchor container strictly equals sphere width so sphere stays 100% centered over insulating stand! */}
            <div className="metal-sphere-anchor">
              <div
                ref={targetElRef}
                className={`metal-sphere ${indState.sphereNetCharge > 0 ? 'net-pos' : indState.sphereNetCharge < 0 ? 'net-neg' : 'net-neutral'}`}
              >
                {settings.showLabels && (
                  <>
                    <span className="end-badge near">
                      {isVertical ? (
                        <>
                          近端(上)
                          <br />
                          {indState.nearEndChargeLabel}
                        </>
                      ) : (
                        `近端：${indState.nearEndChargeLabel}`
                      )}
                    </span>
                    <span className="end-badge far">
                      {isVertical ? (
                        <>
                          遠端(下)
                          <br />
                          {indState.farEndChargeLabel}
                        </>
                      ) : (
                        `遠端：${indState.farEndChargeLabel}`
                      )}
                    </span>
                  </>
                )}

                {positiveLattice.map((p, idx) => (
                  <span
                    key={`pos-${idx}`}
                    className="sphere-charge fixed-proton"
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                    title="固定在金屬晶格中的正離子"
                  >
                    +
                  </span>
                ))}

                {freeElectrons.map((e, idx) => (
                  <span
                    key={`ele-${idx}`}
                    className="sphere-charge mobile-electron"
                    style={{ left: `${e.x}%`, top: `${e.y}%` }}
                    title="導體內可自由移動的電子"
                  >
                    −
                  </span>
                ))}
              </div>

              {/* Flowing electron particles crossing the contact boundary (LEFT on desktop, TOP on mobile vertical) */}
              {subMode === 'contact' &&
                flowingElectrons
                  .filter((f) => f.kind === 'contact-into-sphere' || f.kind === 'contact-out-of-sphere')
                  .map((f) => (
                    <span
                      key={f.id}
                      className={`flow-electron-orb ${f.kind}${isVertical ? '-v' : ''}`}
                      style={
                        isVertical
                          ? {
                              left: `calc(50% + ${f.offsetY}px)`,
                              animationDelay: `${f.delayMs}ms`,
                            }
                          : {
                              top: `calc(50% + ${f.offsetY}px)`,
                              animationDelay: `${f.delayMs}ms`,
                            }
                      }
                      aria-hidden="true"
                    >
                      −
                    </span>
                  ))}

              {/* Absolutely positioned RIGHT grounding wire so sphere NEVER shifts off-center! */}
              {subMode === 'grounding' && (
                <div className={`ground-side-visual ${grounded ? 'connected' : ''}`}>
                  <div className="ground-cable" />
                  <div className="ground-symbol" title="大地接地符號">
                    ⏚
                  </div>
                  <small>
                    {grounded
                      ? proximity > 0.25
                        ? rodSign < 0
                          ? 'e⁻ → 大地'
                          : '大地 → e⁻'
                        : '已接地'
                      : '未接地'}
                  </small>
                  {/* Flowing electron particles streaming along the ground cable */}
                  {flowingElectrons
                    .filter((f) => f.kind === 'ground-out' || f.kind === 'ground-in')
                    .map((f) => (
                      <span
                        key={f.id}
                        className={`flow-electron-orb ${f.kind}`}
                        style={{
                          top: `calc(34% + ${f.offsetY * 0.45}px)`,
                          animationDelay: `${f.delayMs}ms`,
                        }}
                        aria-hidden="true"
                      >
                        −
                      </span>
                    ))}
                </div>
              )}
            </div>
            <div className="insulating-stand">絕緣底座</div>
          </div>
        )}
      </section>

      {/* Bottom Controls & Readout Cards (Fixed steady line count — zero sudden height shifts!) */}
      <div className="force-bottom-grid">
        <div className="glass-card slider-controls-grid">
          <label className="range-field">
            <span>帶電棒距離控制（靠近程度：{Math.round(approach * 100)}%）：</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(approach * 100)}
              onChange={(e) => setApproach(Number(e.target.value) / 100)}
            />
          </label>
          <div className="quick-jump-row">
            <button type="button" className="secondary-btn" onClick={() => setApproach(0)} data-gesture-clickable="true">
              移開帶電棒
            </button>
            <button type="button" className="primary-btn" onClick={() => setApproach(1)} data-gesture-clickable="true">
              {subMode === 'contact'
                ? '接觸金屬球'
                : subMode === 'electroscope'
                  ? '靠近金屬盤'
                  : '靠近金屬球'}
            </button>
            {subMode === 'grounding' && (
              <button
                type="button"
                className={`pill-btn ${grounded ? 'is-gold-active' : ''}`}
                onClick={toggleGround}
                data-gesture-clickable="true"
              >
                <Hand size={15} />
                {grounded ? '手指接地中（點此移開）' : '手指接觸接地'}
              </button>
            )}
          </div>
        </div>

        <div className="glass-card cons-card">
          <h4>{subMode === 'electroscope' ? '金箔驗電器即時狀態' : '金屬球即時電荷狀態'}</h4>
          <div className="cons-nums">
            <span className="proton">固定正電荷（原子核）：+{indState.sphereProtons}</span>
            <span className="electron">自由電子數量：−{indState.sphereElectrons}</span>
            <strong>
              整體淨電荷：{formatSignedCharge(indState.sphereNetCharge)}（
              {indState.sphereNetCharge === 0 ? '電中性' : indState.sphereNetCharge > 0 ? '帶正電' : '帶負電'}）
            </strong>
          </div>
          <p className="muted-hint">
            {subMode === 'induction' && '無接觸、無接地時，電子僅在金屬球內部重新分布，總電荷恆為 0；移開帶電棒後電子恢復均勻分布。'}
            {subMode === 'grounding' && '接地感應起電關鍵順序：①帶電棒靠近 → ②遠端接地 → ③先移開手指再移開棒子，球帶異性電（若先移開棒子再移開手指則恢復電中性）。'}
            {subMode === 'contact' && '接觸起電時，電子直接於兩物體間流入或流出，分開後金屬球會獲得與帶電棒「相同」的電性。'}
            {subMode === 'electroscope' && '帶電棒靠近金屬盤時發生靜電感應，兩片金箔因帶同種電荷互相排斥而張開；移開帶電棒後金箔恢復閉合。'}
          </p>
        </div>
      </div>
    </div>
  )
}

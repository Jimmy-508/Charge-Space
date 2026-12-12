import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye, EyeOff, RotateCcw, Sigma } from 'lucide-react'
import {
  COULOMB_K_DISPLAY,
  COULOMB_MIN_DISTANCE,
  computeCoulombForce,
  formatSignedCharge,
} from '../data/scienceModels'
import { isDoubleTap } from '../components/atomInteractionMath'
import { useGesture } from '../gesture/GestureContext'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit07Props {
  settings: TeacherSettings
  resetSignal: number
}

export function Unit07CoulombForceLab({ settings, resetSignal }: Unit07Props) {
  const [q1, setQ1] = useState(3)
  const [q2, setQ2] = useState(-3)
  const [x1, setX1] = useState(28) // percent 14..86
  const [x2, setX2] = useState(72)
  const [showCoulombFormula, setShowCoulombFormula] = useState(settings.showFormulas)
  const [revealResult, setRevealResult] = useState(!settings.predictionMode)
  const [resetToast, setResetToast] = useState(false)
  const [stageMetrics, setStageMetrics] = useState({ width: 900, orbWidth: 96 })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const orb1Ref = useRef<HTMLDivElement | null>(null)
  const orb2Ref = useRef<HTMLDivElement | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const stageDownRef = useRef<{ x: number; y: number } | null>(null)
  const { registerDraggable, hoveredIds, grabbedIds } = useGesture()

  // Measure real stage & orb widths so orbs NEVER overlap even at r = 1.00 on narrow phones!
  useEffect(() => {
    const measure = () => {
      const sRect = stageRef.current?.getBoundingClientRect()
      const oRect = orb1Ref.current?.getBoundingClientRect()
      if (!sRect || sRect.width === 0) return
      setStageMetrics({
        width: sRect.width,
        orbWidth: oRect && oRect.width > 0 ? oRect.width : sRect.width < 600 ? 64 : 96,
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (stageRef.current) ro.observe(stageRef.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const edgeMarginPct = Math.max(12, Math.min(20, ((stageMetrics.orbWidth / 2 + 12) / Math.max(240, stageMetrics.width)) * 100))
  const minPercentGap = Math.max(16, Math.min(34, ((stageMetrics.orbWidth + 16) / Math.max(240, stageMetrics.width)) * 100))
  const maxPercentGap = Math.max(minPercentGap + 24, 100 - edgeMarginPct * 2)

  // Keep spheres cleanly separated when viewport resizes
  useEffect(() => {
    if (x2 - x1 < minPercentGap) {
      const mid = Math.max(edgeMarginPct + minPercentGap / 2, Math.min(100 - edgeMarginPct - minPercentGap / 2, (x1 + x2) / 2))
      setX1(mid - minPercentGap / 2)
      setX2(mid + minPercentGap / 2)
    }
  }, [minPercentGap, edgeMarginPct, x1, x2])

  const resetExperiment = useCallback((showToast = false) => {
    setQ1(3)
    setQ2(-3)
    setX1(28)
    setX2(72)
    setRevealResult(!settings.predictionMode)
    if (showToast) {
      setResetToast(true)
      window.setTimeout(() => setResetToast(false), 900)
    }
  }, [settings.predictionMode])

  useEffect(() => {
    resetExperiment(false)
  }, [resetSignal, resetExperiment])

  useEffect(() => {
    setShowCoulombFormula(settings.showFormulas)
  }, [settings.showFormulas])

  // Keep minimum separation so charges never overlap or diverge
  const moveOrb1 = (pct: number) => {
    setX1(Math.max(edgeMarginPct, Math.min(x2 - minPercentGap, pct)))
  }
  const moveOrb2 = (pct: number) => {
    setX2(Math.min(100 - edgeMarginPct, Math.max(x1 + minPercentGap, pct)))
  }

  // Dual-hand gold gesture registration (each hand independently grabs q1 or q2!)
  useEffect(() => {
    const pctFromX = (clientX: number) => {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0) return null
      return ((clientX - rect.left) / rect.width) * 100
    }
    const u1 = registerDraggable({
      id: 'force-orb-q1',
      getRect: () => orb1Ref.current?.getBoundingClientRect() ?? null,
      onDragMove: (_hand, pt) => {
        const pct = pctFromX(pt.x)
        if (pct !== null) moveOrb1(pct)
      },
    })
    const u2 = registerDraggable({
      id: 'force-orb-q2',
      getRect: () => orb2Ref.current?.getBoundingClientRect() ?? null,
      onDragMove: (_hand, pt) => {
        const pct = pctFromX(pt.x)
        if (pct !== null) moveOrb2(pct)
      },
    })
    return () => {
      u1()
      u2()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerDraggable, x1, x2])

  const startPointerDrag = (which: 1 | 2, ev: React.PointerEvent) => {
    ev.preventDefault()
    const onMove = (e: PointerEvent) => {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return
      const pct = ((e.clientX - rect.left) / rect.width) * 100
      if (which === 1) setX1((cur) => Math.max(edgeMarginPct, Math.min(x2 - minPercentGap, pct || cur)))
      else setX2((cur) => Math.min(100 - edgeMarginPct, Math.max(x1 + minPercentGap, pct || cur)))
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // Map dynamic [minPercentGap..maxPercentGap] cleanly to teaching units r (1.00 .. 4.75)
  const gapSpan = Math.max(1, maxPercentGap - minPercentGap)
  const normalizedGap = Math.max(0, (x2 - x1 - minPercentGap) / gapSpan)
  const rawDistance = Math.max(COULOMB_MIN_DISTANCE, Number((COULOMB_MIN_DISTANCE + normalizedGap * 3.75).toFixed(2)))
  const force = useMemo(() => computeCoulombForce(q1, q2, rawDistance), [q1, q2, rawDistance])

  // Responsive force vector length + non-overlapping parallel tracks when spheres are close!
  const isCompactStage = stageMetrics.width < 560
  const baseArrowLen = Math.round((isCompactStage ? 22 : 28) + force.relativeArrowScale * (isCompactStage ? 58 : 95))
  const edgeGapPx = Math.max(0, ((x2 - x1) / 100) * stageMetrics.width - stageMetrics.orbWidth)
  const availLeftOuterPx = Math.max(20, (x1 / 100) * stageMetrics.width - stageMetrics.orbWidth / 2 - 22)
  const availRightOuterPx = Math.max(20, ((100 - x2) / 100) * stageMetrics.width - stageMetrics.orbWidth / 2 - 22)
  const attractTight = force.interaction === 'attract' && baseArrowLen > edgeGapPx / 2 - 16
  const repelTight = force.interaction === 'repel' && baseArrowLen > Math.min(availLeftOuterPx, availRightOuterPx)

  const arrowLen =
    force.interaction === 'attract'
      ? attractTight
        ? Math.min(baseArrowLen, Math.round(stageMetrics.width * 0.34))
        : baseArrowLen
      : repelTight
        ? Math.max(24, Math.round(Math.min(availLeftOuterPx, availRightOuterPx)))
        : baseArrowLen

  const chargeClass = (q: number) => (q > 0 ? 'positive' : q < 0 ? 'negative' : 'neutral')

  return (
    <div className="unit-layout unit-force">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>07 電荷間的作用力</h2>
          <p>雙手捏合或拖曳兩顆帶電球改變距離與電量：同性相斥、異性相吸，兩球所受靜電力大小永遠相等、方向相反。</p>
        </div>
        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${showCoulombFormula ? 'is-active' : ''}`}
            onClick={() => setShowCoulombFormula((v) => !v)}
            data-gesture-clickable="true"
          >
            <Sigma size={15} />
            庫侖定律公式：{showCoulombFormula ? '顯示' : '隱藏'}
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setRevealResult((v) => !v)}
            data-gesture-clickable="true"
          >
            {revealResult ? <EyeOff size={15} /> : <Eye size={15} />}
            {revealResult ? '隱藏力的方向（提問）' : '揭曉靜電力'}
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              setQ1(3)
              setQ2(-3)
              setX1(28)
              setX2(72)
              setRevealResult(true)
            }}
            data-gesture-clickable="true"
          >
            <RotateCcw size={14} />
            重設
          </button>
        </div>
      </div>

      {/* Quick Teaching Presets */}
      <div className="preset-strip glass-card">
        <span className="strip-label">快速情境：</span>
        <button type="button" className="preset-chip" onClick={() => { setQ1(3); setQ2(-3) }} data-gesture-clickable="true">異性相吸 (+3, −3)</button>
        <button type="button" className="preset-chip" onClick={() => { setQ1(3); setQ2(3) }} data-gesture-clickable="true">同正相斥 (+3, +3)</button>
        <button type="button" className="preset-chip" onClick={() => { setQ1(-4); setQ2(-2) }} data-gesture-clickable="true">同負相斥 (−4, −2)</button>
        <button type="button" className="preset-chip" onClick={() => { setQ1(6); setQ2(-1) }} data-gesture-clickable="true">不等電量仍等力 (+6, −1)</button>
        <button type="button" className="preset-chip" onClick={() => { setQ1(4); setQ2(0) }} data-gesture-clickable="true">理想點電荷含中性 (+4, 0)</button>
      </div>

      {/* Interactive Dual-Charge Force Stage */}
      <section
        ref={stageRef}
        className="glass-card force-stage"
        aria-label="靜電力互動舞台"
        onPointerDown={(ev) => {
          if (ev.pointerType === 'touch') stageDownRef.current = { x: ev.clientX, y: ev.clientY }
        }}
        onPointerUp={(ev) => {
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
        }}
        onDoubleClick={(ev) => {
          if (ev.button === 0) resetExperiment(true)
        }}
      >
        {resetToast && <div className="atom-reset-toast">已重設實驗</div>}
        {/* Distance ruler line */}
        <div
          className="distance-ruler"
          style={{ left: `${x1}%`, width: `${x2 - x1}%` }}
        >
          <span>距離 r = {force.clampedDistance.toFixed(2)} 單位</span>
        </div>

        {/* Interaction status pill */}
        <div className={`force-banner kind-${force.interaction}`}>
          {!revealResult
            ? '請先預測：兩電荷會相吸、相斥，還是不受力？'
            : force.interaction === 'attract'
              ? `異種電荷 → 互相吸引｜F₁₂ = F₂₁ = ${force.forceMagnitude} 單位`
              : force.interaction === 'repel'
                ? `同種電荷 → 互相排斥｜F₁₂ = F₂₁ = ${force.forceMagnitude} 單位`
                : '理想點電荷模型中 q₁·q₂ = 0 → 靜電力 F = 0（註：真實巨觀中性物體會發生極化吸引）'}
        </div>

        {/* Charge Sphere 1 */}
        <div
          ref={orb1Ref}
          className={`charge-sphere ${chargeClass(q1)} ${hoveredIds.has('force-orb-q1') ? 'gesture-hover' : ''} ${grabbedIds.has('force-orb-q1') ? 'gesture-grabbed' : ''}`}
          style={{ left: `${x1}%` }}
          onPointerDown={(e) => startPointerDrag(1, e)}
          role="slider"
          aria-label="拖曳電荷甲"
          aria-valuenow={Math.round(x1)}
          tabIndex={0}
        >
          <span className="sphere-tag">甲 q₁</span>
          <strong>{formatSignedCharge(q1)}</strong>
          {revealResult && force.forceOn1Sign !== 0 && (
            <div
              className={`force-vector ${force.forceOn1Sign > 0 ? 'dir-right' : 'dir-left'} kind-${force.interaction} ${attractTight ? 'offset-top' : ''} ${repelTight ? 'is-tight-repel' : ''}`}
              style={{ width: `${arrowLen}px` }}
            >
              <span className="vector-label">F₁ = {force.forceMagnitude}</span>
            </div>
          )}
        </div>

        {/* Charge Sphere 2 */}
        <div
          ref={orb2Ref}
          className={`charge-sphere ${chargeClass(q2)} ${hoveredIds.has('force-orb-q2') ? 'gesture-hover' : ''} ${grabbedIds.has('force-orb-q2') ? 'gesture-grabbed' : ''}`}
          style={{ left: `${x2}%` }}
          onPointerDown={(e) => startPointerDrag(2, e)}
          role="slider"
          aria-label="拖曳電荷乙"
          aria-valuenow={Math.round(x2)}
          tabIndex={0}
        >
          <span className="sphere-tag">乙 q₂</span>
          <strong>{formatSignedCharge(q2)}</strong>
          {revealResult && force.forceOn2Sign !== 0 && (
            <div
              className={`force-vector ${force.forceOn2Sign > 0 ? 'dir-right' : 'dir-left'} kind-${force.interaction} ${attractTight ? 'offset-bottom' : ''} ${repelTight ? 'is-tight-repel' : ''}`}
              style={{ width: `${arrowLen}px` }}
            >
              <span className="vector-label">F₂ = {force.forceMagnitude}</span>
            </div>
          )}
        </div>
      </section>

      {/* Sliders & Coulomb Formula Panel */}
      <div className="force-bottom-grid">
        <div className="glass-card slider-controls-grid">
          <label className="range-field">
            <span>甲球電荷量 q₁：<strong>{formatSignedCharge(q1)}</strong></span>
            <input type="range" min={-6} max={6} value={q1} onChange={(e) => setQ1(Number(e.target.value))} />
          </label>
          <label className="range-field">
            <span>乙球電荷量 q₂：<strong>{formatSignedCharge(q2)}</strong></span>
            <input type="range" min={-6} max={6} value={q2} onChange={(e) => setQ2(Number(e.target.value))} />
          </label>
          <label className="range-field">
            <span>兩球距離 r（最小限制 {COULOMB_MIN_DISTANCE}）：<strong>{force.clampedDistance.toFixed(2)}</strong></span>
            <input
              type="range"
              min={Math.round(minPercentGap)}
              max={Math.round(maxPercentGap)}
              value={Math.round(Math.max(minPercentGap, Math.min(maxPercentGap, x2 - x1)))}
              onChange={(e) => {
                const gap = Math.max(minPercentGap, Number(e.target.value))
                const mid = 50
                setX1(Math.max(edgeMarginPct, mid - gap / 2))
                setX2(Math.min(100 - edgeMarginPct, mid + gap / 2))
              }}
            />
          </label>
        </div>

        <div className="glass-card coulomb-formula-card">
          {showCoulombFormula ? (
            <>
              <h4>庫侖定律（理想點電荷模型）</h4>
              <div className="formula-display">
                F = k · |q₁ · q₂| / r²
              </div>
              <p className="formula-sub">
                代入目前數值：F = {COULOMB_K_DISPLAY} × |({q1}) × ({q2})| / ({force.clampedDistance.toFixed(2)})² ={' '}
                <strong>{revealResult ? force.forceMagnitude : '?'}</strong>
              </p>
              <p className="muted-hint">
                觀察重點：距離縮短為一半時，靜電力變為 4 倍；無論 q₁、q₂ 誰大誰小，兩者互施的力永遠大小相等、方向相反。
              </p>
            </>
          ) : (
            <p className="muted-hint">已隱藏公式（可點擊上方「庫侖定律公式」按鈕開啟，先引導學生定性觀察距離與電量對力的影響）。</p>
          )}
          <div className="callout-box callout-warn">
            <strong>模型界線提醒：</strong>
            本單元採用「理想點電荷模型」，故其中一方為 0 時計算得 F = 0；但在真實世界中，帶電體靠近中性物體會造成「靜電感應／絕緣體極化」而產生吸引（請見單元 08）。
          </div>
        </div>
      </div>
    </div>
  )
}

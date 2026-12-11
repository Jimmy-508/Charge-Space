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

export function Unit08InductionLab({ settings, resetSignal }: Unit08Props) {
  const [subMode, setSubMode] = useState<SubLabMode>('induction')
  const [rodSign, setRodSign] = useState<-1 | 1>(-1)
  const [rodX, setRodX] = useState(18) // percent 10..maxRodX
  const [grounded, setGrounded] = useState(false)
  const [retainedCharge, setRetainedCharge] = useState(0)
  const [hasTouched, setHasTouched] = useState(false)
  const [contactFlash, setContactFlash] = useState(false)
  const [resetToast, setResetToast] = useState(false)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const rodElRef = useRef<HTMLDivElement | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const stageDownRef = useRef<{ x: number; y: number } | null>(null)
  const { registerDraggable, hoveredIds, grabbedIds } = useGesture()

  const resetAll = useCallback((showToast = false) => {
    setRodX(18)
    setGrounded(false)
    setRetainedCharge(0)
    setHasTouched(false)
    setContactFlash(false)
    if (showToast) {
      setResetToast(true)
      window.setTimeout(() => setResetToast(false), 900)
    }
  }, [])

  useEffect(() => {
    resetAll(false)
  }, [resetSignal, subMode, resetAll])

  // Contact & electroscope allow the rod to reach right up to the metal edge
  const maxRodX = subMode === 'contact' ? 56 : subMode === 'electroscope' ? 52 : 44
  const proximity = Math.max(0, Math.min(1, (rodX - 12) / (maxRodX - 12)))

  // Continuous grounding physics:
  // While grounded, Earth balances far-end charge dynamically.
  // If user disconnects ground while rod is close -> opposite charge stays locked!
  // If user moves rod away while STILL grounded -> charge returns to 0 (classic CAP exam concept!).
  useEffect(() => {
    if (!grounded) return
    if (proximity > 0.25) {
      setRetainedCharge(rodSign > 0 ? -Math.round(proximity * 4) : Math.round(proximity * 4))
    } else {
      setRetainedCharge(0)
    }
  }, [grounded, proximity, rodSign])

  // Contact charging (in both Contact lab AND Electroscope when touching knob!)
  useEffect(() => {
    const canContact = subMode === 'contact' || subMode === 'electroscope'
    if (canContact && proximity > 0.94 && !grounded) {
      const targetCharge = rodSign > 0 ? 4 : -4
      if (!hasTouched || retainedCharge !== targetCharge) {
        setHasTouched(true)
        setRetainedCharge(targetCharge)
        setContactFlash(true)
        const timer = window.setTimeout(() => setContactFlash(false), 750)
        return () => window.clearTimeout(timer)
      }
    }
  }, [subMode, proximity, grounded, hasTouched, retainedCharge, rodSign])

  const toggleGround = () => {
    setGrounded((prev) => !prev)
  }

  const indState = useMemo(
    () =>
      computeInductionState({
        rodCharge: rodSign * 6,
        proximity,
        grounded,
        touched: (subMode === 'contact' || subMode === 'electroscope') && hasTouched,
        retainedCharge,
      }),
    [rodSign, proximity, grounded, subMode, hasTouched, retainedCharge],
  )

  // Gold hand draggable rod
  useEffect(() => {
    return registerDraggable({
      id: 'induction-charged-rod',
      getRect: () => rodElRef.current?.getBoundingClientRect() ?? null,
      onDragMove: (_hand, pt) => {
        const rect = stageRef.current?.getBoundingClientRect()
        if (!rect || rect.width === 0) return
        const pct = ((pt.x - rect.left) / rect.width) * 100
        setRodX(Math.max(10, Math.min(maxRodX, pct)))
      },
    })
  }, [registerDraggable, maxRodX])

  const startMouseDrag = (ev: React.PointerEvent) => {
    ev.preventDefault()
    const onMove = (e: PointerEvent) => {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return
      const pct = ((e.clientX - rect.left) / rect.width) * 100
      setRodX(Math.max(10, Math.min(maxRodX, pct)))
    }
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

  // Free electrons shift along x according to indState.electronShift
  const freeElectrons = useMemo(() => {
    const count = indState.sphereElectrons
    return Array.from({ length: count }, (_, idx) => {
      const base = positiveLattice[idx % positiveLattice.length]
      const shiftX = indState.electronShift * 23
      const clampedX = Math.max(13, Math.min(87, base.x + shiftX + (idx >= 10 ? 5 : 0)))
      const offsetY = idx >= 10 ? 10 : 6
      return { x: clampedX, y: Math.min(84, base.y + offsetY) }
    })
  }, [indState.sphereElectrons, indState.electronShift, positiveLattice])

  // Rod visible charge count drops slightly after transferring charge in contact mode
  const rodSignCount = subMode === 'contact' && hasTouched ? 4 : 6

  // Grounding 3-step live guide status
  const gStep1 = proximity > 0.45
  const gStep2 = grounded && proximity > 0.25
  const gStep3 = !grounded && proximity < 0.2 && indState.sphereNetCharge !== 0

  // Electroscope leaf charge symbol display
  const leafSignChar =
    indState.electroscopeLeafCharge < -0.4
      ? '−'
      : indState.electroscopeLeafCharge > 0.4
        ? '+'
        : ''
  const knobSignChar =
    grounded
      ? proximity > 0.25
        ? rodSign < 0
          ? '+'
          : '−'
        : ''
      : proximity > 0.25
        ? rodSign < 0
          ? '+'
          : '−'
        : indState.sphereNetCharge > 0
          ? '+'
          : indState.sphereNetCharge < 0
            ? '−'
            : ''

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
              if (subMode !== 'electroscope') resetAll(false)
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
              if (subMode !== 'electroscope') resetAll(false)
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

      {/* Sub-lab selector (4 Junior High Electrostatics Topics — Insulator polarization removed per curriculum focus) */}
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

      {/* Main Interactive Stage (Rock-steady vertical alignment — zero jumping!) */}
      <section
        ref={stageRef}
        className={`glass-card induction-stage ${contactFlash ? 'is-contact-flash' : ''}`}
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

        {/* Top-center subtle status banner for Contact / Grounding */}
        {subMode === 'contact' && (
          <div className="stage-phase-pill">
            {hasTouched
              ? rodSign < 0
                ? '已接觸起電：電子由負電棒轉移至金屬球 → 金屬球帶負電（同性電）'
                : '已接觸起電：金屬球電子流向正電棒 → 金屬球帶正電（同性電）'
              : '將帶電棒向右拖曳至「接觸金屬球」觀察電子直接轉移'}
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

        {/* Charged Rod (Draggable by Gold Hand or Mouse/Touch) */}
        <div
          ref={rodElRef}
          className={`charged-rod ${rodSign < 0 ? 'negative' : 'positive'} ${hoveredIds.has('induction-charged-rod') ? 'gesture-hover' : ''} ${grabbedIds.has('induction-charged-rod') ? 'gesture-grabbed' : ''}`}
          style={{ left: `${rodX}%` }}
          onPointerDown={startMouseDrag}
          role="slider"
          aria-label="拖曳帶電棒靠近或遠離"
          aria-valuenow={Math.round(rodX)}
          tabIndex={0}
        >
          <span className="rod-title">
            {rodSign < 0 ? '帶負電棒' : '帶正電棒'}
          </span>
          <div className="rod-signs">
            {Array.from({ length: rodSignCount }).map((_, i) => (
              <span key={i}>{rodSign < 0 ? '−' : '+'}</span>
            ))}
          </div>
          <small className="rod-hint">← 捏合／拖曳移動 →</small>
        </div>

        {/* Electron Transfer Flash in Contact Mode */}
        {contactFlash && (
          <div className="contact-transfer-badge">
            {rodSign < 0 ? 'e⁻ ──▶ 流入金屬體' : '◀── e⁻ 流出至正電棒'}
          </div>
        )}

        {/* Right Side: Electroscope OR Conductor Metal Sphere */}
        {subMode === 'electroscope' ? (
          <div className="electroscope-rig">
            <div className={`es-knob ${knobSignChar === '+' ? 'is-pos' : knobSignChar === '−' ? 'is-neg' : ''}`}>
              <span>金屬盤（{indState.nearEndChargeLabel}）</span>
              {knobSignChar && (
                <div className="es-knob-signs">
                  <span>{knobSignChar}</span>
                  <span>{knobSignChar}</span>
                  <span>{knobSignChar}</span>
                </div>
              )}
              {grounded && <div className="es-ground-tag">⏚ 接地導通中</div>}
            </div>
            <div className="es-stem" />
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
            <div className="metal-sphere-row">
              <div
                className={`metal-sphere ${indState.sphereNetCharge > 0 ? 'net-pos' : indState.sphereNetCharge < 0 ? 'net-neg' : 'net-neutral'}`}
              >
                {/* Near / Far region labels */}
                {settings.showLabels && (
                  <>
                    <span className="end-badge near">近端：{indState.nearEndChargeLabel}</span>
                    <span className="end-badge far">遠端：{indState.farEndChargeLabel}</span>
                  </>
                )}

                {/* Fixed positive lattice ions */}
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

                {/* Mobile free electrons */}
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

              {/* Side-mounted Grounding Wire visual (never shifts sphere vertically!) */}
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
                </div>
              )}
            </div>
            <div className="insulating-stand">絕緣底座</div>
          </div>
        )}
      </section>

      {/* Bottom Controls & Readout Cards (Fixed position — never causes stage jump!) */}
      <div className="force-bottom-grid">
        <div className="glass-card slider-controls-grid">
          <label className="range-field">
            <span>帶電棒距離控制（靠近程度：{Math.round(proximity * 100)}%）：</span>
            <input
              type="range"
              min={10}
              max={maxRodX}
              value={Math.round(rodX)}
              onChange={(e) => setRodX(Number(e.target.value))}
            />
          </label>
          <div className="quick-jump-row">
            <button type="button" className="secondary-btn" onClick={() => setRodX(12)} data-gesture-clickable="true">
              移開帶電棒
            </button>
            <button type="button" className="primary-btn" onClick={() => setRodX(maxRodX)} data-gesture-clickable="true">
              {subMode === 'contact'
                ? '接觸金屬球'
                : subMode === 'electroscope'
                  ? '靠近／接觸金屬盤'
                  : '靠近金屬球'}
            </button>
            {(subMode === 'grounding' || subMode === 'electroscope') && (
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
            {subMode === 'induction' && proximity > 0.25 && (
              <span className="muted-hint">
                近端異性吸引力（{indState.nearForceStrength}）&gt; 遠端同性排斥力（{indState.farForceStrength}）→ 淨吸引力 {indState.netAttractionStrength}
              </span>
            )}
          </div>
          <p className="muted-hint">
            {subMode === 'induction' && '無接觸、無接地時，電子僅在金屬球內部重新分布，總電荷恆為 0；移開帶電棒後電子恢復均勻分布。'}
            {subMode === 'grounding' && '接地感應起電關鍵順序：①帶電棒靠近 → ②遠端接地 → ③先移開手指再移開棒子，球帶異性電（若先移開棒子再移開手指則恢復電中性）。'}
            {subMode === 'contact' && '接觸起電時，電子直接於兩物體間轉移，分開後金屬球會獲得與帶電棒「相同」的電性。'}
            {subMode === 'electroscope' && '帶電棒靠近金屬盤時發生感應使兩箔同電相斥張開；接觸後持久帶電，此時可切換正／負棒測試張角變大或變小，或按接地使金箔閉合！'}
          </p>
        </div>
      </div>
    </div>
  )
}

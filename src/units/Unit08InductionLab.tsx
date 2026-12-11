import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bolt, Hand, RotateCcw, Sparkles, Zap } from 'lucide-react'
import { computeInductionState, formatSignedCharge } from '../data/scienceModels'
import { isDoubleTap } from '../components/atomInteractionMath'
import { useGesture } from '../gesture/GestureContext'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit08Props {
  settings: TeacherSettings
  resetSignal: number
}

type SubLabMode = 'induction' | 'grounding' | 'contact' | 'electroscope' | 'insulator'

export function Unit08InductionLab({ settings, resetSignal }: Unit08Props) {
  const [subMode, setSubMode] = useState<SubLabMode>('induction')
  const [rodSign, setRodSign] = useState<-1 | 1>(-1)
  const [rodX, setRodX] = useState(18) // percent 10..44 (44 = touches sphere)
  const [grounded, setGrounded] = useState(false)
  const [retainedCharge, setRetainedCharge] = useState(0)
  const [hasTouched, setHasTouched] = useState(false)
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
    if (showToast) {
      setResetToast(true)
      window.setTimeout(() => setResetToast(false), 900)
    }
  }, [])

  useEffect(() => {
    resetAll(false)
  }, [resetSignal, subMode, resetAll])

  const maxRodX = subMode === 'contact' ? 45 : 40
  const proximity = Math.max(0, Math.min(1, (rodX - 12) / (maxRodX - 12)))

  // Lock induced charge if grounding is removed while rod is still close, or contact occurs
  useEffect(() => {
    if (subMode === 'contact' && proximity > 0.92 && !hasTouched) {
      setHasTouched(true)
      setRetainedCharge(rodSign > 0 ? 4 : -4)
    }
  }, [subMode, proximity, hasTouched, rodSign])

  const toggleGround = () => {
    if (!grounded) {
      setGrounded(true)
      if (proximity > 0.25) {
        setRetainedCharge(rodSign > 0 ? -Math.round(proximity * 4) : Math.round(proximity * 4))
      }
    } else {
      // Removing ground locks the current induced net charge on the sphere!
      setGrounded(false)
    }
  }

  const indState = useMemo(
    () =>
      computeInductionState({
        rodCharge: rodSign * 6,
        proximity,
        grounded,
        touched: subMode === 'contact' && hasTouched,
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

  return (
    <div className="unit-layout unit-induction">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>08 靜電感應與靜電吸引</h2>
          <p>拖曳帶電棒靠近中性金屬球：觀察自由電子重新分布、正離子固定不動，以及為何帶電體能吸引中性物體。</p>
        </div>

        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${rodSign < 0 ? 'is-active' : ''}`}
            onClick={() => { setRodSign(-1); resetAll() }}
            data-gesture-clickable="true"
          >
            使用負電塑膠棒（−）
          </button>
          <button
            type="button"
            className={`pill-btn ${rodSign > 0 ? 'is-active' : ''}`}
            onClick={() => { setRodSign(1); resetAll() }}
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

      {/* Sub-lab selector (P0 Core + P2 Advanced Extensions cleanly separated) */}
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
        <button type="button" className={`preset-chip ${subMode === 'insulator' ? 'active' : ''}`} onClick={() => setSubMode('insulator')} data-gesture-clickable="true">
          <Sparkles size={13} /> 進階：梳子吸紙屑（絕緣體極化）
        </button>
      </div>

      {/* Main Interactive Stage */}
      <section
        ref={stageRef}
        className="glass-card induction-stage"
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
            {subMode === 'insulator' ? '帶電塑膠梳' : rodSign < 0 ? '帶負電棒' : '帶正電棒'}
          </span>
          <div className="rod-signs">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i}>{rodSign < 0 ? '−' : '+'}</span>
            ))}
          </div>
          <small className="rod-hint">← 捏合／拖曳移動 →</small>
        </div>

        {/* Right Side: Conductor Sphere OR Electroscope OR Polarized Paper Scraps */}
        {subMode === 'insulator' ? (
          <div className="insulator-paper-arena">
            <div className="insulator-caption">
              <strong>中性紙屑（絕緣體極化模型）</strong>
              <p>絕緣體內沒有自由移動的電子！帶電梳靠近時，分子內正負電荷僅在「原位微小偏移（極化）」，近端呈現異性電而被吸引。</p>
            </div>
            <div
              className="paper-scrap-box"
              style={{ transform: `translateX(${-proximity * 24}px)` }}
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="dipole-molecule"
                  style={{
                    transform: `rotate(${rodSign < 0 ? 0 : 180}deg) scaleX(${1 + proximity * 0.18})`,
                  }}
                >
                  <span className="dipole-pos">+</span>
                  <span className="dipole-neg">−</span>
                </div>
              ))}
            </div>
            {proximity > 0.35 && (
              <div className="near-far-callout">
                紙屑整體仍為電中性，因近端異性電較靠近帶電梳 → 產生淨靜電吸引力！
              </div>
            )}
          </div>
        ) : subMode === 'electroscope' ? (
          <div className="electroscope-rig">
            <div className="es-knob">
              <span>金屬球（{indState.nearEndChargeLabel}）</span>
            </div>
            <div className="es-stem" />
            <div className="es-glass">
              <div
                className="es-leaf left"
                style={{ transform: `rotate(${indState.electroscopeAngleDeg}deg)` }}
              />
              <div
                className="es-leaf right"
                style={{ transform: `rotate(${-indState.electroscopeAngleDeg}deg)` }}
              />
              <div className="es-angle-readout">金箔張角：{indState.electroscopeAngleDeg}°</div>
            </div>
          </div>
        ) : (
          <div className="metal-sphere-rig">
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
            <div className="insulating-stand">絕緣底座</div>

            {/* Grounding wire visual for grounding mode */}
            {subMode === 'grounding' && (
              <div className={`ground-wire ${grounded ? 'connected' : ''}`}>
                <button
                  type="button"
                  className={`pill-btn ${grounded ? 'is-gold-active' : ''}`}
                  onClick={toggleGround}
                  data-gesture-clickable="true"
                >
                  <Hand size={15} />
                  {grounded ? '手指接地中（點擊移開手指）' : '點擊以手指接觸遠端接地'}
                </button>
                {grounded && (
                  <small>
                    {rodSign < 0
                      ? '遠端多餘電子正流向大地 →'
                      : '← 大地提供電子中和遠端正電'}
                  </small>
                )}
              </div>
            )}

            {/* Near vs Far Force Explanation Arrows */}
            {subMode === 'induction' && proximity > 0.25 && (
              <div className="near-far-force-box">
                <div className="nf-row attract">
                  <span>近端異性吸引力（距離近）</span>
                  <strong>強（{indState.nearForceStrength}）◀──</strong>
                </div>
                <div className="nf-row repel">
                  <span>遠端同性排斥力（距離遠）</span>
                  <strong>弱（{indState.farForceStrength}）──▶</strong>
                </div>
                <div className="nf-row net">
                  <span>合力結果（為何能吸引中性球）</span>
                  <strong>淨吸引力 {indState.netAttractionStrength} ◀</strong>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Slider Control & Readout Cards */}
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
              移開帶電棒（恢復均勻）
            </button>
            <button type="button" className="primary-btn" onClick={() => setRodX(maxRodX)} data-gesture-clickable="true">
              {subMode === 'contact' ? '接觸金屬球' : '靠近金屬球'}
            </button>
          </div>
        </div>

        <div className="glass-card cons-card">
          <h4>金屬球即時電荷狀態</h4>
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
            {subMode === 'grounding' && '接地感應起電三步驟：①帶電棒靠近 → ②遠端接地 → ③先斷開接地再移開帶電棒，金屬球帶異性電！'}
            {subMode === 'contact' && '接觸起電時，電子直接由高電子密度端流向低電子密度端，使金屬球獲得與帶電棒相同的電性。'}
            {subMode === 'electroscope' && '驗電器金屬球發生靜電感應時，兩片金箔帶同種電荷而互相排斥張開。'}
            {subMode === 'insulator' && '絕緣體不可套用金屬自由電子模型；紙屑內的束縛電子僅發生原子／分子層級的局部極化位移。'}
          </p>
        </div>
      </div>
    </div>
  )
}

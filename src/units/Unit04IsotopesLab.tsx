import { useEffect, useMemo, useRef, useState } from 'react'
import { Columns2, Minus, Plus, ShieldAlert, ShieldCheck } from 'lucide-react'
import { ISOTOPE_GROUPS } from '../data/scienceModels'
import { AtomModelCanvas } from '../components/AtomModelCanvas'
import { AtomicSymbolBadge } from '../components/AtomicSymbolBadge'
import { useGesture } from '../gesture/GestureContext'
import type { IsotopeData, TeacherSettings } from '../types/chargeSpace'

interface Unit04Props {
  settings: TeacherSettings
  resetSignal: number
}

export function Unit04IsotopesLab({ settings, resetSignal }: Unit04Props) {
  const [groupIndex, setGroupIndex] = useState(1) // Default Carbon (C-12 / C-13 / C-14)
  const [primaryIdx, setPrimaryIdx] = useState(0)
  const [compareIdx, setCompareIdx] = useState(2)
  const [compareMode, setCompareMode] = useState(true)

  const group = ISOTOPE_GROUPS[groupIndex] ?? ISOTOPE_GROUPS[1]
  const primary: IsotopeData = group.isotopes[Math.min(primaryIdx, group.isotopes.length - 1)]
  const secondary: IsotopeData = group.isotopes[Math.min(compareIdx, group.isotopes.length - 1)]

  const { registerDraggable, hoveredIds, grabbedIds, triggerSuccessPulse } = useGesture()
  const neutronKnobRef = useRef<HTMLButtonElement | null>(null)
  const dragStartXRef = useRef<number | null>(null)

  useEffect(() => {
    setGroupIndex(1)
    setPrimaryIdx(0)
    setCompareIdx(2)
    setCompareMode(true)
  }, [resetSignal])

  const stepIsotope = (delta: number) => {
    setPrimaryIdx((cur) => Math.max(0, Math.min(group.isotopes.length - 1, cur + delta)))
  }

  // Register gold-gesture draggable neutron switcher (moves only across valid curated isotopes!)
  useEffect(() => {
    return registerDraggable({
      id: 'isotope-neutron-switcher',
      getRect: () => neutronKnobRef.current?.getBoundingClientRect() ?? null,
      onGrabStart: (_handId, pt) => {
        dragStartXRef.current = pt.x
      },
      onDragMove: (_handId, pt) => {
        if (dragStartXRef.current === null) return
        const dx = pt.x - dragStartXRef.current
        if (dx > 55) {
          dragStartXRef.current = pt.x
          stepIsotope(1)
          triggerSuccessPulse(pt.x, pt.y)
        } else if (dx < -55) {
          dragStartXRef.current = pt.x
          stepIsotope(-1)
          triggerSuccessPulse(pt.x, pt.y)
        }
      },
      onGrabEnd: () => {
        dragStartXRef.current = null
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerDraggable, group.isotopes.length, triggerSuccessPulse])

  const diffRows = useMemo(
    () => [
      { label: '質子數（決定元素）', a: primary.protons, b: secondary.protons, same: primary.protons === secondary.protons },
      { label: '中子數', a: primary.neutrons, b: secondary.neutrons, same: primary.neutrons === secondary.neutrons },
      { label: '質量數 A（質子＋中子）', a: primary.massNumber, b: secondary.massNumber, same: primary.massNumber === secondary.massNumber },
      { label: '中性原子電子數', a: primary.protons, b: secondary.protons, same: true },
      { label: '元素種類', a: `${group.nameZh} (${group.symbol})`, b: `${group.nameZh} (${group.symbol})`, same: true },
    ],
    [primary, secondary, group],
  )

  return (
    <div className="unit-layout unit-isotopes">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>04 同位素實驗室</h2>
          <p>同一種元素的不同同位素：質子數相同、中子數不同、質量數不同，元素種類不變。</p>
        </div>

        <div className="control-strip">
          {ISOTOPE_GROUPS.map((g, idx) => (
            <button
              key={g.symbol}
              type="button"
              className={`pill-btn ${idx === groupIndex ? 'is-active' : ''}`}
              onClick={() => {
                setGroupIndex(idx)
                setPrimaryIdx(0)
                setCompareIdx(g.isotopes.length - 1)
              }}
              data-gesture-clickable="true"
            >
              {g.nameZh}（{g.symbol}）
            </button>
          ))}
          <button
            type="button"
            className={`pill-btn ${compareMode ? 'is-gold-active' : ''}`}
            onClick={() => setCompareMode((v) => !v)}
            data-gesture-clickable="true"
          >
            <Columns2 size={15} />
            {compareMode ? '並排比較：開' : '切換並排比較'}
          </button>
        </div>
      </div>

      {/* Neutron Gold-Gesture / Button Switcher */}
      <div className="isotope-switcher-bar glass-card">
        <div className="switcher-controls">
          <button
            type="button"
            className="pill-btn"
            disabled={primaryIdx <= 0}
            onClick={() => stepIsotope(-1)}
            data-gesture-clickable="true"
          >
            <Minus size={15} />
            切換較少中子核種
          </button>

          <button
            ref={neutronKnobRef}
            type="button"
            className={`neutron-gesture-knob ${hoveredIds.has('isotope-neutron-switcher') ? 'gesture-hover' : ''} ${grabbedIds.has('isotope-neutron-switcher') ? 'gesture-grabbed' : ''}`}
            onClick={() => stepIsotope(primaryIdx < group.isotopes.length - 1 ? 1 : -primaryIdx)}
            title="可用金色手勢捏合左右拖曳切換已建置的有效同位素"
            data-gesture-clickable="true"
          >
            <span className="particle-dot neutron">0</span>
            <span>金色手勢捏合左右滑動切換有效同位素（目前：{primary.nameZh}）</span>
          </button>

          <button
            type="button"
            className="pill-btn"
            disabled={primaryIdx >= group.isotopes.length - 1}
            onClick={() => stepIsotope(1)}
            data-gesture-clickable="true"
          >
            <Plus size={15} />
            切換較多中子核種
          </button>
        </div>
        <p className="scientific-caveat">
          教學說明：此處增減中子僅用於「比較自然界已建置之有效核種」，一般化學反應不會改變原子核內質子或中子數量。
        </p>
      </div>

      {/* Isotope Cards Grid */}
      <div className={`isotope-compare-grid ${compareMode ? 'two-col' : 'one-col'}`}>
        {[
          { iso: primary, slot: 'A', idx: primaryIdx, onPick: setPrimaryIdx },
          ...(compareMode ? [{ iso: secondary, slot: 'B', idx: compareIdx, onPick: setCompareIdx }] : []),
        ].map(({ iso, slot, idx, onPick }) => (
          <section key={slot} className="glass-card isotope-card">
            <div className="isotope-card-top">
              <div className="iso-tab-group">
                {group.isotopes.map((opt, oIdx) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`preset-chip ${oIdx === idx ? 'active' : ''}`}
                    onClick={() => onPick(oIdx)}
                    data-gesture-clickable="true"
                  >
                    {opt.nameZh}
                  </button>
                ))}
              </div>
              <span className={`stability-badge ${iso.isStable ? 'stable' : 'radioactive'}`}>
                {iso.isStable ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
                {iso.isStable ? '穩定同位素' : '放射性（不穩定核種）'}
              </span>
            </div>

            <div className="iso-visual-row">
              <AtomicSymbolBadge
                massNumber={iso.massNumber}
                atomicNumber={iso.z}
                symbol={iso.symbol}
                charge={0}
                interactive={false}
                size="md"
              />
              <div className="iso-counts">
                <div className="count-pill proton">質子 +：{iso.protons}</div>
                <div className="count-pill neutron">中子 0：{iso.neutrons}</div>
                <div className="count-pill electron">電子 −：{iso.protons}</div>
                {iso.abundancePercent !== undefined && (
                  <small className="abundance-note">自然界存在比例：約 {iso.abundancePercent}%</small>
                )}
              </div>
            </div>

            {settings.showAtomModel && (
              <div className="iso-model-wrap">
                <AtomModelCanvas
                  protons={iso.protons}
                  neutrons={iso.neutrons}
                  electrons={iso.protons}
                  viewMode={settings.atomViewMode}
                  showLabels={false}
                  nucleusExpanded
                  autoRotate={!settings.isPaused}
                  animationSpeed={settings.animationSpeed}
                  compact
                  ecoMode={settings.performanceMode === 'eco'}
                />
              </div>
            )}

            <p className="iso-summary">{iso.summaryZh}</p>
            {iso.halfLifeNote && <div className="callout-box callout-warn">{iso.halfLifeNote}</div>}
          </section>
        ))}
      </div>

      {/* Side-by-Side Comparison Diff Table */}
      {compareMode && (
        <section className="glass-card iso-diff-card">
          <h3>並排比較重點：{primary.nameZh} vs {secondary.nameZh}</h3>
          <div className="iso-diff-table">
            <div className="diff-row diff-head">
              <span>比較項目</span>
              <span>{primary.nameZh}</span>
              <span>{secondary.nameZh}</span>
              <span>結論</span>
            </div>
            {diffRows.map((row) => (
              <div key={row.label} className={`diff-row ${row.same ? 'is-same' : 'is-diff'}`}>
                <span>{row.label}</span>
                <strong>{row.a}</strong>
                <strong>{row.b}</strong>
                <span className={`diff-tag ${row.same ? 'same' : 'diff'}`}>
                  {row.same ? '相同' : '不同'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

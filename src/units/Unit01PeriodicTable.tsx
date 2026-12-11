import { useEffect, useMemo, useState } from 'react'
import { ChevronUp, LayoutGrid, Play, RotateCcw, Search, Sparkles, Square, Table2, X } from 'lucide-react'
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS_ZH,
  ELEMENTS,
  formatAtomicWeightDisplay,
  getElementByZ,
  searchElements,
} from '../data/elements'
import { calculateParticles } from '../data/scienceModels'
import { AtomModelCanvas } from '../components/AtomModelCanvas'
import type { ElementData, TeacherSettings, UnitId } from '../types/chargeSpace'

interface Unit01Props {
  selectedZ: number
  onSelectZ: (z: number) => void
  onNavigateUnit: (unit: UnitId) => void
  settings: TeacherSettings
  resetSignal: number
}

const KEY_ELEMENTS = ELEMENTS.filter((e) => e.isJuniorHighKey)

export function Unit01PeriodicTable({
  selectedZ,
  onSelectZ,
  onNavigateUnit,
  settings,
  resetSignal,
}: Unit01Props) {
  const [keyOnlyHighlight, setKeyOnlyHighlight] = useState(true)
  const [tableView, setTableView] = useState<'standard' | 'key-grid'>('standard')
  const [searchQuery, setSearchQuery] = useState('')
  const [activePeriod, setActivePeriod] = useState<number | null>(null)
  const [activeGroup, setActiveGroup] = useState<number | null>(null)
  const [zFocusNote, setZFocusNote] = useState(false)
  const [tourRunning, setTourRunning] = useState(false)
  const [tourZ, setTourZ] = useState<number | null>(null)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)

  useEffect(() => {
    setSearchQuery('')
    setActivePeriod(null)
    setActiveGroup(null)
    setZFocusNote(false)
    setTourRunning(false)
    setTourZ(null)
    setMobileSheetOpen(false)
  }, [resetSignal])

  // Atomic number sequence tour animation
  useEffect(() => {
    if (!tourRunning || settings.isPaused) return
    const intervalMs = Math.max(120, Math.round(420 / Math.max(0.25, settings.animationSpeed)))
    const timer = window.setInterval(() => {
      setTourZ((prev) => {
        const next = prev === null ? 1 : prev >= 20 ? 1 : prev + 1
        onSelectZ(next)
        return next
      })
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [tourRunning, settings.isPaused, settings.animationSpeed, onSelectZ])

  const selectedElement: ElementData = useMemo(() => getElementByZ(selectedZ), [selectedZ])
  const searchMatches = useMemo(() => {
    if (!searchQuery.trim()) return null
    return new Set(searchElements(searchQuery).map((e) => e.z))
  }, [searchQuery])

  const representativeSummary = useMemo(
    () => calculateParticles(selectedElement.z, selectedElement.representativeMassNumber, 0),
    [selectedElement],
  )

  const handleSelectElement = (z: number) => {
    setTourRunning(false)
    setTourZ(null)
    onSelectZ(z)
    if (typeof window !== 'undefined' && window.innerWidth <= 820) {
      setMobileSheetOpen(true)
    }
  }

  const isCellHighlighted = (el: ElementData) => {
    if (searchMatches) return searchMatches.has(el.z)
    if (activePeriod !== null && el.period !== activePeriod) return false
    if (activeGroup !== null && el.group !== activeGroup) return false
    if (keyOnlyHighlight && !el.isJuniorHighKey) return false
    return true
  }

  const filteredKeyElements = useMemo(() => {
    if (!searchMatches) return KEY_ELEMENTS
    return ELEMENTS.filter((el) => searchMatches.has(el.z))
  }, [searchMatches])

  const inspectorBody = (
    <>
      <div className="inspector-header">
        <div className="inspector-badge" style={{ borderColor: CATEGORY_COLORS[selectedElement.category] }}>
          <button
            type="button"
            className={`inspector-z-btn ${zFocusNote ? 'active' : ''}`}
            onClick={() => setZFocusNote((v) => !v)}
            title="點選原子序查看科學意義"
            data-gesture-clickable="true"
          >
            Z = {selectedElement.z}
          </button>
          <div className="inspector-symbol">{selectedElement.symbol}</div>
          <div className="inspector-zh">{selectedElement.nameZh}</div>
          <div className="inspector-en">{selectedElement.nameEn}</div>
        </div>

        <div className="inspector-meta">
          <div className="meta-row">
            <span>分類</span>
            <strong>{CATEGORY_LABELS_ZH[selectedElement.category]}</strong>
          </div>
          <div className="meta-row">
            <span>位置</span>
            <strong>
              第 {selectedElement.period} 週期・{selectedElement.group ? `第 ${selectedElement.group} 族` : 'f 區（鑭／錒系）'}
            </strong>
          </div>
          <div className="meta-row">
            <span>{selectedElement.standardAtomicWeight ? '標準原子量' : '較穩定同位素質量數'}</span>
            <strong>{formatAtomicWeightDisplay(selectedElement)}</strong>
          </div>
          <div className="meta-row">
            <span>代表性同位素</span>
            <strong>
              {selectedElement.nameZh}-{selectedElement.representativeMassNumber}（質量數 {selectedElement.representativeMassNumber}）
            </strong>
          </div>
        </div>
      </div>

      {zFocusNote && (
        <div className="callout-box callout-proton">
          <strong>原子序 Z = {selectedElement.z} ＝ 原子核內質子數（{selectedElement.z} 個質子）</strong>
          <p>質子數唯一決定元素種類！只要原子核有 {selectedElement.z} 個質子，它就一定是「{selectedElement.nameZh}」元素。</p>
        </div>
      )}

      {!selectedElement.standardAtomicWeight && (
        <div className="callout-box callout-info">
          <strong>為何標示為 [{selectedElement.representativeMassNumber}]？</strong>
          <p>此元素具放射性且自然界無固定同位素組成，故無標準原子量，方括號代表其較長壽命或常見同位素的質量數。</p>
        </div>
      )}

      <div className="callout-box callout-concept">
        <strong>重要觀念區分：</strong>
        原子序（質子數）≠ 質量數（單一核種的質子＋中子）≠ 平均原子量（自然界各同位素加權平均）。計算中子數必須依指定同位素的質量數，不可將平均原子量直接四捨五入！
      </div>

      {selectedElement.noteZh && <p className="element-note">{selectedElement.noteZh}</p>}

      {settings.showAtomModel && (
        <div className="inspector-atom-preview">
          <div className="preview-header">
            <span>
              {selectedElement.z <= 20
                ? `互動原子模型（${selectedElement.nameZh}-${selectedElement.representativeMassNumber} 電中性）`
                : `代表核種示意（前 20 號提供完整互動電子殼層）`}
            </span>
            <span className="charge-chip neutral">電中性 0</span>
          </div>
          {selectedElement.z <= 20 ? (
            <div className="mini-atom-box">
              <AtomModelCanvas
                protons={representativeSummary.protons}
                neutrons={representativeSummary.neutrons}
                electrons={representativeSummary.electrons}
                viewMode={settings.atomViewMode}
                showLabels={false}
                autoRotate={!settings.isPaused}
                animationSpeed={settings.animationSpeed}
                compact
                ecoMode={settings.performanceMode === 'eco'}
              />
            </div>
          ) : (
            <div className="heavy-element-counts">
              <div className="count-pill proton">質子 +：{representativeSummary.protons}</div>
              <div className="count-pill neutron">代表中子 0：{representativeSummary.neutrons}</div>
              <div className="count-pill electron">中性電子 −：{representativeSummary.electrons}</div>
            </div>
          )}
        </div>
      )}

      <div className="inspector-actions">
        <button
          type="button"
          className="primary-btn"
          onClick={() => {
            setMobileSheetOpen(false)
            if (selectedElement.z > 20) onSelectZ(11)
            onNavigateUnit('atom')
          }}
          data-gesture-clickable="true"
        >
          {selectedElement.z <= 20 ? `前往原子結構觀察 ${selectedElement.nameZh}` : '前往前 20 號原子結構實驗室'}
        </button>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => {
            setMobileSheetOpen(false)
            onNavigateUnit('symbol')
          }}
          data-gesture-clickable="true"
        >
          前往原子符號判讀
        </button>
      </div>
    </>
  )

  return (
    <div className="unit-layout unit-periodic">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>01 互動式元素週期表</h2>
          <p>週期表依「原子序（質子數）」由小到大排列；橫列為週期，直欄為族。</p>
        </div>

        <div className="periodic-controls">
          <div className="search-input-wrap">
            <Search size={16} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋名稱、符號或原子序（如 Na、鈉、11）"
              aria-label="搜尋元素"
            />
          </div>

          <button
            type="button"
            className={`pill-btn ${tableView === 'key-grid' ? 'is-gold-active' : ''}`}
            onClick={() => setTableView((v) => (v === 'standard' ? 'key-grid' : 'standard'))}
            data-gesture-clickable="true"
          >
            {tableView === 'standard' ? <LayoutGrid size={15} /> : <Table2 size={15} />}
            {tableView === 'standard' ? '重點速選格' : '標準 18 族表'}
          </button>

          {tableView === 'standard' && (
            <button
              type="button"
              className={`pill-btn ${keyOnlyHighlight ? 'is-active' : ''}`}
              onClick={() => setKeyOnlyHighlight((v) => !v)}
              data-gesture-clickable="true"
            >
              <Sparkles size={15} />
              {keyOnlyHighlight ? '國中重點模式：開' : '顯示全部 118 元素'}
            </button>
          )}

          <button
            type="button"
            className={`pill-btn ${tourRunning ? 'is-gold-active' : ''}`}
            onClick={() => {
              if (tourRunning) {
                setTourRunning(false)
                setTourZ(null)
              } else {
                setTableView('standard')
                setTourZ(1)
                onSelectZ(1)
                setTourRunning(true)
              }
            }}
            data-gesture-clickable="true"
          >
            {tourRunning ? <Square size={14} /> : <Play size={14} />}
            {tourRunning ? `導引中 (Z=${tourZ ?? 1})` : '原子序排列導引'}
          </button>

          {(activePeriod !== null || activeGroup !== null || searchQuery) && (
            <button
              type="button"
              className="pill-btn"
              onClick={() => {
                setActivePeriod(null)
                setActiveGroup(null)
                setSearchQuery('')
              }}
              data-gesture-clickable="true"
            >
              <RotateCcw size={14} />
              清除篩選
            </button>
          )}
        </div>
      </div>

      <div className="periodic-main-split">
        {/* Left/Main: Standard 18-Group Periodic Table OR Mobile-friendly Key Quick Grid */}
        <section className="periodic-table-panel glass-card" aria-label="118 元素標準 18 族週期表">
          {tableView === 'key-grid' ? (
            <div className="pt-key-grid-wrap">
              <div className="pt-key-grid-note">
                國中重點速選（前 20 號＋鐵、銅、鋅、銀、金、汞）｜隨時可切回「標準 18 族表」查看完整排列關係
              </div>
              <div className="pt-key-grid">
                {filteredKeyElements.map((el) => {
                  const isSelected = el.z === selectedZ
                  const accent = CATEGORY_COLORS[el.category]
                  return (
                    <button
                      key={el.z}
                      type="button"
                      className={`pt-key-card ${isSelected ? 'is-selected' : ''}`}
                      style={{ ['--cat-color' as string]: accent }}
                      onClick={() => handleSelectElement(el.z)}
                      data-gesture-clickable="true"
                    >
                      <span className="pt-key-z">
                        {el.z}・P{el.period}/G{el.group ?? 'f'}
                      </span>
                      <strong className="pt-key-sym">{el.symbol}</strong>
                      <span className="pt-key-name">{el.nameZh}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="periodic-scroll-hint">
                ← 可於表內左右滑動查看 18 族（左側週期列已固定）→
              </div>
              <div className="periodic-scroll-wrap">
                <div className="periodic-grid">
                  {/* Group headers (1..18) */}
                  <div className="pt-corner-label">週期＼族</div>
                  {Array.from({ length: 18 }, (_, idx) => idx + 1).map((g) => (
                    <button
                      key={`g-${g}`}
                      type="button"
                      className={`pt-axis-btn pt-group-btn ${activeGroup === g ? 'active' : ''}`}
                      style={{ gridRow: 1, gridColumn: g + 1 }}
                      onClick={() => setActiveGroup((cur) => (cur === g ? null : g))}
                      title={`點選突出第 ${g} 族（直欄）`}
                      data-gesture-clickable="true"
                    >
                      {g}
                    </button>
                  ))}

                  {/* Period headers (1..7) — sticky left on mobile scroll */}
                  {Array.from({ length: 7 }, (_, idx) => idx + 1).map((p) => (
                    <button
                      key={`p-${p}`}
                      type="button"
                      className={`pt-axis-btn pt-period-btn ${activePeriod === p ? 'active' : ''}`}
                      style={{ gridRow: p + 1, gridColumn: 1 }}
                      onClick={() => setActivePeriod((cur) => (cur === p ? null : p))}
                      title={`點選突出第 ${p} 週期（橫列）`}
                      data-gesture-clickable="true"
                    >
                      {p}
                    </button>
                  ))}

                  {/* Lanthanide & Actinide placeholders in Group 3 */}
                  <button
                    type="button"
                    className="pt-fblock-placeholder"
                    style={{ gridRow: 7, gridColumn: 4 }}
                    onClick={() => handleSelectElement(57)}
                    data-gesture-clickable="true"
                  >
                    <span>57–71</span>
                    <small>鑭系</small>
                  </button>
                  <button
                    type="button"
                    className="pt-fblock-placeholder"
                    style={{ gridRow: 8, gridColumn: 4 }}
                    onClick={() => handleSelectElement(89)}
                    data-gesture-clickable="true"
                  >
                    <span>89–103</span>
                    <small>錒系</small>
                  </button>

                  {/* f-block row labels */}
                  <div className="pt-fblock-row-label" style={{ gridRow: 10, gridColumn: '2 / span 3' }}>
                    鑭系（第 6 週期）
                  </div>
                  <div className="pt-fblock-row-label" style={{ gridRow: 11, gridColumn: '2 / span 3' }}>
                    錒系（第 7 週期）
                  </div>

                  {/* All 118 Element Cells */}
                  {ELEMENTS.map((el) => {
                    const highlighted = isCellHighlighted(el)
                    const isSelected = el.z === selectedZ
                    const isTouring = tourZ === el.z
                    const accent = CATEGORY_COLORS[el.category]
                    return (
                      <button
                        key={el.z}
                        type="button"
                        className={`pt-cell ${highlighted ? 'is-highlighted' : 'is-dimmed'} ${isSelected ? 'is-selected' : ''} ${isTouring ? 'is-touring' : ''} ${el.isJuniorHighKey ? 'is-key' : ''}`}
                        style={{
                          gridRow: el.gridRow + 1,
                          gridColumn: el.gridCol + 1,
                          ['--cat-color' as string]: accent,
                        }}
                        onClick={() => handleSelectElement(el.z)}
                        title={`${el.z} ${el.nameZh} (${el.symbol}) — ${CATEGORY_LABELS_ZH[el.category]}`}
                        data-gesture-clickable="true"
                      >
                        <span className="pt-cell-z">{el.z}</span>
                        <strong className="pt-cell-sym">{el.symbol}</strong>
                        <span className="pt-cell-name">{el.nameZh}</span>
                        <span className="pt-cell-weight">{formatAtomicWeightDisplay(el)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          )}

          <div className="pt-legend">
            {Object.entries(CATEGORY_LABELS_ZH).map(([cat, label]) => (
              <span key={cat} className="pt-legend-item">
                <i style={{ backgroundColor: CATEGORY_COLORS[cat as ElementData['category']] }} />
                {label}
              </span>
            ))}
          </div>

          {/* Compact Mobile Quick-Open Pill to summon Bottom Sheet */}
          <button
            type="button"
            className="mobile-inspector-trigger"
            onClick={() => setMobileSheetOpen(true)}
            data-gesture-clickable="true"
          >
            <span className="mit-badge" style={{ borderColor: CATEGORY_COLORS[selectedElement.category] }}>
              {selectedElement.z} {selectedElement.symbol}
            </span>
            <span className="mit-text">
              <strong>{selectedElement.nameZh}</strong>・第 {selectedElement.period} 週期
              {selectedElement.group ? ` 第 ${selectedElement.group} 族` : ' f 區'}
            </span>
            <span className="mit-action">
              詳情與 3D 模型 <ChevronUp size={15} />
            </span>
          </button>
        </section>

        {/* Desktop Side Inspector (unchanged on >820px; hidden inline on <=820px in favor of Bottom Sheet) */}
        <aside className="periodic-inspector glass-card desktop-only-inspector">
          {inspectorBody}
        </aside>
      </div>

      {/* Mobile Bottom Sheet Drawer (<=820px) */}
      {mobileSheetOpen && (
        <div
          className="mobile-sheet-backdrop"
          onClick={() => setMobileSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedElement.nameZh} 元素詳情`}
        >
          <div
            className="mobile-sheet-drawer glass-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mobile-sheet-bar">
              <div className="mobile-sheet-handle" />
              <div className="mobile-sheet-head">
                <strong>
                  {selectedElement.z} {selectedElement.nameZh}（{selectedElement.symbol}）
                </strong>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="關閉元素詳情"
                >
                  <X size={16} /> 收合
                </button>
              </div>
            </div>
            <div className="mobile-sheet-content">{inspectorBody}</div>
          </div>
        </div>
      )}
    </div>
  )
}

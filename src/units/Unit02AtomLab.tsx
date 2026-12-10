import { useEffect, useMemo, useState } from 'react'
import { Box, Expand, Focus, Layers, Pause, Play, RotateCcw, Tag } from 'lucide-react'
import { ELEMENTS, getElementByZ } from '../data/elements'
import { calculateParticles } from '../data/scienceModels'
import { AtomModelCanvas, type InspectedParticle } from '../components/AtomModelCanvas'
import type { TeacherSettings, UnitId } from '../types/chargeSpace'

interface Unit02Props {
  selectedZ: number
  onSelectZ: (z: number) => void
  settings: TeacherSettings
  onUpdateSettings: (patch: Partial<TeacherSettings>) => void
  onNavigateUnit: (unit: UnitId) => void
  resetSignal: number
}

const FIRST_20 = ELEMENTS.filter((e) => e.z <= 20)

export function Unit02AtomLab({
  selectedZ,
  onSelectZ,
  settings,
  onUpdateSettings,
  onNavigateUnit,
  resetSignal,
}: Unit02Props) {
  const safeZ = selectedZ >= 1 && selectedZ <= 20 ? selectedZ : 6
  const element = useMemo(() => getElementByZ(safeZ), [safeZ])
  const summary = useMemo(
    () => calculateParticles(element.z, element.representativeMassNumber, 0),
    [element],
  )

  const [nucleusExpanded, setNucleusExpanded] = useState(false)
  const [nucleusZoom, setNucleusZoom] = useState(false)
  const [localPaused, setLocalPaused] = useState(false)
  const [localReset, setLocalReset] = useState(0)
  const [inspected, setInspected] = useState<InspectedParticle | null>(null)
  const [highlightRole, setHighlightRole] = useState<'none' | 'proton' | 'neutron' | 'electron' | 'nucleus'>('none')

  useEffect(() => {
    setNucleusExpanded(false)
    setNucleusZoom(false)
    setLocalPaused(false)
    setInspected(null)
    setHighlightRole('none')
    setLocalReset((r) => r + 1)
  }, [resetSignal])

  return (
    <div className="unit-layout unit-atom">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>02 原子結構實驗室</h2>
          <p>
            目前展示代表性電中性原子：<strong>{element.nameZh}-{element.representativeMassNumber}（{element.symbol}）</strong>
          </p>
        </div>
        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${settings.atomViewMode === '3d' ? 'is-active' : ''}`}
            onClick={() => onUpdateSettings({ atomViewMode: settings.atomViewMode === '3d' ? '2d' : '3d' })}
            data-gesture-clickable="true"
          >
            <Box size={15} />
            {settings.atomViewMode === '3d' ? '目前：3D 空間模型（切 2D）' : '目前：2D 數數模型（切 3D）'}
          </button>
          <button
            type="button"
            className={`pill-btn ${nucleusZoom ? 'is-active' : ''}`}
            onClick={() => setNucleusZoom((v) => !v)}
            data-gesture-clickable="true"
          >
            <Focus size={15} />
            放大原子核
          </button>
          <button
            type="button"
            className={`pill-btn ${nucleusExpanded ? 'is-active' : ''}`}
            onClick={() => setNucleusExpanded((v) => !v)}
            data-gesture-clickable="true"
          >
            <Expand size={15} />
            展開原子核
          </button>
          <button
            type="button"
            className={`pill-btn ${settings.showLabels ? 'is-active' : ''}`}
            onClick={() => onUpdateSettings({ showLabels: !settings.showLabels })}
            data-gesture-clickable="true"
          >
            <Tag size={15} />
            標籤：{settings.showLabels ? '開' : '關'}
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setLocalPaused((v) => !v)}
            data-gesture-clickable="true"
          >
            {localPaused || settings.isPaused ? <Play size={15} /> : <Pause size={15} />}
            {localPaused || settings.isPaused ? '繼續旋轉' : '暫停旋轉'}
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              setNucleusZoom(false)
              setNucleusExpanded(false)
              setHighlightRole('none')
              setLocalReset((r) => r + 1)
            }}
            data-gesture-clickable="true"
          >
            <RotateCcw size={15} />
            重設視角
          </button>
        </div>
      </div>

      {/* First 20 Elements Selector Ribbon */}
      <div className="element-ribbon glass-card" role="listbox" aria-label="前 20 號元素選擇">
        {FIRST_20.map((el) => (
          <button
            key={el.z}
            type="button"
            className={`ribbon-el-btn ${el.z === safeZ ? 'active' : ''}`}
            onClick={() => {
              onSelectZ(el.z)
              setInspected(null)
            }}
            data-gesture-clickable="true"
          >
            <small>{el.z}</small>
            <strong>{el.symbol}</strong>
            <span>{el.nameZh}</span>
          </button>
        ))}
      </div>

      <div className="lab-two-col">
        {/* Main Interactive 3D / 2D Stage */}
        <section className="stage-card glass-card">
          <AtomModelCanvas
            protons={summary.protons}
            neutrons={summary.neutrons}
            electrons={summary.electrons}
            viewMode={settings.atomViewMode}
            showLabels={settings.showLabels}
            nucleusExpanded={nucleusExpanded}
            nucleusZoom={nucleusZoom}
            autoRotate={!localPaused && !settings.isPaused}
            animationSpeed={settings.animationSpeed}
            highlightRole={highlightRole}
            resetSignal={localReset}
            ecoMode={settings.performanceMode === 'eco'}
            onSelectParticle={setInspected}
          />
        </section>

        {/* Data & Particle Inspector Panel */}
        <aside className="info-card glass-card">
          <div className="atom-big-header">
            <div className="atom-symbol-circle">{element.symbol}</div>
            <div>
              <h3>
                {element.nameZh}-{element.representativeMassNumber}
              </h3>
              <p>
                第 {element.period} 週期・第 {element.group} 族｜電中性原子
              </p>
            </div>
          </div>

          <div className="particle-stat-grid">
            <button
              type="button"
              className={`stat-box proton ${highlightRole === 'proton' ? 'is-focused' : ''}`}
              onClick={() => setHighlightRole((r) => (r === 'proton' ? 'none' : 'proton'))}
              data-gesture-clickable="true"
            >
              <span className="particle-dot proton">+</span>
              <div>
                <small>質子數（帶正電）</small>
                <strong>{summary.protons}</strong>
              </div>
            </button>
            <button
              type="button"
              className={`stat-box neutron ${highlightRole === 'neutron' ? 'is-focused' : ''}`}
              onClick={() => setHighlightRole((r) => (r === 'neutron' ? 'none' : 'neutron'))}
              data-gesture-clickable="true"
            >
              <span className="particle-dot neutron">0</span>
              <div>
                <small>中子數（電中性）</small>
                <strong>{summary.neutrons}</strong>
              </div>
            </button>
            <button
              type="button"
              className={`stat-box electron ${highlightRole === 'electron' ? 'is-focused' : ''}`}
              onClick={() => setHighlightRole((r) => (r === 'electron' ? 'none' : 'electron'))}
              data-gesture-clickable="true"
            >
              <span className="particle-dot electron">−</span>
              <div>
                <small>電子數（帶負電）</small>
                <strong>{summary.electrons}</strong>
              </div>
            </button>
          </div>

          <div className="kv-summary-grid">
            <div className="kv-tile">
              <span>原子序 Z</span>
              <strong>{summary.z}</strong>
            </div>
            <div className="kv-tile">
              <span>質量數 A</span>
              <strong>{summary.massNumber}</strong>
            </div>
            <div className="kv-tile neutral">
              <span>淨電荷</span>
              <strong>0（電中性）</strong>
            </div>
          </div>

          <div className="shell-config-box">
            <div className="shell-title">
              <Layers size={15} />
              <span>簡化電子殼層配置（K / L / M / N）</span>
            </div>
            <div className="shell-chips">
              {summary.shells.map((cnt, idx) => (
                <span key={idx} className="shell-chip">
                  {['K', 'L', 'M', 'N'][idx] ?? `第${idx + 1}層`}：<strong>{cnt}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="particle-inspector-box">
            <h4>粒子點擊檢視</h4>
            {inspected ? (
              <div className={`inspected-detail kind-${inspected.kind}`}>
                <strong>{inspected.nameZh}</strong>
                <p>位置：{inspected.locationZh}</p>
                <p>電性：{inspected.chargeText}</p>
              </div>
            ) : (
              <p className="muted-hint">點擊左側原子模型中的任一質子（+）、中子（0）或電子（−），查看其名稱、位置與電性。</p>
            )}
          </div>

          <div className="quick-jump-row">
            <button type="button" className="secondary-btn" onClick={() => onNavigateUnit('symbol')} data-gesture-clickable="true">
              用符號判讀粒子數
            </button>
            <button type="button" className="secondary-btn" onClick={() => onNavigateUnit('ions')} data-gesture-clickable="true">
              抓取電子變離子
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}

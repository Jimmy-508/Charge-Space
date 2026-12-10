import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Eye, EyeOff, Grid3X3, Play, Sparkles } from 'lucide-react'
import { ELEMENTS, getElementByZ } from '../data/elements'
import { calculateParticles, formatChargeSuperscript, formatSignedCharge } from '../data/scienceModels'
import { AtomModelCanvas } from '../components/AtomModelCanvas'
import { AtomicSymbolBadge, type SymbolRegion } from '../components/AtomicSymbolBadge'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit03Props {
  selectedZ: number
  onSelectZ: (z: number) => void
  settings: TeacherSettings
  resetSignal: number
}

const PRESETS = [
  { label: '²³₁₁Na⁺（鈉離子）', z: 11, a: 23, charge: 1 },
  { label: '¹²₆C（碳-12）', z: 6, a: 12, charge: 0 },
  { label: '³⁵₁₇Cl⁻（氯離子）', z: 17, a: 35, charge: -1 },
  { label: '¹⁶₈O²⁻（氧離子）', z: 8, a: 16, charge: -2 },
  { label: '²⁴₁₂Mg²⁺（鎂離子）', z: 12, a: 24, charge: 2 },
  { label: '²⁷₁₃Al³⁺（鋁離子）', z: 13, a: 27, charge: 3 },
  { label: '¹⁴₆C（碳-14）', z: 6, a: 14, charge: 0 },
]

export function Unit03AtomicSymbol({ selectedZ, onSelectZ, settings, resetSignal }: Unit03Props) {
  const [mode, setMode] = useState<'symbol-to-particles' | 'particles-to-symbol'>('symbol-to-particles')
  const [z, setZ] = useState(11)
  const [massNumber, setMassNumber] = useState(23)
  const [charge, setCharge] = useState(1)
  const [activeRegion, setActiveRegion] = useState<SymbolRegion>('none')
  const [revealStep, setRevealStep] = useState(3) // 0=hidden, 1=protons, 2=+neutrons, 3=+electrons/all
  const [showMiniTable, setShowMiniTable] = useState(false)
  const [deriving, setDeriving] = useState(false)

  // Reverse mode inputs (particles -> symbol)
  const [revProtons, setRevProtons] = useState(11)
  const [revNeutrons, setRevNeutrons] = useState(12)
  const [revElectrons, setRevElectrons] = useState(10)

  useEffect(() => {
    setMode('symbol-to-particles')
    setZ(11)
    setMassNumber(23)
    setCharge(1)
    setActiveRegion('none')
    setRevealStep(settings.predictionMode ? 0 : 3)
    setShowMiniTable(false)
    setDeriving(false)
  }, [resetSignal, settings.predictionMode])

  // Sync if user jumped from Periodic Table with a Z<=20 element
  useEffect(() => {
    if (selectedZ >= 1 && selectedZ <= 20 && selectedZ !== z && mode === 'symbol-to-particles') {
      const el = getElementByZ(selectedZ)
      setZ(el.z)
      setMassNumber(el.representativeMassNumber)
      setCharge(el.z === 11 ? 1 : 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedZ])

  const effectiveZ = mode === 'symbol-to-particles' ? z : revProtons
  const effectiveA = mode === 'symbol-to-particles' ? massNumber : revProtons + revNeutrons
  const effectiveCharge = mode === 'symbol-to-particles' ? charge : revProtons - revElectrons

  const element = useMemo(() => getElementByZ(effectiveZ), [effectiveZ])
  const summary = useMemo(
    () => calculateParticles(effectiveZ, effectiveA, effectiveCharge),
    [effectiveZ, effectiveA, effectiveCharge],
  )

  const highlightRole = useMemo(() => {
    if (activeRegion === 'atomicNumber' || activeRegion === 'symbol') return 'proton'
    if (activeRegion === 'massNumber') return 'nucleus'
    if (activeRegion === 'charge') return 'electron'
    return 'none'
  }, [activeRegion])

  // Animated step-by-step derivation
  useEffect(() => {
    if (!deriving) return
    setRevealStep(0)
    const stepDelay = Math.max(400, Math.round(950 / Math.max(0.25, settings.animationSpeed)))
    const t1 = window.setTimeout(() => {
      setActiveRegion('atomicNumber')
      setRevealStep(1)
    }, stepDelay * 0.6)
    const t2 = window.setTimeout(() => {
      setActiveRegion('massNumber')
      setRevealStep(2)
    }, stepDelay * 1.6)
    const t3 = window.setTimeout(() => {
      setActiveRegion('charge')
      setRevealStep(3)
      setDeriving(false)
    }, stepDelay * 2.6)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [deriving, settings.animationSpeed])

  const regionExplanation: Record<SymbolRegion, string> = {
    none: '點選原子符號的任一位置（左上質量數、左下原子序、中央符號、右上電荷），即可連動突出對應粒子與公式！',
    massNumber: `左上角「質量數 A = ${summary.massNumber}」＝ 質子數 ＋ 中子數，代表原子核內核子總數。`,
    atomicNumber: `左下角「原子序 Z = ${summary.z}」＝ 質子數（${summary.protons} 個），決定元素種類為 ${element.nameZh}。`,
    symbol: `中央「${element.symbol}」為 ${element.nameZh} 的元素符號，對應原子序 ${element.z}。`,
    charge:
      summary.netCharge === 0
        ? '右上角無標示（或為 0）代表電中性：質子數 ＝ 電子數。'
        : `右上角「${formatChargeSuperscript(summary.netCharge)}」代表淨電荷 ${formatSignedCharge(summary.netCharge)}＝ 質子數 − 電子數。`,
  }

  return (
    <div className="unit-layout unit-symbol">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>03 原子符號與粒子數判定</h2>
          <p>會考必考核心：從「符號、算式、原子模型」三種表徵同步理解粒子數關係。</p>
        </div>

        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${mode === 'symbol-to-particles' ? 'is-active' : ''}`}
            onClick={() => setMode('symbol-to-particles')}
            data-gesture-clickable="true"
          >
            <ArrowLeftRight size={15} />
            符號 → 推導粒子數
          </button>
          <button
            type="button"
            className={`pill-btn ${mode === 'particles-to-symbol' ? 'is-active' : ''}`}
            onClick={() => setMode('particles-to-symbol')}
            data-gesture-clickable="true"
          >
            <Sparkles size={15} />
            粒子數 → 反推符號
          </button>
          <button
            type="button"
            className="pill-btn is-gold-active"
            onClick={() => setDeriving(true)}
            data-gesture-clickable="true"
          >
            <Play size={14} />
            動畫逐步推導
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setRevealStep((s) => (s >= 3 ? 0 : s + 1))}
            data-gesture-clickable="true"
          >
            {revealStep >= 3 ? <EyeOff size={15} /> : <Eye size={15} />}
            {revealStep >= 3 ? '隱藏答案（提問模式）' : `揭曉下一步 (${revealStep}/3)`}
          </button>
          <button
            type="button"
            className={`pill-btn ${showMiniTable ? 'is-active' : ''}`}
            onClick={() => setShowMiniTable((v) => !v)}
            data-gesture-clickable="true"
          >
            <Grid3X3 size={15} />
            查閱週期表
          </button>
        </div>
      </div>

      {/* Presets Strip */}
      {mode === 'symbol-to-particles' && (
        <div className="preset-strip glass-card">
          <span className="strip-label">會考高頻範例：</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`preset-chip ${z === p.z && massNumber === p.a && charge === p.charge ? 'active' : ''}`}
              onClick={() => {
                setZ(p.z)
                setMassNumber(p.a)
                setCharge(p.charge)
                onSelectZ(p.z)
                setRevealStep(settings.predictionMode ? 0 : 3)
              }}
              data-gesture-clickable="true"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {showMiniTable && (
        <div className="mini-pt-drawer glass-card">
          <div className="mini-pt-title">前 20 號快速查表（點選即可帶入原子序 Z）</div>
          <div className="mini-pt-grid">
            {ELEMENTS.filter((e) => e.z <= 20).map((e) => (
              <button
                key={e.z}
                type="button"
                className={`mini-pt-cell ${e.z === effectiveZ ? 'active' : ''}`}
                onClick={() => {
                  if (mode === 'symbol-to-particles') {
                    setZ(e.z)
                    setMassNumber(e.representativeMassNumber)
                    setCharge(0)
                  } else {
                    setRevProtons(e.z)
                    setRevNeutrons(e.representativeMassNumber - e.z)
                    setRevElectrons(e.z)
                  }
                  onSelectZ(e.z)
                }}
                data-gesture-clickable="true"
              >
                <small>{e.z}</small>
                <strong>{e.symbol}</strong>
                <span>{e.nameZh}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="symbol-lab-grid">
        {/* Left: Giant Interactive Atomic Symbol + Controls */}
        <section className="glass-card symbol-center-panel">
          <div className="symbol-showcase">
            {mode === 'particles-to-symbol' && revealStep < 3 ? (
              <div className="masked-symbol-prompt">
                <div className="masked-big">?</div>
                <p>先根據下方粒子數推導「質量數 A、原子序 Z、元素符號與電荷」，再點選揭曉答案！</p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => setRevealStep(3)}
                  data-gesture-clickable="true"
                >
                  揭曉完整原子符號
                </button>
              </div>
            ) : (
              <AtomicSymbolBadge
                massNumber={summary.massNumber}
                atomicNumber={summary.z}
                symbol={element.symbol}
                charge={summary.netCharge}
                activeRegion={activeRegion}
                onSelectRegion={setActiveRegion}
                size="lg"
              />
            )}
          </div>

          <div className="callout-box callout-gold">{regionExplanation[activeRegion]}</div>

          {mode === 'symbol-to-particles' ? (
            <div className="slider-controls-grid">
              <label className="range-field">
                <span>原子序 Z（決定元素）：<strong>{z}（{element.nameZh}）</strong></span>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={z}
                  onChange={(e) => {
                    const nextZ = Number(e.target.value)
                    const nextEl = getElementByZ(nextZ)
                    setZ(nextZ)
                    setMassNumber(nextEl.representativeMassNumber)
                    setCharge(0)
                    onSelectZ(nextZ)
                  }}
                />
              </label>
              <label className="range-field">
                <span>質量數 A（核子總數）：<strong>{massNumber}</strong></span>
                <input
                  type="range"
                  min={z}
                  max={z * 2 + 6}
                  value={massNumber}
                  onChange={(e) => setMassNumber(Number(e.target.value))}
                />
              </label>
              <label className="range-field">
                <span>離子電荷：<strong>{formatSignedCharge(charge)}</strong></span>
                <input
                  type="range"
                  min={-3}
                  max={Math.min(3, z)}
                  value={charge}
                  onChange={(e) => setCharge(Number(e.target.value))}
                />
              </label>
            </div>
          ) : (
            <div className="slider-controls-grid">
              <label className="range-field">
                <span>質子數（+）：<strong>{revProtons}</strong></span>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={revProtons}
                  onChange={(e) => setRevProtons(Number(e.target.value))}
                />
              </label>
              <label className="range-field">
                <span>中子數（0）：<strong>{revNeutrons}</strong></span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={revNeutrons}
                  onChange={(e) => setRevNeutrons(Number(e.target.value))}
                />
              </label>
              <label className="range-field">
                <span>電子數（−）：<strong>{revElectrons}</strong></span>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={revElectrons}
                  onChange={(e) => setRevElectrons(Number(e.target.value))}
                />
              </label>
            </div>
          )}

          {/* Step-by-step Formula Derivation Cards */}
          {settings.showFormulas && (
            <div className="derivation-list">
              <div className={`formula-step proton ${revealStep >= 1 ? 'revealed' : 'masked'}`}>
                <span className="step-num">1</span>
                <div>
                  <strong>質子數 ＝ 原子序 Z</strong>
                  <p>
                    {revealStep >= 1 ? `質子數 ＝ ${summary.protons}（元素：${element.nameZh} ${element.symbol}）` : '點擊「揭曉下一步」查看質子數'}
                  </p>
                </div>
              </div>
              <div className={`formula-step neutron ${revealStep >= 2 ? 'revealed' : 'masked'}`}>
                <span className="step-num">2</span>
                <div>
                  <strong>{mode === 'symbol-to-particles' ? '中子數 ＝ 質量數 A － 原子序 Z' : '質量數 A ＝ 質子數 ＋ 中子數'}</strong>
                  <p>
                    {revealStep >= 2
                      ? mode === 'symbol-to-particles'
                        ? `中子數 ＝ ${summary.massNumber} － ${summary.z} ＝ ${summary.neutrons}`
                        : `質量數 A ＝ ${summary.protons} ＋ ${summary.neutrons} ＝ ${summary.massNumber}`
                      : '點擊「揭曉下一步」查看中子數／質量數'}
                  </p>
                </div>
              </div>
              <div className={`formula-step electron ${revealStep >= 3 ? 'revealed' : 'masked'}`}>
                <span className="step-num">3</span>
                <div>
                  <strong>{mode === 'symbol-to-particles' ? '電子數 ＝ 質子數 － 帶正負號電荷數' : '淨電荷數 ＝ 質子數 － 電子數'}</strong>
                  <p>
                    {revealStep >= 3
                      ? mode === 'symbol-to-particles'
                        ? `電子數 ＝ ${summary.protons} － (${summary.netCharge}) ＝ ${summary.electrons}（${summary.chargeLabelZh}）`
                        : `淨電荷 ＝ ${summary.protons} － ${summary.electrons} ＝ ${formatSignedCharge(summary.netCharge)}（${summary.chargeLabelZh}）`
                      : '點擊「揭曉下一步」查看電子數／淨電荷'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: Synchronized Atom Model */}
        {settings.showAtomModel && (
          <section className="glass-card symbol-atom-panel">
            <div className="preview-header">
              <span>即時連動原子模型（{element.nameZh}-{summary.massNumber}{formatChargeSuperscript(summary.netCharge)}）</span>
              <span className={`charge-chip ${summary.chargeType}`}>
                {summary.chargeLabelZh} {formatSignedCharge(summary.netCharge)}
              </span>
            </div>
            <AtomModelCanvas
              protons={summary.protons}
              neutrons={summary.neutrons}
              electrons={summary.electrons}
              viewMode={settings.atomViewMode}
              showLabels={settings.showLabels}
              nucleusExpanded={activeRegion === 'massNumber' || activeRegion === 'atomicNumber'}
              autoRotate={!settings.isPaused}
              animationSpeed={settings.animationSpeed}
              highlightRole={highlightRole}
              ecoMode={settings.performanceMode === 'eco'}
            />
          </section>
        )}
      </div>
    </div>
  )
}

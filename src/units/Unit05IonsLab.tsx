import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from 'lucide-react'
import { getElementByZ } from '../data/elements'
import {
  COMMON_IONS,
  calculateParticles,
  formatChargeSuperscript,
  formatSignedCharge,
} from '../data/scienceModels'
import { AtomModelCanvas } from '../components/AtomModelCanvas'
import { useGesture } from '../gesture/GestureContext'
import type { TeacherSettings } from '../types/chargeSpace'

interface Unit05Props {
  selectedZ: number
  onSelectZ: (z: number) => void
  settings: TeacherSettings
  resetSignal: number
}

export function Unit05IonsLab({ selectedZ, onSelectZ, settings, resetSignal }: Unit05Props) {
  const safeZ = selectedZ >= 1 && selectedZ <= 20 ? selectedZ : 11
  const [z, setZ] = useState(safeZ)
  const [electronCount, setElectronCount] = useState(safeZ)
  const [trayElectrons, setTrayElectrons] = useState(4)
  const [mode, setMode] = useState<'common' | 'free'>('common')
  const [transferFx, setTransferFx] = useState<{ dir: 'out' | 'in'; id: number } | null>(null)
  const [dragState, setDragState] = useState<{ source: 'atom' | 'tray'; x: number; y: number } | null>(null)

  const atomZoneRef = useRef<HTMLDivElement | null>(null)
  const trayZoneRef = useRef<HTMLDivElement | null>(null)
  const grabOutRef = useRef<HTMLButtonElement | null>(null)
  const grabInRef = useRef<HTMLButtonElement | null>(null)
  const { registerDraggable, hoveredIds, grabbedIds, triggerSuccessPulse } = useGesture()

  useEffect(() => {
    setZ(11)
    setElectronCount(11)
    setTrayElectrons(4)
    setMode('common')
  }, [resetSignal])

  const element = useMemo(() => getElementByZ(z), [z])
  const charge = z - electronCount
  const summary = useMemo(
    () => calculateParticles(z, element.representativeMassNumber, charge),
    [z, element.representativeMassNumber, charge],
  )

  const matchedCommonIon = useMemo(
    () => COMMON_IONS.find((ion) => ion.z === z && ion.electronCount === electronCount) ?? null,
    [z, electronCount],
  )

  const removeOneElectron = useCallback(() => {
    setElectronCount((cur) => {
      if (cur <= 0) return cur
      setTrayElectrons((t) => t + 1)
      setTransferFx({ dir: 'out', id: Date.now() })
      return cur - 1
    })
  }, [])

  const addOneElectron = useCallback(() => {
    setTrayElectrons((t) => {
      if (t <= 0) return t
      setElectronCount((cur) => {
        if (cur >= 20) return cur
        setTransferFx({ dir: 'in', id: Date.now() })
        return cur + 1
      })
      return t - 1
    })
  }, [])

  // Gold gesture draggable registration: pinch atom electron token -> drag to tray, or pinch tray electron -> drag to atom
  useEffect(() => {
    const u1 = registerDraggable({
      id: 'ion-grab-out-electron',
      getRect: () => grabOutRef.current?.getBoundingClientRect() ?? null,
      onGrabStart: (_hand, pt) => setDragState({ source: 'atom', x: pt.x, y: pt.y }),
      onDragMove: (_hand, pt) => setDragState({ source: 'atom', x: pt.x, y: pt.y }),
      onGrabEnd: (_hand, pt) => {
        setDragState(null)
        const trayRect = trayZoneRef.current?.getBoundingClientRect()
        if (trayRect && pt.x >= trayRect.left - 30 && pt.x <= trayRect.right + 30 && pt.y >= trayRect.top - 30 && pt.y <= trayRect.bottom + 30) {
          removeOneElectron()
          triggerSuccessPulse(pt.x, pt.y)
        }
      },
    })
    const u2 = registerDraggable({
      id: 'ion-grab-in-electron',
      getRect: () => grabInRef.current?.getBoundingClientRect() ?? null,
      onGrabStart: (_hand, pt) => setDragState({ source: 'tray', x: pt.x, y: pt.y }),
      onDragMove: (_hand, pt) => setDragState({ source: 'tray', x: pt.x, y: pt.y }),
      onGrabEnd: (_hand, pt) => {
        setDragState(null)
        const atomRect = atomZoneRef.current?.getBoundingClientRect()
        if (atomRect && pt.x >= atomRect.left - 30 && pt.x <= atomRect.right + 30 && pt.y >= atomRect.top - 30 && pt.y <= atomRect.bottom + 30) {
          addOneElectron()
          triggerSuccessPulse(pt.x, pt.y)
        }
      },
    })
    return () => {
      u1()
      u2()
    }
  }, [registerDraggable, removeOneElectron, addOneElectron, triggerSuccessPulse])

  // Mouse/Touch drag fallback sharing identical drop logic
  const startPointerDrag = (source: 'atom' | 'tray', ev: React.PointerEvent) => {
    ev.preventDefault()
    setDragState({ source, x: ev.clientX, y: ev.clientY })
    const onMove = (e: PointerEvent) => setDragState({ source, x: e.clientX, y: e.clientY })
    const onUp = (e: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setDragState(null)
      if (source === 'atom') {
        const rect = trayZoneRef.current?.getBoundingClientRect()
        if (rect && e.clientX >= rect.left - 24 && e.clientX <= rect.right + 24 && e.clientY >= rect.top - 24 && e.clientY <= rect.bottom + 24) {
          removeOneElectron()
          triggerSuccessPulse(e.clientX, e.clientY)
        }
      } else {
        const rect = atomZoneRef.current?.getBoundingClientRect()
        if (rect && e.clientX >= rect.left - 24 && e.clientX <= rect.right + 24 && e.clientY >= rect.top - 24 && e.clientY <= rect.bottom + 24) {
          addOneElectron()
          triggerSuccessPulse(e.clientX, e.clientY)
        }
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div className="unit-layout unit-ions">
      <div className="unit-header-bar glass-card">
        <div className="unit-title-group">
          <h2>05 離子與帶電狀態</h2>
          <p>親手抓出或移入電子（−），觀察正負電荷總量與淨電荷改變；原子核內質子與中子固定不動。</p>
        </div>
        <div className="control-strip">
          <button
            type="button"
            className={`pill-btn ${mode === 'common' ? 'is-active' : ''}`}
            onClick={() => setMode('common')}
            data-gesture-clickable="true"
          >
            <Sparkles size={15} />
            常見離子模式
          </button>
          <button
            type="button"
            className={`pill-btn ${mode === 'free' ? 'is-active' : ''}`}
            onClick={() => setMode('free')}
            data-gesture-clickable="true"
          >
            自由電荷操作模式
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              setElectronCount(z)
              setTrayElectrons(4)
            }}
            data-gesture-clickable="true"
          >
            <RotateCcw size={14} />
            恢復電中性
          </button>
        </div>
      </div>

      {/* Common Ions Quick Selector */}
      <div className="preset-strip glass-card">
        <span className="strip-label">國中常見離子快速選擇：</span>
        {COMMON_IONS.map((ion) => (
          <button
            key={ion.id}
            type="button"
            className={`preset-chip ${z === ion.z && electronCount === ion.electronCount ? 'active' : ''}`}
            onClick={() => {
              setZ(ion.z)
              setElectronCount(ion.electronCount)
              setTrayElectrons(4 + Math.max(0, ion.charge))
              onSelectZ(ion.z)
            }}
            data-gesture-clickable="true"
          >
            {ion.formula}（{ion.nameZh}）
          </button>
        ))}
      </div>

      {mode === 'free' && (
        <div className="callout-box callout-info">
          <strong>自由電荷操作模式說明：</strong>
          此模式可自由選擇前 20 號元素並增減電子，用以理解「質子數 − 電子數 ＝ 淨電荷」的數量關係，不代表所有任意電荷數皆為自然界穩定離子。
          <div className="free-z-picker">
            <label>
              選擇原子序 Z（1–20）：<strong>{z}（{element.nameZh} {element.symbol}）</strong>
              <input
                type="range"
                min={1}
                max={20}
                value={z}
                onChange={(e) => {
                  const nextZ = Number(e.target.value)
                  setZ(nextZ)
                  setElectronCount(nextZ)
                  setTrayElectrons(4)
                  onSelectZ(nextZ)
                }}
              />
            </label>
          </div>
        </div>
      )}

      <div className="ions-workbench">
        {/* Left: Atom Model Drop Zone */}
        <section
          ref={atomZoneRef}
          className={`glass-card ion-atom-zone ${dragState?.source === 'tray' ? 'drop-target-active' : ''}`}
        >
          <div className="preview-header">
            <span>
              <strong>
                {element.nameZh}（{element.symbol}
                <sup>{formatChargeSuperscript(summary.netCharge)}</sup>）
              </strong>{' '}
              ・核內固定：{summary.protons} 質子、{summary.neutrons} 中子
            </span>
            <span className={`charge-chip ${summary.chargeType}`}>
              {summary.chargeLabelZh}（{formatSignedCharge(summary.netCharge)}）
            </span>
          </div>

          <div className="ion-atom-stage-wrap">
            <AtomModelCanvas
              protons={summary.protons}
              neutrons={summary.neutrons}
              electrons={summary.electrons}
              viewMode={settings.atomViewMode}
              showLabels={settings.showLabels}
              autoRotate={!settings.isPaused}
              animationSpeed={settings.animationSpeed}
              ecoMode={settings.performanceMode === 'eco'}
            />
            {transferFx && (
              <div key={transferFx.id} className={`electron-transfer-fx dir-${transferFx.dir}`}>
                <span className="particle-dot electron">−</span>
                <span>{transferFx.dir === 'out' ? '失去 1 個電子 →' : '← 得到 1 個電子'}</span>
              </div>
            )}
          </div>

          <div className="ion-grab-strip">
            <button
              ref={grabOutRef}
              type="button"
              disabled={electronCount <= 0}
              className={`electron-drag-handle ${hoveredIds.has('ion-grab-out-electron') ? 'gesture-hover' : ''} ${grabbedIds.has('ion-grab-out-electron') ? 'gesture-grabbed' : ''}`}
              onPointerDown={(e) => startPointerDrag('atom', e)}
              onClick={removeOneElectron}
              data-gesture-clickable="true"
            >
              <span className="particle-dot electron">−</span>
              <span>拖曳至右側暫存區（或點此失去 1 電子）</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* Right: External Electron Staging Tray + Live Charge Balance */}
        <aside className="ion-right-column">
          <div
            ref={trayZoneRef}
            className={`glass-card electron-tray-card ${dragState?.source === 'atom' ? 'drop-target-active' : ''}`}
          >
            <h3>外部電子暫存區</h3>
            <p className="muted-hint">將電子從原子拖放到此處，或從此處拖回原子模型中。</p>
            <div className="tray-electrons-visual">
              {Array.from({ length: Math.min(14, trayElectrons) }).map((_, i) => (
                <span key={i} className="tray-e-orb">
                  −
                </span>
              ))}
              {trayElectrons === 0 && <span className="muted-hint">暫存區目前無可用電子</span>}
            </div>
            <button
              ref={grabInRef}
              type="button"
              disabled={trayElectrons <= 0 || electronCount >= 20}
              className={`electron-drag-handle in-handle ${hoveredIds.has('ion-grab-in-electron') ? 'gesture-hover' : ''} ${grabbedIds.has('ion-grab-in-electron') ? 'gesture-grabbed' : ''}`}
              onPointerDown={(e) => startPointerDrag('tray', e)}
              onClick={addOneElectron}
              data-gesture-clickable="true"
            >
              <ArrowLeft size={16} />
              <span className="particle-dot electron">−</span>
              <span>拖曳回左側原子（或點此得到 1 電子）</span>
            </button>
          </div>

          <div className="glass-card charge-meter-card">
            <h3>即時電荷平衡儀表</h3>
            <div className="charge-balance-rows">
              <div className="cb-row proton">
                <span>質子數（固定）／正電荷總量</span>
                <strong>
                  {summary.protons} 個（+{summary.positiveCharge}）
                </strong>
              </div>
              <div className="cb-row neutron">
                <span>中子數（固定）／不帶電</span>
                <strong>{summary.neutrons} 個（0）</strong>
              </div>
              <div className="cb-row electron">
                <span>電子數（可轉移）／負電荷總量</span>
                <strong>
                  {summary.electrons} 個（{summary.negativeCharge}）
                </strong>
              </div>
              <div className={`cb-row net ${summary.chargeType}`}>
                <span>淨電荷 ＝ (+{summary.positiveCharge}) + ({summary.negativeCharge})</span>
                <strong>
                  {formatSignedCharge(summary.netCharge)}・{summary.chargeLabelZh}
                </strong>
              </div>
            </div>

            <div className="shell-chips">
              <span>電子殼層：</span>
              {summary.shells.length > 0 ? (
                summary.shells.map((c, idx) => (
                  <span key={idx} className="shell-chip">
                    {['K', 'L', 'M', 'N'][idx] ?? idx + 1}：{c}
                  </span>
                ))
              ) : (
                <span className="shell-chip">0</span>
              )}
            </div>

            {matchedCommonIon && (
              <div className="callout-box callout-gold">
                <strong>常見穩定離子：{matchedCommonIon.formula}（{matchedCommonIon.nameZh}）</strong>
                <p>{matchedCommonIon.descriptionZh}</p>
              </div>
            )}

            <div className="callout-box callout-concept">
              <strong>核心觀念：</strong>
              電中性（淨電荷 0）<strong>不代表沒有電荷</strong>，而是正電荷總量等於負電荷總量！一般靜電與離子形成過程中，原子核內的質子不會在物體間轉移。
            </div>
          </div>
        </aside>
      </div>

      {/* Floating dragged electron orb visual */}
      {dragState && (
        <div
          className="floating-drag-electron"
          style={{ left: dragState.x, top: dragState.y }}
          aria-hidden="true"
        >
          e⁻
        </div>
      )}
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { Atom } from 'lucide-react'
import {
  DEFAULT_TEACHER_SETTINGS,
  UNITS,
  type TeacherSettings,
  type UnitId,
} from './types/chargeSpace'
import { GestureProvider } from './gesture/GestureContext'
import { StarfieldBackground } from './components/StarfieldBackground'
import { TeacherToolbar } from './components/TeacherToolbar'
import { Unit01PeriodicTable } from './units/Unit01PeriodicTable'
import { Unit02AtomLab } from './units/Unit02AtomLab'
import { Unit03AtomicSymbol } from './units/Unit03AtomicSymbol'
import { Unit04IsotopesLab } from './units/Unit04IsotopesLab'
import { Unit05IonsLab } from './units/Unit05IonsLab'
import { Unit06FrictionLab } from './units/Unit06FrictionLab'
import { Unit07CoulombForceLab } from './units/Unit07CoulombForceLab'
import { Unit08InductionLab } from './units/Unit08InductionLab'
import { Unit09QuizMode } from './units/Unit09QuizMode'

const SETTINGS_STORAGE_KEY = 'charge-space-teacher-settings-v1'

function loadTeacherSettings(): TeacherSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_TEACHER_SETTINGS
    const parsed = JSON.parse(raw) as Partial<TeacherSettings>
    // Never auto-start camera unexpectedly on reload; respect user clicking enable
    return {
      ...DEFAULT_TEACHER_SETTINGS,
      ...parsed,
      cameraEnabled: false,
    }
  } catch {
    return DEFAULT_TEACHER_SETTINGS
  }
}

export default function App() {
  const [activeUnit, setActiveUnit] = useState<UnitId>('periodic')
  const [selectedZ, setSelectedZ] = useState<number>(11) // Na default for smooth link across units
  const [settings, setSettings] = useState<TeacherSettings>(loadTeacherSettings)
  const [resetSignal, setResetSignal] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)

  const updateSettings = useCallback((patch: Partial<TeacherSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  // Persist teacher preferences in localStorage
  useEffect(() => {
    try {
      const toStore = { ...settings, cameraEnabled: false }
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(toStore))
    } catch {
      // ignore storage quota errors
    }
  }, [settings])

  // Apply theme & fontScale attributes to document root
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    document.documentElement.dataset.fontScale = settings.fontScale
  }, [settings.theme, settings.fontScale])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // ignore fullscreen denial
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // Keyboard shortcuts (safely ignored while typing in inputs/selects)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return

      const digit = Number(ev.key)
      if (digit >= 1 && digit <= 9) {
        setActiveUnit(UNITS[digit - 1].id)
        return
      }
      const lower = ev.key.toLowerCase()
      if (lower === 'f') {
        ev.preventDefault()
        void toggleFullscreen()
      } else if (lower === 'r') {
        ev.preventDefault()
        setResetSignal((n) => n + 1)
      } else if (lower === 'p') {
        ev.preventDefault()
        setSettings((prev) => ({ ...prev, predictionMode: !prev.predictionMode }))
      } else if (lower === 'g') {
        ev.preventDefault()
        setSettings((prev) => ({ ...prev, cameraEnabled: !prev.cameraEnabled }))
      } else if (lower === 't') {
        ev.preventDefault()
        setSettings((prev) => ({ ...prev, toolbarHidden: !prev.toolbarHidden }))
      } else if (ev.code === 'Space') {
        ev.preventDefault()
        setSettings((prev) => ({ ...prev, isPaused: !prev.isPaused }))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleFullscreen])

  const handleCameraError = useCallback((msg: string) => {
    setCameraError(msg)
    setSettings((prev) => ({ ...prev, cameraEnabled: false }))
  }, [])

  return (
    <GestureProvider
      cameraEnabled={settings.cameraEnabled}
      selectedCameraId={settings.selectedCameraId}
      showCameraPreview={settings.showCameraPreview}
      showGoldSkeleton={settings.showGoldSkeleton}
      sensitivity={settings.gestureSensitivity}
      activeMargin={settings.gestureActiveMargin}
      performanceMode={settings.performanceMode}
      onCameraError={handleCameraError}
      onCameraDisableRequest={() => updateSettings({ cameraEnabled: false })}
    >
      <div className={`app-shell theme-${settings.theme} font-${settings.fontScale}`}>
        <StarfieldBackground theme={settings.theme} ecoMode={settings.performanceMode === 'eco'} />

        {/* Top Brand + Direct 9-Unit Knowledge Arc Navigation */}
        <header className="app-header glass-card">
          <div className="brand-block">
            <div className="brand-logo" aria-hidden="true">
              <Atom size={24} />
            </div>
            <div>
              <h1 className="brand-title">
                Charge Space <span>電荷空間</span>
              </h1>
              <p className="brand-subtitle">元素、原子與靜電互動實驗室｜By Jimmy</p>
            </div>
          </div>

          <nav className="unit-nav" aria-label="教學單元直接切換">
            {UNITS.map((u) => (
              <button
                key={u.id}
                type="button"
                className={`unit-nav-btn ${activeUnit === u.id ? 'active' : ''}`}
                onClick={() => setActiveUnit(u.id)}
                title={`${u.code} ${u.title} — ${u.subtitle}`}
                data-gesture-clickable="true"
              >
                <span className="unit-code">{u.code}</span>
                <span className="unit-short">{u.shortTitle}</span>
              </button>
            ))}
          </nav>
        </header>

        {/* Active Unit Workspace */}
        <main className="app-main">
          {activeUnit === 'periodic' && (
            <Unit01PeriodicTable
              selectedZ={selectedZ}
              onSelectZ={setSelectedZ}
              onNavigateUnit={setActiveUnit}
              settings={settings}
              resetSignal={resetSignal}
            />
          )}
          {activeUnit === 'atom' && (
            <Unit02AtomLab
              selectedZ={selectedZ}
              onSelectZ={setSelectedZ}
              settings={settings}
              onUpdateSettings={updateSettings}
              onNavigateUnit={setActiveUnit}
              resetSignal={resetSignal}
            />
          )}
          {activeUnit === 'symbol' && (
            <Unit03AtomicSymbol
              selectedZ={selectedZ}
              onSelectZ={setSelectedZ}
              settings={settings}
              resetSignal={resetSignal}
            />
          )}
          {activeUnit === 'isotopes' && (
            <Unit04IsotopesLab settings={settings} resetSignal={resetSignal} />
          )}
          {activeUnit === 'ions' && (
            <Unit05IonsLab
              selectedZ={selectedZ}
              onSelectZ={setSelectedZ}
              settings={settings}
              resetSignal={resetSignal}
            />
          )}
          {activeUnit === 'friction' && (
            <Unit06FrictionLab settings={settings} resetSignal={resetSignal} />
          )}
          {activeUnit === 'force' && (
            <Unit07CoulombForceLab settings={settings} resetSignal={resetSignal} />
          )}
          {activeUnit === 'induction' && (
            <Unit08InductionLab settings={settings} resetSignal={resetSignal} />
          )}
          {activeUnit === 'quiz' && (
            <Unit09QuizMode
              settings={settings}
              onUpdateSettings={updateSettings}
              resetSignal={resetSignal}
            />
          )}
        </main>

        {/* Persistent Teacher Mode Bottom Dock */}
        <TeacherToolbar
          settings={settings}
          onUpdate={updateSettings}
          onResetCurrentUnit={() => setResetSignal((n) => n + 1)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void toggleFullscreen()}
          cameraError={cameraError}
          onDismissCameraError={() => setCameraError(null)}
        />
      </div>
    </GestureProvider>
  )
}

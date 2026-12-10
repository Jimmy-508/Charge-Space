import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Gauge,
  Hand,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Type,
  ZoomIn,
} from 'lucide-react'
import { useState } from 'react'
import { useGesture } from '../gesture/GestureContext'
import type { FontScale, TeacherSettings, ThemeMode } from '../types/chargeSpace'

interface TeacherToolbarProps {
  settings: TeacherSettings
  onUpdate: (patch: Partial<TeacherSettings>) => void
  onResetCurrentUnit: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
  cameraError: string | null
  onDismissCameraError: () => void
}

export function TeacherToolbar({
  settings,
  onUpdate,
  onResetCurrentUnit,
  isFullscreen,
  onToggleFullscreen,
  cameraError,
  onDismissCameraError,
}: TeacherToolbarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { status, cameras, zoomModeEnabled, setZoomModeEnabled } = useGesture()

  const cycleTheme = () => {
    const order: ThemeMode[] = ['cosmic', 'dark', 'light']
    const next = order[(order.indexOf(settings.theme) + 1) % order.length]
    onUpdate({ theme: next })
  }

  const cycleFont = () => {
    const order: FontScale[] = ['normal', 'large', 'xlarge']
    const next = order[(order.indexOf(settings.fontScale) + 1) % order.length]
    onUpdate({ fontScale: next })
  }

  const themeLabel = settings.theme === 'cosmic' ? '宇宙黑' : settings.theme === 'dark' ? '深色' : '淺色'
  const fontLabel = settings.fontScale === 'normal' ? '標準字' : settings.fontScale === 'large' ? '大字體' : '教室特大'

  if (settings.toolbarHidden) {
    return (
      <button
        type="button"
        className="toolbar-restore-fab"
        onClick={() => onUpdate({ toolbarHidden: false })}
        title="顯示教師工具列 (T)"
        data-gesture-clickable="true"
      >
        <ChevronUp size={16} /> 顯示工具列
      </button>
    )
  }

  return (
    <>
      {cameraError && (
        <div className="camera-toast-error" role="alert">
          <span>{cameraError}</span>
          <button type="button" onClick={onDismissCameraError}>
            知道了
          </button>
        </div>
      )}

      <div className="teacher-toolbar glass-card" role="toolbar" aria-label="教師教學控制列">
        <div className="toolbar-group">
          <button
            type="button"
            className={`tb-btn ${settings.cameraEnabled ? 'is-gold-active' : ''}`}
            onClick={() => onUpdate({ cameraEnabled: !settings.cameraEnabled })}
            title="開關金色手勢攝影機 (G)"
            data-gesture-clickable="true"
          >
            {settings.cameraEnabled ? <Camera size={16} /> : <CameraOff size={16} />}
            <span>{settings.cameraEnabled ? '金色手勢：開' : '開啟金色手勢'}</span>
          </button>

          {settings.cameraEnabled && (
            <>
              <button
                type="button"
                className={`tb-btn ${settings.showGoldSkeleton ? 'is-gold-active' : ''}`}
                onClick={() => onUpdate({ showGoldSkeleton: !settings.showGoldSkeleton })}
                title="顯示／隱藏金色手勢骨架"
                data-gesture-clickable="true"
              >
                <Hand size={16} />
                <span>骨架</span>
              </button>
              <button
                type="button"
                className={`tb-btn ${settings.showCameraPreview ? 'is-active' : ''}`}
                onClick={() => onUpdate({ showCameraPreview: !settings.showCameraPreview })}
                title="顯示／隱藏攝影機預覽"
                data-gesture-clickable="true"
              >
                {settings.showCameraPreview ? <Eye size={16} /> : <EyeOff size={16} />}
                <span>預覽</span>
              </button>
              <button
                type="button"
                className={`tb-btn ${zoomModeEnabled ? 'is-gold-active' : ''}`}
                onClick={() => setZoomModeEnabled(!zoomModeEnabled)}
                title="專屬雙手縮放模式（開啟時雙手張掌可縮放，與拖曳互斥）"
                data-gesture-clickable="true"
              >
                <ZoomIn size={16} />
                <span>縮放模式</span>
              </button>
            </>
          )}
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className={`tb-btn ${settings.predictionMode ? 'is-gold-active' : ''}`}
            onClick={() => onUpdate({ predictionMode: !settings.predictionMode })}
            title="預測模式：先隱藏結果，讓學生討論預測後再揭曉 (P)"
            data-gesture-clickable="true"
          >
            <Sparkles size={16} />
            <span>{settings.predictionMode ? '預測模式：開' : '預測模式'}</span>
          </button>

          <button
            type="button"
            className="tb-btn"
            onClick={() => onUpdate({ isPaused: !settings.isPaused })}
            title="暫停／繼續動畫 (Space)"
            data-gesture-clickable="true"
          >
            {settings.isPaused ? <Play size={16} /> : <Pause size={16} />}
            <span>{settings.isPaused ? '繼續' : '暫停'}</span>
          </button>

          <button
            type="button"
            className="tb-btn"
            onClick={onResetCurrentUnit}
            title="一鍵重設目前單元 (R)"
            data-gesture-clickable="true"
          >
            <RotateCcw size={16} />
            <span>重設</span>
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button type="button" className="tb-btn" onClick={cycleFont} title="調整字體大小" data-gesture-clickable="true">
            <Type size={16} />
            <span>{fontLabel}</span>
          </button>

          <button type="button" className="tb-btn" onClick={cycleTheme} title="切換主題（宇宙黑／深色／淺色）" data-gesture-clickable="true">
            {settings.theme === 'light' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{themeLabel}</span>
          </button>

          <button
            type="button"
            className={`tb-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={onToggleFullscreen}
            title="全螢幕教學模式 (F)"
            data-gesture-clickable="true"
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            <span>{isFullscreen ? '退出全螢幕' : '全螢幕'}</span>
          </button>

          <button
            type="button"
            className={`tb-btn ${settingsOpen ? 'is-active' : ''}`}
            onClick={() => setSettingsOpen((v) => !v)}
            title="展開進階教學與手勢設定"
            data-gesture-clickable="true"
          >
            <Settings size={16} />
            <span>設定</span>
          </button>

          <button
            type="button"
            className="tb-btn icon-only"
            onClick={() => onUpdate({ toolbarHidden: true })}
            title="收合工具列"
            data-gesture-clickable="true"
          >
            <ChevronDown size={16} />
          </button>
        </div>
      </div>

      {/* Expandable Teacher & Gesture Calibration Drawer */}
      {settingsOpen && (
        <div className="teacher-settings-drawer glass-card" role="dialog" aria-label="教師與手勢進階設定">
          <div className="drawer-header">
            <h3>教師設定與手勢校準</h3>
            <button type="button" className="pill-btn" onClick={() => setSettingsOpen(false)}>
              關閉
            </button>
          </div>

          <div className="drawer-grid">
            <div className="drawer-section">
              <h4>教學顯示開關</h4>
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={settings.showLabels}
                  onChange={(e) => onUpdate({ showLabels: e.target.checked })}
                />
                <span>顯示粒子名稱與殼層標籤</span>
              </label>
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={settings.showFormulas}
                  onChange={(e) => onUpdate({ showFormulas: e.target.checked })}
                />
                <span>顯示計算公式與庫侖定律</span>
              </label>
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={settings.showAtomModel}
                  onChange={(e) => onUpdate({ showAtomModel: e.target.checked })}
                />
                <span>顯示互動原子模型</span>
              </label>
              <label className="range-field">
                <span>動畫速度：<strong>{settings.animationSpeed.toFixed(2)}×</strong></span>
                <input
                  type="range"
                  min={0.25}
                  max={2}
                  step={0.25}
                  value={settings.animationSpeed}
                  onChange={(e) => onUpdate({ animationSpeed: Number(e.target.value) })}
                />
              </label>
            </div>

            <div className="drawer-section">
              <h4>金色手勢與效能校準</h4>
              <div className="gesture-status-chip">
                <Gauge size={14} />
                <span>
                  狀態：
                  {status.cameraStatus === 'ready'
                    ? `運作中（偵測 ${status.handsDetected} 隻手${status.fps ? `・${status.fps} FPS` : ''}）`
                    : status.cameraStatus === 'requesting'
                      ? '初始化中...'
                      : status.cameraStatus === 'error'
                        ? '已切換滑鼠／觸控備援'
                        : '待機（滑鼠／觸控可用）'}
                </span>
              </div>

              <button
                type="button"
                className="pill-btn is-gold-active"
                onClick={() => {
                  const sim = window.__chargeSpaceSim
                  if (!sim) return
                  if (status.message?.includes('模擬')) {
                    sim.clearSim()
                    return
                  }
                  const makeLandmarks = (cx: number, cy: number, pinchGap: number) => [
                    { x: cx, y: cy + 0.14 },
                    { x: cx - 0.04, y: cy + 0.1 },
                    { x: cx - 0.06, y: cy + 0.06 },
                    { x: cx - 0.05, y: cy + 0.02 },
                    { x: cx - pinchGap * 0.5, y: cy },
                    { x: cx - 0.03, y: cy + 0.05 },
                    { x: cx - 0.03, y: cy + 0.01 },
                    { x: cx - 0.015, y: cy - 0.01 },
                    { x: cx + pinchGap * 0.5, y: cy },
                    { x: cx, y: cy + 0.045 },
                    { x: cx + 0.01, y: cy - 0.02 },
                    { x: cx + 0.015, y: cy - 0.06 },
                    { x: cx + 0.02, y: cy - 0.09 },
                    { x: cx + 0.03, y: cy + 0.055 },
                    { x: cx + 0.045, y: cy + 0.01 },
                    { x: cx + 0.05, y: cy - 0.03 },
                    { x: cx + 0.055, y: cy - 0.06 },
                    { x: cx + 0.06, y: cy + 0.075 },
                    { x: cx + 0.075, y: cy + 0.04 },
                    { x: cx + 0.08, y: cy + 0.01 },
                    { x: cx + 0.085, y: cy - 0.02 },
                  ]
                  const simHand = {
                    id: 'Right',
                    handedness: 'Right',
                    trackingConfidence: 0.98,
                    gesture: 'pinch' as const,
                    indexTip: { x: 0.48, y: 0.48 },
                    pinchPoint: { x: 0.48, y: 0.48 },
                    pinchRatio: 0.32,
                    pointer: { x: 0.48, y: 0.52 },
                    landmarks: makeLandmarks(0.48, 0.48, 0.022),
                    palmCenter: { x: 0.49, y: 0.54 },
                    palmSize: 0.12,
                    palmFacing: true,
                    palmSide: 0.5,
                  }
                  sim.injectHands([simHand])
                  window.setTimeout(() => sim.injectHands([simHand]), 40)
                }}
                data-gesture-clickable="true"
              >
                <Hand size={14} />
                {status.message?.includes('模擬') ? '關閉模擬金色手勢示範' : '模擬金色手勢視覺預覽（非真實鏡頭）'}
              </button>

              {cameras.length > 0 && (
                <label className="range-field">
                  <span>攝影機裝置：</span>
                  <select
                    value={settings.selectedCameraId}
                    onChange={(e) => onUpdate({ selectedCameraId: e.target.value })}
                  >
                    <option value="">自動預設鏡頭</option>
                    {cameras.map((cam) => (
                      <option key={cam.deviceId} value={cam.deviceId}>
                        {cam.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="range-field">
                <span>手勢靈敏度：<strong>{settings.gestureSensitivity.toFixed(2)}×</strong></span>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={settings.gestureSensitivity}
                  onChange={(e) => onUpdate({ gestureSensitivity: Number(e.target.value) })}
                />
              </label>

              <label className="range-field">
                <span>舒適操作邊界裁切：<strong>{Math.round(settings.gestureActiveMargin * 100)}%</strong></span>
                <input
                  type="range"
                  min={0}
                  max={0.2}
                  step={0.02}
                  value={settings.gestureActiveMargin}
                  onChange={(e) => onUpdate({ gestureActiveMargin: Number(e.target.value) })}
                />
              </label>

              <label className="range-field">
                <span>效能模式：</span>
                <select
                  value={settings.performanceMode}
                  onChange={(e) =>
                    onUpdate({ performanceMode: e.target.value as TeacherSettings['performanceMode'] })
                  }
                >
                  <option value="auto">自動平衡（推薦）</option>
                  <option value="high">高畫質視覺</option>
                  <option value="eco">教室低負載省電（降低特效與推論頻率）</option>
                </select>
              </label>
            </div>
          </div>

          <div className="drawer-footer-shortcuts">
            <span>快捷鍵：</span>
            <code>1–9</code> 切換單元・<code>F</code> 全螢幕・<code>R</code> 重設・<code>P</code> 預測模式・<code>G</code> 手勢攝影機・<code>T</code> 隱藏工具列
          </div>
        </div>
      )}
    </>
  )
}

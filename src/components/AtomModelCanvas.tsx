import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { getElectronShells } from '../data/scienceModels'
import { useGesture } from '../gesture/GestureContext'
import {
  DEFAULT_ROT_X,
  DEFAULT_ROT_Y,
  MAX_ZOOM_2D,
  MAX_ZOOM_3D,
  MIN_ZOOM_2D,
  MIN_ZOOM_3D,
  applyPan2D,
  applyPan3D,
  applyPinchZoom2D,
  applyPinchZoom3D,
  clamp,
  computeTwoPointMetrics,
  isDoubleTap,
  isMouseLeftRightPan,
  type Point2D,
} from './atomInteractionMath'

export type ParticleKind = 'proton' | 'neutron' | 'electron'

export interface InspectedParticle {
  kind: ParticleKind
  nameZh: string
  locationZh: string
  chargeText: string
  shellIndex?: number
}

interface AtomModelCanvasProps {
  protons: number
  neutrons: number
  electrons: number
  viewMode: '3d' | '2d'
  showLabels?: boolean
  nucleusExpanded?: boolean
  nucleusZoom?: boolean
  autoRotate?: boolean
  animationSpeed?: number
  highlightRole?: 'none' | 'proton' | 'neutron' | 'electron' | 'nucleus'
  resetSignal?: number
  compact?: boolean
  ecoMode?: boolean
  onSelectParticle?: (info: InspectedParticle) => void
}

function makeParticleInfo(kind: ParticleKind, shellIndex?: number): InspectedParticle {
  if (kind === 'proton') {
    return { kind, nameZh: '質子（Proton）', locationZh: '原子核內', chargeText: '帶正電（+1）' }
  }
  if (kind === 'neutron') {
    return { kind, nameZh: '中子（Neutron）', locationZh: '原子核內', chargeText: '電中性（0）' }
  }
  const shellNames = ['K 層（第 1 層）', 'L 層（第 2 層）', 'M 層（第 3 層）', 'N 層（第 4 層）']
  return {
    kind,
    nameZh: '電子（Electron）',
    locationZh: shellIndex !== undefined ? `核外電子殼層・${shellNames[shellIndex] ?? `第 ${shellIndex + 1} 層`}` : '核外電子殼層',
    chargeText: '帶負電（−1）',
    shellIndex,
  }
}

function makeSpriteTexture(symbol: string, bgColor: string, fgColor: string, borderColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(46, 42, 10, 64, 64, 56)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.28, bgColor)
  grad.addColorStop(1, borderColor)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(64, 64, 56, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.stroke()

  ctx.fillStyle = fgColor
  ctx.font = 'bold 58px Inter, "Noto Sans TC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(symbol, 64, 68)

  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

/** Deterministic golden-spiral 3D packing for nucleons */
function computeNucleonPositions(total: number, expanded: boolean): Array<[number, number, number]> {
  if (total <= 1) return [[0, 0, 0]]
  const positions: Array<[number, number, number]> = []
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const spread = expanded ? 0.56 : 0.27
  for (let i = 0; i < total; i++) {
    const layerRadius = Math.cbrt(i + 0.5) * spread
    const y = 1 - (i / Math.max(1, total - 1)) * 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = goldenAngle * i
    positions.push([Math.cos(theta) * r * layerRadius, y * layerRadius, Math.sin(theta) * r * layerRadius])
  }
  return positions
}

export function AtomModelCanvas({
  protons,
  neutrons,
  electrons,
  viewMode,
  showLabels = true,
  nucleusExpanded = false,
  nucleusZoom = false,
  autoRotate = true,
  animationSpeed = 1,
  highlightRole = 'none',
  resetSignal = 0,
  compact = false,
  ecoMode = false,
  onSelectParticle,
}: AtomModelCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const stage2dRef = useRef<HTMLDivElement | null>(null)
  const [webglFailed, setWebglFailed] = useState(false)
  const [resetToast, setResetToast] = useState(false)

  // 2D mode interactive pan & zoom state
  const [pan2d, setPan2d] = useState<Point2D>({ x: 0, y: 0 })
  const [zoom2d, setZoom2d] = useState(1)
  const pointers2dRef = useRef(new Map<number, Point2D>())
  const lastTwoMetrics2dRef = useRef<{ midpoint: Point2D; distance: number } | null>(null)
  const hadMultiTouch2dRef = useRef(false)
  const lastMouse2dRef = useRef<Point2D | null>(null)
  const lastTap2dRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const moved2dRef = useRef(0)

  const { status: gestureStatus } = useGesture()
  const gestureRef = useRef(gestureStatus)
  gestureRef.current = gestureStatus

  const shells = useMemo(() => getElectronShells(electrons), [electrons])
  const effectiveMode = viewMode === '3d' && !webglFailed ? '3d' : '2d'

  const showResetFeedback = useCallback(() => {
    setResetToast(true)
    window.setTimeout(() => setResetToast(false), 900)
  }, [])

  // Reset 2D transform when resetSignal or mode changes
  useEffect(() => {
    setPan2d({ x: 0, y: 0 })
    setZoom2d(1)
  }, [resetSignal, nucleusZoom, effectiveMode])

  // 3D Three.js Renderer
  useEffect(() => {
    if (effectiveMode !== '3d') return
    const container = containerRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !ecoMode, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setWebglFailed(true)
      return
    }

    const width = Math.max(180, container.clientWidth)
    const height = Math.max(180, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ecoMode ? 1.25 : 2))
    renderer.setSize(width, height)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    const defaultZoom = nucleusZoom ? 3.9 : compact ? 9.6 : 10.6
    let zoomLevel = defaultZoom
    // Strictly vertically centered at y = 0 looking straight at origin (0, 0, 0)
    camera.position.set(0, 0, zoomLevel)
    camera.lookAt(0, 0, 0)

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9)
    scene.add(ambient)
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25)
    keyLight.position.set(6, 9, 8)
    scene.add(keyLight)
    const rimLight = new THREE.PointLight(0x38bdf8, 1.3, 30)
    rimLight.position.set(-7, -4, 6)
    scene.add(rimLight)

    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    // Interleave protons & neutrons cleanly
    const nucleonKinds: Array<'proton' | 'neutron'> = []
    const maxLen = Math.max(protons, neutrons)
    for (let i = 0; i < maxLen; i++) {
      if (i < protons) nucleonKinds.push('proton')
      if (i < neutrons) nucleonKinds.push('neutron')
    }
    const nucleonPositions = computeNucleonPositions(nucleonKinds.length, nucleusExpanded)

    const protonTex = makeSpriteTexture('+', '#ef4444', '#ffffff', '#991b1b')
    const neutronTex = makeSpriteTexture('0', '#cbd5e1', '#0f172a', '#64748b')
    const electronTex = makeSpriteTexture('−', '#38bdf8', '#021526', '#0284c7')

    const clickableSprites: Array<{ sprite: THREE.Sprite; info: InspectedParticle }> = []

    const nucleusGroup = new THREE.Group()
    rootGroup.add(nucleusGroup)

    const nucleonScale = nucleusExpanded ? 0.42 : nucleonKinds.length > 26 ? 0.3 : 0.36
    nucleonKinds.forEach((kind, idx) => {
      const mat = new THREE.SpriteMaterial({
        map: kind === 'proton' ? protonTex : neutronTex,
        transparent: true,
        opacity:
          highlightRole === 'none' || highlightRole === 'nucleus' || highlightRole === kind ? 1 : 0.28,
      })
      const sprite = new THREE.Sprite(mat)
      const [x, y, z] = nucleonPositions[idx]
      sprite.position.set(x, y, z)
      const boost = highlightRole === kind || highlightRole === 'nucleus' ? 1.22 : 1
      sprite.scale.setScalar(nucleonScale * boost)
      nucleusGroup.add(sprite)
      clickableSprites.push({ sprite, info: makeParticleInfo(kind) })
    })

    // Subtle nucleus halo sphere
    const haloGeo = new THREE.SphereGeometry(nucleusExpanded ? 1.35 : 0.85, 24, 24)
    const haloMat = new THREE.MeshBasicMaterial({
      color: highlightRole === 'nucleus' ? 0xf5d07a : 0xef4444,
      transparent: true,
      opacity: highlightRole === 'nucleus' ? 0.16 : 0.06,
      depthWrite: false,
    })
    nucleusGroup.add(new THREE.Mesh(haloGeo, haloMat))

    // Electron shells + animated electrons
    const electronRunners: Array<{
      sprite: THREE.Sprite
      radius: number
      angle: number
      speed: number
      tiltGroup: THREE.Group
    }> = []

    const baseRadii = [1.85, 2.75, 3.6, 4.45]
    const shellTilts: Array<[number, number]> = [
      [0.24, 0.12],
      [-0.32, 0.26],
      [0.42, -0.2],
      [-0.22, -0.35],
    ]

    shells.forEach((count, shellIdx) => {
      const radius = baseRadii[shellIdx] ?? 1.85 + shellIdx * 0.85
      const tiltGroup = new THREE.Group()
      const [rx, rz] = shellTilts[shellIdx % shellTilts.length]
      tiltGroup.rotation.set(rx, 0, rz)
      rootGroup.add(tiltGroup)

      const ringGeo = new THREE.TorusGeometry(radius, 0.014, 8, 72)
      const ringMat = new THREE.MeshBasicMaterial({
        color: highlightRole === 'electron' ? 0x7dd3fc : 0x38bdf8,
        transparent: true,
        opacity: highlightRole === 'electron' ? 0.65 : 0.28,
      })
      tiltGroup.add(new THREE.Mesh(ringGeo, ringMat))

      for (let eIdx = 0; eIdx < count; eIdx++) {
        const angle = (eIdx / count) * Math.PI * 2 + shellIdx * 0.6
        const eMat = new THREE.SpriteMaterial({
          map: electronTex,
          transparent: true,
          opacity: highlightRole === 'none' || highlightRole === 'electron' ? 1 : 0.28,
        })
        const eSprite = new THREE.Sprite(eMat)
        eSprite.scale.setScalar(highlightRole === 'electron' ? 0.44 : 0.34)
        eSprite.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
        tiltGroup.add(eSprite)
        clickableSprites.push({ sprite: eSprite, info: makeParticleInfo('electron', shellIdx) })
        electronRunners.push({
          sprite: eSprite,
          radius,
          angle,
          speed: (0.85 - shellIdx * 0.14) * (shellIdx % 2 === 0 ? 1 : -1),
          tiltGroup,
        })
      }
    })

    // Unified Multi-Touch + Mouse Interaction:
    // - 1 finger / Left drag: rotate
    // - 2 fingers drag: pan + 2 fingers pinch: zoom
    // - Mouse Left+Right button drag (buttons === 3): pan
    // - Double-tap (touch) or Double-click Left mouse: reset model
    const activePointers = new Map<number, Point2D>()
    let prevTwoMetrics: { midpoint: Point2D; distance: number } | null = null
    let hadMultiTouch = false
    let isMouseDragging = false
    let movedDist = 0
    let lastX = 0
    let lastY = 0
    let lastTap: { time: number; x: number; y: number } | null = null

    let targetRotX = DEFAULT_ROT_X
    let targetRotY = DEFAULT_ROT_Y
    let targetPanX = 0
    let targetPanY = 0

    const resetModelView = () => {
      targetRotX = DEFAULT_ROT_X
      targetRotY = DEFAULT_ROT_Y
      targetPanX = 0
      targetPanY = 0
      zoomLevel = defaultZoom
      showResetFeedback()
    }

    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()

    const onContextMenu = (ev: MouseEvent) => {
      // Prevent browser menu when using Left+Right mouse drag to pan
      ev.preventDefault()
    }

    const onDoubleClick = (ev: MouseEvent) => {
      if (ev.button === 0) {
        ev.preventDefault()
        resetModelView()
      }
    }

    const onPointerDown = (ev: PointerEvent) => {
      try {
        renderer.domElement.setPointerCapture?.(ev.pointerId)
      } catch {
        // Ignore Safari / synthetic pointer capture errors
      }
      if (ev.pointerType === 'touch') {
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
        if (activePointers.size === 1) {
          movedDist = 0
          hadMultiTouch = false
          lastX = ev.clientX
          lastY = ev.clientY
          prevTwoMetrics = null
        } else if (activePointers.size === 2) {
          hadMultiTouch = true
          const [p1, p2] = [...activePointers.values()]
          prevTwoMetrics = computeTwoPointMetrics(p1, p2)
        }
        return
      }

      // Mouse / pen
      isMouseDragging = true
      if (ev.buttons === 1 || isMouseLeftRightPan(ev.buttons)) {
        movedDist = isMouseLeftRightPan(ev.buttons) ? 99 : 0
      }
      lastX = ev.clientX
      lastY = ev.clientY
    }

    const onPointerMove = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') {
        if (!activePointers.has(ev.pointerId)) return
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })

        if (activePointers.size >= 2) {
          const [p1, p2] = [...activePointers.values()]
          const metrics = computeTwoPointMetrics(p1, p2)
          if (prevTwoMetrics) {
            // Two-finger pan
            const dmx = metrics.midpoint.x - prevTwoMetrics.midpoint.x
            const dmy = metrics.midpoint.y - prevTwoMetrics.midpoint.y
            const nextPan = applyPan3D(targetPanX, targetPanY, dmx, dmy, zoomLevel, container.clientHeight)
            targetPanX = nextPan.panX
            targetPanY = nextPan.panY
            // Two-finger pinch zoom
            zoomLevel = applyPinchZoom3D(zoomLevel, prevTwoMetrics.distance, metrics.distance)
          }
          prevTwoMetrics = metrics
          return
        }

        if (activePointers.size === 1 && !hadMultiTouch) {
          const dx = ev.clientX - lastX
          const dy = ev.clientY - lastY
          movedDist += Math.hypot(dx, dy)
          lastX = ev.clientX
          lastY = ev.clientY
          targetRotY += dx * 0.009
          targetRotX = clamp(targetRotX + dy * 0.009, -1.45, 1.45)
        }
        return
      }

      // Mouse / pen move
      if (!isMouseDragging) return
      const dx = ev.clientX - lastX
      const dy = ev.clientY - lastY
      movedDist += Math.hypot(dx, dy)
      lastX = ev.clientX
      lastY = ev.clientY

      if (isMouseLeftRightPan(ev.buttons)) {
        // Left + Right mouse drag -> Pan model
        const nextPan = applyPan3D(targetPanX, targetPanY, dx, dy, zoomLevel, container.clientHeight)
        targetPanX = nextPan.panX
        targetPanY = nextPan.panY
      } else if ((ev.buttons & 1) === 1) {
        // Left button only -> Rotate model
        targetRotY += dx * 0.009
        targetRotX = clamp(targetRotX + dy * 0.009, -1.45, 1.45)
      }
    }

    const onPointerUp = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') {
        activePointers.delete(ev.pointerId)
        if (activePointers.size < 2) {
          prevTwoMetrics = null
        }
        if (activePointers.size === 1) {
          const [remaining] = [...activePointers.values()]
          lastX = remaining.x
          lastY = remaining.y
        }
        if (activePointers.size === 0) {
          if (!hadMultiTouch && movedDist < 10) {
            const now = performance.now()
            if (isDoubleTap(lastTap, now, ev.clientX, ev.clientY)) {
              lastTap = null
              resetModelView()
              return
            }
            lastTap = { time: now, x: ev.clientX, y: ev.clientY }
            inspectAtClientPoint(ev.clientX, ev.clientY)
          }
          hadMultiTouch = false
        }
        return
      }

      // Mouse pointerup: only stop dragging when no mouse button remains pressed
      if (ev.buttons === 0) {
        isMouseDragging = false
        if (ev.button === 0 && movedDist < 6) {
          inspectAtClientPoint(ev.clientX, ev.clientY)
        }
      } else {
        lastX = ev.clientX
        lastY = ev.clientY
      }
    }

    const onPointerCancel = (ev: PointerEvent) => {
      activePointers.delete(ev.pointerId)
      if (activePointers.size < 2) prevTwoMetrics = null
      if (activePointers.size === 0) hadMultiTouch = false
      isMouseDragging = false
    }

    const inspectAtClientPoint = (clientX: number, clientY: number) => {
      if (!onSelectParticle) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(clickableSprites.map((c) => c.sprite))
      if (hits.length > 0) {
        const matched = clickableSprites.find((c) => c.sprite === hits[0].object)
        if (matched) onSelectParticle(matched.info)
      }
    }

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      zoomLevel = clamp(zoomLevel + ev.deltaY * 0.006, MIN_ZOOM_3D, MAX_ZOOM_3D)
    }

    const onTouchMoveLock = (ev: TouchEvent) => {
      // Prevent page scrolling/pinch-zooming while manipulating or zooming the 3D model
      ev.preventDefault()
    }

    const onGesturePrevent = (ev: Event) => {
      // Prevent iOS Safari native page pinch-zoom gesture while pinching model
      ev.preventDefault()
    }

    const dom = renderer.domElement
    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('pointermove', onPointerMove)
    dom.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('pointercancel', onPointerCancel)
    dom.addEventListener('wheel', onWheel, { passive: false })
    dom.addEventListener('touchmove', onTouchMoveLock, { passive: false })
    dom.addEventListener('gesturestart', onGesturePrevent, { passive: false })
    dom.addEventListener('gesturechange', onGesturePrevent, { passive: false })
    dom.addEventListener('dblclick', onDoubleClick)
    dom.addEventListener('contextmenu', onContextMenu)

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return
      const w = Math.max(180, container.clientWidth)
      const h = Math.max(180, container.clientHeight)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    let rafId = 0
    let lastTime = performance.now()
    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) * 0.001)
      lastTime = now

      // J-Space gesture rotation & zoom integration
      const gs = gestureRef.current
      if (gs.activeGesture === 'rotate') {
        targetRotY += gs.rotateDelta.x * 5.2
        targetRotX = clamp(targetRotX + gs.rotateDelta.y * 4.5, -1.45, 1.45)
      }
      if (gs.activeGesture === 'zoomIn' || gs.activeGesture === 'zoomOut') {
        zoomLevel = clamp(zoomLevel - gs.zoomDelta * 45, MIN_ZOOM_3D, MAX_ZOOM_3D)
      }

      if (autoRotate && !isMouseDragging && activePointers.size === 0) {
        targetRotY += dt * 0.35 * animationSpeed
      }

      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.14
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.14
      rootGroup.position.x += (targetPanX - rootGroup.position.x) * 0.18
      rootGroup.position.y += (targetPanY - rootGroup.position.y) * 0.18
      camera.position.z += (zoomLevel - camera.position.z) * 0.14

      if (animationSpeed > 0) {
        for (const e of electronRunners) {
          e.angle += dt * e.speed * animationSpeed
          e.sprite.position.set(Math.cos(e.angle) * e.radius, Math.sin(e.angle) * e.radius, 0)
        }
      }

      renderer.render(scene, camera)
      rafId = requestAnimationFrame(animate)
    }
    rafId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('pointercancel', onPointerCancel)
      dom.removeEventListener('wheel', onWheel)
      dom.removeEventListener('touchmove', onTouchMoveLock)
      dom.removeEventListener('gesturestart', onGesturePrevent)
      dom.removeEventListener('gesturechange', onGesturePrevent)
      dom.removeEventListener('dblclick', onDoubleClick)
      dom.removeEventListener('contextmenu', onContextMenu)
      protonTex.dispose()
      neutronTex.dispose()
      electronTex.dispose()
      haloGeo.dispose()
      haloMat.dispose()
      renderer.dispose()
    }
  }, [
    effectiveMode,
    protons,
    neutrons,
    shells,
    nucleusExpanded,
    nucleusZoom,
    autoRotate,
    animationSpeed,
    highlightRole,
    resetSignal,
    compact,
    ecoMode,
    onSelectParticle,
    showResetFeedback,
  ])

  // 2D Interactive Pan / Pinch-Zoom / Double-Tap Reset handlers (crash-safe: never dereference mutable refs inside React state updaters!)
  const handle2dPointerDown = (ev: React.PointerEvent) => {
    try {
      stage2dRef.current?.setPointerCapture?.(ev.pointerId)
    } catch {
      // Ignore Safari / synthetic pointer capture errors
    }
    if (ev.pointerType === 'touch') {
      pointers2dRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
      if (pointers2dRef.current.size === 1) {
        moved2dRef.current = 0
        hadMultiTouch2dRef.current = false
        lastTwoMetrics2dRef.current = null
      } else if (pointers2dRef.current.size >= 2) {
        hadMultiTouch2dRef.current = true
        const [p1, p2] = [...pointers2dRef.current.values()]
        if (p1 && p2) {
          lastTwoMetrics2dRef.current = computeTwoPointMetrics(p1, p2)
        }
      }
      return
    }
    lastMouse2dRef.current = { x: ev.clientX, y: ev.clientY }
  }

  const handle2dPointerMove = (ev: React.PointerEvent) => {
    if (ev.pointerType === 'touch') {
      const prevPt = pointers2dRef.current.get(ev.pointerId)
      if (!prevPt) return
      moved2dRef.current += Math.hypot(ev.clientX - prevPt.x, ev.clientY - prevPt.y)
      pointers2dRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
      if (pointers2dRef.current.size >= 2) {
        const [p1, p2] = [...pointers2dRef.current.values()]
        if (!p1 || !p2) return
        const metrics = computeTwoPointMetrics(p1, p2)
        const prevMetrics = lastTwoMetrics2dRef.current
        // Update ref immediately, using immutable local copies inside React state updaters!
        lastTwoMetrics2dRef.current = metrics
        if (prevMetrics) {
          const dmx = metrics.midpoint.x - prevMetrics.midpoint.x
          const dmy = metrics.midpoint.y - prevMetrics.midpoint.y
          const prevDist = prevMetrics.distance
          const nextDist = metrics.distance
          setPan2d((cur) => {
            const next = applyPan2D(cur.x, cur.y, dmx, dmy)
            return { x: next.panX, y: next.panY }
          })
          setZoom2d((cur) => applyPinchZoom2D(cur, prevDist, nextDist))
        }
      }
      return
    }

    if (isMouseLeftRightPan(ev.buttons) && lastMouse2dRef.current) {
      const dx = ev.clientX - lastMouse2dRef.current.x
      const dy = ev.clientY - lastMouse2dRef.current.y
      lastMouse2dRef.current = { x: ev.clientX, y: ev.clientY }
      setPan2d((cur) => {
        const next = applyPan2D(cur.x, cur.y, dx, dy)
        return { x: next.panX, y: next.panY }
      })
    } else if (ev.buttons !== 0) {
      lastMouse2dRef.current = { x: ev.clientX, y: ev.clientY }
    }
  }

  const handle2dPointerUp = (ev: React.PointerEvent) => {
    if (ev.pointerType === 'touch') {
      pointers2dRef.current.delete(ev.pointerId)
      if (pointers2dRef.current.size < 2) {
        lastTwoMetrics2dRef.current = null
      }
      if (pointers2dRef.current.size === 0) {
        const wasSingleTap = !hadMultiTouch2dRef.current && moved2dRef.current < 10
        hadMultiTouch2dRef.current = false
        if (wasSingleTap) {
          const now = performance.now()
          if (isDoubleTap(lastTap2dRef.current, now, ev.clientX, ev.clientY)) {
            lastTap2dRef.current = null
            setPan2d({ x: 0, y: 0 })
            setZoom2d(1)
            showResetFeedback()
            return
          }
          lastTap2dRef.current = { time: now, x: ev.clientX, y: ev.clientY }
        }
      }
      return
    }
    if (ev.buttons === 0) lastMouse2dRef.current = null
  }

  // Non-passive native wheel, touchmove & Safari gesture listeners on 2D stage so zooming/pinching NEVER scrolls the page
  useEffect(() => {
    if (effectiveMode !== '2d') return
    const el = stage2dRef.current
    if (!el) return
    const onNativeWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      ev.stopPropagation()
      setZoom2d((cur) => clamp(cur - ev.deltaY * 0.0015, MIN_ZOOM_2D, MAX_ZOOM_2D))
    }
    const onNativeTouchMove = (ev: TouchEvent) => {
      ev.preventDefault()
    }
    const onGesturePrevent = (ev: Event) => {
      ev.preventDefault()
    }
    el.addEventListener('wheel', onNativeWheel, { passive: false })
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false })
    el.addEventListener('gesturestart', onGesturePrevent, { passive: false })
    el.addEventListener('gesturechange', onGesturePrevent, { passive: false })
    return () => {
      el.removeEventListener('wheel', onNativeWheel)
      el.removeEventListener('touchmove', onNativeTouchMove)
      el.removeEventListener('gesturestart', onGesturePrevent)
      el.removeEventListener('gesturechange', onGesturePrevent)
    }
  }, [effectiveMode])

  const handle2dDoubleClick = (ev: React.MouseEvent) => {
    if (ev.button === 0) {
      setPan2d({ x: 0, y: 0 })
      setZoom2d(1)
      showResetFeedback()
    }
  }

  // 2D Crisp SVG Bohr Diagram Mode (optimized for back-row classroom counting)
  const svgNucleons = useMemo(() => {
    const items: Array<{ kind: 'proton' | 'neutron'; x: number; y: number }> = []
    const kinds: Array<'proton' | 'neutron'> = []
    const maxLen = Math.max(protons, neutrons)
    for (let i = 0; i < maxLen; i++) {
      if (i < protons) kinds.push('proton')
      if (i < neutrons) kinds.push('neutron')
    }
    const golden = Math.PI * (3 - Math.sqrt(5))
    const step = nucleusExpanded ? 14.5 : 8.2
    kinds.forEach((kind, idx) => {
      const r = idx === 0 ? 0 : Math.sqrt(idx) * step
      const a = idx * golden
      items.push({ kind, x: 220 + Math.cos(a) * r, y: 220 + Math.sin(a) * r })
    })
    return items
  }, [protons, neutrons, nucleusExpanded])

  if (effectiveMode === '2d') {
    const viewBox = nucleusZoom ? '110 110 220 220' : '0 0 440 440'
    const ringRadii = [78, 118, 156, 192]
    const shellLabels = ['K', 'L', 'M', 'N']
    return (
      <div
        ref={stage2dRef}
        className={`atom-stage atom-stage-2d ${compact ? 'is-compact' : ''}`}
        onPointerDown={handle2dPointerDown}
        onPointerMove={handle2dPointerMove}
        onPointerUp={handle2dPointerUp}
        onPointerCancel={handle2dPointerUp}
        onDoubleClick={handle2dDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className="atom-2d-viewport"
          style={{ transform: `translate(${pan2d.x}px, ${pan2d.y}px) scale(${zoom2d})` }}
        >
          <svg
            viewBox={viewBox}
            className="atom-svg-2d"
            role="img"
            aria-label={`2D 原子結構模型：${protons} 質子、${neutrons} 中子、${electrons} 電子`}
          >
            {/* Nucleus glow */}
            <circle
              cx="220"
              cy="220"
              r={nucleusExpanded ? 54 : 34}
              fill="rgba(239, 68, 68, 0.1)"
              stroke={highlightRole === 'nucleus' ? '#ffd978' : 'rgba(239, 68, 68, 0.35)'}
              strokeWidth={highlightRole === 'nucleus' ? 2.5 : 1.2}
              strokeDasharray="4 4"
            />

            {/* Shells */}
            {shells.map((count, sIdx) => {
              const radius = ringRadii[sIdx] ?? 78 + sIdx * 38
              return (
                <g key={`shell-${sIdx}`}>
                  <circle
                    cx="220"
                    cy="220"
                    r={radius}
                    fill="none"
                    stroke={highlightRole === 'electron' ? '#7dd3fc' : 'rgba(56, 189, 248, 0.38)'}
                    strokeWidth={highlightRole === 'electron' ? 2.4 : 1.5}
                  />
                  {showLabels && !nucleusZoom && (
                    <text x={220 + radius + 5} y={224} className="atom-2d-shell-label">
                      {shellLabels[sIdx] ?? `L${sIdx + 1}`}({count})
                    </text>
                  )}
                  {Array.from({ length: count }).map((_, eIdx) => {
                    const angle = -Math.PI / 2 + (eIdx / count) * Math.PI * 2
                    const ex = 220 + Math.cos(angle) * radius
                    const ey = 220 + Math.sin(angle) * radius
                    const dimmed = highlightRole !== 'none' && highlightRole !== 'electron'
                    return (
                      <g
                        key={`e-${sIdx}-${eIdx}`}
                        className="atom-2d-particle"
                        opacity={dimmed ? 0.25 : 1}
                        onClick={() => onSelectParticle?.(makeParticleInfo('electron', sIdx))}
                      >
                        <circle cx={ex} cy={ey} r="10.5" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.6" />
                        <text x={ex} y={ey + 4.5} textAnchor="middle" className="atom-2d-symbol dark">
                          −
                        </text>
                      </g>
                    )
                  })}
                </g>
              )
            })}

            {/* Nucleons */}
            {svgNucleons.map((n, idx) => {
              const isProton = n.kind === 'proton'
              const dimmed =
                highlightRole !== 'none' && highlightRole !== 'nucleus' && highlightRole !== n.kind
              return (
                <g
                  key={`n-${idx}`}
                  className="atom-2d-particle"
                  opacity={dimmed ? 0.25 : 1}
                  onClick={() => onSelectParticle?.(makeParticleInfo(n.kind))}
                >
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={nucleusExpanded ? 9.5 : 8}
                    fill={isProton ? '#ef4444' : '#cbd5e1'}
                    stroke={isProton ? '#fecaca' : '#64748b'}
                    strokeWidth="1.4"
                  />
                  <text
                    x={n.x}
                    y={n.y + 3.8}
                    textAnchor="middle"
                    className={`atom-2d-symbol ${isProton ? 'light' : 'dark'}`}
                  >
                    {isProton ? '+' : '0'}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
        {resetToast && <div className="atom-reset-toast">已重設模型視角</div>}
        {showLabels && !compact && (
          <div className="model-disclaimer">
            雙指縮放與平移・左＋右鍵平移・連點兩下重設｜國中簡化殼層模型（非真實軌道與比例）
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`atom-stage atom-stage-3d ${compact ? 'is-compact' : ''}`}>
      <div ref={containerRef} className="atom-webgl-host" />
      {resetToast && <div className="atom-reset-toast">已重設模型視角</div>}
      {showLabels && !compact && (
        <div className="model-disclaimer">
          單指／左鍵旋轉・雙指縮放與平移・左＋右鍵平移・連點兩下重設｜簡化殼層模型非真實軌道與比例
        </div>
      )}
    </div>
  )
}

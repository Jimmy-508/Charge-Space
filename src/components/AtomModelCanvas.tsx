import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { getElectronShells } from '../data/scienceModels'
import { useGesture } from '../gesture/GestureContext'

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
  const [webglFailed, setWebglFailed] = useState(false)
  const { status: gestureStatus } = useGesture()
  const gestureRef = useRef(gestureStatus)
  gestureRef.current = gestureStatus

  const shells = useMemo(() => getElectronShells(electrons), [electrons])
  const effectiveMode = viewMode === '3d' && !webglFailed ? '3d' : '2d'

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

    const width = Math.max(200, container.clientWidth)
    const height = Math.max(200, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ecoMode ? 1.25 : 2))
    renderer.setSize(width, height)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    let zoomLevel = nucleusZoom ? 3.9 : compact ? 9.4 : 10.6
    camera.position.set(0, 1.1, zoomLevel)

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

    // Pointer interaction: drag-rotate, wheel-zoom, click-inspect
    let isDragging = false
    let movedDist = 0
    let lastX = 0
    let lastY = 0
    let targetRotX = 0.25
    let targetRotY = 0.4

    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true
      movedDist = 0
      lastX = ev.clientX
      lastY = ev.clientY
      renderer.domElement.setPointerCapture?.(ev.pointerId)
    }

    const onPointerMove = (ev: PointerEvent) => {
      if (!isDragging) return
      const dx = ev.clientX - lastX
      const dy = ev.clientY - lastY
      movedDist += Math.hypot(dx, dy)
      lastX = ev.clientX
      lastY = ev.clientY
      targetRotY += dx * 0.009
      targetRotX = Math.max(-1.45, Math.min(1.45, targetRotX + dy * 0.009))
    }

    const onPointerUp = (ev: PointerEvent) => {
      isDragging = false
      if (movedDist < 6 && onSelectParticle) {
        const rect = renderer.domElement.getBoundingClientRect()
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointerNdc, camera)
        const hits = raycaster.intersectObjects(clickableSprites.map((c) => c.sprite))
        if (hits.length > 0) {
          const matched = clickableSprites.find((c) => c.sprite === hits[0].object)
          if (matched) onSelectParticle(matched.info)
        }
      }
    }

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      zoomLevel = Math.max(3.2, Math.min(15.5, zoomLevel + ev.deltaY * 0.006))
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false })

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return
      const w = Math.max(200, container.clientWidth)
      const h = Math.max(200, container.clientHeight)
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
        targetRotX = Math.max(-1.45, Math.min(1.45, targetRotX + gs.rotateDelta.y * 4.5))
      }
      if (gs.activeGesture === 'zoomIn' || gs.activeGesture === 'zoomOut') {
        zoomLevel = Math.max(3.2, Math.min(15.5, zoomLevel - gs.zoomDelta * 45))
      }

      if (autoRotate && !isDragging) {
        targetRotY += dt * 0.35 * animationSpeed
      }

      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.14
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.14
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('wheel', onWheel)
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
  ])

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
      <div className={`atom-stage atom-stage-2d ${compact ? 'is-compact' : ''}`}>
        <svg viewBox={viewBox} className="atom-svg-2d" role="img" aria-label={`2D 原子結構模型：${protons} 質子、${neutrons} 中子、${electrons} 電子`}>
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
        {showLabels && !compact && (
          <div className="model-disclaimer">
            國中簡化殼層模型示意：電子殼層並非電子真實軌道，原子核與電子距離亦未依真實比例繪製。
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`atom-stage atom-stage-3d ${compact ? 'is-compact' : ''}`}>
      <div ref={containerRef} className="atom-webgl-host" />
      {showLabels && !compact && (
        <div className="model-disclaimer">
          拖曳旋轉・滾輪縮放・點擊粒子檢視｜簡化殼層模型非真實軌道與比例
        </div>
      )}
    </div>
  )
}

import { describe, expect, it } from 'vitest'
import { ELEMENTS, formatAtomicWeightDisplay, getElementByZ, searchElements } from '../data/elements'
import {
  ALL_ISOTOPES,
  COMMON_IONS,
  COULOMB_MIN_DISTANCE,
  FRICTION_PAIRS,
  ISOTOPE_GROUPS,
  calculateParticles,
  computeCoulombForce,
  computeFrictionState,
  computeInductionState,
  getElectronShells,
} from '../data/scienceModels'
import { ALL_QUIZ_CATEGORIES, generateNextQuestion, generateQuestionByCategory } from '../data/quizGenerator'
import { ChargeGestureStateMachine, BRIEF_LOSS_GRACE_MS, LONG_LOSS_RELEASE_MS } from '../gesture/gestureStateMachine'
import type { TrackedHand } from '../gesture/gestureTypes'
import {
  MAX_ZOOM_2D,
  MAX_ZOOM_3D,
  MIN_ZOOM_2D,
  MIN_ZOOM_3D,
  applyPan2D,
  applyPan3D,
  applyPinchZoom2D,
  applyPinchZoom3D,
  areRectsTouching,
  computeTwoPointMetrics,
  createDefaultTransform3D,
  isDoubleTap,
  isMouseLeftRightPan,
} from '../components/atomInteractionMath'

function makeSimulatedHand(overrides: Partial<TrackedHand> & { id: string }): TrackedHand {
  const baseLandmarks = Array.from({ length: 21 }, (_, idx) => ({
    x: 0.4 + (idx % 5) * 0.02,
    y: 0.5 + Math.floor(idx / 5) * 0.02,
  }))
  return {
    id: overrides.id,
    handedness: overrides.handedness ?? overrides.id,
    trackingConfidence: 0.95,
    gesture: overrides.gesture ?? 'open',
    indexTip: overrides.indexTip ?? { x: 0.4, y: 0.5 },
    pinchPoint: overrides.pinchPoint ?? { x: 0.4, y: 0.5 },
    pinchRatio: overrides.pinchRatio ?? 0.9,
    pointer: overrides.pointer ?? { x: 0.4, y: 0.5 },
    landmarks: overrides.landmarks ?? baseLandmarks,
    palmCenter: overrides.palmCenter ?? { x: 0.4, y: 0.5 },
    palmSize: overrides.palmSize ?? 0.12,
    palmFacing: overrides.palmFacing ?? true,
    palmSide: overrides.palmSide ?? 0.5,
  }
}

describe('1. Periodic Table (118 Elements Scientific Accuracy)', () => {
  it('contains exactly 118 elements with sequential Z=1..118 and unique symbols', () => {
    expect(ELEMENTS).toHaveLength(118)
    const symbols = new Set<string>()
    const gridCoords = new Set<string>()
    ELEMENTS.forEach((el, idx) => {
      expect(el.z).toBe(idx + 1)
      expect(symbols.has(el.symbol)).toBe(false)
      symbols.add(el.symbol)
      const coord = `${el.gridRow}:${el.gridCol}`
      expect(gridCoords.has(coord)).toBe(false)
      gridCoords.add(coord)
      expect(el.gridCol).toBeGreaterThanOrEqual(1)
      expect(el.gridCol).toBeLessThanOrEqual(18)
    })
  })

  it('places Lanthanides (57-71) and Actinides (89-103) in dedicated f-block rows', () => {
    for (let z = 57; z <= 71; z++) {
      const el = getElementByZ(z)
      expect(el.gridRow).toBe(9)
      expect(el.group).toBeNull()
    }
    for (let z = 89; z <= 103; z++) {
      const el = getElementByZ(z)
      expect(el.gridRow).toBe(10)
      expect(el.group).toBeNull()
    }
  })

  it('marks Junior High key elements (1..20 + Fe, Cu, Zn, Ag, Au, Hg) and formats non-standard weights in brackets', () => {
    for (let z = 1; z <= 20; z++) {
      expect(getElementByZ(z).isJuniorHighKey).toBe(true)
    }
    for (const z of [26, 29, 30, 47, 79, 80]) {
      expect(getElementByZ(z).isJuniorHighKey).toBe(true)
    }
    const tc = getElementByZ(43)
    expect(tc.standardAtomicWeight).toBeNull()
    expect(formatAtomicWeightDisplay(tc)).toBe('[98]')
    expect(searchElements('鈉').some((e) => e.z === 11)).toBe(true)
    expect(searchElements('Cl').some((e) => e.z === 17)).toBe(true)
  })
})

describe('2. Atom, Symbol, Isotopes & Ions Calculations', () => {
  it('computes 23_11 Na+ and other CAP exam cases accurately', () => {
    const naPlus = calculateParticles(11, 23, 1)
    expect(naPlus.protons).toBe(11)
    expect(naPlus.neutrons).toBe(12)
    expect(naPlus.electrons).toBe(10)
    expect(naPlus.netCharge).toBe(1)
    expect(naPlus.chargeType).toBe('positive')
    expect(naPlus.shells).toEqual([2, 8])

    const clMinus = calculateParticles(17, 35, -1)
    expect(clMinus.protons).toBe(17)
    expect(clMinus.neutrons).toBe(18)
    expect(clMinus.electrons).toBe(18)
    expect(clMinus.shells).toEqual([2, 8, 8])

    const c14 = calculateParticles(6, 14, 0)
    expect(c14.protons).toBe(6)
    expect(c14.neutrons).toBe(8)
    expect(c14.electrons).toBe(6)
    expect(c14.chargeType).toBe('neutral')
  })

  it('validates all built-in isotopes and marks radioactive isotopes accurately', () => {
    expect(ISOTOPE_GROUPS.length).toBeGreaterThanOrEqual(4)
    expect(ALL_ISOTOPES.map((i) => i.id)).toEqual(
      expect.arrayContaining(['H-1', 'H-2', 'H-3', 'C-12', 'C-13', 'C-14', 'O-16', 'O-17', 'O-18', 'Cl-35', 'Cl-37']),
    )
    for (const group of ISOTOPE_GROUPS) {
      for (const iso of group.isotopes) {
        expect(iso.protons).toBe(group.z)
        expect(iso.protons + iso.neutrons).toBe(iso.massNumber)
      }
    }
    expect(ALL_ISOTOPES.find((i) => i.id === 'H-3')?.isStable).toBe(false)
    expect(ALL_ISOTOPES.find((i) => i.id === 'C-14')?.isStable).toBe(false)
    expect(ALL_ISOTOPES.find((i) => i.id === 'C-12')?.isStable).toBe(true)
  })

  it('validates all 9 common ions electron counts and shell configs', () => {
    expect(COMMON_IONS).toHaveLength(9)
    for (const ion of COMMON_IONS) {
      const calc = calculateParticles(ion.z, ion.massNumber, ion.charge)
      expect(calc.electrons).toBe(ion.electronCount)
      expect(getElectronShells(ion.electronCount)).toEqual(ion.shells)
    }
  })
})

describe('3. Electrostatics Physics Models (Friction, Coulomb, Induction)', () => {
  it('strictly conserves total charge and total electrons during friction charging', () => {
    for (const pair of FRICTION_PAIRS) {
      for (let t = 0; t <= pair.maxTransferElectrons; t++) {
        const state = computeFrictionState(pair, t)
        expect(state.totalNetCharge).toBe(0)
        expect(state.totalElectrons).toBe(pair.leftObject.initialElectrons + pair.rightObject.initialElectrons)
        expect(state.leftProtons).toBe(pair.leftObject.initialProtons)
        expect(state.rightProtons).toBe(pair.rightObject.initialProtons)
      }
    }
    const glassSilk = computeFrictionState(FRICTION_PAIRS[0], 3)
    expect(glassSilk.leftNetCharge).toBe(3)
    expect(glassSilk.rightNetCharge).toBe(-3)

    const plasticFur = computeFrictionState(FRICTION_PAIRS[1], 3)
    expect(plasticFur.leftNetCharge).toBe(-3)
    expect(plasticFur.rightNetCharge).toBe(3)
  })

  it('computes Coulomb attraction/repulsion, inverse-square scaling, equal/opposite forces, and clamps min distance', () => {
    const attract = computeCoulombForce(2, -4, 2)
    expect(attract.interaction).toBe('attract')
    expect(attract.forceOn1Sign).toBe(1)
    expect(attract.forceOn2Sign).toBe(-1)

    const repelHalfDist = computeCoulombForce(2, 4, 1)
    const repelFullDist = computeCoulombForce(2, 4, 2)
    expect(repelHalfDist.interaction).toBe('repel')
    expect(repelHalfDist.forceMagnitude).toBeCloseTo(repelFullDist.forceMagnitude * 4, 2)

    const clamped = computeCoulombForce(5, -5, 0.001)
    expect(clamped.clampedDistance).toBe(COULOMB_MIN_DISTANCE)
    expect(Number.isFinite(clamped.forceMagnitude)).toBe(true)
  })

  it('models electrostatic induction, net neutrality without grounding, and attraction from near/far asymmetry', () => {
    const negClose = computeInductionState({
      rodCharge: -6,
      proximity: 0.9,
      grounded: false,
      touched: false,
      retainedCharge: 0,
    })
    expect(negClose.electronShift).toBeGreaterThan(0)
    expect(negClose.nearEndChargeLabel).toBe('帶正電')
    expect(negClose.farEndChargeLabel).toBe('帶負電')
    expect(negClose.sphereNetCharge).toBe(0)
    expect(negClose.nearForceStrength).toBeGreaterThan(negClose.farForceStrength)
    expect(negClose.netAttractionStrength).toBeGreaterThan(0)

    const rodRemoved = computeInductionState({
      rodCharge: -6,
      proximity: 0,
      grounded: false,
      touched: false,
      retainedCharge: 0,
    })
    expect(rodRemoved.electronShift).toBe(0)
    expect(rodRemoved.nearEndChargeLabel).toBe('均勻中性')

    const grounded = computeInductionState({
      rodCharge: -6,
      proximity: 0.9,
      grounded: true,
      touched: false,
      retainedCharge: 0,
    })
    expect(grounded.sphereNetCharge).toBeGreaterThan(0)
    expect(grounded.electroscopeAngleDeg).toBe(0)

    // Classic CAP exam concept: removing rod while STILL grounded returns net charge to 0
    const rodRemovedWhileGrounded = computeInductionState({
      rodCharge: -6,
      proximity: 0,
      grounded: true,
      touched: false,
      retainedCharge: 4,
    })
    expect(rodRemovedWhileGrounded.sphereNetCharge).toBe(0)

    // Electroscope superposition: negatively charged electroscope + negative rod widens angle, positive rod narrows it
    const esSame = computeInductionState({
      rodCharge: -6,
      proximity: 0.8,
      grounded: false,
      touched: false,
      retainedCharge: -4,
    })
    const esOpp = computeInductionState({
      rodCharge: 6,
      proximity: 0.8,
      grounded: false,
      touched: false,
      retainedCharge: -4,
    })
    expect(esSame.electroscopeAngleDeg).toBeGreaterThan(esOpp.electroscopeAngleDeg)
  })
})

describe('4. Parametric Quiz Generator Logic Verification', () => {
  it('generates valid 4-option self-authored questions for every single category', () => {
    for (const cat of ALL_QUIZ_CATEGORIES) {
      for (let i = 0; i < 4; i++) {
        const q = generateQuestionByCategory(cat)
        expect(q.options).toHaveLength(4)
        expect(new Set(q.options).size).toBe(4)
        expect(q.correctIndex).toBeGreaterThanOrEqual(0)
        expect(q.correctIndex).toBeLessThan(4)
        expect(q.stepsZh.length).toBeGreaterThan(0)
        expect(q.isSelfAuthored).toBe(true)
      }
    }
    const q1 = generateNextQuestion([], 'all')
    const q2 = generateNextQuestion([q1.promptZh], 'all')
    expect(q2.promptZh).not.toBe(q1.promptZh)
  })
})

describe('5. Simulated-Gesture State Machine (Stabilization, Lock, Grace, Zoom Exclusion)', () => {
  const video = { width: 640, height: 480 }
  const viewport = { width: 1280, height: 720 }
  const cfg = { sensitivity: 1, activeMargin: 0.08, zoomModeEnabled: true }

  it('requires consecutive frames to confirm pinch & applies hysteresis release', () => {
    const fsm = new ChargeGestureStateMachine()
    const hPinch = makeSimulatedHand({ id: 'Right', pinchRatio: 0.35 })

    // Frame 1: debouncing (not yet pinching)
    const s1 = fsm.update([hPinch], 100, true, 'ready', video, viewport, cfg)
    expect(s1.handStates[0].isPinching).toBe(false)

    // Frame 2: confirmed pinch!
    const s2 = fsm.update([hPinch], 130, true, 'ready', video, viewport, cfg)
    expect(s2.handStates[0].isPinching).toBe(true)
    expect(s2.handStates[0].justPinched).toBe(true)

    // Hysteresis zone (0.48 is > enter 0.42 but < exit 0.56) -> remains pinching
    const hMid = makeSimulatedHand({ id: 'Right', pinchRatio: 0.48 })
    const s3 = fsm.update([hMid], 160, true, 'ready', video, viewport, cfg)
    expect(s3.handStates[0].isPinching).toBe(true)

    // Wide open (> 0.56) for 2 frames -> cleanly releases
    const hOpen = makeSimulatedHand({ id: 'Right', pinchRatio: 0.75 })
    fsm.update([hOpen], 190, true, 'ready', video, viewport, cfg)
    const s5 = fsm.update([hOpen], 220, true, 'ready', video, viewport, cfg)
    expect(s5.handStates[0].isPinching).toBe(false)
    expect(s5.handStates[0].justReleased).toBe(true)
  })

  it('prevents two hands from locking the same object & blocks zoom during dual-hand drag', () => {
    const fsm = new ChargeGestureStateMachine()
    const left = makeSimulatedHand({ id: 'Left', pinchRatio: 0.3, palmCenter: { x: 0.25, y: 0.5 } })
    const right = makeSimulatedHand({ id: 'Right', pinchRatio: 0.3, palmCenter: { x: 0.75, y: 0.5 } })

    fsm.update([left, right], 100, true, 'ready', video, viewport, cfg)
    const s2 = fsm.update([left, right], 130, true, 'ready', video, viewport, cfg)

    expect(fsm.tryLockObject('Left', 'obj-A')).toBe(true)
    // Right hand MUST NOT steal obj-A
    expect(fsm.tryLockObject('Right', 'obj-A')).toBe(false)
    // Right hand CAN lock distinct obj-B independently
    expect(fsm.tryLockObject('Right', 'obj-B')).toBe(true)
    expect(s2.activeGesture).toBe('pinchDrag')
    expect(s2.zoomDelta).toBe(0)
  })

  it('holds grabbed object smoothly during brief hand loss and safely releases after long loss', () => {
    const fsm = new ChargeGestureStateMachine()
    const hand = makeSimulatedHand({ id: 'Right', pinchRatio: 0.32 })
    fsm.update([hand], 100, true, 'ready', video, viewport, cfg)
    fsm.update([hand], 130, true, 'ready', video, viewport, cfg)
    expect(fsm.tryLockObject('Right', 'electron-1')).toBe(true)

    // Brief loss (inside grace period): still holds object without jump
    const sGrace = fsm.update([], 130 + BRIEF_LOSS_GRACE_MS - 40, true, 'ready', video, viewport, cfg)
    expect(sGrace.handStates).toHaveLength(1)
    expect(sGrace.handStates[0].isLostGrace).toBe(true)
    expect(sGrace.handStates[0].grabbedObjectId).toBe('electron-1')

    // Past brief grace -> safe release event emitted
    const sRelease = fsm.update([], 130 + BRIEF_LOSS_GRACE_MS + 60, true, 'ready', video, viewport, cfg)
    expect(sRelease.handStates[0].justReleased).toBe(true)
    expect(sRelease.handStates[0].grabbedObjectId).toBeNull()

    // Past long loss -> tracker purged completely
    const sGone = fsm.update([], 130 + LONG_LOSS_RELEASE_MS + 100, true, 'ready', video, viewport, cfg)
    expect(sGone.handStates).toHaveLength(0)
  })
})

describe('6. Atom Model Direct Interactions (Double-Tap Reset, Two-Finger Pinch/Pan, Left+Right Mouse Pan)', () => {
  it('detects double-tap within delay & distance thresholds and resets transform cleanly', () => {
    const first = { time: 1000, x: 200, y: 200 }
    expect(isDoubleTap(first, 1220, 212, 208)).toBe(true)
    expect(isDoubleTap(first, 1500, 200, 200)).toBe(false)
    expect(isDoubleTap(first, 1150, 280, 200)).toBe(false)

    const def = createDefaultTransform3D(10.6)
    expect(def.panX).toBe(0)
    expect(def.panY).toBe(0)
    expect(def.zoom).toBe(10.6)
  })

  it('detects Left+Right mouse button pan (buttons bitmask === 3) and applies clamped pan', () => {
    expect(isMouseLeftRightPan(3)).toBe(true)
    expect(isMouseLeftRightPan(1)).toBe(false)
    expect(isMouseLeftRightPan(2)).toBe(false)

    const p3d = applyPan3D(0, 0, 100, -50, 10, 500)
    expect(p3d.panX).toBeGreaterThan(0)
    expect(p3d.panY).toBeGreaterThan(0) // screen up (-dy) moves model up (+panY)

    const p2d = applyPan2D(0, 0, 50, -30)
    expect(p2d).toEqual({ panX: 50, panY: -30 })
  })

  it('computes two-finger midpoint/distance and applies pinch zoom in & out with bounds', () => {
    const m1 = computeTwoPointMetrics({ x: 100, y: 200 }, { x: 200, y: 200 })
    const m2 = computeTwoPointMetrics({ x: 50, y: 200 }, { x: 250, y: 200 })
    expect(m1.midpoint).toEqual({ x: 150, y: 200 })
    expect(m2.distance).toBe(200)

    // Spreading fingers (100 -> 200): 3D camera moves closer (zoom value decreases), 2D scale increases
    const z3dIn = applyPinchZoom3D(10, m1.distance, m2.distance)
    expect(z3dIn).toBeLessThan(10)
    expect(z3dIn).toBeGreaterThanOrEqual(MIN_ZOOM_3D)
    expect(applyPinchZoom3D(10, 200, 10)).toBe(MAX_ZOOM_3D)

    const z2dIn = applyPinchZoom2D(1, m1.distance, m2.distance)
    expect(z2dIn).toBeGreaterThan(1)
    expect(z2dIn).toBeLessThanOrEqual(MAX_ZOOM_2D)
    expect(applyPinchZoom2D(1, 200, 10)).toBe(MIN_ZOOM_2D)
  })

  it('requires true edge-to-edge bounding-box contact for friction electron transfer', () => {
    const left = { left: 100, right: 300, top: 100, bottom: 200 }
    const farRight = { left: 340, right: 540, top: 100, bottom: 200 }
    const touchingRight = { left: 301, right: 501, top: 100, bottom: 200 }
    const overlappingRight = { left: 260, right: 460, top: 130, bottom: 230 }
    const verticallySeparated = { left: 250, right: 450, top: 240, bottom: 340 }

    expect(areRectsTouching(left, farRight)).toBe(false)
    expect(areRectsTouching(left, verticallySeparated)).toBe(false)
    expect(areRectsTouching(left, touchingRight)).toBe(true)
    expect(areRectsTouching(left, overlappingRight)).toBe(true)
  })
})

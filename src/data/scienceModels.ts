import type { CommonIonData, IsotopeData } from '../types/chargeSpace'
import { getElementByZ } from './elements'

export interface ParticleSummary {
  z: number
  massNumber: number
  protons: number
  neutrons: number
  electrons: number
  positiveCharge: number
  negativeCharge: number
  netCharge: number
  chargeLabelZh: '帶正電' | '帶負電' | '電中性'
  chargeType: 'positive' | 'negative' | 'neutral'
  shells: number[]
  isValid: boolean
}

export function getElectronShells(electronCount: number): number[] {
  const count = Math.max(0, Math.floor(electronCount))
  if (count === 0) return []
  // Simplified junior high shell capacities (2, 8, 8, 2 for Z <= 20; 2, 8, 18, 32 beyond)
  const capacities = count <= 20 ? [2, 8, 8, 2] : [2, 8, 18, 32, 32, 18, 8]
  const shells: number[] = []
  let remaining = count
  for (const cap of capacities) {
    if (remaining <= 0) break
    const placed = Math.min(remaining, cap)
    shells.push(placed)
    remaining -= placed
  }
  return shells
}

export function calculateParticles(z: number, massNumber: number, charge = 0): ParticleSummary {
  const protons = Math.max(1, Math.round(z))
  const a = Math.max(protons, Math.round(massNumber))
  const neutrons = a - protons
  const electrons = Math.max(0, protons - Math.round(charge))
  const netCharge = protons - electrons
  const chargeType: ParticleSummary['chargeType'] =
    netCharge > 0 ? 'positive' : netCharge < 0 ? 'negative' : 'neutral'
  const chargeLabelZh: ParticleSummary['chargeLabelZh'] =
    netCharge > 0 ? '帶正電' : netCharge < 0 ? '帶負電' : '電中性'
  return {
    z: protons,
    massNumber: a,
    protons,
    neutrons,
    electrons,
    positiveCharge: protons,
    negativeCharge: -electrons,
    netCharge,
    chargeLabelZh,
    chargeType,
    shells: getElectronShells(electrons),
    isValid: protons >= 1 && neutrons >= 0 && electrons >= 0 && protons - electrons === charge,
  }
}

export function formatChargeSuperscript(charge: number): string {
  if (charge === 0) return ''
  if (charge === 1) return '+'
  if (charge === -1) return '−'
  return charge > 0 ? `${charge}+` : `${Math.abs(charge)}−`
}

export function formatSignedCharge(charge: number): string {
  if (charge === 0) return '0'
  return charge > 0 ? `+${charge}` : `${charge}`
}

export const ISOTOPE_GROUPS: Array<{
  z: number
  symbol: string
  nameZh: string
  isotopes: IsotopeData[]
}> = [
  {
    z: 1,
    symbol: 'H',
    nameZh: '氫',
    isotopes: [
      {
        id: 'H-1',
        z: 1,
        symbol: 'H',
        nameZh: '氫-1（氕）',
        massNumber: 1,
        protons: 1,
        neutrons: 0,
        abundancePercent: 99.985,
        isStable: true,
        summaryZh: '自然界最常見的氫同位素，原子核僅含 1 個質子、沒有中子。',
      },
      {
        id: 'H-2',
        z: 1,
        symbol: 'H',
        nameZh: '氫-2（氘）',
        massNumber: 2,
        protons: 1,
        neutrons: 1,
        abundancePercent: 0.015,
        isStable: true,
        summaryZh: '俗稱重氫，原子核含 1 個質子與 1 個中子，可組成重水。',
      },
      {
        id: 'H-3',
        z: 1,
        symbol: 'H',
        nameZh: '氫-3（氚）',
        massNumber: 3,
        protons: 1,
        neutrons: 2,
        isStable: false,
        halfLifeNote: '具放射性（半衰期約 12.3 年），並非穩定原子核',
        summaryZh: '超重氫，含 1 個質子與 2 個中子，屬於放射性同位素。',
      },
    ],
  },
  {
    z: 6,
    symbol: 'C',
    nameZh: '碳',
    isotopes: [
      {
        id: 'C-12',
        z: 6,
        symbol: 'C',
        nameZh: '碳-12',
        massNumber: 12,
        protons: 6,
        neutrons: 6,
        abundancePercent: 98.93,
        isStable: true,
        summaryZh: '最常見的穩定碳同位素，亦作為原子量標準基準。',
      },
      {
        id: 'C-13',
        z: 6,
        symbol: 'C',
        nameZh: '碳-13',
        massNumber: 13,
        protons: 6,
        neutrons: 7,
        abundancePercent: 1.07,
        isStable: true,
        summaryZh: '穩定同位素，比碳-12 多 1 個中子，質子數仍為 6。',
      },
      {
        id: 'C-14',
        z: 6,
        symbol: 'C',
        nameZh: '碳-14',
        massNumber: 14,
        protons: 6,
        neutrons: 8,
        isStable: false,
        halfLifeNote: '具放射性（半衰期約 5730 年），常用於考古定年',
        summaryZh: '放射性同位素，含 6 個質子與 8 個中子，用於碳十四定年法。',
      },
    ],
  },
  {
    z: 8,
    symbol: 'O',
    nameZh: '氧',
    isotopes: [
      {
        id: 'O-16',
        z: 8,
        symbol: 'O',
        nameZh: '氧-16',
        massNumber: 16,
        protons: 8,
        neutrons: 8,
        abundancePercent: 99.757,
        isStable: true,
        summaryZh: '自然界絕大多數的氧原子皆為穩定同位素氧-16。',
      },
      {
        id: 'O-17',
        z: 8,
        symbol: 'O',
        nameZh: '氧-17',
        massNumber: 17,
        protons: 8,
        neutrons: 9,
        abundancePercent: 0.038,
        isStable: true,
        summaryZh: '穩定同位素，含 8 個質子與 9 個中子。',
      },
      {
        id: 'O-18',
        z: 8,
        symbol: 'O',
        nameZh: '氧-18',
        massNumber: 18,
        protons: 8,
        neutrons: 10,
        abundancePercent: 0.205,
        isStable: true,
        summaryZh: '穩定同位素，含 8 個質子與 10 個中子，常用於古氣候研究。',
      },
    ],
  },
  {
    z: 17,
    symbol: 'Cl',
    nameZh: '氯',
    isotopes: [
      {
        id: 'Cl-35',
        z: 17,
        symbol: 'Cl',
        nameZh: '氯-35',
        massNumber: 35,
        protons: 17,
        neutrons: 18,
        abundancePercent: 75.76,
        isStable: true,
        summaryZh: '自然界約佔 75.8%，含 17 個質子與 18 個中子。',
      },
      {
        id: 'Cl-37',
        z: 17,
        symbol: 'Cl',
        nameZh: '氯-37',
        massNumber: 37,
        protons: 17,
        neutrons: 20,
        abundancePercent: 24.24,
        isStable: true,
        summaryZh: '自然界約佔 24.2%，與氯-35 混合使氯平均原子量約為 35.45。',
      },
    ],
  },
]

export const ALL_ISOTOPES: IsotopeData[] = ISOTOPE_GROUPS.flatMap((g) => g.isotopes)

export const COMMON_IONS: CommonIonData[] = [
  { id: 'Na+', z: 11, symbol: 'Na', nameZh: '鈉離子', massNumber: 23, charge: 1, formula: 'Na⁺', electronCount: 10, shells: [2, 8], descriptionZh: '鈉原子失去最外層 1 個電子，質子 11 > 電子 10，帶 +1 正電。' },
  { id: 'K+', z: 19, symbol: 'K', nameZh: '鉀離子', massNumber: 39, charge: 1, formula: 'K⁺', electronCount: 18, shells: [2, 8, 8], descriptionZh: '鉀原子失去最外層 1 個電子，質子 19 > 電子 18，帶 +1 正電。' },
  { id: 'Mg2+', z: 12, symbol: 'Mg', nameZh: '鎂離子', massNumber: 24, charge: 2, formula: 'Mg²⁺', electronCount: 10, shells: [2, 8], descriptionZh: '鎂原子失去最外層 2 個電子，質子 12 > 電子 10，帶 +2 正電。' },
  { id: 'Ca2+', z: 20, symbol: 'Ca', nameZh: '鈣離子', massNumber: 40, charge: 2, formula: 'Ca²⁺', electronCount: 18, shells: [2, 8, 8], descriptionZh: '鈣原子失去最外層 2 個電子，質子 20 > 電子 18，帶 +2 正電。' },
  { id: 'Al3+', z: 13, symbol: 'Al', nameZh: '鋁離子', massNumber: 27, charge: 3, formula: 'Al³⁺', electronCount: 10, shells: [2, 8], descriptionZh: '鋁原子失去最外層 3 個電子，質子 13 > 電子 10，帶 +3 正電。' },
  { id: 'Cl-', z: 17, symbol: 'Cl', nameZh: '氯離子', massNumber: 35, charge: -1, formula: 'Cl⁻', electronCount: 18, shells: [2, 8, 8], descriptionZh: '氯原子得到 1 個電子填滿外層，電子 18 > 質子 17，帶 −1 負電。' },
  { id: 'O2-', z: 8, symbol: 'O', nameZh: '氧離子', massNumber: 16, charge: -2, formula: 'O²⁻', electronCount: 10, shells: [2, 8], descriptionZh: '氧原子得到 2 個電子填滿外層，電子 10 > 質子 8，帶 −2 負電。' },
  { id: 'F-', z: 9, symbol: 'F', nameZh: '氟離子', massNumber: 19, charge: -1, formula: 'F⁻', electronCount: 10, shells: [2, 8], descriptionZh: '氟原子得到 1 個電子填滿外層，電子 10 > 質子 9，帶 −1 負電。' },
  { id: 'S2-', z: 16, symbol: 'S', nameZh: '硫離子', massNumber: 32, charge: -2, formula: 'S²⁻', electronCount: 18, shells: [2, 8, 8], descriptionZh: '硫原子得到 2 個電子填滿外層，電子 18 > 質子 16，帶 −2 負電。' },
]

export interface FrictionPairData {
  id: 'glass-silk' | 'plastic-fur' | 'balloon-hair'
  titleZh: string
  leftObject: {
    nameZh: string
    kind: 'glass-rod' | 'plastic-rod' | 'balloon'
    color: string
    accent: string
    initialProtons: number
    initialElectrons: number
  }
  rightObject: {
    nameZh: string
    kind: 'silk' | 'fur' | 'hair'
    color: string
    accent: string
    initialProtons: number
    initialElectrons: number
  }
  /** Direction of electron flow during rubbing */
  electronFlow: 'left-to-right' | 'right-to-left'
  maxTransferElectrons: number
  summaryZh: string
  disclaimerZh: string
}

export const FRICTION_PAIRS: FrictionPairData[] = [
  {
    id: 'glass-silk',
    titleZh: '玻璃棒 × 絲絹',
    leftObject: {
      nameZh: '玻璃棒',
      kind: 'glass-rod',
      color: '#bae6fd',
      accent: '#7dd3fc',
      initialProtons: 8,
      initialElectrons: 8,
    },
    rightObject: {
      nameZh: '絲絹',
      kind: 'silk',
      color: '#e9d5ff',
      accent: '#c084fc',
      initialProtons: 8,
      initialElectrons: 8,
    },
    electronFlow: 'left-to-right',
    maxTransferElectrons: 5,
    summaryZh: '玻璃棒失去電子帶正電，絲絹得到等量電子帶負電；兩物體總淨電荷維持 0。',
    disclaimerZh: '此為國中典型教學情境與電荷示意數量，實際帶電結果會受材料純度、表面狀態及環境濕度影響。',
  },
  {
    id: 'plastic-fur',
    titleZh: '塑膠棒 × 毛皮',
    leftObject: {
      nameZh: '塑膠棒',
      kind: 'plastic-rod',
      color: '#fde68a',
      accent: '#f59e0b',
      initialProtons: 8,
      initialElectrons: 8,
    },
    rightObject: {
      nameZh: '毛皮',
      kind: 'fur',
      color: '#fed7aa',
      accent: '#d97706',
      initialProtons: 8,
      initialElectrons: 8,
    },
    electronFlow: 'right-to-left',
    maxTransferElectrons: 5,
    summaryZh: '毛皮的電子轉移至塑膠棒，因此塑膠棒帶負電、毛皮帶正電；質子皆留在原物體原子核內。',
    disclaimerZh: '此為國中典型教學情境與電荷示意數量，實際帶電量與方向受塑膠材質種類與濕度影響。',
  },
  {
    id: 'balloon-hair',
    titleZh: '氣球 × 頭髮',
    leftObject: {
      nameZh: '橡膠氣球',
      kind: 'balloon',
      color: '#fda4af',
      accent: '#f43f5e',
      initialProtons: 8,
      initialElectrons: 8,
    },
    rightObject: {
      nameZh: '乾燥頭髮',
      kind: 'hair',
      color: '#cbd5e1',
      accent: '#94a3b8',
      initialProtons: 8,
      initialElectrons: 8,
    },
    electronFlow: 'right-to-left',
    maxTransferElectrons: 5,
    summaryZh: '頭髮失去電子帶正電，氣球得到電子帶負電，因此摩擦後氣球會吸引頭髮。',
    disclaimerZh: '電子轉移顆數僅為教學示意，用以觀察電荷守恆（總淨電荷恆為 0），不代表真實巨觀電子數。',
  },
]

export interface FrictionChargeState {
  transferred: number
  leftProtons: number
  leftElectrons: number
  leftNetCharge: number
  rightProtons: number
  rightElectrons: number
  rightNetCharge: number
  totalNetCharge: number
  totalElectrons: number
}

export function computeFrictionState(pair: FrictionPairData, transferredCount: number): FrictionChargeState {
  const transferred = Math.max(0, Math.min(pair.maxTransferElectrons, Math.round(transferredCount)))
  const leftDelta = pair.electronFlow === 'left-to-right' ? -transferred : transferred
  const rightDelta = -leftDelta
  const leftElectrons = pair.leftObject.initialElectrons + leftDelta
  const rightElectrons = pair.rightObject.initialElectrons + rightDelta
  const leftNetCharge = pair.leftObject.initialProtons - leftElectrons
  const rightNetCharge = pair.rightObject.initialProtons - rightElectrons
  return {
    transferred,
    leftProtons: pair.leftObject.initialProtons,
    leftElectrons,
    leftNetCharge,
    rightProtons: pair.rightObject.initialProtons,
    rightElectrons,
    rightNetCharge,
    totalNetCharge: leftNetCharge + rightNetCharge,
    totalElectrons: leftElectrons + rightElectrons,
  }
}

export interface CoulombResult {
  clampedDistance: number
  forceMagnitude: number
  interaction: 'attract' | 'repel' | 'none'
  /** Force direction on left charge q1 along x-axis (-1 left, +1 right, 0 none) */
  forceOn1Sign: -1 | 0 | 1
  /** Force direction on right charge q2 along x-axis (-1 left, +1 right, 0 none) */
  forceOn2Sign: -1 | 0 | 1
  relativeArrowScale: number
}

export const COULOMB_MIN_DISTANCE = 1.0 // normalized units (prevents divergence)
export const COULOMB_K_DISPLAY = 100 // clean teaching scale factor

export function computeCoulombForce(q1: number, q2: number, rawDistance: number): CoulombResult {
  const clampedDistance = Math.max(COULOMB_MIN_DISTANCE, rawDistance)
  if (q1 === 0 || q2 === 0) {
    return {
      clampedDistance,
      forceMagnitude: 0,
      interaction: 'none',
      forceOn1Sign: 0,
      forceOn2Sign: 0,
      relativeArrowScale: 0,
    }
  }
  const product = q1 * q2
  const forceMagnitude = (COULOMB_K_DISPLAY * Math.abs(product)) / (clampedDistance * clampedDistance)
  const interaction: CoulombResult['interaction'] = product > 0 ? 'repel' : 'attract'
  // Assuming charge 1 is to the left of charge 2:
  // repel -> q1 pushed left (-1), q2 pushed right (+1)
  // attract -> q1 pulled right (+1), q2 pulled left (-1)
  const forceOn1Sign: -1 | 1 = interaction === 'repel' ? -1 : 1
  const forceOn2Sign: -1 | 1 = interaction === 'repel' ? 1 : -1
  const relativeArrowScale = Math.min(1, Math.sqrt(forceMagnitude) / 22)
  return {
    clampedDistance,
    forceMagnitude: Number(forceMagnitude.toFixed(2)),
    interaction,
    forceOn1Sign,
    forceOn2Sign,
    relativeArrowScale,
  }
}

export interface InductionState {
  rodCharge: number // negative e.g. -6, positive e.g. +6
  proximity: number // 0 (far) to 1 (very close)
  /** Shift of free electrons in conductor sphere: +1 means pushed to far right, -1 means pulled to near left */
  electronShift: number
  sphereProtons: number
  sphereElectrons: number
  sphereNetCharge: number
  nearEndChargeLabel: '帶正電' | '帶負電' | '均勻中性'
  farEndChargeLabel: '帶正電' | '帶負電' | '均勻中性'
  nearForceStrength: number
  farForceStrength: number
  netAttractionStrength: number
  /** Signed charge polarity on electroscope leaves (- = negative, + = positive, 0 = neutral) */
  electroscopeLeafCharge: number
  /** Electroscope leaf divergence angle in degrees (0 to 52) */
  electroscopeAngleDeg: number
}

export function computeInductionState(params: {
  rodCharge: number
  proximity: number
  grounded: boolean
  touched: boolean
  retainedCharge: number
}): InductionState {
  const { rodCharge, grounded, touched, retainedCharge } = params
  const proximity = Math.max(0, Math.min(1, params.proximity))
  const sphereProtons = 10

  // Determine sphere net charge:
  // - Untouched & ungrounded: retains retainedCharge (0 initially -> strictly neutral!)
  // - Grounded while rod is near: opposite charge induced; if rod removed while still grounded -> 0!
  // - Touched by rod: acquires same sign charge as rod
  let sphereNetCharge = retainedCharge
  if (touched && proximity > 0.85) {
    sphereNetCharge = rodCharge > 0 ? 4 : -4
  } else if (grounded) {
    sphereNetCharge = proximity > 0.25 ? (rodCharge > 0 ? -Math.round(proximity * 4) : Math.round(proximity * 4)) : 0
  }

  const sphereElectrons = sphereProtons - sphereNetCharge
  // Free electron shift: negative rod pushes electrons to far end (+shift); positive rod pulls them to near end (-shift)
  const shiftDirection = rodCharge < 0 ? 1 : rodCharge > 0 ? -1 : 0
  const electronShift = shiftDirection * proximity

  let nearEndChargeLabel: InductionState['nearEndChargeLabel'] = '均勻中性'
  let farEndChargeLabel: InductionState['farEndChargeLabel'] = '均勻中性'
  if (proximity > 0.18 && rodCharge !== 0) {
    if (rodCharge < 0) {
      nearEndChargeLabel = '帶正電'
      farEndChargeLabel = grounded ? '均勻中性' : '帶負電'
    } else {
      nearEndChargeLabel = '帶負電'
      farEndChargeLabel = grounded ? '均勻中性' : '帶正電'
    }
  } else if (sphereNetCharge > 0) {
    nearEndChargeLabel = '帶正電'
    farEndChargeLabel = '帶正電'
  } else if (sphereNetCharge < 0) {
    nearEndChargeLabel = '帶負電'
    farEndChargeLabel = '帶負電'
  }

  // Distance to near end vs far end explains why net attraction occurs on neutral sphere
  const dNear = Math.max(0.8, 2.6 - proximity * 1.7)
  const dFar = dNear + 1.4
  const inducedSep = Math.abs(electronShift) * Math.abs(rodCharge) * 0.55
  const nearForceStrength = Number(((inducedSep * 12) / (dNear * dNear)).toFixed(2))
  const farForceStrength = Number(((inducedSep * 12) / (dFar * dFar)).toFixed(2))
  const netAttractionStrength = Number(Math.max(0, nearForceStrength - farForceStrength).toFixed(2))

  // Electroscope leaf charge = superposition of retained net charge + induced far-end charge
  // Negative rod pushes electrons down to leaves (negative contribution); positive rod pulls electrons up (positive contribution)
  // Grounding drains far-end/leaf charge to 0!
  const inducedLeafSign = rodCharge < 0 ? -1 : rodCharge > 0 ? 1 : 0
  const electroscopeLeafCharge = grounded
    ? 0
    : Number((sphereNetCharge + inducedLeafSign * proximity * 4).toFixed(2))
  const electroscopeAngleDeg = Math.min(52, Math.round(Math.abs(electroscopeLeafCharge) * 9.5))

  return {
    rodCharge,
    proximity,
    electronShift,
    sphereProtons,
    sphereElectrons,
    sphereNetCharge,
    nearEndChargeLabel,
    farEndChargeLabel,
    nearForceStrength,
    farForceStrength,
    netAttractionStrength,
    electroscopeLeafCharge,
    electroscopeAngleDeg,
  }
}

export function getNeutralAtomSummary(z: number): ParticleSummary {
  const el = getElementByZ(z)
  return calculateParticles(el.z, el.representativeMassNumber, 0)
}

export type UnitId =
  | 'periodic'
  | 'atom'
  | 'symbol'
  | 'isotopes'
  | 'ions'
  | 'friction'
  | 'force'
  | 'induction'
  | 'quiz'

export type ThemeMode = 'cosmic' | 'dark' | 'light'

export type FontScale = 'normal' | 'large' | 'xlarge'

export type ElementCategory =
  | 'alkali-metal'
  | 'alkaline-earth'
  | 'transition-metal'
  | 'post-transition'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'noble-gas'
  | 'lanthanide'
  | 'actinide'

export interface ElementData {
  z: number
  symbol: string
  nameZh: string
  nameEn: string
  period: number
  /** Standard IUPAC group 1-18; null for lanthanides (57-71) and actinides (89-103) placed in f-block rows */
  group: number | null
  /** Grid row in standard 18-column layout (1-7 main, 9 lanthanides, 10 actinides) */
  gridRow: number
  /** Grid column 1-18 */
  gridCol: number
  category: ElementCategory
  /** Standard atomic weight string (IUPAC), or null if element has no standard atomic weight */
  standardAtomicWeight: string | null
  /** Representative / most stable mass number (used in brackets e.g. [222] when no standard atomic weight, or for Z<=20 model) */
  representativeMassNumber: number
  /** Whether highlighted in Taiwan Junior High key elements mode */
  isJuniorHighKey: boolean
  /** Brief teaching note for junior high students */
  noteZh?: string
}

export interface IsotopeData {
  id: string
  z: number
  symbol: string
  nameZh: string
  massNumber: number
  protons: number
  neutrons: number
  abundancePercent?: number
  isStable: boolean
  halfLifeNote?: string
  summaryZh: string
}

export interface CommonIonData {
  id: string
  z: number
  symbol: string
  nameZh: string
  massNumber: number
  charge: number
  formula: string
  electronCount: number
  shells: number[]
  descriptionZh: string
}

export interface TeacherSettings {
  theme: ThemeMode
  fontScale: FontScale
  showLabels: boolean
  showFormulas: boolean
  showAtomModel: boolean
  predictionMode: boolean
  animationSpeed: number
  isPaused: boolean
  toolbarHidden: boolean
  cameraEnabled: boolean
  showCameraPreview: boolean
  showGoldSkeleton: boolean
  selectedCameraId: string
  gestureSensitivity: number
  gestureActiveMargin: number
  performanceMode: 'auto' | 'high' | 'eco'
  atomViewMode: '3d' | '2d'
}

export interface UnitMeta {
  id: UnitId
  code: string
  shortTitle: string
  title: string
  subtitle: string
  gradeTag: string
}

export const UNITS: UnitMeta[] = [
  { id: 'periodic', code: '01', shortTitle: '週期表', title: '互動式元素週期表', subtitle: '118 種元素、週期與族、國中重點', gradeTag: '八上先備' },
  { id: 'atom', code: '02', shortTitle: '原子結構', title: '原子結構實驗室', subtitle: '質子、中子、電子與 2D/3D 模型', gradeTag: '八上先備' },
  { id: 'symbol', code: '03', shortTitle: '原子符號', title: '原子符號與粒子數判定', subtitle: '質量數 A、原子序 Z 與會考判讀', gradeTag: '會考核心' },
  { id: 'isotopes', code: '04', shortTitle: '同位素', title: '同位素實驗室', subtitle: '同質子數、不同中子數並排比較', gradeTag: '八九銜接' },
  { id: 'ions', code: '05', shortTitle: '離子帶電', title: '離子與帶電狀態', subtitle: '抓取電子觀察正離子、負離子與電中性', gradeTag: '九上銜接' },
  { id: 'friction', code: '06', shortTitle: '摩擦起電', title: '摩擦起電實驗室', subtitle: '雙手摩擦、電子轉移與電荷守恆', gradeTag: '九上靜電' },
  { id: 'force', code: '07', shortTitle: '靜電力', title: '電荷間的作用力', subtitle: '同性相斥、異性相吸與庫侖定律', gradeTag: '九上靜電' },
  { id: 'induction', code: '08', shortTitle: '靜電感應', title: '靜電感應與靜電吸引', subtitle: '導體電子重分布、接地、驗電器與極化', gradeTag: '九上靜電' },
  { id: 'quiz', code: '09', shortTitle: '會考挑戰', title: '會考挑戰模式', subtitle: '10 大題型隨機練習與逐步圖解', gradeTag: '模擬複習' },
]

export const DEFAULT_TEACHER_SETTINGS: TeacherSettings = {
  theme: 'cosmic',
  fontScale: 'normal',
  showLabels: true,
  showFormulas: true,
  showAtomModel: true,
  predictionMode: false,
  animationSpeed: 1,
  isPaused: false,
  toolbarHidden: false,
  cameraEnabled: false,
  showCameraPreview: true,
  showGoldSkeleton: true,
  selectedCameraId: '',
  gestureSensitivity: 1,
  gestureActiveMargin: 0.08,
  performanceMode: 'auto',
  atomViewMode: '3d',
}

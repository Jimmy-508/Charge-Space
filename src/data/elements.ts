import type { ElementCategory, ElementData } from '../types/chargeSpace'

export const CATEGORY_LABELS_ZH: Record<ElementCategory, string> = {
  'alkali-metal': '鹼金屬',
  'alkaline-earth': '鹼土金屬',
  'transition-metal': '過渡金屬',
  'post-transition': '貧金屬',
  metalloid: '類金屬',
  nonmetal: '非金屬',
  halogen: '鹵素',
  'noble-gas': '惰性氣體',
  lanthanide: '鑭系元素',
  actinide: '錒系元素',
}

export const CATEGORY_COLORS: Record<ElementCategory, string> = {
  'alkali-metal': '#fb7185',
  'alkaline-earth': '#f59e0b',
  'transition-metal': '#60a5fa',
  'post-transition': '#34d399',
  metalloid: '#2dd4bf',
  nonmetal: '#38bdf8',
  halogen: '#c084fc',
  'noble-gas': '#a78bfa',
  lanthanide: '#f472b6',
  actinide: '#fb923c',
}

const JUNIOR_HIGH_KEY_Z = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  26, 29, 30, 47, 79, 80,
])

type RawElementTuple = [
  z: number,
  symbol: string,
  nameZh: string,
  nameEn: string,
  period: number,
  group: number | null,
  gridRow: number,
  gridCol: number,
  category: ElementCategory,
  standardAtomicWeight: string | null,
  representativeMassNumber: number,
  noteZh?: string,
]

const RAW_ELEMENTS: RawElementTuple[] = [
  [1, 'H', '氫', 'Hydrogen', 1, 1, 1, 1, 'nonmetal', '1.008', 1, '最輕的元素，最常見同位素氕(¹H)原子核僅含 1 個質子、0 個中子。'],
  [2, 'He', '氦', 'Helium', 1, 18, 1, 18, 'noble-gas', '4.0026', 4, '惰性氣體，外層電子已滿（2 個），化學性質極穩定。'],
  [3, 'Li', '鋰', 'Lithium', 2, 1, 2, 1, 'alkali-metal', '6.94', 7, '第 1 族鹼金屬，常用於鋰電池，易失去 1 個電子。'],
  [4, 'Be', '鈹', 'Beryllium', 2, 2, 2, 2, 'alkaline-earth', '9.0122', 9, '第 2 族鹼土金屬，代表同位素為 ⁹Be。'],
  [5, 'B', '硼', 'Boron', 2, 13, 2, 13, 'metalloid', '10.81', 11, '類金屬元素，代表同位素為 ¹¹B。'],
  [6, 'C', '碳', 'Carbon', 2, 14, 2, 14, 'nonmetal', '12.011', 12, '有機化合物的核心元素，碳-12 是相對原子質量的基準。'],
  [7, 'N', '氮', 'Nitrogen', 2, 15, 2, 15, 'nonmetal', '14.007', 14, '空氣中含量最多（約 78%）的氣體元素。'],
  [8, 'O', '氧', 'Oxygen', 2, 16, 2, 16, 'nonmetal', '15.999', 16, '生物呼吸與燃燒不可或缺，常得到 2 個電子形成 O²⁻。'],
  [9, 'F', '氟', 'Fluorine', 2, 17, 2, 17, 'halogen', '18.998', 19, '第 17 族鹵素，易得到 1 個電子形成 F⁻。'],
  [10, 'Ne', '氖', 'Neon', 2, 18, 2, 18, 'noble-gas', '20.180', 20, '惰性氣體，通電發紅光，常用於霓虹燈。'],
  [11, 'Na', '鈉', 'Sodium', 3, 1, 3, 1, 'alkali-metal', '22.990', 23, '鹼金屬，活性大，易失去 1 個電子形成 Na⁺。'],
  [12, 'Mg', '鎂', 'Magnesium', 3, 2, 3, 2, 'alkaline-earth', '24.305', 24, '鹼土金屬，燃燒發強烈白光，常形成 Mg²⁺。'],
  [13, 'Al', '鋁', 'Aluminum', 3, 13, 3, 13, 'post-transition', '26.982', 27, '地殼中含量最多的金屬元素，常形成 Al³⁺。'],
  [14, 'Si', '矽', 'Silicon', 3, 14, 3, 14, 'metalloid', '28.085', 28, '半導體晶片核心材料，地殼中含量第二高的元素。'],
  [15, 'P', '磷', 'Phosphorus', 3, 15, 3, 15, 'nonmetal', '30.974', 31, '非金屬元素，存在紅磷、白磷等同素異形體。'],
  [16, 'S', '硫', 'Sulfur', 3, 16, 3, 16, 'nonmetal', '32.06', 32, '黃色固體非金屬，常見於火山口，常形成 S²⁻。'],
  [17, 'Cl', '氯', 'Chlorine', 3, 17, 3, 17, 'halogen', '35.45', 35, '鹵素，自然界主要為 ³⁵Cl（約 75.8%）與 ³⁷Cl（約 24.2%），平均原子量約 35.45。'],
  [18, 'Ar', '氬', 'Argon', 3, 18, 3, 18, 'noble-gas', '39.948', 40, '空氣中含量第三高的氣體，惰性氣體。'],
  [19, 'K', '鉀', 'Potassium', 4, 1, 4, 1, 'alkali-metal', '39.098', 39, '鹼金屬，對水反應劇烈，常形成 K⁺。'],
  [20, 'Ca', '鈣', 'Calcium', 4, 2, 4, 2, 'alkaline-earth', '40.078', 40, '鹼土金屬，骨骼與貝殼主要成分，常形成 Ca²⁺。'],
  [21, 'Sc', '鈧', 'Scandium', 4, 3, 4, 3, 'transition-metal', '44.956', 45],
  [22, 'Ti', '鈦', 'Titanium', 4, 4, 4, 4, 'transition-metal', '47.867', 48],
  [23, 'V', '釩', 'Vanadium', 4, 5, 4, 5, 'transition-metal', '50.942', 51],
  [24, 'Cr', '鉻', 'Chromium', 4, 6, 4, 6, 'transition-metal', '51.996', 52],
  [25, 'Mn', '錳', 'Manganese', 4, 7, 4, 7, 'transition-metal', '54.938', 55],
  [26, 'Fe', '鐵', 'Iron', 4, 8, 4, 8, 'transition-metal', '55.845', 56, '國中常見過渡金屬，具磁性，為鋼鐵工業核心材料。'],
  [27, 'Co', '鈷', 'Cobalt', 4, 9, 4, 9, 'transition-metal', '58.933', 59],
  [28, 'Ni', '鎳', 'Nickel', 4, 10, 4, 10, 'transition-metal', '58.693', 58],
  [29, 'Cu', '銅', 'Copper', 4, 11, 4, 11, 'transition-metal', '63.546', 63, '國中常見紅褐色金屬，導電導熱極佳，常用於電線。'],
  [30, 'Zn', '鋅', 'Zinc', 4, 12, 4, 12, 'transition-metal', '65.38', 64, '國中常見金屬，常用於鍍鋅防鏽與乾電池負極。'],
  [31, 'Ga', '鎵', 'Gallium', 4, 13, 4, 13, 'post-transition', '69.723', 69],
  [32, 'Ge', '鍺', 'Germanium', 4, 14, 4, 14, 'metalloid', '72.630', 74],
  [33, 'As', '砷', 'Arsenic', 4, 15, 4, 15, 'metalloid', '74.922', 75],
  [34, 'Se', '硒', 'Selenium', 4, 16, 4, 16, 'nonmetal', '78.971', 80],
  [35, 'Br', '溴', 'Bromine', 4, 17, 4, 17, 'halogen', '79.904', 79, '常溫下唯一的液態非金屬元素（暗紅棕色）。'],
  [36, 'Kr', '氪', 'Krypton', 4, 18, 4, 18, 'noble-gas', '83.798', 84],
  [37, 'Rb', '銣', 'Rubidium', 5, 1, 5, 1, 'alkali-metal', '85.468', 85],
  [38, 'Sr', '鍶', 'Strontium', 5, 2, 5, 2, 'alkaline-earth', '87.62', 88],
  [39, 'Y', '釔', 'Yttrium', 5, 3, 5, 3, 'transition-metal', '88.906', 89],
  [40, 'Zr', '鋯', 'Zirconium', 5, 4, 5, 4, 'transition-metal', '91.224', 90],
  [41, 'Nb', '鈮', 'Niobium', 5, 5, 5, 5, 'transition-metal', '92.906', 93],
  [42, 'Mo', '鉬', 'Molybdenum', 5, 6, 5, 6, 'transition-metal', '95.95', 98],
  [43, 'Tc', '鎝', 'Technetium', 5, 7, 5, 7, 'transition-metal', null, 98, '放射性元素，無標準原子量，括號內 [98] 表示較長壽命同位素質量數。'],
  [44, 'Ru', '釕', 'Ruthenium', 5, 8, 5, 8, 'transition-metal', '101.07', 102],
  [45, 'Rh', '銠', 'Rhodium', 5, 9, 5, 9, 'transition-metal', '102.91', 103],
  [46, 'Pd', '鈀', 'Palladium', 5, 10, 5, 10, 'transition-metal', '106.42', 106],
  [47, 'Ag', '銀', 'Silver', 5, 11, 5, 11, 'transition-metal', '107.87', 107, '國中常見貴金屬，所有金屬中導電與導熱性最佳。'],
  [48, 'Cd', '鎘', 'Cadmium', 5, 12, 5, 12, 'transition-metal', '112.41', 114],
  [49, 'In', '銦', 'Indium', 5, 13, 5, 13, 'post-transition', '114.82', 115],
  [50, 'Sn', '錫', 'Tin', 5, 14, 5, 14, 'post-transition', '118.71', 120],
  [51, 'Sb', '銻', 'Antimony', 5, 15, 5, 15, 'metalloid', '121.76', 121],
  [52, 'Te', '碲', 'Tellurium', 5, 16, 5, 16, 'metalloid', '127.60', 130],
  [53, 'I', '碘', 'Iodine', 5, 17, 5, 17, 'halogen', '126.90', 127, '鹵素，紫黑色固體，碘液遇澱粉呈藍黑色。'],
  [54, 'Xe', '氙', 'Xenon', 5, 18, 5, 18, 'noble-gas', '131.29', 132],
  [55, 'Cs', '銫', 'Cesium', 6, 1, 6, 1, 'alkali-metal', '132.91', 133],
  [56, 'Ba', '鋇', 'Barium', 6, 2, 6, 2, 'alkaline-earth', '137.33', 138],
  // Lanthanides (57-71) -> gridRow 9, cols 4-18
  [57, 'La', '鑭', 'Lanthanum', 6, null, 9, 4, 'lanthanide', '138.91', 139],
  [58, 'Ce', '鈰', 'Cerium', 6, null, 9, 5, 'lanthanide', '140.12', 140],
  [59, 'Pr', '鐠', 'Praseodymium', 6, null, 9, 6, 'lanthanide', '140.91', 141],
  [60, 'Nd', '釹', 'Neodymium', 6, null, 9, 7, 'lanthanide', '144.24', 142],
  [61, 'Pm', '鉕', 'Promethium', 6, null, 9, 8, 'lanthanide', null, 145, '放射性鑭系元素，無標準原子量。'],
  [62, 'Sm', '釤', 'Samarium', 6, null, 9, 9, 'lanthanide', '150.36', 152],
  [63, 'Eu', '銪', 'Europium', 6, null, 9, 10, 'lanthanide', '151.96', 153],
  [64, 'Gd', '釓', 'Gadolinium', 6, null, 9, 11, 'lanthanide', '157.25', 158],
  [65, 'Tb', '鋱', 'Terbium', 6, null, 9, 12, 'lanthanide', '158.93', 159],
  [66, 'Dy', '鏑', 'Dysprosium', 6, null, 9, 13, 'lanthanide', '162.50', 164],
  [67, 'Ho', '鈥', 'Holmium', 6, null, 9, 14, 'lanthanide', '164.93', 165],
  [68, 'Er', '鉺', 'Erbium', 6, null, 9, 15, 'lanthanide', '167.26', 166],
  [69, 'Tm', '銩', 'Thulium', 6, null, 9, 16, 'lanthanide', '168.93', 169],
  [70, 'Yb', '鐿', 'Ytterbium', 6, null, 9, 17, 'lanthanide', '173.05', 174],
  [71, 'Lu', '鎦', 'Lutetium', 6, null, 9, 18, 'lanthanide', '174.97', 175],
  [72, 'Hf', '鉿', 'Hafnium', 6, 4, 6, 4, 'transition-metal', '178.49', 180],
  [73, 'Ta', '鉭', 'Tantalum', 6, 5, 6, 5, 'transition-metal', '180.95', 181],
  [74, 'W', '鎢', 'Tungsten', 6, 6, 6, 6, 'transition-metal', '183.84', 184, '熔點最高的金屬元素，曾用於白熾燈燈絲。'],
  [75, 'Re', '錸', 'Rhenium', 6, 7, 6, 7, 'transition-metal', '186.21', 187],
  [76, 'Os', '鋨', 'Osmium', 6, 8, 6, 8, 'transition-metal', '190.23', 192],
  [77, 'Ir', '銥', 'Iridium', 6, 9, 6, 9, 'transition-metal', '192.22', 193],
  [78, 'Pt', '鉑', 'Platinum', 6, 10, 6, 10, 'transition-metal', '195.08', 195],
  [79, 'Au', '金', 'Gold', 6, 11, 6, 11, 'transition-metal', '196.97', 197, '國中常見貴金屬，延展性極佳，化學性質極穩定不易氧化。'],
  [80, 'Hg', '汞', 'Mercury', 6, 12, 6, 12, 'transition-metal', '200.59', 202, '俗稱水銀，常溫下唯一的液態金屬元素。'],
  [81, 'Tl', '鉈', 'Thallium', 6, 13, 6, 13, 'post-transition', '204.38', 205],
  [82, 'Pb', '鉛', 'Lead', 6, 14, 6, 14, 'post-transition', '207.2', 208],
  [83, 'Bi', '鉍', 'Bismuth', 6, 15, 6, 15, 'post-transition', '208.98', 209],
  [84, 'Po', '釙', 'Polonium', 6, 16, 6, 16, 'post-transition', null, 209, '放射性元素，無標準原子量。'],
  [85, 'At', '砈', 'Astatine', 6, 17, 6, 17, 'halogen', null, 210, '放射性元素，無標準原子量。'],
  [86, 'Rn', '氡', 'Radon', 6, 18, 6, 18, 'noble-gas', null, 222, '放射性惰性氣體，無標準原子量。'],
  [87, 'Fr', '鍅', 'Francium', 7, 1, 7, 1, 'alkali-metal', null, 223, '放射性鹼金屬，無標準原子量。'],
  [88, 'Ra', '鐳', 'Radium', 7, 2, 7, 2, 'alkaline-earth', null, 226, '放射性鹼土金屬，無標準原子量。'],
  // Actinides (89-103) -> gridRow 10, cols 4-18
  [89, 'Ac', '錒', 'Actinium', 7, null, 10, 4, 'actinide', null, 227, '放射性錒系元素，無標準原子量。'],
  [90, 'Th', '釷', 'Thorium', 7, null, 10, 5, 'actinide', '232.04', 232],
  [91, 'Pa', '鏷', 'Protactinium', 7, null, 10, 6, 'actinide', '231.04', 231],
  [92, 'U', '鈾', 'Uranium', 7, null, 10, 7, 'actinide', '238.03', 238, '核能發電常用燃料元素。'],
  [93, 'Np', '錼', 'Neptunium', 7, null, 10, 8, 'actinide', null, 237, '人造放射性元素，無標準原子量。'],
  [94, 'Pu', '鈽', 'Plutonium', 7, null, 10, 9, 'actinide', null, 244, '放射性元素，無標準原子量。'],
  [95, 'Am', '鋂', 'Americium', 7, null, 10, 10, 'actinide', null, 243, '人造放射性元素，無標準原子量。'],
  [96, 'Cm', '鋦', 'Curium', 7, null, 10, 11, 'actinide', null, 247, '人造放射性元素，無標準原子量。'],
  [97, 'Bk', '鉳', 'Berkelium', 7, null, 10, 12, 'actinide', null, 247, '人造放射性元素，無標準原子量。'],
  [98, 'Cf', '鉲', 'Californium', 7, null, 10, 13, 'actinide', null, 251, '人造放射性元素，無標準原子量。'],
  [99, 'Es', '鑀', 'Einsteinium', 7, null, 10, 14, 'actinide', null, 252, '人造放射性元素，無標準原子量。'],
  [100, 'Fm', '鐨', 'Fermium', 7, null, 10, 15, 'actinide', null, 257, '人造放射性元素，無標準原子量。'],
  [101, 'Md', '鍆', 'Mendelevium', 7, null, 10, 16, 'actinide', null, 258, '人造放射性元素，無標準原子量。'],
  [102, 'No', '鍩', 'Nobelium', 7, null, 10, 17, 'actinide', null, 259, '人造放射性元素，無標準原子量。'],
  [103, 'Lr', '鐒', 'Lawrencium', 7, null, 10, 18, 'actinide', null, 266, '人造放射性元素，無標準原子量。'],
  [104, 'Rf', '鑪', 'Rutherfordium', 7, 4, 7, 4, 'transition-metal', null, 267, '超重人造元素，無標準原子量。'],
  [105, 'Db', '𨧀', 'Dubnium', 7, 5, 7, 5, 'transition-metal', null, 268, '超重人造元素，無標準原子量。'],
  [106, 'Sg', '𨭎', 'Seaborgium', 7, 6, 7, 6, 'transition-metal', null, 269, '超重人造元素，無標準原子量。'],
  [107, 'Bh', '𨨏', 'Bohrium', 7, 7, 7, 7, 'transition-metal', null, 270, '超重人造元素，無標準原子量。'],
  [108, 'Hs', '𨭆', 'Hassium', 7, 8, 7, 8, 'transition-metal', null, 277, '超重人造元素，無標準原子量。'],
  [109, 'Mt', '䥑', 'Meitnerium', 7, 9, 7, 9, 'transition-metal', null, 278, '超重人造元素，無標準原子量。'],
  [110, 'Ds', '鐽', 'Darmstadtium', 7, 10, 7, 10, 'transition-metal', null, 281, '超重人造元素，無標準原子量。'],
  [111, 'Rg', '錀', 'Roentgenium', 7, 11, 7, 11, 'transition-metal', null, 282, '超重人造元素，無標準原子量。'],
  [112, 'Cn', '鎶', 'Copernicium', 7, 12, 7, 12, 'transition-metal', null, 285, '超重人造元素，無標準原子量。'],
  [113, 'Nh', '鉨', 'Nihonium', 7, 13, 7, 13, 'post-transition', null, 286, '超重人造元素，無標準原子量。'],
  [114, 'Fl', '鈇', 'Flerovium', 7, 14, 7, 14, 'post-transition', null, 289, '超重人造元素，無標準原子量。'],
  [115, 'Mc', '鏌', 'Moscovium', 7, 15, 7, 15, 'post-transition', null, 290, '超重人造元素，無標準原子量。'],
  [116, 'Lv', '鉝', 'Livermorium', 7, 16, 7, 16, 'post-transition', null, 293, '超重人造元素，無標準原子量。'],
  [117, 'Ts', '鿬', 'Tennessine', 7, 17, 7, 17, 'halogen', null, 294, '超重人造元素，無標準原子量。'],
  [118, 'Og', '鿫', 'Oganesson', 7, 18, 7, 18, 'noble-gas', null, 294, '目前週期表最後一個元素，超重人造元素，無標準原子量。'],
]

export const ELEMENTS: ElementData[] = RAW_ELEMENTS.map(
  ([z, symbol, nameZh, nameEn, period, group, gridRow, gridCol, category, standardAtomicWeight, representativeMassNumber, noteZh]) => ({
    z,
    symbol,
    nameZh,
    nameEn,
    period,
    group,
    gridRow,
    gridCol,
    category,
    standardAtomicWeight,
    representativeMassNumber,
    isJuniorHighKey: JUNIOR_HIGH_KEY_Z.has(z),
    noteZh,
  }),
)

export const ELEMENTS_BY_Z = new Map<number, ElementData>(ELEMENTS.map((el) => [el.z, el]))
export const ELEMENTS_BY_SYMBOL = new Map<string, ElementData>(ELEMENTS.map((el) => [el.symbol.toLowerCase(), el]))

export function getElementByZ(z: number): ElementData {
  return ELEMENTS_BY_Z.get(z) ?? ELEMENTS[5] // fallback C
}

export function formatAtomicWeightDisplay(el: ElementData): string {
  return el.standardAtomicWeight ?? `[${el.representativeMassNumber}]`
}

export function searchElements(query: string): ElementData[] {
  const q = query.trim().toLowerCase()
  if (!q) return ELEMENTS
  const num = Number(q)
  return ELEMENTS.filter((el) => {
    if (!Number.isNaN(num) && Number.isInteger(num) && el.z === num) return true
    return (
      el.nameZh.includes(q) ||
      el.symbol.toLowerCase() === q ||
      el.symbol.toLowerCase().startsWith(q) ||
      el.nameEn.toLowerCase().includes(q) ||
      String(el.z).includes(q)
    )
  })
}
